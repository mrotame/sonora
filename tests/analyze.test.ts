import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTrack } from '../src/audio/analysis/analyze.ts';
import { FFT } from '../src/audio/analysis/fft.ts';
import { SPECTRUM_BAND_COUNT, Timeline } from '../src/audio/intelligence/timeline.ts';

const SR = 44100;

function tone(freq: number, seconds: number, amp = 0.5): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR));
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR);
  return out;
}

test('FFT puts a pure tone in the expected bin', () => {
  const n = 1024, fft = new FFT(n);
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * 64 * i) / n);
  fft.transform(re, im);
  let best = 1;
  for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k]!, im[k]!) > Math.hypot(re[best]!, im[best]!)) best = k;
  assert.equal(best, 64);
});

test('bands separate a bass tone, silence and a treble tone', () => {
  const bass = tone(80, 2), silence = new Float32Array(SR), high = tone(5000, 2);
  const left = new Float32Array(bass.length + silence.length + high.length);
  left.set(bass, 0);
  left.set(silence, bass.length);
  left.set(high, bass.length + silence.length);
  const tl = new Timeline(analyzeTrack(left, left, SR));
  assert.equal(tl.durationS, 5);

  const inBass = tl.evaluate(1), inSilence = tl.evaluate(2.5), inHigh = tl.evaluate(4);
  assert.ok(inBass.bass > 0.8 && inBass.high < 0.05, JSON.stringify(inBass));
  assert.ok(inHigh.high > 0.8 && inHigh.bass < 0.05, JSON.stringify(inHigh));
  assert.ok(inSilence.energy < 0.01 && inSilence.bass < 0.01 && inSilence.high < 0.01, JSON.stringify(inSilence));
});

test('flux spikes at an onset and is quiet in a steady tone', () => {
  const left = new Float32Array(3 * SR);
  left.set(tone(440, 2), SR); // silence for 1 s, then a tone starts
  const tl = new Timeline(analyzeTrack(left, left, SR));
  assert.ok(tl.evaluate(1.0).flux > 0.5, String(tl.evaluate(1.0).flux));
  assert.ok(tl.evaluate(2.0).flux < 0.1, String(tl.evaluate(2.0).flux));
});

test('analysis and evaluation are deterministic and clamp outside the track', () => {
  const left = tone(220, 1);
  const a = analyzeTrack(left, left, SR), b = analyzeTrack(left, left, SR);
  assert.deepEqual(a.tracks.bass, b.tracks.bass);
  const tl = new Timeline(a);
  assert.deepEqual(tl.evaluate(0.37), tl.evaluate(0.37));
  assert.deepEqual(tl.evaluate(-5), tl.evaluate(0));
  assert.deepEqual(tl.evaluate(999), tl.evaluate(a.durationS + 0.5));
});

test('a fully silent track stays at zero', () => {
  const z = new Float32Array(SR);
  const data = analyzeTrack(z, z, SR);
  const tl = new Timeline(data);
  assert.equal(tl.evaluate(0.5).energy, 0);
  assert.equal(tl.evaluate(0.5).flux, 0);
  assert.equal(data.peakEnergyRms, 0);
});

test('peakEnergyRms scales monotonically with real loudness while keeping normalized tracks invariant', () => {
  const soft = tone(440, 2, 0.08);
  const loud = tone(440, 2, 0.65);
  const aSoft = analyzeTrack(soft, soft, SR);
  const aLoud = analyzeTrack(loud, loud, SR);
  assert.ok((aSoft.peakEnergyRms ?? 0) > 0.02 && (aSoft.peakEnergyRms ?? 0) < 0.08, String(aSoft.peakEnergyRms));
  assert.ok((aLoud.peakEnergyRms ?? 0) > 0.35 && (aLoud.peakEnergyRms ?? 0) < 0.55, String(aLoud.peakEnergyRms));
  assert.ok((aLoud.peakEnergyRms ?? 0) > (aSoft.peakEnergyRms ?? 0) * 6);
  // Per-track normalized energy remains close to 1.0 in steady tone regardless of amplitude.
  assert.ok(Math.abs(new Timeline(aSoft).evaluate(1).energy - new Timeline(aLoud).evaluate(1).energy) < 1e-4);
});

test('spectralCentroidHz separates low-frequency and high-frequency content', () => {
  const low = tone(120, 2, 0.4);
  const high = tone(4800, 2, 0.4);
  const aLow = analyzeTrack(low, low, SR);
  const aHigh = analyzeTrack(high, high, SR);
  assert.ok((aLow.spectralCentroidHz ?? 9999) < 300, String(aLow.spectralCentroidHz));
  assert.ok((aHigh.spectralCentroidHz ?? 0) > 4000, String(aHigh.spectralCentroidHz));
});

test('16-band logarithmic spectrum separates 80 Hz, 800 Hz and 5000 Hz tones with shared dynamic reference', () => {
  const bass = tone(80, 1.5, 0.5);
  const mid = tone(800, 1.5, 0.5);
  const high = tone(5000, 1.5, 0.5);
  const quietBass = tone(80, 1.5, 0.12);
  const left = new Float32Array(bass.length + mid.length + high.length + quietBass.length);
  left.set(bass, 0);
  left.set(mid, bass.length);
  left.set(high, bass.length + mid.length);
  left.set(quietBass, bass.length + mid.length + high.length);

  const data = analyzeTrack(left, left, SR);
  assert.ok(data.spectrum, 'analyzeTrack must populate spectrum');
  assert.equal(data.spectrum.bands, SPECTRUM_BAND_COUNT);
  assert.equal(data.spectrum.rate, data.rate);

  const tl = new Timeline(data);
  const buf = new Float32Array(SPECTRUM_BAND_COUNT);

  const sBass = Float32Array.from(tl.evaluateSpectrum(0.75, buf));
  const sMid = Float32Array.from(tl.evaluateSpectrum(2.25, buf));
  const sHigh = Float32Array.from(tl.evaluateSpectrum(3.75, buf));
  const sQuietBass = Float32Array.from(tl.evaluateSpectrum(5.25, buf));

  const argMax = (arr: Float32Array) => {
    let best = 0;
    for (let i = 1; i < arr.length; i++) if (arr[i]! > arr[best]!) best = i;
    return best;
  };
  const bassPeakIdx = argMax(sBass);
  const midPeakIdx = argMax(sMid);
  const highPeakIdx = argMax(sHigh);

  assert.ok(bassPeakIdx <= 4, `80 Hz peaked at band ${bassPeakIdx}`);
  assert.ok(midPeakIdx >= 7 && midPeakIdx <= 10, `800 Hz peaked at band ${midPeakIdx}`);
  assert.ok(highPeakIdx >= 11, `5000 Hz peaked at band ${highPeakIdx}`);
  assert.ok(
    sBass[bassPeakIdx]! > 0.16 &&
      sBass[bassPeakIdx]! < sMid[midPeakIdx]! &&
      sMid[midPeakIdx]! < sHigh[highPeakIdx]!,
    `expected +2.5 dB/oct HF tonal tilt across equal-amplitude tones: bass=${sBass[bassPeakIdx]}, mid=${sMid[midPeakIdx]}, high=${sHigh[highPeakIdx]}`,
  );
  assert.ok(sBass[bassPeakIdx]! > 0.16 && sBass[highPeakIdx]! < 0.03);
  assert.ok(sMid[midPeakIdx]! > 0.30 && sMid[bassPeakIdx]! < 0.03 && sMid[highPeakIdx]! < 0.03);
  assert.ok(sHigh[highPeakIdx]! > 0.75 && sHigh[bassPeakIdx]! < 0.03 && sHigh[midPeakIdx]! < 0.03);

  // Shared track-wide dynamic reference keeps quiet passage clearly lower than loud passage in same band.
  assert.ok(sQuietBass[bassPeakIdx]! < sBass[bassPeakIdx]! * 0.4, `${sQuietBass[bassPeakIdx]} vs ${sBass[bassPeakIdx]}`);
});

test('Timeline.evaluateSpectrum handles silent tracks, clamping, and absent spectrum fallback', () => {
  const z = new Float32Array(SR);
  const silentData = analyzeTrack(z, z, SR);
  assert.ok(silentData.spectrum);
  for (let i = 0; i < silentData.spectrum.data.length; i++) {
    assert.equal(silentData.spectrum.data[i], 0);
  }
  const silentTl = new Timeline(silentData);
  const out = new Float32Array(SPECTRUM_BAND_COUNT).fill(1);
  silentTl.evaluateSpectrum(0.5, out);
  for (let i = 0; i < out.length; i++) assert.equal(out[i], 0);

  // Clamping & determinism on active track
  const activeTl = new Timeline(analyzeTrack(tone(440, 1, 0.4), tone(440, 1, 0.4), SR));
  const a = Float32Array.from(activeTl.evaluateSpectrum(-2, out));
  const b = Float32Array.from(activeTl.evaluateSpectrum(0, out));
  assert.deepEqual(a, b);
  const c = Float32Array.from(activeTl.evaluateSpectrum(999, out));
  const d = Float32Array.from(activeTl.evaluateSpectrum(activeTl.durationS + 1, out));
  assert.deepEqual(c, d);

  // Absent spectrum falls back cleanly to zero
  const noSpecTl = new Timeline({
    rate: 100,
    durationS: 1,
    tracks: {
      energy: new Float32Array(101),
      bass: new Float32Array(101),
      mid: new Float32Array(101),
      high: new Float32Array(101),
      flux: new Float32Array(101),
    },
  });
  out.fill(0.75);
  noSpecTl.evaluateSpectrum(0.5, out);
  for (let i = 0; i < out.length; i++) assert.equal(out[i], 0);
});
