# Data Model: Enhance Scenario Musical Dynamics

**Branch**: `001-enhance-scenario-dynamics` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

This document defines the pure deterministic data structures, segment descriptor extensions, and invariants introduced by the musical-dynamics enhancements. All structures are ephemeral in-memory / Worker-transferable data (Constitution Principle V) and strictly derived from the pre-analyzed `Timeline` and `worldSeed` (Principle III).

---

## 1. Shared Pure Dynamics Types (`src/scenarios/dynamics.ts`)

### `TimeSpan`
A deterministic contiguous time interval within a track or visit.

| Field | Type | Constraints / Semantics |
|---|---|---|
| `t0` | `number` | Start time in seconds (`>= 0`). |
| `t1` | `number` | End time in seconds (`> t0`). |

### `NormalizationOptions`
Configuration for `meanCenteredNormalize`.

| Field | Type | Default / Semantics |
|---|---|---|
| `lowQ` | `number` (optional) | Lower outlier-robust quantile (default `0.02`; e.g. `0.10` for section scale). |
| `highQ` | `number` (optional) | Upper outlier-robust quantile (default `0.98`). |
| `minSpread` | `number` (optional) | Minimum `hi - lo` spread below which the signal is treated as flat (default `1e-9`). |

### `ClimaxOptions`
Configuration for `selectClimaxSpans`.

| Field | Type | Semantics |
|---|---|---|
| `share` | `number` | Target top fraction of active frames (`0.18` for Synthwave; `0.20` for Voxel Nether visit). |
| `minSpanS` | `number` | Minimum duration (s) of a kept climax span (`1.5` Synthwave; `1.0` Voxel Nether). |
| `minGapS` | `number` | Gaps shorter than this (s) between adjacent spans are merged (`1.5` Synthwave; `1.0` Voxel Nether). |
| `startFrame` | `number` (optional) | Inclusive start frame index in the intensity curve (default `0`). |
| `endFrame` | `number` (optional) | Inclusive end frame index (default `musicEndFrame`, or visit end frame). |

### `ArcSignals`
Paired deterministic curves produced by `valleyAndBuildupCurves`.

| Field | Type | Constraints / Semantics |
|---|---|---|
| `valley` | `Float32Array` | Per-frame (`rate` Hz) valley intensity in `[0, 1]`. `0` in silence. |
| `buildup` | `Float32Array` | Per-frame (`rate` Hz) pre-climax buildup intensity in `[0, 1]`. `0` in silence. |

**Validation invariants**:
- `valley.length === buildup.length === intensity.length`.
- Every value lies in `[0, 1]` and is finite (`!Number.isNaN`).
- When `max(energy) <= SILENCE_LEVEL`, every element of both arrays is `0`.

---

## 2. Synthwave Dimension Extensions (`src/scenarios/synthwave/`)

### `SynthwavePath` (implements `TrackPath` in `src/scenarios/synthwave/path.ts`)
Extends the existing `TrackPath` implementation with:
- `fovAt(t: number): number` — Smooth vertical FOV in degrees (`[60, 86]`, neutral `70` on flat cruise, calm endings, and epilogue).
- Memoized helper `synthwaveClimaxSpans(timeline: Timeline): readonly TimeSpan[]` — Deterministic top 15%–20% intensity spans (empty on silent/flat tracks; excludes calm-ending window when `calmness > 0.5`).
- Memoized helper `synthwaveArcSignals(timeline: Timeline): ArcSignals` — Cached per `Timeline` via `WeakMap`.

### `SynthwaveSegment` (extended in `src/scenarios/synthwave/logic.ts`)
Existing fields (`cols`, `rows`, `halfWidth`, `rowStep`, `heights`, `startRatio`, `roadY`) are preserved. Near segments add:

| Field | Type | Transferable | Constraints / Semantics |
|---|---|---|---|
| `roadSlope` | `Float32Array` | Yes (auto) | Length `rows + 1`; `path.slopeAt(path.timeAt(d))` at each row (`0` if no path). Used for slope-responsive color temperature (`uSlopeTemp`). |
| `valley` | `Float32Array` | Yes (auto) | Length `rows + 1`; sampled valley signal `[0, 1]` at each row. |
| `buildup` | `Float32Array` | Yes (auto) | Length `rows + 1`; sampled buildup signal `[0, 1]` at each row. |
| `archways` | `Float32Array` | Yes (auto) | Packed stride-3 array `[d, roadY, intensity, ...]` for climax archways whose origin `d` lies in `[startDistance, startDistance + length)`. Empty (`length === 0`) on far segments, outside climax spans, or on silent/flat tracks. |

**Validation invariants**:
- Adjacent near segments `i` and `i + 1` share exact boundary values for `heights`, `roadY`, `roadSlope`, `valley`, and `buildup` (`segA[rows] === segB[0]`).
- Every archway in `archways` satisfies `startDistance <= d < startDistance + length` (origin-point ownership: zero duplicates or gaps across segments).
- `roadSlope` values strictly satisfy `|roadSlope[r]| <= PATH.maxSlope`.
- `synthwaveLogic.version` increments from `17` to `18`.

### `SynthwaveParams` (unchanged shape, S-curved values in `src/scenarios/synthwave/logic.ts`)
All reactive fields (`gridGlow`, `sunScale`, `sunGlow`, `flash`, `starBass`, `starMid`, `starHigh`, `mountainPulse`, `emberDensity`, `emberGlow`, `worldSalt`) keep their existing interface, with `interpret()` shaping input features via `sigmoidResponse`.

---

## 3. Voxel Dreamscape Extensions (`src/scenarios/voxel/`)

### `VoxelPath` & `Schedule` (`src/scenarios/voxel/path.ts`, `src/scenarios/voxel/schedule.ts`)
- `intensityCurves(timeline)` switches to `meanCenteredNormalize` for `detail`, `section` (over non-silent frames), and `mood`.
- `buildPace` maps Nether slopes through asymmetric `sigmoidSlope` (`maxDescent = -1.0`, `maxClimb = 0.28`) with bounded iterative minimum elevation contrast per visit (skipped for silent/flat visits).
- Memoized helper `netherClimaxSpans(timeline: Timeline): readonly TimeSpan[]` — Per-visit top 20% intensity spans inside each `Schedule.intervals[k]`.
- Memoized helper `voxelArcSignals(timeline: Timeline): ArcSignals` — Combines general musical valley/buildup curves with deterministic pre-transition anticipation ramps (`smoothstep(t0 - 4, t0, t)`) approaching each cave mouth and Nether entry portal.

### `VoxelSegment` (extended in `src/scenarios/voxel/logic.ts`)
Existing fields (`solid`, `water`, `cross`, `mood`, `hour`, `nether`, `rails`, `nether0`, `portals`, `cavePulse`) are preserved. Added fields:

| Field | Type | Transferable | Constraints / Semantics |
|---|---|---|---|
| `netherSlope` | `Float32Array \| null` | Yes (auto) | Length `length / 2 + 1` (`33` floats for 64 m segment), sampled every 2 m from `path.slopeAt(path.timeAt(d))`, or `null` when `nether === null`. Drives smooth Nether haze warmth. |
| `valley` | `Float32Array` | Yes (auto) | Length `length / 2 + 1` (`33` floats), sampled every 2 m in `[0, 1]`. Drives serene elevated Overworld floating cubes. |
| `buildup` | `Float32Array` | Yes (auto) | Length `length / 2 + 1` (`33` floats), sampled every 2 m in `[0, 1]`. Drives cube shimmer and portal anticipation glow. |

**Nether Climax Archways (`src/scenarios/voxel/nether.ts`)**:
- Baked directly into the Nether voxel `Volume` (`B.netherBricks` columns at `bx = ±3, y = dl..dl + 6`, corbels at `bx = ±2, y = dl + 5`, lintel at `bx = -3..3, y = dl + 6`, keystone `B.netherGlowstone` at `bx = 0, y = dl + 6`) on rows `bd` where `bd % 8 === 0`, `bd` falls inside a visit's climax span, and `Math.abs(p.bd - bd) > 4` for every portal row `p.bd`.
- **No extra segment fields or draw calls**: meshed and flood-lit as standard Nether volume blocks.

**Validation invariants**:
- Adjacent segments agree on boundary samples of `valley`, `buildup`, and `netherSlope`.
- No Nether archway block is placed at `bx = 0, y = dl + 1` (rail occupancy) or within `±4` rows of any portal (`placePortal` rows).
- Lowest archway overhead block over the track (`bx = -1..1`) is at `y = dl + 6`, guaranteeing `>= 2.6 m` vertical clearance above seated minecart eye height (`dl + 2.4`) even on 45° ramps.
- `voxelLogic.version` increments from `35` to `36`.

---

## 4. State Transitions & Arbitrary-Time Evaluation

No stateful per-frame simulation is added for any of the 11 enhancements:
- **Path tables** (`speed`, `slope`, `height`, `dist`, `fov`) are precomputed once per immutable `Timeline` in `createTrackPath` / `createVoxelPath` and queried statelessly by `t` or `d`.
- **Segment descriptors** (`roadSlope`, `netherSlope`, `valley`, `buildup`, `archways`, voxel archway blocks) are generated purely from `(worldSeed, index, timeline, path)` in the Worker.
- **Renderers** (`SynthwaveScene.update`, `VoxelScene.update`) sample the loaded segment descriptor at `distance = -cameraPosition.z` to set shader uniforms (`uSlopeTemp`, `uValley`, `uBuildup`, Nether haze `uHorizon`/`uAmbUp`/`uAmbDown`), guaranteeing identical output on arbitrary-time jumps and uninterrupted playback.
