# Interface & Invariant Contracts — The Solar Loom v12

**Feature**: `specs/012-solar-loom-v12-polish` | **Date**: 2026-12-08  
**Scope**: Strictly internal to `src/scenarios/solar-loom/` and verified by `tests/solar-loom.test.ts`. Zero shared contracts (`src/scenarios/types.ts`, `shared/contract.ts`, `src/world/`, `src/audio/`, `server/`) or sibling scenarios (`voxel`, `synthwave`) are modified.

---

## 1. Pure Logic, Analysis, Path & Geometry Contracts (Worker- and Node-Safe)

### 1.1 `src/scenarios/solar-loom/logic.ts`
- `solarLoomLogic.version === 12`
- `solarLoomLogic.stableSongSeed === true`
- **Cross-version seed continuity (ADR 0013)**: `createScenarioSeed({ audioIdentity, scenarioId: 'solar-loom', scenarioVersion: 12 }, { stableSongSeed: true })` MUST equal `v8`, `v9`, `v10`, and `v11` bit-for-bit.
- `SolarLoomParams` removes `cometTailGlow` while preserving all remaining isolated G1–G5, G7, and G8 single-band parameters (`starCoronaPulse`, `starProminenceWave`, `ribbonFilamentWave`, `ribbonRailSpark`, `ringPlasmaAccent`, `asteroidRimBoost`, `blackHoleDiskEnergy`, `dustSparkle`, `domeAmbientLift`).

### 1.2 `src/scenarios/solar-loom/analysis.ts`
- **Complete Comet Removal & Preserved Black Hole Subset (`selectMacroEvents`, `buildCorridorZones`)**:
  - `MacroEventKind` excludes `'ionic-comet'`.
  - Exported Comet symbols (`COMET_*`, `CometExitMode`, `CometFlightSpec`, `CometFlybyState`, `computeCometFlightSpec`, `evaluateCometFlyby`) and `devBothLandmarks` branching are removed completely.
  - Across both production and local development, `selectMacroEvents` returns `[kerr-black-hole]` for non-silent tracks outside the former-comet subset (`!prefersMeteor`, ~80–85%), and `[]` (neither Black Hole nor Comet) for tracks matching `prefersMeteor` (~15–20%) and silent tracks.
  - `buildCorridorZones` schedules uninterrupted alternating `'rings'` and `'asteroids'` stretches across `[introPhysicalStartS, limitEnd]` with zero comet-reserved open-sky gaps.
- **Responsive Track-Adaptive Thermal Curve (`analyzeSolarLoom`)**:
  - `STAR_HEAT_RISE_TAU_S === 0.95`, `STAR_HEAT_FALL_TAU_S ∈ [1.4, 2.0]` (recalibrated from `4.0 s` so mid-song drops cool promptly toward Yellow/Blue).
  - Dynamic tracks across varied mastering RMS volumes traverse Blue (`<= 0.28` in calm openings/valleys), Yellow (`~0.40–0.64` in moderate active sections), and Crimson Red (`>= 0.85` at peak climaxes), while genuinely quiet/flat ambient tracks remain restrained (`< 0.62`) and calm endings (`isCalmEnding === true`, `musicEndS >= 18`) cool cleanly to `<= 0.14` by `musicEndS - 1.5 s`.
- **Hybrid Musical Pace (`musicalPace`, `introPhysicalStartS`)**:
  - `SolarLoomAnalysis` exposes `musicalPace: Float32Array` (`100 Hz`, values in `[0, 1]`, identically `0` on silent tracks).
  - `introPhysicalStartS` uses the unified `musicalPace` speed table for `+720 m` horizon emergence after `introClearS = 20.0 s`.

### 1.3 `src/scenarios/solar-loom/path.ts`
- **Pace-Synchronized Speed & Field of View (`createSolarLoomPath`)**:
  - Preserves outer envelopes: speed `[60, 240] km/h` (`epilogueMs = 36 km/h`) and vertical FOV `[62°, 139°]` (`neutral = 70°`).
  - Silent tracks remain flat at `60 km/h` (easing to `36 km/h` in epilogue) and `70°` FOV.
  - Driving rhythmic tracks (`>= 110 BPM`): active non-valley main-body average speed lies within/above `~135–195 km/h` (`>= 135 km/h` mean across steady energetic grooves) and average vertical FOV lies within/above `~95°–122°` (`>= 95°`), peaking at `>= 220 km/h` and `>= 130°` at intense climaxes.
  - Slow-tempo tracks (`<= 80 BPM`): verses and moderate grooves glide calmly (`~80–125 km/h`, `~70°–92°`) — significantly slower/narrower than `>= 140 BPM` driving tracks at equal relative intensity — while intense climaxes still surge strongly (`~175–225 km/h`, `~115°–135°`).
  - Quiet introductions, soft breakdowns, and valleys pull smoothly back toward the calm floor even on high-BPM tracks.
  - Beatless tracks fall back gracefully to local onset cadence + musical intensity, staying calmer than driving rhythmic music.
  - Preserves `100%` `>= 50%` Living Star framing, tiered non-corkscrew above-deck bounds, `ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`, monotonic `distanceAt(t)`, and exact inverse `timeAt(d)`.

### 1.4 `src/scenarios/solar-loom/geometry.ts`
- Removes `cometEv` exclusion from `emitSpiresForRange` while preserving `SPIRE_STAR_CLEARANCE_DEG >= 20.0`, `introPhysicalStartS` gating, `>= 6.0 m` eye clearance, `FAR_RIBBON_SAMPLES >= 48`, and tight beat-locked mega-ring accuracy (`<= 35 ms` across `>= 90%` of rings on rhythmic tracks at elevated v12 speeds, `>= 16.0 m` spacing, steady `1×`/`2×`/`4×` subdivisions).

---

## 2. Shader, Post-Processing & Scene Contracts (`shaders.ts`, `post.ts`, `scene.ts`)

### 2.1 Pure Blue → Yellow → Red Thermal Palette (`SOLAR_PALETTE_GLSL`, `evalStarColors`)
- Sampled across `100%` of `heat ∈ [0.00, 1.00]` in `0.01` steps (`evalStarColors` and matching GLSL stops):
  - **Cool region (`heat <= 0.26`)**: `B >= G >= R` strictly on `core`, `hot`, `pore`, `rim`, `outAccent`, and foreground `nebulaDualPalette` (mathematically eliminating violet/purple `R > G` and green `G > B`).
  - **White crossover (`heat ≈ 0.26`)**: `max(R, G, B) - min(R, G, B) <= 0.05` (neutral luminous stellar white).
  - **Yellow-to-Red region (`heat >= 0.28`)**: `R >= G >= B` strictly on `core`, `hot`, `pore`, `rim`, `outAccent`, and foreground `nebulaDualPalette` (mathematically eliminating olive-green `G > R` and pink/salmon `B > G`).
  - **Moderate Yellow stop (`heat ≈ 0.50`)**: `core` and `outAccent` exhibit true golden yellow (`R >= 0.90`, `G / R >= 0.72`, `B <= 0.25`).
  - **Peak Crimson Red (`heat = 1.00`)**: `R > G > B` (`R >= 0.90`, `G <= 0.25`, `B <= 0.05`).
- `CANYON_PILLAR_FRAG` removes hardcoded `cViolet`; `SKY_DOME_FRAG` reads `skyNebulaDualPalette` so background cosmic dome contrast stays strictly decoupled from foreground cloud/highway reflections (`nebulaDualPalette`).

### 2.2 Distant Anti-Aliasing & Stipple-Free Shaders (`post.ts`, `shaders.ts`, `scene.ts`)
- **`SolarPost` (`post.ts`)**:
  - `sceneTarget` enables adaptive MSAA across ALL display pixel ratios (`min(capabilities.maxSamples, dpr <= 1.25 ? 4 : 2)`).
  - Adds reusable `ldrTarget` (`UnsignedByteType`, `LinearFilter`) and single-pass `FXAA_FRAG` post-tonemap edge anti-aliasing Pass (`FINAL_FRAG` packs perceptual luma into `.a` pre-dither; `FXAA_FRAG` applies edge-oriented luma AA + final `ign` debanding dither) disposed cleanly in `SolarPost.dispose()`.
- **Zero Stochastic `ign` Pixel Holes (`shaders.ts`)**:
  - `TORUS_FRAG`, `FAR_RING_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `FAR_ASTEROID_FRAG`, `CRYSTAL_FRAG`, and `HARDWARE_FRAG` contain zero `ign(gl_FragCoord.xy)` fragment `discard` calls; all fades multiply smoothly into fragment `alpha`.
  - `RING_FRAG` (`renderOrder = 2`, `depthWrite = true`) covers `< 480 m` solidly (`alpha = 1.0`, zero `ign` `discard`) and `FAR_RING_FRAG` (`renderOrder = 1`, `transparent: true`, `depthWrite: false`) smoothly ramps `[465, 480] m` and dissolves out to `900 m` without `ign` `discard`.
  - `ASTEROID_FRAG` (`renderOrder = 2`, `depthWrite = true`) covers `< 580 m` solidly (with vertex-space scale fade for small asteroids, BH pocket, and upcoming-zone solar suppression — zero `ign` `discard`), and `FAR_ASTEROID_FRAG` (`renderOrder = 1`, `transparent: true`, `depthWrite: false`) smoothly cross-fades `[565, 580] m` and dissolves out to `1,040 m`.
- **Analytical Rail Filtering & Far Mesh Smoothness**:
  - `RIBBON_FRAG` and `FAR_RIBBON_FRAG` apply `fwidth(absU)`-adaptive filtering and coverage attenuation to `isNeonRail`, `railCenter`, `outerAccent`, and `isMetalGuard`.
  - `buildFarMegaRingGeometry` uses `>= 32` tubular segments; `buildFarSpireGeometry` uses `>= 12` radial segments; `buildFarAsteroidGeometry` uses subdivision `>= 2`.
- **Comet Removal in `scene.ts` / `shaders.ts`**:
  - Zero `COMET_*` shaders, `comet*` fields/meshes, or `buildCometTailGeometry` remain; complete GPU disposal in `SolarLoomScene.dispose()` and `SolarPost.dispose()` with zero added runtime dependencies.
