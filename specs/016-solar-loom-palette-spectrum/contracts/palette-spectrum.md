# Module Contracts: The Solar Loom — Palette & High-Speed Spectrum

**Branch**: `016-solar-loom-palette-spectrum` | **Date**: 2026-12-08

## 1. `src/scenarios/solar-loom/analysis.ts`

- `analyzeSolarLoom(timeline, worldSeed)` produces deterministic `100 Hz` `starHeat: Float32Array` strictly bounded in `[0, intensityCeiling]`:
  - Silent tracks: `starHeat[i] === 0`.
  - Dynamic tracks: incorporates `musicalPace` (`0.22` weight) alongside `section`, `mood`, `climaxMask`, `valley`, and `centroidWarmth` so:
    - Calm openings / valleys / calm endings settle in `[0.00, 0.14]` (Supernova Blue).
    - Average / medium-speed passages settle in `[0.24, 0.56]` (Golden Yellow).
    - Intense builds / choruses reach `[0.64, 0.82]` (Solar Orange).
    - Peak climaxes reach `>= 0.88` (Red Giant Crimson).
  - `goldenBand` and `isIntense` corridor thresholds align with the Golden Yellow `[0.24..0.56]` and Solar Orange/Crimson `[0.62..1.00]` regimes.

## 2. `src/scenarios/solar-loom/scene.ts` & `src/scenarios/solar-loom/shaders.ts`

- `evalStarColors(heat, outCore, outAccent)` and `SOLAR_PALETTE_GLSL` (`starCorePalette`, `starHotPalette`, `starPorePalette`, `starRimPalette`, `nebulaDualPalette`):
  - Share identical stop positions (`0.13` Blue end, `0.18` brief White crossover, `0.24..0.56` natural Golden Yellow, `0.74` Solar Orange, `0.92..1.00` Red Giant Crimson) and blend curves (`tW`, `tG`, `tO`, `tR`).
  - Maintain strict hue purity (`B >= G >= R` for `heat <= 0.18`; `max - min <= 0.05` at `heat = 0.18`; `R >= G >= B` for `heat >= 0.18`).
- `SolarLoomScene`:
  - Maintains `uTrackSpeedMs: { value: number }` uniform bound to both `ribbonMat` and `farRibbonMat`, evaluated deterministically per `update()` from `path.distanceAt` around `trackTime`.
- `SPECTRUM_STRIP_GLSL`:
  - Declares `uniform float uTrackSpeedMs;` and blends octave bar densities (`64 → 32 → 24` bars per `64 m` bank: `2` bars/channel at low speed, `1`/channel at medium speed, `12` bands/half-wave at high speed) smoothly with `uTrackSpeedMs` using speed-progressive high-speed contrast repression and a `+20%` expanded high-speed lateral limit (`maxChanW = mix(0.576, 0.691, highSpd)`, up to `|u| = 0.715`) while preserving unbroken horizontal bars, zero-floor spine retraction, and spatial Nyquist horizon continuity.
- `TORUS_VERT` & `TORUS_FRAG`:
  - Floating off-track obsidian tori (`G3b`) scale/fade strictly by distance (`uNearOnlyFade`) and `uIntroReveal` (zero dynamic `starScale`/`starClear` solar-cone pop/despawn).

## 3. `src/scenarios/solar-loom/geometry.ts` & `src/scenarios/solar-loom/logic.ts`

- `geometry.ts`:
  - `CRYSTAL_HEAT_CUTOFF = 0.25` and crystal thermal fade align with the shifted cool-to-golden boundary (`<= 0.25`) so zero ice crystals emit in active Golden Yellow stretches.
- `logic.ts`:
  - `solarLoomLogic.version` increments from `16` to `17`, keeping `stableSongSeed: true` (ADR 0013).
- Sibling scenarios (`src/scenarios/voxel/`, `src/scenarios/synthwave/`) and shared audio pipeline (`src/audio/`) remain strictly unmodified.
