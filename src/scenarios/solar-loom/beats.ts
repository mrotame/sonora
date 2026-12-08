// The Solar Loom v6: strictly scenario-isolated beat tracker & stateless beat-pulse evaluator.
// Pure, Worker- and Node-safe module (zero Three.js, zero DOM, zero imports from sibling scenarios).
// Derives deterministic whole-track beat timestamps (60..180 BPM autocorrelation + DP alignment)
// from the shared Timeline's 100 Hz flux, bass, and energy tracks, memoized ephemerally per Timeline.
import { SILENCE_LEVEL, type Timeline } from '../../audio/intelligence/timeline.ts';
import { smoothstep } from '../dynamics.ts';

export const SOLAR_LOOM_BEATS = {
  /** Supported global tempo range (BPM) and log-normal prior center/width (octaves). */
  minBpm: 60,
  maxBpm: 180,
  centreBpm: 120,
  octaveSigma: 1.0,
  /** Weight applied to positive bass rise alongside spectral flux in onset strength. */
  bassWeight: 1.5,
  /** Moving-mean high-pass window (seconds) applied to raw onset strength. */
  meanS: 0.4,
  /** Minimum raw onset standard deviation required to consider a track rhythmic (filters smooth ambient pads). */
  minRawStd: 0.015,
  /** Dynamic-programming tempo-period adherence weight (v11: tightened 100 -> 180 for steady rhythmic lock). */
  tightness: 180,
  /** Leading/trailing beat trim threshold as fraction of beat RMS onset. */
  trim: 0.5,
  /** Minimum normalized autocorrelation confidence required to lock onto discrete beats. */
  minConfidence: 0.12,
  /** Maximum inter-beat silence gap (seconds) before crossfading to smooth organic ambient fallback. */
  maxGapS: 1.6,
  /** Pre-beat smooth rise duration (seconds) so beat pulses reach full peak right on the beat. */
  attackS: 0.018,
} as const;

export interface SolarLoomBeatGrid {
  /** Strictly increasing beat timestamps (seconds); empty on silent or beatless tracks. */
  readonly beats: Float64Array;
  /** Normalized [0..1] onset intensity per beat (same length as beats). */
  readonly strengths: Float32Array;
  /** Estimated global tempo in [60..180] BPM, or 0 when silent / beatless. */
  readonly bpm: number;
  /** Nominal inter-beat period (60 / bpm) in seconds, or 0 when bpm === 0. */
  readonly periodS: number;
  /** Normalized [0..1] autocorrelation rhythmic reliability. */
  readonly confidence: number;
}

export interface FloatingRingBeatState {
  /** Beat-synchronized luminous & physical pulse intensity in [0..1] (0 on silence). */
  readonly pulse: number;
  /** Seconds elapsed since latest beat hit (drives standing-wave rim vibration phase; 0 on silence). */
  readonly ageS: number;
  /** True when operating in beatless ambient fallback mode. */
  readonly usingFallback: boolean;
}

const EMPTY_GRID: SolarLoomBeatGrid = {
  beats: new Float64Array(0),
  strengths: new Float32Array(0),
  bpm: 0,
  periodS: 0,
  confidence: 0,
};

const gridCache = new WeakMap<Timeline, SolarLoomBeatGrid>();
const bassGridCache = new WeakMap<Timeline, SolarLoomBeatGrid>();

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

/** Returns index of the last beat <= trackTime, or -1 if trackTime precedes all beats. */
function lastBeatIndexAtOrBefore(beats: Float64Array, t: number): number {
  let lo = 0;
  let hi = beats.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid]! <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

function runAutocorrDpTracker(
  timeline: Timeline,
  raw: Float64Array,
  minRawStd: number = SOLAR_LOOM_BEATS.minRawStd,
): SolarLoomBeatGrid {
  const { rate, tracks } = timeline.data;
  const energy = tracks.energy;
  const n = energy.length;
  const end = Math.min(n - 1, timeline.musicEndFrame);

  const halfWin = Math.max(1, Math.round((SOLAR_LOOM_BEATS.meanS * rate) / 2));
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    prefix[i + 1] = prefix[i]! + raw[i]!;
  }

  const onset = new Float64Array(n);
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - halfWin);
    const b = Math.min(n, i + halfWin + 1);
    const v = Math.max(0, raw[i]! - (prefix[b]! - prefix[a]!) / (b - a));
    onset[i] = v;
    sum += v;
    sumSq += v * v;
  }

  const mean = sum / n;
  const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  if (sd < minRawStd) {
    return EMPTY_GRID;
  }

  let zeroLagPower = 0;
  for (let i = 0; i < n; i++) {
    const scaled = onset[i]! / sd;
    onset[i] = scaled;
    zeroLagPower += scaled * scaled;
  }
  zeroLagPower /= n;

  // 2. Global tempo period via log-normal prior-weighted autocorrelation across [60..180] BPM.
  const lagLo = Math.max(2, Math.floor((60 * rate) / SOLAR_LOOM_BEATS.maxBpm));
  const lagHi = Math.ceil((60 * rate) / SOLAR_LOOM_BEATS.minBpm);
  const centreLag = (60 * rate) / SOLAR_LOOM_BEATS.centreBpm;

  let period = centreLag;
  let bestWeighted = -Infinity;
  let bestRawAc = 0;
  for (let lag = lagLo; lag <= lagHi && lag < n; lag++) {
    let ac = 0;
    const count = n - lag;
    for (let i = 0; i < count; i++) {
      ac += onset[i]! * onset[i + lag]!;
    }
    ac /= count;
    const octaveDiff = Math.log2(lag / centreLag) / SOLAR_LOOM_BEATS.octaveSigma;
    const prior = Math.exp(-0.5 * octaveDiff * octaveDiff);
    const weighted = ac * prior;
    if (weighted > bestWeighted) {
      bestWeighted = weighted;
      bestRawAc = ac;
      period = lag;
    }
  }

  const confidence = clamp(bestRawAc / Math.max(1e-6, zeroLagPower), 0, 1);
  if (confidence < SOLAR_LOOM_BEATS.minConfidence * 0.6 || period < 2) {
    return {
      beats: new Float64Array(0),
      strengths: new Float32Array(0),
      bpm: 0,
      periodS: 0,
      confidence,
    };
  }

  // 3. Dynamic-programming beat tracking (strong onsets spaced close to estimated period).
  const score = new Float64Array(n);
  const link = new Int32Array(n).fill(-1);
  const stepLo = Math.max(1, Math.round(period * 0.5));
  const stepHi = Math.max(stepLo + 1, Math.round(period * 2.0));

  for (let i = 0; i < n; i++) {
    let bestPrev = -1;
    let bestVal = 0;
    const maxStep = Math.min(stepHi, i);
    for (let s = stepLo; s <= maxStep; s++) {
      const logRatio = Math.log(s / period);
      const val = score[i - s]! - SOLAR_LOOM_BEATS.tightness * logRatio * logRatio;
      if (bestPrev < 0 || val > bestVal) {
        bestVal = val;
        bestPrev = i - s;
      }
    }
    if (bestPrev >= 0 && bestVal > 0) {
      score[i] = onset[i]! + bestVal;
      link[i] = bestPrev;
    } else {
      score[i] = onset[i]!;
    }
  }

  let last = end;
  const searchStart = Math.max(0, end - Math.round(period));
  for (let i = searchStart; i <= end; i++) {
    if (score[i]! > score[last]!) last = i;
  }

  const frames: number[] = [];
  for (let i = last; i >= 0; i = link[i]!) {
    frames.push(i);
  }
  frames.reverse();

  // Local onset peak within +-2 frames (20 ms tolerance around each beat).
  const onsetPeakAt = (f: number): number => {
    let peak = 0;
    const lo = Math.max(0, f - 2);
    const hi = Math.min(n - 1, f + 2);
    for (let k = lo; k <= hi; k++) {
      if (onset[k]! > peak) peak = onset[k]!;
    }
    return peak;
  };

  let sqSum = 0;
  for (let i = 0; i < frames.length; i++) {
    const p = onsetPeakAt(frames[i]!);
    sqSum += p * p;
  }
  const rms = Math.sqrt(sqSum / Math.max(1, frames.length));

  let trimLo = 0;
  let trimHi = frames.length;
  while (trimLo < trimHi && onsetPeakAt(frames[trimLo]!) < SOLAR_LOOM_BEATS.trim * rms) trimLo++;
  while (trimHi > trimLo && onsetPeakAt(frames[trimHi - 1]!) < SOLAR_LOOM_BEATS.trim * rms) trimHi--;

  const validFrames: number[] = [];
  for (let i = trimLo; i < trimHi; i++) {
    const f = frames[i]!;
    if (energy[f]! > SILENCE_LEVEL) validFrames.push(f);
  }

  const beats = new Float64Array(validFrames.length);
  const strengths = new Float32Array(validFrames.length);
  const normDenom = Math.max(1e-6, rms * 1.6);
  for (let i = 0; i < validFrames.length; i++) {
    const f = validFrames[i]!;
    beats[i] = f / rate;
    strengths[i] = clamp(onsetPeakAt(f) / normDenom, 0, 1);
  }

  const periodS = period / rate;
  const bpm = beats.length > 0 && periodS > 0 ? clamp(60 / periodS, SOLAR_LOOM_BEATS.minBpm, SOLAR_LOOM_BEATS.maxBpm) : 0;
  return {
    beats,
    strengths,
    bpm,
    periodS: bpm > 0 ? periodS : 0,
    confidence,
  };
}

function hasAudibleSignal(timeline: Timeline): boolean {
  const { energy } = timeline.data.tracks;
  const n = energy.length;
  const end = Math.min(n - 1, timeline.musicEndFrame);
  if (n < 4 || end < 4) return false;
  for (let i = 0; i <= end; i++) {
    if (energy[i]! > SILENCE_LEVEL) return true;
  }
  return false;
}

/**
 * Deterministic whole-track beat detection isolated to The Solar Loom.
 * Memoized ephemerally per Timeline in a WeakMap (zero persistent storage).
 */
export function detectSolarLoomBeats(timeline: Timeline): SolarLoomBeatGrid {
  const cached = gridCache.get(timeline);
  if (cached) return cached;

  if (!hasAudibleSignal(timeline)) {
    gridCache.set(timeline, EMPTY_GRID);
    return EMPTY_GRID;
  }

  const { bass, flux } = timeline.data.tracks;
  const n = flux.length;
  // 1. Onset strength envelope (spectral flux + positive bass rise) high-passed by local moving mean.
  const raw = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const bassRise = Math.max(0, bass[i]! - bass[i - 1]!);
    raw[i] = flux[i]! + SOLAR_LOOM_BEATS.bassWeight * bassRise;
  }

  const result = runAutocorrDpTracker(timeline, raw);
  gridCache.set(timeline, result);
  return result;
}

/**
 * Scenario-isolated low-end/kick beat detector for G3 track-encircling tunnel discs.
 * Tracks positive low-end rise (`max(0, bass[i] - bass[i - 1])`), automatically falling back
 * to `detectSolarLoomBeats(timeline)` when bass pulse confidence is below threshold or empty.
 */
export function detectSolarLoomBassBeats(timeline: Timeline): SolarLoomBeatGrid {
  const cached = bassGridCache.get(timeline);
  if (cached) return cached;

  if (!hasAudibleSignal(timeline)) {
    bassGridCache.set(timeline, EMPTY_GRID);
    return EMPTY_GRID;
  }

  const { bass } = timeline.data.tracks;
  const n = bass.length;
  const raw = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    raw[i] = Math.max(0, bass[i]! - bass[i - 1]!);
  }
  // Symmetric 3-frame smoothing [0.25, 0.5, 0.25] stabilizes kick/bass onset centers without introducing phase lag.
  const smoothed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? raw[i - 1]! : raw[i]!;
    const next = i + 1 < n ? raw[i + 1]! : raw[i]!;
    smoothed[i] = 0.25 * prev + 0.5 * raw[i]! + 0.25 * next;
  }

  const bassGrid = runAutocorrDpTracker(timeline, smoothed, 0.008);
  const resolved =
    bassGrid.confidence >= SOLAR_LOOM_BEATS.minConfidence && bassGrid.beats.length > 0
      ? bassGrid
      : detectSolarLoomBeats(timeline);
  bassGridCache.set(timeline, resolved);
  return resolved;
}

/**
 * Pure stateless O(log B) evaluator computing exact sub-frame beat pulse and beat age
 * for The Solar Loom's floating off-track rings at arbitrary trackTime.
 * Reconstructs identically regardless of call order or frame rate.
 */
export function evaluateFloatingRingBeat(
  grid: SolarLoomBeatGrid,
  trackTime: number,
  fallbackDrive: number,
  isSilent: boolean,
): FloatingRingBeatState {
  if (isSilent || trackTime < 0) {
    return { pulse: 0, ageS: 0, usingFallback: false };
  }

  const fbPulse = clamp(0.08 + 0.34 * smoothstep(0.08, 0.85, clamp(fallbackDrive, 0, 1)), 0, 0.42);
  const fbAge = trackTime * 0.25;

  if (grid.beats.length === 0 || grid.confidence < SOLAR_LOOM_BEATS.minConfidence) {
    return { pulse: fbPulse, ageS: fbAge, usingFallback: true };
  }

  const idx = lastBeatIndexAtOrBefore(grid.beats, trackTime);
  const nextIdx = idx + 1;
  const hasNext = nextIdx < grid.beats.length;
  const attackS = SOLAR_LOOM_BEATS.attackS;

  // Crisp short pre-beat rise (attackS) right into the next beat so peak lands dead-on at t === beats[nextIdx].
  let preAttackPulse = 0;
  let preAttackActive = false;
  if (hasNext) {
    const dtToNext = grid.beats[nextIdx]! - trackTime;
    if (dtToNext >= 0 && dtToNext <= attackS) {
      const nextWeight = 0.78 + 0.22 * (grid.strengths[nextIdx] ?? 0.5);
      preAttackPulse = smoothstep(attackS, 0, dtToNext) * nextWeight;
      preAttackActive = preAttackPulse > 0.01;
    }
  }

  if (idx < 0) {
    if (preAttackActive) {
      return { pulse: clamp(preAttackPulse, 0, 1), ageS: 0, usingFallback: false };
    }
    return { pulse: fbPulse * 0.75, ageS: fbAge, usingFallback: true };
  }

  const tPrev = grid.beats[idx]!;
  const dtSince = Math.max(0, trackTime - tPrev);
  const localPeriod = hasNext
    ? clamp(grid.beats[nextIdx]! - tPrev, 0.25, 1.25)
    : clamp(grid.periodS || 0.5, 0.25, 1.25);

  const tau = clamp(localPeriod * 0.34, 0.085, 0.28);
  const weight = 0.78 + 0.22 * (grid.strengths[idx] ?? 0.5);
  const decayPulse = Math.exp(-dtSince / tau) * weight;
  const beatPulse = clamp(Math.max(decayPulse, preAttackPulse), 0, 1);
  const beatAge = preAttackPulse > decayPulse ? 0 : dtSince;

  // Crossfade gracefully over 0.45 s into smooth organic fallback during long beatless gaps.
  if (dtSince > SOLAR_LOOM_BEATS.maxGapS && !preAttackActive) {
    const fbBlend = smoothstep(SOLAR_LOOM_BEATS.maxGapS, SOLAR_LOOM_BEATS.maxGapS + 0.45, dtSince);
    const pulse = beatPulse + (fbPulse - beatPulse) * fbBlend;
    return {
      pulse: clamp(pulse, 0, 1),
      ageS: fbBlend > 0.5 ? fbAge : beatAge,
      usingFallback: fbBlend > 0.5,
    };
  }

  return {
    pulse: beatPulse,
    ageS: beatAge,
    usingFallback: false,
  };
}
