# Phase 1 Data Model: The Solar Loom v12

**Feature**: `specs/012-solar-loom-v12-polish` | **Date**: 2026-12-08  
**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

---

## 1. Domain Entities & Updated Structures

### 1.1 `SolarLoomAnalysis` (`src/scenarios/solar-loom/analysis.ts`)
Deterministic, `WeakMap<Timeline, ...>`-memoized whole-track musical intelligence model (`100 Hz` sample rate).

| Field / Change | Type / Range | Role & v12 Rules |
|---|---|---|
| `musicalPace` *(new)* | `Float32Array` (`[0, 1]`, `100 Hz`) | Hybrid pace envelope combining global BPM (`tempoScore` gated by `tempoConf`), centered `2.0 s` local onset cadence, track-relative active energy gate, `section`, `buildup`, `climaxWeight`, and `valley`. Identically `0` on silent tracks. |
| `starHeat` *(recalibrated)* | `Float32Array` (`[0, 1]`, `100 Hz`) | Adaptive thermal curve with `STAR_HEAT_RISE_TAU_S = 0.95 s`, `STAR_HEAT_FALL_TAU_S = 1.65 s`, dynamic-contrast-aware `intensityCeiling` (`[0.88, 1.0]` for dynamic tracks; `< 0.62` for quiet/flat ambient), and `isCalmEnding` ramp (`<= 0.14` by `musicEndS - 1.5 s`). |
| `macroEvents` *(updated)* | `readonly MacroEventPlacement[]` | Strictly `['kerr-black-hole']` on the ~80–85% non-comet song subset (`!prefersMeteor`), or `[]` on the ~15–20% former-comet subset (`prefersMeteor`) and silent tracks — identical in production and local development. |
| `MacroEventKind` *(updated)* | `'asteroid-belt' \| 'kerr-black-hole' \| 'nebula-rift'` | `'ionic-comet'` removed completely. |
| `corridorZone` / `corridorZoneSpans` *(updated)* | `Uint8Array` / `CorridorZoneSpan[]` | Alternating `'rings'` and `'asteroids'` acts across the full `[introPhysicalStartS, limitEnd]` span with zero comet-reserved empty sky gaps. |
| `introPhysicalStartS` *(updated)* | `number` (`s`) | Computed via the unified `speedFromPace(musicalPace)` curve so `+720 m` horizon lead remains accurate at elevated main-body speeds. |
| Removed fields/types | — | `devBothLandmarks`, `AnalyzeSolarLoomOptions` comet flag, `CometExitMode`, `CometFlightSpec`, `CometFlybyState`, and all `COMET_*` constants are removed. |

---

### 1.2 `MusicalPaceProfile` (`src/scenarios/solar-loom/path.ts`)
Governs stateless forward velocity (`[60, 240] km/h`, `36 km/h` epilogue) and vertical FOV (`[62°, 139°]`, `70°` neutral) across `createSolarLoomPath(timeline, worldSeed)`.

- **Inputs**: `analysis.musicalPace`, `analysis.section`, `analysis.valley`, `analysis.buildup`, `analysis.climaxWeight`, `analysis.isSilent`, `analysis.isCalmEnding`, `pitch[i]`.
- **State Transitions & Regimes**:
  - `isSilent === true`: speed `60 km/h` easing to `36 km/h` in epilogue; FOV fixed at `70°`.
  - Quiet openings / soft breakdowns / valleys: `activityGate` suppresses tempo boost so speed settles in `~60–90 km/h` and FOV in `~62°–78°` even on high-BPM tracks.
  - Slow-tempo verses / moderate grooves (`<= 80 BPM`): `~80–125 km/h`, `~70°–92°`.
  - Driving rhythmic verses / builds (`>= 110 BPM`): `~135–195 km/h`, `~95°–122°`.
  - Slow-tempo intense climaxes (`<= 80 BPM`, peak `climaxWeight`): `~175–225 km/h`, `~115°–135°`.
  - Fast-tempo intense climaxes: `~220–240 km/h`, `~130°–139°`.
  - Post-music epilogue (`musicEndS .. musicEndS + 5 s`): smooth ease to `36 km/h` and `70°`.
- **Invariants Preserved**: Monotonic arc-length `distanceAt(t)`, exact inverse `timeAt(d)`, `ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`, `100%` `>= 50%` Living Star framing, tiered non-corkscrew above-deck star bounds.

---

### 1.3 `StellarThermalCurve` (`src/scenarios/solar-loom/shaders.ts`, `src/scenarios/solar-loom/scene.ts`)
Continuous GPU + CPU color mapping parameterized by `heat ∈ [0, 1]`.

- **Hue-Purity Stops** (`core`, `hot`, `pore`, `rim`, `outAccent`, plus `nebulaDualPalette` foreground clouds/reflections):
  - `heat = 0.00` (**Cool Blue**): `B > G > R` (sapphire/azure, zero violet).
  - `heat = 0.26` (**Stellar White Crossover**): `R ≈ G ≈ B` (`|max - min| <= 0.04`), preventing green, purple, and pink crossover casts.
  - `heat = 0.50` (**Golden Yellow**): `R >= G >> B` (`G / R >= 0.72` on `core`/`outAccent`, warm amber pores), true yellow without olive-green.
  - `heat = 0.74` (**Fiery Solar Orange**): `R > G >> B`, clean thermal transition.
  - `heat = 1.00` (**Crimson Red Giant**): `R >> G > B`, deep crimson without salmon-pink desaturation.
- **Backdrop Isolation**:
  - `nebulaDualPalette`: pure Blue → Ivory → Gold → Crimson palette shared by close volumetric clouds (`CANYON_PILLAR_FRAG`), glass highway reflections (`RIBBON_FRAG`, `FAR_RIBBON_FRAG`), aerodynamic fins (`HARDWARE_FRAG`), rings (`RING_FRAG`), conduits (`SPIRE_FRAG`, `FAR_SPIRE_FRAG`), crystals (`CRYSTAL_FRAG`), and ambient asteroid tint (`ASTEROID_FRAG`). (`cViolet` blend removed from `CANYON_PILLAR_FRAG`).
  - `skyNebulaDualPalette`: used exclusively by `SKY_DOME_FRAG` so the distant background cosmic dome preserves subtle deep-space astronomical depth contrast.

---

### 1.4 `DistantEdgeSmoothingProfile` (`src/scenarios/solar-loom/post.ts`, `shaders.ts`, `scene.ts`, `geometry.ts`)
Coordinated GPU pipeline ensuring smooth edges and zero stipple holes across standard and HiDPI displays.

- **Pipeline Stages (`SolarPost`)**:
  1. `sceneTarget` (`HalfFloatType` / `UnsignedByteType` fallback, `DepthTexture`): adaptive MSAA (`min(maxSamples, 4)` for `DPR <= 1.25`; `min(maxSamples, 2)` for `DPR > 1.25`).
  2. `nebulaTarget` -> `nebulaBlurTarget` (bilateral 1/2-res clouds) & `shaftTarget` (1/4-res occlusion shafts) & `down/up` (4-level selective bloom).
  3. `ldrTarget` *(new, `UnsignedByteType`, `LinearFilter`)*: receives `FINAL_FRAG` output (Schwarzschild lens + nebula + shafts + bloom + flare + ACES + saturation + vignette + gamma) with perceptual luma packed into `.a` (pre-dither).
  4. `FXAA_FRAG` *(new, renders `ldrTarget` to screen / `previous`)*: single-pass edge-adaptive luma anti-aliasing + final `ign` 8-bit debanding dither.
- **Shader & LOD Rules**:
  - Zero binary `ign` pixel-hole `discard` in any world/far material (`RING_FRAG`, `FAR_RING_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `TORUS_FRAG`, `HARDWARE_FRAG`, `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`, `CRYSTAL_FRAG`).
  - Near opaque rings/asteroids (`renderOrder = 2`, `depthWrite = true`) cover `< 480 m` / `< 580 m`; far transparent rings/asteroids (`renderOrder = 1`, `depthWrite = false`) smoothly cross-fade behind them (`465–480 m` / `565–580 m`) and dissolve cleanly into space without pixel holes.
  - Analytical `fwidth(absU)` rail/edge coverage filtering in `RIBBON_FRAG` and `FAR_RIBBON_FRAG`.
  - Higher-resolution far silhouettes: `FAR_RIBBON_SAMPLES = 48`, `farRing` `32` segments, `farSpire` `12` segments, `farAst` subdivision `2`.

---

### 1.5 `SolarLoomParams` (`src/scenarios/solar-loom/logic.ts`)
- `solarLoomLogic.version = 12`, `solarLoomLogic.stableSongSeed = true`.
- Removes `cometTailGlow` from `SolarLoomParams` while keeping `starCoronaPulse`, `starProminenceWave`, `ribbonFilamentWave`, `ribbonRailSpark`, `ringPlasmaAccent`, `asteroidRimBoost`, `blackHoleDiskEnergy`, `dustSparkle`, and `domeAmbientLift` isolated on their single-band drivers.
