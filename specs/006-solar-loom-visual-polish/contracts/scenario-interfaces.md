# Phase 1 Interface & Shader Contracts: The Solar Loom v6

**Feature**: [spec.md](./spec.md) | **Data Model**: [data-model.md](./data-model.md) | **Date**: 2026-12-03

No shared application interfaces (`src/scenarios/types.ts`, `src/audio/*`, `src/world/*`, `src/experience/*`, `shared/contract.ts`, `server/*`) or sibling scenarios (`src/scenarios/voxel/*`, `src/scenarios/synthwave/*`) are modified. All contracts below are internal to `src/scenarios/solar-loom/`.

---

## 1. Module Contracts (Pure Worker- & Node-Safe Layer)

### 1.1 `src/scenarios/solar-loom/beats.ts` *(NEW — Strictly Isolated)*
- **Imports allowed:** ONLY `SILENCE_LEVEL`, `type Timeline` from `../../audio/intelligence/timeline.ts` and `smoothstep` from `../dynamics.ts`. **MUST NOT** import from `src/scenarios/voxel/*`, `src/scenarios/synthwave/*`, Three.js, or DOM.
- **Exports:**
  - `export const SOLAR_LOOM_BEATS` — immutable tuning constants (`minBpm: 60`, `maxBpm: 180`, `centreBpm: 120`, `octaveSigma: 1`, `bassWeight: 1.5`, `meanS: 0.4`, `tightness: 100`, `trim: 0.5`, `minConfidence: 0.12`, `maxGapS: 1.6`, `attackS: 0.018`).
  - `export interface SolarLoomBeatGrid` (see [data-model.md](./data-model.md#1-solarloombeatgrid--floatingringbeatstate-srcscenariossolar-loombeatsts--new)).
  - `export interface FloatingRingBeatState` (`{ readonly pulse: number; readonly ageS: number; readonly usingFallback: boolean }`).
  - `export function detectSolarLoomBeats(timeline: Timeline): SolarLoomBeatGrid` — WeakMap-memoized pure function of `timeline`.
  - `export function evaluateFloatingRingBeat(grid: SolarLoomBeatGrid, trackTime: number, fallbackDrive: number, isSilent: boolean): FloatingRingBeatState` — `O(log B)` stateless closed-form evaluator returning identical results regardless of query order.

### 1.2 `src/scenarios/solar-loom/analysis.ts` *(MODIFIED)*
- **New / Updated Exports:**
  - `SolarLoomAnalysis` adds `readonly beats: SolarLoomBeatGrid`.
  - `BackgroundGalaxySpec` adds `readonly offScreenS: number`.
  - `export const GALAXY_EXIT_REF_ASPECT = 1.90` — wide exit reference aspect ratio ensuring galaxies exit completely beyond both `16:10` (`1.58`) and `16:9` (`1.78`) frames before fading out.
  - `export const GALAXY_SEPARATION_FACTOR = 1.4` and `export const GALAXY_SEPARATION_MARGIN_DEG = 6.0` — constants backing `theta >= 1.4 * (rA + rB) + 6°`.
  - `export function angularSeparationRad(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number` — exact clamped `acos(dot(a, b))`.
  - `export function isGalaxyInsideScreen(dirX: number, dirY: number, dirZ: number, apparentRadiusRad: number, pose: Pick<PathPose, 'fx' | 'fy' | 'fz' | 'ux' | 'uy' | 'uz'>, fovDeg: number, aspect: number, radiusMarginScale?: number): boolean` — exact rolled-frame projection test used both by `buildGalaxyScheduleForPath()` and automated tests.
  - `export function buildGalaxyScheduleForPath(analysis, path, worldSeed): readonly BackgroundGalaxySpec[]` — chronological staggered scheduler guaranteeing `3–4` visible on-screen galaxies, `>= 1.4*(rA+rB)+6°` pairwise separation across all temporal overlaps, star (`>= 24°`) & BH (`>= 28°`) clearance, and off-screen-only fade-out (`endS >= offScreenS + fadeOutS`).
  - `export function resolveGalaxyState(spec: BackgroundGalaxySpec, trackTime: number): ResolvedGalaxyState` — evaluates `fadeOut` strictly in `[offScreenS, endS]` so `visibility === 1.0` across `100%` of on-screen frames after fade-in.

### 1.3 `src/scenarios/solar-loom/path.ts` *(MODIFIED)*
- **Updated Constants & Guarantees:**
  - `export const MAX_YAW_RAD = 80 * DEG`
  - `export const MAX_PITCH_RAD = 72 * DEG`
  - `export const MAX_TURN_RATE_DEG_S = 20` (internal clamp `19.0°/s`)
  - `export const MAX_TURN_ACCEL_DEG_S2 = 35` (internal clamp `32.5°/s²`)
  - `export function createSolarLoomPath(timeline: Timeline, worldSeed: Seed): TrackPath` — preserves exact `TrackPath` return contract (`distanceAt`, `timeAt`, `heightAt`, `slopeAt`, `fovAt`, `poseAt`) while delivering free star-relative FOV-envelope orbital exploration across intense and calm non-silent passages alike, localized comfort limiting, and `100%` `>= 50%` living-star framing (`projectStarToReferenceNdc`).

### 1.4 `src/scenarios/solar-loom/geometry.ts` *(MODIFIED)*
- **New / Updated Exports:**
  - `export const MIN_FLOATING_TORI_PER_RING_SPAN = 10`
  - `export const FLOATING_TORUS_PEAK_EXPANSION = 1.18` (upper bound on radial scale + rim vibration displacement used for clearance verification)
  - `export function computeFloatingToriPlacements(analysis: SolarLoomAnalysis, path: TrackPath, worldSeed: Seed, portalIntervals: readonly PortalInterval[]): readonly FloatingTorusPlacement[]` — deterministic span-owned generator placing `12–16` (`>= 10` guaranteed on every `rings` span) non-overlapping off-track floating rings, `0` in `asteroids` or `silent`, strictly clear of portals and track (`>= 12.0 m` nominal / `>= 10.0 m` peak expansion).
  - `buildSolarLoomSegment()` populates `obsidianTori` by slicing `computeFloatingToriPlacements(...)` on `[startDistance, endDistance)` (origin-point ownership).
  - `computePortalIntervals()`, `emitMegaRingsForRange()`, `emitAsteroidsForRange()`, and `buildSolarLoomFarSegment()` preserve exact existing portal count (`3–5` per portal), asteroid geometry/sizes, and near/far parity.

### 1.5 `src/scenarios/solar-loom/logic.ts` *(MODIFIED)*
- `solarLoomLogic.version`: **`5 → 6`**.
- `solarLoomLogic.interpret(features, seed)`: **UNCHANGED** — preserves strict single-band G1..G8 isolation (`tests/solar-loom.test.ts` isolation contract).

---

## 2. GLSL ES 3.00 Shader & Three.js Pool Contracts (`shaders.ts`, `scene.ts`)

### 2.1 Floating Off-Track Rings (`TORUS_VERT`, `TORUS_FRAG`, `SolarLoomScene`)
- **Pool Capacity:** `TORUS_CAPACITY`: `64 → 128` (`THREE.InstancedMesh` using existing `THREE.TorusGeometry(1.0, 0.28, 12, 28)` — 1 draw call).
- **Updated Uniforms on `this.torusMat`:**
  | Uniform | GLSL Type | Source in `SolarLoomScene.update()` |
  | --- | --- | --- |
  | `uTime` | `float` | Shared `this.uTime` (`trackTime`) |
  | `uCamPos` | `vec3` | Shared `this.uCamPos` |
  | `uStarDir` | `vec3` | Shared `this.uStarDirWorld` |
  | `uStarColor` | `vec3` | Shared `this.uStarColor` |
  | `uAccentColor` | `vec3` | **ADDED**: Shared `this.uAccentColor` (cyan → gold → scarlet thermal coherence) |
  | `uNearOnlyFade` | `vec2` | Shared `this.uNearOnlyFade` (`580..760 m` IGN dissolve) |
  | `uRingBeatPulse` | `float` | **ADDED**: `evaluateFloatingRingBeat(a.beats, trackTime, fallbackDrive, a.isSilent).pulse` (`0..1`) |
  | `uRingBeatAge` | `float` | **ADDED**: `evaluateFloatingRingBeat(...).ageS` (seconds since beat) |
- **Vertex Deformation (`TORUS_VERT`):**
  - Unison outward radial scale `1.0 + 0.12 * uRingBeatPulse` + standing-wave resonant rim vibration (`0.038 * uRingBeatPulse` base × `1.55` max harmonic sum `<= 0.059 * uRingBeatPulse` radial, `<= 0.035 * uRingBeatPulse` axial; combined peak radial scale `<= 1.1789 < FLOATING_TORUS_PEAK_EXPANSION = 1.18`) evaluated purely from `uRingBeatPulse`, `uRingBeatAge`, local ring azimuth `atan(position.y, position.x)`, and `aTorusMeta.y` phase.
- **Fragment Radiance (`TORUS_FRAG`):**
  - Dark polished obsidian body + beat-synchronized luminous glow (`mix(uAccentColor, starWhite, 0.35) * uRingBeatPulse * (0.65 + 1.55 * fresnel + 0.45 * specBroad)`) peaking cleanly above Stage 4 Bloom `1.05` on beat hits and dropping below threshold between beats; writes `alpha = 1.0`.

### 2.2 Background Galaxies (`GALAXY_FRAG`, `SolarLoomScene`)
- **Pool Capacity:** `GALAXY_POOL_SIZE`: `6 → 8` (`celestialScene`, 2 triangles per plane = 16 triangles total, all 8 materials explicitly disposed in `dispose()`).
- **Uniforms:** Unchanged (`uGalRadiusRad` already passed every frame!).
- **Size-Scaled Luminance (`GALAXY_FRAG`):**
  - `sizeFactor = smoothstep(0.065, 0.215, uGalRadiusRad)` attenuates core luminance (`0.46..0.96`), disk gain (`0.62..1.04`), bulge tightness (`exp(-bulgeR² * mix(22.0, 14.0, sizeFactor))`), and alpha cap (`0.76..0.92`) so small/distant galaxies stay crisp and below Bloom `1.05` while large galaxies shine brightly.

### 2.3 Ice & Fire Asteroids (`ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`)
- **Uniforms & Attributes:** Unchanged (`uCamPos`, `uStarDir`, `uStarColor`, `uStarHeat`, `uRimBoost`, `aAstMeta`, `tNoise`).
- **Ice (`isIce`, all 3 tiers: `< 380 m`, `>= 380 m` LOD, `FAR_ASTEROID_FRAG`):**
  - Geometric facet normal via `normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)))` blended with `baseN` and restrained micro-bump; low dark shadow ambient (`~0.02–0.05`); sunlight-multiplied diffuse (`ndotl * starTint`); sunlight-gated Fresnel rim (`smoothstep(-0.08, 0.35, dot(nIce, l)) * 0.26`) and specular (`smoothstep(0.0, 0.16, ndotl)`). Zero self-glow halo.
- **Fire (`isLava`, all 3 tiers: `< 380 m`, `>= 380 m` LOD, `FAR_ASTEROID_FRAG`):**
  - Dark charred matte volcanic crust (`albedo ~0.004`, diffuse sun reflection `0.035`, spec `0.03`, `rimFire` cut by `~75%`); half-density fracture frequency (`crackFreq * 2.15`) gated by low-frequency cluster mask (`veinCluster`); narrow ultra-intense incandescent HDR veins (`2.2..6.2` RGB core radiance).
- **`post.ts` Contract:** Completely unchanged (`0` edits).
