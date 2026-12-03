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
import type { TrackPath } from '../types.ts';

export type MacroEventKind = 'asteroid-belt' | 'kerr-black-hole' | 'ionic-comet' | 'nebula-rift';

export const CLIMAX_FOCUS = {
  none: 0,
  portalsSingularity: 1,
  asteroidBelt: 2,
  canyonSpires: 3,
} as const;

export type ClimaxFocusCode = (typeof CLIMAX_FOCUS)[keyof typeof CLIMAX_FOCUS];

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

export interface BackgroundGalaxySpec {
  readonly id: number;
  readonly startS: number;
  readonly endS: number;
  readonly fadeInS: number;
  readonly fadeOutS: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
  readonly driftX: number;
  readonly driftY: number;
  readonly driftZ: number;
  readonly angularRadiusRad: number;
  readonly tiltAspect: number;
  readonly orientationRad: number;
  readonly armCount: 2 | 3;
  readonly spinDirection: -1 | 1;
  readonly paletteVariant: number;
  readonly seedPhase: number;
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
  /** Per-frame climax hero focus budget (0 = none/calm/moderate, 1 = portals/BH, 2 = asteroids, 3 = canyon/spires). */
  readonly climaxFocus: Uint8Array;
  /** Deterministic staggered background spiral galaxies with star/BH angular clearance. */
  readonly galaxies: readonly BackgroundGalaxySpec[];
  /** Monotonic pre-integrated cumulative galaxy spin angle (radians) at 100 Hz driven by musical rhythm. */
  readonly galaxySpinPhase: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
  readonly rollEvents: readonly RollEvent[];
}

export const BH_PHYSICAL_SHADOW_R = 32.0;
export const COMET_MIN_CLEARANCE_M = 580.0;

export interface BlackHoleFlybySpec {
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  readonly shadowRadiusM: number;
  readonly outerDiskRadiusM: number;
  readonly flankSide: -1 | 1;
  readonly minTrackClearanceM: number;
  readonly approachDirX: number;
  readonly approachDirY: number;
  readonly approachDirZ: number;
}

export interface CometFlybyState {
  readonly visible: boolean;
  readonly visibility: number;
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  readonly ionDirX: number;
  readonly ionDirY: number;
  readonly ionDirZ: number;
  readonly dustCurveX: number;
  readonly dustCurveY: number;
  readonly dustCurveZ: number;
  readonly camDistanceM: number;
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

function computeStarDirection(worldSeed: Seed): [number, number, number] {
  const s = deriveSeed(worldSeed, 'star-orbit');
  const offAxis = (8 + rand(s, 0) * 6) * DEG;
  const phi = (20 + rand(s, 1) * 140) * DEG;
  const sinA = Math.sin(offAxis);
  const sx = sinA * Math.cos(phi);
  const sy = sinA * Math.sin(phi);
  const sz = -Math.cos(offAxis);
  const len = Math.hypot(sx, sy, sz) || 1;
  return [sx / len, sy / len, sz / len];
}

function buildGalaxySchedule(
  worldSeed: Seed,
  durationS: number,
  musicEndS: number,
  isSilent: boolean,
  hasBlackHole: boolean,
): BackgroundGalaxySpec[] {
  const gSeed = deriveSeed(worldSeed, 'bg-galaxies');
  const star = computeStarDirection(worldSeed);
  const starCosLimit = Math.cos(30 * DEG); // >= 30° (> 28° requirement)
  const bhCosLimit = Math.cos(36 * DEG);   // >= 36° (> 32° requirement)
  const bhOppSide = star[0] >= 0 ? -1 : 1;
  // Approximate BH approach cone opposite star in forward/lateral hemisphere.
  const bhApproxLen = Math.hypot(bhOppSide * 0.62, 0.16, -0.77);
  const bhApprox: [number, number, number] = [
    (bhOppSide * 0.62) / bhApproxLen,
    0.16 / bhApproxLen,
    -0.77 / bhApproxLen,
  ];

  const count = isSilent
    ? 2
    : musicEndS < 30
      ? 2 + (rand(gSeed, 0) < 0.5 ? 1 : 0)
      : 4 + Math.floor(rand(gSeed, 0) * 4); // 4..7 on full-length tracks

  const totalSpan = Math.max(durationS, 12);
  const step = totalSpan / count;
  const result: BackgroundGalaxySpec[] = [];

  for (let i = 0; i < count; i++) {
    const startS = i === 0 ? 0 : Math.max(0, i * step - Math.min(3.0, step * 0.15));
    const endS = i === count - 1 ? totalSpan : Math.min(totalSpan, (i + 1) * step + Math.min(3.0, step * 0.15));
    const winLen = Math.max(4, endS - startS);
    const fadeInS = Math.min(3.5, winLen * 0.25);
    const fadeOutS = Math.min(4.0, winLen * 0.25);

    let dx = 0;
    let dy = 0;
    let dz = -1;
    for (let attempt = 0; attempt < 64; attempt++) {
      const h = (i * 64 + attempt) * 7;
      const az = (rand(gSeed, 10 + h) * 2 - 1) * 140 * DEG;
      const el = (rand(gSeed, 11 + h) * 110 - 40) * DEG;
      const ce = Math.cos(el);
      dx = ce * Math.sin(az);
      dy = Math.sin(el);
      dz = -ce * Math.cos(az);
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len;
      dy /= len;
      dz /= len;

      const dotStar = dx * star[0] + dy * star[1] + dz * star[2];
      if (dotStar > starCosLimit) continue;
      if (hasBlackHole) {
        const dotBh = dx * bhApprox[0] + dy * bhApprox[1] + dz * bhApprox[2];
        if (dotBh > bhCosLimit) continue;
      }
      break;
    }

    // Tangent drift vector (~6..10 deg across active window).
    const driftMag = (6 + rand(gSeed, 500 + i * 5) * 4) * DEG;
    const rawTx = -dz;
    const rawTy = 0.25 * (rand(gSeed, 501 + i * 5) - 0.5);
    const rawTz = dx;
    const dotN = rawTx * dx + rawTy * dy + rawTz * dz;
    const tx = rawTx - dx * dotN;
    const ty = rawTy - dy * dotN;
    const tz = rawTz - dz * dotN;
    const tLen = Math.hypot(tx, ty, tz) || 1;

    result.push({
      id: i,
      startS,
      endS,
      fadeInS,
      fadeOutS,
      dirX: dx,
      dirY: dy,
      dirZ: dz,
      driftX: (tx / tLen) * driftMag,
      driftY: (ty / tLen) * driftMag,
      driftZ: (tz / tLen) * driftMag,
      angularRadiusRad: (5.5 + rand(gSeed, 600 + i * 7) * 4.0) * DEG, // 5.5°..9.5°
      tiltAspect: 1.25 + rand(gSeed, 601 + i * 7) * 0.90,
      orientationRad: rand(gSeed, 602 + i * 7) * Math.PI * 2,
      armCount: rand(gSeed, 603 + i * 7) < 0.65 ? 2 : 3,
      spinDirection: rand(gSeed, 604 + i * 7) < 0.5 ? -1 : 1,
      paletteVariant: rand(gSeed, 605 + i * 7),
      seedPhase: rand(gSeed, 606 + i * 7),
    });
  }

  return result;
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

/** Stateless nearest-frame lookup into the deterministic climax hero-focus budget at track time t. */
export function sampleClimaxFocus(analysis: SolarLoomAnalysis, timeS: number): ClimaxFocusCode {
  const curve = analysis.climaxFocus;
  const n = curve.length;
  if (n === 0) return CLIMAX_FOCUS.none;
  const idx = clamp(Math.round(timeS * analysis.rate), 0, n - 1);
  return curve[idx]! as ClimaxFocusCode;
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
    const galaxySpinPhase = new Float32Array(n);
    for (let i = 1; i < n; i++) {
      galaxySpinPhase[i] = galaxySpinPhase[i - 1]! + 0.085 / rate;
    }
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
      climaxFocus: new Uint8Array(n),
      galaxies: buildGalaxySchedule(worldSeed, durationS, musicEndS, true, false),
      galaxySpinPhase,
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

  // Climax-only hero budgeting: calm/moderate passages stay CLIMAX_FOCUS.none; intense stretches
  // highlight at most two complementary hero groups rather than stacking every element at once.
  const climaxFocus = new Uint8Array(n);
  const bhEvent = macroEvents.find((e) => e.kind === 'kerr-black-hole');
  const astEvent = macroEvents.find((e) => e.kind === 'asteroid-belt');
  const astCoreLo = astEvent ? astEvent.startS + 0.15 * (astEvent.endS - astEvent.startS) : 1;
  const astCoreHi = astEvent ? astEvent.endS - 0.15 * (astEvent.endS - astEvent.startS) : -1;
  const focusSeed = deriveSeed(worldSeed, 'climax-focus');
  let spanOrdinal = 0;
  let inIntenseSpan = false;
  let spanFallbackFocus: ClimaxFocusCode = CLIMAX_FOCUS.portalsSingularity;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const isIntense = i < musicEndFrame && (starHeat[i]! > 0.58 || climaxWeight[i]! > 0.30);
    if (!isIntense) {
      inIntenseSpan = false;
      climaxFocus[i] = CLIMAX_FOCUS.none;
      continue;
    }
    if (!inIntenseSpan) {
      inIntenseSpan = true;
      const parity = ((spanOrdinal + (rand(focusSeed, spanOrdinal) < 0.5 ? 0 : 1)) & 1) === 0;
      spanFallbackFocus = parity ? CLIMAX_FOCUS.portalsSingularity : CLIMAX_FOCUS.canyonSpires;
      spanOrdinal++;
    }
    if (bhEvent && t >= bhEvent.startS && t <= bhEvent.endS) {
      climaxFocus[i] = CLIMAX_FOCUS.portalsSingularity;
    } else if (astEvent && t >= astCoreLo && t <= astCoreHi) {
      climaxFocus[i] = CLIMAX_FOCUS.asteroidBelt;
    } else {
      climaxFocus[i] = spanFallbackFocus;
    }
  }

  const galaxies = buildGalaxySchedule(worldSeed, durationS, musicEndS, false, Boolean(bhEvent));
  const galaxySpinPhase = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    const drive = clamp(0.45 * fluxEnvelope[i]! + 0.35 * section[i]! + 0.20 * (bass[i] ?? 0), 0, 1);
    const omega = 0.08 + 0.42 * drive;
    galaxySpinPhase[i] = galaxySpinPhase[i - 1]! + omega / rate;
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
    climaxFocus,
    galaxies,
    galaxySpinPhase,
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

  // Relativistic Black Hole anchor: longest/strongest climax span (or 0.66 * musicEndS).
  let bhAnchorS = m.musicEndS * 0.66;
  let bhBestSpan = -1;
  for (const span of m.climaxSpans) {
    const len = span.t1 - span.t0;
    if (len > bhBestSpan) {
      bhBestSpan = len;
      bhAnchorS = 0.5 * (span.t0 + span.t1);
    }
  }
  // Concise fly-by window: 14–26 s (<= 18% of full-length songs) with asymmetric buildup/exit framing.
  const bhTotalSpan =
    m.musicEndS >= 85
      ? clamp(Math.min(26, 0.18 * m.musicEndS), 14, 26)
      : Math.min(Math.max(10, 0.24 * m.musicEndS), 20);
  const bhStartS = Math.max(0, bhAnchorS - 0.62 * bhTotalSpan);
  const bhEndS = Math.min(m.musicEndS + 3, bhAnchorS + 0.38 * bhTotalSpan);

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
      startS: bhStartS,
      endS: bhEndS,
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

/**
 * Computes the fixed 3D orbital fly-by placement for the Relativistic Black Hole (SC-003):
 * laterally opposite the Living Star, inside [580, 920] m at climax anchor, <= 1,850 m at entry,
 * >= 360 m clearance from the track corridor, and physically passed behind/lateral by endS.
 */
export function computeBlackHoleFlyby(
  path: TrackPath,
  bhEvent: MacroEventPlacement,
  starDir: readonly [number, number, number],
  worldSeed: Seed,
): BlackHoleFlybySpec {
  const poseFn = path.poseAt;
  const anchorPose = poseFn
    ? poseFn(bhEvent.anchorTimeS)
    : { x: 0, y: 0, z: -2000, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0, roll: 0 };
  const exitPose = poseFn ? poseFn(bhEvent.endS) : anchorPose;

  // Horizontal right axis at anchor (roll-immune lateral placement).
  let hx = -anchorPose.fz;
  let hz = anchorPose.fx;
  const hLen = Math.hypot(hx, hz);
  if (hLen > 1e-4) {
    hx /= hLen;
    hz /= hLen;
  } else {
    hx = 1;
    hz = 0;
  }

  const starDotH = starDir[0] * hx + starDir[2] * hz;
  const flankSide: -1 | 1 = starDotH >= 0 ? -1 : 1;
  const bhSeed = deriveSeed(worldSeed, 'bh-flyby');
  let latDist = 640 + rand(bhSeed, 0) * 100; // 640..740 m nominal lateral offset
  const elev = 95 + rand(bhSeed, 1) * 75;   // 95..170 m above horizon
  let fwdOff = 120 + rand(bhSeed, 2) * 80;  // slightly ahead at climax anchor, passed by endS

  let wx = anchorPose.x + hx * (flankSide * latDist) + anchorPose.fx * fwdOff;
  let wy = anchorPose.y + elev + anchorPose.fy * fwdOff;
  let wz = anchorPose.z + hz * (flankSide * latDist) + anchorPose.fz * fwdOff;

  // Ensure physical pass-by exit (dot(toBh, exitFwd) <= 0.25) and >= 360 m track clearance.
  for (let iter = 0; iter < 6; iter++) {
    const toExitX = wx - exitPose.x;
    const toExitY = wy - exitPose.y;
    const toExitZ = wz - exitPose.z;
    const exitDist = Math.max(1e-4, Math.hypot(toExitX, toExitY, toExitZ));
    const exitDot = (toExitX * exitPose.fx + toExitY * exitPose.fy + toExitZ * exitPose.fz) / exitDist;
    if (exitDot > 0.22) {
      fwdOff -= (exitDot - 0.12) * exitDist * 0.7;
    }

    let minClear = Infinity;
    if (poseFn) {
      const scanLo = Math.max(0, bhEvent.startS - 2);
      const scanHi = bhEvent.endS + 2;
      for (let t = scanLo; t <= scanHi; t += 0.5) {
        const p = poseFn(t);
        const d = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
        if (d < minClear) minClear = d;
      }
    }
    if (minClear < 380) {
      latDist += 390 - minClear;
    }

    wx = anchorPose.x + hx * (flankSide * latDist) + anchorPose.fx * fwdOff;
    wy = anchorPose.y + elev + anchorPose.fy * fwdOff;
    wz = anchorPose.z + hz * (flankSide * latDist) + anchorPose.fz * fwdOff;
    if (exitDot <= 0.22 && minClear >= 380) break;
  }

  let minTrackClearanceM = Infinity;
  if (poseFn) {
    const scanLo = Math.max(0, bhEvent.startS - 2);
    const scanHi = bhEvent.endS + 2;
    for (let t = scanLo; t <= scanHi; t += 0.25) {
      const p = poseFn(t);
      const d = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
      if (d < minTrackClearanceM) minTrackClearanceM = d;
    }
  } else {
    minTrackClearanceM = latDist;
  }

  const appPose = poseFn ? poseFn(Math.max(0, bhEvent.anchorTimeS - 8)) : anchorPose;
  const ax = wx - appPose.x;
  const ay = wy - appPose.y;
  const az = wz - appPose.z;
  const aLen = Math.max(1e-5, Math.hypot(ax, ay, az));

  return {
    wx,
    wy,
    wz,
    shadowRadiusM: BH_PHYSICAL_SHADOW_R,
    outerDiskRadiusM: BH_PHYSICAL_SHADOW_R * 3.75,
    flankSide,
    minTrackClearanceM,
    approachDirX: ax / aLen,
    approachDirY: ay / aLen,
    approachDirZ: az / aLen,
  };
}

/**
 * Pure stateless evaluator for the mid-far 3D Ionic Comet fly-by (SC-002):
 * guarantees camDistanceM >= 580 m (nominal 600..950 m) across the entire window,
 * straight ionDir = -starDir, and strictly orthogonal dustCurve.
 */
export function evaluateCometFlyby(
  path: TrackPath,
  cometEvent: MacroEventPlacement,
  starDir: readonly [number, number, number],
  trackTime: number,
  cameraPos: readonly [number, number, number],
): CometFlybyState {
  const smooth = (edge0: number, edge1: number, x: number) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const visibility =
    smooth(cometEvent.startS, cometEvent.startS + 4.0, trackTime) *
    smooth(cometEvent.endS, cometEvent.endS - 5.0, trackTime);
  const visible = visibility > 0.01;

  // Straight ion tail strictly anti-solar.
  const sLen = Math.max(1e-5, Math.hypot(starDir[0], starDir[1], starDir[2]));
  const ionDirX = -starDir[0] / sLen;
  const ionDirY = -starDir[1] / sLen;
  const ionDirZ = -starDir[2] / sLen;

  const poseFn = path.poseAt;
  const clampedT = clamp(trackTime, cometEvent.startS, cometEvent.endS);
  const coMovingT = cometEvent.anchorTimeS + (clampedT - cometEvent.anchorTimeS) * 0.55;
  const refPose = poseFn
    ? poseFn(coMovingT)
    : { x: 0, y: 0, z: -200, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0, roll: 0 };

  let hx = -refPose.fz;
  let hz = refPose.fx;
  const hLen = Math.hypot(hx, hz);
  if (hLen > 1e-4) {
    hx /= hLen;
    hz /= hLen;
  } else {
    hx = 1;
    hz = 0;
  }

  const dt = clampedT - cometEvent.anchorTimeS;
  const sideSign = cometEvent.azimuthOffsetRad >= 0 ? 1 : -1;
  const latOff = sideSign * (510 - dt * 6);
  const vertOff = 235 + dt * 3;
  const fwdOff = 520 - dt * 7;

  let wx = refPose.x + hx * latOff + refPose.fx * fwdOff;
  let wy = refPose.y + vertOff + refPose.fy * fwdOff;
  let wz = refPose.z + hz * latOff + refPose.fz * fwdOff;

  let dx = wx - cameraPos[0];
  let dy = wy - cameraPos[1];
  let dz = wz - cameraPos[2];
  let camDistanceM = Math.hypot(dx, dy, dz);
  if (camDistanceM < 620) {
    const scale = 620 / Math.max(1e-3, camDistanceM);
    dx *= scale;
    dy *= scale;
    dz *= scale;
    wx = cameraPos[0] + dx;
    wy = cameraPos[1] + dy;
    wz = cameraPos[2] + dz;
    camDistanceM = 620;
  }

  // Dust tail curves gently outward away from track corridor & orthogonal to ionDir.
  const rawCurveX = hx * sideSign * 0.72 + refPose.fx * 0.35;
  const rawCurveY = 0.25;
  const rawCurveZ = hz * sideSign * 0.72 + refPose.fz * 0.35;
  const dotIon = rawCurveX * ionDirX + rawCurveY * ionDirY + rawCurveZ * ionDirZ;
  let cx = rawCurveX - ionDirX * dotIon;
  let cy = rawCurveY - ionDirY * dotIon;
  let cz = rawCurveZ - ionDirZ * dotIon;
  let cLen = Math.hypot(cx, cy, cz);
  if (cLen < 1e-4) {
    // Fallback orthogonal vector if rawCurve was parallel to ionDir.
    cx = Math.abs(ionDirY) < 0.9 ? -ionDirZ : 0;
    cy = Math.abs(ionDirY) < 0.9 ? 0 : -ionDirZ;
    cz = Math.abs(ionDirY) < 0.9 ? ionDirX : ionDirY;
    cLen = Math.max(1e-4, Math.hypot(cx, cy, cz));
  }

  return {
    visible,
    visibility,
    wx,
    wy,
    wz,
    ionDirX,
    ionDirY,
    ionDirZ,
    dustCurveX: cx / cLen,
    dustCurveY: cy / cLen,
    dustCurveZ: cz / cLen,
    camDistanceM,
  };
}
