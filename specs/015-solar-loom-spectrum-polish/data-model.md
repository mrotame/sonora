# Data Model: The Solar Loom — Calm-Passage Spectrum Sensitivity & Clean Bar Rendering

**Branch**: `015-solar-loom-spectrum-polish` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## 1. Shared Multi-Band Tonal Tilt (`src/audio/analysis/analyze.ts`)

- **Entity**: `TimelineSpectrumData` (`spectrum?: TimelineSpectrumData` on `TimelineData`, unchanged structural schema from v14).
- **Refined Tonal Tilt Weighting**:
  - `SPECTRUM_TILT_DB_PER_OCT`: raised from `1.8` to `2.5 dB/octave` above `SPECTRUM_TILT_REF_HZ = 200 Hz` (cap raised conservatively from `3.5` to `4.5`).
  - Shared dynamic normalization via `peakSpectrumRef = percentile(frameSpecPeaks, 0.98)` remains unchanged: all 16 bands scale by `1 / peakSpectrumRef` (clamped `[0, 1]`; silent tracks remain identically `0`), and all 5 baseline tracks (`energy`, `bass`, `mid`, `high`, `flux`) + `peakEnergyRms` + `spectralCentroidHz` stay bit-exact identical.

## 2. Perceptual & Context-Aware `spectrumEnvelope` (`src/scenarios/solar-loom/analysis.ts`)

- **Entity**: `SolarLoomAnalysis.spectrumEnvelope` (`Float32Array`, `n * 16` at `rate = 100 Hz`).
- **Precomputation Pipeline** (deterministic, stateless evaluation via `sampleSpectrumAt`):
  1. **Raw Peak Curve**: `rawPeak[i] = max_b raw[i, b]` over `16` bands (`b ∈ [0, 15]`).
  2. **Slow Local Context Envelope**: `localCtx = blur2(rawPeak, 7.0, rate)` (`7.0 s` effective smoothing window).
  3. **Active Track Ceiling**: `globalRef = quantile(activeRawPeaks, 0.92)` across frames where `energy[i] > SILENCE_LEVEL`.
  4. **Bounded Adaptive Local Gain**:
     `contextGain[i] = clamp((0.52 * globalRef) / max(localCtx[i], 0.08 * globalRef), 1.0, 1.65)`
     (equals `1.0` when local passage exceeds `52%` of track active ceiling; boosts up to `1.65x` in soft active intros/bridges).
  5. **Silence Gate & Ending Taper**:
     `gate[i] = smoothstep(SILENCE_LEVEL * 0.6, SILENCE_LEVEL * 4.5, energy[i]) * (1 - smoothstep(musicEndS - 0.8, musicEndS + 1.2, t))`.
  6. **Perceptual Logarithmic Compression**:
     For each band `b`:
     `boosted = clamp(raw[i, b] * contextGain[i], 0, 1)`
     `target = (Math.log1p(5.5 * boosted) / Math.log1p(5.5)) * gate[i]`
  7. **Causal Ballistics**:
     `alpha = target >= env[b] ? alphaAttack(30 ms) : alphaDecay(210 ms)`, stored clamped in `[0, 1]`.
- **Invariants**:
  - Silent tracks (`isSilent === true` or `energy <= SILENCE_LEVEL * 0.6`) yield strictly `0`.
  - Calm passages (`0.08..0.28` raw) lift cleanly into `~0.25..0.55` without narrowing climax headroom (`~0.85..1.00`).
  - Re-evaluating `sampleSpectrumAt(analysis, t, out)` at any arbitrary `t` is `O(1)` stateless linear interpolation.

## 3. Clean Highway Horizontal Spectrum Strip (`RIBBON_FRAG`, `FAR_RIBBON_FRAG`, `SolarLoomScene`)

- **Geometry & Coordinate Space**: Uses existing UV channels (`vUv.x ∈ [-0.72, 0.72]`, `vUv.y = s / 8.0`).
- **Bank & Bar Layout**:
  - Center spine: crisp luminous white core (`absU <= ~0.014`) + palette-tinted edge halo.
  - Mirrored spectrum channel: `absU ∈ [0.024, 0.324]` (~45% of smoked-glass deck width).
  - Longitudinal banks: `24` solid horizontal bars per `16 m` bank (`barPitchV = 2.0 / 24.0`), ordered symmetrically `bass (0) → mid (7..8) → treble (15) → mid (8..7) → bass (0)`.
  - **No Internal Vertical Splits**: `segF = fract(uNorm * 8.0)` / `segMask` removed so every bar is one unbroken horizontal pill.
  - **Clean Zero-Floor**: `activeBar = smoothstep(0.012, 0.045, effAmp)` retracts inactive/silent bands completely without leaving ghost ticks next to the spine.
  - **Anti-Aliasing & Distance Merge**: `nyquistV = fwV / barPitchV`, `barDetail = 1.0 - smoothstep(0.18, 0.56, nyquistV)`, `gapV = clamp(0.24 + 0.30 * nyquistV, 0.24, 0.46)`, `lonMask = mix(0.76, barMaskV, barDetail)` ensuring smooth unbroken merge before horizon dissolve (`FAR_RIBBON_FRAG`).
  - **Exact Single-Threshold Handover**: `RIBBON_FRAG` discards `dist >= uHandoverRange.x` and `FAR_RIBBON_FRAG` discards `dist < uHandoverRange.x` (`580.0 m`), eliminating `4 m` double-rendered z-fighting overlap.
