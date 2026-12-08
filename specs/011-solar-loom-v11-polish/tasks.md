---

description: "Actionable, dependency-ordered task list for The Solar Loom v11 polish"
---

# Tasks: The Solar Loom — v11 Natural Comet Progression, Beat-Locked Tunnel Rings & Visual Polish

**Input**: Design documents from `/specs/011-solar-loom-v11-polish/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/solar-loom-v11-contract.md`, `quickstart.md`

**Tests**: Automated Node invariant and shader-contract tests in `tests/solar-loom.test.ts` are included per `spec.md` (`SC-007`), `quickstart.md`, and Constitution Principle VII.

**Organization**: Tasks are grouped by user story (`US1`–`US6`) in priority order so each story can be implemented, tested, and verified as a self-contained increment strictly isolated inside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and `docs/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`–`[US6]`), applied strictly to user-story phases
- Every task cites exact file paths and references canonical constraints in `data-model.md` and `contracts/solar-loom-v11-contract.md`

## Path Conventions

- **Scenario pure logic (Worker/Node-safe)**: `src/scenarios/solar-loom/logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`
- **Scenario WebGL 2 rendering (Main thread)**: `src/scenarios/solar-loom/shaders.ts`, `post.ts`, `scene.ts`
- **Automated invariant tests**: `tests/solar-loom.test.ts`
- **Project documentation**: `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Establish a clean pre-edit verification baseline before applying v11 changes.

- [X] T001 Run baseline checks (`npm run typecheck`, `node --test tests/solar-loom.test.ts`, `npm run build`) from repository root to confirm a green v10 starting state across `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts`

---

## Phase 2: Foundational (Scenario Versioning & Identity Contract)

**Purpose**: Establish the v11 scenario version and verify ADR 0013 permanent song-signature stability before any user story begins.

**⚠️ CRITICAL**: Complete this phase before implementing any user story so all stories target `version: 11` without cross-version churn.

- [X] T002 Increment `solarLoomLogic.version` from `10` to `11` while preserving `stableSongSeed: true` (ADR 0013) in `src/scenarios/solar-loom/logic.ts` per `contracts/solar-loom-v11-contract.md` Section 1.1
- [X] T003 Update the scenario version check to `11` and add the ADR 0013 bit-identical cross-version seed parity invariant (`v8`/`v9`/`v10`/`v11`) in `tests/solar-loom.test.ts` (depends on T002)

**Checkpoint**: v11 version identity and ADR 0013 song-signature invariance are established; user story phases can proceed.

---

## Phase 3: User Story 1 — Natural Multi-Phase Comet Progression & Smooth Star Clearance (Priority: P1) 🎯 MVP

**Goal**: Replace the mid-screen-freezing, teleporting Comet/Meteor with a deterministic, stateless 3-phase celestial trajectory entering from completely off-screen, maintaining smooth fixed-side clearance around the Living Star, and executing a non-oscillating dual-branch exit (deep-space acceleration vs. opposite-side camera overtake).

**Independent Test**: Evaluate contrasting tracks (a calm/moderate post-center track and a fast strong orange/crimson post-center track) across `0.1 s` steps and out-of-order timestamps, verifying off-screen arrival, zero angular teleports, continuous star clearance, physically continuous dual-branch exits, and transparent distance-driven nucleus rendering.

### Implementation for User Story 1

- [X] T004 [US1] Implement `CometExitMode`, `CometFlightSpec`, `computeCometFlightSpec`, and exported comet constants (`COMET_MIN_STAR_SEPARATION_DEG`, `COMET_OVERTAKE_MIN_HEAT`, `COMET_OVERTAKE_MIN_SPEED_KMH`, `COMET_OVERTAKE_MIN_LAT_M`, `COMET_MAX_ANGULAR_STEP_DEG`) in `src/scenarios/solar-loom/analysis.ts`, enforcing all canonical constraints for `CometExitMode`, `CometFlightSpec.entrySide`, `CometFlightSpec.exitMode`, `CometFlightSpec.startS`, `CometFlightSpec.centerStartS`, `CometFlightSpec.exitStartS`, `CometFlightSpec.endS`, `CometFlightSpec.avoidDir`, and `CometFlightSpec.overtakeLatM` in `data-model.md` Section 1
- [X] T005 [US1] Refactor `evaluateCometFlyby` in `src/scenarios/solar-loom/analysis.ts` to evaluate the stateless 3-phase `C²`-continuous trajectory (off-screen viewport-aware entry, continuous central drift, fixed-side geodesic star clearance via `CometFlightSpec.avoidDir`, and committed `'deep-space'` vs. `'overtake'` exits using `CometFlightSpec.exitMode` and `CometFlightSpec.overtakeLatM`) per `data-model.md` Section 1 and `contracts/solar-loom-v11-contract.md` Section 1.2 (depends on T004)
- [X] T006 [P] [US1] Update the comet nucleus fragment shader (`COMET_CORE_FRAG`) in `src/scenarios/solar-loom/shaders.ts` to emit smooth distance-driven alpha fade without opaque mid-screen silhouette artifacts per `contracts/solar-loom-v11-contract.md` Section 2.2
- [X] T007 [US1] Wire `computeCometFlightSpec` / `evaluateCometFlyby`, configure `cometCoreMat` with `transparent: true`, and orient the comet tail via stateless centered finite-difference world-space relative velocity in `src/scenarios/solar-loom/scene.ts` (depends on T005, T006)
- [X] T008 [US1] Add automated `US1` invariant tests in `tests/solar-loom.test.ts` verifying off-screen arrival at live FOV, step-to-step angular smoothness, continuous Living Star clearance, both `'deep-space'` and `'overtake'` exits, and bit-exact out-of-order reconstruction per `contracts/solar-loom-v11-contract.md` Section 1.2 (depends on T005, T006, T007)

**Checkpoint**: User Story 1 is independently functional and verified by automated invariants.

---

## Phase 4: User Story 2 — Perceptually Tight Tunnel Ring Beat Synchronization (Priority: P1)

**Goal**: Lock track-encircling mega-ring passages tightly onto the song's beat grid with zero systematic late lag, low rhythmic jitter, consistent whole-multiple musical subdivisions on slower stretches, and smooth beatless fallback.

**Independent Test**: Run rhythmic tracks (`96`, `128`, `150 BPM`) across slow (`60–95 km/h`) and fast (`180–230 km/h`) Ring Stretches plus a beatless ambient track, measuring perceptual ring exit timestamps against target beats and consecutive inter-ring periods.

### Implementation for User Story 2

- [X] T009 [P] [US2] Add symmetric 3-frame smoothing `[0.25, 0.5, 0.25]` to bass onset novelty and update `SOLAR_LOOM_BEATS.tightness` per `data-model.md` Section 2 in `src/scenarios/solar-loom/beats.ts`
- [X] T010 [P] [US2] Update `TUNNEL_EXIT_LEAD_S`, `TUNNEL_RING_SAMPLE_ANGLES`, `isRingVisibleInFrustumAt` (true mesh profile sample coordinates), and `solveDistanceForExitTime` (monotonic outward bracketing, 22-iteration bisection, strict out-of-stretch rejection) for `TunnelRingPlacement.distanceM` per `data-model.md` Section 2 in `src/scenarios/solar-loom/geometry.ts`
- [X] T011 [US2] Replace greedy beat-dropping in `computeTunnelRingPlacements` in `src/scenarios/solar-loom/geometry.ts` with clean `1×`/`2×`/`4×` musical subdivision locking, midpoint `0.5×` half-beat gap fills, and beatless architectural fallback governed by `TUNNEL_MIN_SPACING_M`, `TUNNEL_MAX_SPACING_M`, and `TUNNEL_FALLBACK_SPACING_M` in `data-model.md` Section 2 (depends on T009, T010)
- [X] T012 [US2] Add automated `US2` invariant tests in `tests/solar-loom.test.ts` verifying `TUNNEL_EXIT_LEAD_S`, perceptual exit error accuracy across slow/fast multi-BPM stretches, consistent `1×`/`2×` rhythmic period stability, physical minimum spacing, and beatless fallback per `contracts/solar-loom-v11-contract.md` Section 1.3 (depends on T011)

**Checkpoint**: User Stories 1 and 2 are both independently functional and verified.

---

## Phase 5: User Story 3 — Unobstructed Living Star Framing & Pure Far-Horizon Dissolution (Priority: P2)

**Goal**: Eliminate dark megastructure conduit bars across the Living Star's corona, add atmospheric depth haze and medium-range architectural detail to conduits, prevent distant coiled-spring ring stacking and silhouetted floating rings across the solar disc, and eliminate stitch dots, curved hooks/sickles, and straight spear tips on the far glass highway.

**Independent Test**: Verify conduit placement clearance, near/far parity, baked spline `aTangent` ribbon continuity, and shader contracts covering corona dissolution, conduit depth haze, far tunnel ring profile/distance fade, floating-ring solar fade, and matched monotonic far-highway dissolution.

### Implementation for User Story 3

- [X] T013 [P] [US3] Widen conduit solar placement clearance (`SPIRE_STAR_CLEARANCE_DEG` with 3-point observer checks), emit normalized spline `aTangent` (`vec3`) in `buildRibbonData` for both near and far ribbons, and raise `FAR_RIBBON_SAMPLES` in `src/scenarios/solar-loom/geometry.ts` per `data-model.md` Section 4.1 & 4.2 and `contracts/solar-loom-v11-contract.md` Section 1.3
- [X] T014 [P] [US3] Update `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `RING_FRAG`, `FAR_RING_FRAG`, `TORUS_FRAG`, `RIBBON_FRAG`, and `FAR_RIBBON_FRAG` in `src/scenarios/solar-loom/shaders.ts` for expanded conduit corona dissolution + `tNebulaCube` haze + earlier fade + `vSpireMeta` detail, unified ring `profileVis` & `900 m` far dissolve, floating-ring solar-disc fade, and `aTangent`-driven matched `railFade`, smooth complementary alpha cross-fade, monotonic arc-length dissolve, and distance-attenuated grazing Fresnel/specular per `data-model.md` Section 4.1 & 4.2
- [X] T015 [US3] Update material settings and uniform bindings in `src/scenarios/solar-loom/scene.ts` (`spireMat` and `farSpireMat` with `depthWrite: false` + `tNebulaCube`/`uAccentColor`, `uRingHandover` range, `torusMat` with `transparent: true, depthWrite: false` + `uStarRadiusRad`, `farRibbonMat` with `depthWrite: false`, and `aTangent` buffer attribute) per `contracts/solar-loom-v11-contract.md` Section 2.2 (depends on T013, T014)
- [X] T016 [US3] Add automated `US3` geometry and shader-contract tests in `tests/solar-loom.test.ts` verifying `SPIRE_STAR_CLEARANCE_DEG`, conduit near/far parity, `aTangent` / `FAR_RIBBON_SAMPLES` seam continuity, and shader clauses for corona fade, ring dissolution, floating-ring solar fade, and far-ribbon cross-fade/dissolve per `contracts/solar-loom-v11-contract.md` Sections 1.3 & 2.2 (depends on T015)

**Checkpoint**: User Stories 1, 2, and 3 are independently functional and verified.

---

## Phase 6: User Story 4 — Balanced Multi-Climax Choreography, Drop Coverage & Organic Zone Transitions (Priority: P2)

**Goal**: Guarantee multi-climax tracks experience hot peaks in both Ring and Asteroid stretches with strict alternation, tighten Comet drop open-sky reserves, reduce Living Star deck occlusion during `360°` corkscrews, emerge post-intro corridor structures organically from the far horizon after `20.0 s`, and suppress far upcoming small asteroids across the solar disc outside Asteroid Stretches.

**Independent Test**: Run multi-climax tracks with mid-track Comet drops and corkscrew bursts, verifying post-gap-seal Ring + Asteroid hot-climax parity, bounded post-anchor open-sky drop coverage, horizon-distance `introPhysicalStartS` + `canyonPillars` gating, tightened corkscrew star orbit bounds, and upcoming asteroid solar-disc suppression.

### Implementation for User Story 4

- [X] T017 [P] [US4] Update `buildCorridorZones` and `introPhysicalStartS` anchoring in `src/scenarios/solar-loom/analysis.ts` to enforce post-gap-seal multi-climax parity, narrowed Comet corridor reserve + bounded trailing open gap (preserving full-window conduit suppression), and horizon-distance `introPhysicalStartS` while preserving `introClearS` per `data-model.md` Section 3 (`CorridorZoneSpan`) and `contracts/solar-loom-v11-contract.md` Section 1.2
- [X] T018 [P] [US4] Tighten `corkscrew-360` star orbit radius (`cRad`) and vertical safeguard floor (`minAllowedY`) in `src/scenarios/solar-loom/path.ts` per `data-model.md` Section 4.1 while preserving `>= 50%` visibility, non-corkscrew tiered framing, and vestibular comfort bounds per `contracts/solar-loom-v11-contract.md` Section 1.4
- [X] T019 [P] [US4] Gate `emitCanyonPillarsForRange` strictly by `ts >= analysis.introPhysicalStartS` in `src/scenarios/solar-loom/geometry.ts` per `data-model.md` Section 3 (`canyonPillars` intro gate)
- [X] T020 [P] [US4] Add `uStarRadiusRad` and `uAsteroidZoneBlend` solar-disc suppression for far upcoming asteroids (`dist > 240 m`) to `ASTEROID_FRAG` and `FAR_ASTEROID_FRAG` in `src/scenarios/solar-loom/shaders.ts` per `data-model.md` Section 4.1
- [X] T021 [US4] Compute smooth `uAsteroidZoneBlend` (`±1.5 s` transition ramp) and bind `uStarRadiusRad` and `uAsteroidZoneBlend` on `astMat` and `farAstMat` in `src/scenarios/solar-loom/scene.ts` per `contracts/solar-loom-v11-contract.md` Section 2.2 (depends on T020)
- [X] T022 [US4] Add automated `US4` invariant tests in `tests/solar-loom.test.ts` verifying multi-climax Ring + Asteroid parity with strict alternation, Comet drop trailing open-sky cap and conduit suppression, horizon-distance `introPhysicalStartS` and `canyonPillars` intro gate, corkscrew framing bounds + non-corkscrew preservation, and upcoming-asteroid solar-suppression shader uniforms per `contracts/solar-loom-v11-contract.md` Sections 1.2–1.4 & 2.2 (depends on T017, T018, T019, T021)

**Checkpoint**: User Stories 1–4 are independently functional and verified.

---

## Phase 7: User Story 5 — Refined Glass Track, Aerodynamic Edge Fins, Atmospheric Nebulae & Close-Range Materiality (Priority: P3)

**Goal**: Elevate close-range surface craft across the glass track engraving and smoked opacity, dark titanium-graphite aerodynamic edge fins, silky multi-scale cool dome nebulae, bilateral depth-aware pixel-free volumetric clouds, elongated translucent prismatic ice crystals, and narrow two-stage volcanic magma fissures.

**Independent Test**: Verify cloud-track clearance, elongated crystal proportions and camera safety bounds, bilateral depth-texture wiring in `post.ts` (zero new render targets/passes), reshaped aerodynamic fin and hexagonal bipyramidal crystal meshes, and shader contract compliance across deck, fin, nebula, cloud, crystal, and volcanic asteroid shaders.

### Implementation for User Story 5

- [X] T023 [P] [US5] Enforce lateral track clearance (`latDist >= rxScale + 28.0`) in `emitCanyonPillarsForRange` and elongated prismatic proportions (`sy / sx ∈ [3.4, 4.6]` preserving camera safety clearance) in `emitIceCrystalsForRange` in `src/scenarios/solar-loom/geometry.ts` per `data-model.md` Section 4.2 and `contracts/solar-loom-v11-contract.md` Section 1.3
- [X] T024 [P] [US5] Update `RIBBON_FRAG` (Nyquist-faded `aaLine`, `detailKeep` diagonal engraving fade, elevated smoked-glass opacity), `HARDWARE_FRAG` (dark titanium-graphite sampling `tNebulaCube`), `NEBULA_BAKE_FRAG` & `SKY_DOME_FRAG` (multi-scale `softFbm` veils preserving `65%–70%` velvet-black void), `CANYON_PILLAR_FRAG` (center-texel depth + `22 m` soft depth feather), `CRYSTAL_FRAG` (translucent glacial sapphire refraction/Fresnel/specular), and `ASTEROID_FRAG` (narrow dual-ridge two-stage crimson/amber-white fissures `< 120 m`) in `src/scenarios/solar-loom/shaders.ts` per `data-model.md` Section 4.2
- [X] T025 [P] [US5] Bind existing `sceneTarget.depthTexture` to `NEBULA_BLUR_FRAG` and `FINAL_FRAG` in `src/scenarios/solar-loom/post.ts` for bilateral depth-aware 3×3 blur and bilateral depth-guided upsample with zero new render targets or passes per `data-model.md` Section 4.2 and `contracts/solar-loom-v11-contract.md` Section 2.2
- [X] T026 [US5] Reshape `buildBracketGeometry` into sleek low-profile swept aerodynamic fins, replace `buildCrystalShardGeometry` with a sharp flat-faceted elongated hexagonal bipyramidal prism, bind `tNebulaCube` on `hardwareMat` and `crysMat`, and configure `crysMat` (`transparent: true, depthWrite: false`) in `src/scenarios/solar-loom/scene.ts` per `data-model.md` Section 4.2 (depends on T023, T024)
- [X] T027 [US5] Add automated `US5` geometry, post-processing, and shader-contract tests in `tests/solar-loom.test.ts` verifying cloud-track clearance, elongated crystal scaling & clearance, bilateral depth uniforms in `post.ts`, and shader clauses for `aaLine`/`detailKeep`, dark `tNebulaCube` fins, `softFbm` dome veils, `22 m` cloud feathering, translucent sapphire crystals, and dual-ridge volcanic fissures per `contracts/solar-loom-v11-contract.md` Sections 1.3 & 2.2 (depends on T025, T026)

**Checkpoint**: User Stories 1–5 are independently functional and verified.

---

## Phase 8: User Story 6 — Black Hole Stage Breathing Room & Immaculate Contemplative Ending (Priority: P3)

**Goal**: Frame the Relativistic Black Hole cleanly in an uncluttered `>= 18°` asteroid-free pocket aligned with banked-flight breathers rather than mid-corkscrew spins, and guarantee an olive-free chromatic bridge and serene cool-down ending on calm-ending tracks.

**Independent Test**: Verify Black Hole peak roll coordination, balanced compositional off-axis framing, `>= 18°` asteroid clearance with near/far parity across `anchor ± 6 s`, olive-free channel bounds across `100%` of `heat ∈ [0, 1]`, and `isCalmEnding` `starHeat` cool-down envelope through the final frames and epilogue.

### Implementation for User Story 6

- [X] T028 [P] [US6] Export `BH_ASTEROID_CLEARANCE_DEG` and `BH_PEAK_CLEARANCE_WINDOW_S`, coordinate `rollEvents` so no `corkscrew-360` burst overlaps `[bhEvent.anchorTimeS - 5.5, bhEvent.anchorTimeS + 5.5]`, refine `computeBlackHoleFlyby` to balanced `30°–38°` compositional framing (`>= 380 m` track clearance, `>= 28°` star/galaxy clearance), and add the stateless `isCalmEnding` `starHeat` cool-down envelope in `src/scenarios/solar-loom/analysis.ts` per `data-model.md` Section 4.1 & 4.2 and `contracts/solar-loom-v11-contract.md` Section 1.2
- [X] T029 [US6] Enforce `BH_ASTEROID_CLEARANCE_DEG` foreground asteroid clearance across `[bh.anchorTimeS - BH_PEAK_CLEARANCE_WINDOW_S, bh.anchorTimeS + BH_PEAK_CLEARANCE_WINDOW_S]` with bit-exact near/far parity in `emitAsteroidsForRange` in `src/scenarios/solar-loom/geometry.ts` per `data-model.md` Section 4.1 (depends on T028)
- [X] T030 [P] [US6] Recalibrate intermediate cerulean-aqua and champagne-pearl stops in `SOLAR_PALETTE_GLSL` (guaranteeing olive-free channel bounds and ACES-safe Red Giant climax) and add `uBhDir` / `uBhClearStrength` asteroid clearance attenuation in `ASTEROID_FRAG` and `FAR_ASTEROID_FRAG` in `src/scenarios/solar-loom/shaders.ts` per `data-model.md` Section 4.1 & 4.2 and `contracts/solar-loom-v11-contract.md` Section 2.1
- [X] T031 [US6] Synchronize `evalStarColors` with the olive-free `SOLAR_PALETTE_GLSL` stops and bind live `uBhDir` / `uBhClearStrength` uniforms on `astMat` and `farAstMat` in `src/scenarios/solar-loom/scene.ts` per `contracts/solar-loom-v11-contract.md` Sections 2.1 & 2.2 (depends on T028, T030)
- [X] T032 [US6] Add automated `US6` invariant tests in `tests/solar-loom.test.ts` verifying zero corkscrew overlap across `bh.anchorTimeS ± 5.5 s`, balanced Black Hole compositional angle and clearances, `>= 18.0°` asteroid clearance with near/far parity, `G <= max(R, B) + 0.035` across `heat ∈ [0, 1]` (`0.01` steps) + `R > G > B` at `heat = 1.0`, and `isCalmEnding` `starHeat <= 0.14` by `musicEndS - 1.5` per `contracts/solar-loom-v11-contract.md` Sections 1.2, 1.3 & 2.1 (depends on T029, T031)

**Checkpoint**: All six user stories (`US1`–`US6`) are independently implemented and verified by automated invariants.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Synchronize official documentation, verify architectural isolation & resource disposal, and execute all mandatory verification gates.

- [X] T033 [P] Synchronize The Solar Loom summary and scenario entry to `version: 11` in `docs/PRODUCT_SPEC.md` (preserving `DECIDED`/`PROPOSED`/`OPEN` conventions)
- [X] T034 [P] Synchronize The Solar Loom version and Section 9.2 details to `version: 11` in `docs/TECHNICAL_ARCHITECTURE.md`
- [X] T035 Audit scenario isolation (`git diff` scoped strictly to `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and `docs/`, zero cross-scenario imports, zero new dependencies in `package.json`) and verify complete GPU disposal in `src/scenarios/solar-loom/scene.ts` and `src/scenarios/solar-loom/post.ts`
- [X] T036 Execute all mandatory verification gates from `specs/011-solar-loom-v11-polish/quickstart.md` (`npm run typecheck`, `node --test tests/solar-loom.test.ts`, `npm test`, `npm run build`) and confirm `100%` pass before reporting remaining manual 1080p WebGL 2 visual checks

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — runs first to establish a clean baseline.
- **Foundational (Phase 2)**: Depends on Phase 1 — **BLOCKS** all user stories (`version: 11` + ADR 0013 seed parity).
- **User Stories (Phases 3–8)**: All depend on Phase 2 completion.
  - Functionally, `US1`–`US6` address distinct concerns and are independently testable.
  - Because `analysis.ts`, `geometry.ts`, `shaders.ts`, `scene.ts`, and `tests/solar-loom.test.ts` are shared across stories, **sequential execution in priority order (`US1 -> US2 -> US3 -> US4 -> US5 -> US6`)** is recommended for a single implementer to avoid file-level merge conflicts, while within-story `[P]` tasks can execute concurrently across different files.
- **Polish (Phase 9)**: Depends on all desired user stories being complete.

### User Story Dependencies

- **US1 (P1 — MVP)**: Depends only on Phase 2. No dependency on other stories.
- **US2 (P1)**: Depends only on Phase 2. Completely independent of `US1` (`beats.ts` + ring scheduling in `geometry.ts`).
- **US3 (P2)**: Depends only on Phase 2. Touches conduit/ring/floating-ring/ribbon geometry & shaders (`geometry.ts`, `shaders.ts`, `scene.ts`).
- **US4 (P2)**: Depends only on Phase 2 (`analysis.ts` zone scheduling, `path.ts` corkscrew framing, `geometry.ts` cloud intro gate, `shaders.ts`/`scene.ts` asteroid solar suppression). Coordinates cleanly with `US1`'s `cometEvent` window and `US3`'s `uStarRadiusRad` bindings.
- **US5 (P3)**: Depends only on Phase 2 (`geometry.ts` cloud clearance & crystal scaling, `shaders.ts` material craft, `post.ts` bilateral depth blur/upsample, `scene.ts` fin/crystal geometry).
- **US6 (P3)**: Depends only on Phase 2 (`analysis.ts` BH staging & calm cool-down, `geometry.ts` BH asteroid clearance, `shaders.ts`/`scene.ts` olive-free palette & `uBhDir`).

### Within Each User Story

- Pure Worker/Node logic (`analysis.ts`, `beats.ts`, `path.ts`, `geometry.ts`) and independent shader/post updates (`shaders.ts`, `post.ts`) precede scene wiring (`scene.ts`).
- Story-specific invariant tests in `tests/solar-loom.test.ts` close each phase and validate the checkpoint independently before moving to the next story.

---

## Parallel Execution Examples

### Parallel Example: User Story 1 (`US1`)
```text
# After T004 defines CometFlightSpec in analysis.ts:
Parallel A: T005 — Stateless 3-phase evaluateCometFlyby in src/scenarios/solar-loom/analysis.ts
Parallel B: T006 — Transparent cometCoreMat shader in src/scenarios/solar-loom/shaders.ts
# Then join at T007 (scene.ts) -> T008 (tests/solar-loom.test.ts)
```

### Parallel Example: User Story 2 (`US2`)
```text
Parallel A: T009 — Bass onset smoothing & DP tightness in src/scenarios/solar-loom/beats.ts
Parallel B: T010 — TUNNEL_EXIT_LEAD_S = 0.0 & 36-angle solver in src/scenarios/solar-loom/geometry.ts
# Then join at T011 (subdivision locking in geometry.ts) -> T012 (tests/solar-loom.test.ts)
```

### Parallel Example: User Story 3 (`US3`)
```text
Parallel A: T013 — Conduit 20° clearance, aTangent, FAR_RIBBON_SAMPLES = 32 in src/scenarios/solar-loom/geometry.ts
Parallel B: T014 — Conduit/ring/torus/ribbon horizon & corona shaders in src/scenarios/solar-loom/shaders.ts
# Then join at T015 (scene.ts) -> T016 (tests/solar-loom.test.ts)
```

### Parallel Example: User Story 4 (`US4`)
```text
Parallel A: T017 — Multi-climax parity, Comet drop reserve & horizon introPhysicalStartS in src/scenarios/solar-loom/analysis.ts
Parallel B: T018 — Tightened corkscrew star orbit in src/scenarios/solar-loom/path.ts
Parallel C: T019 — canyonPillars introPhysicalStartS gate in src/scenarios/solar-loom/geometry.ts
Parallel D: T020 — Far upcoming asteroid solar-disc suppression in src/scenarios/solar-loom/shaders.ts
# Then join at T021 (scene.ts) -> T022 (tests/solar-loom.test.ts)
```

### Parallel Example: User Story 5 (`US5`)
```text
Parallel A: T023 — Cloud track clearance & elongated crystal scaling in src/scenarios/solar-loom/geometry.ts
Parallel B: T024 — Deck engraving/smoked glass, dark fins, softFbm dome, cloud feather, sapphire crystals & dual-ridge lava in src/scenarios/solar-loom/shaders.ts
Parallel C: T025 — Bilateral depth-aware NEBULA_BLUR_FRAG & FINAL_FRAG in src/scenarios/solar-loom/post.ts
# Then join at T026 (scene.ts) -> T027 (tests/solar-loom.test.ts)
```

### Parallel Example: User Story 6 (`US6`)
```text
Parallel A: T028 — BH breather coordination, 30°–38° thirds framing & calm-ending starHeat ramp in src/scenarios/solar-loom/analysis.ts
Parallel B: T030 — Olive-free SOLAR_PALETTE_GLSL & uBhDir asteroid clearance in src/scenarios/solar-loom/shaders.ts
# Then T029 (geometry.ts, uses T028 constants) and T031 (scene.ts, uses T028 & T030) -> T032 (tests/solar-loom.test.ts)
```

---

## Implementation Strategy

### MVP First (User Story 1 + User Story 2 — Both P1)

1. Complete **Phase 1: Setup** (`T001`) and **Phase 2: Foundational** (`T002`–`T003`).
2. Complete **Phase 3: User Story 1** (`T004`–`T008`) — **STOP and VALIDATE** teleport-free natural Comet progression independently (`SC-001`, `SC-002`).
3. Complete **Phase 4: User Story 2** (`T009`–`T012`) — **STOP and VALIDATE** beat-locked tunnel ring synchronization independently (`SC-003`).
4. This P1 MVP immediately resolves the two highest-severity experiential defects (Comet teleports/freezing and `+95 ms` beat-sync lag).

### Incremental Delivery

1. **Setup + Foundational** (`T001`–`T003`) → v11 baseline & ADR 0013 identity verified.
2. **US1 (P1)** (`T004`–`T008`) → Natural multi-phase Comet progression & star clearance.
3. **US2 (P1)** (`T009`–`T012`) → Tight beat-locked tunnel mega-rings.
4. **US3 (P2)** (`T013`–`T016`) → Unobstructed solar corona & artifact-free far horizon.
5. **US4 (P2)** (`T017`–`T022`) → Multi-climax Ring/Asteroid variety, drop coverage & organic transitions.
6. **US5 (P3)** (`T023`–`T027`) → Refined glass deck, sleek dark aerodynamic fins, silky nebulae & close materiality.
7. **US6 (P3)** (`T028`–`T032`) → Black Hole breathing room & olive-free contemplative ending.
8. **Polish** (`T033`–`T036`) → Docs synchronized to `v11`, isolation/disposal audited, all mandatory automated gates passing.

---

## Notes

- All code edits MUST remain strictly inside `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts` (plus `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md` in Phase 9); zero edits to sibling scenarios, shared infrastructure, or `package.json`.
- Preserve GLSL ES 3.00 NaN-safe idioms (`safeNormalize`, pre-discard derivatives, bounded `pow`/`dot`) verified against Three.js `0.187`.
- Never claim manual 1080p WebGL 2 visual verification passed until actually inspected on a real GPU per `quickstart.md` Section 3.
