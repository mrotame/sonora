---

description: "Actionable, dependency-ordered implementation tasks for The Solar Loom (solar-loom v1)"
---

# Tasks: The Solar Loom (`solar-loom` v1)

**Input**: Design documents from `specs/002-solar-loom-scenario/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/scenario-interfaces.md`, `quickstart.md`) and authoritative brief `docs/briefs/solar-loom.md`.

**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/scenario-interfaces.md` (complete), `quickstart.md` (complete).

**Tests**: **MANDATORY** per Sonora Constitution Principle VII and `spec.md` (`FR-021`). All 6 required invariant blocks in `tests/solar-loom.test.ts` (plus `peakEnergyRms` tests in `tests/analyze.test.ts`) are non-optional deliverables.

**Organization**: Tasks are grouped by User Story (`US1`–`US4`) for incremental verification while honoring Sonora's S-Tier complete-delivery standard and the 2-milestone `very_high` visual validation gate.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — used in user story phases only
- Every task includes exact repository-relative file path(s) and explicit `data-model.md` `Entity.field` citations for all constrained fields.

---

## Phase 1: Setup (Scenario Structure & Baseline Verification)

**Purpose**: Create the isolated scenario folder structure and confirm existing baseline compiles and passes tests before touching shared contracts.

- [X] T001 Create isolated scenario directory structure `src/scenarios/solar-loom/` (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`, `shaders.ts`, `post.ts`, `scene.ts`) per `specs/002-solar-loom-scenario/plan.md`
- [X] T002 Run baseline `npm run typecheck && npm test` to confirm clean pre-change green state across existing scenarios and infrastructure

---

## Phase 2: Foundational (Blocking Prerequisites — Shared Extensions & Pre-Analysis)

**Purpose**: Implement the 3 strictly backward-compatible shared engine extensions and the pure `WeakMap<Timeline>` pre-analysis module required by all User Stories.

**⚠️ CRITICAL**: No User Story work can begin until this phase is complete.

- [X] T003 [P] Add optional `PathPose` (`data-model.md`: `PathPose.x`, `PathPose.y`, `PathPose.z`, `PathPose.fx`, `PathPose.fy`, `PathPose.fz`, `PathPose.ux`, `PathPose.uy`, `PathPose.uz`, `PathPose.roll`), `TrackPath.poseAt?`, `ScenarioSceneContext` (`data-model.md`: `ScenarioSceneContext.timeline`, `ScenarioSceneContext.worldSeed`, `ScenarioSceneContext.path`), and `ScenarioScene.attach?` to `src/scenarios/types.ts` per `contracts/scenario-interfaces.md` §1.1
- [X] T004 [P] Add optional scalar `TimelineData.peakEnergyRms` (`data-model.md`: `TimelineData.peakEnergyRms`) in `src/audio/intelligence/timeline.ts` without changing `TRACK_NAMES` or `Features`
- [X] T005 Expose unnormalized 98th-percentile RMS energy (`TimelineData.peakEnergyRms` per `data-model.md`) from the existing `energy` normalization `ref` in `src/audio/analysis/analyze.ts` (depends on T004)
- [X] T006 [P] Forward scalar `peakEnergyRms: data.peakEnergyRms` alongside `tracks` in `src/world/generation/world.worker.ts` per `contracts/scenario-interfaces.md` §1.2 (depends on T004)
- [X] T007 Update `src/experience/controller/experience.ts` to call `this.sceneImpl.attach?.(...)` once in constructor and compose pre-allocated `baseQuat * localLookQuat` in `updateCamera()` when `this.path?.poseAt` is defined, preserving the exact existing straight-path branch when absent per `contracts/scenario-interfaces.md` §1.3 (depends on T003)
- [X] T008 Implement pure, Worker-safe `src/scenarios/solar-loom/analysis.ts` memoized in `WeakMap<Timeline>` computing `SolarLoomAnalysis` (`data-model.md`: `SolarLoomAnalysis.rate`, `SolarLoomAnalysis.durationS`, `SolarLoomAnalysis.musicEndS`, `SolarLoomAnalysis.isSilent`, `SolarLoomAnalysis.isCalmEnding`, `SolarLoomAnalysis.peakEnergyRms`, `SolarLoomAnalysis.intensityCeiling`, `SolarLoomAnalysis.percussiveIndex`, `SolarLoomAnalysis.macroEvents`, `SolarLoomAnalysis.section`, `SolarLoomAnalysis.mood`, `SolarLoomAnalysis.valley`, `SolarLoomAnalysis.buildup`, `SolarLoomAnalysis.starHeat`, `SolarLoomAnalysis.fluxEnvelope`, `SolarLoomAnalysis.ringMode`, `SolarLoomAnalysis.climaxSpans`, `SolarLoomAnalysis.rollEvents`), `MacroEventPlacement` (`data-model.md`: `MacroEventPlacement.kind`, `MacroEventPlacement.score`, `MacroEventPlacement.anchorTimeS`, `MacroEventPlacement.startS`, `MacroEventPlacement.endS`, `MacroEventPlacement.azimuthOffsetRad`, `MacroEventPlacement.elevationOffsetRad`), and `RollEvent` (`data-model.md`: `RollEvent.t0`, `RollEvent.t1`, `RollEvent.kind`, `RollEvent.sign`, `RollEvent.magnitude`), reusing `src/scenarios/dynamics.ts` and `src/world/identity/seed.ts` (depends on T004, T005)
- [X] T009 Run `npm run typecheck && npm test` to verify zero regression on `synthwave`, `voxel-dreamscape`, `Experience`, `Timeline`, and `SpeedGraph` (depends on T003–T008)

**Checkpoint**: Foundation ready — backward-compatible shared hooks and pure pre-analysis verified green.

---

## Phase 3: User Story 1 — Full 3D Orbital Flight, Star Anchor & Deterministic Core (Priority: P1) 🎯 Technical Milestone

**Goal**: Deliver the deterministic 12-direction 3D orbital spline with parallel-transport Bishop Frame, strict vestibular angular caps, fixed deep-space Star anchor (`>= 70%` visibility), continuous Quantum Ribbon extrusion, Worker-safe logic registration, and base scene integration.

**Independent Test**: Run `tests/solar-loom.test.ts` US1 invariants confirming determinism, order-independence, `timeAt(distanceAt(t)) ≈ t`, angular comfort ceilings (`ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²` including short `< 8.0 s` banks), Bishop Frame continuity, fixed star visibility `>= 70%` within `<= 42°`, `6.0 m` eye safety clearance (`G3` centered on camera eye), and `< 1e-5 m` ribbon seam continuity.

### Tests for User Story 1 (MANDATORY)

- [X] T010 [P] [US1] Write US1 invariant tests in `tests/solar-loom.test.ts` covering determinism, seed divergence, segment order-independence, `distanceAt`/`timeAt` inversion, vestibular angular comfort caps (across 5+ archetypes including `< 25 s` short tracks and short `< 8.0 s` banks), Bishop Frame `up` continuity across `>= 720°` rolls, fixed star visibility `>= 70%` within `<= 42°`, `6.0 m` camera eye safety clearance (`G3`–`G6`, `G2` `1.8 m` underfoot), and `< 1e-5 m` ribbon seam continuity

### Implementation for User Story 1

- [X] T011 [US1] Implement pure 3D orbital spline generator in `src/scenarios/solar-loom/path.ts` returning `TrackPath` with `distanceAt`, `timeAt`, `heightAt`, `slopeAt`, `fovAt` (clamped `[62°, 88°]`), `poseAt` (`data-model.md`: `PathPose.x`, `PathPose.y`, `PathPose.z`, `PathPose.fx`, `PathPose.fy`, `PathPose.fz`, `PathPose.ux`, `PathPose.uy`, `PathPose.uz`, `PathPose.roll`), and fixed `starDirectionAt(worldSeed)` enforcing `R1`–`R4`, `R13`, `±28° yaw / ±24° pitch` corridor, `>= 70%` fixed-star visibility safeguard, `SpeedGraph` climb/dive polarity, Bishop Frame parallel transport, and trapezoidal 360° roll / acceleration-capped symmetric bank profiles (depends on T008)
- [X] T012 [P] [US1] Implement pure Worker-safe ribbon extrusion and eye-centered ring transform generator in `src/scenarios/solar-loom/geometry.ts` producing transferable `SolarLoomSegment` (`data-model.md`: `SolarLoomSegment.index`, `SolarLoomSegment.startDistance`, `SolarLoomSegment.length`, `SolarLoomSegment.ribbon.vertices`, `SolarLoomSegment.ribbon.modeAlpha`, `SolarLoomSegment.ribbon.indices`, `SolarLoomSegment.rings.matrices`, `SolarLoomSegment.rings.meta`, `SolarLoomSegment.rings.count`, and empty-initialized `SolarLoomSegment.asteroids.matrices`, `SolarLoomSegment.asteroids.spin`, `SolarLoomSegment.asteroids.count`) with 5-facet `8.0 m × 0.24 m` ribbon profile (`<= 4,200` verts/segment, stride 8 + `modeAlpha`), `G3` rings centered at `pose.pos + eyeHeight * pose.up`, and origin-point ownership per `contracts/scenario-interfaces.md` §2 (depends on T011)
- [X] T013 [US1] Implement pure `solarLoomLogic` (`id: 'solar-loom'`, `version: 1`, `segmentLength: 120`, `speed: 33.33`, `segmentsAhead: 7`, `segmentsBehind: 2`, `eyeHeight: 1.8`, `viewDistance: 2400`, `speedGraph: true`, `farField: undefined`) with `createPath`, `interpret` (`SolarLoomParams` per `data-model.md`), and `generateSegment` in `src/scenarios/solar-loom/logic.ts` (depends on T011, T012)
- [X] T014 [P] [US1] Create base GLSL ES 3.00 shaders for `G1` Star core and `G2` Quantum Ribbon in `src/scenarios/solar-loom/shaders.ts` honoring `contracts/scenario-interfaces.md` §3
- [X] T015 [US1] Create base Three.js `SolarLoomScene` in `src/scenarios/solar-loom/scene.ts` implementing `attach(ctx)`, `addSegment`, `removeSegment`, `update` (zero per-frame allocations), `G1` celestial star placement, `G2` ribbon segment management, and full `dispose()` (depends on T013, T014)
- [X] T016 [US1] Register `solarLoomLogic` in `src/scenarios/logics.ts` and `The Solar Loom` (`SolarLoomScene`) in `src/scenarios/registry.ts` (depends on T013, T015)

**Checkpoint**: User Story 1 executes end-to-end with deterministic 3D orbital flight, Bishop Frame, local free-look, fixed deep-space Star (`>= 70%` visible), and US1 tests green.

---

## Phase 4: User Story 2 — Musical Dramaturgy, Hybrid Track & Emotional Star Gradient (Priority: P2)

**Goal**: Complete all 5 musical states, continuous real-intensity emotional star gradient (**Luminous Blue** → **Golden-Amber** → **Vivid Crimson Red Giant**, capped so calm/medium tracks never force red), full `G1`/`G2`/`G3` composite geometry and shaders, Ribbon ↔ Induction Rings hysteresis crossfade, stateless `M9` transient flashes, and calm vs. intense ending + 5-second epilogue.

**Independent Test**: Run `tests/analyze.test.ts` and `tests/solar-loom.test.ts` US2 invariants confirming `peakEnergyRms` accuracy on silent/soft/medium/loud signals, continuous `starHeat` Blue → Gold → Vivid Red Giant gradient (soft/medium tracks stay below red), silence/flat stability, hyper-compressed contrast, `>= 12 s` Ribbon ↔ Rings hysteresis, stateless arbitrary-time reconstruction (`t = 90 → 12 → 90`), calm vs. intense ending + epilogue leveling, and symmetric `G1..G8` group isolation in `interpret()`.

### Tests for User Story 2 (MANDATORY)

- [X] T017 [P] [US2] Add unit tests for `TimelineData.peakEnergyRms` (`data-model.md`: `TimelineData.peakEnergyRms`) on silent, soft (`0.04` amp), medium (`0.25` amp), and loud (`0.55` amp) synthetic signals in `tests/analyze.test.ts`
- [X] T018 [P] [US2] Extend `tests/solar-loom.test.ts` with US2 tests covering continuous `starHeat` gradient (strict `starHeat[i] <= intensityCeiling` invariant, silent = `0` Blue, soft/medium capped below `0.65` Red Giant threshold, loud `6–8 s` climax reaches `>= 0.80` Vivid Red Giant), silence/flat fallback, hyper-compressed dynamic contrast, `>= 12 s` hybrid mode hysteresis, stateless out-of-order reconstruction of `M9` flux envelope and `ringMode`, calm vs. intense ending + epilogue settling, and per-group isolation of all `SolarLoomParams` fields (`data-model.md`: `SolarLoomParams.starCoronaPulse`, `SolarLoomParams.starArcWave`, `SolarLoomParams.ribbonFilamentWave`, `SolarLoomParams.ribbonGuideSpark`, `SolarLoomParams.ringMicroAccent`, `SolarLoomParams.asteroidRimBoost`, `SolarLoomParams.blackHoleDiskEnergy`, `SolarLoomParams.cometTailGlow`, `SolarLoomParams.dustSparkle`, `SolarLoomParams.domeAmbientLift`)

### Implementation for User Story 2

- [X] T019 [US2] Finalize all `G1..G8` isolated live mappings (`R6`, `R8`, `R9`, `R10`, plus macro-group accents) in `interpret()` in `src/scenarios/solar-loom/logic.ts` implementing all constrained `SolarLoomParams` fields (`data-model.md`: `SolarLoomParams.starCoronaPulse`, `SolarLoomParams.starArcWave`, `SolarLoomParams.ribbonFilamentWave`, `SolarLoomParams.ribbonGuideSpark`, `SolarLoomParams.ringMicroAccent`, `SolarLoomParams.asteroidRimBoost`, `SolarLoomParams.blackHoleDiskEnergy`, `SolarLoomParams.cometTailGlow`, `SolarLoomParams.dustSparkle`, `SolarLoomParams.domeAmbientLift`) with zero cross-group leakage
- [X] T020 [P] [US2] Add full `G1` 3D Simplex convective photosphere, limb darkening, continuous `uStarHeat` Blue → Golden-Amber → Vivid Crimson Red Giant color gradient, coronal loom arcs, `G2` `fwidth(vUv)` warp-thread grid + Fresnel + distal fade (`560–820 m`) + `aModeAlpha` crossfade, and `G3` anisotropic titanium + `aChannelMask` HDR groove shaders in `src/scenarios/solar-loom/shaders.ts`
- [X] T021 [US2] Build shared composite `G3` Induction Rings `InstancedMesh` (capacity `128`, centered on camera eye trajectory, `14.0 m` clear inner diameter, `16.4 m` outer, chamfered octagonal/toroidal shell + 4 radial fins + recessed emissive groove, `aChannelMask` & `aRingMeta`) and `G1` continuous emotional star lighting + coronal arcs in `src/scenarios/solar-loom/scene.ts` (depends on T019, T020)
- [X] T022 [US2] Wire stateless `analysis.fluxEnvelope`, `analysis.starHeat`, `analysis.mood`, `analysis.valley`, `analysis.buildup`, `slope` color bias (`R5`, `R6`, `R8`, `R9`, `R11`, `R13`), and smooth `G2`/`G3` ring pool add/remove lifecycle in `src/scenarios/solar-loom/scene.ts` (depends on T021)

**Checkpoint**: User Stories 1 and 2 deliver full musical dramaturgy, smooth Blue → Gold → Vivid Red Giant star evolution, hybrid Ribbon ↔ Rings track, and stateless flashes with all tests passing.

---

## Phase 5: User Story 3 — Acoustic Macro-Events & Full 360° × 360° Cosmic Depth (Priority: P3)

**Goal**: Implement all 4 deterministic macro-events (`G4` Crystalline Asteroid Belt, `G5` Kerr Black Hole, `G6` Ionic Comet, `G8` Dense Nebula Rift), world-space 3D parallax crystal dust (`G7`), and pole-seamless 360° spherical cosmic dome (`G8`), culminating in **Milestone 1** base-scene browser verification before HDR post-processing.

**Independent Test**: Run `tests/solar-loom.test.ts` US3 tests verifying deterministic top-2 macro-event selection (`>= 3` distinct pairs across 4 acoustic profiles), `G4` origin-point ownership and `>= 10.0 m` radial clearance, and `G5`/`G6` safe standoff distances (`>= 900 m` / `>= 300 m`); inspect base scene in browser for zero empty octants and zero GL/console errors.

### Tests for User Story 3 (MANDATORY)

- [X] T023 [P] [US3] Extend `tests/solar-loom.test.ts` with US3 tests verifying deterministic top-2 `MacroEventPlacement` selection across 4 contrasting acoustic profiles, silent `macroEvents = []`, `G4` origin ownership across segment seams, `G4` radial clearance `>= 10.0 m`, and `G5`/`G6` standoff bounds

### Implementation for User Story 3

- [X] T024 [P] [US3] Complete `G4` Crystalline Obsidian/Ice Asteroid placement generation (`>= 10.0 m` radial clearance, `2.5–26 m` scales, deterministic spin axes) populating `SolarLoomSegment.asteroids.matrices`, `SolarLoomSegment.asteroids.spin`, and `SolarLoomSegment.asteroids.count` (`data-model.md`) in `src/scenarios/solar-loom/geometry.ts`
- [X] T025 [P] [US3] Add GLSL ES 3.00 shaders for `G4` faceted rim-lit obsidian/ice shards (with stateless Rodrigues GPU tumble), `G5` Kerr Black Hole event horizon & Doppler relativistic accretion disk, `G6` Ionic Comet faceted core & twin Fresnel-faded plasma tails, `G7` world-space modular wrap 3D dust (`Points`, perspective-correct `gl_PointSize`, `< 3.5 m` & `> 32 m` fades), and `G8` pole-seamless 3D Cartesian domain-warped FBM nebula + 3-tier cube-projected starfield + Dense Nebula Rift boost in `src/scenarios/solar-loom/shaders.ts`
- [X] T026 [US3] Integrate shared `G4` `InstancedMesh` (capacity `384`, slot-tracked per segment), `G5` Kerr Black Hole orbital positioning in the Celestial Pass (`>= 900 m`, beyond the `820 m` track fade horizon) & screen-space projection helper, and `G6` Ionic Comet ballistic chord oriented away from `uStarDir` in the depth-tested Main World Pass (`depthTest = true`, opaque faceted core + `depthWrite = false` additive tails within `viewDistance = 2400`) in `src/scenarios/solar-loom/scene.ts` (depends on T024, T025)
- [X] T027 [US3] Integrate `G7` static `2,048`-vertex world-space `Points` crystal dust and `G8` infinite 360° spherical celestial dome (`renderOrder = -100`, `depthTest = false`, `depthWrite = false`, 0 MB cubemap VRAM) in `src/scenarios/solar-loom/scene.ts` (depends on T025)
- [X] T028 [US3] Wire continuous autonomous `trackTime` motion (`R14`) across `G1`, `G4`, `G5`, `G6`, `G7`, `G8` and ensure complete `dispose()` coverage for all new meshes, instanced buffers, and materials in `src/scenarios/solar-loom/scene.ts` (depends on T026, T027)
- [X] T029 [US3] **Milestone 1 Validation Gate (`very_high`)**: Run `npm run typecheck && npm test && npm run build` and validate base scene (`G1`–`G8` direct render, 3D spline, Bishop Frame, local look, fixed star visible `>= 70%`, 0 GL/console errors) before layering HDR post-processing (depends on T023, T028) *(automated typecheck/tests/build verified; real-browser GPU inspection pending in T038)*

**Checkpoint**: Milestone 1 passed — complete 3D orbital world with all 8 visual groups (`G1`–`G8`) verified clean prior to HDR post-processing.

---

## Phase 6: User Story 4 — Cinematic HDR Lighting (`SolarPost`), Home-Screen Integration & Project Alignment (Priority: P4)

**Goal**: Layer the 5-stage HDR pipeline (`SolarPost`) with automatic WebGL 2 fallback, integrate The Solar Loom into Sonora's home screen, and update official product and architecture documentation.

**Independent Test**: Verify `SolarPost` compiles cleanly with `HalfFloatType` and `UnsignedByteType` fallback, `drawCalls <= 32`, conditional Kerr lensing cleanly disables off-screen/behind camera, home screen displays The Solar Loom with icon & backdrop, and `docs/PRODUCT_SPEC.md` + `docs/TECHNICAL_ARCHITECTURE.md` accurately reflect the delivered changes.

### Implementation for User Story 4

- [X] T030 [US4] Implement `SolarPost` 5-stage HDR pipeline in `src/scenarios/solar-loom/post.ts`: MSAA 4× `sceneTarget` (`HalfFloatType` with automatic `EXT_color_buffer_float`/`EXT_color_buffer_half_float` fallback to `UnsignedByteType`), `1/4`-res analytic Henyey-Greenstein volumetric corona + 6-step stateless IGN radial shafts, 3-level bloom mip chain (`1/2 → 1/4 → 1/8 → 1/4 → 1/2`), final composite with conditional viewport-safe Schwarzschild gravitational lensing (`uBHScreen` per `contracts/scenario-interfaces.md` §3), fitted ACES tonemapping, IGN dither, zero per-frame allocations, and full `dispose()`
- [X] T031 [US4] Integrate `SolarPost` via `ScenarioScene.render(renderer, camera)` and dispose it in `SolarLoomScene.dispose()` in `src/scenarios/solar-loom/scene.ts` (depends on T029, T030)
- [X] T032 [P] [US4] Add `'solar-loom'` minimalist SVG icon (solar disc + 45° tilted toroidal ring + curved orbital vector) and representative backdrop entry (documented placeholder SVG/data URL or captured `.webp`) in `src/home/scenarioArt.tsx`
- [X] T033 [P] [US4] Update `docs/PRODUCT_SPEC.md` to promote **The Solar Loom** (`solar-loom`) as Sonora's official third scenario (replacing provisional `Cybernetic Corridor`) while preserving `DECIDED`/`PROPOSED`/`OPEN` conventions
- [X] T034 [P] [US4] Update `docs/TECHNICAL_ARCHITECTURE.md` to document optional `TrackPath.poseAt?`, local-space free-look composition in `Experience`, optional `ScenarioScene.attach?`, optional scalar `TimelineData.peakEnergyRms`, and `solar-loom` v1 implementation status
- [X] T035 [US4] Verify `npm run typecheck && npm test && npm run build` passes cleanly with `SolarPost`, `scenarioArt.tsx`, and documentation updates integrated (depends on T030–T034)

**Checkpoint**: All 4 User Stories (`US1`–`US4`) fully integrated, typed, tested, and built.

---

## Phase 7: Polish, Quality Gates & Real-Browser Look-Dev (Mandatory)

**Purpose**: Cross-cutting performance audit, S-Tier Finish Checklist verification, real-browser Look-Dev calibration (Milestone 2), backdrop capture, and privacy sanitization sweep.

- [X] T036 Audit `src/scenarios/solar-loom/` and `src/experience/controller/experience.ts` against `known-pitfalls-and-tests.md` and `plan.md` GPU/memory budget (`<= 32` draw calls, zero per-frame Three.js allocations, no `Math.random()`, no cross-scenario imports, full `dispose()`)
- [X] T037 Run full mandatory automated gates: `npm run typecheck`, `npm test`, and `npm run build` and record actual terminal outputs
- [ ] T038 Execute **Milestone 2 Look-Dev & Visual Calibration** per `specs/002-solar-loom-scenario/quickstart.md` §3 in real browser/GPU (0 console/GL errors, 4 portfolio keyframes, 5 musical states, calibrate `starHeat` Blue → Golden-Amber → Vivid Crimson Red Giant gradient on the project's reference track, `±65° / +55° / -30°` local look during rolls, `onStats` `<= 32` draw calls & `~60 FPS @ 1080p`, `UnsignedByteType` fallback check, and real `.webp` backdrop capture into `src/home/img/solar-loom.webp` wired into `src/home/scenarioArt.tsx`; if no GPU browser is available in session, record exact pending items explicitly) *(PENDING real-browser GPU Look-Dev session)*
- [X] T039 Audit all items of the S-Tier Finish Checklist in `specs/002-solar-loom-scenario/quickstart.md` §4 and record any newly discovered recurring pitfalls in `.agents/skills/create-or-update-scenario/references/known-pitfalls-and-tests.md` if encountered
- [X] T040 Run privacy/sanitization verification across all created and modified files (`specs/`, `src/`, `tests/`, `docs/`) confirming zero references to private local reference filenames, paths, or proprietary external terms

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Starts immediately (`T001`–`T002`).
- **Phase 2 (Foundational)**: Depends on Phase 1 — **BLOCKS all User Stories** (`T003`–`T009`).
- **Phase 3 (`US1`, P1)**: Depends on Phase 2 (`T010`–`T016`).
- **Phase 4 (`US2`, P2)**: Depends on Phase 3 core files (`T017`–`T022`).
- **Phase 5 (`US3`, P3)**: Depends on Phase 4 scene/geometry foundations (`T023`–`T029`), ending at **Milestone 1**.
- **Phase 6 (`US4`, P4)**: Depends on **Milestone 1** (`T029`) for HDR layering (`T030`–`T035`); `T032`–`T034` can run in parallel with `T030`.
- **Phase 7 (Polish & Look-Dev)**: Depends on Phases 3–6 (`T036`–`T040`).

### Parallel Opportunities

- **Phase 2**: `T003` (`types.ts`), `T004` (`timeline.ts`) can run in parallel; `T005` (`analyze.ts`) and `T006` (`world.worker.ts`) can run in parallel after `T004`.
- **Phase 3 (`US1`)**: `T010` (`tests/solar-loom.test.ts`), `T012` (`geometry.ts` once `path.ts` signatures exist), and `T014` (`shaders.ts`) can run in parallel.
- **Phase 4 (`US2`)**: `T017` (`tests/analyze.test.ts`), `T018` (`tests/solar-loom.test.ts`), and `T020` (`shaders.ts`) can run in parallel.
- **Phase 5 (`US3`)**: `T023` (`tests/solar-loom.test.ts`), `T024` (`geometry.ts`), and `T025` (`shaders.ts`) can run in parallel.
- **Phase 6 (`US4`)**: `T030` (`post.ts`), `T032` (`scenarioArt.tsx`), `T033` (`PRODUCT_SPEC.md`), and `T034` (`TECHNICAL_ARCHITECTURE.md`) can all run in parallel.

### Parallel Example: Phase 5 (`US3`)

```bash
# Run tests, Worker asteroid geometry, and GLSL shaders concurrently:
Task T023: "Extend tests/solar-loom.test.ts with US3 macro-event & clearance tests"
Task T024: "Complete G4 asteroid placement generation in src/scenarios/solar-loom/geometry.ts"
Task T025: "Add G4/G5/G6/G7/G8 shaders in src/scenarios/solar-loom/shaders.ts"
```

---

## Implementation Strategy

### S-Tier Complete Delivery with 2 Visual Milestones (`very_high`)

1. **Incremental Verification (`US1` → `US2` → `US3` → `US4`)**: `US1` establishes an independently testable technical milestone (deterministic 3D spline, Bishop Frame, local look, star anchor, ribbon, tests green). However, per Sonora's S-Tier standard (`spec.md` Scope Completeness Note), the feature is **not complete** until all four User Stories (`US1`–`US4`) and Phase 7 Polish are delivered together — never stop at a stubbed or stripped-down version.
2. **Milestone 1 (`T029`)**: Validate the complete base scene (`G1`–`G8` rendered directly without post-processing) in a real browser with 0 GL/console errors before activating multi-pass HDR.
3. **Milestone 2 (`T038`)**: Layer `SolarPost` HDR (`T030`–`T031`), verify 60 FPS @ 1080p, `UnsignedByteType` fallback, 4 portfolio keyframes, 5 musical states, and capture the real home-screen `.webp` backdrop.

---

## Notes

- `[P]` marks tasks on independent files safe for parallel execution.
- Pure modules (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) MUST NEVER import `three` or DOM APIs.
- All constrained fields from `data-model.md` (`PathPose.*`, `ScenarioSceneContext.*`, `TimelineData.peakEnergyRms`, `MacroEventPlacement.*`, `RollEvent.*`, `SolarLoomAnalysis.*`, `SolarLoomParams.*`, `SolarLoomSegment.*` including nested buffer/count leaf fields) are explicitly cited in their implementing tasks.
- Before starting `/speckit-implement`, review `specs/002-solar-loom-scenario/checklists/scenario-quality.md` (currently 30 unchecked gate items).
