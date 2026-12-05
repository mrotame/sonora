// Scenario logic contract (TECHNICAL_ARCHITECTURE 9). This file and every
// `logic.ts` are pure and DOM-free: they run inside the Worker and in Node tests.
import type { Features, Timeline } from '../audio/intelligence/timeline.ts';
import type { Seed } from '../world/identity/seed.ts';
import type * as THREE from 'three';

/** Full 3D orthonormal orbital pose at arbitrary track time t (optional TrackPath extension). */
export interface PathPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Unit forward tangent along the 3D orbital spline. */
  readonly fx: number;
  readonly fy: number;
  readonly fz: number;
  /** Unit parallel-transport up vector (including axial roll), orthogonal to F. */
  readonly ux: number;
  readonly uy: number;
  readonly uz: number;
  /** Cumulative axial roll angle in radians. */
  readonly roll: number;
}

/** Read-only whole-track context delivered once before prepare() to scenes implementing attach(). */
export interface ScenarioSceneContext {
  readonly timeline: Timeline;
  readonly worldSeed: Seed;
  readonly path?: TrackPath;
}

/** Main-thread, Three.js side of a scenario: owns its meshes, materials and disposal. */
export interface ScenarioScene {
  readonly scene: THREE.Scene;
  /** Clear color matching the scenario's horizon. */
  readonly background: THREE.Color;
  /** Optional: receives whole-track read-only context once before prepare(). */
  attach?(ctx: ScenarioSceneContext): void;
  /** Optional: resolves once the scene's assets (textures) are loaded; awaited before the first frame. */
  ready?(): Promise<void>;
  addSegment(index: number, descriptor: unknown, startDistance: number): void;
  removeSegment(index: number): void;
  /** Far-field layer (only for scenarios whose logic defines `farField`): coarse segments that extend the view distance. */
  addFarSegment?(index: number, descriptor: unknown, startDistance: number): void;
  removeFarSegment?(index: number): void;
  /** `trackTime` (s) is the playback clock, for time-addressable shader animation that is not driven by features. */
  update(params: unknown, cameraPosition: THREE.Vector3, trackTime: number): void;
  /**
   * Optional: draws the frame itself (e.g. through its own post-processing) to the renderer's current target, the
   * canvas. Absent = the controller calls `renderer.render(scene, camera)`.
   */
  render?(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void;
  dispose(): void;
}

export interface ScenarioDefinition {
  logic: ScenarioLogic<unknown, unknown>;
  /** Shown in the scenario selector. */
  label: string;
  createScene(): ScenarioScene;
}

export interface ScenarioConfig {
  /** Fixed spatial length L of a segment, in world units (8.1). */
  segmentLength: number;
  /** Constant camera forward speed v: distance(t) = v * t (11). */
  speed: number;
  /** Streaming window, in segments. Starting values, to be calibrated by profiling. */
  segmentsAhead: number;
  segmentsBehind: number;
  eyeHeight: number;
  /** Camera far plane in world units (default 1500). Must cover the scenario's farthest visible content. */
  viewDistance?: number;
  /**
   * Share of the path's slope angle the camera pitch follows (only with a path; default 0.8). 0 keeps the view level
   * while the camera rides the road up and down.
   */
  pathTilt?: number;
  /** Show the speed/height graph HUD when the scenario has a path (default true). */
  speedGraph?: boolean;
}

/** Streaming window of the optional far-field layer, in far segments of its own length. */
export interface FarFieldConfig {
  segmentLength: number;
  segmentsAhead: number;
  segmentsBehind: number;
}

/**
 * Optional, scenario-owned camera path along the travel axis. A pure, time-addressable function of the
 * timeline (no per-frame state). Scenarios that do not provide one keep the constant `distance = speed * t`
 * and a flat road. The scenario's `generateSegment` must use the same path as the camera.
 */
export interface TrackPath {
  /** Distance travelled at track time t (monotonic increasing). */
  distanceAt(t: number): number;
  /** Inverse of `distanceAt`: track time at which the camera reaches distance d. */
  timeAt(d: number): number;
  /** Height of the road (and of the whole world with it) above its base level at track time t. */
  heightAt(t: number): number;
  /** Road slope (rise over run along the travel axis) at track time t. */
  slopeAt(t: number): number;
  /** Optional vertical field of view (degrees) at track time t; absent = the controller's default (70). */
  fovAt?(t: number): number;
  /** Optional full 3D orbital pose at track time t; absent = straight-line travel along -Z with pitch tilt. */
  poseAt?(t: number): PathPose;
}

export interface SegmentInput {
  index: number;
  /** Distance along the travel axis where the segment starts (index * length). */
  startDistance: number;
  length: number;
  /** Seed of the whole world: use it for continuous world-space fields. */
  worldSeed: Seed;
  /** Sub-seed derived for ('segment', index): use it for discrete per-segment content. */
  seed: Seed;
  timeline: Timeline;
  speed: number;
  /** Present only for scenarios that define `createPath`. */
  path?: TrackPath;
}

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
  /**
   * Opt-in: music-driven camera speed and road elevation. Absent = constant speed on a flat road. A scenario whose road
   * follows its terrain (bridges) also receives the world seed; others ignore it.
   */
  createPath?(timeline: Timeline, worldSeed?: Seed): TrackPath;
  /** Pure mapping from timeline features at time t to visual parameters. */
  interpret(features: Features, seed: Seed): Params;
  /** Pure function of its input: the same input always yields the same segment. */
  generateSegment(input: SegmentInput): Segment;
  /**
   * Opt-in far-field layer (level of detail): coarse segments streamed in a second, longer window so the world
   * can be seen far beyond the detailed segments. Pure like `generateSegment`, sampling the same continuous fields.
   */
  farField?: {
    config: FarFieldConfig;
    generateSegment(input: SegmentInput): unknown;
  };
}
