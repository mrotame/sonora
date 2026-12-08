# Contract: Shared Multi-Band Audio Spectrum (`analyzeTrack` / `Timeline` / `WorldWorker`)

**Feature**: `014-solar-loom-spectrum-stars` | **Target Modules**:
- [src/audio/analysis/analyze.ts](../../../src/audio/analysis/analyze.ts)
- [src/audio/intelligence/timeline.ts](../../../src/audio/intelligence/timeline.ts)
- [src/world/generation/world.worker.ts](../../../src/world/generation/world.worker.ts)

## 1. Constants & Types

```ts
export const SPECTRUM_BAND_COUNT = 16;

export interface TimelineSpectrumData {
  /** Number of logarithmically spaced frequency bands per frame (16). */
  readonly bands: number;
  /** Sampling rate in Hz (matches TimelineData.rate = 100 Hz). */
  readonly rate: number;
  /** Row-major Float32Array of length frameCount * bands, normalized in [0, 1]. */
  readonly data: Float32Array;
}

export interface TimelineData {
  rate: number;
  durationS: number;
  tracks: Record<TrackName, Float32Array>;
  peakEnergyRms?: number;
  spectralCentroidHz?: number;
  /** Optional 100 Hz multi-band logarithmic spectrum normalized to a shared track-wide reference. */
  spectrum?: TimelineSpectrumData;
}
```

## 2. Extraction Rules (`analyzeTrack`)

1. **Frequency Partition**: `SPECTRUM_BAND_COUNT = 16` log-spaced centers from `28 Hz` to `12,000 Hz` over the existing `WINDOW = 2048` Hann-windowed STFT (`44,100 Hz` canonical PCM -> `binHz ≈ 21.533 Hz`).
2. **Bin Aggregation**: Overlapping triangular / log-frequency weighting around each band center so every low-frequency band receives smooth energy even between coarse FFT bins (`~21.5 Hz`), while high-frequency bands integrate across proportionally wider log bins.
3. **Gentle Spectral Tonal Balance**: Apply mild high-frequency tilt (`~+1.8 dB/octave` above `250 Hz`, bounded so high-frequency noise floor is not inflated).
4. **Shared Track-Wide Dynamic Reference**: Compute a single track-wide `98th` percentile (`peakSpectrumRef`) across per-frame spectral band peaks (or combined band energy) and scale **all 16 bands by the same `1 / peakSpectrumRef`**, clamping to `[0, 1]`. Silent tracks (`peakSpectrumRef <= 1e-9`) stay identically `0`.
5. **Zero Impact on Existing Tracks**: `tracks.energy`, `tracks.bass`, `tracks.mid`, `tracks.high`, `tracks.flux`, `peakEnergyRms`, and `spectralCentroidHz` MUST remain bit-exact identical to prior output.

## 3. `Timeline.evaluateSpectrum`

```ts
evaluateSpectrum(t: number, out: Float32Array): Float32Array
```

- Stateless linear interpolation between frame `i = floor(pos)` and `j = min(i + 1, n - 1)` where `pos = clamp(t * spectrum.rate, 0, n - 1)`.
- If `this.data.spectrum` is absent or `n === 0`, fills `out` (up to `out.length`) with `0` and returns `out`.
- Pure function of `t` with zero allocations when `out` is provided by the caller.

## 4. Worker Transfer Contract (`world.worker.ts`)

- When `data.spectrum` is present, `world.worker.ts` clones `data.spectrum.data.slice()` into `copy.spectrum` and appends `copy.spectrum.data.buffer` to the `ctx.postMessage` transferable list alongside `copy.tracks[n].buffer`.
- Sibling scenarios (`voxel`, `synthwave`) and `protocol.ts` message types remain unchanged (`WorkerResponse` `{ type: 'timeline', data: TimelineData }`).
