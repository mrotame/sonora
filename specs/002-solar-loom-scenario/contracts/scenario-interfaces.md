# Phase 1 Interface Contracts: The Solar Loom (`solar-loom` v1)

**Feature**: `002-solar-loom-scenario` | **Date**: 2026-11-30 | **Plan**: [plan.md](plan.md)

---

## 1. Backward-Compatible Shared Engine Contracts

### 1.1 `src/scenarios/types.ts`
* **New exports**:
  * `PathPose`: `{ x, y, z, fx, fy, fz, ux, uy, uz, roll }` (all `readonly number`, unit-length `(fx,fy,fz)` and `(ux,uy,uz)`, orthogonal `dot(F, U) ≈ 0`).
  * `ScenarioSceneContext`: `{ readonly timeline: Timeline; readonly worldSeed: Seed; readonly path?: TrackPath }`.
* **Optional extensions**:
  * `TrackPath.poseAt?(t: number): PathPose;`
  * `ScenarioScene.attach?(ctx: ScenarioSceneContext): void;`
* **Compatibility invariant**: Scenarios omitting `poseAt` and `attach` (`synthwave`, `voxel-dreamscape`) MUST compile and run identically without any code edits.

### 1.2 `src/audio/intelligence/timeline.ts` & `src/audio/analysis/analyze.ts` & `src/world/generation/world.worker.ts`
* `TimelineData` gains optional scalar `readonly peakEnergyRms?: number;` (unnormalized 98th-percentile RMS energy `ref` already computed before per-track normalization; `0` on silent tracks; omitted safely in legacy synthetic tests).
* `TRACK_NAMES` remains `['energy', 'bass', 'mid', 'high', 'flux'] as const` (zero changes to `Features`, `Timeline.evaluate()`, or normalized track values).
* `analyzeTrack()` records `peakEnergyRms` directly from the `energy` track's `ref` percentile (zero extra FFT work, zero extra array allocations).
* `world.worker.ts` copies `peakEnergyRms: data.peakEnergyRms` onto `copy` alongside `tracks` (no extra transferable buffer required).

### 1.3 `src/experience/controller/experience.ts`
* Constructor calls `this.sceneImpl.attach?.({ timeline: opts.timeline, worldSeed, path: this.path })` once after creating `this.path`.
* `updateCamera(distance, t)`:
  * **Branch A (`this.path?.poseAt` defined)**:
    1. `const pose = this.path.poseAt(t);`
    2. Compute orthogonal right axis `R = F × U` (normalized), orthonormal basis matrix `[R, U, -F]`, and `baseQuat` from basis (using pre-allocated scratch `Vector3`/`Matrix4`/`Quaternion`).
    3. Set `camera.position` to `(pose.x + pose.ux * eyeHeight, pose.y + pose.uy * eyeHeight, pose.z + pose.uz * eyeHeight)`.
    4. Compute `localLookQuat` from `Euler(this.look.pitch, -this.look.yaw, 0, 'YXZ')`.
    5. Set `camera.quaternion.copy(baseQuat).multiply(localLookQuat)`.
  * **Branch B (`poseAt` absent)**: Exact existing straight-path code (`camera.position.set(0, eyeHeight + rise, -distance)`, `camera.rotation.set(look.pitch + tilt, -look.yaw, 0)`).
  * `fovAt?(t)` applies identically to both branches.

---

## 2. Segment Boundary, Fixed Star Bearing & Origin-Point Ownership Contract

* **Fixed Star Bearing (`starDirectionAt`)**: `src/scenarios/solar-loom/path.ts` exports `starDirectionAt(worldSeed)` (returning a constant unit vector `(sx, sy, sz)` within `[8°, 14°]` off `-Z` derived from `deriveSeed(worldSeed, 'star-orbit')`; never moves or chases the camera). Path generation guarantees `acos(dot(forward(t), starDir)) <= 42°` for `>= 70%` of the track duration by gently attenuating opposite-side curve amplitude if needed.
* **Segment domain**: Segment `index` owns arc-length interval `[startDistance, startDistance + length)` where `startDistance = index * 120` and `length = 120`.
* **Continuous ribbon (`G2`)**: Extruded along `s ∈ [startDistance, startDistance + length]` with `N_SAMPLES = 48` longitudinal steps (`2.5 m` spacing) along the spline deck (`pose.pos`, `1.8 m` directly beneath the camera eye). The last ring of vertices at `s = startDistance + length` of segment `i` evaluates the exact same `poseAt(timeAt(s))` as the first ring of vertices at `s = startDistance` of segment `i + 1`, guaranteeing zero positional or normal seams (`maxDelta < 1e-5 m`).
* **Discrete rings (`G3`)**: Placed at deterministic arc distances `d_k = k * RING_SPACING` (`RING_SPACING = 24 m`, i.e., `5` slots per `120 m` segment), **centered on the camera eye trajectory (`pose.pos + eyeHeight * pose.up`)** so the `7.0 m` inner clear radius yields uniform `7.0 m >= 6.0 m` clearance around the camera while `G2` ribbon corners (max radius `sqrt(4.0² + 1.8²) = 4.39 m < 7.0 m`) pass cleanly inside during crossfades. Segment `i` emits ring `k` **if and only if** `d_k >= startDistance && d_k < startDistance + length` AND `ringMode(timeAt(d_k)) > 0.02`. Guarantees zero duplicates and zero gaps across seams.
* **Discrete asteroids (`G4`)**: When `asteroid-belt` is in `analysis.macroEvents`, segment `i` generates shards only for arc distances `d ∈ [startDistance, startDistance + length)` overlapping the event window `[startS, endS]`, with shard center radial offset `r_center >= 10.0 + shardRadius` from the spline centerline so every shard's nearest surface stays strictly outside `10.0 m` from the spline (`>= 8.2 m` from camera eye > `6.0 m` safety cylinder).

---

## 3. Shader Attribute & Uniform Contracts (GLSL ES 3.00)

* **`G2` Quantum Ribbon Vertex Buffer**:
  * Interleaved `vertices` (`Float32Array`, stride 8 floats): `position` (offset 0, 3f), `normal` (offset 3, 3f), `uv` (offset 6, 2f where `u ∈ [-1, 1]` across width, `v = arcDistance / 8.0` continuous across segments).
  * Separate `aModeAlpha` (`Float32Array`, 1f per vertex): Ribbon opacity in `[0, 1]` (`1 - ringMode`) — zero discrete bit-packing needed.
  * Shared uniforms: `uTime`, `uCamPos`, `uStarDir`, `uStarColor`, `uAccentColor`, `uFilamentWave`, `uFluxGlow`, `uFadeRange (560.0, 820.0)`.
* **`G3` Induction Rings `InstancedMesh`**:
  * Per-vertex `aChannelMask` (`0.0` on outer titanium shell & radial fins, `1.0` on recessed inner emissive groove — separate non-shared triangles so interpolation stays exact `0.0` or `1.0`).
  * Per-instance `InstancedBufferAttribute` `aRingMeta` (`vec2`: `x = modeAlpha [0..1]`, `y = seedPhase [0..1]`).
  * Shared uniforms: `uTime`, `uCamPos`, `uStarDir`, `uStarColor`, `uAccentColor`, `uFluxGlow`, `uFadeRange (560.0, 820.0)`.
* **`G4` Crystalline Asteroids `InstancedMesh`**:
  * Per-instance `InstancedBufferAttribute` `aSpin` (`vec4`: `xyz = unit spin axis`, `w = angular speed rad/s`) applied purely in vertex shader as Rodrigues rotation by `aSpin.w * uTime` (100% stateless).
* **`SolarPost` Uniforms (Conditional Kerr Gravitational Lensing)**:
  * `uBHScreen` (`vec4`): `(uv.x, uv.y, apparentRadiusUv, strength)`.
  * When `kerr-black-hole` is inactive OR projected `clipPos.w <= 0` OR `abs(ndc.x) > 1.35 || abs(ndc.y) > 1.35`, CPU sets `strength = 0.0` and fragment shader skips deflection entirely.
  * When active, radial UV deflection is smoothly clamped (`maxOffset <= 0.045` UV) and multiplied by `smoothstep(2.5 * r, 1.05 * r, dist)` and screen-edge margin fade so zero edge tearing or center artifacts can occur.
