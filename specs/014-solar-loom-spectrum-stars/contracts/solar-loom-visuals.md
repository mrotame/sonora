# Contract: The Solar Loom v14 Visuals, Analysis & Shaders

**Feature**: `014-solar-loom-spectrum-stars` | **Target Modules**:
- [src/scenarios/solar-loom/analysis.ts](../../../src/scenarios/solar-loom/analysis.ts)
- [src/scenarios/solar-loom/logic.ts](../../../src/scenarios/solar-loom/logic.ts)
- [src/scenarios/solar-loom/shaders.ts](../../../src/scenarios/solar-loom/shaders.ts)
- [src/scenarios/solar-loom/scene.ts](../../../src/scenarios/solar-loom/scene.ts)

## 1. Scenario Identity & Versioning (`logic.ts`)

- `solarLoomLogic.id === 'solar-loom'`
- `solarLoomLogic.version === 14` (incremented from `13`)
- `solarLoomLogic.stableSongSeed === true` (ADR 0013 preserved: song signature seed across `v8..v14` remains bit-identical)
- Sibling scenarios (`voxelLogic`, `synthwaveLogic`) and shared `Experience` / `SegmentManager` remain unmodified.

## 2. `SolarLoomAnalysis` Contract (`analysis.ts`)

- **New exported constants & fields**:
  - `SOLAR_LOOM_SPECTRUM_BANDS = 16`
  - `spectrumBands: number` (`16`)
  - `spectrumEnvelope: Float32Array` (`n * 16` at `rate` Hz): causal attack/decay ballistics (`τ_attack = 30 ms`, `τ_decay = 210 ms`), smoothly tapered to `0` at silence / `musicEndS`. Falls back deterministically to a weighted 16-band synthesis from `bass`, `mid`, `high`, `energy`, `flux` when `timeline.data.spectrum` is absent.
  - `starCoronaEnvelope: Float32Array` (`n` at `rate` Hz): smoothed, silence-gated, ending-damped solar corona pulse envelope in `[0, 1]`, monotonically settling to `0` across `[musicEndS - 1.5, musicEndS + 2.5]`.
  - `starProminenceEnvelope: Float32Array` (`n` at `rate` Hz): smoothed, silence-gated, ending-damped solar prominence envelope in `[0, 1]`, monotonically settling to `0` across `[musicEndS - 1.5, musicEndS + 2.5]`.
- **Stateless evaluator**:
  - `sampleSpectrumAt(analysis: SolarLoomAnalysis, timeS: number, out: Float32Array): Float32Array` — pure linear interpolation at arbitrary `timeS`.
- **Smooth Ending & Silence Gating Invariants**:
  - `valley`, `buildup`, and `climaxWeight` MUST NOT contain single-frame step discontinuities at `energy === SILENCE_LEVEL` or `i === musicEndFrame`.
  - `starHeat` maintains contrast-aware mastering normalization and extends `isCalmEnding` cool-down cleanly (`starHeat <= 0.14` by `musicEndS - 1.5 s` for tracks with `musicEndS >= 18`, and graceful cooldown for shorter tracks).

## 3. Shader & Uniform Contracts (`shaders.ts`, `scene.ts`)

### 3.1 Highway Center Spectrum Analyzer (`RIBBON_FRAG`, `FAR_RIBBON_FRAG`)
- Uniform added to both `ribbonMat` and `farRibbonMat`:
  - `uniform float uSpectrum[16];` (updated in `SolarLoomScene.update()` via pre-allocated `Float32Array(16)` with zero per-frame allocations).
- Shared GLSL function `evalHighwaySpectrum(...)` in `SPECTRUM_STRIP_GLSL`:
  - Inputs: `vUv` (`vUv.x ∈ [-0.72, 0.72]`, `vUv.y = s / 8.0`), `fwU`, `fwV`, `dist`, `uTime`, `uStarHeat`, `uStarColor`, `uAccentColor`, `uSpectrum[16]`.
  - Center spine (`absU <= ~0.014`): crisp luminous white core with subtle palette-tinted edge glow.
  - Mirrored horizontal segmented bars (`absU ∈ [0.024, 0.324]`): road-anchored banks along `vUv.y` with symmetric band ordering `bass (0) → mid → treble (15) → mid → bass (0)`, responsive bar length proportional to `uSpectrum[band]`, palette-synchronized thermal coloration, and `fwidth`-based Nyquist blending into a continuous smooth ribbon across mid/far distances without disappearing before `horizonAlpha` vanish.
  - Outer smoked-glass margins (`absU ∈ [0.324, 0.725]`): `0` irregular center circuits, trusses, or longitudinal threads; clean reflective smoked glass preserving sky reflections (`tNebulaCube`), anisotropic solar sheen, and dual side LED rails (`absU ∈ [0.745, 0.845]`).

### 3.2 Background Starfield & Cosmic Dust (`SKY_DOME_FRAG`, `DUST_VERT`, `DUST_FRAG`)
- `SKY_DOME_FRAG` (`starLayer`):
  - Evaluates `fwDir = max(length(fwidth(gDir)), 1e-4)` unconditionally prior to branching.
  - Applies energy-preserving pixel-footprint Gaussian filtering (`effSigma = max(baseSigma, pxCell * 0.78)`) and glint width filtering across all 3 star layers.
  - Modulates each star with a slow, deterministic, per-star phase-varied organic pulse (`omega ∈ [0.22, 0.55] rad/s`, subtle amplitude, zero audio transient coupling).
- `DUST_VERT` / `DUST_FRAG` / `logic.ts`:
  - Slows `vSpark` frequency to `0.35 + 0.55 * aSeed.x`, bounds twinkle swing, and softens `uDustSparkle` so particles never strobe to audio transients.

### 3.3 Living Star Ending Stability (`SOLAR_PALETTE_GLSL`, `STAR_UNIFIED_FRAG`, `scene.ts`)
- `SOLAR_PALETTE_GLSL` & `evalStarColors`:
  - Preserves all 5 hue-pure stops (`Blue 0.00 → Stellar White 0.26 → Gold 0.50 → Orange 0.74 → Crimson 1.00`), `B >= G >= R` for `h <= 0.26`, `max - min <= 0.05` at `h = 0.26`, and `R >= G >= B` for `h >= 0.26`.
  - Balances Stellar White (`0.26`) luminance (`whiteCore` / `whiteHot` and `STAR_UNIFIED_FRAG` crossover gain) so cooling transitions through `0.26` stay below abrupt bloom spikes.
- `SolarLoomScene.update()`:
  - Drives `uCoronaPulse`, `uProminenceWave`, and `postFrame.coronaPulse` from `starCoronaEnvelope` and `starProminenceEnvelope` (zero unfiltered bass/mid clamping spikes in the final seconds and `5 s` epilogue).
