# Tasks: Enhance Scenario Musical Dynamics

**Input**: Design documents from `/specs/001-enhance-scenario-dynamics/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/dynamics-api.md](./contracts/dynamics-api.md), [quickstart.md](./quickstart.md)

**Tests**: Unit tests are included per Constitution Principle VII (`npm test` via `node --test`) to validate determinism, seam continuity, silence immunity, FOV range, archway clearance, and valley/buildup invariants on all pure modules.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`)
- Exact file paths are included in every task description

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish the shared pure dynamics module scaffold and type definitions without touching core controller, audio, or backend infrastructure.

- [X] T001 Create pure shared dynamics module scaffold with exported types `TimeSpan` (`data-model.md#timespan`: `TimeSpan.t0`, `TimeSpan.t1`), `NormalizationOptions` (`data-model.md#normalizationoptions`: `NormalizationOptions.lowQ`, `NormalizationOptions.highQ`, `NormalizationOptions.minSpread`), `ClimaxOptions` (`data-model.md#climaxoptions`: `ClimaxOptions.share`, `ClimaxOptions.minSpanS`, `ClimaxOptions.minGapS`, `ClimaxOptions.startFrame`, `ClimaxOptions.endFrame`), and `ArcSignals` (`data-model.md#arcsignals`: `ArcSignals.valley`, `ArcSignals.buildup`) in `src/scenarios/dynamics.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Implement and unit-test all pure, Worker-safe signal-shaping and interval-selection helpers in `src/scenarios/dynamics.ts` that both Synthwave Dimension and Voxel Dreamscape depend on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T002 Implement `meanCenteredNormalize`, `sigmoidSlope`, `sigmoidResponse`, and `boostSlopeContrast` per `contracts/dynamics-api.md` and `data-model.md` (`NormalizationOptions.lowQ`, `NormalizationOptions.highQ`, `NormalizationOptions.minSpread`) in `src/scenarios/dynamics.ts`
- [X] T003 Implement `selectClimaxSpans` and `valleyAndBuildupCurves` per `contracts/dynamics-api.md` and `data-model.md` (`TimeSpan.t0`, `TimeSpan.t1`, `ClimaxOptions.share`, `ClimaxOptions.minSpanS`, `ClimaxOptions.minGapS`, `ClimaxOptions.startFrame`, `ClimaxOptions.endFrame`, `ArcSignals.valley`, `ArcSignals.buildup`) in `src/scenarios/dynamics.ts`
- [X] T004 Create invariant unit tests for `meanCenteredNormalize`, `sigmoidSlope`, `sigmoidResponse`, `boostSlopeContrast`, `selectClimaxSpans`, and `valleyAndBuildupCurves` (determinism, monotonicity, compressed-track centering, silence immunity, `< 15 s` short-track graceful degradation, numeric valley/buildup peak separation `>= 0.4` vs. steady `<= 0.15`, bounds) in `tests/dynamics.test.ts`

**Checkpoint**: Shared pure math foundation verified via `node --test tests/dynamics.test.ts` — user story implementation can now begin.

---

## Phase 3: User Story 1 - Expressive Terrain Dynamics & Contrast Across All Music Styles (Priority: P1) 🎯 MVP

**Goal**: Upgrade road and Nether rail elevation profiles in both scenarios with mean-centered piecewise intensity normalization, smooth `tanh` S-curve slope saturation, and bounded iterative minimum elevation contrast (while keeping silent tracks 100% flat).

**Independent Test**: Play or simulate three contrasting tracks (high-dynamic-range, heavily loudness-compressed, and low-contrast non-silent) plus silence in both scenarios and verify smooth S-curved slopes with zero flat clipping plateaus, balanced climbs/descents around average loudness, boosted gentle relief on low-contrast non-silent tracks, and 100% flat paths on silence.

### Implementation for User Story 1

- [X] T005 [P] [US1] Update `intensityTrack` and `createTrackPath` to use `meanCenteredNormalize`, symmetric `sigmoidSlope`, and `boostSlopeContrast` (preserving calm-ending flattening and epilogue slowdown) in `src/scenarios/synthwave/path.ts`
- [X] T006 [P] [US1] Update `intensityCurves` (`detail`, `section`, `mood`) and `buildPace` Nether slope loop to use `meanCenteredNormalize`, asymmetric `sigmoidSlope`, and per-visit `boostSlopeContrast` in `src/scenarios/voxel/path.ts`
- [X] T007 [P] [US1] Increment `synthwaveLogic.version` from `17` to `18` with changelog note in `src/scenarios/synthwave/logic.ts`
- [X] T008 [P] [US1] Increment `voxelLogic.version` from `35` to `36` with changelog note in `src/scenarios/voxel/logic.ts`

### Tests for User Story 1

- [X] T009 [P] [US1] Add unit tests for Synthwave S-curve slope saturation (no flat clipping plateau), compressed-track mean-centered climbs/descents, low-contrast minimum relief boost, silence flatness, 10-minute synthetic timeline path build bounds, and version 18 in `tests/world.test.ts`
- [X] T010 [P] [US1] Add unit tests for Voxel mean-centered intensity curves, Nether asymmetric S-curve slope saturation, per-visit low-contrast boost, silence flatness, 10-minute synthetic timeline path build bounds, and version 36 in `tests/voxel.test.ts`

**Checkpoint**: User Story 1 (MVP) is complete and independently verifiable via `npm run typecheck` and `node --test tests/dynamics.test.ts tests/world.test.ts tests/voxel.test.ts`.

---

## Phase 4: User Story 2 - Dynamic Field of View & Slope-Responsive Atmosphere (Priority: P1)

**Goal**: Add speed/slope-driven dynamic vertical FOV and slope-responsive color temperature to Synthwave Dimension, slope-responsive Nether haze/ambient warmth to Voxel Dreamscape, and S-curved reactive lighting responses to both scenarios.

**Independent Test**: Verify Synthwave `fovAt(t)` spans at least `18°` (`60°..86°`) and returns to `70°` on calm endings/epilogue, Synthwave road/mountain/horizon colors shift cooler on climbs and warmer on descents, Voxel Nether haze warms toward fiery lava-orange on steep descents and darkens on flats/climbs, and reactive parameters follow an S-curve in both scenarios.

### Implementation for User Story 2

- [X] T011 [P] [US2] Implement `SynthwavePath.fovAt` (`data-model.md#synthwavepath`, `60°..86°`, neutral `70°` on calm endings/epilogue, `0.35 s` smoothing) inside `createTrackPath` in `src/scenarios/synthwave/path.ts`
- [X] T012 [P] [US2] Apply `sigmoidResponse` to reactive bands in `interpret` and bake `SynthwaveSegment.roadSlope` (`data-model.md#synthwavesegment`) on near segments in `src/scenarios/synthwave/logic.ts`
- [X] T013 [US2] Sample `SynthwaveSegment.roadSlope` statelessly at `distance = -cameraPosition.z` and wire shared `uSlopeTemp` uniform into `SKY_COLOR` and `TERRAIN_FRAGMENT` (cooler blue-violet climbs, warmer magenta-orange descents) in `src/scenarios/synthwave/scene.ts` (depends on T012)
- [X] T014 [P] [US2] Apply `sigmoidResponse` to band pulses in `pulseOf` in `src/scenarios/voxel/cavePulse.ts`
- [X] T015 [P] [US2] Apply `sigmoidResponse` to reactive features in `interpret` and bake `VoxelSegment.netherSlope` (`data-model.md#voxelsegment`) in `src/scenarios/voxel/logic.ts`
- [X] T016 [US2] Sample `VoxelSegment.netherSlope` statelessly when `this.inNether` to smoothly modulate Nether `uHorizon`, `uZenith`, `uAmbUp`, and `uAmbDown` between obsidian-crimson and fiery lava-orange in `src/scenarios/voxel/scene.ts` (depends on T015)

### Tests for User Story 2

- [X] T017 [P] [US2] Add unit tests for Synthwave `fovAt` range (`>= 18°` span, `[60°, 86°]` bounds, `70°` calm ending/epilogue settling), S-curved `interpret`, and `roadSlope` seam continuity and determinism in `tests/world.test.ts`
- [X] T018 [P] [US2] Add unit tests for Voxel S-curved `interpret` and `cavePulse`, and `netherSlope` presence/nullability, seam continuity, and determinism in `tests/voxel.test.ts`

**Checkpoint**: User Stories 1 and 2 are both independently functional and verified.

---

## Phase 5: User Story 3 - Climax Archway Landmarks on Peak Musical Passages (Priority: P2)

**Goal**: Deterministically place luminous geometric climax archways along the top 15%–20% most intense passages in Synthwave Dimension (1 instanced draw call) and voxel-native nether-brick climax archways along the top 20% most intense passages inside each Nether visit in Voxel Dreamscape (0 extra draw calls, portal-cleared).

**Independent Test**: Verify archways appear exclusively inside the target top-intensity spans, align cleanly with road/rail elevation, never collide with portals or camera sightlines, reproduce identically across replays, and never spawn on silent tracks.

### Implementation for User Story 3

- [X] T019 [P] [US3] Add memoized `synthwaveClimaxSpans(timeline)` (top 18% share within 15%–20%, excluding calm-ending window when `calmness > 0.5`) in `src/scenarios/synthwave/path.ts`
- [X] T020 [US3] Bake `SynthwaveSegment.archways` (`data-model.md#synthwavesegment`, stride-3 `[d, roadY, intensity]` at `32 m` spacing with origin-point ownership on near segments only) in `src/scenarios/synthwave/logic.ts` (depends on T019)
- [X] T021 [US3] Render climax archways via one scene-level `THREE.InstancedMesh` (capacity 128 with explicit `Math.min(count, 128)` overflow clamping, octagonal neon gate geometry clear of `±12 m` road and `2.4 m` eye height, sharing `uGlow`, `uSlopeTemp`, and `uFog`, disposed in `dispose()`) in `src/scenarios/synthwave/scene.ts` (depends on T020)
- [X] T022 [P] [US3] Add memoized `netherClimaxSpans(timeline)` selecting the top 20% intensity spans inside each Nether visit in `src/scenarios/voxel/schedule.ts`
- [X] T023 [P] [US3] Extend `buildNetherVolume` with optional `archwayAt?: (bd: number) => boolean` to place nether-brick columns (`bx = ±3, y = dl..dl + 6`), corbels (`bx = ±2, y = dl + 5`), lintel (`bx = -3..3, y = dl + 6`), and pulsing `B.netherGlowstone` keystone (`bx = 0, y = dl + 6`) while enforcing `> 4` rows portal clearance in `src/scenarios/voxel/nether.ts`
- [X] T024 [US3] Wire `netherClimaxSpans` (aligned to `bd % 8 === 0` bridge pillars) into `buildNetherVolume` inside `generateSegment` in `src/scenarios/voxel/logic.ts` (depends on T022, T023)

### Tests for User Story 3

- [X] T025 [P] [US3] Add unit tests for Synthwave `synthwaveClimaxSpans` (target 15%–20% share prior to min-span/calm-ending filtering, empty on silence, excluded on calm endings, graceful on `< 15 s` short tracks) and `archways` origin-point ownership and replay determinism in `tests/world.test.ts`
- [X] T026 [P] [US3] Add unit tests for Voxel `netherClimaxSpans` (target top 20% per visit prior to min-span/portal filtering, graceful on `< 15 s` short tracks and zero-Nether-visit tracks) and Nether archway placement verifying zero portal overlap (`> 4` rows margin), zero rail obstruction (`bx = 0, y = dl + 1`), and vertical clearance (`y >= dl + 6`) in `tests/voxel.test.ts`

**Checkpoint**: User Stories 1, 2, and 3 are all independently functional and verified.

---

## Phase 6: User Story 4 - Musical Valleys & Pre-Climax Buildup Contrast (Priority: P3)

**Goal**: Detect musical valleys and pre-climax buildups deterministically in both scenarios and map them to serene valley visuals and rising pre-drop anticipation visuals without frame-history state.

**Independent Test**: On a track with a clear breakdown valley followed by a rising buildup into a chorus/Nether visit, verify Synthwave unveils clearer stars, a calmer solar halo, and gentler embers during valleys while heightening solar/horizon tension during buildups, and Voxel elevates serene floating cubes during Overworld valleys while intensifying cube shimmer and portal glow ahead of cave/Nether transitions.

### Implementation for User Story 4

- [X] T027 [P] [US4] Add memoized `synthwaveArcSignals(timeline)` returning `ArcSignals` (`data-model.md#arcsignals`: `ArcSignals.valley`, `ArcSignals.buildup`) in `src/scenarios/synthwave/path.ts`
- [X] T028 [US4] Bake `SynthwaveSegment.valley` and `SynthwaveSegment.buildup` (`data-model.md#synthwavesegment`) on near segments in `src/scenarios/synthwave/logic.ts` (depends on T027)
- [X] T029 [US4] Sample `valley` and `buildup` statelessly at `distance = -cameraPosition.z` and wire `uValley` (clearer stars, softer solar halo, gentler ember drift) and `uBuildup` (intensified solar halo and horizon glow) into `SKY_COLOR` and `EMBER_VERTEX` in `src/scenarios/synthwave/scene.ts` (depends on T028)
- [X] T030 [P] [US4] Add memoized `voxelArcSignals(timeline)` returning `ArcSignals` (`data-model.md#arcsignals`: `ArcSignals.valley`, `ArcSignals.buildup`) blending musical buildup with deterministic `4 s` pre-transition ramps before scheduled cave mouths and Nether entry portals in `src/scenarios/voxel/path.ts`
- [X] T031 [US4] Bake `VoxelSegment.valley` and `VoxelSegment.buildup` (`data-model.md#voxelsegment`) in `src/scenarios/voxel/logic.ts` (depends on T030)
- [X] T032 [US4] Sample `valley` and `buildup` statelessly at `distance = -cameraPosition.z` and wire `uValley` (elevated serene Overworld floating cubes respecting `CUBE_CLEAR_X`/`CUBE_CLEAR_Y`) and `uBuildup` (heightened cube shimmer and portal block glow) into `CUBE_VERTEX`, `CUBE_FRAGMENT`, and `COMMON` in `src/scenarios/voxel/scene.ts` (depends on T031)

### Tests for User Story 4

- [X] T033 [P] [US4] Add unit tests for Synthwave `synthwaveArcSignals` (synthetic breakdown/buildup peak `>= 0.4` vs. steady `<= 0.15`), `valley`/`buildup` seam continuity, arbitrary-time determinism, and silence zeroing in `tests/world.test.ts`
- [X] T034 [P] [US4] Add unit tests for Voxel `voxelArcSignals` (synthetic breakdown/buildup peak `>= 0.4` vs. steady `<= 0.15`, pre-cave and pre-Nether transition ramp-up, zero-Nether-visit handling), `valley`/`buildup` seam continuity, and silence zeroing in `tests/voxel.test.ts`

**Checkpoint**: All 4 user stories (all 11 enhancements) are complete and independently verified.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Synchronize project documentation and run all mandatory quality and build gates.

- [X] T035 [P] Update Synthwave Dimension (v18) and Voxel Dreamscape (v36) behavior descriptions in `docs/PRODUCT_SPEC.md`
- [X] T036 [P] Document `src/scenarios/dynamics.ts` and the v18/v36 scenario enhancements in `docs/TECHNICAL_ARCHITECTURE.md`
- [X] T037 Run mandatory verification gates (`npm run typecheck`, `npm test`, `npm run build`) and verify all quickstart checklist items in `specs/001-enhance-scenario-dynamics/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — starts immediately.
- **Foundational (Phase 2)**: Depends on Setup (T001) — **BLOCKS all user stories**.
- **User Stories (Phases 3–6)**: All depend on Foundational (Phase 2) completion.
  - Within each scenario, `path.ts` → `logic.ts` → `scene.ts` is the natural data-flow order.
  - Across scenarios, **Synthwave Dimension** tasks and **Voxel Dreamscape** tasks touch completely disjoint files and can always execute in parallel!
- **Polish (Phase 7)**: Depends on all desired user stories being complete.

### User Story Dependencies

- **User Story 1 (P1 — MVP)**: Starts immediately after Phase 2. Establishes S-curved slope & mean-centered intensity curves.
- **User Story 2 (P1)**: Starts after US1's `path.ts` changes (`T005`, `T006`) so FOV and slope uniforms read the upgraded S-curved slopes.
- **User Story 3 (P2)**: Starts after US1's `path.ts` intensity curves (`T005`, `T006`); completely independent of US2's shaders.
- **User Story 4 (P3)**: Starts after US1's `path.ts` intensity curves (`T005`, `T006`); independent of US3.

### Parallel Opportunities

- **Cross-Scenario Parallelism**: Every Synthwave task (`src/scenarios/synthwave/*`, `tests/world.test.ts`) can run in parallel with its Voxel counterpart (`src/scenarios/voxel/*`, `tests/voxel.test.ts`).
- **Within Phase 3 (US1)**: `T005`, `T006`, `T007`, `T008` touch 4 separate files and can run in parallel; `T009` and `T010` can run in parallel.
- **Within Phase 4 (US2)**: `T011`, `T012`, `T014`, `T015` can run in parallel; then `T013` and `T016` in parallel; then `T017` and `T018` in parallel.
- **Within Phase 5 (US3)**: `T019`, `T022`, `T023` can run in parallel; then `T020` and `T024`; then `T021`; then `T025` and `T026` in parallel.
- **Within Phase 6 (US4)**: `T027` and `T030` in parallel; `T028` and `T031` in parallel; `T029` and `T032` in parallel; `T033` and `T034` in parallel.

---

## Parallel Example: User Story 2

```text
# Parallel wave 1 (pure logic & path updates across both scenarios):
T011 [P] [US2] Implement SynthwavePath.fovAt in src/scenarios/synthwave/path.ts
T012 [P] [US2] S-curve interpret + bake roadSlope in src/scenarios/synthwave/logic.ts
T014 [P] [US2] S-curve band pulses in src/scenarios/voxel/cavePulse.ts
T015 [P] [US2] S-curve interpret + bake netherSlope in src/scenarios/voxel/logic.ts

# Parallel wave 2 (Three.js scene updates across both scenarios):
T013 [US2] Wire uSlopeTemp into shaders in src/scenarios/synthwave/scene.ts
T016 [US2] Wire slope-responsive Nether haze in src/scenarios/voxel/scene.ts

# Parallel wave 3 (unit tests across both scenarios):
T017 [P] [US2] Synthwave FOV/slope/interpret unit tests in tests/world.test.ts
T018 [P] [US2] Voxel cavePulse/netherSlope/interpret unit tests in tests/voxel.test.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (Setup) and Phase 2 (Foundational `src/scenarios/dynamics.ts` + `tests/dynamics.test.ts`).
2. Complete Phase 3 (User Story 1: S-curve slopes, mean-centered normalization, min elevation contrast, version bumps `18` / `36`).
3. **STOP and VALIDATE**: Run `npm run typecheck` and `npm test` to verify core terrain dynamics across high-DR, compressed, low-contrast, and silent tracks.

### Incremental Delivery

1. Setup + Foundational → Pure dynamics math tested and ready.
2. Add User Story 1 (P1) → Expressive terrain dynamics in both scenarios (MVP).
3. Add User Story 2 (P1) → Dynamic FOV, slope-responsive atmosphere, and S-curved lighting.
4. Add User Story 3 (P2) → Climax archways in Synthwave and Voxel Nether.
5. Add User Story 4 (P3) → Musical valley and pre-climax buildup visual arcs.
6. Polish (Phase 7) → Sync `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`, then run `npm run typecheck`, `npm test`, and `npm run build`.
