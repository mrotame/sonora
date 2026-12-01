# Phase 0 Research: The Solar Loom (`solar-loom` v1)

**Feature**: `002-solar-loom-scenario` | **Date**: 2026-11-30 | **Brief**: `docs/briefs/solar-loom.md`

---

## 1. Runtime & Dependency Verification

Verified directly against `package.json` and existing engine modules:
* **TypeScript**: `7.0.2` (`tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.server.json`)
* **Three.js**: `0.187.0` (`@types/three@^0.187.0`), WebGL 2 + GLSL ES 3.00 via `THREE.ShaderMaterial` (direct Three.js, zero React Three Fiber)
* **Build / Test**: Vite `8.3.8`, React `19.3.1` (home UI only), Node `>=24`, `node --test tests/*.test.ts`
* **Verified Three.js 0.187.0 patterns already in production (`src/scenarios/voxel/post.ts`)**:
  * `THREE.WebGLRenderTarget` with `THREE.HalfFloatType`, `{ depthBuffer: true, samples: 4 }` for MSAA HDR main scene target, and `renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')` fallback to `THREE.UnsignedByteType`.
  * Fullscreen triangle (`[-1,-1,0, 3,-1,0, -1,3,0]`) with `THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)` and `frustumCulled = false`.
  * Stateless per-pixel Interleaved Gradient Noise (`ign(gl_FragCoord.xy)`) for banding-free dithering and jitter without temporal frame history or extra texture VRAM.

---

## 2. Architecture & Design Decisions

### Decision 1 — Backward-Compatible 3D Path & Local Free-Look Extension
* **Decision**: Add optional `poseAt?(t: number): PathPose` to `TrackPath` and optional `attach?(ctx: ScenarioSceneContext): void` to `ScenarioScene` in `src/scenarios/types.ts`, and update `Experience.updateCamera()` in `src/experience/controller/experience.ts` to compose `baseQuat * localLookQuat` when `poseAt` is provided.
* **Rationale**: `Experience.updateCamera()` currently hardcodes `(0, eyeHeight + rise, -distance)` with Euler `(pitch + tilt, -yaw, 0)`. A pure-number `PathPose` struct keeps `src/scenarios/types.ts` and `src/scenarios/solar-loom/path.ts` 100% Three.js-free and Worker/Node-safe (Constitution Principle IV). Existing scenarios (`synthwave`, `voxel-dreamscape`) omit `poseAt` and `attach` and execute the exact existing code path with zero regression.
* **Alternatives considered**:
  * *Fake 3D by rotating the entire world scene around a fixed `-Z` camera*: Rejected because world-space segment streaming, `cameraPosition` passed to `update()`, and `InstancedMesh` world transforms would become convoluted and error-prone.
  * *Smuggling global curves/metadata inside every segment descriptor*: Rejected because global celestial bodies (`G1`, `G5`, `G6`, `G8`) are track-wide, not per-segment; `attach?` keeps `interpret(features, seed)` pure while giving `scene.ts` clean read-only access to the immutable `Timeline`, `worldSeed`, and `TrackPath`.

### Decision 2 — Unnormalized Track Peak RMS (`peakEnergyRms`) for Emotional Star Gradient Ceiling
* **Decision**: Expose the unnormalized 98th-percentile RMS scalar (`peakEnergyRms?: number`) already computed in `src/audio/analysis/analyze.ts` as an optional field on `TimelineData` (copied alongside `tracks` in `src/world/generation/world.worker.ts`), keeping `TRACK_NAMES`, `Features`, and existing normalized tracks completely unchanged.
* **Rationale**: Because `analyzeTrack()` normalizes `tracks.energy` by its own 98th percentile (`ref`), soft/ambient tracks and intense dynamic tracks both peak at `1.0`. Exposing the already-computed `ref` scalar costs zero extra CPU and zero extra transferable buffers, enabling `solar-loom` to drive a smooth continuous emotional star gradient (**Luminous Blue** in calm/weak parts → **Golden-Amber** in medium stretches → **Vivid Crimson Red Giant** in intense climaxes) while capping calm/medium tracks below red.
* **Alternatives considered**:
  * *Fixed per-song blackbody class from per-frame `spectralCentroid`*: Rejected because perceptually blue feels calm and red feels intense; tying star color to smoothed musical intensity with a real-RMS ceiling yields far stronger emotional dramaturgy and avoids adding a per-frame FFT array to `TimelineData`.

### Decision 3 — Bounded 3D Orbital Corridor, Bishop Frame, Fixed Star (`>= 70%`) & Angular Vestibular Caps
* **Decision**: Construct the 3D orbital curve over discrete nodes selected from 12 directional vectors (4 horizontal, 4 ascending, 4 descending) interpolated by Catmull-Rom / Kochanek–Bartels $C^2$-smoothed splines along monotonic `-Z` travel progression, bounded to `yaw ∈ [-28°, +28°]` and `pitch ∈ [-24°, +24°]`. Keep the living Star (`G1`) **strictly fixed** in deep space at a deterministic oblique forward bearing (`8°–14°` off `-Z`) and verify in `path.ts` that `acos(dot(forward(t), starDir)) <= 42°` holds for at least **`70%`** of the track duration (deterministically attenuating opposite-side curve amplitude only if raw visibility drops below `70%`, never moving the star). Propagate orientation via discrete Parallel Transport (*Bishop Frame*) from initial `up = (0, 1, 0)` and layer axial roll via trapezoidal smoothstep profiles (`D >= 8.0 s` → `k * 360°`, `1.5 s` ramps, peak `<= 55.4°/s`; `D < 8.0 s` → symmetric raised-cosine bank with amplitude capped to `min(lerp(35°, 55°, peakSection), 57°·D/π, 57°·D²/(2π²))` so `ω_roll <= 60°/s` and `α_roll <= 60°/s²`).
* **Rationale**:
  1. Limiting angular velocity and acceleration ($\omega_{\text{turn}} \le 15^\circ/\text{s}$, $\alpha_{\text{turn}} \le 25^\circ/\text{s}^2$, $\omega_{\text{roll}} \le 60^\circ/\text{s}$, $\alpha_{\text{roll}} \le 60^\circ/\text{s}^2$) guarantees smooth flat-screen comfort across `60–240 km/h` including short climax spans (`3.5–7.9 s`).
  2. Keeping the star fixed in deep space (`8°–14°` off `-Z`) with a `>= 70%` visibility guarantee preserves dramatic wide orbital arcs (allowing the star to sweep naturally near the edge during opposite-side dives) with zero artificial star-chasing, AND keeps `heightAt(t) = pose.y` and `slopeAt(t) = dY/ds` directly compatible with `SpeedGraph` (`src/experience/hud/speedGraph.ts`).
  3. Parallel transport completely eliminates Frenet-Serret 180° flips at inflection points.
* **Alternatives considered**:
  * *Full closed circular orbit around a stationary world-origin Star*: Rejected because the tangent vector of a circular orbit is `90°` perpendicular to the Star, placing the Star outside a `70°` forward FOV.
  * *Lateral acceleration cap $a_{\text{lat}} \le 2.5\text{ m/s}^2$*: Rejected after mathematical verification ($R_{\min} = 66.67^2 / 2.5 = 1,778\text{ m}$ at `240 km/h`, which reduces curves to `~3°/100 m` and eliminates the 3D roller-coaster feel).

### Decision 4 — Streaming Window & `farField = false`
* **Decision**: `segmentLength = 120`, `segmentsAhead = 7` (`840 m` ahead), `segmentsBehind = 2` (`240 m` behind), `viewDistance = 2400`, `farField: undefined`.
* **Rationale**: All chunked world geometry (`G2` Quantum Ribbon, `G3` Induction Rings, `G4` Crystalline Asteroids) applies a deterministic shader distance-fade `smoothstep(820.0, 560.0, distFromCam)`, completely eliminating pop-in before the `840 m` streaming horizon. Plans 3–4 monumental bodies (`G1` Star, `G5` Kerr Black Hole, `G6` Ionic Comet, `G8` 360° Cosmic Dome) are analytical/global and need no far-segment chunking.
* **Alternatives considered**:
  * *Adding a `farField` coarse ribbon layer*: Unnecessary extra Worker traffic and draw calls because a sleek `8 m` ribbon becomes sub-pixel beyond `~750 m` anyway, and smooth shader dissolution into solar light scatter looks cleaner and more ethereal.

### Decision 5 — 5-Stage Custom HDR Pipeline via `ScenarioScene.render()` (with 2 Visual Milestones)
* **Decision**: Implement `SolarPost` (modeled cleanly on the proven Three.js `0.187.0` architecture of `src/scenarios/voxel/post.ts`) executing:
  1. **Celestial Sky Pass + Main World Pass** into MSAA 4× `sceneTarget` (`HalfFloatType` → `UnsignedByteType` fallback):
     - Celestial pass (`renderOrder = -100`, `depthTest = false`, `depthWrite = false`, strictly for infinite/beyond-`820 m` bodies): `G8` 360° spherical nebula & starfield fullscreen dome + `G1` living star icosphere & coronal arcs + far `G5` Kerr Black Hole (`>= 900 m`).
     - World pass (`depthTest = true`, `depthWrite = true` for opaques, `transparent` / `depthWrite = false` for ribbon glass, comet tails & dust): `G2` Quantum Ribbon, `G3` `InstancedMesh` Induction Rings (centered on camera eye trajectory), `G4` `InstancedMesh` Crystalline Asteroids, `G6` Ionic Comet (`>= 300 m`, opaque faceted core + additive twin tails staying within `viewDistance = 2400`), `G7` World-Space Wrap `Points` Dust.
  2. **Volumetric Corona & Scatter Pass** (`1/4` resolution): Analytic Henyey-Greenstein phase function ($g = 0.76$) + 6-step radial/polar coronal shafts jittered with stateless `ign(gl_FragCoord.xy)` (zero 3D Simplex calls inside the loop → `< 1.5 ms` on integrated/mobile GPUs).
  3. **Dual-Stage Bloom** (`1/2 → 1/4 → 1/8 → 1/4 → 1/2`, 3 mip levels — half the passes of a 6-level chain, crisp tight halo around HDR emissives `> 1.0`).
  4. **Final Composite Pass** (full-res to canvas): Conditional Schwarzschild radial gravitational lensing around `G5` (disabled when inactive or `clipPos.w <= 0`, smooth falloff near screen edges and `> 2.5 × radius`), additive volumetric corona + bloom, fitted ACES filmic tonemap, gamma encoding, and stateless IGN dither.
* **Visual Milestone Strategy (`very_high` requirement)**:
  * **Milestone 1**: Validate base scene rendered directly via `renderer.render(scene, camera)` in browser (full 3D spline, Bishop Frame, local look, `G1..G8`, zero GL/console errors).
  * **Milestone 2**: Enable `SolarPost` HDR pipeline (`render()`) and verify 60 FPS @ 1080p, fallback path, and 4 portfolio keyframes.

---

## 3. Translation of Brief §5.1 (Composite Geometry & Shaders) to Concrete Three.js / GLSL ES 3.00

| Group | Concrete Three.js / Worker Representation | Surface / Shader Recipe (GLSL ES 3.00) |
| :--- | :--- | :--- |
| **`G1` Star & Coronal Arcs** | Celestial pass (`depthWrite: false`, follows camera position + fixed deep-space orbital bearing): `IcosahedronGeometry(1, 4)` (`2,560` faces) scaled by angular radius + 3 procedural arched ribbon strips along rim. | Single-pass 3D Simplex granulation (`3` octaves, animated in `uTime`), physical limb darkening `pow(max(ndotv, 0.0), 0.65)`, continuous emotional color gradient from `uStarHeat ∈ [0..1]` (**Luminous Blue** → **Golden-Amber** → **Vivid Crimson Red Giant**), HDR core `2.4–3.8`; volumetric corona in `1/4`-res post pass. |
| **`G2` Quantum Ribbon** | Per-segment transferable `Float32Array` (`stride 8`: `pos xyz`, `normal xyz`, `uv`, `<= 4,200` verts/seg) extruded along `TrackPath.poseAt()` (`-1.8 m * up` deck) with 5-facet cross-section (recessed center glass `6.4 m`, chamfered side rails `0.8 m × 0.24 m`, lower keel). | `ShaderMaterial` with `fwidth(vUv)` crisp warp-thread grid, Fresnel rim `pow(1.0 - abs(ndotv), 3.0)`, directional lighting from `uStarDir`, `uMid` filament wave, `uFluxEnv` rail pulse, distal fade `560–820 m`, and per-vertex/UV mode crossfade attribute (`0..1`) for seamless Ribbon ↔ Ring overlap. |
| **`G3` Induction Rings** | Single shared `THREE.InstancedMesh` (capacity `128`) centered on camera eye trajectory (`pose.pos + eyeHeight * pose.up`) built from a merged composite `BufferGeometry` (chamfered octagonal-toroidal outer titanium shell `16.4 m`, 4 radial fins, recessed inner glowing channel `14.0 m` clear / `7.0 m` radius, vertex attribute `aChannelMask` distinguishing shell vs. emissive groove). | Custom `ShaderMaterial` supporting `instanceMatrix` (`#ifdef USE_INSTANCING` / manual `instanceMatrix`): brushed dark titanium with cylindrical anisotropic specular from `uStarDir`, analytic recess AO, `aChannelMask` HDR emission driven by stateless precomputed `uFluxEnv`, plus distal fade `560–820 m`. |
| **`G4` Crystalline Asteroids** | Single shared `THREE.InstancedMesh` (capacity `384`) using merged faceted obsidian/ice crystal geometry (`~96` tris) with per-instance `InstancedBufferAttribute` (`aSpinAxisPhase` vec4) for stateless GPU tumbling in `uTime`. | Flat/faceted normals lit starkly by `uStarDir`, bright star-tinted Fresnel rim-light, procedural 3D object-space vein detail, strict `>= 10.0 m` exclusion cylinder in Worker, distal fade `560–820 m`. |
| **`G5` Kerr Black Hole** | Celestial pass (`>= 900 m`, beyond `820 m` track fade horizon): pitch-black event horizon sphere + tilted thin ring `RingGeometry` accretion disk (`AdditiveBlending` / custom shader) + uniform `uBHScreen (uv.x, uv.y, radius, strength)` fed to `SolarPost` final pass. | Accretion disk: polar-coordinate turbulent spiral in `uTime`, relativistic Doppler beaming (`mix(warmRecede, hotApproach, dot(tangent, viewDir))`), soft inner ISCO & outer fade. Final pass applies bounded radial deflection only when `strength > 0`. |
| **`G6` Ionic Comet** | World pass (`depthTest: true`, moving deterministically along an oblique ballistic chord `>= 300 m` from spline within `viewDistance = 2400`): opaque faceted icosahedron core (`60 m`, `depthWrite: true`) + crossed curved ribbon meshes (`1,800 m`, `depthWrite: false`) oriented strictly away from `uStarDir`. | Longitudinal plasma filament noise animated in `uTime`, Fresnel edge fade (`pow(abs(ndotv), 1.5)`) to hide ribbon planes, additive cyan/gold/crimson tint harmonized with `uStarHeat`. |
| **`G7` Dust & Ice Crystals** | Single `THREE.Points` (`2,048` vertices) with static attributes (`position` base in `[0, 80)³`, `aSeed` vec2). | Vertex shader computes world-space modular wrap `mod(position + drift(uTime, aSeed) - uCamPos + 40.0, 80.0) - 40.0 + uCamPos`; perspective-correct `gl_PointSize = clamp(size * uProjScale / -mvPosition.z, 1.0, 14.0)`; fragment circular crystal sparkle modulated by `uHigh`, smooth fade `< 3.5 m`, `> 32 m`, and sub-pixel. |
| **`G8` 360° Cosmic Dome** | Fullscreen celestial background mesh (`depthTest: false`, `depthWrite: false`) evaluating world-space ray direction `normalize(vWorldDir)` rotated slowly by `uTime` (1 rev / 25 min). | 3-octave domain-warped 3D Cartesian FBM (zero polar singularity!) colored by thermal palette + Dense Nebula Rift boost uniform + 3-tier cube-projected spherical hash starfield with `uValleyClarity` boost. **0 MB cubemap VRAM.** |

---

## 4. Reuse of `src/scenarios/dynamics.ts` & Preventive Pitfall Plan

* **Reused from `src/scenarios/dynamics.ts`**: `blur2`, `meanCenteredNormalize`, `sigmoidResponse`, `selectClimaxSpans`, `valleyAndBuildupCurves`, `quantile`, `smoothstep`.
* **Scenario-local pre-analysis (`src/scenarios/solar-loom/analysis.ts`, memoized in `WeakMap<Timeline>`)**:
  * Computes `section` (`0.65·energy + 0.35·flux` → `blur2(1.5 s)` → `meanCenteredNormalize`), `mood` (`blur2(12.0 s)`), `valley`, `buildup`, `climaxSpans` (`selectClimaxSpans` top `18%`, `minSpanS = 3.5`, `minGapS = 2.0`), `fluxEnvelope` (causal peak-hold decay `τ = 0.15 s` precomputed deterministically over `timeline.data.tracks.flux` at 100 Hz — **100% stateless at render time!**), `intensityCeiling` (from `peakEnergyRms` + `percussiveIndex`), `starHeat` (smooth `blur2(1.8 s)` emotional Blue → Gold → Vivid Red Giant gradient strictly bounded by `<= intensityCeiling`), `percussiveIndex`, `ringMode` (Ribbon ↔ Rings with `>= 12 s` hysteresis and `2.0 s` blend), `macroEvents` (top 2 deterministic scores), and `isCalmEnding`.
* **Preventive mitigations against `known-pitfalls-and-tests.md`**:
  1. *Discrete varying interpolation*: Use continuous float `aChannelMask` (`0.0` or `1.0` per separate sub-mesh vertices, never interpolated across shared vertices) or `flat` qualifiers where needed.
  2. *Procedural moiré & large-surface flicker*: `fwidth()` analytic anti-aliasing on `G2` grid lines; large surfaces (`G1` core, `G8` sky, `G2` body) consume ONLY `blur2`-smoothed pre-analyzed curves — zero raw live `flux` and zero mutable EMA in `scene.update()`.
  3. *Particles as flat overlay*: `G7` uses true world-space modular wrap + perspective-correct `gl_PointSize` + near/far fade.
  4. *Origin-point segment ownership*: Rings (`G3`) and asteroids (`G4`) placed strictly for `d ∈ [startDistance, startDistance + length)` using global distance indexing (`ringIdx = ceil(startDistance / spacing)`), guaranteeing zero duplicates or gaps across seams.
  5. *Silence / flat track safety*: Explicit `isSilent` guard sets flat `60 km/h`, level straight corridor, `roll = 0`, `FOV = 70°`, serene Blue star (`starHeat = 0`), `climaxSpans = []`, and `macroEvents = []`.
  6. *Worker purity & memory lifecycle*: Zero `three` or DOM imports in `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`; Worker returns transferable `Float32Array` buffers; zero per-frame Three.js object allocations in `update()`/`render()`; full `dispose()` of all geometries, materials, instanced meshes, and render targets.
