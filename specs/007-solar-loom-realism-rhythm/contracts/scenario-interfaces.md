# Phase 1 Contracts: The Solar Loom v7 Module & Shader Interfaces

**Feature**: `specs/007-solar-loom-realism-rhythm/spec.md`  
**Boundary Rule**: All interfaces below are strictly internal to `src/scenarios/solar-loom/`. Zero shared engine contracts (`src/scenarios/types.ts`, `Experience`, `Timeline`, `SegmentManager`, `world.worker.ts`) and zero sibling scenarios (`src/scenarios/voxel/*`, `src/scenarios/synthwave/*`) are modified or imported across scenario boundaries.

---

## 1. Pure Worker/Node Module Contracts (Zero Three.js / Zero DOM)

### 1.1 `src/scenarios/solar-loom/beats.ts`
```ts
// Existing (preserved untouched for G3b floating off-track rings):
export function detectSolarLoomBeats(timeline: Timeline): SolarLoomBeatGrid;
export function evaluateFloatingRingBeat(
  grid: SolarLoomBeatGrid,
  trackTime: number,
  fallbackDrive: number,
  isSilent: boolean,
): FloatingRingBeatState;

// NEW — Scenario-isolated bass/kick beat detector for G3 track-encircling tunnel discs:
export function detectSolarLoomBassBeats(timeline: Timeline): SolarLoomBeatGrid;
```
- **Contract**:
  - WeakMap-memoized per `Timeline`.
  - Uses positive bass rise (`max(0, bass[i] - bass[i - 1])`) through the isolated `[60..180] BPM` autocorrelation + Ellis DP pipeline.
  - Falls back to `detectSolarLoomBeats(timeline)` if bass-only confidence `< SOLAR_LOOM_BEATS.minConfidence` or `beats.length === 0`.
  - Returns `EMPTY_GRID` on silent tracks (`energy <= SILENCE_LEVEL`).

### 1.2 `src/scenarios/solar-loom/geometry.ts`
```ts
export const MEGA_RING_INNER_RADIUS = 10.5;
export const MEGA_RING_OUTER_RADIUS = 11.85;
export const MEGA_RING_HALF_DEPTH = 0.80;
export const TUNNEL_REF_ASPECT = 16 / 9;
export const TUNNEL_EXIT_LEAD_S = 0.095;
export const TUNNEL_MIN_SPACING_M = 16.0;
export const TUNNEL_MAX_SPACING_M = 52.0;
export const TUNNEL_FALLBACK_SPACING_M = 28.0;

export interface TunnelRingPlacement {
  readonly ringIndex: number;
  readonly spanIndex: number;
  readonly distanceM: number;
  readonly passTimeS: number;
  readonly exitTimeS: number;
  readonly beatTimeS: number | null;
  readonly inClimax: boolean;
}

/** Exact timestamp when the 3D chamfered mega-ring at arc-length d exits the curved 16:9 viewing frustum. */
export function ringExitTime(path: TrackPath, ringDistanceM: number): number;

/** Deterministic WeakMap-memoized continuous bass-beat tunnel disc placements across all ZONE_RINGS spans. */
export function computeTunnelRingPlacements(
  analysis: SolarLoomAnalysis,
  path: TrackPath,
  worldSeed: Seed,
): readonly TunnelRingPlacement[];
```
- **Contract**:
  - Both `buildSolarLoomSegment()` and `buildSolarLoomFarSegment()` emit `megaRings` from `computeTunnelRingPlacements()`, guaranteeing bit-exact (`< 1e-6 m`) near ↔ far parity.
  - `G2b hardware` emits curved deck-edge brackets (`kind = 0`) only; `kind = 1` collar hoops are retired (`count of kind === 1` is `0`).
  - `computeFloatingToriPlacements()` accepts `tunnelRings: readonly TunnelRingPlacement[]` (or uses the continuous `ZONE_RINGS` tunnel shell clearance `baseClearance >= 25.0 m`), preserving `>= 10` floating rings per `ZONE_RINGS` span.

### 1.3 `src/scenarios/solar-loom/analysis.ts`
```ts
export type GalaxyMorphology = 0 | 1 | 2; // 0 = grand-design, 1 = barred, 2 = flocculent

export const GALAXY_TILT_MIN_DEG = 25;
export const GALAXY_TILT_MAX_DEG = 72;
export const GALAXY_APPROACH_MIN_S = 45;
export const GALAXY_APPROACH_MAX_S = 70;
export const GALAXY_SPAWN_Z_MIN = 14.0;
export const GALAXY_SPAWN_Z_MAX = 22.0;

/** Pure stateless highway-speed-modulated journey clock tau(t) = 0.72*t + 0.28*(distanceAt(t)/vCruise) for t >= 0, else t. */
export function galaxyJourneyClock(t: number, path?: TrackPath): number;

/** Stateless evaluator returning exact position, apparent radius & visibility at arbitrary t (visibility === 1.0 forever after fadeInS). */
export function resolveGalaxyState(
  spec: BackgroundGalaxySpec,
  t: number,
  path?: TrackPath,
): GalaxyVisualState;

/** Deterministic scheduler maintaining 3–4 forward-visible staggered galaxies with distant emergence and zero despawn. */
export function buildGalaxyScheduleForPath(
  analysis: SolarLoomAnalysis,
  path: TrackPath,
  worldSeed: Seed,
): readonly BackgroundGalaxySpec[];
```
- **Contract**:
  - `SolarLoomAnalysis` adds `readonly bassBeats: SolarLoomBeatGrid`.
  - `BackgroundGalaxySpec` adds `readonly morphology: GalaxyMorphology`, `readonly tauStart: number`, `readonly zSpeed: number`; `tiltRad ∈ [25°, 72°]`; `offScreenS = Infinity`, `endS = Infinity`, `fadeOutS = 0`.
  - `resolveGalaxyState(spec, t, path)` is `100%` stateless and accepts optional `path` (falling back to linear `t` when `path` is omitted).

### 1.4 `src/scenarios/solar-loom/logic.ts`
```ts
export const solarLoomLogic: ScenarioLogic<SolarLoomParams, SolarLoomSegment> = {
  id: 'solar-loom',
  version: 7, // bumped 6 -> 7 per Constitution § Scenario & Generation Versioning
  ...
};
```

---

## 2. GPU Shader & Scene Pool Contracts (`shaders.ts`, `scene.ts`)

### 2.1 Asteroid Shaders (`ASTEROID_VERT`, `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`)
- **`ASTEROID_VERT` outputs**: adds `varying mat3 vObjToWorldN;` (unit-scale-normalized object-to-world normal rotation+anisotropy matrix so crater gradients are `100%` invariant to `[1.8..32.0 m]` rock diameter).
- **`ASTEROID_FRAG` invariants**:
  - Evaluates `facetN` before any `discard` branch (zero non-uniform `discard` derivative corruption).
  - Computes analytical `C¹`-smooth spherical craters + gradient via `evalCratersAnalytical(objDir, seedOff, outGradObj)` — **zero `dFdx`/`dFdy` on height or noise**.
  - Projects micro-bump strictly tangent to `baseN`, attenuates `nFine` with distance and silhouettes (`silDamp`), uses continuous visible-hemisphere normal projection (`nv < 0.06`), and gates ice/rock specular & Fresnel by geometric `geoSunGate = smoothstep(-0.10, 0.22, dot(baseN, l))`.
  - Preserves existing dark matte charred fire rock + sparse `crackFreq * 2.15` incandescent lava veins and cool sunlit glacial ice palette.
- **`FAR_ASTEROID_FRAG` invariants**:
  - Evaluates `facetN` before `if (...) discard;` and applies geometric `geoSunGate` to ice specular/Fresnel.
- **`scene.ts` `noiseTex` contract**:
  - `noiseTex.generateMipmaps = true`, `noiseTex.minFilter = THREE.LinearMipmapLinearFilter`, `noiseTex.magFilter = THREE.LinearFilter`.

### 2.2 Tunnel Disc Shaders & Pools (`RING_FRAG`, `FAR_RING_FRAG`, `scene.ts`)
- **`RING_CAPACITY = 192`** (up from `96`), **`FAR_RING_CAPACITY = 320`** (up from `160`), single instanced draw call each.
- **`RING_FRAG` & `FAR_RING_FRAG`**: steady always-lit illumination with thermal palette tinting and calm distance attenuation — **zero beat strobing** (User Clarification Q4=A).

### 2.3 Galaxy Shader & Actual-View Pool (`GALAXY_FRAG`, `scene.ts`)
- **Blend mode**: `PREMULTIPLIED_PRESERVE_ALPHA` (`blendSrc: OneFactor`, `blendDst: OneMinusSrcAlphaFactor`, `blendSrcAlpha: ZeroFactor`, `blendDstAlpha: OneFactor` — preserves `dstAlpha = 0.0` for `SolarPost` god-rays).
- **Uniforms**: existing `tNoise`, `uGalDir`, `uGalRight`, `uGalUp`, `uGalRadiusRad`, `uTiltRad`, `uSpinAngle`, `uOrientation`, `uArmCount`, `uPaletteVariant`, `uSeedPhase`, `uVisibility`, `uBhAtten` + **NEW `uMorphology`** (`0.0 | 1.0 | 2.0`).
- **Pool capacity & selection (`scene.ts`)**:
  - `GALAXY_POOL_SIZE = 16` (up from `8`, `32` triangles total).
  - Pre-allocated scratch selection array (zero per-frame heap allocations).
  - Updated inside `render(renderer, camera)` using live `camera.getWorldDirection()` (with `path.poseAt` fallback in `update()`), keeping every visible galaxy with `dot(galDir, actualCamFwd) > -0.35`, ordered descending by `dot(galDir, actualCamFwd)` up to `16` quads — supporting `±65°` horizontal / `+55°/-30°` vertical free-look, `139°` FOV, and `21:9` / `32:9` ultrawide screens with zero mid-screen disappearance.
  - All `16` `ShaderMaterial` instances and `galaxyGeo` explicitly released in `SolarLoomScene.dispose()`.
