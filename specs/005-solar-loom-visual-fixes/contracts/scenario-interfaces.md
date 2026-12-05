# Phase 1 Interface & Shader Contracts: The Solar Loom v5

**Feature**: `005-solar-loom-visual-fixes`  
**Date**: 2026-12-02  
**Spec**: [spec.md](./spec.md) | **Data Model**: [data-model.md](./data-model.md)

This contract defines the exact module boundaries inside `src/scenarios/solar-loom/` and confirms **zero modifications** to shared Sonora contracts (`src/scenarios/types.ts`, `src/experience/controller/experience.ts`, `src/world/generation/world.worker.ts`, `src/audio/`, `server/`).

---

## 1. `ScenarioLogic` & `ScenarioScene` Integration Contract (`logic.ts`, `scene.ts`)

### `solarLoomLogic` (`src/scenarios/solar-loom/logic.ts`)
- `id`: `'solar-loom'` (unchanged)
- `version`: **`5`** *(incremented from `4` per Constitution Principle III)*
- `config`:
  - `segmentLength: 120`
  - `segmentsAhead: 8` *(up from `7` → `>= 840 m` guaranteed ahead)*
  - `segmentsBehind: 2`
  - `viewDistance: 2800` *(up from `2400` → covers full `farField` horizon)*
  - `speed`, `eyeHeight`, `pathTilt`, `speedGraph`: unchanged
- `farField` *(NEW — uses existing `ScenarioLogic.farField` contract in `src/scenarios/types.ts`)*:
  - `config: { segmentLength: 360, segmentsAhead: 7, segmentsBehind: 1 }` *(`>= 2,160 m` guaranteed ahead)*
  - `generateSegment(input: SegmentInput): SolarLoomFarSegment` → delegates to `buildSolarLoomFarSegment(input)`
- `interpret(features, seed): SolarLoomParams`: unchanged isolated G1–G8 single-band mapping.

### `SolarLoomScene` (`src/scenarios/solar-loom/scene.ts`)
Implements the existing optional methods on `ScenarioScene` (`src/scenarios/types.ts:43-44`):
- `addFarSegment(index: number, descriptor: unknown, startDistance: number): void`
- `removeFarSegment(index: number): void`
- `attach(ctx: ScenarioSceneContext)`: resolves path-anchored galaxy schedule via `buildGalaxyScheduleForPath(analysis, ctx.path, ctx.worldSeed)` when `ctx.path` is present (falling back to `analysis.galaxies`), plus `computeBlackHoleFlyby(...)` as before.
- `dispose()`: explicitly disposes every newly added `far*` geometry, `far*` material, `far*` instanced mesh, far ribbon map entry, `cometHaloMesh` / `cometTailMesh` geometry & material, and all `6` galaxy materials in `galaxyMats` — leaving zero leaked GPU resources.

---

## 2. Pure Logic Module Exports (`analysis.ts`, `path.ts`, `geometry.ts`)

### `src/scenarios/solar-loom/analysis.ts`
- `export const CORRIDOR_ZONE = { open: 0, rings: 1, asteroids: 2 } as const;`
- `export type CorridorZoneCode = (typeof CORRIDOR_ZONE)[keyof typeof CORRIDOR_ZONE];`
- `export interface CorridorZoneSpan { ... }`
- `export function sampleCorridorZone(analysis: SolarLoomAnalysis, timeS: number): CorridorZoneCode`
- `export type GalaxySizeTier = 'small' | 'small-plus' | 'medium' | 'large';`
- `export interface ResolvedGalaxyState { ... }`
- `export function buildGalaxyScheduleForPath(analysis: SolarLoomAnalysis, path: TrackPath | undefined, worldSeed: Seed): readonly BackgroundGalaxySpec[]`
- `export function resolveGalaxyState(spec: BackgroundGalaxySpec, trackTime: number): ResolvedGalaxyState`
- `export const COMET_MIN_CLEARANCE_M = 240.0;`
- `export function evaluateCometFlyby(path, cometEvent, starDir, trackTime, cameraPos): CometFlybyState` *(returns oblique `tailDirX/Y/Z`, orthogonal `curveDirX/Y/Z`, `obliqueSin`, and `camDistanceM`)*

### `src/scenarios/solar-loom/path.ts`
- `export const SOLAR_LOOM_FOV = { min: 62, neutral: 70, max: 139 } as const;`
- `export const SOLAR_LOOM_STAR_REF_ASPECT = 1.58;`
- `export const SOLAR_LOOM_STAR_NDC_LIMIT = 0.96;`
- `export function projectStarToReferenceNdc(pose: PathPose, fovDeg: number, starDir: readonly [number, number, number], aspect?: number): StarReferenceProjection`

### `src/scenarios/solar-loom/geometry.ts`
- `export const FAR_SEGMENT_LENGTH = 360;`
- `export const FAR_RIBBON_SAMPLES = 18;`
- `export const FAR_ASTEROID_MIN_DIAMETER = 7.5;`
- `export const ASTEROID_SLOT_SPACING = 6.0;` *(exported for invariant tests)*
- `export const ASTEROID_SPIRE_MIN_LAT_DIST = 135.0;` *(distant outer-periphery spire floor inside `ZONE_ASTEROIDS`)*
- `export interface SolarLoomFarSegment { ... }`
- `export function computePortalIntervals(analysis: SolarLoomAnalysis, path: TrackPath, worldSeed: Seed): readonly PortalInterval[]`
- `export function buildSolarLoomSegment(input: SegmentInput): SolarLoomSegment`
- `export function buildSolarLoomFarSegment(input: SegmentInput): SolarLoomFarSegment`

---

## 3. GLSL ES 3.00 Shader Uniform & Attribute Contracts (`shaders.ts`, `scene.ts`)

All shaders target WebGL 2 / GLSL ES 3.00 (`Three.js 0.187.0` `THREE.ShaderMaterial`) and preserve the `SolarPost` occlusion alpha contract:
- Celestial pass (`celestialScene`): outputs `alpha = 0.0` (open sky for crepuscular rays).
- World opaque pass (`worldScene`): outputs `alpha = 1.0` (solid ray occluder; dissolved smoothly via `ign(gl_FragCoord.xy)` rather than `col * fade`).
- World additive pass (`worldScene` meteor halo/tail/sparks, dust, streaks): uses `ADDITIVE_PRESERVE_ALPHA` (`blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor`) so destination alpha stays intact while entering Stage 4 Bloom natively.

| Visual Group | Shader Pair | New / Updated Attributes & Uniforms | Render Target & Depth |
| --- | --- | --- | --- |
| **G8c Galaxies** (pool `6`) | `GALAXY_VERT` / `GALAXY_FRAG` | Uniforms: `uGalDir`, `uGalRight`, `uGalUp`, `uGalRadiusRad`, `uTiltRad` (`[18°, 45°]`), `uOrientation`, `uSpinAngle`, `uArmCount`, `uPaletteVariant`, `uSeedPhase`, `uVisibility`, `uBhAtten`. Varying: `vWorldDir`. | `celestialScene` (`NORMAL_PRESERVE_ALPHA`, `depthWrite: false`) |
| **G4a Near Asteroids** (`capacity: 768`) | `ASTEROID_VERT` / `ASTEROID_FRAG` | New Instanced Attr: `aAstMeta` (`vec4`: `seedOff, variantRoll, mineralTint, crackFreq`). Uniforms: `uStarHeat`, `uHandoverRange` (`vec2(660, 780)`), `uNearOnlyFade` (`vec2(580, 760)`), `uFarMinDiam` (`7.5`). Varying: `vAstMeta`, `vApproxDiam`. | `worldScene` (opaque + IGN handover/dissolve + `dFdx/dFdy` bevel `< 380 m`) |
| **G2/G2b/G3/G3b/G3c/G4b Near Opaque** | `RIBBON_*`, `HARDWARE_*`, `RING_*`, `TORUS_*`, `SPIRE_*`, `CRYSTAL_*` | Shared `uHandoverRange` (`vec2(660, 780)`) for far-paired groups (`RIBBON`, `RING`, `SPIRE`) and `uNearOnlyFade` (`vec2(580, 760)`) for near-only groups (`HARDWARE`, `TORUS`, `CRYSTAL`). Zero `col * fade` black attenuation; `ign(gl_FragCoord.xy)` dissolve + `vec4(col, 1.0)`. | `worldScene` (opaque, `alpha = 1.0`) |
| **Far LOD Layers** (`farRibbon`, `farRings`, `farSpires`, `farAsteroids`) | `FAR_RIBBON_VERT/FRAG`, `FAR_RING_VERT/FRAG`, `FAR_SPIRE_VERT/FRAG`, `FAR_ASTEROID_VERT/FRAG` | Shared `uHandoverRange` (`vec2(660, 780)`) complementary IGN ramp + `uFarFadeRange` (`vec2(1760, 2100)`) distant IGN dissolve; `FAR_ASTEROID_*` receives `aAstMeta` + `uStarHeat` for lightweight thermal tinting (lava hint / ice hint / basalt). | `worldScene` (opaque, `alpha = 1.0`, low-poly geometry) |
| **G6 Dual-Mode Meteor** (4 layers in `worldScene`) | `COMET_CORE_*`, `COMET_HALO_*`, `COMET_TAIL_*`, `COMET_DEBRIS_*` | All receive `uStarHeat`, `uTime`, `uVisibility`, `uTailGlow`, `uTailDir`; `COMET_TAIL_VERT/FRAG` adds `aShellLayer` (`0=core, 0.5=mid, 1=outer`) + Fresnel `pow(abs(dot(n, v)), 1.65)` + animated 3D `tNoise` filaments; `COMET_DEBRIS_VERT/FRAG` streams `256` sparks statelessly along tail cone. *(Removed from `nebulaScene`; `COMET_VOL_*` removed.)* | `worldScene` (`sceneTarget` Stage 1b Pre-Bloom, hardware `depthTest: true`) |

---

## 4. Pool Capacity & Nearest-First Ordering Contract (`scene.ts`)

| Pool | Layer | Capacity | Ordering Rule |
| --- | --- | --- | --- |
| `bracketMesh` | Near `G2b` | `192` | Ahead segments ascending from `currentNearIndex`, then behind descending |
| `collarMesh` | Near `G2b` | `160` | Same nearest-first order |
| `ringMesh` | Near `G3` | `96` | Same nearest-first order |
| `torusMesh` | Near `G3b` | `64` | Same nearest-first order |
| `spireMesh` | Near `G3c` | `64` | Same nearest-first order |
| `pillarMesh` | Near `G8b` | `64` | Same nearest-first order |
| `astMesh` | Near `G4a` | `768` | Same nearest-first order |
| `crysMesh` | Near `G4b` | `256` | Same nearest-first order |
| `farRingMesh` | Far `G3` | `160` | Ahead segments ascending from `currentFarIndex`, then behind descending |
| `farSpireMesh` | Far `G3c` | `128` | Same nearest-first order |
| `farAstMesh` | Far `G4a` | `768` | Same nearest-first order |
| `galaxyMeshes` | Celestial `G8c` | `6` | 4 active lanes + up to 2 handoff slots; dedicated `tmpVecD` scratch vector |

---

## 5. Automated Invariant Contract Matrix (`tests/solar-loom.test.ts`)

Every requirement maps to an automated pure Node invariant test (`npm test`):

| Contract ID | Spec Ref | Verified Pure Invariant |
| --- | --- | --- |
| **INV-01** | `FR-001`, `FR-002`, `SC-001` | `100%` of sampled timestamps satisfy `projectStarToReferenceNdc(..., 1.58)` within `|ndcX| <= 0.98`, `|ndcY| <= 0.98`, `dotForward > 0`; dynamic tracks sustain `> 30°` angular exploration off `starDir`; `ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`. |
| **INV-02** | `FR-003`, `SC-002` | `SOLAR_LOOM_FOV.max === 139`; dynamic climax peak `fovAt(t)` reaches `>= 131°` (target `~134°–136°`, `< 138.9°` non-clipping); calm valleys stay `<= 74°`; smooth transitions without abrupt steps. |
| **INV-03** | `FR-004`–`FR-006`, `SC-003` | `solarLoomLogic.farField` configured (`360 m × 7 ahead`); far ribbon seam `< 1e-5 m`; bit-identical world matrices (`< 1e-6 m`) between `far` segments and overlapping `3` `near` segments for `megaRings`, `spires`, and `diameter >= 7.5 m` `asteroids`; all far arrays depth `<= 1` transferable. |
| **INV-04** | `FR-007`, `SC-004` | Concise `10–15 s` alternating `ZONE_RINGS` / `ZONE_ASTEROIDS` spans separated by `>= 3.5 s` `ZONE_OPEN` buffers on full tracks; `0` asteroids in `ZONE_RINGS` or buffers; `0` mega-rings, `0` collars (`kind=1`), `0` obsidian tori, and `0` spires with `latDist < 135 m` in `ZONE_ASTEROIDS`; `0` mega-ring portals during peak `ionic-comet` window. |
| **INV-05** | `FR-008`–`FR-010`, `SC-005` | Asteroid density `>= 2.5×` v4 baseline inside `ZONE_ASTEROIDS`; diameters strictly inside `[1.8, 32.0] m` and surface clearance `>= 10.0 m`; `asteroids.meta` length `=== count * 4` with balanced lava-eligible (`>= 0.52`) and ice-eligible (`< 0.48`) rolls; non-silent cool tracks emit cool `ZONE_ASTEROIDS`; silent tracks emit `0` asteroids and `0` rings. |
| **INV-06** | `FR-011`–`FR-013`, `SC-006` | `ionic-comet` remains selective top-2 candidate; `evaluateCometFlyby` yields `camDistanceM >= 240 m`, strict orthogonality `|dot(tailDir, curveDir)| < 1e-5`, and oblique profile `obliqueSin >= 0.70` (`>= 45°`) across peak visibility. |
| **INV-07** | `FR-014`–`FR-016`, `SC-007` | At `100%` of timestamps `t ∈ [0, durationS]` (including `t = 0`), `3 <= visibleGalaxies <= 6` with `>= 1` `'medium'` (`>= 9.75°`) and `>= 1` `'large'` (`>= 12.0°`); every galaxy obeys `cruiseRadiusRad >= 7.5°` and `18° <= tiltRad <= 45°`; all 7 trajectory samples respect star (`>= 24°`) and BH (`>= 28°`) clearance; monotonic `galaxySpinPhase`. |
| **INV-08** | `FR-017`, `FR-018`, `SC-008` | `solarLoomLogic.version === 5`; byte-identical reproducibility across identical seeds and out-of-order arbitrary-time reconstruction (`t = 120 → 15 → 120`); zero regression across `tests/synthwave.test.ts`, `tests/voxel.test.ts`, and all other test suites. |
