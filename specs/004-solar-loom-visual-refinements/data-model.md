# Data Model: The Solar Loom v4 Refinements

**Feature**: `004-solar-loom-visual-refinements`  
**Date**: 2026-12-02  
**Scope**: Pure deterministic data structures (`analysis.ts`, `geometry.ts`) and stateless main-thread rendering descriptors (`scene.ts`, `post.ts`). Zero shared `TimelineData` or backend schema modifications.

---

## 1. Whole-Track Analysis Extensions (`src/scenarios/solar-loom/analysis.ts`)

### 1.1 `ClimaxFocusKind` & Climax Focus Curve

```ts
export const CLIMAX_FOCUS = {
  none: 0,
  portalsSingularity: 1,
  asteroidBelt: 2,
  canyonSpires: 3,
} as const;

export type ClimaxFocusCode = (typeof CLIMAX_FOCUS)[keyof typeof CLIMAX_FOCUS];
```

- **Field on `SolarLoomAnalysis`**: `readonly climaxFocus: Uint8Array` (length `n`, sampled at `rate = 100 Hz`).
- **Validation & Determination Rules**:
  - For silent tracks or non-intense frames (`starHeat[i] <= 0.58 && climaxWeight[i] <= 0.30`): `CLIMAX_FOCUS.none` (`0`) — guarantees calm and moderate passages remain completely untouched (`FR-012`).
  - For intense frames (`starHeat[i] > 0.58 || climaxWeight[i] > 0.30`):
    1. If inside active `kerr-black-hole` fly-by window `[bh.startS, bh.endS]`: `CLIMAX_FOCUS.portalsSingularity` (`1`).
    2. Else if inside core `70%` of an active `asteroid-belt` window (`[ast.startS + 0.15 * len, ast.endS - 0.15 * len]`): `CLIMAX_FOCUS.asteroidBelt` (`2`).
    3. Else: deterministically assigned per continuous intense span (`deriveSeed(worldSeed, 'climax-focus')`) alternating between `CLIMAX_FOCUS.portalsSingularity` (`1`) and `CLIMAX_FOCUS.canyonSpires` (`3`) so no intense stretch stacks more than two complementary hero groups.
- **Helper**: `sampleClimaxFocus(analysis: SolarLoomAnalysis, timeS: number): ClimaxFocusCode` (nearest clamped frame lookup, 100% pure & stateless).

### 1.2 `BackgroundGalaxySpec` & `galaxySpinPhase`

```ts
export interface BackgroundGalaxySpec {
  readonly id: number;
  readonly startS: number;
  readonly endS: number;
  readonly fadeInS: number;
  readonly fadeOutS: number;
  /** Initial unit direction on the celestial sphere. */
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
  /** Tangent drift vector (radians across full active window, ~6–10 deg). */
  readonly driftX: number;
  readonly driftY: number;
  readonly driftZ: number;
  readonly angularRadiusRad: number; // 5.5°..9.5°
  readonly tiltAspect: number;       // 1.25..2.15 (ellipse flattening)
  readonly orientationRad: number;   // 0..2π position angle
  readonly armCount: 2 | 3;
  readonly spinDirection: -1 | 1;
  readonly paletteVariant: number;   // 0..1 (cool blue-cyan / violet / warm amber arms)
  readonly seedPhase: number;        // 0..1 deterministic spiral/knot offset
}
```

- **Fields on `SolarLoomAnalysis`**:
  - `readonly galaxies: readonly BackgroundGalaxySpec[]`
  - `readonly galaxySpinPhase: Float32Array` (length `n`, `rate = 100 Hz`, units: radians)
- **Validation Rules (`FR-010`, `SC-005`)**:
  - Count: `4–7` galaxies for full-length tracks (`musicEndS >= 45 s`), scaling proportionally (`2–3`) for very short tracks (`< 30 s`), and `2` serene slow-drifting galaxies for silent tracks.
  - Concurrency: staggered intervals ensure at most `2` (hard cap `<= 3` during fade overlap) galaxies have `visibility > 0.005` at any timestamp `t`.
  - Angular Clearance: every galaxy's `(dirX, dirY, dirZ)` satisfies `acos(dot(dir, starDir)) >= 28°` (computed against `starDirectionAt(worldSeed)`) and `>= 32°` from the primary black-hole climax approach bearing when `kerr-black-hole` is selected.
  - Monotonicity & Statelessness: `galaxySpinPhase[0] === 0`, and for all `i > 0`, `galaxySpinPhase[i] >= galaxySpinPhase[i - 1] + 0.08 / rate` (strictly forward, never decreasing or jumping backward; `sampleCurve(analysis.galaxySpinPhase, analysis.rate, t)` reconstructs exact angle at any arbitrary `t`).

### 1.3 Concise `kerr-black-hole` Macro-Event Window

- **Existing type**: `MacroEventPlacement` (`kind: 'kerr-black-hole'`).
- **Updated Window Invariants (`FR-005`, `SC-003`)**:
  - Anchored to the primary (longest/strongest) `climaxSpans` interval, or `0.66 * musicEndS` if no climax span exists.
  - Total window `endS - startS`:
    - Standard tracks (`musicEndS >= 85 s`): clamped strictly to `[14, 26]` seconds AND `<= Math.max(14, 0.18 * musicEndS)`.
    - Short tracks (`musicEndS < 85 s`): `Math.min(Math.max(10, 0.24 * musicEndS), 20)` seconds.
  - Asymmetric framing split: `startS = Math.max(0, anchorTimeS - 0.62 * totalSpan)`, `endS = Math.min(musicEndS + 3, anchorTimeS + 0.38 * totalSpan)` so approach occupies the buildup and exit happens naturally shortly after the climax peak.

---

## 2. Deterministic 3D Landmark Placement Entities (Pure Worker/Node-Safe)

### 2.1 `BlackHoleFlybySpec` (`src/scenarios/solar-loom/analysis.ts` or pure helper in `path.ts`)

```ts
export interface BlackHoleFlybySpec {
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  /** Physical event-horizon shadow radius in world meters (~32 m). */
  readonly shadowRadiusM: number;
  /** Outer accretion disk extent in world meters (3.75 * shadowRadiusM ≈ 120 m). */
  readonly outerDiskRadiusM: number;
  /** Lateral flank sign relative to anchor horizontal right (+1 or -1, opposite star). */
  readonly flankSide: -1 | 1;
  /** Minimum verified 3D clearance from track centerline across [startS - 2, endS + 2]. */
  readonly minTrackClearanceM: number;
  /** Approach bearing unit vector from anchorPose - 8 s toward (wx, wy, wz) for galaxy exclusion. */
  readonly approachDirX: number;
  readonly approachDirY: number;
  readonly approachDirZ: number;
}
```

- **Pure Factory**: `computeBlackHoleFlyby(path: TrackPath, bhEvent: MacroEventPlacement, starDir: readonly [number, number, number], worldSeed: Seed): BlackHoleFlybySpec`
- **Validation Rules (`FR-005`, `FR-006`, `SC-003`)**:
  - `minTrackClearanceM >= 360` m (outer disk clears track by `>= 240 m` and spires `60–160 m` by `>= 80 m`).
  - `flankSide` is strictly opposite the horizontal projection of `starDir` at `bhEvent.anchorTimeS`.
  - Distance from `path.poseAt(bhEvent.startS)` to `(wx, wy, wz)` is strictly `<= 1,850 m` (well inside `camera.far = 2400 m`, zero far-plane clipping).
  - Distance from `path.poseAt(bhEvent.anchorTimeS)` to `(wx, wy, wz)` is in `[580, 920]` m, producing restrained monumental apparent shadow radius `~2.1°–3.2°`.
  - At `bhEvent.endS`, the vector from `path.poseAt(bhEvent.endS)` to `(wx, wy, wz)` has crossed behind or past the lateral periphery (`dot(toBh, fwd) <= 0.25`), confirming physical pass-by exit.

### 2.2 `CometFlybyState` (Pure Stateless Evaluator)

```ts
export interface CometFlybyState {
  readonly visible: boolean;
  readonly visibility: number;   // 0..1 smooth entry/exit envelope
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  /** Unit vector along straight plasma ion tail (strictly -starDir). */
  readonly ionDirX: number;
  readonly ionDirY: number;
  readonly ionDirZ: number;
  /** Unit vector orthogonal to ionDir indicating gentle dust tail inertial curve direction. */
  readonly dustCurveX: number;
  readonly dustCurveY: number;
  readonly dustCurveZ: number;
  readonly camDistanceM: number; // strictly >= 580 m, target 600..950 m
}
```

- **Pure Evaluator**: `evaluateCometFlyby(path: TrackPath, cometEvent: MacroEventPlacement, starDir: readonly [number, number, number], trackTime: number, cameraPos: readonly [number, number, number]): CometFlybyState`
- **Validation Rules (`FR-003`, `FR-004`, `SC-002`)**:
  - Pure stateless function of `trackTime` (zero frame-history accumulation).
  - `camDistanceM >= 580` m across 100% of `[cometEvent.startS, cometEvent.endS]`; nominal distance stays within `600–950 m` via ~55% co-moving anchor offset + lateral `>= 480 m` + vertical `220–300 m`.
  - `ionDir` is strictly normalized `-starDir`; `dustCurve` is strictly orthogonal to `ionDir` (`|dot(ionDir, dustCurve)| < 1e-5`) and points away from the track corridor so the curved dust veil opens diagonally across deep space rather than cutting across foreground spires.

---

## 3. Segment Generation & Climax Coordination Entities (`src/scenarios/solar-loom/geometry.ts`)

### 3.1 `PortalInterval` (Internal Deterministic Helper)

```ts
interface PortalInterval {
  readonly portalIndex: number;
  readonly startD: number;
  readonly endD: number;
  readonly inClimax: boolean;
  readonly ringCount: number;    // 3..5 moderate; 3..4 climax
  readonly ringSpacingM: number; // 32 m moderate; 31 m climax (up from 24 m)
}
```

- **Portal Breathing Zone Constant**: `PORTAL_EXCLUSION_MARGIN = 45.0` m (`FR-011`).
- **Deterministic Seam Invariant**: Computed from global `pIdx` over `[startDistance - PORTAL_PERIOD - PORTAL_EXCLUSION_MARGIN, endDistance + PORTAL_EXCLUSION_MARGIN]` purely via `(pIdx, portalSeed, path, analysis)` — guaranteed identical across adjacent segment boundaries (`0` seams or missing exclusions at segment edges).
- **Exclusion Rules inside `[startD - 45, endD + 45]`**:
  - `G2b` over-track collars: `0` emitted.
  - `G3b` obsidian tori: `0` emitted.
  - `G3c` vertical spires: suppressed whenever `latDist < 105 m`.
  - `G4a` rocky asteroids: suppressed whenever `rCenter < 42 m` or `diameter > 18 m`.

### 3.2 Cool-Exclusive `G4b` Ice Crystal Thermal Rules

- **Constants**:
  - `CRYSTAL_SLOT_SPACING = 13.0` m
  - `CRYSTAL_HEAT_CUTOFF = 0.42` (hard zero at or above `0.42`)
  - `CRYSTAL_CLIMAX_CUTOFF = 0.42`
  - `CRYSTAL_SILENT_COLD_WEIGHT = 0.65` (`Q3 = Option B`)
- **Formula**:
  - Silent track: `coldWeight = CRYSTAL_SILENT_COLD_WEIGHT`.
  - Non-silent track: if `heat >= CRYSTAL_HEAT_CUTOFF || climaxW >= CRYSTAL_CLIMAX_CUTOFF`, `coldWeight = 0`; else `coldWeight = (1 - smoothstep(0.26, 0.42, heat)) * (1 - smoothstep(0.15, 0.42, climaxW)) * (0.85 + 0.30 * valley)`.
- **Validation Rules (`FR-007`, `FR-008`, `SC-004`)**:
  - Every emitted crystal maintains `surfaceClearance >= ASTEROID_MIN_SURFACE_CLEARANCE (10.0 m)` (`>= 8.0 m` from camera eye, zero encroachment on `6.0 m` safety cylinder).
  - Hot segments (`starHeat >= 0.42` everywhere along segment) emit strictly `0` crystals.
  - Silent and calm/cool tracks emit `crystals.count > 0` across segments even when `asteroid-belt` is absent.

### 3.3 `SolarLoomSegment` Transfer Contract

- **Unchanged shape!** Existing typed-array pools (`ribbon`, `hardware`, `megaRings`, `obsidianTori`, `spires`, `canyonPillars`, `asteroids`, `crystals`) require **zero breaking schema changes** for `world.worker.ts` transferables.

---

## 4. GPU Render & Shader Data Contracts (`src/scenarios/solar-loom/shaders.ts`, `scene.ts`, `post.ts`)

### 4.1 Baked Physical-Channel Nebula Cubemap (`RGBA8`, `512×512×6`)

| Channel | Physical Meaning | Runtime Range | Dynamic Usage in `SKY_DOME_FRAG` |
| :--- | :--- | :--- | :--- |
| `R` | Diffuse outer emission veil density | `[0, 1]` | Tinted by `nebA` (primary regime hue), attenuated by `1 - 0.85 * A` |
| `G` | Thin star-lit ionization rim intensity | `[0, 1]` | Tinted by `mix(nebB, starCorePalette(uStarHeat), 0.40)`, crisp edge highlight |
| `B` | Secondary inner gas / core glow | `[0, 1]` | Tinted by `nebB` (complementary regime hue), softly modulated by `uDomeLift` |
| `A` | Dark molecular dust optical depth | `[0, 1]` | Blocks procedural stars & rear nebula (`dustOcclude = 1.0 - 0.88 * neb.a`) |

- **Sky Coverage Constraint (`FR-009`, `SC-005`)**: Over `65%–80%` of unit sphere directions, `max(R, G, B, A) < 0.03`, preserving deep velvet-black space.

### 4.2 `SolarPostFrame` Extension (`src/scenarios/solar-loom/post.ts`)

```ts
export interface SolarPostFrame {
  celestialScene: THREE.Scene;
  celestialCamera: THREE.PerspectiveCamera;
  /** Stage 2 1/2-res volumetric scene (contains G8b close nebula AND/OR G6 volumetric comet). */
  nebulaScene: THREE.Scene | null;
  /** Materials in nebulaScene that require per-frame depth & camera uniform synchronization. */
  volumetricMaterials: readonly THREE.ShaderMaterial[];
  starDir: THREE.Vector3;
  starColor: THREE.Color;
  starHeat: number;
  coronaPulse: number;
  buildup: number;
  flareStrength: number;
  /** Dynamic multiplier in [0.65, 1.0] gently dimming shafts/corona during closest BH approach. */
  solarDimming: number;
  bhScreen: THREE.Vector4; // (uv.x, uv.y, apparentRadiusUv, strength)
  time: number;
}
```

- **State Transitions (Per-Frame Stateless)**:
  - `nebulaScene` is active whenever `pillarMesh.visible || cometVolMesh.visible`.
  - `volumetricMaterials` updates shared `tDepth`, `uInvRes`, `uSceneTexel`, `uCamNear`, `uCamFar`, `uCamFwd` on both `pillarMat` (if visible) and `cometVolMat` (if visible) inside `SolarPost.render()`.
  - `solarDimming = 1.0 - 0.30 * bhFrontPresence` (`1.0` when BH absent or behind viewer; `0.70` at closest forward climax framing).
