---

description: "Executable task list for The Solar Loom v4 visual realism, celestial physics, and climax composition refinements"
---

# Tasks: The Solar Loom — Visual Realism, Celestial Physics & Climax Composition Refinements (v4)

**Input**: Design documents from `specs/004-solar-loom-visual-refinements/`  
**Prerequisites**: `plan.md`, `spec.md` (with Clarifications Session `2026-12-02`), `research.md`, `data-model.md`, `contracts/scenario-interfaces.md`, `quickstart.md`

**Tests**: Automated pure-module invariant tests (`tests/solar-loom.test.ts` via `node --test`) ARE required per Sonora Constitution Principle VII and `spec.md` (`SC-001`–`SC-007`, `FR-013`, `FR-014`).

**Organization**: Tasks are grouped by user story (`US1`–`US5`) in priority order to enable independent implementation and verification of each slice. All production changes remain strictly encapsulated inside `src/scenarios/solar-loom/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same phase)
- **[Story]**: User story mapping (`[US1]`–`[US5]`) for user story phases only
- Exact file paths are included in every task description; constrained fields cite `data-model.md` via exact `Entity.field` identifiers

## Path Conventions

- **Scenario pure modules (Worker- & Node-safe)**: `src/scenarios/solar-loom/logic.ts`, `analysis.ts`, `geometry.ts` (`path.ts` and `noiseVolume.ts` unchanged)
- **Scenario Three.js / WebGL 2 modules**: `src/scenarios/solar-loom/shaders.ts`, `post.ts`, `scene.ts`
- **Automated unit tests**: `tests/solar-loom.test.ts`
- **Official documentation**: `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Verify the existing v3 baseline compiles and passes all tests before introducing v4 changes.

- [X] T001 Verify clean v3 baseline by running `npm run typecheck`, `npm test`, and `npm run build` against existing `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts` (confirming `0` pre-existing failures)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared v4 scenario versioning and multi-pass post-processing contract updates required before implementing user stories.

**⚠️ CRITICAL**: No user story work should begin until this phase is complete.

- [X] T002 Bump `solarLoomLogic.version` from `3` to `4` in `src/scenarios/solar-loom/logic.ts` per `contracts/scenario-interfaces.md` §1.1 (`FR-013`) while preserving `config` and strict `G1..G8` band isolation in `interpret()`
- [X] T003 Extend `SolarPostFrame` and `SolarPost.render()` in `src/scenarios/solar-loom/post.ts` to synchronize shared depth/camera uniforms across `SolarPostFrame.volumetricMaterials` when `SolarPostFrame.nebulaScene` is active, apply `SolarPostFrame.solarDimming` to shafts/corona (`data-model.md` §4.2), and widen smooth radial `onScreen` falloff for `SHAFT_FRAG` and `FINAL_FRAG` across full `360°` axial roll (`FR-002`, `contracts/scenario-interfaces.md` §2.1)

**Checkpoint**: Foundation ready — `version: 4` and extended `SolarPost` pipeline support all downstream user stories.

---

## Phase 3: User Story 1 - Physically Realistic Celestial Rotation & Uncluttered Climax Composition (Priority: P1) 🎯 MVP

**Goal**: Deliver exact 1:1 physical celestial rotation during banked turns and `360°` corkscrew rolls (preserving `>= 8.0 s` corkscrew pacing) alongside climax-only compositional hero budgeting and `±45 m` mega-ring portal breathing zones without modifying calm or moderate stretches.

**Independent Test**: Play a dynamic track with a `360°` corkscrew and high-intensity climaxes and run US1 invariant tests — verifying `0°` artificial celestial roll slip (`CELESTIAL_ROLL_COUPLING === 1`), smooth solar shafts/flare across `360°` roll, clean `±45 m` breathing zones around every mega-ring portal, at most two complementary hero groups per intense passage, crisp non-clipping mega-ring bevels (`3–4` rings spaced `31 m`), peak asteroids `<= 32 m`, and untouched calm/moderate stretches.

### Implementation for User Story 1

- [X] T004 [US1] Define `CLIMAX_FOCUS`, populate `SolarLoomAnalysis.climaxFocus`, and export pure `sampleClimaxFocus()` in `src/scenarios/solar-loom/analysis.ts` citing `data-model.md` §1.1 (`SolarLoomAnalysis.climaxFocus`)
- [X] T005 [US1] Pre-compute deterministic `PortalInterval` spans (`PortalInterval.portalIndex`, `PortalInterval.startD`, `PortalInterval.endD`, `PortalInterval.inClimax`, `PortalInterval.ringCount`, `PortalInterval.ringSpacingM` per `data-model.md` §3.1) and enforce the `PORTAL_EXCLUSION_MARGIN` breathing zone and `climaxFocus` hero-group budgeting across `SolarLoomSegment.hardware`, `SolarLoomSegment.megaRings`, `SolarLoomSegment.obsidianTori`, `SolarLoomSegment.spires`, `SolarLoomSegment.canyonPillars`, and `SolarLoomSegment.asteroids` (`data-model.md` §§3.1, 3.3, `contracts/scenario-interfaces.md` §1.3; narrowing peak asteroid diameter to `ASTEROID_MAX_DIAMETER = 32.0` m and slot spacing to `12.5 m`) in `src/scenarios/solar-loom/geometry.ts`
- [X] T006 [P] [US1] Recalibrate `RING_FRAG` `neonPower` (`0.95 + 0.80 * uFluxGlow + 0.35 * uRingAccent`) and inner bloom spill in `src/scenarios/solar-loom/shaders.ts` so dark titanium bevels and sunlit inner barrels stay distinct during climax portals (`FR-012`)
- [X] T007 [US1] Remove `MAX_CELESTIAL_ROLL_RAD` decoupling (`tmpRollQuat`, `tmpInvRollQuat`), export `CELESTIAL_ROLL_COUPLING = 1.0`, lock `SolarPostFrame.celestialCamera` 1:1 to `camera` for `SolarPostFrame.celestialScene`, and unify `uStarDirWorld === uStarDirCelestial` (`SolarPostFrame.starDir` per `data-model.md` §4.2, `contracts/scenario-interfaces.md` §2.2) in `src/scenarios/solar-loom/scene.ts`

### Invariant Tests for User Story 1

- [X] T008 [US1] Update and add pure invariant tests in `tests/solar-loom.test.ts` covering `SC-001` (replace `MAX_CELESTIAL_ROLL_RAD` check with `CELESTIAL_ROLL_COUPLING === 1` and verify `>= 8.0 s` corkscrew pacing preserved) and `SC-006` (verify `±45 m` portal exclusion of collars, tori, close spires, and large/central asteroids, climax hero budgeting, climax `3–4` rings at `31 m`, peak asteroids `<= 32 m`, and calm/moderate preservation)

**Checkpoint**: User Story 1 (MVP) is complete and independently verifiable via `npm test` and live corkscrew/climax inspection.

---

## Phase 4: User Story 2 - Natural Filamentous Comet & Concise 3D Fly-By Black Hole (Priority: P1)

**Goal**: Replace the crossed-plane close comet with a natural 4-part 3D volumetric raymarched comet (sculpted day/night nucleus, parabolic coma, straight cyan ion tail, curved silver-violet dust tail, sparkling micro-debris) at `600–950 m` clearance, and convert the Relativistic Black Hole into a concise `14–26 s` deep-space 3D orbital fly-by laterally opposite the star that physically approaches and passes behind the viewer.

**Independent Test**: Run US2 invariant tests and inspect tracks activating `ionic-comet` and `kerr-black-hole` — confirming natural comet anatomy, translucent star visibility through tails, exact foreground depth occlusion, `>= 580 m` (`600–950 m`) clearance from all angles, and concise `14–26 s` 3D Black Hole fly-by opposite the star (`>= 360 m` path clearance, `<= 1,850 m` approach, foreground occlusion, gentle solar dimming, and clean lensing shutoff upon exit).

### Implementation for User Story 2

- [X] T009 [US2] Tighten `kerr-black-hole` window bounds (`MacroEventPlacement.startS`, `MacroEventPlacement.endS`, `MacroEventPlacement.anchorTimeS` per `data-model.md` §1.3), implement pure `computeBlackHoleFlyby()` returning `BlackHoleFlybySpec` (`BlackHoleFlybySpec.wx`, `BlackHoleFlybySpec.wy`, `BlackHoleFlybySpec.wz`, `BlackHoleFlybySpec.shadowRadiusM`, `BlackHoleFlybySpec.outerDiskRadiusM`, `BlackHoleFlybySpec.flankSide`, `BlackHoleFlybySpec.minTrackClearanceM`, `BlackHoleFlybySpec.approachDirX`, `BlackHoleFlybySpec.approachDirY`, `BlackHoleFlybySpec.approachDirZ` per `data-model.md` §2.1), and implement pure stateless `evaluateCometFlyby()` returning `CometFlybyState` (`CometFlybyState.visible`, `CometFlybyState.visibility`, `CometFlybyState.wx`, `CometFlybyState.wy`, `CometFlybyState.wz`, `CometFlybyState.ionDirX`, `CometFlybyState.ionDirY`, `CometFlybyState.ionDirZ`, `CometFlybyState.dustCurveX`, `CometFlybyState.dustCurveY`, `CometFlybyState.dustCurveZ`, `CometFlybyState.camDistanceM` per `data-model.md` §2.2) in `src/scenarios/solar-loom/analysis.ts`
- [X] T010 [P] [US2] Author `COMET_VOL_VERT` / `COMET_VOL_FRAG` (10–12 step 3D raymarched parabolic bow-shock coma + straight cyan filamentous ion tail + curved translucent silver-violet dust tail clamped against `tDepth`), `COMET_DEBRIS_VERT` / `COMET_DEBRIS_FRAG`, upgrade `COMET_CORE_FRAG` (day/night sunlit relief + capped `<= 1.65 HDR` sublimation vents), and adapt `BH_QUAD_VERT` / `BH_QUAD_FRAG` for 3D world-space ray-anchored rendering in `src/scenarios/solar-loom/shaders.ts`
- [X] T011 [US2] Replace legacy crossed-plane comet meshes in `src/scenarios/solar-loom/scene.ts` with subdivided craggy rocky-icy nucleus + `128` micro-debris `Points` in `worldScene` and a `BackSide` volumetric bounding box in `nebulaScene` driven by `evaluateCometFlyby()`; move `G5` Black Hole into `worldScene` (`depthTest: true`, `depthWrite: false`, `NORMAL_PRESERVE_ALPHA`, `renderOrder: 1`) positioned by `computeBlackHoleFlyby()` with main-camera `updateBlackHoleScreen(camera)` updating `SolarPostFrame.bhScreen`, `SolarPostFrame.solarDimming`, `SolarPostFrame.flareStrength`, `SolarPostFrame.nebulaScene`, and `SolarPostFrame.volumetricMaterials` (`data-model.md` §4.2, `contracts/scenario-interfaces.md` §§2.1, 2.3)

### Invariant Tests for User Story 2

- [X] T012 [US2] Add pure invariant tests in `tests/solar-loom.test.ts` verifying `SC-002` (`evaluateCometFlyby()` clearance `>= 580 m`, orthogonal `ionDir`/`dustCurve` alignment, stateless out-of-order reconstruction) and `SC-003` (`kerr-black-hole` duration `14–26 s` / `<= 18%` of full-length tracks, `computeBlackHoleFlyby()` opposite-star `flankSide`, `minTrackClearanceM >= 360 m`, entry distance `<= 1,850 m`, and physical pass-by exit by `endS`)

**Checkpoint**: User Stories 1 and 2 are both independently functional and verified — core celestial physics, climax clarity, natural comet, and 3D fly-by black hole are complete.

---

## Phase 5: User Story 3 - Thermally Coherent Ice Crystals Exclusive to Calm, Cool Passages (Priority: P2)

**Goal**: Ensure both 3D faceted ice crystals (`G4b`) and near-viewer micro-crystal dust flecks (`G7`) appear exclusively in calm, cool passages (including completely silent and ambient tracks without `asteroid-belt`, per `Q3 = Option B`), moderately intensified in cool stretches and completely absent in warm/hot passages.

**Independent Test**: Run US3 invariant tests and play silent, calm ambient, and hot dynamic tracks — confirming zero 3D ice crystals and zero icy blue-white flecks in hot stretches, and noticeable balanced ice presence in cool and silent stretches with `>= 10.0 m` clearance.

### Implementation for User Story 3

- [X] T013 [US3] Decouple `G4b` (`SolarLoomSegment.crystals` per `data-model.md` §§3.2–3.3) from `asteroid-belt` in `src/scenarios/solar-loom/geometry.ts`, implementing its own deterministic slot loop (`CRYSTAL_SLOT_SPACING`, `CRYSTAL_HEAT_CUTOFF`, `CRYSTAL_CLIMAX_CUTOFF`, `CRYSTAL_SILENT_COLD_WEIGHT` per `data-model.md` §3.2) active on all tracks including silent tracks with moderately increased cool presence, strict `>= 10.0 m` surface clearance, and strict `0` output in hot/climax stretches
- [X] T014 [P] [US3] Update `CRYSTAL_FRAG`, `DUST_VERT`, and `DUST_FRAG` in `src/scenarios/solar-loom/shaders.ts` to take `uStarHeat`, boosting cool icy micro-crystal share (`~15% → ~28%`) when cool and smoothly morphing all icy diamonds into warm soft golden-amber stardust above the warm transition (`FR-008`)
- [X] T015 [US3] Increase `CRYSTAL_CAPACITY` (`160 → 224`) and bind `this.uStarHeat` uniform to `crysMat` and `dustMat` in `src/scenarios/solar-loom/scene.ts`

### Invariant Tests for User Story 3

- [X] T016 [US3] Update and add `G4b` thermal-exclusivity invariant tests in `tests/solar-loom.test.ts` covering `SC-004` (`0` crystals in hot segments `starHeat >= 0.42`, positive crystals with `>= 10.0 m` clearance and `0` seam duplicates in calm tracks without `asteroid-belt` and in completely silent tracks)

**Checkpoint**: User Story 3 is complete — thermal coherence across 3D crystals and near-viewer stardust is enforced across silent, calm, and intense tracks.

---

## Phase 6: User Story 4 - Realistic Deep-Space Nebulae & Dynamic Rhythm-Synced Background Galaxies (Priority: P2)

**Goal**: Replace oversized liquid-mixing background nebulae with a deterministic one-time GPU-baked physical-channel nebula cubemap (`20%–35%` restrained sky coverage, dark sculpted dust pillars + crisp star-lit ionization rims, dynamic thermal recoloring, full-res stars) and introduce `4–7` enlarged detailed spiral galaxies rotating forward in sync with musical rhythm via a stateless cumulative phase curve.

**Independent Test**: Run US4 invariant tests and inspect `360°` sky captures across blue/gold/crimson regimes and full-song playback — verifying `65%–80%` dark starry space, sculpted dust-pillar and ionization-rim nebulae (zero liquid-mixing swirls), enlarged spiral galaxies (`5.5°–9.5°` radius) smoothly rotating forward with musical beats, and staggered progression of `4–7` galaxies (`1–2` visible at once) well cleared from star and black hole.

### Implementation for User Story 4

- [X] T017 [US4] Implement deterministic staggered galaxy schedule (`SolarLoomAnalysis.galaxies` populating `BackgroundGalaxySpec.id`, `BackgroundGalaxySpec.startS`, `BackgroundGalaxySpec.endS`, `BackgroundGalaxySpec.fadeInS`, `BackgroundGalaxySpec.fadeOutS`, `BackgroundGalaxySpec.dirX`, `BackgroundGalaxySpec.dirY`, `BackgroundGalaxySpec.dirZ`, `BackgroundGalaxySpec.driftX`, `BackgroundGalaxySpec.driftY`, `BackgroundGalaxySpec.driftZ`, `BackgroundGalaxySpec.angularRadiusRad`, `BackgroundGalaxySpec.tiltAspect`, `BackgroundGalaxySpec.orientationRad`, `BackgroundGalaxySpec.armCount`, `BackgroundGalaxySpec.spinDirection`, `BackgroundGalaxySpec.paletteVariant`, `BackgroundGalaxySpec.seedPhase` per `data-model.md` §1.2) and monotonic pre-integrated `SolarLoomAnalysis.galaxySpinPhase` (`data-model.md` §1.2) in `src/scenarios/solar-loom/analysis.ts`
- [X] T018 [P] [US4] Author `NEBULA_BAKE_VERT` / `NEBULA_BAKE_FRAG` encoding `NebulaPhysicalChannels.R`, `NebulaPhysicalChannels.G`, `NebulaPhysicalChannels.B`, and `NebulaPhysicalChannels.A` (`data-model.md` §4.1) via 12-step ridged multifractal + Worley dust + Beer-Lambert ionization fronts; refactor `SKY_DOME_FRAG` to perform a single `textureCube(tNebulaCube, gDir)` lookup with dynamic thermal recoloring and sharp full-res stars (removing legacy `distantGalaxy()`); and author `GALAXY_VERT` / `GALAXY_FRAG` (logarithmic spiral arms, dark dust lanes, warm bulge, H-II knots, rhythm spin) in `src/scenarios/solar-loom/shaders.ts`
- [X] T019 [US4] Implement one-time GPU bake into `THREE.WebGLCubeRenderTarget(512)` using `THREE.CubeCamera` on the first `render()` (during `Experience.prepare()`) with immediate temporary bake-object disposal and persistent disposal in `dispose()`, and mount the `3`-quad additive-preserve-alpha celestial galaxy pool in `celestialScene` driven by `analysis.galaxies` and `sampleCurve(analysis.galaxySpinPhase, ...)` with gentle BH contrast attenuation (`contracts/scenario-interfaces.md` §§2.1, 2.3) in `src/scenarios/solar-loom/scene.ts`

### Invariant Tests for User Story 4

- [X] T020 [US4] Add pure invariant tests in `tests/solar-loom.test.ts` verifying `SC-005` (`4–7` galaxies on full-length tracks, `2–3` on short `< 30 s` tracks, `2` on silent tracks, concurrent visibility bounds, `5.5°–9.5°` radius, `>= 28°` star and `>= 32°` BH approach clearance, strictly monotonic non-decreasing `galaxySpinPhase` accelerating on rhythmic drive, and stateless out-of-order angle reconstruction)

**Checkpoint**: User Story 4 is complete — all 7 visual refinements are implemented and individually validated.

---

## Phase 7: User Story 5 - Deterministic Reproducibility, Everyday-Hardware Smoothness & Zero Regression (Priority: P3)

**Goal**: Lock in scenario version `4` bit-exact determinism across all new fields, verify strict GPU disposal hygiene and zero leakage outside `src/scenarios/solar-loom/`, and pass all mandatory automated verification gates across all three Sonora scenarios.

**Independent Test**: Run `npm run typecheck`, `npm test`, and `npm run build` confirming `0` errors/failures across all Solar Loom v4, Synthwave Dimension, Voxel Dreamscape, audio, timeline, and backend suites, and verify clean disposal audit.

### Implementation & Verification for User Story 5

- [X] T021 [US5] Update scenario version assertion (`3 → 4`) and expand arbitrary-time stateless reconstruction (`t = 100 → 15 → 100`) and byte-exact reproducibility tests across all v4 outputs (`climaxFocus`, `galaxies`, `galaxySpinPhase`, `computeBlackHoleFlyby`, `evaluateCometFlyby`, `crystals`, `megaRings`, `asteroids`) in `tests/solar-loom.test.ts` (`SC-007`)
- [X] T022 [US5] Audit every GPU resource allocation and `.dispose()` path in `src/scenarios/solar-loom/scene.ts` and `src/scenarios/solar-loom/post.ts` (including immediate post-bake disposal, `nebulaCubeTarget`, `galaxyGeo`/`galaxyMats`, `cometVolGeo`/`Mat`, `cometDebrisGeo`/`Mat`, and `bhGeo`/`Mat`) and confirm zero unintended edits outside `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts` (`contracts/scenario-interfaces.md` §§2.3, 3)
- [X] T023 [US5] Run full mandatory verification gates (`npm run typecheck`, `npm test`, `npm run build`) per `specs/004-solar-loom-visual-refinements/quickstart.md` §§2–3 and confirm `0` errors across all test suites (`SC-007`)

**Checkpoint**: All 5 user stories pass automated typecheck, invariant test suites, and production build with zero regressions.

---

## Phase 8: Polish, Documentation Synchronization & Live Visual Validation

**Purpose**: Synchronize Sonora's official product and technical documentation with *The Solar Loom v4* and execute live browser WebGL 2 visual validation.

- [X] T024 [P] Update `docs/PRODUCT_SPEC.md` (Sections 2.4 and 3.2) to record *The Solar Loom* `version: 4` behaviors (1:1 physical celestial rotation superseding v3 `±15°` roll decoupling, concise 3D fly-by Black Hole, mid-far volumetric comet, cool-exclusive ice including silence, fixed-structure dark-dust/ionization nebulae, larger rhythm-synced progressing galaxies, and climax-only de-cluttering) preserving `DECIDED`/`PROPOSED`/`OPEN` labels
- [X] T025 [P] Update `docs/TECHNICAL_ARCHITECTURE.md` (Section 9.2) to document *The Solar Loom* `version: 4` architecture (one-time GPU physical-channel nebula cubemap bake, Stage 1b 3D BH fly-by, Stage 2 volumetric comet, galaxy quad pool & `galaxySpinPhase`, `climaxFocus` + `±45 m` portal exclusion, cool-exclusive `G4b` + thermal `G7`, and 1:1 `celestialCamera`) preserving status conventions
- [ ] T026 Execute the live browser WebGL 2 visual verification checklist across silent/calm, dynamic corkscrew/climax, and percussive/sub-bass tracks (plus Synthwave Dimension and Voxel Dreamscape regression checks) per `specs/004-solar-loom-visual-refinements/quickstart.md` §4 and record verification outcomes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup — `T001`)**: No dependencies — start immediately.
- **Phase 2 (Foundational — `T002`, `T003`)**: Depends on `T001`; BLOCKS all user stories (`T002` bumps version `3 → 4`; `T003` prepares `SolarPostFrame` contract for US1 & US2).
- **Phase 3 (US1 — P1 MVP — `T004`–`T008`)**: Depends on Phase 2. `T005` depends on `T004`; `T006` runs in parallel with `T004`/`T005`; `T007` integrates scene 1:1 roll; `T008` verifies US1 invariants.
- **Phase 4 (US2 — P1 — `T009`–`T012`)**: Depends on Phase 2 (and coordinates cleanly after `T004`/`T007` on shared files `analysis.ts`/`scene.ts`). `T010` runs in parallel with `T009`; `T011` depends on `T003`, `T009`, `T010`; `T012` verifies US2 invariants.
- **Phase 5 (US3 — P2 — `T013`–`T016`)**: Depends on Phase 2 (edits `geometry.ts` after `T005`). `T014` runs in parallel with `T013`; `T015` depends on `T014`; `T016` verifies US3 invariants.
- **Phase 6 (US4 — P2 — `T017`–`T020`)**: Depends on Phase 2 (and uses `computeBlackHoleFlyby()` approach bearing from `T009` for `>= 32°` BH galaxy clearance). `T018` runs in parallel with `T017`; `T019` depends on `T017`, `T018`; `T020` verifies US4 invariants.
- **Phase 7 (US5 — P3 — `T021`–`T023`)**: Depends on completion of US1–US4 (`T008`, `T012`, `T016`, `T020`).
- **Phase 8 (Polish — `T024`–`T026`)**: Depends on `T023`; `T024` and `T025` run in parallel; `T026` runs final live GPU validation.

### Parallel Opportunities

- **Within US1**: `T006` (`shaders.ts`) in parallel with `T004` (`analysis.ts`) → `T005` (`geometry.ts`).
- **Within US2**: `T010` (`shaders.ts`) in parallel with `T009` (`analysis.ts`).
- **Within US3**: `T014` (`shaders.ts`) in parallel with `T013` (`geometry.ts`).
- **Within US4**: `T018` (`shaders.ts`) in parallel with `T017` (`analysis.ts`).
- **Within Phase 8**: `T024` (`docs/PRODUCT_SPEC.md`) in parallel with `T025` (`docs/TECHNICAL_ARCHITECTURE.md`).

---

## Parallel Example: User Story 2

```text
# Execute pure fly-by math and GLSL shader authoring in parallel (different files):
Task T009 [US2]: Implement concise BH window, computeBlackHoleFlyby(), and evaluateCometFlyby() in src/scenarios/solar-loom/analysis.ts
Task T010 [P] [US2]: Author COMET_VOL_VERT/FRAG, COMET_DEBRIS_VERT/FRAG, upgraded COMET_CORE_FRAG, and 3D BH_QUAD_VERT/FRAG in src/scenarios/solar-loom/shaders.ts

# Once both complete, integrate into scene and verify invariants:
Task T011 [US2]: Wire volumetric comet + 3D fly-by Black Hole into src/scenarios/solar-loom/scene.ts
Task T012 [US2]: Add SC-002 and SC-003 invariant tests in tests/solar-loom.test.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (`T001`) + Phase 2 (`T002`–`T003`).
2. Complete Phase 3 (`T004`–`T008`) — delivers 1:1 physical celestial rotation during corkscrews and clean, uncluttered climax mega-ring portals immediately.
3. **STOP and VALIDATE**: Run `npm run typecheck` and `npm test` to prove US1 invariants pass before layering US2–US4.

### Incremental Delivery (Recommended Full v4 Package)

1. **Setup + Foundation** (`T001`–`T003`) → `version: 4` & multi-pass volumetric/solar-dimming `SolarPost`.
2. **US1 (P1)** (`T004`–`T008`) → 1:1 celestial roll + climax composition budget & portal breathing zones.
3. **US2 (P1)** (`T009`–`T012`) → Volumetric 3D comet (`600–950 m`) + concise 3D fly-by Black Hole (`14–26 s`).
4. **US3 (P2)** (`T013`–`T016`) → Cool-exclusive ice crystals (including silence) + thermal stardust morph.
5. **US4 (P2)** (`T017`–`T020`) → One-time GPU physical-channel nebula cubemap + rhythm-synced progressing galaxies.
6. **US5 (P3) + Polish** (`T021`–`T026`) → Full determinism & disposal audit, mandatory quality gates, docs sync, and live GPU inspection.
