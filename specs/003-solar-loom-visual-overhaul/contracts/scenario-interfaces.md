# Phase 1 Interface Contracts: The Solar Loom v2 Overhaul

**Feature**: `003-solar-loom-visual-overhaul` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

---

## 1. Backward-Compatible Shared Contracts

### 1.1 `src/scenarios/types.ts`

```ts
/** Full 3D orthonormal orbital pose at arbitrary track time t (optional extension). */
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

// Additions on existing interfaces (100% optional -> zero breaking change to Synthwave/Voxel):
// TrackPath:
//   poseAt?(t: number): PathPose;
// ScenarioScene:
//   attach?(ctx: ScenarioSceneContext): void;
```

### 1.2 `src/audio/intelligence/timeline.ts`, `src/audio/analysis/analyze.ts`, `src/world/generation/world.worker.ts`

```ts
export interface TimelineData {
  rate: number;
  durationS: number;
  tracks: Record<TrackName, Float32Array>;
  /** Unnormalized 98th-percentile RMS energy prior to per-track normalization (optional scalar). */
  peakEnergyRms?: number;
  /** Energy-weighted global spectral centroid in Hz computed inside the existing FFT pass (optional scalar). */
  spectralCentroidHz?: number;
}
```

* **`analyze.ts`**:
  * Captures `peakEnergyRms = ref` when normalizing `tracks.energy` (zero extra pass).
  * Inside the existing `for (let k = 0; k < WINDOW / 2; k++)` FFT magnitude loop, accumulates frame energy-weighted frequency sum `num += (k * binHz) * magSq`, `den += magSq` across active frames (`rms > 1e-4`), returning `spectralCentroidHz = den > 1e-9 ? num / den : 1600`.
* **`world.worker.ts`**:
  * Copies `peakEnergyRms: data.peakEnergyRms` and `spectralCentroidHz: data.spectralCentroidHz` onto the `copy: TimelineData` posted to the main thread.

### 1.3 `src/experience/controller/experience.ts`

* **Scene Attachment**: In `Experience` constructor, immediately after building `this.path`:
  ```ts
  this.sceneImpl.attach?.({ timeline: opts.timeline, worldSeed, path: this.path });
  ```
* **3D Orbital Pose + Local Free-Look** (pre-allocated scratch `Matrix4`, `Quaternion`, `Euler`, `Vector3` on class — zero per-frame allocations):
  ```ts
  if (this.path?.poseAt) {
    const pose = this.path.poseAt(t);
    this.camera.position.set(
      pose.x + pose.ux * eyeHeight,
      pose.y + pose.uy * eyeHeight,
      pose.z + pose.uz * eyeHeight,
    );
    // Right axis R = normalize(F x U), basis columns [R, U, -F] -> baseQuat
    // Local free-look quaternion (YXZ: pitch, -yaw, 0) composed on top:
    // this.camera.quaternion.copy(this.baseQuat).multiply(this.localLookQuat);
  } else {
    // Existing straight-line + pitch tilt path preserved verbatim for Synthwave & Voxel.
  }
  ```
* **Truthful Multi-Pass Telemetry**:
  * Set `this.renderer.info.autoReset = false;` in constructor.
  * Call `this.renderer.info.reset();` once at the start of `draw()`, so `#stats` displays true cumulative draw calls and triangles across multi-pass pipelines (`VoxelPost`, `SolarPost`) as well as single-pass scenes (`SynthwaveScene`).

---

## 2. Internal `src/scenarios/solar-loom/` Module Contracts

| Module | Purity Boundary | Public Contract |
| :--- | :--- | :--- |
| `noiseVolume.ts` | Pure / Worker & Node safe (0 Three.js/DOM) | `NOISE_VOLUME_SIZE = 64`, `buildCosmicNoiseVolume(size?): Uint8Array` |
| `analysis.ts` | Pure / Worker & Node safe | `analyzeSolarLoom(timeline, worldSeed): SolarLoomAnalysis`, `sampleCurve(curve, rate, t): number` |
| `path.ts` | Pure / Worker & Node safe | `createSolarLoomPath(timeline, worldSeed): TrackPath`, `starDirectionAt(worldSeed)`, `SOLAR_LOOM_SPEED`, `SOLAR_LOOM_FOV` |
| `geometry.ts` | Pure / Worker & Node safe | `buildSolarLoomSegment(input): SolarLoomSegment`, clearance & portal constants (`SOLAR_LOOM_EYE_HEIGHT`, `MEGA_RING_INNER_RADIUS`, `ASTEROID_MIN_SURFACE_CLEARANCE`, `PORTAL_PERIOD`) |
| `logic.ts` | Pure / Worker & Node safe | `solarLoomLogic: ScenarioLogic<SolarLoomParams, SolarLoomSegment>` (`id: 'solar-loom'`, **`version: 2`**) |
| `shaders.ts` | Main thread GLSL ES 3.00 | Shaders for `G8` sky dome, `G1` star core + prominence quad, `G2` reflective glass track + `G2b` hardware, `G3` heavy mega-rings + `G3b` obsidian tori + `G3c` vertical spires, `G8b` nebula canyon pillars, `G4a`/`G4b` backlit rocks + ice shards, `G5` analytical double-arch black hole, `G6` comet core/coma/tails, `G7`/`G7b` crystal dust + climax warp streaks |
| `post.ts` | Main thread Three.js `0.187.0` | `SolarPost` implementing `SolarPostAdapter`: adaptive MSAA HDR `sceneTarget` (`HalfFloatType` → `UnsignedByteType` fallback), `1/4`-res 24-step alpha-occluded crepuscular shafts, `4`-level dual-stage bloom, final composite (conditional Kerr lensing + occluded shafts + bloom + subtle anamorphic flare + ACES + vignette + IGN dither) |
| `scene.ts` | Main thread Three.js `0.187.0` | `SolarLoomScene implements ScenarioScene`: owns shared `Data3DTexture`, all `InstancedMesh` pools, `attach()`, `addSegment()`, `removeSegment()`, zero-allocation `update()`, `render()`, complete `dispose()` |

---

## 3. Home Screen & Documentation Contracts

* **`src/home/scenarioArt.tsx`**: Register `'solar-loom'` with minimalist SVG icon (solar disc + tilted orbital ring + sweeping curved ribbon) and real captured backdrop `src/home/img/solar-loom.webp`.
* **`docs/PRODUCT_SPEC.md`**: Update Section 3.2 & Section 9 promoting **The Solar Loom** (`version: 2`) as Sonora's shipped 3rd scenario (replacing provisional `Cybernetic Corridor`).
* **`docs/TECHNICAL_ARCHITECTURE.md`**: Document the 3 backward-compatible shared extensions (`TrackPath.poseAt?`, `ScenarioScene.attach?`, `TimelineData.peakEnergyRms`/`spectralCentroidHz`) and multi-pass `renderer.info` telemetry reset, preserving `DECIDED`/`PROPOSED`/`OPEN` status discipline.
