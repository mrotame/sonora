---

description: "Actionable, dependency-ordered task list for The Solar Loom contour anti-aliasing, thin-line continuity & occlusion fixes"
---

# Tasks: The Solar Loom — Distant Contour Anti-Aliasing, Thin-Line Continuity & Clean Depth Occlusion

**Input**: Design documents from `/specs/013-solar-loom-contour-fixes/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/solar-loom-v13-contract.md`, `quickstart.md`

**Tests**: Automated Node shader/post-processing/material contract checks in `tests/solar-loom.test.ts` plus live hardware GPU visual checks are included per `spec.md` (`SC-001`–`SC-005`), `quickstart.md`, and Constitution Principle VII.

**Organization**: Tasks are grouped by user story (`US1`–`US4`) in priority order (`P1` -> `P1` -> `P2` -> `P2`) so each visual fix layer can be implemented, tested, and verified cleanly inside `src/scenarios/solar-loom/{post,shaders,scene}.ts`, `tests/solar-loom.test.ts`, and `docs/`, leaving `logic.ts` (`version: 12`) and all pure Worker modules untouched.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`–`[US4]`), applied strictly to user-story phases
- Every task specifies exact repository file paths and cites canonical constraints in `data-model.md` and `contracts/solar-loom-v13-contract.md`

## Path Conventions

- **Scenario WebGL 2 rendering (Main thread)**: `src/scenarios/solar-loom/post.ts`, `shaders.ts`, `scene.ts`
- **Automated contract & determinism tests**: `tests/solar-loom.test.ts`
- **Project documentation (sync upon completion)**: `docs/TECHNICAL_ARCHITECTURE.md`, `docs/PRODUCT_SPEC.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Establish an exact pre-edit verification baseline across the active `v12` working tree before modifying shaders, materials, or post-processing.

- [X] T001 Run pre-edit baseline gates (`npm run typecheck`, `node --test tests/solar-loom.test.ts`, `npm run build`) from repository root to record the baseline test/build state before applying `013` rendering fixes

---

## Phase 2: Foundational (Pre-Discard Derivatives & Partitioned Handovers)

**Purpose**: Establish shared GLSL ES 3.00 pre-discard screen-derivative ordering, the box-filtered stripe coverage helper, and non-overlapping near/far distance partition bounds needed by `US1`, `US2`, and `US3`.

**⚠️ CRITICAL**: Complete this phase before user story shader/material changes so all downstream edge filtering and opaque/depthWrite handovers remain NaN-safe and seam-free.

- [X] T002 [P] Hoist `fwidth(...)` gradient evaluations cleanly above all conditional `discard;` branches across `RIBBON_FRAG`, `FAR_RIBBON_FRAG`, `TORUS_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `ASTEROID_FRAG`, and `FAR_ASTEROID_FRAG`, and define the exact pixel-interval box-coverage helper `bandCov(u, fw, a, b)` inside `src/scenarios/solar-loom/shaders.ts` per `data-model.md` Section 1 (`Thin Luminous Accent`: `bandCov(absU, fwU, a, b)`, `fwN`) and `contracts/solar-loom-v13-contract.md` Section 3.1
- [X] T003 [P] Align near/far uniform handover constants (`476/480` m mega-rings, `576/580` m asteroids, `718/722` m conduits, `580/584` m ribbon) inside `src/scenarios/solar-loom/scene.ts` per `data-model.md` Section 1 (`Distant Corridor Silhouette.non-overlapping handover thresholds`) and Section 2 (`Distance Partition`), and `contracts/solar-loom-v13-contract.md` Section 3.2

**Checkpoint**: Derivative safety (`2×2` helper-lane correctness) and partitioned distance handover constants are established; user story phases can proceed.

---

## Phase 3: User Story 1 — Smooth, Continuous Contours & Thin Silhouettes on Distant Structures (Priority: P1) 🎯 MVP

**Goal**: Eliminate broken dotted `1–3`-pixel rings, spiky HDR bright contour teeth on conduits/asteroids, high-frequency spire collar strobing, and un-smoothed dark-on-dark horizon edges across both `1×` and HiDPI screens (`FR-001`, `FR-002`, `FR-006`, `SC-001`).

**Independent Test**: Verify `SolarPost` pre-bloom perceptual `SCENE_AA_FRAG` (`<= 1/64` edge floor, 8-neighbor FXAA 3.11 subpixel cap `<= 0.30`, non-overshooting 8-step walk, Karis HDR edge weighting, `w * h <= 2_800_000` `4×` MSAA, full disposal) and `TORUS`/`SPIRE`/`ASTEROID` normal-variance prefiltering via `tests/solar-loom.test.ts` plus live `1×` and `1.5×` DPR GPU screenshots across `t=12s–85s`.

### Implementation for User Story 1

- [X] T004 [P] [US1] Replace post-tonemap `ldrTarget` + `FXAA_FRAG` with reusable `aaSceneTarget` (`this.type`, `LinearFilter`) and pre-bloom `SCENE_AA_FRAG` (`Stage 1c`), configure pixel-budgeted adaptive MSAA (`desiredSamples = w * h <= 2_800_000 ? 4 : 2`), implement perceptual ACES-gamma edge luma (`>= 1/64` threshold floor), 8-neighbor FXAA 3.11 subpixel averaging with quadratic thin-line-safe cap (`<= 0.30`), clean 8-step walk without post-sample UV overshoot, Karis luminance-weighted 2-tap HDR `.rgb` blend + linear `.a` blend, route `downMat` (bloom) and `finalMat` to read `aaSceneTarget.texture`, restore `ign(gl_FragCoord.xy)` debanding in `FINAL_FRAG` -> `previous`, and wire complete `resize()`/`dispose()` cleanup in `src/scenarios/solar-loom/post.ts` per `data-model.md` Section 1 (`Occlusion & Halo Boundary`: `desiredSamples`, `aaSceneTarget`, `SCENE_AA_FRAG`) and `contracts/solar-loom-v13-contract.md` Section 1.1–1.2
- [X] T005 [P] [US1] Add normal-variance & derivative prefiltering in `src/scenarios/solar-loom/shaders.ts`: filter `TORUS_FRAG` equatorial `eqLine` via `fwidth(vLocalZ)` (`eqW = max(0.022, fwZ * 1.10)` with energy conservation `0.022 / eqW`) + damp `fresnel`/`specSharp` via `fwN`, Nyquist-fade `SPIRE_FRAG`/`FAR_SPIRE_FRAG` `collar`/`collarEdge`/`flute` via `fwY` + `fwN` while damping grazing `rim` teeth, and apply normal-variance `fwN` attenuation to `ASTEROID_FRAG`/`FAR_ASTEROID_FRAG` grazing `rim`/`eclipseRim` per `data-model.md` Section 1 (`Thin Luminous Accent`: `fwidth(vLocalZ)`, `fwN`, `fwY`, `grazing rim clamp`) and `contracts/solar-loom-v13-contract.md` Section 3.3 (depends on T002)
- [X] T006 [US1] Add automated `US1` shader and post-processing contract assertions in `tests/solar-loom.test.ts` validating `aaSceneTarget`/`SCENE_AA_FRAG` wiring & disposal, `<= 1/64` floor, 8-neighbor subpixel `<= 0.30`, non-overshooting 8-step loop, Karis HDR blending, `w * h <= 2_800_000` MSAA budget, and `TORUS`/`SPIRE`/`ASTEROID` prefiltering invariants per `contracts/solar-loom-v13-contract.md` Section 4 (depends on T004, T005)

**Checkpoint**: User Story 1 delivers smooth continuous `1–3`-pixel curves, clean dark and bright silhouettes, and `4×` MSAA coverage across `1×` and desktop HiDPI (MVP visual quality fix).

---

## Phase 4: User Story 2 — True Physical Depth Occlusion & Overlap-Free Multi-Object Boundaries (Priority: P1)

**Goal**: Restore front-to-back physical depth ordering across all solid world structures so spires cleanly hide occluded torus arcs behind them, collared conduits never self-overlap into zebra stripes, near/far transitions show zero double-alpha dips, and zero stippled/binary holes return (`FR-003`, `SC-002`).

**Independent Test**: Verify material transparency/depthWrite/renderOrder settings in `scene.ts`, non-overlapping shader handover cutoffs and smooth vertex emergence/tube-taper fades in `shaders.ts` (`0` `ign` pixel-hole `discard`, `0` binary `RING_FRAG` `profileVis < 0.05` `discard`), and live visual inspection of intersecting spire/torus clusters at `t=72s–85s`.

### Implementation for User Story 2

- [X] T007 [P] [US2] Upgrade transition fades & partitioned handovers in `src/scenarios/solar-loom/shaders.ts`: add continuous `FAR_ASTEROID_VERT` scale emergence (`[1040, 780]` m + solar/BH clears mirroring `ASTEROID_VERT`) paired with cosmic mist blending in `FAR_ASTEROID_FRAG` (`alpha = 1.0`, `[576, 1040)` m vs `< 580` m `ASTEROID_FRAG`); convert `RING_VERT`/`FAR_RING_VERT` profile & far fades to minor-tube tapering around major radius `MEGA_RING_INNER_RADIUS + 0.68` (`alpha = 1.0`, eliminating binary `RING_FRAG` `profileVis < 0.05` `discard`, partitioning `< 480` m vs `[476, 900)` m); partition `SPIRE_FRAG`/`FAR_SPIRE_FRAG` (`< 722` m vs `[718, 2100)` m) with `alpha < 0.04` early-discard on tip fades; and add smooth `TORUS_VERT` distance & star-clearance scale attenuation per `data-model.md` Section 1 (`Distant Corridor Silhouette`: `vertex emergence scale / tube taper`, `non-overlapping handover thresholds`) and Section 2 (`Distance Partition`), and `contracts/solar-loom-v13-contract.md` Section 3.2 (depends on T002, T003, T005)
- [X] T008 [US2] Restore solid depth-writing material flags and render order hierarchy in `src/scenarios/solar-loom/scene.ts`: set `transparent: false, depthTest: true, depthWrite: true` (`renderOrder = 2`) on `farAstMat` and `farRingMat` alongside `astMat` and `ringMat`, enable `depthWrite: true` and `depthTest: true` on `spireMat` (`renderOrder = 1`), `farSpireMat` (`renderOrder = 1`), `torusMat` (`renderOrder = 2`), `hwMat` (`renderOrder = 4`), `farRibbonMat` (`renderOrder = 5`), and `ribbonMat` (`renderOrder = 6`), and set `bhMesh.renderOrder = 3` (leaving `crysMesh` at `7` and `dustMesh` at `10` as `depthWrite: false`) per `data-model.md` Section 2 (`Pass Queue`, `Order (renderOrder)`, `Blending & Depth State`) and `contracts/solar-loom-v13-contract.md` Section 2.1 (depends on T003, T007)
- [X] T009 [US2] Update material-depth, opaque far-pool, `renderOrder`, and partitioned handover contract tests in `tests/solar-loom.test.ts` validating `depthWrite: true` across solid pools, `opaque` `farAstMat`/`farRingMat`/`ringMat`, `bhMesh.renderOrder = 3`, `0` binary `RING_FRAG` cutouts, and `0` stochastic `ign` pixel-hole discards per `contracts/solar-loom-v13-contract.md` Sections 2 & 4 (depends on T007, T008)

**Checkpoint**: User Stories 1 and 2 together eliminate contour teeth, broken arcs, zebra collar overlaps, and behind-spire torus occlusion bugs.

---

## Phase 5: User Story 3 — Cohesive Distant Highway Rails & Clean Solar Silhouette Boundaries (Priority: P2)

**Goal**: Keep far curved orbital highway rails clearly separated and unbroken without horizontal smearing or trailing dark horizon curve smudges, and smooth solar-shaft silhouette edges around asteroids passing across the Living Star (`FR-004`, `FR-005`, `SC-003`).

**Independent Test**: Verify signed `fwidth(vUv.x)` + `bandCov` rail filtering and `atmCol` horizon mist dissolves in `RIBBON_FRAG`/`FAR_RIBBON_FRAG`, verify `FINAL_FRAG` full-resolution `foregroundMask` solar shaft masking without `1/4`-res edge stepping in `SHAFT_FRAG`, and visually inspect curved horizon bends (`t=12s`, `t=38s`, `t=72s`) and solar-transiting asteroids (`t=38s`).

### Implementation for User Story 3

- [X] T010 [P] [US3] Refactor rail coverage and horizon dissolve in `RIBBON_FRAG` and `FAR_RIBBON_FRAG` inside `src/scenarios/solar-loom/shaders.ts`: evaluate signed `fwidth(vUv.x)`, compute `isNeonRail = bandCov(absU, fwU, 0.745, 0.845)` and `isMetalGuard = bandCov(absU, fwU, 0.875, 1.055)`, enforce partitioned cutoffs (`RIBBON_FRAG` `< 584` m vs `FAR_RIBBON_FRAG` `>= 580` m), and blend `FAR_RIBBON_FRAG` smoked deck/spec color smoothly into `tNebulaCube` atmospheric mist (`atmCol`) before vanishing at the horizon tip per `data-model.md` Section 1 (`Thin Luminous Accent`: `fwidth(vUv.x)`, `bandCov`; `Distant Corridor Silhouette`: `horizon atmospheric atmCol blend`) and `contracts/solar-loom-v13-contract.md` Sections 3.2–3.3 (depends on T002, T007)
- [X] T011 [P] [US3] Remove coarse `1/4`-res `selfOpen`/`foregroundMask` cutout from `SHAFT_FRAG` and apply full-resolution `mix(0.10, 1.0, 1.0 - clamp(baseScene.a, 0.0, 1.0))` directly to `tShafts` inside `FINAL_FRAG` in `src/scenarios/solar-loom/post.ts` per `data-model.md` Section 1 (`Occlusion & Halo Boundary.SCENE_AA_FRAG`, `aaSceneTarget.a` full-res `foregroundMask`) and `contracts/solar-loom-v13-contract.md` Section 1.3 (depends on T004)
- [X] T012 [US3] Add automated `US3` contract tests in `tests/solar-loom.test.ts` verifying signed `fwidth(vUv.x)` + `bandCov` rail coverage in `RIBBON_FRAG`/`FAR_RIBBON_FRAG`, atmospheric `atmCol` mist dissolve on `FAR_RIBBON_FRAG`, and full-resolution solar shaft masking in `FINAL_FRAG` vs smooth radial `SHAFT_FRAG` per `contracts/solar-loom-v13-contract.md` Section 4 (depends on T010, T011)

**Checkpoint**: All three user-facing visual stories (`US1`–`US3`) — distant contours/thin lines, physical Z-occlusion, far highway cohesion, and smooth solar haloes — are complete and test-backed.

---

## Phase 6: User Story 4 — Preserved Glow, Foreground Clarity & Responsive Real-Time Playback (Priority: P2)

**Goal**: Verify zero regressions to close-range sharpness, `60 FPS @ 1080p` efficiency, stateless arbitrary-time determinism, scenario isolation, and all prior `v12` behaviors (`FR-007`, `FR-008`, `SC-004`, `SC-005`).

**Independent Test**: Run full `tests/solar-loom.test.ts` covering all `v10`/`v11`/`v12` and `013` invariants, verify `git status` / file isolation inside `src/scenarios/solar-loom/{post,shaders,scene}.ts`, and check arbitrary out-of-order seek visual parity on live GPU playback.

### Implementation for User Story 4

- [X] T013 [US4] Execute and verify the complete Solar Loom deterministic & rendering suite (`node --test tests/solar-loom.test.ts`) confirming zero regressions to `v12` musical pace, Blue → Yellow → Red thermal star gradient, Comet removal, ADR 0013 song-signature continuity, `v11` close-range clarity, and `013` contour/occlusion contracts per `data-model.md` Section 2 (`State Transitions`) and `contracts/solar-loom-v13-contract.md` Section 4 (depends on T006, T009, T012)

---

## Phase 7: Polish, Live Verification & Documentation Sync

**Purpose**: Final cross-cutting build gates, live GPU inspection across `1×` and `1.5×` DPR on `EasD4DCtJbs`, and synchronized project documentation.

- [X] T014 Run all mandatory automated repository gates (`npm run typecheck`, `npm test`, `npm run build`) from repository root and confirm `0` errors and `0` skipped/relaxed checks per `specs/013-solar-loom-contour-fixes/quickstart.md` Section 1 (depends on T013)
- [ ] T015 Execute live hardware GPU partial playback validation on `https://www.youtube.com/watch?v=EasD4DCtJbs` (`t=12s–85s` at both `1×` and `1.5×` HiDPI scales, plus out-of-order seeks to `38s`, `54s`, `85s`) inspecting zoomed contour crops, depth occlusion between tori and conduits, far curved rails, and solar haloes per `specs/013-solar-loom-contour-fixes/quickstart.md` Section 2 (depends on T014)
- [X] T016 [P] Synchronize technical rendering pipeline summary (`SCENE_AA_FRAG` / `aaSceneTarget` pre-bloom AA, full-res solar cutout, shader derivative clamping, and `depthWrite` / opaque far-pool hierarchy) in `docs/TECHNICAL_ARCHITECTURE.md` and `docs/PRODUCT_SPEC.md` per repository documentation rules (depends on T014)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — starts immediately.
- **Phase 2 (Foundational)**: Depends on T001 — `T002` (`shaders.ts`) and `T003` (`scene.ts`) run in parallel (`[P]`) and unlock all shader/material work.
- **Phase 3 (`US1`, P1 — MVP)**: Depends on `T002` (`shaders.ts` helpers). `T004` (`post.ts`) can run immediately in parallel with `T002`/`T005`, followed by `T006` (`tests/solar-loom.test.ts`).
- **Phase 4 (`US2`, P1)**: Depends on `T002`, `T003`, `T005` (`shaders.ts` sequence); `T007` (`shaders.ts`) -> `T008` (`scene.ts`) -> `T009` (`tests/solar-loom.test.ts`).
- **Phase 5 (`US3`, P2)**: `T010` (`shaders.ts`) follows `T007`; `T011` (`post.ts`) follows `T004` (can run completely in parallel `[P]` with `US2`!); `T012` (`tests/solar-loom.test.ts`) verifies both.
- **Phase 6 (`US4`, P2)**: `T013` consolidates full `solar-loom.test.ts` validation after `T006`, `T009`, `T012`.
- **Phase 7 (Polish)**: `T014` (`typecheck` + `test` + `build`) -> `T015` (live GPU verification) & `T016` (`docs/` sync).

### Story Completion Order & Parallelism

- File-level serialization:
  - `src/scenarios/solar-loom/post.ts`: `T004` -> `T011`
  - `src/scenarios/solar-loom/shaders.ts`: `T002` -> `T005` -> `T007` -> `T010`
  - `src/scenarios/solar-loom/scene.ts`: `T003` -> `T008`
  - `tests/solar-loom.test.ts`: `T006` -> `T009` -> `T012` -> `T013`
- Because `post.ts`, `shaders.ts`, and `scene.ts` are independent files during their core edits, **post-processing (`T004`, `T011`)** can run in parallel with **shader prefiltering & handovers (`T002`, `T005`, `T007`, `T010`)** and **scene uniform/depth setup (`T003`)**.

---

## Parallel Example: Cross-Module Concurrent Execution (`US1` + Foundational)

```text
# Stream A (post.ts — US1/US3):
Task T004: Replace ldrTarget/FXAA_FRAG with aaSceneTarget/SCENE_AA_FRAG & 4x MSAA budget in src/scenarios/solar-loom/post.ts
Task T011: Move full-res foregroundMask to FINAL_FRAG in src/scenarios/solar-loom/post.ts

# Stream B (shaders.ts — Foundational/US1/US2/US3):
Task T002: Pre-discard fwidth(...) ordering & bandCov helper in src/scenarios/solar-loom/shaders.ts
Task T005: Derivative prefiltering (eqW, fwN, fwY) across tori, spires & asteroids in src/scenarios/solar-loom/shaders.ts

# Stream C (scene.ts — Foundational):
Task T003: Update handover distance thresholds in src/scenarios/solar-loom/scene.ts
```

---

## Implementation Strategy

### MVP First (`US1` + Foundational Core)

1. Complete Phase 1 (`T001`) + Phase 2 (`T002`, `T003`).
2. Complete Phase 3 (`US1`: `T004`, `T005`, `T006`) — immediately delivers pre-bloom perceptual FXAA 3.11 + Karis HDR blend + HiDPI `4×` MSAA + derivative-clamped rims, eliminating `1–3`-px broken curves and conduit/asteroid edge teeth.
3. Incrementally add Phase 4 (`US2`: `T007`–`T009`) for solid Z-occlusion, then Phase 5 (`US3`: `T010`–`T012`) for clean far track rails/mist dissolve and smooth solar-ray boundaries, then Phase 6 (`T013`) and Phase 7 (`T014`–`T016`) final GPU + build validation.
