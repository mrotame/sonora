// The Solar Loom v2: pure, Worker- and Node-safe whole-track pre-analysis memoized in WeakMap<Timeline>.
// Computes musical signals M1–M14 (ignoring M15 beat-grid), calibrated 3-regime starHeat gradient (R5)
// incorporating peakEnergyRms & spectralCentroidHz, stateless flux decay envelope (M9/R8), smooth climax
// and nebula-canyon envelopes, climax roll events (R3), and deterministic top-2 macro-event selection (R12).
// Zero Three.js or DOM imports.
import { SILENCE_LEVEL, type Timeline } from '../../audio/intelligence/timeline.ts';
import {
  blur2,
  meanCenteredNormalize,
  quantile,
  selectClimaxSpans,
  smoothstep,
  valleyAndBuildupCurves,
  type TimeSpan,
} from '../dynamics.ts';
import { deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';

export type MacroEventKind = 'asteroid-belt' | 'kerr-black-hole' | 'ionic-comet' | 'nebula-rift';

export interface MacroEventPlacement {
  readonly kind: MacroEventKind;
  readonly score: number;
  /** Anchor track time (s) of peak framing. */
  readonly anchorTimeS: number;
  /** Active time window [startS, endS] for visibility/presence. */
  readonly startS: number;
  readonly endS: number;
  /** Deterministic lateral/vertical bearing parameters derived from worldSeed. */
  readonly azimuthOffsetRad: number;
  readonly elevationOffsetRad: number;
}

export interface RollEvent {
  readonly t0: number;
  readonly t1: number;
  /** Full 360° corkscrew if duration >= 8.0 s; symmetric bank otherwise. */
  readonly kind: 'corkscrew-360' | 'bank';
  /** +1 or -1 deterministic spin/bank direction. */
  readonly sign: 1 | -1;
  /** Integer revolutions (for corkscrew-360) or peak angle in rad (for bank). */
  readonly magnitude: number;
}

export interface SolarLoomAnalysis {
  readonly rate: number;
  readonly durationS: number;
  readonly musicEndS: number;
  readonly isSilent: boolean;
  readonly isCalmEnding: boolean;

  /** Global real-intensity & acoustic signature (M10, M11). */
  readonly peakEnergyRms: number;
  readonly spectralCentroidHz: number;
  readonly intensityCeiling: number;
  readonly percussiveIndex: number;
  readonly macroEvents: readonly MacroEventPlacement[];

  /** 100 Hz precomputed stateless curves (M1–M5, M9, R5). */
  readonly section: Float32Array;
  readonly mood: Float32Array;
  readonly valley: Float32Array;
  readonly buildup: Float32Array;
  /** Continuous 3-regime thermal gradient: Blue [0..0.32] -> Gold/Emerald [0.32..0.68] -> Crimson Red Giant [0.68..1.0]. */
  readonly starHeat: Float32Array;
  readonly fluxEnvelope: Float32Array;
  /** Smooth [0, 1] climax intensity envelope (drives ring plasma lightning, central spine streamlining, warp streaks). */
  readonly climaxWeight: Float32Array;
  /** Smooth [0, 1] golden/harmonic nebula canyon pillar density envelope. */
  readonly canyonWeight: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
  readonly rollEvents: readonly RollEvent[];
}

const DEFAULT_FALLBACK_PEAK_RMS = 0.22;
const DEFAULT_FALLBACK_CENTROID_HZ = 1600;
const FLUX_DECAY_TAU_S = 0.15;
const CORKSCREW_MIN_DURATION_S = 8.0;
const MIN_CLIMAX_SPAN_S = 3.5;
const CALM_ENDING_WINDOW_S = 10.0;
const CALM_ENDING_THRESHOLD = 0.42;
const DEG = Math.PI / 180;

const cache = new WeakMap<Timeline, Map<string, SolarLoomAnalysis>>();

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function seedKey(seed: Seed): string {
  return `${seed[0]}.${seed[1]}.${seed[2]}.${seed[3]}`;
}

/** Stateless linear interpolation into a 100 Hz precomputed curve at arbitrary track time t. */
export function sampleCurve(curve: Float32Array, rate: number, t: number): number {
  const n = curve.length;
  if (n === 0) return 0;
  const pos = clamp(t * rate, 0, n - 1);
  const i = Math.floor(pos);
  const j = Math.min(i + 1, n - 1);
  const f = pos - i;
  return curve[i]! * (1 - f) + curve[j]! * f;
}

/** Computes or retrieves memoized whole-track pre-analysis for The Solar Loom v2. */
export function analyzeSolarLoom(timeline: Timeline, worldSeed: Seed): SolarLoomAnalysis {
  let bySeed = cache.get(timeline);
  const key = seedKey(worldSeed);
  const existing = bySeed?.get(key);
  if (existing) return existing;

  const rate = timeline.data.rate;
  const durationS = timeline.durationS;
  const musicEndS = timeline.musicEndS;
  const energy = timeline.data.tracks.energy;
  const bass = timeline.data.tracks.bass;
  const flux = timeline.data.tracks.flux;
  const n = energy.length;

  const rawIntensity = new Float64Array(n);
  const rawEnergy = new Float64Array(n);
  let maxEnergy = 0;
  let activeCount = 0;
  for (let i = 0; i < n; i++) {
    const e = energy[i]!;
    const fl = flux[i]!;
    rawEnergy[i] = e;
    rawIntensity[i] = 0.65 * e + 0.35 * fl;
    if (e > maxEnergy) maxEnergy = e;
    if (e > SILENCE_LEVEL) activeCount++;
  }

  const providedPeakRms = timeline.data.peakEnergyRms;
  const spectralCentroidHz = timeline.data.spectralCentroidHz ?? DEFAULT_FALLBACK_CENTROID_HZ;
  const sectionBlurred = blur2(rawIntensity, 1.5, rate);
  const sectionNormResult = meanCenteredNormalize(sectionBlurred, energy, SILENCE_LEVEL);
  const isSilent =
    n < 2 ||
    maxEnergy <= SILENCE_LEVEL ||
    activeCount < 2 ||
    sectionNormResult.isSilent ||
    (providedPeakRms !== undefined && providedPeakRms <= 1e-9);

  if (isSilent) {
    const empty: SolarLoomAnalysis = {
      rate,
      durationS,
      musicEndS,
      isSilent: true,
      isCalmEnding: true,
      peakEnergyRms: 0,
      spectralCentroidHz,
      intensityCeiling: 0,
      percussiveIndex: 0,
      macroEvents: [],
      section: new Float32Array(n),
      mood: new Float32Array(n),
      valley: new Float32Array(n),
      buildup: new Float32Array(n),
      starHeat: new Float32Array(n),
      fluxEnvelope: new Float32Array(n),
      climaxWeight: new Float32Array(n),
      canyonWeight: new Float32Array(n),
      climaxSpans: [],
      rollEvents: [],
    };
    if (!bySeed) {
      bySeed = new Map();
      cache.set(timeline, bySeed);
    }
    bySeed.set(key, empty);
    return empty;
  }

  // Active-frame arrays for acoustic descriptors (M11, R12).
  const activeEnergy = new Float64Array(activeCount);
  const activeFlux = new Float64Array(activeCount);
  const activeBass = new Float64Array(activeCount);
  let sumActiveEnergy = 0;
  let sumActiveFlux = 0;
  for (let i = 0, w = 0; i < n; i++) {
    if (energy[i]! > SILENCE_LEVEL) {
      const e = energy[i]!;
      const fl = flux[i]!;
      activeEnergy[w] = e;
      activeFlux[w] = fl;
      activeBass[w] = bass[i]!;
      sumActiveEnergy += e;
      sumActiveFlux += fl;
      w++;
    }
  }
  const meanActiveEnergy = sumActiveEnergy / activeCount;
  const meanActiveFlux = sumActiveFlux / activeCount;
  const percussiveIndex = clamp(
    quantile(activeFlux, 0.90) / (quantile(activeEnergy, 0.50) + 0.15),
    0,
    1,
  );

  // M1 (section), M2 (mood), M3 (valley), M4 (buildup).
  const sectionNorm64 = sectionNormResult.normalized;
  const moodBlurred = blur2(rawEnergy, 12.0, rate);
  const moodNorm64 = meanCenteredNormalize(moodBlurred, energy, SILENCE_LEVEL).normalized;
  const { valley, buildup } = valleyAndBuildupCurves(sectionNorm64, energy, SILENCE_LEVEL, rate);

  // M13: Calm vs. intense ending (mean section in final 10 s before musicEndS < 0.42; scaled on <25 s tracks).
  const musicEndFrame = Math.min(n - 1, Math.max(0, Math.round(musicEndS * rate)));
  const calmWindowS = musicEndS < 25 ? Math.min(4.0, musicEndS * 0.25) : CALM_ENDING_WINDOW_S;
  const tailStartFrame = Math.max(0, Math.floor((musicEndS - calmWindowS) * rate));
  let tailSum = 0;
  let tailCount = 0;
  for (let i = tailStartFrame; i <= musicEndFrame; i++) {
    tailSum += sectionNorm64[i]!;
    tailCount++;
  }
  const tailMean = tailCount > 0 ? tailSum / tailCount : 0.5;
  const isCalmEnding = tailMean < CALM_ENDING_THRESHOLD;

  // M5: Exclusive climax spans (top 18%, excluding calm ending tail).
  const climaxEndFrame = isCalmEnding && musicEndS > calmWindowS + 4.0 ? tailStartFrame : musicEndFrame;
  const climaxSpans = selectClimaxSpans(sectionNorm64, energy, SILENCE_LEVEL, rate, {
    share: 0.18,
    minSpanS: MIN_CLIMAX_SPAN_S,
    minGapS: 2.0,
    startFrame: 0,
    endFrame: climaxEndFrame,
  });

  // Smooth climax envelope for plasma lightning, central spine streamlining, and peripheral streaks.
  const climaxMask = new Float64Array(n);
  for (const span of climaxSpans) {
    const i0 = clamp(Math.floor(span.t0 * rate), 0, n - 1);
    const i1 = clamp(Math.ceil(span.t1 * rate), 0, n - 1);
    for (let i = i0; i <= i1; i++) climaxMask[i] = 1;
  }
  const climaxBlurred = blur2(climaxMask, 1.2, rate);
  const climaxWeight = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    climaxWeight[i] = i >= musicEndFrame ? 0 : clamp(climaxBlurred[i]!, 0, 1);
  }

  // R3: Deterministic corkscrew-360 (>= 8.0 s) or acceleration-capped symmetric bank (< 8.0 s).
  const rollSeed = deriveSeed(worldSeed, 'path-roll');
  const rollEvents: RollEvent[] = [];
  for (let idx = 0; idx < climaxSpans.length; idx++) {
    const span = climaxSpans[idx]!;
    const t0 = Math.max(0, span.t0);
    const t1 = Math.min(span.t1, musicEndS);
    const dur = t1 - t0;
    if (dur < MIN_CLIMAX_SPAN_S) continue;
    const sign: 1 | -1 = rand(rollSeed, idx) < 0.5 ? 1 : -1;
    if (dur >= CORKSCREW_MIN_DURATION_S) {
      const revolutions = Math.max(1, Math.floor(dur / CORKSCREW_MIN_DURATION_S));
      rollEvents.push({ t0, t1, kind: 'corkscrew-360', sign, magnitude: revolutions });
    } else {
      const f0 = clamp(Math.floor(t0 * rate), 0, n - 1);
      const f1 = clamp(Math.ceil(t1 * rate), 0, n - 1);
      let peakSection = 0;
      for (let i = f0; i <= f1; i++) {
        if (sectionNorm64[i]! > peakSection) peakSection = sectionNorm64[i]!;
      }
      const desiredDeg = 35 + 20 * clamp(peakSection, 0, 1);
      const maxDegVel = (57 * dur) / Math.PI;
      const maxDegAcc = (57 * dur * dur) / (2 * Math.PI * Math.PI);
      const peakRad = Math.min(desiredDeg, maxDegVel, maxDegAcc) * DEG;
      rollEvents.push({ t0, t1, kind: 'bank', sign, magnitude: peakRad });
    }
  }

  // M10 & R5: Real track intensity ceiling + subtle spectral centroid warmth nudge -> 3-regime starHeat.
  const peakEnergyRms = providedPeakRms ?? DEFAULT_FALLBACK_PEAK_RMS;
  const intensityCeiling = clamp(
    smoothstep(0.05, 0.28, peakEnergyRms) * (0.82 + 0.18 * percussiveIndex),
    0.18,
    1.0,
  );
  const centroidWarmth = clamp((2200 - spectralCentroidHz) / 1400, -0.08, 0.08);
  const rawHeat = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const localHeat = clamp(
      0.55 * sectionNorm64[i]! +
        0.28 * moodNorm64[i]! +
        0.28 * climaxMask[i]! -
        0.30 * valley[i]! +
        centroidWarmth,
      0,
      1,
    );
    rawHeat[i] = localHeat * intensityCeiling;
  }
  const smoothedHeat = blur2(rawHeat, 1.8, rate);
  const starHeat = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    starHeat[i] = clamp(smoothedHeat[i]!, 0, intensityCeiling);
  }

  // M9 / R8: Precomputed stateless causal decay envelope over flux (τ = 0.15 s).
  const fluxEnvelope = new Float32Array(n);
  const decay = Math.exp(-1 / (FLUX_DECAY_TAU_S * rate));
  let envVal = 0;
  for (let i = 0; i < n; i++) {
    envVal = Math.max(flux[i]!, envVal * decay);
    fluxEnvelope[i] = clamp(envVal, 0, 1);
  }

  // Copy section and mood into Float32Arrays.
  const section = new Float32Array(n);
  const mood = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    section[i] = clamp(sectionNorm64[i]!, 0, 1);
    mood[i] = clamp(moodNorm64[i]!, 0, 1);
  }

  // R12: Deterministic top-2 macro-event selection.
  const macroEvents = selectMacroEvents({
    worldSeed,
    rate,
    musicEndS,
    percussiveIndex,
    meanActiveEnergy,
    meanActiveFlux,
    activeEnergy,
    activeBass,
    section,
    valley,
    buildup,
    climaxSpans,
  });

  // Smooth nebula canyon density curve: strongest in golden/harmonic stretches and amplified when nebula-rift is selected.
  const hasRift = macroEvents.some((e) => e.kind === 'nebula-rift');
  const rawCanyon = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (i >= musicEndFrame) continue;
    const h = starHeat[i]!;
    const goldenBand = smoothstep(0.18, 0.44, h) * (1 - 0.55 * smoothstep(0.72, 0.94, h));
    const baseGain = hasRift ? 0.55 + 0.45 * goldenBand : 0.65 * goldenBand * (1 - 0.5 * climaxWeight[i]!);
    rawCanyon[i] = clamp(baseGain * (1 - 0.35 * valley[i]!), 0, 1);
  }
  const canyonBlurred = blur2(rawCanyon, 1.5, rate);
  const canyonWeight = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    canyonWeight[i] = clamp(canyonBlurred[i]!, 0, 1);
  }

  const result: SolarLoomAnalysis = {
    rate,
    durationS,
    musicEndS,
    isSilent: false,
    isCalmEnding,
    peakEnergyRms,
    spectralCentroidHz,
    intensityCeiling,
    percussiveIndex,
    macroEvents,
    section,
    mood,
    valley,
    buildup,
    starHeat,
    fluxEnvelope,
    climaxWeight,
    canyonWeight,
    climaxSpans,
    rollEvents,
  };
  if (!bySeed) {
    bySeed = new Map();
    cache.set(timeline, bySeed);
  }
  bySeed.set(key, result);
  return result;
}

interface MacroInput {
  readonly worldSeed: Seed;
  readonly rate: number;
  readonly musicEndS: number;
  readonly percussiveIndex: number;
  readonly meanActiveEnergy: number;
  readonly meanActiveFlux: number;
  readonly activeEnergy: Float64Array;
  readonly activeBass: Float64Array;
  readonly section: Float32Array;
  readonly valley: Float32Array;
  readonly buildup: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
}

function selectMacroEvents(m: MacroInput): MacroEventPlacement[] {
  const tieSeed = deriveSeed(m.worldSeed, 'macro-tie');
  const tieBreak = (k: number) => (rand(tieSeed, k) - 0.5) * 0.06;

  const q85Bass = quantile(m.activeBass, 0.85);
  const dynRange = clamp(quantile(m.activeEnergy, 0.95) - quantile(m.activeEnergy, 0.15), 0, 1);

  const n = m.section.length;
  const musicFrames = Math.max(1, Math.min(n, Math.round(m.musicEndS * m.rate)));
  let maxBuildup = 0;
  let maxBuildupFrame = Math.floor(musicFrames * 0.45);
  let sumValley = 0;
  for (let i = 0; i < musicFrames; i++) {
    const b = m.buildup[i]!;
    if (b > maxBuildup) {
      maxBuildup = b;
      maxBuildupFrame = i;
    }
    sumValley += m.valley[i]!;
  }
  const meanValley = sumValley / musicFrames;

  // Asteroid belt anchor: strongest section frame in [0.15, 0.55] * musicEndS.
  const astLo = Math.floor(musicFrames * 0.15);
  const astHi = Math.max(astLo, Math.min(musicFrames - 1, Math.floor(musicFrames * 0.55)));
  let astAnchorFrame = Math.floor(musicFrames * 0.35);
  let astBest = -1;
  for (let i = astLo; i <= astHi; i++) {
    if (m.section[i]! > astBest) {
      astBest = m.section[i]!;
      astAnchorFrame = i;
    }
  }
  const astAnchorS = astAnchorFrame / m.rate;
  const astHalf = Math.max(10, m.musicEndS * 0.22);

  // Relativistic Black Hole anchor: longest/strongest climax span (or 0.68 * musicEndS).
  let bhAnchorS = m.musicEndS * 0.68;
  let bhBestSpan = -1;
  for (const span of m.climaxSpans) {
    const len = span.t1 - span.t0;
    if (len > bhBestSpan) {
      bhBestSpan = len;
      bhAnchorS = 0.5 * (span.t0 + span.t1);
    }
  }
  const bhHalf = Math.max(18, m.musicEndS * 0.28);

  // Ionic Comet anchor: peak buildup transition.
  const cometAnchorS = maxBuildupFrame / m.rate;

  const sideSign = (k: number) => (rand(tieSeed, 10 + k) < 0.5 ? -1 : 1);
  const candidates: MacroEventPlacement[] = [
    {
      kind: 'asteroid-belt',
      score: 0.70 * m.percussiveIndex + 0.30 * m.meanActiveFlux + tieBreak(0),
      anchorTimeS: astAnchorS,
      startS: Math.max(0, astAnchorS - astHalf),
      endS: Math.min(m.musicEndS, astAnchorS + astHalf),
      azimuthOffsetRad: sideSign(0) * (16 + rand(tieSeed, 20) * 14) * DEG,
      elevationOffsetRad: (rand(tieSeed, 30) * 16 - 8) * DEG,
    },
    {
      kind: 'kerr-black-hole',
      score: 0.60 * q85Bass + 0.40 * m.meanActiveEnergy + tieBreak(1),
      anchorTimeS: bhAnchorS,
      startS: Math.max(0, bhAnchorS - bhHalf),
      endS: Math.min(m.musicEndS + 5, bhAnchorS + bhHalf),
      azimuthOffsetRad: sideSign(1) * (20 + rand(tieSeed, 21) * 12) * DEG,
      elevationOffsetRad: (6 + rand(tieSeed, 31) * 10) * DEG * sideSign(11),
    },
    {
      kind: 'ionic-comet',
      score: 0.65 * dynRange + 0.35 * maxBuildup + tieBreak(2),
      anchorTimeS: cometAnchorS,
      startS: Math.max(0, cometAnchorS - 16),
      endS: Math.min(m.musicEndS, cometAnchorS + 18),
      azimuthOffsetRad: sideSign(2) * (18 + rand(tieSeed, 22) * 16) * DEG,
      elevationOffsetRad: (12 + rand(tieSeed, 32) * 14) * DEG,
    },
    {
      kind: 'nebula-rift',
      score: 0.60 * (1 - m.percussiveIndex) + 0.40 * meanValley + tieBreak(3),
      anchorTimeS: m.musicEndS * 0.5,
      startS: 0,
      endS: m.musicEndS + 5,
      azimuthOffsetRad: rand(tieSeed, 23) * 360 * DEG,
      elevationOffsetRad: (rand(tieSeed, 33) * 40 - 20) * DEG,
    },
  ];

  candidates.sort((a, b) => b.score - a.score || a.kind.localeCompare(b.kind));
  return candidates.slice(0, 2);
}
