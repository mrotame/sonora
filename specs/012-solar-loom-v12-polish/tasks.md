---

description: "Actionable, dependency-ordered task list for The Solar Loom v12 polish"
---

# Tasks: The Solar Loom — v12 Comet Removal, Distant Anti-Aliasing, Natural Sun Gradient & Musical Pace Responsiveness

**Input**: Design documents from `/specs/012-solar-loom-v12-polish/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/solar-loom-v12-contract.md`, `quickstart.md`

**Tests**: Automated Node invariant and shader/post-processing contract tests in `tests/solar-loom.test.ts` are included per `spec.md` (`SC-005`), `quickstart.md`, and Constitution Principle VII.

**Organization**: Tasks are grouped by user story (`US1`–`US4`) in priority order (`P1` -> `P1` -> `P2` -> `P2`) so each story can be implemented, tested, and verified as an independent increment strictly isolated inside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and `docs/`.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`–`[US4]`), applied strictly to user-story phases
- Every task cites exact file paths and references canonical constraints in `data-model.md` and `contracts/solar-loom-v12-contract.md`

## Path Conventions

- **Scenario pure logic (Worker/Node-safe)**: `src/scenarios/solar-loom/logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`
- **Scenario WebGL 2 rendering (Main thread)**: `src/scenarios/solar-loom/shaders.ts`, `post.ts`, `scene.ts`
- **Automated invariant tests**: `tests/solar-loom.test.ts`
- **Project documentation**: `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Establish a clean pre-edit verification baseline before applying v12 changes.

- [X] T001 Run baseline checks (`npm run typecheck`, `node --test tests/solar-loom.test.ts`, `npm run build`) from repository root to confirm a green v11 starting state across `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts`

---

## Phase 2: Foundational (Scenario Versioning & ADR 0013 Identity Contract)

**Purpose**: Establish the v12 scenario version and verify ADR 0013 permanent song-signature stability before any user story begins.

**⚠️ CRITICAL**: Complete this phase before implementing any user story so all stories target `version: 12` without cross-version churn. (`SolarLoomParams.cometTailGlow` removal is deferred to Phase 6 `US4` alongside `scene.ts` cleanup so `npm run typecheck` stays green across intermediate phases.)

- [X] T002 Increment `solarLoomLogic.version` from `11` to `12` while preserving `stableSongSeed: true` (ADR 0013) for `SolarLoomParams` in `src/scenarios/solar-loom/logic.ts` per `data-model.md` Section 1.5 and `contracts/solar-loom-v12-contract.md` Section 1.1
- [X] T003 Update scenario version assertion to `12` and extend ADR 0013 bit-identical cross-version song-signature seed parity tests (`v8`/`v9`/`v10`/`v11`/`v12`) in `tests/solar-loom.test.ts` (depends on T002)

**Checkpoint**: v12 version identity and ADR 0013 song-signature invariance are established; user story phases can proceed.

---

## Phase 3: User Story 1 — Scenario Speed & Field of View Synchronized to Musical Pace (Priority: P1) 🎯 MVP

**Goal**: Synchronize forward travel speed and vertical FOV across the entire song using a deterministic hybrid musical pace combining global BPM, local rhythmic/onset cadence, active energy gating, and musical structure — raising active driving verses into `~135–195 km/h` and `~95°–122°` while keeping quiet openings/valleys calm, slow-tempo verses relaxed with strong climax surges, and tunnel-ring beat sync tightly locked (`<= 35 ms`).

**Independent Test**: Evaluate contrasting tracks (fast driving `>= 110 BPM`, slow downtempo `<= 80 BPM` with an energetic climax, high-BPM quiet-intro track, beatless ambient, and silent track) verifying driving main-body speed/FOV targets, slow-BPM verse vs. climax scaling, quiet-intro restraint, `introPhysicalStartS` horizon lead, tunnel-ring `<= 35 ms` beat alignment, comfort/star-framing invariants, and out-of-order reconstruction.

### Implementation for User Story 1

- [X] T004 [US1] Implement deterministic `100 Hz` `SolarLoomAnalysis.musicalPace` (combining `beats.bpm` × confidence, centered `2.0 s` local onset cadence, track-relative active energy gate, `section`, `buildup`, `climaxWeight`, and `valley`) and update `SolarLoomAnalysis.introPhysicalStartS` horizon-lead integration to use `musicalPace` speed in `src/scenarios/solar-loom/analysis.ts` per `data-model.md` Section 1.1 and `contracts/solar-loom-v12-contract.md` Section 1.2
- [X] T005 [US1] Refactor the speed table and `computeFovTable` inside `createSolarLoomPath` to consume `SolarLoomAnalysis.musicalPace` per `MusicalPaceProfile` in `data-model.md` Section 1.2 and `contracts/solar-loom-v12-contract.md` Section 1.3 (`60–240 km/h`, `62°–139°`, driving verses `~135–195 km/h` & `~95°–122°`, slow `<= 80 BPM` verses `~80–125 km/h` & `~70°–92°` with climax surges `~175–225 km/h` & `~115°–135°`, quiet-opening restraint, beatless/silent fallbacks, comfort & `>= 50%` star framing preserved) in `src/scenarios/solar-loom/path.ts` (depends on T004)
- [X] T006 [US1] Add automated `US1` invariant tests in `tests/solar-loom.test.ts` verifying driving `>= 110 BPM` main-body speed/FOV averages, slow `<= 80 BPM` verse vs. climax scaling, high-BPM quiet-intro pull-back, beatless/silent fallbacks, `introPhysicalStartS` horizon parity, tunnel-ring `<= 35 ms` beat sync at elevated speeds, and arbitrary out-of-order reconstruction per `contracts/solar-loom-v12-contract.md` Sections 1.2–1.4 (depends on T005)

**Checkpoint**: User Story 1 is independently functional and verified by automated invariants (MVP kinetic upgrade ready).

---

## Phase 4: User Story 2 — Natural Blue-to-Yellow-to-Red Living Star Progression Driven by Musical Intensity (Priority: P1)

**Goal**: Progress the Living Star, sunlight, foreground track rails, ring accents, close volumetric clouds, and highway reflections smoothly from **Blue → Stellar White Crossover → Golden Yellow → Solar Orange → Crimson Red** with zero purple/violet, pink/salmon, emerald-green, or olive-green off-hues (while keeping subtle astronomical contrast in the distant sky dome), paired with loudness-adaptive thermal scaling and responsive mid-song cooling (`~1.5–2.0 s`).

**Independent Test**: Sweep `evalStarColors` and GLSL palette stops across `[0, 1]` in `0.01` steps verifying mathematical hue purity (`B >= G >= R` cool branch, neutral white crossover, `R >= G >= B` yellow-to-red branch, golden yellow at `heat = 0.50`, crimson at `1.00`, zero `cViolet` in close clouds), and test `SolarLoomAnalysis.starHeat` across quiet-mastered dynamic, loud `-14 LUFS`, flat ambient, mid-song breakdown, and calm-ending tracks.

### Implementation for User Story 2

- [X] T007 [P] [US2] Recalibrate `SolarLoomAnalysis.starHeat` in `src/scenarios/solar-loom/analysis.ts` with contrast-aware track-adaptive `intensityCeiling` (plus flat/quiet ambient safeguard) and balanced responsive cooling (`STAR_HEAT_FALL_TAU_S = 1.65 s` alongside `STAR_HEAT_RISE_TAU_S = 0.95 s`, reduced `mood` weight) per `data-model.md` Section 1.1 and `contracts/solar-loom-v12-contract.md` Section 1.2
- [X] T008 [P] [US2] Update `SOLAR_PALETTE_GLSL` to mathematically hue-pure `Blue -> Stellar White -> Golden Yellow -> Solar Orange -> Crimson Red` stops, split foreground `nebulaDualPalette` (Blue -> Ivory -> Gold -> Crimson) from sky-dome `skyNebulaDualPalette` in `SKY_DOME_FRAG`, remove `cViolet` from `CANYON_PILLAR_FRAG`, and align `RIBBON_FRAG` pattern weights in `src/scenarios/solar-loom/shaders.ts` per `StellarThermalCurve` in `data-model.md` Section 1.3 and `contracts/solar-loom-v12-contract.md` Section 2.1
- [X] T009 [US2] Update `evalStarColors` (`outCore` and `outAccent`) in `src/scenarios/solar-loom/scene.ts` to match `SOLAR_PALETTE_GLSL` per `StellarThermalCurve` in `data-model.md` Section 1.3 and `contracts/solar-loom-v12-contract.md` Section 2.1 (depends on T008)
- [X] T010 [US2] Add automated `US2` thermal-curve and hue-purity invariant tests in `tests/solar-loom.test.ts` verifying `B >= G >= R` cool branch, white crossover, `R >= G >= B` yellow-to-red branch, golden yellow at `0.50`, crimson at `1.00`, zero `cViolet` / decoupled `skyNebulaDualPalette` in `shaders.ts`, track-adaptive traversal across mastering volumes, ambient safeguard `< 0.62`, and prompt mid-song cooling (`~1.5–2.0 s` scale) per `contracts/solar-loom-v12-contract.md` Sections 1.2 & 2.1 (depends on T007, T008, T009)

**Checkpoint**: User Stories 1 and 2 are both independently functional and verified.

---

## Phase 5: User Story 3 — Smooth Anti-Aliased Distant Objects & Clean Horizon Contours (Priority: P2)

**Goal**: Eliminate severe jagged aliasing, crawling rail shimmer, and stippled pixel-hole artifacts on distant curves, rails, mega-rings, floating rings, conduits, and asteroids across both standard and HiDPI displays while preserving foreground sharpness and `60 FPS` at `1080p`.

**Independent Test**: Verify `SolarPost` HiDPI adaptive MSAA + `ldrTarget` / `FXAA_FRAG` wiring and disposal, verify zero stochastic `ign` pixel-hole `discard` in world/far shaders, verify `fwidth(absU)` rail filtering, and verify upgraded far-field LOD segment counts (`FAR_RIBBON_SAMPLES`, far rings, far spires, far asteroids).

### Implementation for User Story 3

- [X] T011 [P] [US3] Enable `capabilities.maxSamples`-clamped adaptive MSAA on `sceneTarget` across standard and HiDPI DPRs (`4×` at `<= 1.25`, `2×` at `> 1.25`), add reusable `ldrTarget` (`UnsignedByteType`, `LinearFilter`), pack perceptual luma into `FINAL_FRAG.a` pre-dither, and add single-pass `FXAA_FRAG` post-tonemap edge anti-aliasing + final `ign` debanding dither (with full cleanup in `SolarPost.dispose()`) in `src/scenarios/solar-loom/post.ts` per `DistantEdgeSmoothingProfile` in `data-model.md` Section 1.4 and `contracts/solar-loom-v12-contract.md` Section 2.2
- [X] T012 [P] [US3] Raise `FAR_RIBBON_SAMPLES` from `32` to `48` in `src/scenarios/solar-loom/geometry.ts` per `DistantEdgeSmoothingProfile` in `data-model.md` Section 1.4 and `contracts/solar-loom-v12-contract.md` Section 1.4
- [X] T013 [P] [US3] Remove stochastic `ign(gl_FragCoord.xy)` pixel-hole `discard` across `TORUS_FRAG`, `FAR_RING_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `FAR_ASTEROID_FRAG`, `CRYSTAL_FRAG`, `HARDWARE_FRAG`, `RING_FRAG` (solid `< 480 m`), and `ASTEROID_FRAG` (solid `< 580 m` + vertex-level scale attenuation in `ASTEROID_VERT` for small, Black Hole pocket, and upcoming-zone solar-suppressed asteroids), and add `fwidth(absU)`-adaptive coverage filtering to rails/guardrails in `RIBBON_FRAG` and `FAR_RIBBON_FRAG` in `src/scenarios/solar-loom/shaders.ts` per `DistantEdgeSmoothingProfile` in `data-model.md` Section 1.4 and `contracts/solar-loom-v12-contract.md` Section 2.2
- [X] T014 [US3] Configure `farRingMesh` / `farAstMesh` (`renderOrder = 1`) behind opaque `ringMesh` / `astMesh` (`renderOrder = 2`), configure `hwMat` (`transparent: true`), and upgrade far-field geometry resolution (`buildFarMegaRingGeometry` `32` segments, `buildFarSpireGeometry` `12` segments, `buildFarAsteroidGeometry` subdivision `2`) in `src/scenarios/solar-loom/scene.ts` per `DistantEdgeSmoothingProfile` in `data-model.md` Section 1.4 and `contracts/solar-loom-v12-contract.md` Section 2.2 (depends on T011, T012, T013)
- [X] T015 [US3] Add automated `US3` post-processing and shader-contract tests in `tests/solar-loom.test.ts` verifying HiDPI MSAA + `ldrTarget` / `FXAA_FRAG` wiring and disposal in `post.ts`, zero `ign` pixel-hole `discard` in world/far shaders, `fwidth(absU)` rail filtering, and upgraded far LOD counts per `contracts/solar-loom-v12-contract.md` Sections 1.4 & 2.2 (depends on T014)

**Checkpoint**: User Stories 1, 2, and 3 are independently functional and verified.

---

## Phase 6: User Story 4 — Complete Removal of the Comet Landmark & Uninterrupted Corridor Acts (Priority: P2)

**Goal**: Completely eliminate all Comet/Meteor code, shaders, trajectories, `cometTailGlow` parameter, and comet corridor reserves across both production and local development while keeping the Relativistic Black Hole strictly on its ~80–85% non-comet subset and preserving continuous alternating Ring/Asteroid acts across all tracks.

**Independent Test**: Verify zero Comet symbols/shaders/meshes remain across `src/scenarios/solar-loom/`, confirm tracks in the ~80–85% non-comet subset retain `kerr-black-hole` and tracks in the ~15–20% former-comet subset return `macroEvents: []` identically in prod and dev, and confirm uninterrupted alternating corridor zones without comet open-sky gaps.

### Implementation for User Story 4

- [X] T016 [P] [US4] Remove `cometTailGlow` from `SolarLoomParams` and `solarLoomLogic.interpret` in `src/scenarios/solar-loom/logic.ts` per `data-model.md` Section 1.5 and `contracts/solar-loom-v12-contract.md` Section 1.1
- [X] T017 [P] [US4] Remove `'ionic-comet'` from `SolarLoomAnalysis.MacroEventKind`, delete `COMET_*` constants, `CometExitMode`, `CometFlightSpec`, `CometFlybyState`, `computeCometFlightSpec`, `evaluateCometFlyby`, `devBothLandmarks`, and `buildCorridorZones` comet open-sky reserve splitting (`SolarLoomAnalysis.corridorZone` / `SolarLoomAnalysis.corridorZoneSpans`), and update `selectMacroEvents` (`SolarLoomAnalysis.macroEvents`) so `!prefersMeteor` returns `[kerr-black-hole]` and `prefersMeteor` returns `[]` across both prod and dev in `src/scenarios/solar-loom/analysis.ts` per `data-model.md` Section 1.1 and `contracts/solar-loom-v12-contract.md` Section 1.2
- [X] T018 [P] [US4] Remove `cometEv` spire exclusion from `emitSpiresForRange` in `src/scenarios/solar-loom/geometry.ts` per `contracts/solar-loom-v12-contract.md` Section 1.4
- [X] T019 [P] [US4] Delete `COMET_CORE_VERT`, `COMET_CORE_FRAG`, `COMET_HALO_VERT`, `COMET_HALO_FRAG`, `COMET_TAIL_VERT`, `COMET_TAIL_FRAG`, `COMET_DEBRIS_VERT`, and `COMET_DEBRIS_FRAG` from `src/scenarios/solar-loom/shaders.ts` per `contracts/solar-loom-v12-contract.md` Section 2.2
- [X] T020 [US4] Remove `COMET_DEBRIS_COUNT`, `buildCometCoreGeometry`, `buildCometTailGeometry`, `cometGroup`, `cometFlightSpec`, `cometCore*`, `cometHalo*`, `cometTail*`, `cometDebris*`, and `p.cometTailGlow` bindings from `src/scenarios/solar-loom/scene.ts` per `contracts/solar-loom-v12-contract.md` Section 2.2 (depends on T016, T017, T019)
- [X] T021 [US4] Remove legacy Comet tests and Comet/`cometTailGlow` imports in `tests/solar-loom.test.ts`, and add `US4` invariant tests verifying zero Comet artifacts across `src/scenarios/solar-loom/`, preserved ~80–85% Black Hole subset vs. `[]` on ~15–20% former-comet subset identically across prod/dev, and uninterrupted alternating corridor acts per `contracts/solar-loom-v12-contract.md` Sections 1.1, 1.2 & 2.2 (depends on T016, T017, T018, T019, T020)

**Checkpoint**: All four user stories (`US1`–`US4`) are independently complete and verified by automated invariants.

---

## Phase 7: Polish, Full Verification Gates & Documentation Sync

**Purpose**: Synchronize project documentation to `version: 12` and execute all mandatory verification gates (`quickstart.md`).

- [X] T022 [P] Synchronize `The Solar Loom` summary to `version: 12` (Comet removal, HiDPI MSAA + FXAA + stipple-free distant AA, hue-pure Blue -> Yellow -> Red thermal progression with `1.65 s` cooling, and hybrid `musicalPace` speed/FOV) in `docs/PRODUCT_SPEC.md`
- [X] T023 [P] Synchronize `The Solar Loom` version and Section 9.2 technical summary to `version: 12` in `docs/TECHNICAL_ARCHITECTURE.md`
- [X] T024 Run full mandatory verification gates (`npm run typecheck`, `node --test tests/solar-loom.test.ts`, `npm test`, `npm run build`), verify zero cross-scenario or shared-infrastructure modifications (`git diff --stat`), and confirm readiness for `1080p` standard + HiDPI visual verification per `specs/012-solar-loom-v12-polish/quickstart.md` (depends on T021, T022, T023)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (`Phase 1`)**: Starts immediately.
- **Foundational (`Phase 2`)**: Depends on `Phase 1`; bumps `version: 11 -> 12` (`T002`–`T003`) before any user story edits.
- **User Story Phases (`Phase 3`–`Phase 6`)**: Each depends on `Phase 2` completion.
  - `US1` (`T004`–`T006`) touches `analysis.ts` (`musicalPace`, `introPhysicalStartS`) and `path.ts` — fully independent of `US2`–`US4`.
  - `US2` (`T007`–`T010`) touches `analysis.ts` (`starHeat`), `shaders.ts` (palette stops & foreground/sky split), and `scene.ts` (`evalStarColors`).
  - `US3` (`T011`–`T015`) touches `post.ts`, `geometry.ts` (`FAR_RIBBON_SAMPLES`), `shaders.ts` (zero `ign` pixel holes & rail AA), and `scene.ts` (far mesh segs & `renderOrder`).
  - `US4` (`T016`–`T021`) touches `logic.ts` (`cometTailGlow`), `analysis.ts` (Comet removal & `selectMacroEvents`), `geometry.ts`, `shaders.ts`, and `scene.ts`.
  - When executing sequentially (`US1 -> US2 -> US3 -> US4`), edits to shared files (`analysis.ts`, `shaders.ts`, `scene.ts`, `tests/solar-loom.test.ts`) compose cleanly without conflicts or intermediate typecheck failures.
- **Polish (`Phase 7`)**: Depends on `Phase 6` (`T021`); runs `T022`/`T023` in parallel followed by `T024`.

### Parallel Opportunities Within Stories

- **US2**: `T007` (`analysis.ts`) and `T008` (`shaders.ts`) have zero shared files and can execute in parallel before `T009` (`scene.ts`) and `T010` (`tests/solar-loom.test.ts`).
- **US3**: `T011` (`post.ts`), `T012` (`geometry.ts`), and `T013` (`shaders.ts`) touch strictly disjoint files and can execute in parallel before `T014` (`scene.ts`) and `T015` (`tests/solar-loom.test.ts`).
- **US4**: `T016` (`logic.ts`), `T017` (`analysis.ts`), `T018` (`geometry.ts`), and `T019` (`shaders.ts`) touch strictly disjoint files and can execute in parallel before `T020` (`scene.ts`) and `T021` (`tests/solar-loom.test.ts`).
- **Polish**: `T022` (`docs/PRODUCT_SPEC.md`) and `T023` (`docs/TECHNICAL_ARCHITECTURE.md`) can execute in parallel before `T024`.

---

## Parallel Example: User Story 3

```bash
# Run disjoint GPU & geometry anti-aliasing tasks together:
Task: "T011 [P] [US3] Adaptive HiDPI MSAA + ldrTarget + FXAA_FRAG in src/scenarios/solar-loom/post.ts"
Task: "T012 [P] [US3] Raise FAR_RIBBON_SAMPLES to 48 in src/scenarios/solar-loom/geometry.ts"
Task: "T013 [P] [US3] Remove ign discards and add fwidth rail AA in src/scenarios/solar-loom/shaders.ts"
# Then integrate in scene.ts (T014) and verify contracts in tests/solar-loom.test.ts (T015).
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete `Phase 1` (`T001` baseline) and `Phase 2` (`T002`–`T003` v12 versioning + ADR 0013 check).
2. Complete `Phase 3` (`T004`–`T006` hybrid `musicalPace` speed & FOV).
3. **STOP & VALIDATE**: Run `npm run typecheck && node --test tests/solar-loom.test.ts` to verify driving `~135–195 km/h` / `~95°–122°` pacing independently before proceeding.

### Incremental Delivery

1. `Setup + Foundational` (`T001`–`T003`) -> Green v12 version baseline.
2. `US1` (`T004`–`T006`) -> Hybrid musical-pace speed & FOV verified.
3. `US2` (`T007`–`T010`) -> Hue-pure `Blue -> Yellow -> Red` star, foreground harmony, and `1.65 s` cooling verified.
4. `US3` (`T011`–`T015`) -> HiDPI MSAA + FXAA + stipple-free distant AA verified.
5. `US4` (`T016`–`T021`) -> Complete Comet removal and uninterrupted alternating corridor acts verified.
6. `Polish` (`T022`–`T024`) -> Official `docs/` synchronized to `v12` and all verification gates passing.
