// Whole-track signal analysis: energy, three frequency bands and spectral flux
// at a fixed rate. Pure and DOM-free (runs in the Worker and in Node tests).
// Output is normalized per track so scenarios get comparable 0..1 ranges; this
// does not alter the PCM (which is never normalized, TECHNICAL_ARCHITECTURE 5.2).
import { FFT } from './fft.ts';
import {
  SPECTRUM_BAND_COUNT,
  TRACK_NAMES,
  type TimelineData,
  type TrackName,
} from '../intelligence/timeline.ts';

export const FEATURE_RATE_HZ = 100;
const WINDOW = 2048;
const BASS_RANGE_HZ: [number, number] = [20, 150];
const MID_RANGE_HZ: [number, number] = [150, 2000];
const HIGH_RANGE_HZ: [number, number] = [2000, 12000];
const SPECTRUM_MIN_HZ = 28;
const SPECTRUM_MAX_HZ = 12000;
const SPECTRUM_TILT_DB_PER_OCT = 2.5;
const SPECTRUM_TILT_REF_HZ = 200;
/** Each track is divided by this percentile of its own values, then clamped to [0, 1]. */
const NORMALIZATION_PERCENTILE = 0.98;

function percentile(values: Float32Array, p: number): number {
  const sorted = Float32Array.from(values).sort();
  return sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
}

export function analyzeTrack(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  onProgress?: (fraction: number) => void,
): TimelineData {
  const frames = Math.floor((left.length / sampleRate) * FEATURE_RATE_HZ) + 1;
  const hop = sampleRate / FEATURE_RATE_HZ;
  const fft = new FFT(WINDOW);
  const hann = new Float64Array(WINDOW);
  for (let i = 0; i < WINDOW; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WINDOW - 1));

  const binHz = sampleRate / WINDOW;
  const bin = (hz: number) => Math.max(1, Math.round(hz / binHz));
  const bands = {
    bass: [bin(BASS_RANGE_HZ[0]), bin(BASS_RANGE_HZ[1])],
    mid: [bin(MID_RANGE_HZ[0]), bin(MID_RANGE_HZ[1])],
    high: [bin(HIGH_RANGE_HZ[0]), Math.min(WINDOW / 2 - 1, bin(HIGH_RANGE_HZ[1]))],
  } as const;

  const tracks = Object.fromEntries(TRACK_NAMES.map((n) => [n, new Float32Array(frames)])) as Record<TrackName, Float32Array>;
  const specData = new Float32Array(frames * SPECTRUM_BAND_COUNT);
  const frameSpecPeaks = new Float32Array(frames);
  const bandSq = new Float64Array(SPECTRUM_BAND_COUNT);
  const re = new Float64Array(WINDOW);
  const im = new Float64Array(WINDOW);
  const prev = new Float64Array(WINDOW / 2);
  const mag = new Float64Array(WINDOW / 2);

  // Precompute logarithmic 16-band triangular partition-of-unity weights & HF tilt (> 200 Hz).
  const specMaxHz = Math.min(SPECTRUM_MAX_HZ, sampleRate * 0.45);
  const logMin = Math.log(SPECTRUM_MIN_HZ);
  const logStep = Math.log(specMaxHz / SPECTRUM_MIN_HZ) / (SPECTRUM_BAND_COUNT - 1);
  const halfFft = WINDOW / 2;
  const binBand0 = new Uint8Array(halfFft);
  const binBand1 = new Uint8Array(halfFft);
  const binW0 = new Float64Array(halfFft);
  const binW1 = new Float64Array(halfFft);
  let specKMin = halfFft;
  let specKMax = 0;
  for (let k = 1; k < halfFft; k++) {
    const hz = k * binHz;
    const pos = (Math.log(hz) - logMin) / logStep;
    if (pos < -1 || pos > SPECTRUM_BAND_COUNT) continue;
    if (k < specKMin) specKMin = k;
    if (k > specKMax) specKMax = k;
    if (pos < 0) {
      binBand0[k] = 0;
      binW0[k] = 1 + pos;
    } else if (pos >= SPECTRUM_BAND_COUNT - 1) {
      binBand0[k] = SPECTRUM_BAND_COUNT - 1;
      binW0[k] = Math.max(0, 1 - (pos - (SPECTRUM_BAND_COUNT - 1)));
    } else {
      const lo = Math.floor(pos);
      const frac = pos - lo;
      binBand0[k] = lo;
      binW0[k] = 1 - frac;
      binBand1[k] = lo + 1;
      binW1[k] = frac;
    }
  }
  const bandTilt = new Float64Array(SPECTRUM_BAND_COUNT);
  for (let b = 0; b < SPECTRUM_BAND_COUNT; b++) {
    const centerHz = SPECTRUM_MIN_HZ * Math.exp(b * logStep);
    const octAboveRef = Math.max(0, Math.log2(centerHz / SPECTRUM_TILT_REF_HZ));
    bandTilt[b] = Math.min(4.5, Math.pow(10, (SPECTRUM_TILT_DB_PER_OCT * octAboveRef) / 20));
  }

  const bandEnergy = (range: readonly [number, number]) => {
    let e = 0;
    for (let k = range[0]; k <= range[1]; k++) e += mag[k]! * mag[k]!;
    return Math.sqrt(e);
  };

  let centroidNum = 0;
  let centroidDen = 0;

  for (let f = 0; f < frames; f++) {
    const start = Math.round(f * hop) - WINDOW / 2; // window centered on the frame time
    let sumSq = 0;
    for (let i = 0; i < WINDOW; i++) {
      const idx = start + i;
      const s = idx >= 0 && idx < left.length ? (left[idx]! + right[idx]!) * 0.5 : 0;
      sumSq += s * s;
      re[i] = s * hann[i]!;
      im[i] = 0;
    }
    fft.transform(re, im);

    const rms = Math.sqrt(sumSq / WINDOW);
    let flux = 0;
    let frameSpecNum = 0;
    let frameSpecDen = 0;
    for (let k = 0; k < WINDOW / 2; k++) {
      const m = Math.hypot(re[k]!, im[k]!);
      mag[k] = m;
      const d = m - prev[k]!;
      if (d > 0) flux += d;
      prev[k] = m;
      if (k > 0) {
        const m2 = m * m;
        frameSpecNum += k * binHz * m2;
        frameSpecDen += m2;
      }
    }
    if (rms > 1e-4 && frameSpecDen > 1e-12) {
      centroidNum += frameSpecNum;
      centroidDen += frameSpecDen;
    }
    tracks.energy[f] = rms;
    tracks.bass[f] = bandEnergy(bands.bass);
    tracks.mid[f] = bandEnergy(bands.mid);
    tracks.high[f] = bandEnergy(bands.high);
    tracks.flux[f] = flux;

    bandSq.fill(0);
    for (let k = specKMin; k <= specKMax; k++) {
      const p = mag[k]! * mag[k]!;
      const b0 = binBand0[k]!;
      bandSq[b0] = bandSq[b0]! + p * binW0[k]!;
      const w1 = binW1[k]!;
      if (w1 > 0) {
        const b1 = binBand1[k]!;
        bandSq[b1] = bandSq[b1]! + p * w1;
      }
    }
    let framePeak = 0;
    const fOff = f * SPECTRUM_BAND_COUNT;
    for (let b = 0; b < SPECTRUM_BAND_COUNT; b++) {
      const val = Math.sqrt(bandSq[b]!) * bandTilt[b]!;
      specData[fOff + b] = val;
      if (val > framePeak) framePeak = val;
    }
    frameSpecPeaks[f] = framePeak;

    if (onProgress && f % 2000 === 0) onProgress(f / frames);
  }

  let peakEnergyRms = 0;
  for (const name of TRACK_NAMES) {
    const track = tracks[name];
    const ref = percentile(track, NORMALIZATION_PERCENTILE);
    if (name === 'energy') peakEnergyRms = ref;
    // A track that is silent throughout stays zero instead of amplifying noise.
    const scale = ref > 1e-9 ? 1 / ref : 0;
    for (let i = 0; i < track.length; i++) track[i] = Math.min(1, track[i]! * scale);
  }
  const peakSpectrumRef = percentile(frameSpecPeaks, NORMALIZATION_PERCENTILE);
  const specScale = peakEnergyRms > 1e-9 && peakSpectrumRef > 1e-9 ? 1 / peakSpectrumRef : 0;
  for (let i = 0; i < specData.length; i++) {
    specData[i] = specScale > 0 ? Math.min(1, specData[i]! * specScale) : 0;
  }
  const spectralCentroidHz = centroidDen > 1e-12 ? centroidNum / centroidDen : 1600;
  onProgress?.(1);
  return {
    rate: FEATURE_RATE_HZ,
    durationS: left.length / sampleRate,
    tracks,
    peakEnergyRms,
    spectralCentroidHz,
    spectrum: {
      bands: SPECTRUM_BAND_COUNT,
      rate: FEATURE_RATE_HZ,
      data: specData,
    },
  };
}
