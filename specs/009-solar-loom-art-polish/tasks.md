---

description: "Actionable, dependency-ordered task list for The Solar Loom v9 Art-Direction Polish"
---

# Tasks: The Solar Loom — Art-Direction Polish, Visible Comet, FOV-Compensated Star & Visual Contrast

**Input**: Design documents from `/specs/009-solar-loom-art-polish/`
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/solar-loom-v9-contracts.md`, `quickstart.md`

**Tests**: Included per Sonora Constitution Principle VII (Invariant-Driven Testing & Execution Discipline), `plan.md`, and `quickstart.md` — unit invariants live in `tests/solar-loom.test.ts` and are executed via `node --test`.

**Organization**: Tasks are grouped by user story (`US1`–`US7`) to enable independent implementation and testing of each increment, strictly isolated to `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and `docs/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`[US1]`–`[US7]`; omitted in Setup, Foundational, and Polish phases)
- Exact file paths are included in every task description
- Field constraints are cited canonically from `specs/009-solar-loom-art-polish/data-model.md` (`Entity.field`) and `specs/009-solar-loom-art-polish/contracts/solar-loom-v9-contracts.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Confirm the existing v8 codebase passes mandatory checks cleanly before introducing v9 changes (zero new dependencies or scaffolding needed).

- [X] T001 Verify clean v8 baseline by running `npm run typecheck` and `node --test tests/solar-loom.test.ts` against `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts`

---

## Phase 2: Foundational (Version Advance & Stable Song Identity Gate)

**Purpose**: Advance **The Solar Loom** scenario version to `9` while preserving ADR 0013 version-independent song identity before implementing user stories.

**⚠️ CRITICAL**: Complete this phase before beginning user story work so every story executes and verifies under `version: 9` and `stableSongSeed: true`.

- [X] T002 Advance `solarLoomLogic.version` to `9` while preserving `solarLoomLogic.stableSongSeed` per `data-model.md` (`solarLoomLogic.version`, `solarLoomLogic.stableSongSeed`) and `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/logic.ts`
- [X] T003 Update scenario version assertion (`version === 9`) and add ADR 0013 cross-version `stableSongSeed` identity invariant checks (`Seed`, `starDirectionAt`, and exclusive production landmark preservation) in `tests/solar-loom.test.ts`

**Checkpoint**: Foundation ready — `solarLoomLogic.version === 9` with preserved song identity; user story implementation can now proceed.

---

## Phase 3: User Story 1 - Visible, Heroically Framed Comet/Meteor Encounters (Priority: P1) 🎯 MVP

**Goal**: Eliminate the zero-visibility fade-out defect on the Dual-Mode Comet/Meteor landmark and anchor its oblique fly-by trajectory to the local roll-free, pitch-aligned highway basis so it sweeps heroically across the upper forward sky even during steep downward dives (`FR-001`, `FR-002`).

**Independent Test**: Run Comet/Meteor unit tests in `tests/solar-loom.test.ts` across active encounter windows and steep diving trajectories (`pitch <= -30°`), confirming `visibility > 0` across `(startS, endS)`, `>= 0.95` at `anchorTimeS`, upper-forward sky framing across `[anchorTimeS - 8, anchorTimeS + 8]`, `>= 240 m` clearance, `obliqueSin >= 0.70`, and orthogonal `curveDir ⊥ tailDir`.

### Implementation & Tests for User Story 1

- [X] T004 [US1] Fix `evaluateCometFlyby()` visibility envelope by replacing the broken local `smooth()` helper with shared `smoothstep()` and adaptive short-window fade durations per `data-model.md` (`CometFlybyState.visible`, `CometFlybyState.visibility`) in `src/scenarios/solar-loom/analysis.ts`
- [X] T005 [US1] Anchor comet world placement, anti-solar blended tail orientation, orthogonal curvature vector, and highway clearance inside `evaluateCometFlyby()` using the pitch-aligned roll-free local highway basis `(H, V, F)` at `poseFn(clampedT)` per `data-model.md` (`CometFlybyState.wx`, `CometFlybyState.wy`, `CometFlybyState.wz`, `CometFlybyState.tailDirX`, `CometFlybyState.tailDirY`, `CometFlybyState.tailDirZ`, `CometFlybyState.curveDirX`, `CometFlybyState.curveDirY`, `CometFlybyState.curveDirZ`, `CometFlybyState.camDistanceM`, `CometFlybyState.obliqueSin`) in `src/scenarios/solar-loom/analysis.ts`
- [X] T006 [US1] Add Comet/Meteor active-window visibility, steep-dive (`pitch <= -30°`) upper-sky framing, minimum highway clearance, and tail-orthogonality invariant tests (`SC-001`) in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 1 is independently complete and testable — Dual-Mode Comet/Meteor encounters are 100% visible and heroically framed across steep dives.

---

## Phase 4: User Story 2 - Dark Smoked-Mirror Glass Highway Reflecting the Real Cosmos (Priority: P1)

**Goal**: Replace blurry low-frequency `tNoise` blotches on the reflective glass highway with dark smoked-mirror reflections of the actual `tNebulaCube` sky vault and compress grazing-angle solar specular highlights (`FR-003`, `FR-004`).

**Independent Test**: Verify `RIBBON_FRAG` cubemap reflection sampling, dark smoked-glass base, and solar specular compression contracts in `tests/solar-loom.test.ts`, plus live visual inspection across cool passages, hot passages, and grazing head-on solar angles.

### Implementation & Tests for User Story 2

- [X] T007 [P] [US2] Upgrade `RIBBON_FRAG` to declare `uniform samplerCube tNebulaCube;` (replacing `tNoise` environment blotches), sample the galactic-rotated reflection vector through `nebulaDualPalette` at restrained mirror gain over the dark smoked-glass base, and apply smooth grazing solar highlight compression per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/shaders.ts`
- [X] T008 [P] [US2] Bind `tNebulaCube: { value: this.nebulaCubeTarget.texture }` on `ribbonMat` (zero extra VRAM) per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/scene.ts`
- [X] T009 [US2] Add shader and material contract tests verifying `tNebulaCube` sky-aligned reflection and grazing solar highlight compression on `RIBBON_FRAG` and `ribbonMat` (`SC-002`) in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 2 is independently complete and testable — the glass highway reflects the true overhead cosmos over dark smoked glass without white glare blowouts.

---

## Phase 5: User Story 3 - Super-Speed Extreme FOV With Proportionally Scaled Living Star Above the Deck (Priority: P1)

**Goal**: Preserve the full `62°–139°` super-speed FOV while scaling the Living Star's angular radius via balanced `~75%` optical FOV compensation (with zero corona/prominence clipping) and enforcing non-corkscrew above-deck star framing (`FR-005`, `FR-006`, `FR-007`).

**Independent Test**: Run `path.ts` optical-scale, quad-clipping, FOV-range, and non-corkscrew `ndcY >= -0.05` framing invariants in `tests/solar-loom.test.ts` across calm openings, dives, climbs, and climaxes.

### Implementation & Tests for User Story 3

- [X] T010 [US3] Export `SOLAR_LOOM_STAR_MIN_NDC_Y`, `STAR_FOV_REF_DEG`, `STAR_FOV_COMPENSATION`, `STAR_MAX_RADIUS_DEG`, `STAR_QUAD_MAX_HALF_ANGLE_DEG`, and implement pure `computeFovCompensatedStarRadiusRad()` while preserving `SOLAR_LOOM_FOV` per `data-model.md` (`STAR_FOV_REF_DEG`, `STAR_FOV_COMPENSATION`, `STAR_MAX_RADIUS_DEG`, `STAR_QUAD_MAX_HALF_ANGLE_DEG`, `SOLAR_LOOM_STAR_MIN_NDC_Y`, `SOLAR_LOOM_FOV`) and `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/path.ts`
- [X] T011 [P] [US3] Enforce non-corkscrew above-deck Living Star framing in `createSolarLoomPath()` and `runLocalizedStarSafeguard()` (restricting non-corkscrew macro-node vertical offset `ny <= +0.02` and applying smooth `corkW`-masked `ndcY >= SOLAR_LOOM_STAR_MIN_NDC_Y` enforcement while keeping full `360°` corkscrew freedom and vestibular bounds) per `data-model.md` (`SOLAR_LOOM_STAR_MIN_NDC_Y`) in `src/scenarios/solar-loom/path.ts`
- [X] T012 [P] [US3] Wire `computeFovCompensatedStarRadiusRad()` into `SolarLoomScene.update()` and live `camera.fov` refresh in `SolarLoomScene.render()` (updating proxy quad half-angle ceiling to `STAR_QUAD_MAX_HALF_ANGLE_DEG`) per `data-model.md` (`STAR_QUAD_MAX_HALF_ANGLE_DEG`) and `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/scene.ts`
- [X] T013 [US3] Add unit tests validating preserved `62°–139°` FOV, `computeFovCompensatedStarRadiusRad()` monotonic scaling (`28%–35%` screen height with corona at `130°–139°`) and zero proxy-quad clipping, and `100%` non-corkscrew `ndcY >= -0.05` above-deck framing (`SC-003`) in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 3 is independently complete and testable — extreme `139°` super-speed FOV is preserved with monumental unclipped star presence above the glass deck.

---

## Phase 6: User Story 4 - High-Contrast Solar Lighting, Detailed Boiling Photosphere & Full Crimson Climax Range (Priority: P1)

**Goal**: Tighten diffuse solar radial fog decay in post-processing so deep space stays velvet black while occluded shafts pop, deepen boiling photosphere granulation and limb contrast, and recalibrate loudness-to-thermal ceiling so `-14 LUFS` energetic tracks reach full Crimson Red Giant at climaxes without overheating quiet ambient tracks (`FR-008`, `FR-009`, `FR-010`).

**Independent Test**: Run loudness-tier thermal ceiling tests (`-14 LUFS` energetic `>= 0.85`, quiet ambient `< 0.62`, silent `=== 0`) and `SHAFT_FRAG` / `STAR_UNIFIED_FRAG` shader contract checks in `tests/solar-loom.test.ts`.

### Implementation & Tests for User Story 4

- [X] T014 [P] [US4] Recalibrate `intensityCeiling` from `peakEnergyRms` and `percussiveIndex` in `analyzeSolarLoom()` per `data-model.md` (`SolarLoomAnalysis.peakEnergyRms`, `SolarLoomAnalysis.intensityCeiling`, `SolarLoomAnalysis.starHeat`) in `src/scenarios/solar-loom/analysis.ts`
- [X] T015 [P] [US4] Tighten `wideFalloff` and `tightHalo` decay and sharpen angular crepuscular shaft modulation (`pow(rayVis, 1.25)`) in `SHAFT_FRAG` per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/post.ts`
- [X] T016 [P] [US4] Deepen photosphere limb darkening (`pow(ndotv, 0.92)`), dark solar pores (`poreCol * 0.22`), and controlled disc-interior `baseGain` (`0.68..0.84`) in `STAR_UNIFIED_FRAG` per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/shaders.ts`
- [X] T017 [US4] Update loudness-tier assertions and add `-14 LUFS` Crimson Red Giant climax (`>= 0.85`), quiet ambient (`< 0.62`), silent (`=== 0`), `SHAFT_FRAG` falloff, and `STAR_UNIFIED_FRAG` contrast tests (`SC-004`) in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 4 is independently complete and testable — velvet-black space contrast, boiling photosphere texture, and full 3-regime thermal arcs hold across energetic and ambient tracks.

---

## Phase 7: User Story 5 - Climax-Synchronized Corridor Choreography & Balanced 360° Roll Cadence (Priority: P2)

**Goal**: Anchor Ring and Asteroid corridor stretches to major musical climaxes with energetic thermal variety across both stretch types, and subdivide extended-climax `360°` roll marathons into `1–2` revolution bursts separated by `8–12 s` of dramatic `±35°–50°` banking (`FR-011`, `FR-012`, `FR-013`).

**Independent Test**: Run multi-climax, short-track (`< 50 s`), and extended-climax (`>= 20 s`) scheduling and roll-cadence tests in `tests/solar-loom.test.ts`, verifying `100%` primary climax overlap (outside comet showcase buffers), energetic Ring + Asteroid parity variety, `1 <= magnitude <= 2`, and `8–12 s` banking breathers.

### Implementation & Tests for User Story 5

- [X] T018 [US5] Refactor `buildCorridorZones()` into a two-stage climax-anchored + gap-filled scheduler with alternating parity scoring per `data-model.md` (`CorridorZoneSpan.kind`, `CorridorZoneSpan.t0`, `CorridorZoneSpan.t1`, `CorridorZoneSpan.bufferBeforeS`, `CorridorZoneSpan.bufferAfterS`, `CorridorZoneSpan.thermalRegime`) in `src/scenarios/solar-loom/analysis.ts`
- [X] T019 [US5] Export `CORKSCREW_MAX_REVOLUTIONS`, `CORKSCREW_BREATHER_MIN_S`, `CORKSCREW_BREATHER_MAX_S`, move `detectSolarLoomBeats()` ahead of roll scheduling for beat-snapped sub-event boundaries, and refactor extended-climax `rollEvents` into phrased `1–2` rev corkscrew bursts separated by `8–12 s` `±35°–50°` banking breathers per `data-model.md` (`RollEvent.magnitude`, `RollEvent.t0`, `RollEvent.t1`, `CORKSCREW_MIN_DURATION_S`, `CORKSCREW_MAX_REVOLUTIONS`, `CORKSCREW_BREATHER_MIN_S`, `CORKSCREW_BREATHER_MAX_S`) and `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/analysis.ts`
- [X] T020 [US5] Add climax-anchored corridor alignment, multi-peak energetic Ring/Asteroid variety, short-track buffer safety, `<= 2` consecutive corkscrew cap, and `8–12 s` banking breather invariant tests (`SC-005`) in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 5 is independently complete and testable — climaxes land inside varied active corridor stretches with balanced, punchy roll choreography.

---

## Phase 8: User Story 6 - Monumental Megastructures, Smooth Volumetric Clouds & High-Contrast Ring Materials (Priority: P2)

**Goal**: Upgrade megastructure conduits to `650–1,200 m` open-ended end-faded scale with star clearance and reduced open-buffer density, smooth volumetric close nebula clouds with `12` noise-warped steps plus a `1/2`-res `3×3` Gaussian denoise pass, keep floating off-track ring bodies glossy dark obsidian on beats, sharpen mega-ring titanium/trim contrast, and soften distant edge-on ring curves (`FR-014`, `FR-015`, `FR-016`).

**Independent Test**: Run conduit placement/height/clearance/near-far parity tests, open-ended spire geometry checks, `NEBULA_BLUR_FRAG` lifecycle verification, and shader contract tests for `SPIRE_*`, `CANYON_PILLAR_FRAG`, `TORUS_*`, `RING_FRAG`, and `FAR_RING_*` in `tests/solar-loom.test.ts`.

### Implementation & Tests for User Story 6

- [X] T021 [P] [US6] Export `SPIRE_MIN_HEIGHT`, `SPIRE_MAX_HEIGHT`, `SPIRE_STAR_CLEARANCE_DEG` and update `emitSpiresForRange()` for `650–1,200 m` heights, thinned open-buffer retention (`0.45`, lateral offset `>= 95 m`), and `>= 14°` Living Star sightline clearance with bit-exact near/far parity per `data-model.md` (`SolarLoomSegment`, `SolarLoomFarSegment`, `SPIRE_MIN_HEIGHT`, `SPIRE_MAX_HEIGHT`, `SPIRE_STAR_CLEARANCE_DEG`) and `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/geometry.ts`
- [X] T022 [P] [US6] Update `SPIRE_FRAG`, `FAR_SPIRE_VERT`/`FAR_SPIRE_FRAG` (`vLocalPos`, smooth `endFade`, longitudinal fluting), `CANYON_PILLAR_FRAG` (`12` noise-warped steps, `nebulaDualPalette` harmony, deeper dust cores), `TORUS_VERT`/`TORUS_FRAG` (`vLocalZ` equatorial glow line, dark obsidian body, crisp Fresnel rim), `RING_FRAG` (tight `edgeSpill` and `neonPower`), and `FAR_RING_VERT`/`FAR_RING_FRAG` (`vRingAxis` edge-on distant attenuation) per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/shaders.ts`
- [X] T023 [P] [US6] Add Stage 2b `1/2`-res `3×3` Gaussian denoise pass (`NEBULA_BLUR_FRAG`, `nebulaBlurTarget`, `nebulaBlurMat` with float/byte fallback, `resize()`, `dispose()`, and `FINAL_FRAG` `tNebula` wiring) in `SolarPost` per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/post.ts`
- [X] T024 [P] [US6] Switch `buildSpireGeometry()` and `buildFarSpireGeometry()` to open-ended (`openEnded = true`) cylinders and configure spire materials for `transparent: true`, `NormalBlending`, `depthWrite: true` per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/scene.ts`
- [X] T025 [US6] Add unit tests verifying monumental conduit height/sparsity/star-clearance/near-far parity, open-ended spire geometry, `NEBULA_BLUR_FRAG` resize/dispose wiring, and `SPIRE_*`/`CANYON_PILLAR_FRAG`/`TORUS_*`/`RING_FRAG`/`FAR_RING_*` shader contracts (`SC-006`) in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 6 is independently complete and testable — conduits fade seamlessly into space, volumetric clouds are grain-free, and floating/mega rings maintain crisp obsidian and titanium contrast.

---

## Phase 9: User Story 7 - Spotless Opening, Refined Deep-Sky & Hardware Details, Organic Cool-Down & Platform Guarantees (Priority: P3)

**Goal**: Guarantee `0` ice crystal shards during `[0, 20.0 s]` and silent tracks, refine cool crystalline stardust glints, luminance-match and fade the far highway horizon seamlessly, layer subtle deep-sky nebula gas, make asteroid rim lighting physically directional toward the Living Star with continuous close magma veins, sharpen spiral galaxies, replace blocky edge brackets with sleek 14-station swept curved chamfered fins, and apply stateless asymmetric thermal cool-down smoothing (`FR-017`, `FR-018`, `FR-019`, `FR-020`, `FR-021`).

**Independent Test**: Run `tests/solar-loom.test.ts` verifying `0` ice crystals in `[0, 20.0 s]` and silent tracks, `9` shared `uIntroReveal` corridor bindings, curved chamfered `buildBracketGeometry()` clearance/normals, stateless asymmetric cool-down (`>= 3.5 s`), P8/P9/P10 shader contracts, arbitrary-time determinism, and sibling-scenario isolation.

### Implementation & Tests for User Story 7

- [X] T026 [P] [US7] Gate `G4b` ice crystal emission in `buildSolarLoomSegment()` to emit `0` crystals on silent tracks and skip slots with `ts < analysis.introPhysicalStartS` per `data-model.md` (`SolarLoomSegment.crystals`) in `src/scenarios/solar-loom/geometry.ts`
- [X] T027 [P] [US7] Export `STAR_HEAT_RISE_TAU_S` and `STAR_HEAT_FALL_TAU_S` and replace symmetric `starHeat` blur with precomputed stateless 100 Hz asymmetric exponential attack/release (`τ_rise = 0.95 s`, `τ_fall = 4.0 s`) + `0.35 s` `blur2` per `data-model.md` (`SolarLoomAnalysis.starHeat`) and `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/analysis.ts`
- [X] T028 [P] [US7] Update `CRYSTAL_FRAG` (`uIntroReveal` discard + IGN dissolve), `DUST_VERT`/`DUST_FRAG` (`<= 4.5 px` cool glints + feathered SDF), `FAR_RIBBON_FRAG` (`tNebulaCube`/`uTime`/`uStarHeat`/`uSlopeBias`, smoked-glass parity, quadratic rail fade, `[1500, 2100 m]` alpha dissolve), `NEBULA_BAKE_FRAG` (broad `galBand` smooth FBM gas underlayer), `ASTEROID_FRAG`/`FAR_ASTEROID_FRAG` (directional `dot(baseN, l)` basalt rim + close `< 140 m` volcanic magma vein continuity), `GALAXY_FRAG` (sharper arms, dust lanes, mid/far `diskGain`), and `HARDWARE_FRAG` (`specShell * 0.95`) per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/shaders.ts`
- [X] T029 [P] [US7] Bind `uIntroReveal: this.uIntroReveal` on `crysMat` (`9` shared corridor bindings), bind `tNebulaCube`/`uTime`/`uStarHeat`/`uSlopeBias` with `transparent: true, depthWrite: true` on `farRibbonMat`, and replace and export `buildBracketGeometry()` as a continuous 14-station swept curved chamfered aerodynamic fin per side (`|x| >= 4.02 m`, zero `BoxGeometry`) per `contracts/solar-loom-v9-contracts.md` in `src/scenarios/solar-loom/scene.ts`
- [X] T030 [US7] Update affected v8 crystal/intro assertions (`9` `uIntroReveal` bindings, silent `0` crystals) and add unit tests for `[0, 20.0 s]` spotless crystals, curved `buildBracketGeometry()` clearance/normals, stateless asymmetric cool-down (`>= 3.5 s`), P8/P9/P10 shader contracts, out-of-order arbitrary-time determinism, and sibling-scenario isolation (`SC-007`, `SC-008`) in `tests/solar-loom.test.ts`

**Checkpoint**: All seven user stories (`US1`–`US7`) are complete and independently verified by pure Node unit invariants.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Synchronize official documentation to Solar Loom `v9`, run all mandatory build/typecheck/test gates, confirm strict isolation, and complete live `1080p` visual and `60 FPS` verification.

- [X] T031 [P] Synchronize **The Solar Loom** specification from `version: 8` to `version: 9` (preserving `DECIDED`/`PROPOSED`/`OPEN` status discipline and zero private reference disclosures) in `docs/PRODUCT_SPEC.md`
- [X] T032 [P] Synchronize **The Solar Loom** architecture, shader, post-processing (`NEBULA_BLUR_FRAG`), and `v9` inventory (preserving `DECIDED`/`RECOMMENDED`/`PROPOSED`/`OPEN` status discipline and zero private reference disclosures) in `docs/TECHNICAL_ARCHITECTURE.md`
- [X] T033 Run all mandatory automated quality gates (`npm run typecheck`, `npm test`, `npm run build`) and verify `0` failures and `0` edits outside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, `docs/PRODUCT_SPEC.md`, and `docs/TECHNICAL_ARCHITECTURE.md` per `specs/009-solar-loom-art-polish/quickstart.md`
- [ ] T034 Execute the live `1080p` browser visual and `60 FPS` performance checklist (spotless opening, smoked-mirror deck, ring stretches, visible Comet/Meteor, Crimson climaxes with FOV-compensated star & phrased rolls, conduits/clouds/asteroids, organic ending cool-down, ambient track check, and clean exit disposal) per `specs/009-solar-loom-art-polish/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) — **BLOCKS all user stories** (`version: 9` and ADR 0013 identity gate).
- **User Stories (Phases 3–9)**: All depend on Foundational (Phase 2) completion:
  - **US1 (P1)**: Independent after Phase 2.
  - **US2 (P1)**: Independent after Phase 2.
  - **US3 (P1)**: Independent after Phase 2 (re-validate US3 tests after US5 updates `rollEvents` to confirm `ndcY >= -0.05` holds under v9 phrased roll cadence).
  - **US4 (P1)**: Independent after Phase 2.
  - **US5 (P2)**: Recommended after US4 (`buildCorridorZones()` uses recalibrated `starHeat`/`intensityCeiling` for energetic parity selection).
  - **US6 (P2)**: Independent after Phase 2.
  - **US7 (P3)**: Recommended after US2 (`farRibbonMat` mirrors `ribbonMat`'s `tNebulaCube` reflection) and US4 (`starHeat` asymmetric EMA builds on recalibrated `intensityCeiling`).
- **Polish (Phase 10)**: Depends on all desired user stories (`US1`–`US7`) being complete.

### Within Each User Story

- Pure logic (`analysis.ts`, `path.ts`, `geometry.ts`) and independent shader/post/scene files marked `[P]` can run concurrently.
- Same-file edits within a story run sequentially in TaskID order.
- Story-specific unit tests in `tests/solar-loom.test.ts` run at the end of each story phase to validate the story independently before moving on.

### Parallel Opportunities

- **US2**: `T007` (`shaders.ts`) || `T008` (`scene.ts`)
- **US3**: After `T010` (`path.ts`), run `T011` (`path.ts`) || `T012` (`scene.ts`)
- **US4**: `T014` (`analysis.ts`) || `T015` (`post.ts`) || `T016` (`shaders.ts`)
- **US6**: `T021` (`geometry.ts`) || `T022` (`shaders.ts`) || `T023` (`post.ts`) || `T024` (`scene.ts`)
- **US7**: `T026` (`geometry.ts`) || `T027` (`analysis.ts`) || `T028` (`shaders.ts`) || `T029` (`scene.ts`)
- **Polish**: `T031` (`docs/PRODUCT_SPEC.md`) || `T032` (`docs/TECHNICAL_ARCHITECTURE.md`)

---

## Parallel Example: User Story 6

```text
# Launch all four independent implementation files for User Story 6 together:
Task: "T021 [P] [US6] Update emitSpiresForRange() in src/scenarios/solar-loom/geometry.ts"
Task: "T022 [P] [US6] Update SPIRE/CANYON_PILLAR/TORUS/RING/FAR_RING shaders in src/scenarios/solar-loom/shaders.ts"
Task: "T023 [P] [US6] Add NEBULA_BLUR_FRAG denoise pass in src/scenarios/solar-loom/post.ts"
Task: "T024 [P] [US6] Switch spire builders to open-ended cylinders in src/scenarios/solar-loom/scene.ts"

# Then verify all US6 invariants together:
Task: "T025 [US6] Add US6 geometry, post-pass, and shader invariant tests in tests/solar-loom.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only — Or All P1 Stories US1–US4)

1. Complete Phase 1 (Setup) + Phase 2 (Foundational `version: 9` + `stableSongSeed: true`).
2. Complete Phase 3 (**US1**: Visible, Heroically Framed Comet/Meteor) → **STOP and VALIDATE** (`node --test tests/solar-loom.test.ts`).
3. Continue with remaining P1 stories (**US2** Smoked-Mirror Highway, **US3** Extreme FOV + Compensated Above-Deck Star, **US4** High-Contrast Solar Lighting & Crimson Climax) to complete the core visual turnaround.

### Full v9 Cohesive Release (Recommended per Spec Clarification)

1. Complete Setup + Foundational (`T001`–`T003`).
2. Deliver all P1 stories (`US1`–`US4`, `T004`–`T017`), validating `node --test tests/solar-loom.test.ts` at each checkpoint.
3. Deliver P2 stories (`US5`–`US6`, `T018`–`T025`), validating `node --test tests/solar-loom.test.ts` (including US3 above-deck framing under v9 phrased roll cadence).
4. Deliver P3 story (`US7`, `T026`–`T030`).
5. Complete Phase 10 Polish (`T031`–`T034`): sync `docs/`, pass `npm run typecheck`, `npm test`, `npm run build`, and execute live `1080p` verification.

---

## Notes

- All implementation tasks remain strictly isolated inside `src/scenarios/solar-loom/` (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `shaders.ts`, `scene.ts`, `post.ts`) with zero changes to `Voxel Dreamscape`, `Synthwave Dimension`, shared infrastructure, or `server/`.
- Preserve strict GLSL ES 3.00 NaN-safe idioms (`safeNormalize`, bounded `dot`/`pow`, pre-discard `dFdx`/`dFdy`, `finiteClamp`) and zero-copy transferable TypedArray layouts (depth `<= 1`).
- Never commit or reference private local reference filenames, paths, or external game titles in code, tests, commits, or documentation.
