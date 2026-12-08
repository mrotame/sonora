# Research: The Solar Loom — Calm-Passage Spectrum Sensitivity & Clean Bar Rendering

**Branch**: `015-solar-loom-spectrum-polish` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## 1. Eliminating Grid Lines, Mid-Distance Moiré, Ghost Stubs & Handover Seams

- **Decision**:
  1. Remove `segF = fract(uNorm * 8.0)`, `nyquistU`, `segDetail`, `segGap`, and `segMask` entirely from `SPECTRUM_STRIP_GLSL` ([src/scenarios/solar-loom/shaders.ts](../../src/scenarios/solar-loom/shaders.ts)), rendering each horizontal bar cleanly as an unbroken luminous bar from the spine margin (`absU = 0.024`) to `barExtent`.
  2. Reduce bank density slightly from `30` to `24` bars per `16 m` road-anchored bank (`barPitchV = 2.0 / 24.0`, `gapV = clamp(0.24 + 0.30 * nyquistV, 0.24, 0.46)`) and shift longitudinal Nyquist merge earlier (`barDetail = 1.0 - smoothstep(0.18, 0.56, nyquistV)`).
  3. Replace the fixed `0.045` floor in `barExtent` with `0.0` gated cleanly by `smoothstep(0.012, 0.045, effAmp)` so quiet or zero-energy frequency bands retract cleanly without phantom tick marks next to the spine.
  4. Change `RIBBON_FRAG` and `FAR_RIBBON_FRAG` near/far ribbon cutoff (`uRibbonHandover`) from an overlapping `[580, 584] m` band to a single exact cutoff (`dist >= uHandoverRange.x` in `RIBBON_FRAG`, `dist < uHandoverRange.x` in `FAR_RIBBON_FRAG` at `580.0 m`).

- **Rationale**:
  - Frame-by-frame inspection across `244` rendered GPU frames (`0..243 s`, `1 s` intervals on `Automatica`) confirmed zero remaining occurrences of the legacy `circuitPattern` shader anywhere in `src/` or `dist/`. Instead, the visual grid/circuit-like artifact comes directly from `segF = fract(uNorm * 8.0)` slicing bars into `16` longitudinal parallel grooves that form crosshatched grids at drops (`t = 114, 144, 186, 216 s`) and alias against `barMaskV` between `~70 m` and `350 m` (`t = 108, 161, 165, 195 s`).
  - Moreover, the original visual reference renders unbroken solid horizontal neon bars (no vertical sub-columns) with clean dark smoked glass between consecutive bars along the highway.
  - Because `farRibbon` has coarser longitudinal (`7.5 m` vs `2.5 m`) and transverse (`7`-vertex vs `19`-vertex) tessellation than `nearRibbon`, an exact single-distance discard prevents depth-buffer z-fighting over curves at `580 m`.

- **Alternatives considered**:
  - *Keep fewer vertical divisions (e.g., `uNorm * 3.0`)*: Rejected because any longitudinal slit along `uNorm` visually mimics the retired longitudinal deck traces and deviates from the unbroken horizontal bar look of the reference image.
  - *Increase `bankPeriodV` dramatically*: Rejected because `24` mirrored bars per `16 m` bank (`0.667 m` pitch) preserves fluid wave symmetry (`bass → mid → treble → mid → bass`) while visibly separating bars at `1080p` even during drops.

## 2. Calm-Passage & Intro Spectrum Sensitivity Without Clipping Climaxes

- **Decision**:
  1. In [src/audio/analysis/analyze.ts](../../src/audio/analysis/analyze.ts), raise high-frequency tilt gently (`SPECTRUM_TILT_DB_PER_OCT: 1.8 → 2.5` above `200 Hz`, cap `3.5 → 4.5`), keeping the shared track-wide 98th-percentile reference (`peakSpectrumRef`) and keeping all 5 baseline tracks (`energy`, `bass`, `mid`, `high`, `flux`) and scalar metrics untouched.
  2. In `buildSpectrumEnvelope()` ([src/scenarios/solar-loom/analysis.ts](../../src/scenarios/solar-loom/analysis.ts)), compute a slow symmetric local context peak curve (`blur2(..., 7.0, rate)`) and a track active ceiling reference (`quantile(activePeaks, 0.92)`). Apply a bounded adaptive local gain (`contextGain = clamp((0.52 * globalRef) / max(localCtx[i], 0.08 * globalRef), 1.0, 1.65)`), then map each band through perceptual logarithmic compression (`Math.log1p(5.5 * boosted) / Math.log1p(5.5)`) before the causal attack/decay follower (`τ_attack = 30 ms`, `τ_decay = 210 ms`) and `silenceGate` / ending taper.
  3. Adjust `pow(effAmp, 0.92)` linearly in `SPECTRUM_STRIP_GLSL` so precomputed perceptual loudness maps cleanly onto bar excursion without flattening climax drops.

- **Rationale**:
  - Measured `sampleSpectrumAt` telemetry on `EasD4DCtJbs.m4a` showed why intros look static: during `t = 6..60 s`, `mean` spectrum amplitude sits at `0.068–0.134` (`hiMean = 0.009–0.062`) while climax drops reach `max = 0.878`, `mean = 0.442`. Applying near-linear `pow(effAmp, 0.88)` in the shader leaves intro bars buried inside the center spine glow (`< 15%`), while drops push nearly every band into solid `1.0` saturation.
  - Combining a slow `7.0 s` bounded local-context boost (`<= 1.65x`, `1.0x` at climaxes) with `log1p(5.5 * x) / log1p(5.5)` perceptual compression elevates typical calm intro bands (`0.05–0.25`) into readable `~25–55%` excursions, brings out intro treble/melody (`hiMean`), keeps silent passages strictly `0` (`silenceGate`), and preserves clear dynamic jump into climax drops (`90–100%`).
  - Doing loudness compression and local context weighting once at `100 Hz` inside `buildSpectrumEnvelope()` guarantees zero per-frame allocation, `O(1)` runtime interpolation, and exact arbitrary-timestamp reconstruction.

- **Alternatives considered**:
  - *Per-frame AGC inside `SolarLoomScene.update()`*: Rejected under Constitution Principle III because stateful AGC breaks timestamp-independent reconstruction.
  - *Full per-section `0..1` normalization (ignoring climax headroom)*: Rejected because making quiet verses equally wide as massive drops weakens musical contrast during climaxes.
  - *Extreme gamma `pow(x, 0.35)` without local context*: Rejected because extreme gamma compresses drops into flat walls and boosts quiet ambient noise on low-contrast ambient tracks.

## 3. Versioning (`14 → 15`) & Compatibility

- **Decision**: Increment `solarLoomLogic.version` from `14` to `15` while maintaining `stableSongSeed: true` (ADR 0013), leaving `Voxel Dreamscape` (`v36`) and `Synthwave Dimension` (`v18`) completely untouched.
- **Rationale**: Modifying `buildSpectrumEnvelope()` changes deterministic `100 Hz` scenario output, requiring a scenario version bump while keeping song-anchored 3D orbital identity bit-exact across `v8..v15`.
