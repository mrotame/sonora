# Phase 1 Data Model: The Solar Loom v5

**Feature**: `005-solar-loom-visual-fixes`  
**Date**: 2026-12-02  
**Spec**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

All structures below live strictly inside `src/scenarios/solar-loom/` with zero shared-infrastructure schema mutations. Pure logic types (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) carry zero Three.js or DOM dependencies and transfer across the Worker boundary using depth `<= 1` zero-copy `ArrayBufferView` layouts.

---

## 1. Exclusive Corridor Zone Model (`analysis.ts`)

### `CorridorZoneCode` & `CORRIDOR_ZONE`
```ts
export const CORRIDOR_ZONE = {
  open: 0,
  rings: 1,
  asteroids: 2,
} as const;

export type CorridorZoneCode = (typeof CORRIDOR_ZONE)[keyof typeof CORRIDOR_ZONE];
```

### `CorridorZoneSpan`
Represents one contiguous thematic act along track time (ordered, non-overlapping, separated by `open` breathing buffers):

| Field | Type | Constraints / Semantics |
| --- | --- | --- |
| `kind` | `'rings' \| 'asteroids'` | Exclusive thematic identity of the act. |
| `t0` | `number` | Start track time (s); `>= 0`. |
| `t1` | `number` | End track time (s); `> t0`, `<= musicEndS`. Target duration `10–15 s` on full tracks (`6–10 s` scaled on `< 30 s` tracks). |
| `bufferBeforeS` | `number` | Clean `ZONE_OPEN` margin preceding `t0` (`3.5–5.0 s` nominal, `>= 2.5 s` on short tracks). |
| `bufferAfterS` | `number` | Clean `ZONE_OPEN` margin following `t1` (`3.5–5.0 s` nominal, `>= 2.5 s` on short tracks). |
| `thermalRegime` | `'cool' \| 'warm' \| 'hot'` | Mean local `starHeat` classification across `[t0, t1]` (guides cool glacial-ice vs hot lava-veined asteroid alternation). |

### Validation & State Transitions
- `corridorZone: Uint8Array` (100 Hz, length `n`) matches `corridorZoneSpans` identically at every sample frame.
- **Silent tracks (`isSilent === true`)**: `corridorZone` is filled with `CORRIDOR_ZONE.open` (`0`), `corridorZoneSpans = []`.
- **Mutual exclusion invariant**: No frame inside `[span.t0, span.t1]` of kind `'rings'` may lie within `bufferBeforeS` / `bufferAfterS` of any `'asteroids'` span, and vice versa.
- **Meteor open-sky invariant**: If `ionic-comet` is in `macroEvents`, its peak framing interval `[cometPeakStartS, cometPeakEndS]` is forced to `CORRIDOR_ZONE.open` (`0`), splitting or trimming any colliding `'rings'` span so `0` mega-ring portals overlap peak meteor visibility.

---

## 2. Sweeping Orbital Route & Star Framing Envelope (`path.ts`)

### Updated Constants
| Symbol | v4 Value | v5 Value | Purpose |
| --- | --- | --- | --- |
| `SOLAR_LOOM_FOV` | `{ min: 62, neutral: 70, max: 118 }` | `{ min: 62, neutral: 70, max: 139 }` | Asymptotic vertical FOV ceiling; calibrated real climax peak `~134°–136°`. |
| `SOLAR_LOOM_STAR_REF_ASPECT` | *(absent)* | `1.58` | Balanced `16:10` / `3:2` deterministic reference aspect ratio for `>= 50%` star visibility. |
| `SOLAR_LOOM_STAR_NDC_LIMIT` | *(absent)* | `0.96` | Strict NDC half-extent bound guaranteeing `>= 50%` of the solar disk remains visible. |
| `MAX_YAW_RAD` | `28°` | `58°` | Sweeping sustained horizontal exploration limit. |
| `MAX_PITCH_RAD` | `24°` | `36°` | Sweeping sustained vertical exploration limit. |

### `StarReferenceProjection` (Pure Exported Diagnostic/Invariant Type)
```ts
export interface StarReferenceProjection {
  readonly dotForward: number;
  readonly ndcX: number;
  readonly ndcY: number;
  readonly halfVisible: boolean; // dotForward > 0 && |ndcX| <= 1.0 && |ndcY| <= 1.0
}
```

### Invariants
- Vestibular comfort strictly unchanged: `ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`, Bishop up continuity `minUpDot > 0.98`.
- Star framing: `projectStarToReferenceNdc(poseAt(t), fovAt(t), starDir, SOLAR_LOOM_STAR_REF_ASPECT)` satisfies `dotForward > 0`, `|ndcX| <= 0.98`, `|ndcY| <= 0.98` for `100%` of `t ∈ [0, durationS + 5]`.
- Star direction `starDirectionAt(worldSeed)` remains strictly stationary in deep space (never modified per frame).

---

## 3. Continuous Multi-Galaxy Sky Roster (`analysis.ts`)

### `GalaxySizeTier`
```ts
export type GalaxySizeTier = 'small' | 'small-plus' | 'medium' | 'large';
```
Cruising apparent angular radius baselines (new minimum = prior average `7.5°`):
- `'small'` (`1.00×–1.08×`): `7.5°–8.1°`
- `'small-plus'` (`1.07×–1.16×`): `8.0°–8.7°`
- `'medium'` (`+30%`, `1.30×–1.36×`): `9.75°–10.2°`
- `'large'` (`+60%`, `1.60×–1.66×`): `12.0°–12.45°`

### `BackgroundGalaxySpec` (v5 Extension)
| Field | Type | Semantics |
| --- | --- | --- |
| `id` | `number` | Unique deterministic galaxy identifier across all lanes/cycles. |
| `lane` | `0 \| 1 \| 2 \| 3` | Concurrent lane index (`0=small`, `1=small-plus`, `2=medium`, `3=large`). |
| `cycle` | `number` | Generation cycle ordinal within the lane. |
| `quadrant` | `0 \| 1 \| 2 \| 3` | Deterministically permuted sky quadrant (`UL`, `UR`, `ML`, `MR`) per cycle. |
| `tier` | `GalaxySizeTier` | Guaranteed scale tier for this instance. |
| `startS`, `endS` | `number` | Lifecycle window (`cycle 0` permits `startS <= 0` so `3–4` galaxies are already mid-flight at `t = 0`). |
| `fadeInS`, `fadeOutS` | `number` | Smooth distant emergence (`~3.0 s`) and outer-edge exit fade (`~3.5 s`). |
| `anchorFwdX/Y/Z` | `number` | Fixed deep-space unit forward axis for this cycle (stationary on starfield). |
| `anchorRightX/Y/Z` | `number` | Fixed celestial right axis orthogonal to `anchorFwd`. |
| `anchorUpX/Y/Z` | `number` | Fixed celestial up axis orthogonal to `anchorFwd` & `anchorRight`. |
| `vx`, `vy` | `number` | Lateral & vertical cruise coordinates in virtual 3D space (defines quadrant & clearance). |
| `zFar`, `zExit` | `number` | Virtual approach depth start (`~4.0`) and screen-edge exit depth (`~0.36`). |
| `virtualRadius` | `number` | Virtual 3D radius calibrated so cruising perspective angle matches `cruiseRadiusRad`. |
| `cruiseRadiusRad` | `number` | Cruising apparent angular radius (`>= 7.5°`; medium `>= 9.75°`; large `>= 12.0°`). |
| `tiltRad` | `number` | Oblique 3D disk inclination in radians strictly clamped to **`[18°, 45°]`**. |
| `orientationRad` | `number` | Free sky-plane roll orientation in `[0, 2π)`. |
| `armCount` | `2 \| 3` | Spiral arm count. |
| `spinDirection` | `-1 \| 1` | Forward/retrograde spin sign driven by monotonic `galaxySpinPhase`. |
| `paletteVariant`, `seedPhase` | `number` | Deterministic spiral color blend and phase seed in `[0, 1)`. |

### `ResolvedGalaxyState` (Pure Stateless Evaluation at Arbitrary `trackTime`)
```ts
export interface ResolvedGalaxyState {
  readonly spec: BackgroundGalaxySpec;
  readonly visible: boolean;
  readonly visibility: number;        // [0..1] smooth fadeIn * fadeOut
  readonly progress: number;          // [0..1] along lifecycle
  readonly dirX: number;              // unit celestial direction
  readonly dirY: number;
  readonly dirZ: number;
  readonly apparentRadiusRad: number; // atan(virtualRadius / dist3D), capped <= 28°
}
```

### Invariants
- At every timestamp `t ∈ [0, durationS]`: `3 <= visibleCount <= 6` (4 nominal active lanes, up to 2 smooth entry/exit overlaps; never `< 3`).
- At every timestamp `t ∈ [0, durationS]`: at least `1` active galaxy has `tier === 'medium'` (`cruiseRadiusRad >= 9.75°`) and at least `1` has `tier === 'large'` (`cruiseRadiusRad >= 12.0°`).
- Every galaxy obeys `18° <= tiltRad <= 45°` (`0` edge-on paper silhouettes).
- All 7 trajectory samples `prog ∈ [0, 1]` maintain angular clearance from `starDir` (`>= 24°`) and active `bhFlyby.approachDir` (`>= 28°`).

---

## 4. Dual-Mode Celestial Meteor State (`analysis.ts`)

### `CometFlybyState` (v5 Update)
| Field | Type | Semantics |
| --- | --- | --- |
| `visible` | `boolean` | `visibility > 0.01`. |
| `visibility` | `number` | Smooth entry/exit envelope `[0..1]`. |
| `wx`, `wy`, `wz` | `number` | World-space sculpted head center along oblique upper-lateral cross-sky arc. |
| `tailDirX`, `tailDirY`, `tailDirZ` | `number` | Unit trailing tail axis aligned with reverse flight velocity (+ subtle anti-solar curve), maintaining `45°–85°` oblique viewing angle relative to `camToMeteor`! *(Replaces head-on `ionDir = -starDir`.)* |
| `curveDirX`, `curveDirY`, `curveDirZ` | `number` | Unit orthogonal gentle tail-curve vector (`dot(tailDir, curveDir) === 0`). |
| `camDistanceM` | `number` | Distance from camera (`360–580 m` nominal; strict track clearance `>= 240 m`). |
| `obliqueSin` | `number` | `length(cross(normalize(camToMeteor), tailDir))` — verified `>= 0.70` (`>= 45°` oblique profile!) during peak visibility. |

*(Thermal mode `fireMix = smoothstep(0.36, 0.64, uStarHeat)` evaluates continuously in the meteor shaders from the track's deterministic `starHeat(trackTime)`: `0` = white/electric-blue Ice Meteor, `1` = incandescent white-orange-crimson Blazing Fireball.)*

---

## 5. Near & Far Segment Descriptors (`geometry.ts`)

### `SolarLoomSegment` (Near Layer — `segmentLength: 120 m`, `segmentsAhead: 8`, `segmentsBehind: 2`)
Preserves all existing top-level fields (`ribbon`, `hardware`, `megaRings`, `obsidianTori`, `spires`, `canyonPillars`, `asteroids`, `crystals`) with **one additive typed array** on `asteroids`:

| Sub-object | Field | Layout / Stride | Notes |
| --- | --- | --- | --- |
| `asteroids` | `matrices` | `Float32Array` (stride 16) | Exact same `1.8..32.0 m` diameter power-law & asymmetric `sx/sy/sz` proportions as v4; density `~3×` higher (`ASTEROID_SLOT_SPACING = 6.0 m`) inside `ZONE_ASTEROIDS`. |
| `asteroids` | `spin` | `Float32Array` (stride 4) | `[axisX, axisY, axisZ, spinSpeedRadS]`. |
| `asteroids` | **`meta`** *(NEW)* | `Float32Array` (stride 4) | `[seedOff, variantRoll, mineralTint, crackFreq]` — zero-copy transferable (depth 1 inside `asteroids`), driving mineral / molten lava / glacial ice procedural 3D shading! |

### `SolarLoomFarSegment` (New Far-Field Layer — `segmentLength: 360 m`, `segmentsAhead: 7`, `segmentsBehind: 1`)
Strictly depth `<= 1` plain object of TypedArrays so `world.worker.ts`'s `transferablesOf()` automatically transfers every buffer zero-copy!

```ts
export interface SolarLoomFarSegment {
  readonly index: number;
  readonly startDistance: number;
  readonly length: number;

  /** Low-poly 7-vertex cross-section x 18 axial samples (~20x fewer tris/m than near ribbon). */
  readonly ribbon: {
    readonly vertices: Float32Array; // Stride 8: [px, py, pz, nx, ny, nz, u, v]
    readonly spineFactor: Float32Array;
    readonly indices: Uint16Array;
  };

  /** Bit-exact positions matching near megaRings inside [startDistance, startDistance + length). */
  readonly megaRings: {
    readonly matrices: Float32Array;
    readonly meta: Float32Array; // Stride 2: [climaxPlasmaIntensity, seedPhase]
    readonly count: number;
  };

  /** Bit-exact positions matching near spires inside [startDistance, startDistance + length). */
  readonly spires: {
    readonly matrices: Float32Array;
    readonly meta: Float32Array; // Stride 2: [style, seedPhase]
    readonly count: number;
  };

  /** Bit-exact positions matching near asteroids with diameter >= 7.5 m (omits sub-pixel debris). */
  readonly asteroids: {
    readonly matrices: Float32Array;
    readonly spin: Float32Array; // Stride 4
    readonly meta: Float32Array; // Stride 4: [seedOff, variantRoll, mineralTint, crackFreq]
    readonly count: number;
  };
}
```

### Near ↔ Far Parity Invariant
For any `farIndex` covering `[farStart, farStart + 360)` and the three overlapping near segments `nearIndex ∈ {3*farIndex, 3*farIndex + 1, 3*farIndex + 2}`:
- The multiset of `megaRings.matrices` in `far` equals the exact union of `megaRings.matrices` across the 3 `near` segments (`< 1e-6` delta).
- The multiset of `spires.matrices` in `far` equals the exact union of `spires.matrices` across the 3 `near` segments (`< 1e-6` delta).
- Every `far.asteroids` matrix matches its corresponding `near.asteroids` entry (`diameter >= 7.5 m`) bit-for-bit (`< 1e-6` delta).
- Adjacent `far` ribbons satisfy seam continuity `< 1e-5 m` across all 7 profile vertices.
