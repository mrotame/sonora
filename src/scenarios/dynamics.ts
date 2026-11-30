// Shared pure musical-dynamics signal-shaping and interval-selection utilities.
// Pure TypeScript, DOM-free and Three.js-free (safe for Web Worker and Node tests).

export interface TimeSpan {
  readonly t0: number;
  readonly t1: number;
}

export interface NormalizationOptions {
  readonly lowQ?: number;
  readonly highQ?: number;
  readonly minSpread?: number;
}

export interface ClimaxOptions {
  /** Target top fraction of active frames, e.g. 0.18 (Synthwave) or 0.20 (Voxel Nether). */
  readonly share: number;
  readonly minSpanS: number;
  readonly minGapS: number;
  readonly startFrame?: number;
  readonly endFrame?: number;
}

export interface ArcSignals {
  readonly valley: Float32Array;
  readonly buildup: Float32Array;
}

/** Smooth Hermite interpolation between edges `a` and `b` (supports both `a < b` and `a > b`). */
export function smoothstep(a: number, b: number, x: number): number {
  if (a === b) return x >= b ? 1 : 0;
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** Running mean over [i - r, i + r], clamped at the ends (prefix sums, O(n)). Centered (zero-lag). */
export function boxBlur(src: Float64Array, r: number): Float64Array {
  const n = src.length;
  if (n === 0) return new Float64Array(0);
  const radius = Math.max(0, Math.floor(r));
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i]! + src[i]!;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - radius);
    const hi = Math.min(n - 1, i + radius);
    out[i] = (prefix[hi + 1]! - prefix[lo]!) / (hi - lo + 1);
  }
  return out;
}

/** Two centered box-blur passes of half-width `seconds` at sample rate `rate` Hz. */
export function blur2(src: Float64Array, seconds: number, rate: number): Float64Array {
  if (src.length === 0) return new Float64Array(0);
  const r = Math.max(1, Math.round(seconds * rate));
  return boxBlur(boxBlur(src, r), r);
}

/** Value at quantile q (0..1) of the samples. Returns 0 for an empty array. */
export function quantile(values: Float64Array, q: number): number {
  if (values.length === 0) return 0;
  const sorted = Float64Array.from(values).sort();
  const clampedQ = Math.min(1, Math.max(0, q));
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(clampedQ * (sorted.length - 1))))]!;
}

/**
 * Mean-centered piecewise normalization into [0, 1] over active (non-silent) frames.
 * Values below the active mean map to [0, 0.5); values above map to [0.5, 1].
 * Returns a flat 0.5 curve if active frames < 2 or spread < minSpread.
 */
export function meanCenteredNormalize(
  curve: Float64Array,
  energy: ArrayLike<number>,
  silenceLevel: number,
  options?: NormalizationOptions,
): { normalized: Float64Array; activeSpread: number; isSilent: boolean } {
  const n = curve.length;
  const normalized = new Float64Array(n);
  if (n === 0) return { normalized, activeSpread: 0, isSilent: true };

  const lowQ = options?.lowQ ?? 0.02;
  const highQ = options?.highQ ?? 0.98;
  const minSpread = options?.minSpread ?? 1e-9;

  let activeCount = 0;
  for (let i = 0; i < n; i++) {
    if ((energy[i] ?? 0) > silenceLevel) activeCount++;
  }
  if (activeCount < 2) {
    normalized.fill(0.5);
    return { normalized, activeSpread: 0, isSilent: true };
  }

  const active = new Float64Array(activeCount);
  let sum = 0;
  for (let i = 0, w = 0; i < n; i++) {
    if ((energy[i] ?? 0) > silenceLevel) {
      const v = curve[i]!;
      active[w++] = v;
      sum += v;
    }
  }

  const lo = quantile(active, lowQ);
  const hi = quantile(active, highQ);
  const activeSpread = Math.max(0, hi - lo);
  if (activeSpread < minSpread) {
    normalized.fill(0.5);
    return { normalized, activeSpread, isSilent: false };
  }

  const rawAvg = sum / activeCount;
  const eps = Math.min(1e-6, activeSpread * 0.25);
  const avg = Math.min(hi - eps, Math.max(lo + eps, rawAvg));
  const upperSpan = hi - avg;
  const lowerSpan = avg - lo;

  for (let i = 0; i < n; i++) {
    const v = curve[i]!;
    if (v >= avg) {
      const u = upperSpan > 0 ? Math.min(1, Math.max(0, (v - avg) / upperSpan)) : 0;
      normalized[i] = 0.5 + 0.5 * u;
    } else {
      const u = lowerSpan > 0 ? Math.min(1, Math.max(0, (v - lo) / lowerSpan)) : 0;
      normalized[i] = 0.5 * u;
    }
  }

  return { normalized, activeSpread, isSilent: false };
}

/**
 * Smooth C-infinity S-curve slope saturation using tanh.
 * Symmetric when maxClimb === -maxDescent; C1-continuous with unit slope at 0 when asymmetric.
 */
export function sigmoidSlope(raw: number, maxDescent: number, maxClimb: number): number {
  if (raw >= 0) {
    if (maxClimb <= 0) return 0;
    return maxClimb * Math.tanh(raw / maxClimb);
  }
  const descentLimit = Math.abs(maxDescent);
  if (descentLimit <= 0) return 0;
  return descentLimit * Math.tanh(raw / descentLimit);
}

/**
 * Endpoint-normalized logistic S-curve mapping [0, 1] -> [0, 1] with f(0)=0, f(0.5)=0.5, f(1)=1.
 */
export function sigmoidResponse(x: number, steepness = 5.5): number {
  const c = Math.min(1, Math.max(0, x));
  if (steepness <= 1e-6) return c;
  const sig = (v: number) => 1 / (1 + Math.exp(-steepness * (v - 0.5)));
  const s0 = sig(0);
  const s1 = sig(1);
  return (sig(c) - s0) / (s1 - s0);
}

/**
 * Iterative bounded contrast boost: repeatedly invokes `computeSlope(gainMultiplier)`
 * until robust slope contrast (p95 - p05) >= minContrast or maxIterations is reached.
 * Returns immediately with gain = 1 when `isSilent` is true.
 */
export function boostSlopeContrast(options: {
  isSilent: boolean;
  minContrast: number;
  stepFactor?: number;
  maxBoost?: number;
  maxIterations?: number;
  computeSlope: (gainMultiplier: number) => Float64Array;
}): Float64Array {
  const {
    isSilent,
    minContrast,
    stepFactor = 1.25,
    maxBoost = 3.5,
    maxIterations = 6,
    computeSlope,
  } = options;

  let gain = 1;
  let slope = computeSlope(gain);
  if (isSilent || slope.length < 2 || minContrast <= 0) return slope;

  let contrast = quantile(slope, 0.95) - quantile(slope, 0.05);
  if (contrast <= 1e-9) return slope;

  for (let iter = 0; iter < maxIterations && contrast < minContrast && gain < maxBoost; iter++) {
    gain = Math.min(maxBoost, gain * stepFactor);
    slope = computeSlope(gain);
    contrast = quantile(slope, 0.95) - quantile(slope, 0.05);
  }

  return slope;
}

/**
 * Deterministically selects contiguous time spans covering the top `share` most intense
 * frames within [startFrame, endFrame]. Returns [] for silent or flat curves.
 */
export function selectClimaxSpans(
  intensity: Float64Array,
  energy: ArrayLike<number>,
  silenceLevel: number,
  rate: number,
  options: ClimaxOptions,
): TimeSpan[] {
  const n = intensity.length;
  if (n < 2 || rate <= 0 || options.share <= 0) return [];

  const start = Math.max(0, Math.min(n - 1, options.startFrame ?? 0));
  const end = Math.max(start, Math.min(n - 1, options.endFrame ?? (n - 1)));
  if (end <= start) return [];

  let activeCount = 0;
  for (let i = start; i <= end; i++) {
    if ((energy[i] ?? 0) > silenceLevel) activeCount++;
  }
  if (activeCount < 2) return [];

  const active = new Float64Array(activeCount);
  for (let i = start, w = 0; i <= end; i++) {
    if ((energy[i] ?? 0) > silenceLevel) active[w++] = intensity[i]!;
  }

  const lo = quantile(active, 0.02);
  const hi = quantile(active, 0.98);
  if (hi - lo < 1e-4) return [];

  const threshold = quantile(active, Math.min(1, Math.max(0, 1 - options.share)));

  // Collect raw contiguous runs above threshold.
  const raw: { t0: number; t1: number }[] = [];
  let runStart = -1;
  for (let i = start; i <= end; i++) {
    const activeAbove = (energy[i] ?? 0) > silenceLevel && intensity[i]! >= threshold;
    if (activeAbove && runStart < 0) {
      runStart = i;
    } else if (!activeAbove && runStart >= 0) {
      raw.push({ t0: runStart / rate, t1: i / rate });
      runStart = -1;
    }
  }
  if (runStart >= 0) {
    raw.push({ t0: runStart / rate, t1: (end + 1) / rate });
  }
  if (raw.length === 0) return [];

  // Merge spans separated by gaps shorter than minGapS.
  const merged: { t0: number; t1: number }[] = [raw[0]!];
  for (let i = 1; i < raw.length; i++) {
    const prev = merged[merged.length - 1]!;
    const cur = raw[i]!;
    if (cur.t0 - prev.t1 < options.minGapS) {
      prev.t1 = cur.t1;
    } else {
      merged.push({ t0: cur.t0, t1: cur.t1 });
    }
  }

  // Keep only spans at least minSpanS long.
  return merged.filter((span) => span.t1 - span.t0 >= options.minSpanS);
}

/**
 * Computes deterministic, zero-lag musical valley and pre-climax buildup curves in [0, 1].
 * Both arrays are identically 0 on silent tracks.
 */
export function valleyAndBuildupCurves(
  detail: Float64Array,
  energy: ArrayLike<number>,
  silenceLevel: number,
  rate: number,
): ArcSignals {
  const n = detail.length;
  const valley = new Float32Array(n);
  const buildup = new Float32Array(n);
  if (n < 2 || rate <= 0) return { valley, buildup };

  let maxEnergy = 0;
  for (let i = 0; i < n; i++) {
    const e = energy[i] ?? 0;
    if (e > maxEnergy) maxEnergy = e;
  }
  if (maxEnergy <= silenceLevel) return { valley, buildup };

  // Context (~14 s centered blur) for detecting sustained drops below local surroundings.
  const context = blur2(detail, 7.0, rate);

  // Prefix sums for O(n) lead (0.6 s ahead) vs. trail (3.5 s behind) rise comparison.
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i]! + detail[i]!;
  const leadWin = Math.max(1, Math.round(0.6 * rate));
  const trailWin = Math.max(1, Math.round(3.5 * rate));

  const rawValley = new Float64Array(n);
  const rawBuildup = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if ((energy[i] ?? 0) <= silenceLevel) continue;
    const d = detail[i]!;

    const drop = context[i]! - d;
    rawValley[i] = smoothstep(0.08, 0.28, drop) * smoothstep(0.65, 0.2, d);

    const leadHi = Math.min(n - 1, i + leadWin);
    const leadMean = (prefix[leadHi + 1]! - prefix[i]!) / (leadHi - i + 1);
    const trailLo = Math.max(0, i - trailWin);
    const trailMean = (prefix[i + 1]! - prefix[trailLo]!) / (i - trailLo + 1);
    const rise = leadMean - trailMean;
    rawBuildup[i] = smoothstep(0.08, 0.28, rise) * smoothstep(0.2, 0.65, d);
  }

  const smoothValley = blur2(rawValley, 0.25, rate);
  const smoothBuildup = blur2(rawBuildup, 0.25, rate);

  for (let i = 0; i < n; i++) {
    if ((energy[i] ?? 0) <= silenceLevel) {
      valley[i] = 0;
      buildup[i] = 0;
    } else {
      valley[i] = Math.min(1, Math.max(0, smoothValley[i]!));
      buildup[i] = Math.min(1, Math.max(0, smoothBuildup[i]!));
    }
  }

  return { valley, buildup };
}
