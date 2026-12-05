# Phase 1 Interface Contracts: The Solar Loom v8 Cosmic Fixes

**Feature**: `008-solar-loom-cosmic-fixes` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

This document defines the exact module-level TypeScript interfaces and shader uniform contracts updated or added for feature `008-solar-loom-cosmic-fixes`.

---

## 1. Shared World Identity Contract (`src/world/identity/seed.ts`)

```ts
export interface WorldIdentity {
  /** SHA-256 hex of the delivered file bytes (ADR 0009). */
  audioIdentity: string;
  scenarioId: string;
  scenarioVersion: number;
}

export interface ScenarioSeedOptions {
  /** When true, freezes a song's full seed across future scenarioVersion increments. */
  readonly stableSongSeed?: boolean;
  /** Optional generation version override for default versioned seeds. */
  readonly generationVersion?: number;
}

/** Preserved unchanged: world_seed = HASH(audio_identity + scenario_id + scenario_version + generation_version). */
export function createWorldSeed(id: WorldIdentity, generationVersion?: number): Seed;

/** New: version-independent deterministic seed anchored strictly to delivered audio bytes and scenario id. */
export function createSongSignatureSeed(audioIdentity: string, scenarioId: string): Seed;

/** New: resolves the scenario's active deterministic seed honoring opt-in `stableSongSeed`. */
export function createScenarioSeed(id: WorldIdentity, opts?: ScenarioSeedOptions): Seed;
```

**Backward-Compatibility Guarantees**:
- `createWorldSeed` output is 100% unchanged for all inputs.
- Calling `createScenarioSeed(id)` with `opts` omitted or `stableSongSeed: false` returns the exact same `Seed` as `createWorldSeed(id)`.
- Calling `createScenarioSeed(id, { stableSongSeed: true })` returns the exact same `Seed` across any `scenarioVersion` (`8`, `9`, `10`, ...) and any `generationVersion`.

---

## 2. Scenario Logic Contract (`src/scenarios/types.ts` & `src/scenarios/solar-loom/logic.ts`)

```ts
export interface ScenarioLogic<Params, Segment> {
  id: string;
  version: number;
  /**
   * Opt-in: derive the scenario seed via `createSongSignatureSeed(audioIdentity, scenarioId)` so a song's
   * complete deterministic signature stays frozen across future visual-polish version bumps.
   * Default: false (preserves versioned `createWorldSeed`).
   */
  readonly stableSongSeed?: boolean;
  config: ScenarioConfig;
  createPath?(timeline: Timeline, worldSeed?: Seed): TrackPath;
  interpret(features: Features, seed: Seed): Params;
  generateSegment(input: SegmentInput): Segment;
  farField?: {
    config: FarFieldConfig;
    generateSegment(input: SegmentInput): unknown;
  };
}
```

- `solarLoomLogic.version === 8`
- `solarLoomLogic.stableSongSeed === true`
- `voxelLogic.stableSongSeed === undefined` (untouched)
- `synthwaveLogic.stableSongSeed === undefined` (untouched)
- `src/App.tsx` resolves `worldSeed` via `createScenarioSeed({ audioIdentity: audio.identity, scenarioId: definition.logic.id, scenarioVersion: definition.logic.version }, { stableSongSeed: definition.logic.stableSongSeed })`.
- `WorkerRequest`, `WorldWorker`, `world.worker.ts`, `ExperienceOptions`, `ScenarioSceneContext`, and `SegmentInput` require **zero breaking signature changes**.

---

## 3. Solar Loom Analysis Contract (`src/scenarios/solar-loom/analysis.ts`)

```ts
export interface AnalyzeSolarLoomOptions {
  /**
   * When true (local development mode), every non-silent song includes BOTH a Relativistic Black Hole
   * and a Dual-Mode Meteor/Comet (cleanly separated beyond the calm opening).
   * When false (production default & Node tests unless explicitly enabled), every non-silent song
   * includes strictly ONE exclusive landmark (Black Hole XOR Meteor/Comet).
   */
  readonly devBothLandmarks?: boolean;
}

export function analyzeSolarLoom(
  timeline: Timeline,
  worldSeed: Seed,
  options?: AnalyzeSolarLoomOptions,
): SolarLoomAnalysis;

export function buildGalaxyScheduleForPath(
  path: TrackPath,
  analysis: SolarLoomAnalysis,
  worldSeed: Seed,
): readonly BackgroundGalaxySpec[];

export function resolveGalaxyState(
  galaxy: BackgroundGalaxySpec,
  trackTimeS: number,
  path: TrackPath,
): ResolvedGalaxyState;

/** Pure stateless calm-opening corridor reveal factor in [0, 1] (`0` for `t <= introClearS`, `1` for `t >= introClearS + 2.5`). */
export function introRevealAt(trackTimeS: number, introClearS: number): number;
```

**Exported Constants for Pure Invariant Verification (`tests/solar-loom.test.ts`)**:
- `INTRO_VISIBLE_QUIET_S = 20.0` (visually clear forward opening duration for normal tracks `>= 50 s`)
- `INTRO_REVEAL_FADE_S = 2.5` (gentle distant horizon fade-in duration after `introClearS`)
- `GALAXY_MIN_TRACK_CLEARANCE_M = 2600` (minimum 3D clearance from any curve of the highway)
- `GALAXY_LATERAL_MIN_M = 3200`, `GALAXY_LATERAL_MAX_M = 6200`
- `GALAXY_PEAK_RADIUS_MIN_DEG = 5.5`, `GALAXY_PEAK_RADIUS_MAX_DEG = 9.2`
- `GALAXY_SPIN_OMEGA_MIN = 0.008`, `GALAXY_SPIN_OMEGA_MAX = 0.022` (rad/s)

---

## 4. Volumetric 3D Galaxy Shader Uniform Contract (`shaders.ts` & `scene.ts`)

`GALAXY_FRAG` consumes fixed 3D world-space orientation vectors and camera-relative galaxy coordinates (replacing camera-facing `uGalRight`/`uGalUp`/`uTiltRad`/`uOrientation`):

| Uniform | Type | Semantics |
|---------|------|-----------|
| `tNoise` | `sampler3D` | Shared `64³` tileable procedural noise volume. |
| `uDiskU` | `vec3` | Fixed 3D world-space unit tangent axis U of galaxy disk plane. |
| `uDiskV` | `vec3` | Fixed 3D world-space unit tangent axis V of galaxy disk plane (`uDiskN × uDiskU`). |
| `uDiskN` | `vec3` | Fixed 3D world-space unit normal of galaxy disk plane. |
| `uGalCamRel` | `vec3` | Camera position relative to fixed `P_gal` in physical-radius units: `(cameraPos - P_gal) / physicalRadiusM`. |
| `uGalRadiusRad` | `float` | Instantaneous perspective angular radius `atan(physicalRadiusM / distM)` for LOD detail fade. |
| `uSpinAngle` | `float` | Slow precomputed galactic spin phase (`spinPhase * spinDirection * spinScale`). |
| `uArmCount` | `float` | `2.0`, `3.0`, or `4.0`. |
| `uPaletteVariant` | `float` | Continuous palette variant `[0..1]`. |
| `uSeedPhase` | `float` | Deterministic seed phase `[0..1]`. |
| `uVisibility` | `float` | Smooth distant emergence opacity `[0..1]` (`1.0` throughout full approach & passage). |
| `uBhAtten` | `float` | Black Hole backdrop attenuation (`0.65..1.0`). |
| `uMorphology` | `float` | `0.0` (grand-design), `1.0` (barred), `2.0` (flocculent). |

Output contract: `gl_FragColor = vec4(col * alpha, 0.0)` with `ADDITIVE_PRESERVE_ALPHA` so foreground geometry naturally occludes galaxies and destination alpha stays `0.0` for crepuscular god-rays and Black Hole gravitational lensing.

---

## 5. Calm-Opening Corridor Uniform Contract (`shaders.ts` & `scene.ts`)

A single shared uniform object `this.uIntroReveal = { value: 0.0 }` updated once per frame via `introRevealAt(trackTime, analysis.introClearS)` is bound to all corridor materials (`ringMat`, `torusMat`, `spireMat`, `pillarMat`, `astMat`, `farRingMat`, `farSpireMat`, `farAstMat`):
- When `uIntroReveal <= 0.001`: immediate `discard;` before lighting work (0% GPU shading cost during the calm first `20.0 s`!).
- When `0.001 < uIntroReveal < 0.999`: IGN dither dissolve (`if (ign(gl_FragCoord.xy) > uIntroReveal) discard;`) smoothly materializing the distant first stretch (`~450–900 m` ahead) over `[20.0, 22.5 s]`.
- When `uIntroReveal >= 0.999`: full visibility with zero overhead.
