# Tasks: The Solar Loom — Stationary 3D Deep-Space Galaxies, Calm Intro, Stable Exclusive Landmarks & Artifact-Free Asteroids

**Input**: Design documents from `/specs/008-solar-loom-cosmic-fixes/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/solar-loom-v8-contracts.md`, `quickstart.md`

**Tests**: Automated pure-Node invariant tests (`tests/seed.test.ts`, `tests/solar-loom.test.ts`) are included per Constitution Principle VII and `spec.md` Success Criteria `SC-001`–`SC-006`.

**Organization**: Tasks are grouped by user story (`US1`–`US5`) to enable independent implementation and verification of each increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same wave)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`) for user story phases only
- Exact file paths are included in every task description

## Path Conventions

- Single-project TypeScript repository at root (`src/`, `tests/`, `docs/`)
- Shared minimal identity touchpoints: `src/world/identity/seed.ts`, `src/scenarios/types.ts`, `src/App.tsx`
- Scenario implementation confined to: `src/scenarios/solar-loom/` (`logic.ts`, `analysis.ts`, `geometry.ts`, `shaders.ts`, `scene.ts`, `post.ts`)
- Sibling scenarios untouched: `src/scenarios/voxel/`, `src/scenarios/synthwave/`, `server/`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Confirm the repository builds and existing tests pass cleanly before modifying shared identity or Solar Loom modules.

- [X] T001 Run `npm run typecheck` and `npm test` from repository root to establish a clean baseline across `src/` and `tests/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Introduce minimal, backward-compatible shared opt-in version-independent song seed support (`createSongSignatureSeed`, `createScenarioSeed`, `ScenarioLogic.stableSongSeed`) and advance `solarLoomLogic` to version `8` without altering `createWorldSeed`, `world.worker.ts`, `Experience`, `Voxel Dreamscape`, or `Synthwave Dimension`.

**⚠️ CRITICAL**: Complete this phase before beginning user story implementation.

- [X] T002 [P] Add `ScenarioSeedOptions` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `ScenarioSeedOptions.stableSongSeed`, `ScenarioSeedOptions.generationVersion`), `createSongSignatureSeed`, and `createScenarioSeed` in `src/world/identity/seed.ts` per `specs/008-solar-loom-cosmic-fixes/contracts/solar-loom-v8-contracts.md` while keeping `createWorldSeed` untouched
- [X] T003 [P] Add optional `stableSongSeed?: boolean` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `ScenarioLogic.stableSongSeed`) to `ScenarioLogic` in `src/scenarios/types.ts`
- [X] T004 Wire `createScenarioSeed` honoring `definition.logic.stableSongSeed` in `src/App.tsx` (depends on T002, T003)
- [X] T005 [P] Advance `solarLoomLogic.version` from `7` to `8` and enable `stableSongSeed: true` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `ScenarioLogic.stableSongSeed`) in `src/scenarios/solar-loom/logic.ts` (depends on T003)
- [X] T006 [P] Add unit tests verifying unchanged `createWorldSeed`, version-independent `createSongSignatureSeed`, and opt-in `createScenarioSeed` behavior in `tests/seed.test.ts` (depends on T002)

**Checkpoint**: Shared opt-in song-signature seeding is active for Solar Loom v8 while `Voxel Dreamscape` and `Synthwave Dimension` continue using `createWorldSeed` unchanged.

---

## Phase 3: User Story 1 - Stationary, Distant, Slowly Rotating 3D Deep-Space Galaxies (Priority: P1) 🎯 MVP

**Goal**: Anchor every background galaxy at an immovable 3D world-space coordinate far beside the highway with a fixed edge-on-safe 3D disk frame, render genuine volumetric 3D multi-slab depth + oblate spheroidal bulge + equatorial dust occlusion, and slow internal spin by `~20×` to a smooth astronomical cadence.

**Independent Test**: Run `npm test` for stationary `P_gal` (`dP_gal/dt === 0`), `>= 2,600 m` polyline clearance, `<= 10°` peak radius, `3–4` forward-visible galaxies, non-zero 3D `apparentTiltRad` shift during passage, `<= 1.5°/s` spin rate, and Star/BH/inter-galaxy clearance invariants; visually confirm zero independent up/down drift, deep-space highway separation, perceptible 3D parallax, and glacial rotation on dynamic curved/rolling tracks.

### Implementation & Verification for User Story 1

- [X] T007 [US1] Refactor `BackgroundGalaxySpec`, `ResolvedGalaxyState`, `buildGalaxyScheduleForPath`, `resolveGalaxyState`, and `galaxySpinPhase` (and export galaxy invariant constants per `specs/008-solar-loom-cosmic-fixes/contracts/solar-loom-v8-contracts.md`) in `src/scenarios/solar-loom/analysis.ts`, implementing every constrained field per `specs/008-solar-loom-cosmic-fixes/data-model.md`: `BackgroundGalaxySpec.index`, `BackgroundGalaxySpec.passTimeS`, `BackgroundGalaxySpec.worldX`, `BackgroundGalaxySpec.worldY`, `BackgroundGalaxySpec.worldZ`, `BackgroundGalaxySpec.physicalRadiusM`, `BackgroundGalaxySpec.diskUx`, `BackgroundGalaxySpec.diskUy`, `BackgroundGalaxySpec.diskUz`, `BackgroundGalaxySpec.diskVx`, `BackgroundGalaxySpec.diskVy`, `BackgroundGalaxySpec.diskVz`, `BackgroundGalaxySpec.diskNx`, `BackgroundGalaxySpec.diskNy`, `BackgroundGalaxySpec.diskNz`, `BackgroundGalaxySpec.armCount`, `BackgroundGalaxySpec.paletteVariant`, `BackgroundGalaxySpec.seedPhase`, `BackgroundGalaxySpec.spinDirection`, `BackgroundGalaxySpec.spinScale`, `BackgroundGalaxySpec.morphology`, `ResolvedGalaxyState.visible`, `ResolvedGalaxyState.dirX`, `ResolvedGalaxyState.dirY`, `ResolvedGalaxyState.dirZ`, `ResolvedGalaxyState.relCamX`, `ResolvedGalaxyState.relCamY`, `ResolvedGalaxyState.relCamZ`, `ResolvedGalaxyState.distM`, `ResolvedGalaxyState.apparentRadiusRad`, `ResolvedGalaxyState.visibility`, and `ResolvedGalaxyState.apparentTiltRad`
- [X] T008 [P] [US1] Rewrite `GALAXY_FRAG` in `src/scenarios/solar-loom/shaders.ts` for fixed-3D-frame volumetric 5-slab integration, analytic 3D oblate spheroidal bulge, front-to-back equatorial dust transmittance, early bounding-sphere rejection, and `dstAlpha = 0.0` preserving all three morphologies per the volumetric uniform contract in `specs/008-solar-loom-cosmic-fixes/contracts/solar-loom-v8-contracts.md`
- [X] T009 [US1] Update galaxy pool material uniforms and per-frame state upload (`uDiskU`, `uDiskV`, `uDiskN`, `uGalCamRel`, `uGalRadiusRad`, `uSpinAngle`, `uVisibility`) in `src/scenarios/solar-loom/scene.ts` to bind `BackgroundGalaxySpec` and `resolveGalaxyState` outputs (depends on T007, T008)
- [X] T010 [P] [US1] Add and update pure-Node invariant tests for stationary 3D `P_gal` (`dP_gal/dt === 0`), minimum polyline/Star/BH/inter-galaxy clearances, `[5.5°, 9.2°]` peak apparent scale (`<= 10°`), `3–4` forward-visible staggered galaxies, 3D `apparentTiltRad` perspective shift during passage, and `<= 1.5°/s` slow astronomical spin in `tests/solar-loom.test.ts` (depends on T007)

**Checkpoint**: User Story 1 is independently complete and verifiable — galaxies are immovable in 3D space, visibly distant and volumetric, and rotate glacially slowly.

---

## Phase 4: User Story 2 - Completely Flicker-Free Cratered Asteroid Surfaces (Priority: P1)

**Goal**: Eliminate `100%` of `NaN`-induced black pixel dots on crater bowls/rims, backlit half-vector `NaN`s, rotational crater shimmer, `380 m` distance LOD pop, and bloom-prefilter `NaN` flashes across basaltic, volcanic fire, and glacial ice asteroids (and the meteor nucleus).

**Independent Test**: Verify GLSL safety and anti-aliasing static assertions in `tests/solar-loom.test.ts` and inspect close-up rotating basaltic, volcanic fire, and glacial ice asteroids across full `360°` rotations for zero dark/bright pixel speckles or reflection fireflies.

### Implementation & Verification for User Story 2

- [X] T011 [US2] Add `safeNormalize` and guard every `dot(...)` / `pow(1.0 - ndotv, ...)` and `normalize(l + v)` call (`clamp(dot(...), 0.0, 1.0)` and `pow(max(1.0 - ndotv, 0.0), exp)`) across `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`, `COMET_CORE_FRAG`, `CRYSTAL_FRAG`, and remaining surface shaders in `src/scenarios/solar-loom/shaders.ts` per Section 5 of `specs/008-solar-loom-cosmic-fixes/data-model.md`
- [X] T012 [US2] Add analytical object-space `pxChord` crater gradient anti-aliasing, soft slope compression, distance-broadened specular roughness, unwarped `nFine` noise sampling, and smooth `180–340 m` crater LOD fade in `ASTEROID_FRAG` in `src/scenarios/solar-loom/shaders.ts` per Section 5 of `specs/008-solar-loom-cosmic-fixes/data-model.md` (depends on T011)
- [X] T013 [P] [US2] Replace `min(c, vec3(20.0))` with portable IEEE-754 `finiteClamp(vec3 c, float hi)` in `BLOOM_DOWN_FRAG` in `src/scenarios/solar-loom/post.ts` per Section 5 of `specs/008-solar-loom-cosmic-fixes/data-model.md`
- [X] T014 [US2] Add static shader safety invariant assertions verifying bounded `dot` clamps, `safeNormalize`, analytical `pxChord` crater AA in `src/scenarios/solar-loom/shaders.ts`, and `finiteClamp` in `src/scenarios/solar-loom/post.ts` inside `tests/solar-loom.test.ts` (depends on T012, T013)

**Checkpoint**: User Story 2 is independently complete — cratered asteroids and bloom prefiltering are mathematically `NaN`-free and analytically anti-aliased across all distances.

---

## Phase 5: User Story 3 - Calm, Uncluttered 20-Second Musical Opening (Priority: P1)

**Goal**: Guarantee that the entire forward view remains visually clear of asteroids, tunnel rings, floating rings, vertical megastructure spires/conduits, and cosmic landmarks throughout `[0, 20.0 s]` on normal-length tracks (`>= 50 s`), scaling gracefully on shorter tracks (`< 50 s`) and staying completely open on silent tracks.

**Independent Test**: Run `npm test` confirming `introClearS === 20.0` on `>= 50 s` tracks, `introRevealAt(t, introClearS) === 0` for all `t <= introClearS`, zero `CorridorZoneSpan`s and zero emitted spires/conduits before `introPhysicalStartS`, proportional short-track scaling, and silent-track quietness; verify visually that `[0, 20 s]` shows only highway, Living Star, sky, and distant stationary galaxies.

### Implementation & Verification for User Story 3

- [X] T015 [US3] Export `INTRO_VISIBLE_QUIET_S` and `INTRO_REVEAL_FADE_S`, implement pure stateless `introRevealAt`, populate `introClearS` and `introPhysicalStartS` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `SolarLoomAnalysis.introClearS`, `SolarLoomAnalysis.introPhysicalStartS`), and enforce `span.t0 >= introPhysicalStartS` in `buildCorridorZones` in `src/scenarios/solar-loom/analysis.ts`
- [X] T016 [P] [US3] Enforce `ts >= analysis.introPhysicalStartS` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `SolarLoomAnalysis.introPhysicalStartS`) in `emitSpiresForRange` in `src/scenarios/solar-loom/geometry.ts` so zero vertical spires or conduits generate inside the calm opening (depends on T015)
- [X] T017 [P] [US3] Add `uniform float uIntroReveal;` with early `uIntroReveal <= 0.001` discard and IGN dither horizon dissolve to all 8 corridor fragment shaders (`RING_FRAG`, `TORUS_FRAG`, `SPIRE_FRAG`, `CONDUIT_FRAG`, `ASTEROID_FRAG`, `FAR_RING_FRAG`, `FAR_SPIRE_FRAG`, `FAR_ASTEROID_FRAG`) in `src/scenarios/solar-loom/shaders.ts` per Section 5 of `specs/008-solar-loom-cosmic-fixes/contracts/solar-loom-v8-contracts.md` (depends on T012)
- [X] T018 [US3] Bind a shared `this.uIntroReveal` uniform object to all 8 corridor materials (`ringMat`, `torusMat`, `spireMat`, `pillarMat`, `astMat`, `farRingMat`, `farSpireMat`, `farAstMat`) and update it once per frame via `introRevealAt(trackTime, analysis.introClearS)` in `src/scenarios/solar-loom/scene.ts` (depends on T015, T017)
- [X] T019 [P] [US3] Add pure-Node invariant tests for `introClearS`, `introPhysicalStartS`, `introRevealAt`, corridor zone start bounds, spire/conduit emission bounds, short-track (`< 50 s`) proportional scaling, and silent-track emptiness in `tests/solar-loom.test.ts` (depends on T015, T016)

**Checkpoint**: User Story 3 is independently complete — the first `20.0 s` forward horizon is completely calm and uncluttered on every normal-length track, with smooth distant corridor emergence after `20.0 s`.

---

## Phase 6: User Story 4 - Stable Song Signature & Exclusive Cosmic Landmark With Rare Meteors (Priority: P2)

**Goal**: Ensure every non-silent song in production receives strictly one exclusive signature landmark (`Black Hole XOR Meteor/Comet`) with rare Meteors (`~15%–20%`) and optional independent calm/harmonic `nebulaRift` sky atmosphere, while local development mode (`IS_DEV`) obligatorily spawns both cleanly separated beyond the calm opening, and each song's full cosmic signature stays frozen across future scenario version increments.

**Independent Test**: Run `npm test` over a diverse multi-genre synthetic catalog verifying production `macroEvents.length === 1` (`Black Hole XOR Meteor/Comet`), `~15%–20%` Meteor ratio, independent `nebulaRift` on calm/harmonic tracks, mandatory non-overlapping dual landmarks under `devBothLandmarks: true`, post-intro `startS >= introClearS + 1.0` bounds, and 100% signature invariance across simulated version bumps.

### Implementation & Verification for User Story 4

- [X] T020 [US4] Implement `AnalyzeSolarLoomOptions`, Worker/Node-safe `IS_DEV` detection, independent atmospheric `nebulaRift`, `devBothLandmarks` tracking, and pure quantized musical `selectMacroEvents` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `AnalyzeSolarLoomOptions.devBothLandmarks`, `SolarLoomAnalysis.nebulaRift`, `SolarLoomAnalysis.devBothLandmarks`, `MacroEventKind`) in `src/scenarios/solar-loom/analysis.ts`, enforcing production exclusive `Black Hole XOR Meteor` (`~15%–20%` rare Meteor, zero `worldSeed` tie-break, zero `'asteroid-belt'`/`'nebula-rift'` competition), mandatory non-overlapping DEV dual-landmark separation, and `event.startS >= introClearS + 1.0` (depends on T015)
- [X] T021 [US4] Update background nebula rift lookup in `src/scenarios/solar-loom/scene.ts` to read `analysis.nebulaRift` (citing `specs/008-solar-loom-cosmic-fixes/data-model.md`: `SolarLoomAnalysis.nebulaRift`) directly instead of searching `analysis.macroEvents` (depends on T020)
- [X] T022 [P] [US4] Add pure-Node invariant tests in `tests/solar-loom.test.ts` verifying production exclusive `Black Hole XOR Meteor/Comet` selection, `~15%–20%` rare Meteor calibration across a diverse synthetic catalog, independent calm/harmonic `nebulaRift`, mandatory DEV dual-landmark presence & non-overlap separation, post-intro `startS >= introClearS + 1.0`, silent-track zero landmarks, and cross-version full-signature invariance via `createScenarioSeed` (depends on T002, T005, T020)

**Checkpoint**: User Story 4 is independently complete — production songs have permanent, exclusive cosmic signatures with rare Meteors, while DEV mode always enables testing both landmarks cleanly.

---

## Phase 7: User Story 5 - Determinism, Isolation & Smooth 60 FPS Performance (Priority: P3)

**Goal**: Confirm arbitrary-time stateless reconstruction across all Solar Loom v8 outputs, zero regressions in `Voxel Dreamscape` and `Synthwave Dimension`, clean TypeScript compilation, and production bundle integrity.

**Independent Test**: Execute `npm run typecheck`, `npm test`, and `npm run build` and verify every suite passes with `0` errors and `0` modifications to sibling scenarios.

### Verification & Integration for User Story 5

- [X] T023 [US5] Update and verify end-to-end determinism, out-of-order arbitrary-timestamp evaluation (`resolveGalaxyState`, `introRevealAt`, `interpret`, `generateSegment`), and v8 regression assertions in `tests/solar-loom.test.ts` (depends on T010, T014, T019, T022)
- [X] T024 [US5] Run `npm run typecheck`, `npm test` (confirming `tests/seed.test.ts`, `tests/solar-loom.test.ts`, `tests/voxel.test.ts`, and `tests/world.test.ts` all pass), and `npm run build` from repository root (depends on T004, T006, T009, T013, T018, T021, T023)

**Checkpoint**: All five user stories are implemented and verified by all mandatory automated quality gates.

---

## Phase 8: Polish & Cross-Cutting Documentation

**Purpose**: Synchronize official repository documentation with Solar Loom v8 and formally record ADR 0013 for opt-in version-independent song signature seeding, preserving `DECIDED`/`PROPOSED`/`OPEN` tags and strict non-disclosure rules.

- [X] T025 [P] Update `docs/PRODUCT_SPEC.md` with Solar Loom v8 behavior (stationary 3D deep-space galaxies, `20 s` visually clear calm opening, flicker-free asteroids, exclusive production landmark with rare Meteors + mandatory DEV dual-landmark, version-independent song signature) preserving `DECIDED`/`PROPOSED`/`OPEN` status tags
- [X] T026 [P] Update `docs/TECHNICAL_ARCHITECTURE.md` with Solar Loom v8 module responsibilities (`stableSongSeed` opt-in seeding, stationary 3D volumetric galaxy pipeline, `uIntroReveal` corridor horizon dissolve, quantized musical landmark selection + `IS_DEV` mode, `NaN`-safe crater shading & `finiteClamp` bloom guard)
- [X] T027 [P] Add concise **ADR 0013** in `docs/TECH_STACK.md` documenting the approved opt-in version-independent song signature seed (`createSongSignatureSeed` / `ScenarioLogic.stableSongSeed`) and its governance alignment with Constitution Principle III
- [X] T028 Run final verification pass against `specs/008-solar-loom-cosmic-fixes/quickstart.md` (including non-disclosure audit confirming zero local private reference paths or external game titles in committed files) and re-run `npm run typecheck`, `npm test`, and `npm run build` (depends on T024, T025, T026, T027)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — run immediately (`T001`).
- **Foundational (Phase 2)**: Depends on Setup (`T001`) — BLOCKS all user stories (`T002`–`T006`).
- **User Story 1 (Phase 3 — P1 MVP)**: Starts after Foundational (`T007`–`T010`).
- **User Story 2 (Phase 4 — P1)**: Starts after Foundational; coordinate `src/scenarios/solar-loom/shaders.ts` edits sequentially with `T008` (`T011`–`T014`).
- **User Story 3 (Phase 5 — P1)**: Starts after Foundational; coordinate `analysis.ts` edits with `T007` and `shaders.ts` edits with `T012` (`T015`–`T019`).
- **User Story 4 (Phase 6 — P2)**: Depends on `T015` (`introClearS` for landmark post-intro bounds) and Foundational (`T002`, `T005`) (`T020`–`T022`).
- **User Story 5 (Phase 7 — P3)**: Depends on US1–US4 completion (`T023`–`T024`).
- **Polish & Documentation (Phase 8)**: Depends on US5 verification (`T025`–`T028`).

### Parallel Opportunities

- **Phase 2 (Foundational)**: `T002` (`seed.ts`) and `T003` (`types.ts`) run in parallel; once done, `T004` (`App.tsx`), `T005` (`logic.ts`), and `T006` (`tests/seed.test.ts`) run in parallel.
- **Phase 3 (US1)**: `T007` (`analysis.ts`) and `T008` (`shaders.ts`) run in parallel; after `T007`/`T008`, `T009` (`scene.ts`) and `T010` (`tests/solar-loom.test.ts`) run in parallel.
- **Phase 4 (US2)**: `T013` (`post.ts`) runs in parallel with `T011`→`T012` (`shaders.ts`).
- **Phase 5 (US3)**: `T017` (`shaders.ts`, after `T012`) runs in parallel with `T015` (`analysis.ts`)→`T016` (`geometry.ts`); after `T015`/`T016`/`T017`, `T018` (`scene.ts`) and `T019` (`tests/solar-loom.test.ts`) run in parallel.
- **Phase 6 (US4)**: After `T020` (`analysis.ts`), `T021` (`scene.ts`) and `T022` (`tests/solar-loom.test.ts`) run in parallel.
- **Phase 8 (Polish)**: `T025` (`PRODUCT_SPEC.md`), `T026` (`TECHNICAL_ARCHITECTURE.md`), and `T027` (`TECH_STACK.md`) all run in parallel before `T028`.

---

## Parallel Examples

### Parallel Example: Foundational (Phase 2)

```text
Wave 1:
- T002: src/world/identity/seed.ts (createSongSignatureSeed + createScenarioSeed)
- T003: src/scenarios/types.ts (ScenarioLogic.stableSongSeed)

Wave 2:
- T004: src/App.tsx (wire createScenarioSeed)
- T005: src/scenarios/solar-loom/logic.ts (version 8 + stableSongSeed: true)
- T006: tests/seed.test.ts (seed invariance unit tests)
```

### Parallel Example: User Story 1 (Phase 3)

```text
Wave 1:
- T007: src/scenarios/solar-loom/analysis.ts (stationary 3D P_gal + fixed 3D disk frame + slow spin)
- T008: src/scenarios/solar-loom/shaders.ts (volumetric 5-slab + 3D bulge + dust GALAXY_FRAG)

Wave 2:
- T009: src/scenarios/solar-loom/scene.ts (upload uDiskU/uDiskV/uDiskN/uGalCamRel)
- T010: tests/solar-loom.test.ts (stationary galaxy & slow-spin invariants)
```

### Parallel Example: Polish & Documentation (Phase 8)

```text
- T025: docs/PRODUCT_SPEC.md
- T026: docs/TECHNICAL_ARCHITECTURE.md
- T027: docs/TECH_STACK.md (ADR 0013)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (Baseline) + Phase 2 (Foundational shared seed & v8 entry).
2. Complete Phase 3 (User Story 1 — Stationary 3D Deep-Space Galaxies & Slow Spin).
3. **STOP and VALIDATE**: Run `npm run typecheck` and `npm test` and inspect live curved/rolling playback for zero galaxy drift, deep-space scale, 3D depth parallax, and slow rotation.

### Incremental Delivery (Recommended)

1. **Foundation** (Phase 1–2) → Version-independent Solar Loom v8 identity active with zero sibling impact.
2. **US1 (P1 MVP)** → Stationary volumetric 3D distant galaxies with glacial rotation.
3. **US2 (P1)** → 100% `NaN`-free, analytically anti-aliased flicker-free cratered asteroids + safe bloom guard.
4. **US3 (P1)** → Visually clear `20.0 s` calm opening with smooth distant horizon emergence.
5. **US4 (P2)** → Exclusive production landmarks (`~15%–20%` rare Meteor / `~80%–85%` Black Hole), independent calm `nebulaRift`, mandatory DEV dual-landmark mode, and permanent song signatures.
6. **US5 (P3) + Polish** → End-to-end determinism, sibling isolation, synchronized docs + ADR 0013, and final `typecheck`/`test`/`build` verification gates.

---

## Notes

- `[P]` tasks operate on separate files with no unmet dependencies in the same execution wave.
- All constrained entity fields cite `specs/008-solar-loom-cosmic-fixes/data-model.md` explicitly (`Entity.field`) without duplicating canonical constraint prose.
- Keep `src/scenarios/voxel/`, `src/scenarios/synthwave/`, `src/world/generation/world.worker.ts`, and `server/` untouched.
- Never reference private local reference filenames or external game titles in any code, comment, test, or documentation file.
