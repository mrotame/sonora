# Research: The Solar Loom — Golden Mid-Speed Palette & High-Speed Spectrum Motion

**Branch**: `016-solar-loom-palette-spectrum` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## 1. Eliminating the Active White Plateau & Restoring Golden Yellow in Medium Music

- **Decision**:
  1. Re-architect the thermal color stops in `SOLAR_PALETTE_GLSL` ([src/scenarios/solar-loom/shaders.ts](../../src/scenarios/solar-loom/shaders.ts)) and `evalStarColors()` ([src/scenarios/solar-loom/scene.ts](../../src/scenarios/solar-loom/scene.ts)) so **White (`~0.18`)** is a narrow, zero-plateau inflection crossover rather than a wide `smoothstep` plateau (`0.26`), while **Supernova Blue (`0.00–0.13`)**, **Golden Yellow (`0.24–0.56`)**, **Solar Orange (`0.68–0.80`)**, and **Red Giant Crimson (`0.88–1.00`)** form the four active chromatic regimes:
     - Ramp into White over `clamp((h - 0.13) / 0.05, 0.0, 1.0)` and immediately out into Golden Yellow over `clamp((h - 0.18) / 0.06, 0.0, 1.0)`, preserving strict channel ordering (`B >= G >= R` for `h <= 0.18`, neutral white `max - min <= 0.05` at `h = 0.18`, `R >= G >= B` for `h >= 0.18`) with zero green, olive, violet, or pink casts.
     - Deepen Golden Yellow chroma (`goldCore`, `goldHot`, `goldRim`, `outAccent`, `aGold`/`bGold`) so ACES filmic tonemapping and selective bloom in [src/scenarios/solar-loom/post.ts](../../src/scenarios/solar-loom/post.ts) preserve rich golden-yellow saturation instead of clipping pale yellow highlights back to white.
     - Realign secondary thermal thresholds (`crossoverCalm` at `0.18`, `CRYSTAL_HEAT_CUTOFF = 0.25` and `iceMix`/`coolFade` below `0.25`, `fireMix` at `0.54–0.72`, `flareStrength` ramp starting at `0.18`, `goldenBand` centered on `[0.20..0.72]`) to match the four active regimes.
  2. Recalibrate `starHeat` inside `analyzeSolarLoom()` ([src/scenarios/solar-loom/analysis.ts](../../src/scenarios/solar-loom/analysis.ts)) by incorporating `musicalPace` (`0.22` weight + `mediumPaceBoost` for moderate-speed verses) alongside `section`, `mood`, `climaxMask`, and `valley`, so average/medium-speed passages land squarely inside Golden Yellow (`~0.26–0.56`), calm valleys/intros/calm endings stay in Supernova Blue (`<= 0.14`), intense passages hit Solar Orange (`~0.68–0.80`), and climaxes burn Red Giant Crimson (`>= 0.88`).

- **Rationale**:
  - In v12–v16, `meanCenteredNormalize` maps track-average intensity to `0.50`, giving `localHeat = 0.62 * 0.50 + 0.16 * 0.50 = 0.39` (and `0.24–0.36` after `intensityCeiling < 1.0` or negative `centroidWarmth`), while `musicalPace` was excluded from `starHeat`. Meanwhile, the palette placed `whiteCore` at `0.26` via `smoothstep(0.06, 0.26)` and `smoothstep(0.26, 0.50)`, creating a wide zero-slope white plateau across `[0.16, 0.40]`. Thus medium music landed directly in the white zone and ACES tonemapping washed out any pale yellow tint.
  - Using linear ramps into/out of `0.18` guarantees a non-zero slope across the white crossover (preventing lingering on white) while keeping the mathematically required neutral RGB crossing between `B >= G >= R` and `R >= G >= B` to prevent green/olive intermediate hues.

- **Alternatives considered**:
  - *Recalibrate `starHeat` only*: Rejected because any moderate-soft passage or transition (`0.16–0.38`) still lingers inside the wide `0.26` white plateau.
  - *Remove White crossover completely (direct Blue → Gold interpolation)*: Rejected because direct linear mixing of Blue `(0.42, 0.78, 1.00)` and Gold `(1.00, 0.80, 0.10)` passes through `G > R, B` (green/olive).
  - *Hard-step transition at `0.18`*: Rejected because discontinuous color jumps break smooth thermal dramaturgy on slow rises and calm cool-downs.

## 2. Eliminating High-Speed Spectrum Bar Stroboscopic Lockup

- **Decision**:
  1. Pass deterministic instantaneous track travel speed `uTrackSpeedMs` (computed statelessly in `SolarLoomScene.update()` from `path.distanceAt(t)` around `trackTime`, clamped to `[epilogueMs, maxMs]`) into both `ribbonMat` and `farRibbonMat` ([src/scenarios/solar-loom/scene.ts](../../src/scenarios/solar-loom/scene.ts)).
  2. Implement **Speed-Adaptive Octave Merging (`24 → 12 → 6` bars per `16 m` road-anchored bank)** inside `SPECTRUM_STRIP_GLSL` ([src/scenarios/solar-loom/shaders.ts](../../src/scenarios/solar-loom/shaders.ts)):
     - Base layout (`<= 60 km/h`): `24` bars per `16 m` bank (`0.667 m` pitch, `60 FPS` temporal Nyquist = `72 km/h`).
     - Mid-speed octave blend (`wOct1 = smoothstep(16.0, 21.0, uTrackSpeedMs)` m/s, `~57.6–75.6 km/h`): blends smoothly into `12` bars per `16 m` bank (`1.333 m` pitch, `60 FPS` temporal Nyquist = `144 km/h`), widening spectral band kernel (`kernelW = 2.0`) so all 16 bands remain represented.
     - High-speed octave blend (`wOct2 = smoothstep(28.0, 38.0, uTrackSpeedMs)` m/s, `~100.8–136.8 km/h`): blends smoothly into `6` bars per `16 m` bank (`2.667 m` pitch, `60 FPS` temporal Nyquist = `288 km/h` — strictly above the `240 km/h` maximum speed), pooling the 16 bands cleanly (`kernelW = 4.0`).
     - Apply a mild complementary gap softening (`gapExtra = 0.08 * smoothstep(42.0, 66.7, uTrackSpeedMs)`) at peak speeds (`151–240 km/h`) to cushion lower-refresh-rate displays without collapsing bar separation.

- **Rationale**:
  - With `24` bars per `16 m` bank (`0.667 m` pitch), `60 FPS` temporal Nyquist is `20.0 m/s = 72 km/h`. At `144 km/h` (`40 m/s`, dead center of Solar Loom's active groove cruise `135–195 km/h`), the camera advances `0.667 m/frame = 1.000 bar/frame`, stroboscopically locking every bar onto its neighbor's screen position ("wagon-wheel lock"). At `240 km/h`, it steps `1.67 bars/frame` (`60 FPS`) or `2.00 bars/frame` (`50 FPS`).
  - Merging by exact octaves (`24 → 12 → 6`) preserves 100% physical road anchoring (`vUv.y = s / 8.0`, zero slip relative to rails), raises the `60 FPS` temporal Nyquist ceiling to `288 km/h`, keeps discrete horizontal bars crisp and readable at `240 km/h`, and naturally compensates for the `70° → 139°` FOV expansion (`tan(69.5°)/tan(35°) ≈ 3.82×`, matching the `4×` bar-pitch scaling so apparent screen thickness stays visually consistent).

- **Alternatives considered**:
  - *Fixed larger bar pitch (`>= 2.3 m` everywhere)*: Rejected because bars look overly chunky at `60–120 km/h`.
  - *Camera-locked spectrum UVs*: Rejected because bars drag along with the camera like a screen overlay instead of riding on the glass road.
  - *Pure temporal motion blur (`lonMask` fade above `72 km/h`)*: Rejected because individual bars dissolve into a continuous featureless band during climaxes (`140–240 km/h`).
  - *Stateless phase-slip scrolling*: Rejected because bars visibly slide forward relative to the physical highway rails/brackets at high speed.

## 3. Scenario Versioning (`16 → 17`) & Isolation

- **Decision**: Increment `solarLoomLogic.version` from `16` to `17` in [src/scenarios/solar-loom/logic.ts](../../src/scenarios/solar-loom/logic.ts) while retaining `stableSongSeed: true` (ADR 0013). Leave `src/audio/`, `src/scenarios/voxel/`, and `src/scenarios/synthwave/` completely untouched.
- **Rationale**: Modifying `starHeat` in `analyzeSolarLoom()` changes deterministic `100 Hz` scenario output for identical audio bytes, requiring a `scenarioVersion` increment under Constitution Development Workflow rules while preserving song-anchored world geometry and star/galaxy bearings.
