# Internal Module Contracts: Scenario Musical Dynamics

**Branch**: `001-enhance-scenario-dynamics` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

This feature introduces no external HTTP endpoints, backend changes, or user-facing UI controls. All interfaces are internal TypeScript module contracts between the pure shared dynamics utility, the two scenarios' Worker-safe logic modules, and their main-thread Three.js renderers.

---

## 1. Shared Pure Dynamics Contract (`src/scenarios/dynamics.ts`)

Must remain 100% pure, deterministic, DOM-free, and Three.js-free (safe for Web Worker and Node `node --test` execution). Must never import from any scenario folder.

```ts
export interface TimeSpan {
  readonly t0: number;
  readonly t1: number;
}

export interface NormalizationOptions {
  readonly lowQ?: number;
  readonly highQ?: number;
  readonly minSpread?: number;
}

export interface ClimaxOptions {
  /** Target top fraction of active frames, e.g. 0.18 (Synthwave) or 0.20 (Voxel Nether). */
  readonly share: number;
  readonly minSpanS: number;
  readonly minGapS: number;
  readonly startFrame?: number;
  readonly endFrame?: number;
}

export interface ArcSignals {
  readonly valley: Float32Array;
  readonly buildup: Float32Array;
}

/**
 * Mean-centered piecewise normalization into [0, 1] over active (non-silent) frames.
 * Values below the active mean map to [0, 0.5); values above map to [0.5, 1].
 * Returns a flat 0.5 curve if active frames < 2 or spread < minSpread.
 */
export function meanCenteredNormalize(
  curve: Float64Array,
  energy: ArrayLike<number>,
  silenceLevel: number,
  options?: NormalizationOptions,
): { normalized: Float64Array; activeSpread: number; isSilent: boolean };

/**
 * Smooth C-infinity S-curve slope saturation using tanh.
 * Symmetric when maxClimb === -maxDescent; C1-continuous at 0 when asymmetric.
 */
export function sigmoidSlope(raw: number, maxDescent: number, maxClimb: number): number;

/**
 * Endpoint-normalized logistic S-curve mapping [0, 1] -> [0, 1] with f(0)=0, f(0.5)=0.5, f(1)=1.
 */
export function sigmoidResponse(x: number, steepness?: number): number;

/**
 * Iterative bounded contrast boost: repeatedly invokes `computeSlope(gainMultiplier)`
 * until robust slope contrast (p95 - p05) >= minContrast or maxIterations is reached.
 * Returns immediately with gain = 1 when `isSilent` is true.
 */
export function boostSlopeContrast(options: {
  isSilent: boolean;
  minContrast: number;
  stepFactor?: number;
  maxBoost?: number;
  maxIterations?: number;
  computeSlope: (gainMultiplier: number) => Float64Array;
}): Float64Array;

/**
 * Deterministically selects contiguous time spans covering the top `share` most intense
 * frames within [startFrame, endFrame]. Returns [] for silent or flat curves.
 */
export function selectClimaxSpans(
  intensity: Float64Array,
  energy: ArrayLike<number>,
  silenceLevel: number,
  rate: number,
  options: ClimaxOptions,
): TimeSpan[];

/**
 * Computes deterministic, zero-lag musical valley and pre-climax buildup curves in [0, 1].
 * Both arrays are identically 0 on silent tracks.
 */
export function valleyAndBuildupCurves(
  detail: Float64Array,
  energy: ArrayLike<number>,
  silenceLevel: number,
  rate: number,
): ArcSignals;
```

---

## 2. Unchanged Core Infrastructure Contracts

The following existing contracts MUST NOT change:
- `src/scenarios/types.ts`: `ScenarioLogic`, `ScenarioScene`, `TrackPath` (`fovAt?(t: number): number` already exists).
- `src/experience/controller/experience.ts`: `Experience` render loop, camera forward straight-line travel, pointer-lock/touch look limits (`±65°` yaw, `+55°/-30°` pitch, slow recentering), epilogue fade, and HUD speed graph.
- `src/world/generation/protocol.ts` and `src/world/generation/world.worker.ts`: Existing typed messages and `transferablesOf()` automatically handle the new `Float32Array` fields on segment descriptors.

---

## 3. Synthwave Dimension Contract (`src/scenarios/synthwave/`)

### `path.ts`
- `createTrackPath(timeline: Timeline): TrackPath` — Implements `distanceAt`, `timeAt`, `heightAt`, `slopeAt`, and **newly implements `fovAt(t)`** (`60°..86°`, neutral `70°` on flat/calm ending/epilogue).
- `synthwaveClimaxSpans(timeline: Timeline): readonly TimeSpan[]` — Pure, memoized per `Timeline`.
- `synthwaveArcSignals(timeline: Timeline): ArcSignals` — Pure, memoized per `Timeline`.

### `logic.ts`
- `synthwaveLogic.version`: `18` (incremented from `17`).
- `SynthwaveSegment` adds `roadSlope: Float32Array`, `valley: Float32Array`, `buildup: Float32Array`, `archways: Float32Array` (stride-3 `[d, roadY, intensity]`, populated only on near segments).
- `interpret(features, seed)` applies `sigmoidResponse` to reactive bands while preserving `SynthwaveParams` field names and purity.

### `scene.ts`
- `SynthwaveScene` adds:
  - Shared uniforms `uSlopeTemp` (`-1..+1`), `uValley` (`0..1`), `uBuildup` (`0..1`) updated statelessly from the loaded near segment at `distance = -cameraPosition.z`.
  - One scene-level `THREE.InstancedMesh` (capacity 128) for climax archways, synchronized on `addSegment` / `removeSegment` and disposed in `dispose()`.

---

## 4. Voxel Dreamscape Contract (`src/scenarios/voxel/`)

### `path.ts` & `schedule.ts`
- `intensityCurves(timeline)` uses `meanCenteredNormalize` for `detail`, `section`, and `mood`.
- `buildPace` uses asymmetric `sigmoidSlope` + `boostSlopeContrast` per Nether visit.
- `netherClimaxSpans(timeline: Timeline): readonly TimeSpan[]` — Pure, memoized per `Timeline`, selecting top 20% intensity spans inside each Nether visit.
- `voxelArcSignals(timeline: Timeline): ArcSignals` — Pure, memoized per `Timeline`, blending musical valley/buildup with pre-transition anticipation ramps before caves and Nether portals.

### `nether.ts`
- `buildNetherVolume(..., archwayAt?: (bd: number) => boolean)` — Places nether-brick climax archways with keystone glowstone on rows where `archwayAt(bd)` is true and `Math.abs(p.bd - bd) > 4` for every portal row `p.bd`.

### `logic.ts`
- `voxelLogic.version`: `36` (incremented from `35`).
- `VoxelSegment` adds `netherSlope: Float32Array | null`, `valley: Float32Array`, `buildup: Float32Array`.
- `interpret(features, seed)` and `cavePulse.ts` apply `sigmoidResponse` for S-curved lighting contrast.

### `scene.ts`
- `VoxelScene` updates:
  - Nether haze (`uHorizon`, `uZenith`) and ambient (`uAmbUp`, `uAmbDown`) smoothly from `netherSlope` sampled at `distance = -cameraPosition.z` when `this.inNether` is true.
  - Cube uniforms `uValley` (`0..1`) and `uBuildup` (`0..1`) and portal energy boost (`uBuildup`) sampled statelessly from the loaded segment at `distance = -cameraPosition.z`.
