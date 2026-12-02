---

description: "Actionable, dependency-ordered task list for The Solar Loom v2 visual and integration overhaul"
---

# Tasks: The Solar Loom — Visual & Integration Overhaul (`solar-loom` v2)

**Input**: Design documents from `/specs/003-solar-loom-visual-overhaul/`  
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/scenario-interfaces.md](contracts/scenario-interfaces.md), [quickstart.md](quickstart.md)

**Tests**: Explicitly required by `spec.md` (`FR-025`, `SC-001`–`SC-005`) and Sonora Constitution Principle VII (`tests/analyze.test.ts` and `tests/solar-loom.test.ts`), plus phased real-browser visual checkpoints.

**Organization**: Tasks are grouped by User Story (`US1`–`US5`) in priority order to deliver independently verifiable increments and live visual checkpoints.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`–`[US5]`) — omitted in Setup, Foundational, and Polish phases
- Exact repository-relative file paths included on every task

---

## Phase 1: Setup (Scenario Infrastructure & Deterministic Noise Volume)

**Purpose**: Confirm scenario registry wiring and build the shared pure 3D periodic noise volume that unlocks lightweight rendering across all visual stories.

- [X] T001 Verify `'solar-loom'` registrations and imports align with `contracts/scenario-interfaces.md` in `src/scenarios/logics.ts` and `src/scenarios/registry.ts`
- [X] T002 [P] Create pure deterministic 64³ RGBA periodic 3D noise volume builder (`NOISE_VOLUME_SIZE`, `buildCosmicNoiseVolume`) with zero Three.js/DOM imports per `data-model.md` Section 5 (`NoiseVolume` RGBA channels & 1st–99th percentile normalization) in `src/scenarios/solar-loom/noiseVolume.ts`

---

## Phase 2: Foundational (Blocking Backward-Compatible Shared Extensions)

**Purpose**: Wire the 4 backward-compatible shared infrastructure contracts required by all Solar Loom user stories without altering Synthwave Dimension or Voxel Dreamscape.

**⚠️ CRITICAL**: No user story work can pass typecheck or run properly until this phase is complete.

- [X] T003 [P] Add `PathPose`, optional `TrackPath.poseAt?(t): PathPose`, `ScenarioSceneContext`, and optional `ScenarioScene.attach?(ctx)` per `contracts/scenario-interfaces.md` in `src/scenarios/types.ts`
- [X] T004 [P] Add optional `TimelineData.peakEnergyRms` and `TimelineData.spectralCentroidHz` fields per `contracts/scenario-interfaces.md` in `src/audio/intelligence/timeline.ts`
- [X] T005 Compute unnormalized `peakEnergyRms` and energy-weighted global `spectralCentroidHz` inside the existing FFT loop without altering normalized tracks in `src/audio/analysis/analyze.ts` (depends on T004)
- [X] T006 Forward `peakEnergyRms` and `spectralCentroidHz` on the copied `TimelineData` payload posted to the main thread in `src/world/generation/world.worker.ts` (depends on T004, T005)
- [X] T007 Wire `ScenarioScene.attach?(ctx)`, pre-allocated `TrackPath.poseAt?(t)` + local free-look quaternion composition (`baseQuat * localLookQuat`), and truthful multi-pass `renderer.info` reset (`autoReset = false` + `reset()` per `draw()`) in `src/experience/controller/experience.ts` (depends on T003)

**Checkpoint**: Shared foundation complete — `Experience` rides 3D `poseAt(t)` poses, invokes `attach(ctx)`, forwards true acoustic intensity/centroid, and reports accurate multi-pass telemetry.

---

## Phase 3: User Story 1 — True 3D Orbital Riding, Synchronized Experience & Home-Screen Identity (Priority: P1) 🎯 MVP

**Goal**: Keep the viewer 100% centered over legible curving 3D orbital splines with active whole-track thermal/macro-event synchronization, v2 scenario identity, and home-screen icon art.

**Independent Test**: Run `tests/analyze.test.ts` and `npm run typecheck`, then launch The Solar Loom in a real browser and confirm zero off-track camera drift across curves/rolls, active thermal evolution and macro-events, truthful cumulative `#stats`, custom home-screen icon, and zero regression on Synthwave and Voxel.

### Tests for User Story 1

- [X] T008 [P] [US1] Add unit tests verifying `TimelineData.peakEnergyRms` and `TimelineData.spectralCentroidHz` accuracy across silent/soft/loud and low/high-frequency synthetic audio without changing normalized tracks in `tests/analyze.test.ts`

### Implementation for User Story 1

- [X] T009 [P] [US1] Update whole-track pre-analysis with calibrated 3-regime thermal ceiling (`0.05..0.28` RMS + spectral centroid warmth nudge) and envelopes per `data-model.md` Section 2 (`SolarLoomAnalysis.peakEnergyRms`, `SolarLoomAnalysis.spectralCentroidHz`, `SolarLoomAnalysis.intensityCeiling`, `SolarLoomAnalysis.percussiveIndex`, `SolarLoomAnalysis.macroEvents`, `SolarLoomAnalysis.section`, `SolarLoomAnalysis.mood`, `SolarLoomAnalysis.valley`, `SolarLoomAnalysis.buildup`, `SolarLoomAnalysis.starHeat`, `SolarLoomAnalysis.fluxEnvelope`, `SolarLoomAnalysis.climaxWeight`, `SolarLoomAnalysis.canyonWeight`, `SolarLoomAnalysis.climaxSpans`, `SolarLoomAnalysis.rollEvents`) in `src/scenarios/solar-loom/analysis.ts`
- [X] T010 [P] [US1] Tune 12-direction 3D spline node pacing (`stepDist` and curvature modulation) for clearly legible sweeping S-curves `80–450 m` ahead while strictly maintaining vestibular comfort limits (`ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`) and `>= 70%` fixed-star forward visibility in `src/scenarios/solar-loom/path.ts`
- [X] T011 [US1] Increment `solarLoomLogic.version` from `1` to `2`, calibrate `eyeHeight` (`2.0 m`), and update isolated per-group live parameters per `data-model.md` Section 4 (`SolarLoomParams.starCoronaPulse`, `SolarLoomParams.starProminenceWave`, `SolarLoomParams.ribbonFilamentWave`, `SolarLoomParams.ribbonRailSpark`, `SolarLoomParams.ringPlasmaAccent`, `SolarLoomParams.asteroidRimBoost`, `SolarLoomParams.blackHoleDiskEnergy`, `SolarLoomParams.cometTailGlow`, `SolarLoomParams.dustSparkle`, `SolarLoomParams.domeAmbientLift`) in `src/scenarios/solar-loom/logic.ts`
- [X] T012 [P] [US1] Add minimalist SVG icon (solar disc, tilted orbital ring, curved track ribbon) for `'solar-loom'` in `src/home/scenarioArt.tsx`
- [X] T013 [US1] Verify `npm run typecheck` passes with 0 errors and capture Checkpoint 1 browser screenshots confirming centered 3D track riding, active `attach()` choreography, and truthful `#stats` against `src/experience/controller/experience.ts`

**Checkpoint 1**: User Story 1 (MVP) complete — camera rides strictly on-track, `attach()` drives dynamic thermal/macro-event state, and `typecheck` is green.

---

## Phase 4: User Story 2 — Deep High-Contrast Cosmos, Detailed Living Star & Real-Occlusion God-Rays (Priority: P1)

**Goal**: Eliminate the milky blue wash, flat white star circle, and unoccluded foreground radial pinwheel by introducing velvet-black starry space, dust-absorbing multi-color nebulae, convective star granulation with 360° limb prominences, and 1/4-res alpha-occluded crepuscular sunbeams.

**Independent Test**: Capture live WebGL 2 screenshots across calm blue, golden cruise, and red-giant states and verify `45%–60%` clean dark space, zero caustic fog, legible boiling star granulation + prominences, and real foreground occlusion of sunbeams (`0` rays painted over the foreground track).

### Implementation for User Story 2

- [X] T014 [P] [US2] Rewrite `SKY_DOME_FRAG` (`G8`) using `sampler3D tNoise` (`noiseVolume.ts`), deep near-black `baseVoid` (`45%–60%` clean void), dual-color complementary dust-absorbing nebulae per thermal regime, pinpoint color-varied stars + 2 deterministic distant spiral galaxies, and `alpha = 0.0` sky-open marker in `src/scenarios/solar-loom/shaders.ts`
- [X] T015 [P] [US2] Rewrite `STAR_CORE_FRAG` (calibrated linear photosphere range preserving convective cells + dark pores + incandescent ridges via `tNoise`) and replace `STAR_ARCS` with `STAR_PROMINENCE_VERT`/`STAR_PROMINENCE_FRAG` (single-quad 360° eruptive solar prominences via polar `tNoise`, writing `alpha = 0.0`) in `src/scenarios/solar-loom/shaders.ts`
- [X] T016 [US2] Overhaul `SolarPost` replacing unoccluded `CORONA_FRAG` with 1/4-res 24-step IGN alpha-occluded crepuscular shafts (`SHAFT_FRAG`), 4-level selective bloom (`1/2 → 1/16`), subtle horizontal anamorphic solar flare, balanced ACES + vignette + IGN dither, adaptive MSAA (`samples: dpr <= 1.25 ? 4 : 0`), and automatic `HalfFloatType` → `UnsignedByteType` fallback in `src/scenarios/solar-loom/post.ts`
- [X] T017 [US2] Upload shared `64³` `THREE.Data3DTexture` (`buildCosmicNoiseVolume`), bind `tNoise` across scene materials, replace `arcsMesh` with a camera-aligned 1-quad prominence billboard, apply coherent regime star angular scaling (`6°–9°` calm blue → `16°–20°` gold → `26°–34°` crimson climax), pass flare/occlusion frame data to `SolarPost`, and dispose `tNoise` cleanly in `src/scenarios/solar-loom/scene.ts` (depends on T002, T014, T015, T016)
- [X] T018 [US2] Enforce `alpha = 1.0` occlusion output across all solid opaque world materials (rails, mega-rings, tori, spires, asteroids, crystals, black hole shadow) and partial occlusion on translucent glass in `src/scenarios/solar-loom/shaders.ts` (depends on T014, T015)
- [X] T019 [US2] Run Checkpoint 2 live browser screenshot verification confirming velvet-black space, multi-color absorptive nebulae, legible convective star + prominences, and foreground-occluded god-rays against `src/scenarios/solar-loom/shaders.ts` and `src/scenarios/solar-loom/post.ts`

**Checkpoint 2**: Deep high-contrast cosmos, boiling detailed star, and occluded crepuscular rays verified visually with ~6× lower sky fragment cost than alpha v1.

---

## Phase 5: User Story 3 — Continuous Reflective Glass Track, Monumental Ring Portals, Obsidian Tori & Megastructure Spires (Priority: P2)

**Goal**: Make the reflective glass track 100% continuous with analytical star/nebula reflections and regime surface artistry, replace the 35-ring 4-peg "slinky" with spaced portals of `3–5` smooth heavy mega-rings igniting with climax plasma lightning arcs, and add floating obsidian tori and towering vertical megastructure columns/spires.

**Independent Test**: Capture live screenshots on calm straightaways, golden curves, ring-portal passages, obsidian-torus sections, and climax electric dives confirming continuous track visibility, clear glass reflections, spaced `3–5` smooth mega-rings with zero pegs, plasma arcs in climaxes, and safe clearance outside `6.0 m`.

### Implementation for User Story 3

- [X] T020 [US3] Overhaul `buildSolarLoomSegment()` to generate always-continuous 19-vertex track extrusion (`SolarLoomSegment.ribbon.vertices`, `SolarLoomSegment.ribbon.spineFactor`, `SolarLoomSegment.ribbon.indices`), spaced curved edge brackets & eye-cleared track collar hoops (`SolarLoomSegment.hardware.matrices`, `SolarLoomSegment.hardware.meta`, `SolarLoomSegment.hardware.count`), spaced `3–5` mega-ring portals (`SolarLoomSegment.megaRings.matrices`, `SolarLoomSegment.megaRings.meta`, `SolarLoomSegment.megaRings.count`), asymmetric floating obsidian tori (`SolarLoomSegment.obsidianTori.matrices`, `SolarLoomSegment.obsidianTori.meta`, `SolarLoomSegment.obsidianTori.count`), and lateral vertical megastructure conduits/spires (`SolarLoomSegment.spires.matrices`, `SolarLoomSegment.spires.meta`, `SolarLoomSegment.spires.count`) per `data-model.md` Section 3 in `src/scenarios/solar-loom/geometry.ts` (depends on T009, T010)
- [X] T021 [P] [US3] Rewrite `RIBBON_VERT`/`RIBBON_FRAG` (`G2`: zero-pass analytical star+nebula reflections via `tNoise`, Schlick Fresnel translucency, shimmer-free `fwidth` regime micro-circuits / diagonal triangular glass-truss / smoked glass, elevated glowing dual rails, brushed dark metallic outer guardrails) and add `HARDWARE_VERT`/`HARDWARE_FRAG` (`G2b`) in `src/scenarios/solar-loom/shaders.ts`
- [X] T022 [P] [US3] Rewrite `RING_VERT`/`RING_FRAG` (`G3`: segmented dark-metal panels + wide inner glowing lining + procedural irregular white-gold climax plasma lightning arcs) and add `TORUS_VERT`/`TORUS_FRAG` (`G3b`: mirror-dark glossy obsidian with strong solar Fresnel) and `SPIRE_VERT`/`SPIRE_FRAG` (`G3c`: dark backlit vertical megastructure silhouettes) in `src/scenarios/solar-loom/shaders.ts`
- [X] T023 [US3] Rebuild `buildMegaRingGeometry()` (48 smooth radial segments, heavy beveled profile, zero stubby square pegs), add geometry builders for `G2b` hardware, `G3b` obsidian torus, and `G3c` vertical conduit/spire, manage their `InstancedMesh` pools in `addSegment()`/`removeSegment()`, and dispose all GPU resources cleanly in `src/scenarios/solar-loom/scene.ts` (depends on T020, T021, T022)
- [X] T024 [US3] Update `SolarLoomScene.update()` to drive `G2` climax spine narrowing, `G3` climax plasma lightning intensity, and isolated `SolarLoomParams` v2 uniforms with zero per-frame object allocations in `src/scenarios/solar-loom/scene.ts` (depends on T011, T023)
- [X] T025 [US3] Run Checkpoint 3 live browser screenshot verification confirming 100% continuous mirror-glass track, regime deck artistry, spaced `3–5` heavy mega-ring portals with plasma arcs, floating obsidian tori, and vertical megastructures slicing god-rays against `src/scenarios/solar-loom/scene.ts`

**Checkpoint 3**: Core foreground and midground architectural identity matches the 7 visual references without vanishing track or thin coiled hoops.

---

## Phase 6: User Story 4 — 3D Nebula Canyon Pillars, Backlit Asteroid Silhouettes, Relativistic Black Hole, Filamentous Comet & Kinetic Starfield (Priority: P2)

**Goal**: Deliver volumetric 3D-parallax nebula canyon pillars, near-black craggy backlit asteroid silhouettes (zero cartoon cyan veins!) with sparkling ice shards, a single-quad analytical double-arch relativistic Black Hole, a blazing turbulent cyan-to-violet Ionic Comet, faceted foreground crystal flecks, and peripheral climax speed streaks (`> 170 km/h`).

**Independent Test**: Capture live screenshots triggering all 4 macro-events and high-speed climax states, verifying canyon pillar dark cores + sun-lit rims, zero glowing veins on rocky asteroids, upper + lower lensed halo arches on the Black Hole, bright incandescent comet core + violet/cyan tail, and clean peripheral speed streaks.

### Implementation for User Story 4

- [X] T026 [US4] Extend `buildSolarLoomSegment()` to populate 3D-parallax nebula canyon pillar cards (`SolarLoomSegment.canyonPillars.matrices`, `SolarLoomSegment.canyonPillars.meta`, `SolarLoomSegment.canyonPillars.count`), power-law `1.8–50 m` backlit craggy rock boulders (`SolarLoomSegment.asteroids.matrices`, `SolarLoomSegment.asteroids.spin`, `SolarLoomSegment.asteroids.count`), and outer sparkling crystal shards (`SolarLoomSegment.crystals.matrices`, `SolarLoomSegment.crystals.spin`, `SolarLoomSegment.crystals.count`) strictly respecting `>= 10.0 m` surface clearance per `data-model.md` Section 3 in `src/scenarios/solar-loom/geometry.ts` (depends on T020)
- [X] T027 [P] [US4] Add `CANYON_PILLAR_VERT`/`CANYON_PILLAR_FRAG` (`G8b`: 2-tap sun-directional `tNoise` scattering for dark dust-absorbing cores and glowing emerald/violet/amber sun-lit rims with distance and grazing-angle fades) in `src/scenarios/solar-loom/shaders.ts`
- [X] T028 [P] [US4] Rewrite `ASTEROID_FRAG` (`G4a`: delete cartoon `iceVeins`, render deep near-black mineral silhouette with `tNoise.b` micro-roughness and sharp star-colored backlit rim light) and add `CRYSTAL_FRAG` (`G4b`: bright cool-white specular translucent-look faceted ice/quartz shards) in `src/scenarios/solar-loom/shaders.ts`
- [X] T029 [P] [US4] Replace `BH_HORIZON`/`BH_DISK` with single-quad analytical double-arch relativistic Black Hole shaders (`BH_QUAD_VERT`/`BH_QUAD_FRAG`: pitch-black shadow + `alpha = 1.0`, razor-thin photon ring, Doppler swirling equatorial disk, AND complete upper + lower gravitationally lensed halo arches) and overhaul `G6` Comet shaders (`COMET_CORE_FRAG`, `COMET_COMA_FRAG`, `COMET_TAIL_FRAG` with `tNoise` turbulent white-cyan → turquoise → violet-magenta plasma filaments) in `src/scenarios/solar-loom/shaders.ts`
- [X] T030 [P] [US4] Upgrade `DUST_FRAG` (`G7`: 15% rotated polygon SDF faceted crystal flecks + 85% luminous stardust motes) and add `STREAK_VERT`/`STREAK_FRAG` (`G7b`: peripheral radial climax speed streaks emerging cleanly above `170 km/h`) in `src/scenarios/solar-loom/shaders.ts`
- [X] T031 [US4] Wire `G8b` canyon pillar `InstancedMesh` pool, `G4a` multi-frequency displaced craggy boulder geometry + `G4b` sharp faceted crystal `InstancedMesh` pool, `G5` camera-aligned single-quad double-arch Black Hole billboard, `G6` incandescent irregular comet core + additive coma quad + 3-ribbon fan tail, and `G7b` `LineSegments` peripheral speed streaks (`200` radial segments) with full `dispose()` in `src/scenarios/solar-loom/scene.ts` (depends on T026, T027, T028, T029, T030)
- [X] T032 [US4] Run Checkpoint 4 live browser screenshot audit across all 4 portfolio keyframes and all 4 macro-events comparing side-by-side against all 7 images in `docs/briefs/` (calibrating shader/palette constants in `src/scenarios/solar-loom/shaders.ts` and `src/scenarios/solar-loom/analysis.ts` if any visual mismatch remains)

**Checkpoint 4**: All 8 visual groups and 4 macro-events match the 7 reference images in scenery, lighting, silhouettes, and effects.

---

## Phase 7: User Story 5 — Everyday-Hardware 60 FPS Smoothness, Determinism & Zero Regression (Priority: P3)

**Goal**: Lock in automated v2 invariants, verify `<= 32` draw calls / `<= 80k` triangles / `60 FPS` pacing and `UnsignedByteType` fallback, and guarantee zero regressions across the entire Sonora codebase.

**Independent Test**: Execute `npm run typecheck`, `npm test`, and `npm run build` with 0 errors, plus live 1080p telemetry and standard-precision fallback verification.

### Tests & Verification for User Story 5

- [X] T033 [P] [US5] Expand automated invariant suite covering `version === 2`, `buildCosmicNoiseVolume()` determinism, always-continuous `G2` ribbon stitching, spaced `3–5` mega-ring portals, strict `6.0 m` camera eye clearance across `G2b`/`G3`/`G3b`/`G3c`/`G4a`/`G4b`/`G5`/`G6`, calibrated 3-regime `starHeat` ceiling, stateless out-of-order reconstruction, and `SolarLoomParams` band isolation in `tests/solar-loom.test.ts`
- [X] T034 [US5] Run full mandatory automated verification gates (`npm run typecheck`, `npm test`, `npm run build`) verifying zero errors and 100% pass across Synthwave, Voxel, Audio, World, Dynamics, Backend, and Solar Loom v2 tests
- [X] T035 [US5] Verify cumulative 1080p `#stats` telemetry (`<= 32` draw calls, `<= 80k` triangles, zero console/GL errors) and verify automatic `UnsignedByteType` standard-precision fallback renders cleanly in `src/scenarios/solar-loom/post.ts`

**Checkpoint 5**: Performance, determinism, fallback, and regression gates verified green.

---

## Phase 8: Polish, Home-Screen Backdrop & Documentation Sync

**Purpose**: Complete user-facing home-screen polish and synchronize Sonora's authoritative project documentation.

- [X] T036 Capture a representative high-impact screenshot of the overhauled The Solar Loom into `src/home/img/solar-loom.webp` and wire it into `'solar-loom'` backdrops in `src/home/scenarioArt.tsx`
- [X] T037 [P] Update `docs/PRODUCT_SPEC.md` promoting **The Solar Loom** (`version: 2`) as Sonora's shipped 3rd scenario (replacing provisional `Cybernetic Corridor` status) while preserving `DECIDED`/`PROPOSED`/`OPEN` status discipline
- [X] T038 [P] Update `docs/TECHNICAL_ARCHITECTURE.md` documenting backward-compatible `TrackPath.poseAt?`, `ScenarioScene.attach?`, `TimelineData.peakEnergyRms`/`spectralCentroidHz`, multi-pass `renderer.info` telemetry reset, and The Solar Loom v2 architecture
- [X] T039 Run final `npm run typecheck`, `npm test`, `npm run build`, and final real-browser end-to-end check (Home Screen with icon + backdrop + live playback across regimes with 0 errors) per `specs/003-solar-loom-visual-overhaul/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Starts immediately (`T001`–`T002`).
- **Phase 2 (Foundational)**: Starts in parallel or after Setup (`T003`–`T007`); **BLOCKS** all user stories (`T008`+).
- **Phase 3 (US1 — P1 MVP)**: Depends on Phase 2 (`T003`–`T007`). Establishes on-track 3D riding, active `attach()`, calibrated `analysis.ts`, and `version: 2`.
- **Phase 4 (US2 — P1)**: Depends on `T002` (`noiseVolume.ts`) and Phase 3 (`US1` active `starHeat` + `attach()`). Delivers deep cosmos, legible star, and real-occlusion god-rays.
- **Phase 5 (US3 — P2)**: Depends on Phase 4 (`tNoise` + alpha occlusion contract). Delivers continuous mirror track, spaced mega-ring portals, obsidian tori, and megastructure spires.
- **Phase 6 (US4 — P2)**: Depends on Phase 5 (`geometry.ts` v2 base + `scene.ts` pool pattern). Delivers canyon pillars, backlit asteroids, double-arch black hole, filamentous comet, and kinetic streaks.
- **Phase 7 (US5 — P3)**: Depends on Phases 3–6 completion. Locks in automated v2 invariants, 1080p budget, and fallback verification.
- **Phase 8 (Polish)**: Depends on Phase 7 completion. Captures final `solar-loom.webp` backdrop and synchronizes `docs/`.

### Parallel Opportunities

- **Setup**: `T002` (`noiseVolume.ts`) runs cleanly in parallel with `T001`.
- **Foundational**: `T003` (`types.ts`) and `T004` (`timeline.ts`) run in parallel before `T005`–`T007`.
- **US1**: `T008` (`tests/analyze.test.ts`), `T009` (`analysis.ts`), `T010` (`path.ts`), and `T012` (`scenarioArt.tsx`) touch disjoint files and execute in parallel.
- **US2**: `T014` (`G8` sky) and `T015` (`G1` star + prominence) can be drafted alongside `T016` (`post.ts`).
- **US3**: `T021` (`G2`/`G2b` shaders) and `T022` (`G3`/`G3b`/`G3c` shaders) pair cleanly with `T020` (`geometry.ts`).
- **US4**: `T027`, `T028`, `T029`, `T030` (shader blocks) pair cleanly with `T026` (`geometry.ts`).
- **Polish**: `T037` (`docs/PRODUCT_SPEC.md`) and `T038` (`docs/TECHNICAL_ARCHITECTURE.md`) run in parallel.

### Parallel Example — User Story 1

```text
T008 [P] [US1] tests/analyze.test.ts        (shared analysis scalar unit tests)
T009 [P] [US1] src/scenarios/solar-loom/analysis.ts  (calibrated 3-regime curves)
T010 [P] [US1] src/scenarios/solar-loom/path.ts      (legible sweeping S-curves)
T012 [P] [US1] src/home/scenarioArt.tsx              (minimalist Solar Loom SVG icon)
```

---

## Implementation Strategy

1. **MVP First (Phases 1–3 / US1)**: Immediately fixes the 9 `typecheck` errors, off-track camera drift, frozen blue state, and broken `#stats` readout.
2. **Atmosphere & Optics Leap (Phase 4 / US2)**: Replaces the milky blue wash, flat white star, and unoccluded foreground pinwheel with velvet space, boiling convective star, and 1/4-res alpha-occluded god-rays (~6× lighter sky shader!).
3. **Foreground Architecture Leap (Phase 5 / US3)**: Replaces disappearing track and 35-ring "slinky" with continuous reflective glass track, spaced `3–5` heavy mega-ring portals + plasma arcs, obsidian tori, and towering vertical spires.
4. **Astrophysical Landmarks Leap (Phase 6 / US4)**: Upgrades canyon nebula pillars, backlit asteroid silhouettes (zero cyan veins), single-quad double-arch relativistic Black Hole, filamentous cyan-to-violet Comet, and climax speed streaks.
5. **Lock-In & Portfolio Finish (Phases 7–8 / US5 + Polish)**: Automated invariants, modest-GPU 1080p telemetry + fallback check, real `solar-loom.webp` backdrop, and synchronized docs.
