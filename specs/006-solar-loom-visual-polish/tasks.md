---

description: "Executable task list for The Solar Loom v6 free orbital motion, beat-synced floating rings, asteroid realism, and spaced celestial galaxies"
---

# Tasks: The Solar Loom — Free Orbital Motion, Beat-Synced Floating Rings, Asteroid Realism & Spaced Celestial Galaxies (v6)

**Input**: Design documents from `specs/006-solar-loom-visual-polish/`  
**Prerequisites**: `plan.md`, `spec.md` (with Clarifications Session `2026-12-03`), `research.md`, `data-model.md`, `contracts/scenario-interfaces.md`, `quickstart.md`

**Tests**: Automated pure-module invariant tests (`tests/solar-loom.test.ts` via `node --test`) ARE required per Sonora Constitution Principle VII and `spec.md` (`SC-001`–`SC-006`, `FR-015`, `FR-016`).

**Organization**: Tasks are grouped by user story (`US1`–`US5`) in priority order so each slice can be implemented and validated independently. All production code changes stay strictly encapsulated inside `src/scenarios/solar-loom/` with zero edits to or imports from sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`) or shared Sonora infrastructure.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same phase)
- **[Story]**: User story mapping (`[US1]`–`[US5]`) for user story phases only (omitted in Setup, Foundational, and Polish phases)
- Every task includes exact file paths; implementing tasks cite `data-model.md` with exact `Entity.field` identifiers for every constrained field

## Path Conventions

- **Scenario pure modules (Worker- & Node-safe)**: `src/scenarios/solar-loom/beats.ts` (new), `logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts` (`noiseVolume.ts` unchanged)
- **Scenario Three.js / WebGL 2 modules**: `src/scenarios/solar-loom/shaders.ts`, `scene.ts` (`post.ts` unchanged)
- **Automated invariant tests**: `tests/solar-loom.test.ts`
- **Official documentation**: `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Confirm the existing v5 baseline compiles, builds, and passes every automated test suite before starting v6 work.

- [X] T001 Verify clean v5 baseline by running `npm run typecheck`, `npm test`, and `npm run build` against existing `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts` (confirming `0` pre-existing failures)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Advance **The Solar Loom** deterministic scenario version cleanly so every v6 trajectory, beat grid, floating-ring placement, and galaxy roster derives under version `6` without altering `interpret()` single-band isolation.

**⚠️ CRITICAL**: Complete this phase before beginning user story implementation.

- [X] T002 Bump `solarLoomLogic.version` from `5` to `6` (per `data-model.md` §5 and `contracts/scenario-interfaces.md` §1.5) in `src/scenarios/solar-loom/logic.ts` while leaving `solarLoomLogic.interpret()` G1–G8 single-band isolation strictly unchanged (`FR-015`, `FR-016`)

**Checkpoint**: Foundation ready — `solarLoomLogic.version === 6` establishes deterministic v6 seed identity for all downstream user stories.

---

## Phase 3: User Story 1 - Free, Unpredictable Music-Shaped Orbital Highway With >=50% Solar Visibility (Priority: P1) 🎯 MVP

**Goal**: Eliminate the residual pull toward centering the living star so the orbital highway climbs steeply, dives deeply, and sweeps freely left and right according to each song's acoustic signature across intense and calm non-silent passages alike (settling straight/level only on silence and the post-music epilogue), bounded strictly by `>= 50%` living-star visibility and agile turning limits (`<= 20°/s`, `<= 35°/s²`, preserving `<= 60°/s` roll rate and `<= 60°/s²` roll acceleration).

**Independent Test**: Run `INV-01`, `INV-02`, and `INV-09` in `tests/solar-loom.test.ts` and fly contrasting songs in WebGL 2 — confirming steep climbs (`pitch > 28°`), deep dives (`pitch < -28°`), wide left/right sweeps (`|yaw| > 42°`), calm non-silent off-center freedom, distinct routes across contrasting acoustic profiles, level silence baseline, `100%` `>= 50%` star framing in the `1.58` reference frame (including during `360°` corkscrew rolls), and `100%` compliance with `<= 20°/s` turn rate and `<= 35°/s²` turn acceleration.

### Implementation for User Story 1

- [X] T003 [US1] Update route limits (`MAX_YAW_RAD`, `MAX_PITCH_RAD`, `MAX_TURN_RATE_DEG_S`, `MAX_TURN_ACCEL_DEG_S2`, `MAX_TURN_OMEGA`, `MAX_TURN_ALPHA`, `SOLAR_LOOM_STAR_REF_ASPECT`, `SOLAR_LOOM_STAR_NDC_LIMIT`, `SOLAR_LOOM_FOV.min`, `SOLAR_LOOM_FOV.neutral`, `SOLAR_LOOM_FOV.max`) and refactor `createSolarLoomPath()` in `src/scenarios/solar-loom/path.ts` per `data-model.md` §4, `research.md` §R1, and `contracts/scenario-interfaces.md` §1.3 to compute a preliminary FOV envelope, generate song-signature-driven star-relative off-center free walks across intense and calm non-silent passages (removing origin-anchored presets, forced periodic `arcSign` alternation, rigid `58°/36°` caps, and global turn scaling), enforce localized window-masked turning limits (`<= 20°/s`, `<= 35°/s²`, preserving roll bounds), and enforce localized `>= 50%` living-star framing via `projectStarToReferenceNdc()` (`StarReferenceProjection.dotForward`, `StarReferenceProjection.ndcX`, `StarReferenceProjection.ndcY`, `StarReferenceProjection.halfVisible`) (`FR-012`, `FR-013`, `FR-014`)

### Invariant Tests for User Story 1

- [X] T004 [US1] Update `INV-01` turning comfort bounds (`20°/s`, `35°/s²`) and add `INV-09` tests in `tests/solar-loom.test.ts` verifying steep climbs (`pitch > 28°`), deep dives (`pitch < -28°`), wide lateral sweeps (`|yaw| > 42°`), calm non-silent off-center wandering, trajectory divergence across distinct acoustic signatures, straight/level silent baseline, `100%` `>= 50%` living-star framing (including `360°` corkscrew rolls), and `100%` compliance with `<= 20°/s` turn rate, `<= 35°/s²` turn acceleration, `<= 60°/s` roll rate, and `<= 60°/s²` roll acceleration (depends on T003)

**Checkpoint**: User Story 1 (MVP) is complete and independently verifiable via `npm test` and live orbital flight.

---

## Phase 4: User Story 2 - Abundant, Beat-Synchronized Floating Rings (>=10 Off-Track Rings With Rhythmic Glow & Vibration) (Priority: P1)

**Goal**: Populate every Dedicated Ring Stretch with at least `10` smaller floating off-track rings (`obsidianTori`, `12–16` nominal across all thermal regimes and speeds, preserving existing `3–5` track-encircling mega-ring portals untouched) that respond in unison on every musical beat with noticeable brightening, slight outward radial pulse, and crisp resonant rim vibration driven by strictly scenario-isolated beat detection inside **The Solar Loom**.

**Independent Test**: Run `INV-10` and `INV-11` in `tests/solar-loom.test.ts` and fly cool, cruise, hot/climax, and slow/short ring stretches — confirming `>= 10` floating off-track rings per `rings` span (`0` in asteroid stretches or silence, preserved `3–5` mega-ring portals, `>= 10 m` clearance at peak beat expansion), crisp unison radial expansion + resonant rim vibration + glow on every beat, graceful beatless ambient fallback, and zero edits/imports touching `Voxel Dreamscape` or `Synthwave Dimension`.

### Implementation for User Story 2

- [X] T005 [P] [US2] Create strictly scenario-isolated pure beat tracker `src/scenarios/solar-loom/beats.ts` exporting `SOLAR_LOOM_BEATS`, WeakMap-memoized `detectSolarLoomBeats()` returning `SolarLoomBeatGrid` (`SolarLoomBeatGrid.beats`, `SolarLoomBeatGrid.strengths`, `SolarLoomBeatGrid.bpm`, `SolarLoomBeatGrid.periodS`, `SolarLoomBeatGrid.confidence`), and stateless closed-form `evaluateFloatingRingBeat()` returning `FloatingRingBeatState` (`FloatingRingBeatState.pulse`, `FloatingRingBeatState.ageS`, `FloatingRingBeatState.usingFallback`) with smooth beatless ambient fallback and zero silence output per `data-model.md` §1, `research.md` §R2, and `contracts/scenario-interfaces.md` §1.1 — importing only `Timeline`/`SILENCE_LEVEL` and `smoothstep` with zero cross-scenario imports (`FR-010`, `FR-011`)
- [X] T006 [US2] Integrate `SolarLoomAnalysis.beats` (`data-model.md` §1, `contracts/scenario-interfaces.md` §1.2) via `detectSolarLoomBeats(timeline)` inside `analyzeSolarLoom()` (including silent-track empty grid) in `src/scenarios/solar-loom/analysis.ts` (`FR-010`, `FR-011`) (depends on T005)
- [X] T007 [US2] Implement span-owned `computeFloatingToriPlacements()` exporting `MIN_FLOATING_TORI_PER_RING_SPAN` and `FLOATING_TORUS_PEAK_EXPANSION` (`1.18`) to produce `FloatingTorusPlacement` (`FloatingTorusPlacement.spanIndex`, `FloatingTorusPlacement.ordinal`, `FloatingTorusPlacement.originDistance`, `FloatingTorusPlacement.wx`, `FloatingTorusPlacement.wy`, `FloatingTorusPlacement.wz`, `FloatingTorusPlacement.majorR`, `FloatingTorusPlacement.rotA`, `FloatingTorusPlacement.rotB`, `FloatingTorusPlacement.spinSpeed`, `FloatingTorusPlacement.seedPhase`) and slice it by origin-point ownership into `SolarLoomSegment.obsidianTori` (`SolarLoomSegment.obsidianTori.matrices`, `SolarLoomSegment.obsidianTori.meta`, `SolarLoomSegment.obsidianTori.count`) per `data-model.md` §3 and `contracts/scenario-interfaces.md` §1.4 in `src/scenarios/solar-loom/geometry.ts`, guaranteeing `>= 10` (`12–16` nominal) non-overlapping floating off-track rings per `rings` span across all thermal regimes and speeds while preserving `SolarLoomSegment.megaRings` portals (`3–5` per portal per `data-model.md` §3), `0` rings in `asteroids`/silence, and safe clearance at peak `1.18×` expansion (`FR-008`, `FR-009`) (depends on T006)
- [X] T008 [P] [US2] Upgrade `TORUS_VERT` and `TORUS_FRAG` in `src/scenarios/solar-loom/shaders.ts` per `research.md` §R2 and `contracts/scenario-interfaces.md` §2.1 to consume `uRingBeatPulse`, `uRingBeatAge`, and `uAccentColor`, applying unison outward radial pulse (`+12%`) plus damped standing-wave resonant rim vibration (`<= +5.9%` radial, combined peak `< 1.18`) with dynamic normal modulation, and beat-locked luminous Fresnel/rim glow crossing Stage 4 Bloom `1.05` on beats and settling cleanly between beats (`FR-010`)
- [X] T009 [US2] Expand `TORUS_CAPACITY` (`64 → 128`), add `uAccentColor`, `uRingBeatPulse`, and `uRingBeatAge` uniforms to `torusMat`, and update them statelessly every frame from `evaluateFloatingRingBeat()` inside `SolarLoomScene.update()` (with zero per-frame allocations and full `.dispose()` hygiene) in `src/scenarios/solar-loom/scene.ts` per `contracts/scenario-interfaces.md` §2.1 (`FR-008`, `FR-010`) (depends on T005, T006, T007, T008)

### Invariant Tests for User Story 2

- [X] T010 [US2] Add `INV-10` (isolated `90 / 120 / 140 BPM` beat detection accuracy, crisp beat peak vs. trough decay, beatless ambient fallback, silence zeroing, stateless arbitrary-time evaluation, and static assertion of zero sibling-scenario imports in `beats.ts`) and `INV-11` (`>= 10` floating off-track rings per `rings` span across dynamic, cool, compressed, slow, and `< 30 s` short tracks, `0` in `asteroids`/silence, zero cross-seam duplicates, pairwise separation, `>= 10.0 m` track clearance at peak `FLOATING_TORUS_PEAK_EXPANSION`, and preserved `3–5` mega-ring portals) tests in `tests/solar-loom.test.ts` (depends on T005, T006, T007)

**Checkpoint**: User Stories 1 and 2 are independently functional and verified — free orbital flight and abundant beat-synced floating rings are complete.

---

## Phase 5: User Story 3 - Realistic Sunlight-Lit Ice Asteroids & High-Contrast Dark Volcanic Fire Asteroids (Priority: P1)

**Goal**: Make icy asteroids reflect living-star sunlight across crisp faceted planes with genuine dark shadows and zero self-glow aura, and refine fire asteroids to darker matte volcanic rock etched by fewer, sparser, much more intense molten lava veins — consistently across close, mid-range, and distant views with zero changes to asteroid shapes or sizes.

**Independent Test**: Run `INV-04`, `INV-05`, and `INV-03` in `tests/solar-loom.test.ts` confirming zero geometry/size/parity regressions, and visually inspect close (`< 380 m`), mid (`>= 380 m`), and far (`660–2100 m`) ice and fire asteroid stretches in WebGL 2 — confirming crisp sunlit-vs-shadowed faceted ice (dark back faces, zero halo glow) and darker matte volcanic rock with sparser, brighter incandescent lava veins.

### Implementation for User Story 3

- [X] T011 [P] [US3] Overhaul `isIce` and `isLava` shading consistently across all three distance tiers (`ASTEROID_FRAG` `< 380 m`, `ASTEROID_FRAG` `>= 380 m` LOD, and `FAR_ASTEROID_FRAG`) in `src/scenarios/solar-loom/shaders.ts` per `research.md` §R3 and `contracts/scenario-interfaces.md` §2.3 — using `dFdx/dFdy` faceted normals, deep dark shadow ambient, starlight-tinted `ndotl` diffuse, and strictly sunlight-gated specular/Fresnel on ice (zero self-emission halo), plus dark charred low-reflectivity matte basalt and half-density cluster-masked high-intensity HDR lava veins on fire — while leaving `buildCraggyAsteroidGeometry()` and `SolarLoomSegment.asteroids` / `SolarLoomFarSegment.asteroids` (`SolarLoomSegment.asteroids.matrices`, `SolarLoomSegment.asteroids.spin`, `SolarLoomSegment.asteroids.meta`, `SolarLoomSegment.asteroids.count`, `SolarLoomFarSegment.asteroids.meta` per `data-model.md` §5) `100%` untouched (`FR-005`, `FR-006`, `FR-007`)

### Invariant Tests for User Story 3

- [X] T012 [US3] Verify in `tests/solar-loom.test.ts` that asteroid geometry/size bounds (`[1.8..32.0 m]`), `ASTEROID_SLOT_SPACING = 6.0`, thermal coherence (`cool` ice / `hot` lava / `0` in `rings` and silence), near/far matrix parity, and `>= 10.0 m` clearance remain `100%` green after shader updates, and add a pure shader-contract check confirming `ASTEROID_FRAG` and `FAR_ASTEROID_FRAG` use `dFdx`/`dFdy` faceted normals and sunlight-gated ice rim shading (`FR-005`, `FR-006`, `FR-007`; live visual inspection covered in `quickstart.md` §4) (depends on T011)

**Checkpoint**: User Stories 1, 2, and 3 (all P1 stories) are complete and verified.

---

## Phase 6: User Story 4 - Well-Spaced, Balanced-Luminance, Screen-Aware Background Galaxies (Priority: P2)

**Goal**: Continuously display `3` to `4` spiral galaxies staggered along the journey from small/distant to large/closer with guaranteed pairwise center separation `>= 1.4 × (rA + rB) + 6°`, reduce brightness on smaller galaxies so they never turn into white blurs, and prevent any galaxy from fading out or vanishing until its full disk has completely exited the viewing frame.

**Independent Test**: Run `INV-07` and `INV-12` in `tests/solar-loom.test.ts` across full, short, and silent tracks and inspect high-FOV climaxes and sweeping turns in WebGL 2 — confirming `3–4` visible staggered galaxies (`<= 8` active pool slots), `100%` pairwise separation `>= 1.4 × (rA + rB) + 6°` (plus star/BH clearance), subdued crisp luminance on smaller galaxies vs. luminous large galaxies, and `0` on-screen fade-outs.

### Implementation for User Story 4

- [X] T013 [US4] Export `GALAXY_EXIT_REF_ASPECT`, `GALAXY_SEPARATION_FACTOR`, `GALAXY_SEPARATION_MARGIN_DEG`, `angularSeparationRad()`, and `isGalaxyInsideScreen()`, add `BackgroundGalaxySpec.offScreenS`, and redesign `buildGalaxyScheduleForPath()` and `resolveGalaxyState()` (`BackgroundGalaxySpec.id`, `BackgroundGalaxySpec.lane`, `BackgroundGalaxySpec.cycle`, `BackgroundGalaxySpec.quadrant`, `BackgroundGalaxySpec.tier`, `BackgroundGalaxySpec.startS`, `BackgroundGalaxySpec.offScreenS`, `BackgroundGalaxySpec.endS`, `BackgroundGalaxySpec.fadeInS`, `BackgroundGalaxySpec.fadeOutS`, `BackgroundGalaxySpec.anchorFwdX`, `BackgroundGalaxySpec.anchorFwdY`, `BackgroundGalaxySpec.anchorFwdZ`, `BackgroundGalaxySpec.anchorRightX`, `BackgroundGalaxySpec.anchorRightY`, `BackgroundGalaxySpec.anchorRightZ`, `BackgroundGalaxySpec.anchorUpX`, `BackgroundGalaxySpec.anchorUpY`, `BackgroundGalaxySpec.anchorUpZ`, `BackgroundGalaxySpec.vx`, `BackgroundGalaxySpec.vy`, `BackgroundGalaxySpec.zFar`, `BackgroundGalaxySpec.zExit`, `BackgroundGalaxySpec.virtualRadius`, `BackgroundGalaxySpec.cruiseRadiusRad`, `BackgroundGalaxySpec.tiltRad`, `BackgroundGalaxySpec.orientationRad`, `BackgroundGalaxySpec.armCount`, `BackgroundGalaxySpec.spinDirection`, `BackgroundGalaxySpec.paletteVariant`, `BackgroundGalaxySpec.seedPhase`, `ResolvedGalaxyState.spec`, `ResolvedGalaxyState.visible`, `ResolvedGalaxyState.visibility`, `ResolvedGalaxyState.progress`, `ResolvedGalaxyState.dirX`, `ResolvedGalaxyState.dirY`, `ResolvedGalaxyState.dirZ`, `ResolvedGalaxyState.apparentRadiusRad` per `data-model.md` §2 and `contracts/scenario-interfaces.md` §1.2) in `src/scenarios/solar-loom/analysis.ts` to maintain `3–4` staggered on-screen galaxies, enforce full-overlap `>= 1.4 * (rA + rB) + 6°` separation (plus star/BH clearance), and defer fade-out strictly until after `offScreenS` (`FR-001`, `FR-002`, `FR-004`) (depends on T003, T006)
- [X] T014 [P] [US4] Add smooth apparent-size luminance scaling (`sizeFactor = smoothstep(0.065, 0.215, uGalRadiusRad)` modulating core brightness, disk gain, bulge radial sharpness, and additive alpha cap) to `GALAXY_FRAG` in `src/scenarios/solar-loom/shaders.ts` per `research.md` §R4 and `contracts/scenario-interfaces.md` §2.2 so small distant galaxies stay crisp below Stage 4 Bloom `1.05` while large galaxies remain bright (`FR-003`)
- [X] T015 [US4] Expand `GALAXY_POOL_SIZE` from `6` to `8` (including full `.dispose()` cleanup of all 8 materials) in `src/scenarios/solar-loom/scene.ts` per `contracts/scenario-interfaces.md` §2.2 (`FR-002`, `FR-004`) (depends on T013, T014)

### Invariant Tests for User Story 4

- [X] T016 [US4] Update `INV-07` and add `INV-12` invariant tests in `tests/solar-loom.test.ts` verifying across full, short, and silent tracks at `0.5 s` steps that `3–4` spiral galaxies remain visible on screen in staggered distant-to-near depth (`<= 8` active pool slots), `100%` of concurrent pairs satisfy `angularSeparationRad >= 1.4 * (rA + rB) + 6°` (plus `>= 24°` star & `>= 28°` BH clearance), and `0` galaxies begin fading out while `isGalaxyInsideScreen(..., GALAXY_EXIT_REF_ASPECT)` is `true` (depends on T013)

**Checkpoint**: User Stories 1 through 4 are independently functional and verified.

---

## Phase 7: User Story 5 - Scenario Isolation, Deterministic Replay & Everyday-Hardware Smoothness (Priority: P3)

**Goal**: Certify bit-exact version `6` determinism, stateless arbitrary-time reconstruction across all new and updated subsystems, strict single-band `interpret()` isolation, and zero cross-scenario regression.

**Independent Test**: Run `INV-08` and `INV-13` in `tests/solar-loom.test.ts` plus the full `npm test` suite covering `Voxel Dreamscape` and `Synthwave Dimension`.

### Invariant Tests for User Story 5

- [X] T017 [US5] Update `INV-08` version checks (`5 → 6`) and add `INV-13` tests in `tests/solar-loom.test.ts` certifying bit-exact reproducibility and zero divergence under out-of-order arbitrary-time evaluation (`t = 120 → 15 → 120`) for `beats`, `evaluateFloatingRingBeat`, `galaxies`, `path`, `obsidianTori`, `megaRings`, `asteroids`, and `farField`, plus verifying strict G1–G8 `interpret()` isolation (`FR-015`, `FR-016`) (depends on T002, T004, T010, T012, T016)

**Checkpoint**: All five user stories (`US1`–`US5`) and invariants `INV-01`–`INV-13` are verified.

---

## Phase 8: Polish, Verification Gates & Documentation Sync

**Purpose**: Synchronize authoritative project documentation and run final build/test/isolation gates before closing the feature.

- [X] T018 [P] Synchronize `The Solar Loom` product description to `version: 6` (free solar-bounded orbital motion `<= 20°/s` & `<= 35°/s²`, `>= 10` beat-synced floating off-track rings with scenario-isolated beats, sunlit shadowed ice & dark matte sparse-vein fire asteroids, spaced size-balanced off-screen-exit galaxies) in `docs/PRODUCT_SPEC.md`, preserving `DECIDED`/`PROPOSED`/`OPEN` conventions and zero local-reference disclosure (`FR-016`)
- [X] T019 [P] Synchronize `§ 9.2 The Solar Loom` (`version: 6`) documenting `src/scenarios/solar-loom/beats.ts`, star-relative FOV-envelope path solver, span-owned `obsidianTori` + unison beat vibration shader, 3-tier ice/fire asteroid shading, and chronological screen-aware galaxy scheduler (`TORUS_CAPACITY = 128`, `GALAXY_POOL_SIZE = 8`) in `docs/TECHNICAL_ARCHITECTURE.md`, preserving `DECIDED`/`RECOMMENDED`/`PROPOSED`/`OPEN` conventions and zero local-reference disclosure (`FR-016`)
- [X] T020 Run all mandatory verification gates (`npm run typecheck`, `npm test`, `npm run build`) and `git status --short` isolation check per `specs/006-solar-loom-visual-polish/quickstart.md`, confirming `0` failures across all scenarios (`solar-loom`, `voxel`, `synthwave`, core/server) and `0` unintended edits outside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and `docs/` (`FR-016`) (depends on T017, T018, T019)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — starts immediately (`T001`).
- **Phase 2 (Foundational)**: Depends on Phase 1 — `T002` (`version: 6`) blocks all user story work.
- **Phase 3 (`US1` — Free Orbital Highway)**: Depends on Phase 2 (`T003 → T004`). Independent MVP slice.
- **Phase 4 (`US2` — Abundant Beat-Synced Floating Rings)**: Depends on Phase 2 (`T005 → T006 → T007`; `T008` in parallel with `T005–T007`; `T009` integrates; `T010` verifies). Independent of `US1`, `US3`, and `US4`.
- **Phase 5 (`US3` — Ice & Fire Asteroid Realism)**: Depends on Phase 2 (`T011 → T012`). Independent of `US1`, `US2`, and `US4` (sequence `shaders.ts` edits cleanly against `T008` and `T014`).
- **Phase 6 (`US4` — Spaced Screen-Aware Galaxies)**: Depends on `T003` (final free orbital `path.poseAt(t)` and `path.fovAt(t)` used to compute exact `offScreenS`) and `T006` (shared `analysis.ts` edit order); `T014` (`shaders.ts`) runs in parallel with `T013` (`analysis.ts`); `T015` integrates `scene.ts`; `T016` verifies.
- **Phase 7 (`US5` — Determinism & Isolation)**: Depends on `US1`–`US4` tests (`T017`).
- **Phase 8 (Polish & Docs)**: Depends on `T017` (`T018` and `T019` run in parallel; `T020` runs final verification gates).

### Story Dependency Graph

```text
Phase 1 (T001) ──► Phase 2 (T002: v6)
                        ├──► Phase 3: US1 Free Path (T003–T004) ──────────────┐
                        ├──► Phase 4: US2 Beat Floating Rings (T005–T010) ────┼──► Phase 6: US4 Galaxies (T013–T016)
                        └──► Phase 5: US3 Ice/Fire Asteroids (T011–T012) ─────┤
                                                                              ▼
                                                            Phase 7: US5 Determinism (T017)
                                                                              │
                                                                              ▼
                                                            Phase 8: Docs & Gates (T018–T020)
```

### Parallel Opportunities

- **Within `US2`:** `T005` (`beats.ts`) and `T008` (`shaders.ts` `TORUS_*`) target separate files and can run concurrently.
- **Within `US4`:** `T013` (`analysis.ts`) and `T014` (`shaders.ts` `GALAXY_FRAG`) target separate files and can run concurrently.
- **Across Stories (after `T002`):** `US1` (`path.ts`) and `US2` (`beats.ts`, `geometry.ts`) operate on completely separate files and can proceed concurrently before `US4` (`analysis.ts`) integrates the updated `path.ts` trajectories.
- **Within Phase 8 (Polish):** `T018` (`docs/PRODUCT_SPEC.md`) and `T019` (`docs/TECHNICAL_ARCHITECTURE.md`) can execute in parallel before `T020`.

### Parallel Examples

```text
# Parallel batch inside US2 (different files):
Task T005: Create isolated beat tracker in src/scenarios/solar-loom/beats.ts
Task T008: Upgrade TORUS_VERT/TORUS_FRAG beat pulse & rim vibration in src/scenarios/solar-loom/shaders.ts

# Parallel batch inside US4 (different files):
Task T013: Chronological spaced screen-aware galaxy scheduler in src/scenarios/solar-loom/analysis.ts
Task T014: Size-scaled luminance in GALAXY_FRAG in src/scenarios/solar-loom/shaders.ts

# Parallel batch in Phase 8 (different docs):
Task T018: Sync The Solar Loom v6 entry in docs/PRODUCT_SPEC.md
Task T019: Sync § 9.2 The Solar Loom v6 architecture in docs/TECHNICAL_ARCHITECTURE.md
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (`T001`) + Phase 2 (`T002`).
2. Complete Phase 3 (`US1`: `T003`–`T004`).
3. **STOP and VALIDATE**: Run `npm run typecheck && npm test` and verify free off-center orbital climbs, dives, sweeps, `<= 20°/s` / `<= 35°/s²` limits, and `100%` `>= 50%` living-star framing independently.

### Incremental Delivery

1. `Setup + Foundational` (`T001`–`T002`) → v6 seed identity established.
2. `+ US1` (`T003`–`T004`) → Free solar-bounded orbital highway verified (MVP!).
3. `+ US2` (`T005`–`T010`) → Isolated beat detection + `>= 10` beat-synced vibrating floating rings verified.
4. `+ US3` (`T011`–`T012`) → Realistic sunlit faceted ice & dark matte sparse-vein fire asteroids verified.
5. `+ US4` (`T013`–`T016`) → Spaced (`>= 1.4*(rA+rB)+6°`), size-balanced, off-screen-exit galaxies verified.
6. `+ US5 + Polish` (`T017`–`T020`) → Version `6` determinism, doc sync, and full verification gates complete.

---

## Notes

- `[P]` tasks operate on different files with no dependency on incomplete tasks in the same phase.
- All edits to `src/scenarios/solar-loom/shaders.ts` (`T008`, `T011`, `T014`) and `src/scenarios/solar-loom/scene.ts` (`T009`, `T015`) touch distinct shader blocks/pools; sequence edits within the same file to avoid merge conflicts.
- `src/scenarios/voxel/*`, `src/scenarios/synthwave/*`, `src/scenarios/solar-loom/post.ts`, `src/scenarios/solar-loom/noiseVolume.ts`, shared engine modules, and `package.json` MUST remain `100%` untouched.
- Never mention private local reference names or paths in any committed code, test, or doc update.
