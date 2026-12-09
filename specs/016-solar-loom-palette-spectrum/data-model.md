# Data Model: The Solar Loom — Golden Mid-Speed Palette & High-Speed Spectrum Motion

**Branch**: `016-solar-loom-palette-spectrum` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## Entities & State Curves

### 1. Four-Regime Thermal Curve (`starHeat`)

- **Owner**: `analyzeSolarLoom()` in `src/scenarios/solar-loom/analysis.ts` (`100 Hz` `Float32Array`, statelessly sampled via `sampleCurve`).
- **Inputs**:
  - `sectionNorm64` (`meanCenteredNormalize` of blurred energy + flux)
  - `moodNorm64` (`meanCenteredNormalize` of 12 s blurred energy)
  - `musicalPace` (`100 Hz` deterministic pace curve `[0, 1]`)
  - `climaxMask`, `valley`, `centroidWarmth`, `intensityCeiling`, `isCalmEnding`
- **Formula & Regime Ranges**:
  - `warmSupport = smoothstep(0.14, 0.35, sec)`
  - `mediumPaceBoost = 0.13 * smoothstep(0.38, 0.52, musicalPace) * smoothstep(0.06, 0.14, sec) * (1 - smoothstep(0.22, 0.42, sec)) * (1 - valley)`
  - `localHeat = clamp(0.48 * sec + 0.14 * moodNorm64 + 0.22 * musicalPace + 0.26 * climaxMask - 0.36 * valley + (0.02 + centroidWarmth) * warmSupport + mediumPaceBoost, 0, 1)`
  - Multiplied by `intensityCeiling`, smoothed with `STAR_HEAT_RISE_TAU_S = 0.95 s` / `STAR_HEAT_FALL_TAU_S = 1.65 s` + `0.35 s` `blur2`, and cooled on `isCalmEnding` (`targetCool <= 0.08`).
  - **Regime Mapping**:
    - `[0.00, 0.13]`: **Supernova Blue** (silent, calm intros, valleys, calm endings)
    - `~0.18`: **Brief Neutral White Crossover** (narrow inflection point, `max - min <= 0.05`, zero flat plateau)
    - `[0.24, 0.56]`: **Golden Yellow** (active moderate energy and medium-speed music)
    - `[0.68, 0.80]`: **Solar Orange** (intense sections and strong buildups)
    - `[0.88, 1.00]`: **Red Giant Crimson** (peak climaxes)

### 2. Thermal Palette Stop Table (`SOLAR_PALETTE_GLSL` & `evalStarColors`)

- **Owner**: `src/scenarios/solar-loom/shaders.ts` (`starCorePalette`, `starHotPalette`, `starPorePalette`, `starRimPalette`, `nebulaDualPalette`) and `src/scenarios/solar-loom/scene.ts` (`evalStarColors`).
- **Blend Weights**:
  - `tW = clamp((h - 0.13) / 0.05, 0.0, 1.0)` (Blue → White crossover)
  - `tG = clamp((h - 0.18) / 0.06, 0.0, 1.0)` (White crossover → Golden Yellow)
  - `tO = smoothstep(0.56, 0.74, h)` (Golden Yellow → Solar Orange)
  - `tR = smoothstep(0.74, 0.92, h)` (Solar Orange → Red Giant Crimson)
- **Invariants**:
  - For all `h ∈ [0.00, 0.18]`: `B >= G >= R`.
  - At `h = 0.18`: `max(R, G, B) - min(R, G, B) <= 0.05` and `luma(whiteCore)` strictly bounded between `luma(blueCore)` and `luma(goldCore)`.
  - For all `h ∈ [0.18, 1.00]`: `R >= G >= B`.
  - Zero green/olive (`G > max(R, B)`) or purple/pink (`R > G && B > G`) leakage anywhere on `[0, 1]`.

### 3. Speed-Adaptive Highway Spectrum Pattern (`uTrackSpeedMs` + Octave Grid)

- **Owner**: `SolarLoomScene` (`src/scenarios/solar-loom/scene.ts`) + `SPECTRUM_STRIP_GLSL` (`src/scenarios/solar-loom/shaders.ts`).
- **Runtime Uniform**:
  - `uTrackSpeedMs`: scalar `float` updated once per frame from deterministic `path.distanceAt` central difference around `trackTime`, clamped to `[SOLAR_LOOM_SPEED.epilogueMs, SOLAR_LOOM_SPEED.maxMs]`.
- **Octave Blending (`64 m` bank period, `bankPeriodV = 8.0`)**:
  - **Octave 0 (`64` bars / `64 m`, `1.000 m` pitch, `2` twin bars per channel, `kernelW = 0.85`)**: active for `uTrackSpeedMs <= 21.0 m/s` (`~75.6 km/h`), mapping `floor(symIdx * 0.5)` cleanly `1:1` across all 16 channels.
  - **Octave 1 (`32` bars / `64 m`, `2.000 m` pitch, `1` bar per channel, `kernelW = 0.85`)**: blended via `wOct1 = smoothstep(21.0, 26.5, uTrackSpeedMs)` (`75.6 → 95.4 km/h`), raising `60 FPS` Nyquist to `216 km/h`.
  - **Octave 2 (`24` bars / `64 m`, `2.667 m` pitch, `12` bands per half-wave, `kernelW = 1.65`)**: blended via `wOct2 = smoothstep(42.0, 50.0, uTrackSpeedMs)` (`151.2 → 180.0 km/h`), raising `60 FPS` Nyquist to `288 km/h` across the entire `180–240 km/h` high-speed range.
  - **High-Speed Contrast & `+20%` Maximum Limit (`highSpd = smoothstep(34.0, 52.0, spd)`)**: expands `maxChanW = mix(0.576, 0.691, highSpd)` (`|u|` up to `0.715`), suppresses low-pulsing channels (`floorWeight` up to `1.06`, `expCurve` up to `2.15`), and boosts peak flare luminance (`1.35` gain) exclusively at high speed.
  - **Complementary Gap Cushion**: `gapExtra = 0.08 * smoothstep(42.0, 66.7, uTrackSpeedMs)` gently softens longitudinal bar edges near `151–240 km/h`.
- **Invariants**:
  - World-anchored `vUv.y = s / 8.0` remains unchanged (zero slip against highway rails/brackets).
  - Unbroken horizontal bars (`0` vertical sub-column slits) and clean zero-floor spine retraction remain unchanged.
  - `60 FPS` temporal displacement never exceeds `0.42` bar pitches per frame at any active octave (`<= 0.50` Nyquist limit).
