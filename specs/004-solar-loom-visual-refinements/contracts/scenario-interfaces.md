# Module & Rendering Contracts: The Solar Loom v4

**Feature**: `004-solar-loom-visual-refinements`  
**Date**: 2026-12-02

All changes for v4 remain strictly encapsulated inside `src/scenarios/solar-loom/` (plus unit tests in `tests/solar-loom.test.ts` and post-implementation documentation sync). No shared frontend, audio, Worker protocol, or backend contracts are modified.

---

## 1. Pure Logic & Worker Boundary Contract (`src/scenarios/solar-loom/`)

Pure modules (`noiseVolume.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) MUST remain 100% DOM-free and Three.js-free so they execute identically inside the Web Worker and Node `>=24` unit tests (`Constitution Principle IV`).

### 1.1 `logic.ts`

- **Exported Contract**: `solarLoomLogic: ScenarioLogic<SolarLoomParams, SolarLoomSegment>`
  - `id`: `'solar-loom'` (unchanged)
  - `version`: **`4`** (bumped from `3` per Constitution *Scenario & Generation Versioning*)
  - `config`: unchanged (`segmentLength: 120`, `segmentsAhead: 7`, `segmentsBehind: 2`, `eyeHeight: 2.0`, `viewDistance: 2400`, `pathTilt: 1`, `speedGraph: true`)
  - `interpret(features, seed)`: preserves strict G1..G8 band isolation (zero cross-group parameter leakage)

### 1.2 `analysis.ts`

- **Exported Pure Functions & Constants**:
  - `analyzeSolarLoom(timeline: Timeline, worldSeed: Seed): SolarLoomAnalysis` (memoized via `WeakMap<Timeline, Map<string, SolarLoomAnalysis>>`)
  - `sampleCurve(curve: Float32Array, rate: number, timeS: number): number`
  - `sampleClimaxFocus(analysis: SolarLoomAnalysis, timeS: number): ClimaxFocusCode`
  - `computeBlackHoleFlyby(path: TrackPath, bhEvent: MacroEventPlacement, starDir: readonly [number, number, number], worldSeed: Seed): BlackHoleFlybySpec`
  - `evaluateCometFlyby(path: TrackPath, cometEvent: MacroEventPlacement, starDir: readonly [number, number, number], trackTime: number, cameraPos: readonly [number, number, number]): CometFlybyState`
  - `CLIMAX_FOCUS`, `BH_PHYSICAL_SHADOW_R`, `COMET_MIN_CLEARANCE_M`
- **Determinism Invariants**:
  - Zero `Math.random()`, zero wall-clock reads, zero mutable cross-call state outside the pure memoization cache.
  - Evaluating `sampleCurve(analysis.galaxySpinPhase, analysis.rate, t)` or `evaluateCometFlyby(...)` out of chronological order (`t = 100 → 15 → 100`) MUST return bit-identical values.

### 1.3 `geometry.ts`

- **Exported Pure Functions & Constants**:
  - `buildSolarLoomSegment(input: SegmentInput): SolarLoomSegment`
  - Exported constants for invariant tests: `PORTAL_EXCLUSION_MARGIN = 45.0`, `PORTAL_CLIMAX_RING_SPACING = 31.0`, `CRYSTAL_HEAT_CUTOFF = 0.42`, `ASTEROID_MAX_DIAMETER = 32.0`, `ASTEROID_MIN_SURFACE_CLEARANCE = 10.0`, `MEGA_RING_INNER_RADIUS = 10.5`, `COLLAR_INNER_RADIUS = 6.5`, `SOLAR_LOOM_EYE_HEIGHT = 2.0`
- **Guarantees**:
  - Zero duplicate instances across adjacent segments (`[startDistance, startDistance + length)` half-open ownership).
  - Zero solid obstacles invading the `6.0 m` camera eye safety cylinder.
  - Zero `G4b` ice crystals emitted where local `starHeat >= CRYSTAL_HEAT_CUTOFF` or `climaxWeight >= 0.42`.
  - Positive `G4b` crystal emission on silent and calm/cool tracks (`calmer = colder = ice`).
  - Zero `G2b` collars, `G3b` tori, close `G3c` spires (`latDist < 105 m`), or large/central `G4a` asteroids (`rCenter < 42 m || diameter > 18 m`) inside any active portal's `[portalStartD - 45 m, portalEndD + 45 m]` breathing zone.

---

## 2. Main-Thread Rendering & Pipeline Contract (`scene.ts`, `shaders.ts`, `post.ts`)

### 2.1 Render Pass Ordering & Alpha / Depth Invariants

| Stage | Target | Resolution | Camera | Contents & Blend / Depth Rules | Alpha Channel Semantics |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **0 (One-Time)** | `nebulaCubeTarget` (`WebGLCubeRenderTarget`) | `512×512×6` (`RGBA8`) | `THREE.CubeCamera` | Executed **once** on first `render()` (during `Experience.prepare()`). Bakes deterministic physical-channel nebula (`R` diffuse, `G` ionization rims, `B` inner gas, `A` dust optical depth). Immediately disposes temporary bake scene/mesh/material. | Stores physical dust optical depth `[0, 1]` |
| **1a (Celestial)** | `sceneTarget` (`HalfFloat` / fallback `RGBA8`, MSAA 4× desktop / 0× mobile) | `1×` native | `celestialCamera` (**1:1 exact copy of `camera`**) | `G8` Sky Dome (1 cubemap lookup + full-res stars, `alpha = 0.0`), `3` Dynamic Galaxy Quads (`ADDITIVE_PRESERVE_ALPHA`), `G1` Living Star (`PREMULTIPLIED_PRESERVE_ALPHA`). `depthTest: false`, `depthWrite: false`. | Strictly **`tScene.a = 0.0`** across entire sky |
| **1b (World)** | `sceneTarget` (`clearDepth()` only; color preserved) | `1×` native | `camera` | Opaque geometry (`G2` track, `G2b` hardware, `G3` mega-rings, `G3b` tori, `G3c` spires, `G4a` asteroids, `G4b` ice crystals, `G6` comet nucleus: `depthTest: true, depthWrite: true, alpha = 1.0`), **`G5` 3D Fly-By Black Hole** (`depthTest: true, depthWrite: false, NORMAL_PRESERVE_ALPHA`, `renderOrder: 1`), `G6` comet micro-debris `Points` + `G7` stardust + `G7b` climax speed streaks (`ADDITIVE_PRESERVE_ALPHA`). | Opaque world writes **`alpha = 1.0`** (occludes god-rays & masks BH lensing); BH preserves **`dstAlpha`** so lensing wraps open sky only |
| **2 (Volumetric)** | `nebulaTarget` | `1/2×` | `camera` | `nebulaScene` containing `G8b` Close Nebula Cloud Ellipsoids + **`G6` Volumetric 3D Comet Coma & Dual Tail** (`BoxGeometry(2,2,2)`, `BackSide`, `VOLUMETRIC_NEBULA_BLEND`). Both read resolved `sceneTarget.depthTexture` (`tDepth`) for exact foreground occlusion. | Premultiplied RGB + volumetric absorption alpha |
| **3 (Sunbeams)** | `shaftTarget` | `1/4×` | Fullscreen quad | 24-step IGN radial crepuscular march occluded by `tScene.a`, attenuated smoothly by `uSolarDimming` during closest BH approach and smooth radial `onScreen` falloff across `360°` roll. | N/A |
| **4 (Bloom)** | `down[0..3]` / `up[0..3]` | `1/2×`..`1/16×` | Fullscreen quad | 4-level selective HDR bloom (`uPrefilter = 1` on level 0). | N/A |
| **5 (Composite)** | Screen (`null`) | `1×` native | Fullscreen quad | Foreground-masked Schwarzschild lensing (`tScene.a == 0` source & destination check using `camera`-projected 3D BH `uBHScreen`), Stage 2 volumetric composite (`tNebula`), occluded shafts (`tShafts * uShaftStrength * uSolarDimming`), bloom, occluded anamorphic flare, ACES tonemap, vignette, IGN dither. | `alpha = 1.0` |

### 2.2 1:1 Roll Coupling Contract (`scene.ts`)

- Exported constant `CELESTIAL_ROLL_COUPLING = 1.0` (replacing removed `MAX_CELESTIAL_ROLL_RAD`).
- `syncCelestialCamera(camera)` copies `position`, `quaternion`, and projection matrices identically (`celestialCamera.quaternion.copy(camera.quaternion)`).
- `uStarDirWorld` and `uStarDirCelestial` share the exact same immutable per-track normalized vector (`uStarDirWorld === uStarDirCelestial`).

### 2.3 GPU Resource Ownership & Disposal Contract (`scene.ts`)

Every GPU resource created during construction, attachment, or the one-time cubemap bake MUST be explicitly disposed:

- **Immediate post-bake disposal (inside first `render()`)**: temporary `bakeGeo`, `bakeMat`, `bakeScene`, `cubeCamera` references released immediately after `cubeCamera.update(renderer, bakeScene)`.
- **Persistent scene disposal (inside `SolarLoomScene.dispose()`)**:
  - `this.nebulaCubeTarget?.dispose()`
  - `this.galaxyGeo.dispose()` and every `mat.dispose()` in `this.galaxyMats`
  - `this.cometVolGeo.dispose()`, `this.cometVolMat.dispose()`, `this.cometDebrisGeo.dispose()`, `this.cometDebrisMat.dispose()`, `this.cometCoreGeo.dispose()`, `this.cometCoreMat.dispose()`
  - All existing geometries, materials, `noiseTex`, `ribbons`, instanced meshes, and `this.post?.dispose()`.

---

## 3. Shared Infrastructure & Scenario Isolation Check

- `src/scenarios/types.ts`: **unchanged**
- `src/experience/controller/experience.ts`: **unchanged**
- `src/audio/**`: **unchanged**
- `src/world/**`: **unchanged**
- `src/scenarios/synthwave/**`: **unchanged**
- `src/scenarios/voxel/**`: **unchanged**
- `server/**`: **unchanged**
