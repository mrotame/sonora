# Tasks: The Solar Loom — Smooth Cratered Asteroids, Beat-Synced Tunnel Discs & Persistent Realistic Galaxies (v7)

**Input**: Design documents from `specs/007-solar-loom-realism-rhythm/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/scenario-interfaces.md`, `quickstart.md`  
**Tests**: Included per Sonora Constitution Principle VII (invariant-driven pure Node tests in `tests/solar-loom.test.ts` + cross-scenario regression gates).

**Organization**: Tasks are grouped by user story (`US1`–`US5`) to enable independent implementation, verification, and incremental delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to a specific user story (`[US1]`–`[US5]`; omitted in Setup, Foundational, and Polish phases)
- Every task includes exact repository-relative file paths

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Confirm clean pre-change build/test baseline before modifying `src/scenarios/solar-loom/`.

- [X] T001 Verify clean v6 baseline by running `npm run typecheck` and `npm test` covering `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Scenario version increment and shared 3D noise mipmap foundation required before story work begins.

**⚠️ CRITICAL**: Complete before starting User Stories 1–5.

- [X] T002 Bump `solarLoomLogic.version` from `6` to `7` per `contracts/scenario-interfaces.md` §1.4 in `src/scenarios/solar-loom/logic.ts`
- [X] T003 [P] Enable verified `three@0.187.0` hardware 3D mipmaps on `noiseTex` (`SolarLoomScene.noiseTex.generateMipmaps`, `SolarLoomScene.noiseTex.minFilter` per `data-model.md` §1.4) in `src/scenarios/solar-loom/scene.ts`, and verify existing `tNoise` raymarch loops remain derivative-safe in `src/scenarios/solar-loom/shaders.ts`

**Checkpoint**: Version `7` and mipmapped `noiseTex` foundation ready — User Stories 1–3 can begin.

---

## Phase 3: User Story 1 — Beat-Synchronized Track-Encircling Tunnel Discs (Priority: P1) 🎯 MVP

**Goal**: Replace fixed-meter portal rings and fixed-20 m secondary collar hoops in Dedicated Ring Stretches with a continuous, steady always-lit corridor of track-encircling tunnel discs whose 3D screen-edge exit locks onto scenario-isolated bass/kick beats across `60–240 km/h`, `62°–139°` FOV, and 3D curves/rolls.

**Independent Test**: Run `INV-15` in `tests/solar-loom.test.ts` against synthetic `96`/`128`/`150` BPM kick tracks, dynamic curved tracks, and beatless/silent tracks, verifying `<= 50 ms` frustum-exit beat alignment, `>= 16.0 m` physical spacing, beatless fallback, `0` secondary collar hoops in `ZONE_RINGS`, `< 1e-6 m` near/far parity, `>= 10` floating rings outside the tunnel shell, and zero edits to `src/scenarios/voxel/`.

- [X] T004 [P] [US1] Implement scenario-isolated bass/kick beat tracker `detectSolarLoomBassBeats()` populating `SolarLoomBeatGrid.beats`, `SolarLoomBeatGrid.strengths`, `SolarLoomBeatGrid.bpm`, `SolarLoomBeatGrid.periodS`, and `SolarLoomBeatGrid.confidence` (per `data-model.md` §1.1, WeakMap-memoized with fallback to `detectSolarLoomBeats()`) in `src/scenarios/solar-loom/beats.ts`
- [X] T005 [US1] Wire `SolarLoomAnalysis.bassBeats` (per `data-model.md` §1.1) into `analyzeSolarLoom()` in `src/scenarios/solar-loom/analysis.ts` (depends on T004)
- [X] T006 [US1] Implement `ringExitTime()` 3D curved-highway frustum-exit bisection solver and WeakMap-memoized `computeTunnelRingPlacements()` emitting `TunnelRingPlacement.ringIndex`, `TunnelRingPlacement.spanIndex`, `TunnelRingPlacement.distanceM`, `TunnelRingPlacement.passTimeS`, `TunnelRingPlacement.exitTimeS`, `TunnelRingPlacement.beatTimeS`, and `TunnelRingPlacement.inClimax` (per `data-model.md` §1.2 and `contracts/scenario-interfaces.md` §1.2), wire `emitMegaRingsForRange()` for bit-exact near/far parity, retire `G2b` `kind = 1` collar hoops in `ZONE_RINGS`, and maintain `computeFloatingToriPlacements()` radial clearance outside the continuous tunnel shell in `src/scenarios/solar-loom/geometry.ts` (depends on T005)
- [X] T007 [P] [US1] Enforce steady always-lit tunnel disc illumination (calm distance attenuation, zero beat strobing per `contracts/scenario-interfaces.md` §2.2) in `RING_FRAG` and `FAR_RING_FRAG` in `src/scenarios/solar-loom/shaders.ts`
- [X] T008 [US1] Raise `RING_CAPACITY` (`96 → 192`) and `FAR_RING_CAPACITY` (`160 → 320`) per `contracts/scenario-interfaces.md` §2.2 in `src/scenarios/solar-loom/scene.ts` (depends on T006, T007)
- [X] T009 [US1] Add `INV-15` tunnel bass-beat frustum-exit alignment, anti-crowding spacing, beatless fallback, retired collar-hoop, floating-ring clearance, and near/far parity tests (updating legacy `seg.megaRings.count <= 5` check) in `tests/solar-loom.test.ts` (depends on T006, T008)

**Checkpoint**: User Story 1 is complete and independently verifiable as an MVP increment.

---

## Phase 4: User Story 2 — Clean, Grain-Free Cratered Asteroid Surfaces (Priority: P1)

**Goal**: Eliminate blocky `2×2` pixel graininess, `1/R` small-rock normal explosion, silhouette salt-and-pepper checkerboarding, shadowed ice crater dot rings, and mid-range surface shimmer across basaltic, volcanic fire, and glacial ice asteroids while preserving exact sculpted meshes and `[1.8..32.0 m]` sizes.

**Independent Test**: Run updated `T012` shader/texture contract assertions in `tests/solar-loom.test.ts` verifying analytical crater normals, scale-invariant `vObjToWorldN`, continuous normal clamping, geometric shadow gating, pre-`discard` `facetN`, and 3D mipmaps on `noiseTex`, followed by live GPU inspection across small (`~2 m`) and large (`~30 m`) rock/fire/ice asteroids.

- [X] T010 [US2] Add unit-scale-normalized `ASTEROID_VERT.vObjToWorldN` (per `data-model.md` §1.4), replace `perturbCraterNormal` (`dFdx`/`dFdy`) in `ASTEROID_FRAG` with `C¹`-smooth analytical `evalCratersAnalytical()`, project micro-bump tangent to `baseN` with distance and silhouette damping, replace binary `dot(n, v) < 0` snap with continuous normal projection, gate specular/Fresnel via geometric `geoSunGate` across `< 380 m`, `>= 380 m` LOD, and `FAR_ASTEROID_FRAG`, replace lava `dFdx(worley)` bevel analytically, and move `facetN` strictly before all `discard` statements in `src/scenarios/solar-loom/shaders.ts` (depends on T003)
- [X] T011 [US2] Update `T012` asteroid shader and `noiseTex` mipmap contract assertions in `tests/solar-loom.test.ts` (depends on T010)

**Checkpoint**: User Story 2 is complete and independently verifiable.

---

## Phase 5: User Story 3 — Astronomically Realistic Multi-Morphology Spiral Galaxies (Priority: P1)

**Goal**: Upgrade background galaxies from smooth mathematical spirals with detached pink dots into multi-layer deep-space galaxies across grand-design, barred, and flocculent morphologies spanning `25°–72°` oblique inclinations with genuine dark absorbing dust lanes, embedded H-II star-forming knots, and shimmer-free stellar granulation.

**Independent Test**: Run updated `T012` galaxy shader/material contract checks in `tests/solar-loom.test.ts` verifying `PREMULTIPLIED_PRESERVE_ALPHA`, `uMorphology`, `diskEnv`-gated H-II knots, absorbing dust opacity, and size-filtered stellar granulation, plus live visual inspection across all three morphologies and `25°–72°` inclinations.

- [X] T012 [US3] Add `GalaxyMorphology` (`0 | 1 | 2`), `GALAXY_TILT_MIN_DEG = 25`, and `GALAXY_TILT_MAX_DEG = 72` (`BackgroundGalaxySpec.morphology`, `BackgroundGalaxySpec.tiltRad` per `data-model.md` §1.3 and `contracts/scenario-interfaces.md` §1.3) in `src/scenarios/solar-loom/analysis.ts`
- [X] T013 [P] [US3] Rewrite `GALAXY_FRAG` into the 5-layer ray-space astrophysical shader (smooth Population II bulge + central bar for `uMorphology == 1`, multi-scale domain-warped spiral arms/spurs + flocculent clouds for `uMorphology == 2`, genuine absorbing dark molecular dust lanes boosted on the tilted foreground disk half, `diskEnv`-gated H-II knots with zero detached outer blobs, and size-filtered shimmer-free stellar granulation) in `src/scenarios/solar-loom/shaders.ts` (depends on T003)
- [X] T014 [US3] Switch `galaxyMats` from `ADDITIVE_PRESERVE_ALPHA` to `PREMULTIPLIED_PRESERVE_ALPHA` and wire `uMorphology` uniform per `contracts/scenario-interfaces.md` §2.3 in `src/scenarios/solar-loom/scene.ts` (depends on T012, T013)
- [X] T015 [US3] Update `T012` galaxy shader and material contract assertions in `tests/solar-loom.test.ts` (depends on T013, T014)

**Checkpoint**: User Story 3 is complete and independently verifiable.

---

## Phase 6: User Story 4 — Persistent Deep-Space Galaxy Journey Without Mid-Screen Disappearance (Priority: P2)

**Goal**: Eliminate mid-screen galaxy disappearances across free-look (`±65°` / `+55°/-30°`), ultrawide displays (`21:9`/`32:9`), reversing curves, and `139°` FOV by spawning galaxies far ahead (`~1.5°–3.0°` initial radius), gliding them slowly (`~45–70 s`, subtly speed-modulated) past the camera and indefinitely behind with zero fade-out/despawn while maintaining `3–4` spaced forward-visible galaxies.

**Independent Test**: Run rewritten `INV-12` in `tests/solar-loom.test.ts` across full-dynamic, short (`< 30 s`), silent, and `10 min` tracks verifying distant emergence, monotonic `galaxyJourneyClock()`, `visibility === 1.0` forever after `fadeInS` (`0` fade-outs under free-look & `21:9`), `3–4` forward-visible staggered galaxies, `>= 1.4*(rA+rB)+6°` pairwise separation, and `>= 24°` star / `>= 28°` BH clearance.

- [X] T016 [US4] Implement stateless highway-speed-modulated `galaxyJourneyClock()` and rewrite `buildGalaxyScheduleForPath()` and `resolveGalaxyState()` for distant emergence, majestic speed-modulated approach, zero fade-out/despawn, staggered `t = 0` opening, and continuous `3–4` forward-visible replenishment (`BackgroundGalaxySpec.startS`, `BackgroundGalaxySpec.tauStart`, `BackgroundGalaxySpec.zFar`, `BackgroundGalaxySpec.zSpeed`, `BackgroundGalaxySpec.offScreenS`, `BackgroundGalaxySpec.endS`, `BackgroundGalaxySpec.fadeInS`, `BackgroundGalaxySpec.fadeOutS`, `BackgroundGalaxySpec.vx`, `BackgroundGalaxySpec.vy`, `BackgroundGalaxySpec.virtualRadius`, `GalaxyVisualState.visible`, `GalaxyVisualState.visibility`, `GalaxyVisualState.apparentRadiusRad` per `data-model.md` §1.3) in `src/scenarios/solar-loom/analysis.ts` (depends on T012)
- [X] T017 [US4] Expand `GALAXY_POOL_SIZE` (`8 → 16`), pre-allocate zero-GC selection scratch buffers, implement actual-view pool selection in `render(renderer, camera)` using live `camera.getWorldDirection()` (with `path.poseAt` fallback in `update()`), pass `this.path` to `resolveGalaxyState()`, and verify explicit disposal of all `16` galaxy materials in `src/scenarios/solar-loom/scene.ts` (depends on T014, T016)
- [X] T018 [US4] Rewrite `INV-12` to assert distant emergence (`~1.5°–3.0°`), `25°–72°` tilt, all 3 morphologies, monotonic `galaxyJourneyClock()`, zero fade-out across free-look & `21:9` aspect, `3–4` forward-visible galaxies across full/short/silent/`10 min` tracks, pairwise separation `>= 1.4*(rA+rB)+6°`, and star/BH clearance in `tests/solar-loom.test.ts` (depends on T016, T017)

**Checkpoint**: User Story 4 is complete and independently verifiable.

---

## Phase 7: User Story 5 — Scenario Version 7 Determinism, Strict Isolation & Smooth 60 FPS Performance (Priority: P3)

**Goal**: Lock in version `7` byte-derived deterministic replay, stateless arbitrary-timestamp reconstruction, zero cross-scenario coupling with `Voxel Dreamscape` / `Synthwave Dimension`, and clean resource disposal.

**Independent Test**: Run `INV-01`, `INV-07`, isolation assertions, and full `npm test` across all scenarios (`tests/solar-loom.test.ts`, `tests/voxel.test.ts`, `tests/synthwave.test.ts`).

- [X] T019 [US5] Update version `6 → 7` determinism checks (`INV-01`, `INV-07`) and verify stateless out-of-order reconstruction, `SolarLoomScene` headless pool lifecycle + `.dispose()` cleanup, and zero imports from `voxel/` or `synthwave/` in `tests/solar-loom.test.ts` (depends on T002, T009, T011, T015, T018)

**Checkpoint**: All 5 User Stories complete and validated in pure Node invariant tests.

---

## Phase 8: Polish, Documentation Sync & Mandatory Gates

**Purpose**: Synchronize official project documentation preserving `DECIDED`/`PROPOSED`/`OPEN` tags, execute all Constitution verification gates, and validate live GPU rendering.

- [X] T020 [P] Synchronize **The Solar Loom** entry to `version: 7` (updating tunnel beat-exit sync, retired collar hoops, grain-free analytical craters, `25°–72°` multi-morphology realistic galaxies, and persistent counter-camera galaxy flow while preserving status tags) in `docs/PRODUCT_SPEC.md`
- [X] T021 [P] Synchronize Section 9.2 (**The Solar Loom**, `version: 7`) documenting `detectSolarLoomBassBeats()`, `computeTunnelRingPlacements()`, analytical craters + 3D noise mipmaps, `PREMULTIPLIED_PRESERVE_ALPHA` multi-morphology galaxies, and `GALAXY_POOL_SIZE = 16` actual-view selection in `docs/TECHNICAL_ARCHITECTURE.md`
- [X] T022 Run mandatory Constitution verification gates (`npm run typecheck`, `npm test`, `npm run build`) verifying `0` errors and `0` regressions across `tests/solar-loom.test.ts`, `tests/voxel.test.ts`, and `tests/synthwave.test.ts` per `specs/007-solar-loom-realism-rhythm/quickstart.md` §2 (depends on T019, T020, T021)
- [ ] T023 Execute live GPU / browser visual verification checklist (`specs/007-solar-loom-realism-rhythm/quickstart.md` §3) covering `1080p`, ultrawide `21:9`, free-look sweeps, and `#stats` `60 FPS` pacing (or document explicitly as pending manual GPU inspection if running headless) (depends on T022)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — run immediately (`T001`).
- **Phase 2 (Foundational)**: Depends on Phase 1 — `T002` and `T003` run in parallel and block downstream story phases.
- **Phase 3 (`US1` — Tunnel Beat Sync, P1)**: Depends on Phase 2 (`T004 → T005 → T006 → T008 → T009`; `T007` runs in parallel with `T004–T006`).
- **Phase 4 (`US2` — Smooth Cratered Asteroids, P1)**: Depends on `T003` (`T010 → T011`) — independent of `US1`, `US3`, `US4`.
- **Phase 5 (`US3` — Realistic Multi-Morphology Galaxies, P1)**: Depends on `T003` (`T012` + `T013` in parallel → `T014 → T015`) — independent of `US1` and `US2`.
- **Phase 6 (`US4` — Persistent No-Despawn Galaxies, P2)**: Depends on `US3` (`T012`, `T014`) so `BackgroundGalaxySpec` and `galaxyMats` updates compose cleanly (`T016 → T017 → T018`).
- **Phase 7 (`US5` — Version 7 Determinism & Isolation, P3)**: Depends on `T002`, `T009`, `T011`, `T015`, `T018` (`T019`).
- **Phase 8 (Polish & Gates)**: Depends on `T019` (`T020` and `T021` in parallel → `T022 → T023`).

### Parallel Opportunities

- **Within Phase 2**: `T002` (`logic.ts`) and `T003` (`scene.ts` / `shaders.ts`) touch disjoint files.
- **Within Phase 3 (`US1`)**: `T004` (`beats.ts`) and `T007` (`shaders.ts`) run in parallel.
- **Within Phase 5 (`US3`)**: `T012` (`analysis.ts`) and `T013` (`shaders.ts`) run in parallel.
- **Across Stories (if staffed)**: `US1` (`beats.ts`/`geometry.ts`), `US2` (`shaders.ts` asteroid section), and `US3` (`analysis.ts` galaxy metadata) have minimal overlap once `shaders.ts` / `scene.ts` edits are sequenced cleanly.
- **Within Phase 8**: `T020` (`docs/PRODUCT_SPEC.md`) and `T021` (`docs/TECHNICAL_ARCHITECTURE.md`) run in parallel.

### Parallel Example: User Story 1

```text
# Parallel pair in Phase 3 (distinct files, no mutual dependency):
Task T004: Implement detectSolarLoomBassBeats() in src/scenarios/solar-loom/beats.ts
Task T007: Enforce steady always-lit illumination in RING_FRAG / FAR_RING_FRAG in src/scenarios/solar-loom/shaders.ts
```

### Parallel Example: User Story 3

```text
# Parallel pair in Phase 5 (distinct files, no mutual dependency):
Task T012: Add GalaxyMorphology & 25°–72° tilt constants/fields in src/scenarios/solar-loom/analysis.ts
Task T013: Rewrite 5-layer astrophysical GALAXY_FRAG in src/scenarios/solar-loom/shaders.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (`T001`) + Phase 2 (`T002`, `T003`).
2. Complete Phase 3 (`T004`–`T009` — Beat-Synced Track-Encircling Tunnel Discs).
3. **STOP & VALIDATE**: Run `npm run typecheck` and `npm test` (`INV-15`) to confirm beat-locked tunnel exits independently before proceeding.

### Incremental Delivery (Recommended Full v7 Sequence)
1. Setup + Foundational (`T001`–`T003`)
2. `US1` Beat-Synced Tunnel Discs (`T004`–`T009`) → verify `INV-15`
3. `US2` Smooth Grain-Free Cratered Asteroids (`T010`–`T011`) → verify `T012`
4. `US3` Realistic Multi-Morphology Galaxies (`T012`–`T015`) → verify `T012`
5. `US4` Persistent No-Despawn Counter-Camera Galaxies (`T016`–`T018`) → verify `INV-12`
6. `US5` Version 7 Determinism & Isolation (`T019`) → verify full suite
7. Polish, Docs Sync & Mandatory Gates (`T020`–`T023`) → `typecheck`, `test`, `build`, GPU checklist
