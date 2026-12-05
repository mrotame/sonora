---

description: "Actionable, dependency-ordered task list for The Solar Loom v10 Cinema Polish"
---

# Tasks: The Solar Loom — v10 Cinema Polish, Thermonuclear Red Giant, Sweeping Comet & Horizon Purity

**Input**: Design documents from `specs/010-solar-loom-v10-polish/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/solar-loom-v10-contract.md`, `quickstart.md`

**Tests**: Included per Sonora Constitution Principle VII (invariant-driven pure Node tests in `tests/solar-loom.test.ts` validating deterministic contracts, framing bounds, corridor scheduling, and shader/scene invariants).

**Organization**: Tasks are grouped by user story (`US1`–`US9`) in priority order (`P1 → P2 → P3`) so each story is independently implementable and testable while maintaining strict isolation inside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and official `docs/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`US1`–`US9`)
- Exact repository-relative file paths are included in every task description.

---

## Phase 1: Setup (Baseline Scope Verification)

**Purpose**: Confirm clean `v9` baseline before applying `v10` scenario-isolated refinements.

- [X] T001 Confirm baseline Solar Loom test suite and TypeScript status via `node --test tests/solar-loom.test.ts` and `npm run typecheck` before editing `src/scenarios/solar-loom/`

---

## Phase 2: Foundational (Blocking Version & Identity Prerequisites)

**Purpose**: Advance **The Solar Loom** scenario version while preserving ADR 0013 version-independent song signatures (`stableSongSeed: true`).

**⚠️ CRITICAL**: Complete before User Story verification so all `v10` invariant tests execute against version `10`.

- [X] T002 Increment `solarLoomLogic.version` from `9` to `10` while keeping `solarLoomLogic.id` and `solarLoomLogic.stableSongSeed` unchanged in `src/scenarios/solar-loom/logic.ts` (see `data-model.md` §1: `ScenarioIdentity.id`, `ScenarioIdentity.version`, `ScenarioIdentity.stableSongSeed`)
- [X] T003 Update version assertion (`version === 10`) and extend ADR 0013 cross-version `Seed` parity check (`v8 === v9 === v10`) in `tests/solar-loom.test.ts`

**Checkpoint**: Foundation ready — `solarLoomLogic` is at `v10` with stable per-song seed identity verified.

---

## Phase 3: User Story 1 - Thermonuclear Crimson Red Giant & Commanding Star Scale (Priority: P1) 🎯 MVP

**Goal**: Replace the salmon-pink ACES Red Giant washout with an incandescent orange-gold to volcanic orange-red to deep crimson-maroon photosphere, smooth the detached double-shell outer rim, and calibrate extreme-FOV star expansion to a commanding `22.5°` / `0.70` cap (`FR-001`, `FR-002`).

**Independent Test**: Run `node --test tests/solar-loom.test.ts` to verify `STAR_MAX_RADIUS_DEG === 22.5`, `STAR_FOV_COMPENSATION === 0.70`, unclipped quad half-angle (`<= 76°`), and ACES-safe `R > G > B` Red Giant shader constants; visually verify climax frames (`>= 85%` heat at `130°–139°` FOV).

- [X] T004 [P] [US1] Calibrate `STAR_MAX_RADIUS_DEG` to `22.5` and `STAR_FOV_COMPENSATION` to `0.70` while preserving `SOLAR_LOOM_FOV` and `STAR_FOV_REF_DEG` in `src/scenarios/solar-loom/path.ts` (see `data-model.md` §2: `LivingStarFraming.SOLAR_LOOM_FOV`, `LivingStarFraming.STAR_FOV_REF_DEG`, `LivingStarFraming.STAR_FOV_COMPENSATION`, `LivingStarFraming.STAR_MAX_RADIUS_DEG`)
- [X] T005 [P] [US1] Recalibrate Red Giant stops in `SOLAR_PALETTE_GLSL` (`redHot`, `redCore`, `redPore`, `redRim` with `R > G > B`) and deepen limb darkening, reduce over-disc `outerRim`, and smooth `softRim` at `rNorm = 1.0` in `STAR_UNIFIED_FRAG` in `src/scenarios/solar-loom/shaders.ts` (see `data-model.md` §6: `ThermalPalette.redStops`)
- [X] T006 [US1] Add automated unit tests verifying `STAR_MAX_RADIUS_DEG = 22.5`, `STAR_FOV_COMPENSATION = 0.70`, `<= 76°` proxy quad safety, and ACES-safe Red Giant shader palette constants in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 1 is independently functional and verifiable (MVP increment).

---

## Phase 4: User Story 2 - Unobstructed Living Star & Disciplined Open-Sky Conduits (Priority: P1)

**Goal**: Dynamically dissolve megastructure conduits around the Living Star's live active disc (`uStarRadiusRad`), concentrate conduits inside Ring Stretches, push Asteroid and non-comet open-buffer conduits to `>= 180 m` sparse periphery, and suppress conduits completely throughout active Comet windows (`FR-003`, `FR-004`).

**Independent Test**: Run `node --test tests/solar-loom.test.ts` to confirm `0` conduits inside `[comet.startS, comet.endS]`, `>= 180 m` lateral clearance in both Asteroid Stretches and regular open-sky buffers, near/far parity, and live `uStarRadiusRad` uniform binding on `spireMat`/`farSpireMat` with solar-disc fade in `SPIRE_FRAG`/`FAR_SPIRE_FRAG`.

- [X] T007 [P] [US2] Export `ASTEROID_OPEN_SPIRE_MIN_LAT_DIST = 180.0` and update `emitSpiresForRange()` to suppress conduits across active `ionic-comet` `[startS, endS]` windows and enforce `>= 180 m` sparse peripheral placement in both `asteroids` and `open` zones while preserving near/far parity in `src/scenarios/solar-loom/geometry.ts` (see `data-model.md` §5: `MegastructureConduits.ASTEROID_OPEN_SPIRE_MIN_LAT_DIST`, `MegastructureConduits.cometSuppression`, `MegastructureConduits.openRetention`, `MegastructureConduits.asteroidRetention`)
- [X] T008 [P] [US2] Add `uniform float uStarRadiusRad;` and live angular solar-disc fade `smoothstep(uStarRadiusRad * 1.05, uStarRadiusRad * 1.65, starAng)` multiplying `endFade` in `SPIRE_FRAG` and `FAR_SPIRE_FRAG` in `src/scenarios/solar-loom/shaders.ts` (see `data-model.md` §5: `MegastructureConduits.starClearFade`)
- [X] T009 [US2] Share `this.uStarRadiusRad` across `starMat`, `spireMat`, and `farSpireMat` and update it inside `applyStarScale(fovDeg)` in `src/scenarios/solar-loom/scene.ts` (see `data-model.md` §6: `SolarLoomScene.uStarRadiusRad`)
- [X] T010 [US2] Add automated tests validating zero conduits during active Comet windows, `>= 180 m` conduit lateral distance in Asteroid and non-comet open buffers, near/far parity, and `uStarRadiusRad` shader/material binding in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 2 is independently complete — zero dark conduit bars can slice across the Living Star.

---

## Phase 5: User Story 3 - Seamless, High-Craft Climax Mega-Ring Plasma & Clean Metallic Reflections (Priority: P1)

**Goal**: Eliminate the 9-o'clock radial lightning seam, mechanical symmetrical zigzags, flat solid white blowout blocks, and accidental cool-regime rainbow color bands on track-encircling mega-rings (`FR-005`, `FR-006`).

**Independent Test**: Verify via shader contract assertions in `tests/solar-loom.test.ts` (periodic `cos(ang), sin(ang)` sampling in `tNoise`, absence of `noise1D(ang * 8.5)`, shoulder roll-off compression, restrained `envNeb` barrel weight) and close-up GPU inspection of cool and hot Ring Stretches.

- [X] T011 [US3] Refactor `RING_FRAG` in `src/scenarios/solar-loom/shaders.ts` to replace non-periodic `noise1D(ang * 8.5)` lightning with `360°`-periodic `(cos(ang), sin(ang))` sampling in `tNoise`, reduce `hotspots` gain (`1.7 -> 0.55`), apply smooth shoulder compression `x / (1.0 + 0.55 * x)` on combined inner-barrel/neon peak radiance, and lower cool `envNeb` barrel weighting (`0.16 + 0.35 * fresnel`)
- [X] T012 [US3] Add shader contract assertions verifying periodic `cos/sin` plasma evaluation (zero `noise1D(ang * 8.5)` seam), shoulder roll-off compression, and restrained `envNeb` reflection weighting in `RING_FRAG` in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 3 is independently complete — climax mega-ring plasma is mathematically seam-free and highlight-controlled.

---

## Phase 6: User Story 4 - Sweeping Astrophysical Comet/Meteor Crossing Clear of the Living Star (Priority: P1)

**Goal**: Give the Comet/Meteor a wide cross-sky diagonal traversal (`640 m` lateral sweep) with `>= 18°` solar-center repulsion, a `~35%` narrower turbulent ion core separated from a curved outer dust tail, a warm white-gold Ice→Fire color bridge, and vivid trailing sparks (`FR-007`, `FR-008`).

**Independent Test**: Run `node --test tests/solar-loom.test.ts` to validate `>= 35°` cross-sky bearing sweep, `>= 18.0°` solar-center separation, `>= 240 m` highway clearance, `obliqueSin >= 0.74`, `visibility >= 0.95` at anchor, slimmed/curved `buildCometTailGeometry()` bounds, and 3-stop warm white-gold comet shaders.

- [ ] T013 [P] [US4] Export `COMET_MIN_STAR_SEPARATION_DEG = 18.0` and rewrite `evaluateCometFlyby()` in `src/scenarios/solar-loom/analysis.ts` with a wide `640 m` cross-sky diagonal sweep in roll-free `(H, V, F)` and smooth orthogonal angular repulsion keeping `>= 18.0°` from `starDir`, `>= 240 m` highway clearance, and `obliqueSin >= 0.74` (see `data-model.md` §3: `CometFlybyState.COMET_MIN_CLEARANCE_M`, `CometFlybyState.COMET_MIN_STAR_SEPARATION_DEG`, `CometFlybyState.latOff`, `CometFlybyState.obliqueSin`, `CometFlybyState.visibility`)
- [ ] T014 [P] [US4] Export `buildCometTailGeometry()` in `src/scenarios/solar-loom/scene.ts` with `~35%` narrower straighter inner ion core (`baseR: 5.8`, `spread: 18.0`, `curveY: 18.0`) separated cleanly from a curved outer dust envelope (`baseR: 22.0`, `spread: 86.0`, `curveY: 115.0`) (see `data-model.md` §6: `SolarLoomScene.buildCometTailGeometry`)
- [ ] T015 [P] [US4] Update `COMET_CORE_FRAG`, `COMET_HALO_FRAG`, `COMET_TAIL_FRAG`, `COMET_DEBRIS_VERT`, and `COMET_DEBRIS_FRAG` in `src/scenarios/solar-loom/shaders.ts` to moderate inner-core solid glare (`* 0.65`) for richer turbulence, bridge Ice → Fire through warm white-gold (zero violet-pink), and strengthen trailing spark visibility
- [ ] T016 [US4] Add automated tests validating `>= 35°` cross-sky comet sweep, `>= 18°` solar-center separation, `>= 240 m` clearance, `buildCometTailGeometry()` ion/dust separation, and warm white-gold Ice→Fire shader contracts in `tests/solar-loom.test.ts`

**Checkpoint**: All P1 user stories (`US1`–`US4`) are complete and independently verified.

---

## Phase 7: User Story 5 - Vibrant Blue-to-Gold Thermal Transition Without Gray-Olive Dead Zone (Priority: P2)

**Goal**: Eliminate the desaturated gray-olive / silver-beige dead zone across `heat ∈ [0.25..0.42]` by introducing luminous aqua-turquoise and warm champagne-amber intermediate control stops across both GPU shaders and CPU star/accent lighting (`FR-009`).

**Independent Test**: Run `node --test tests/solar-loom.test.ts` sampling exported `evalStarColors()` across `heat ∈ [0.25..0.42]` to verify HSV chroma stays strictly elevated (`S >= 0.45` accent, `S >= 0.28` core) while preserving Cool Blue, Golden Sun, and Thermonuclear Red Giant endpoints.

- [ ] T017 [P] [US5] Update `starCorePalette`, `starHotPalette`, `starPorePalette`, and `starRimPalette` in `SOLAR_PALETTE_GLSL` in `src/scenarios/solar-loom/shaders.ts` with luminous aqua-turquoise (`heat ~ 0.28`) and bright champagne-amber (`heat ~ 0.40`) intermediate control stops across `0.16..0.54` (see `data-model.md` §6: `ThermalPalette.midStops`)
- [ ] T018 [P] [US5] Export `evalStarColors()` in `src/scenarios/solar-loom/scene.ts` and mirror the chroma-preserving aqua-turquoise / champagne-amber bridge plus ACES-safe Red Giant endpoint (`R > G > B`)
- [ ] T019 [US5] Add automated chroma/saturation tests on `evalStarColors()` across `heat ∈ [0.25..0.42]` and `heat = 1.0` (`R > G > B`) plus `SOLAR_PALETTE_GLSL` mid-stop assertions in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 5 is independently complete — intermediate thermal passages stay rich and vivid.

---

## Phase 8: User Story 6 - Artifact-Free Far Horizon Dissolution & Refined Glass Solar Glare (Priority: P2)

**Goal**: Eliminate coiled-spring distant rings, dotted side-curve distant highway rail stitching, sharp distal ending spears, and circular milky glass solar glare (`FR-010`, `FR-011`).

**Independent Test**: Verify via shader and material contract assertions in `tests/solar-loom.test.ts` (continuous-transparency `farRingMat`, `380–1,350 m` ring dissolve, pre-discard tangent in `FAR_RIBBON_FRAG`/`RIBBON_FRAG`, `480–1,200 m` rail fade, `950–1,650 m` horizon fade, and `pow(..., 44.0)` axial glass highlight) plus visual horizon inspection.

- [ ] T020 [P] [US6] Update `FAR_RING_FRAG`, `FAR_RIBBON_FRAG`, and `RIBBON_FRAG` in `src/scenarios/solar-loom/shaders.ts`: apply early profile fade (`380–820 m`) and smooth alpha dissolve (`850–1,350 m`) in `FAR_RING_FRAG`; compute pre-discard analytical track tangent in `FAR_RIBBON_FRAG` and `RIBBON_FRAG` for earlier rail fade (`480–1,200 m`), side-view-accelerated horizon fade (`950–1,650 m`), and tightened longitudinally anisotropic `sunReflBroad` (`pow(..., 44.0)`)
- [ ] T021 [P] [US6] Enable smooth transparency (`transparent: true, blending: THREE.NormalBlending, depthTest: true, depthWrite: false`) on `farRingMat` in `src/scenarios/solar-loom/scene.ts` (see `data-model.md` §6: `SolarLoomScene.farRingMat`)
- [ ] T022 [US6] Add automated shader/material assertions verifying continuous-transparency `FAR_RING_FRAG` (`380–1,350 m`), pre-discard tangent & earlier dissolve in `FAR_RIBBON_FRAG`, and axial anisotropic `sunReflBroad` in `RIBBON_FRAG` in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 6 is independently complete — far horizon and foreground glass glare are clean and artifact-free.

---

## Phase 9: User Story 7 - Gap-Free Corridor Choreography & Full-Duration Climax Coverage (Priority: P2)

**Goal**: Narrow the Comet open-sky reserve to `[anchor - 6 s, anchor + 8 s]`, guarantee `0` unintended non-comet post-intro open-sky gaps `> 22 s` during parity balancing (preserving strict `rings <-> asteroids` alternation), and allow extended climax stretches up to `36 s` (`FR-012`).

**Independent Test**: Run `node --test tests/solar-loom.test.ts` across multi-climax tracks (including synthetic tracks mirroring `35 s` final climaxes and mid-track Comet drops) confirming `<= 22 s` max unintended open gap, `[anchor - 6 s, anchor + 8 s]` Comet reserve, strict alternation with energetic Ring & Asteroid variety, and `> 30 s` climax coverage up to `36 s`.

- [ ] T023 [US7] Update `buildCorridorZones()` in `src/scenarios/solar-loom/analysis.ts` to narrow normal-track Comet reserve to `[anchor - 6.0 s, anchor + 8.0 s]`, expand anchored extended-climax ceiling to `36.0 s`, and enforce a `<= 22.0 s` maximum non-comet post-intro gap guard in Stage 3 (inserting compact `16–20 s` bridges or expanding adjacent non-comet bounds instead of dropping a filler into a `> 22 s` void while maintaining strict `rings <-> asteroids` alternation) (see `data-model.md` §4: `CorridorZoneSchedule.cometReserve`, `CorridorZoneSchedule.extendedMaxDur`, `CorridorZoneSchedule.maxOpenGapS`)
- [ ] T024 [US7] Add automated multi-climax & extended-climax corridor scheduling tests verifying `[anchor - 6 s, anchor + 8 s]` Comet reserve, `<= 22 s` max non-comet gap, strict alternation, energetic Ring/Asteroid variety, and `30–36 s` final climax coverage in `tests/solar-loom.test.ts`

**Checkpoint**: User Story 7 is independently complete — corridor choreography stays tightly scored across full tracks.

---

## Phase 10: User Story 8 - Unclipped Extreme-FOV Black Hole & Tiered Non-Corkscrew Star Framing (Priority: P2)

**Goal**: Eliminate Black Hole quad clipping and doubled front equatorial crossing bands under `130°–139°` FOV, and enforce tiered non-corkscrew Living Star framing (`>= 47.5%` for `|roll| <= 25°` including pre-climax transitions, bounded `>= 44%` during steep pure banking peaks `|roll| > 25°`, relaxed exclusively during `360°` corkscrews) (`FR-015`, `FR-016`).

**Independent Test**: Run `node --test tests/solar-loom.test.ts` auditing `100%` of non-corkscrew timestamps on multi-climax tracks for `ndcY >= -0.05` (`|roll| <= 25°`) and `ndcY >= -0.12` (`|roll| > 25°`) plus `2.85×` Black Hole scale and `r = 3.55` smooth outer fade / `smoothstep(0.08, -0.16, pr.y)` front crossing assertions.

- [ ] T025 [P] [US8] Export `SOLAR_LOOM_STAR_BANK_MIN_NDC_Y = -0.12` and `SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG = 25.0`, tighten `corkMask` pre/post ramps to `±0.35 s` around active `corkscrew-360` rolls, and enforce tiered `nonCorkMinY` (`-0.05` when `|roll| <= 25°`, smooth to `-0.12` at steep `|roll| > 25°` banks, with smoothing headroom) inside `runLocalizedStarSafeguard()` in `src/scenarios/solar-loom/path.ts` (see `data-model.md` §2: `LivingStarFraming.SOLAR_LOOM_STAR_MIN_NDC_Y`, `LivingStarFraming.SOLAR_LOOM_STAR_BANK_MIN_NDC_Y`, `LivingStarFraming.SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG`)
- [ ] T026 [P] [US8] Update `BH_QUAD_FRAG` in `src/scenarios/solar-loom/shaders.ts` to smoothly fade outer accretion disk radiance/alpha to zero by `r = 3.55` (before `3.75` discard) and refine `eqFrontMask` to `smoothstep(0.08, -0.16, pr.y)` for a crisp single front crossing
- [ ] T027 [P] [US8] Increase `bhMesh` quad clearance scale from `outerDiskRadiusM * 2.15` to `outerDiskRadiusM * 2.85` in `src/scenarios/solar-loom/scene.ts` (see `data-model.md` §6: `SolarLoomScene.bhMesh.scale`)
- [ ] T028 [US8] Add automated tests validating tiered non-corkscrew star framing (`ndcY >= -0.05` when `|roll| <= 25°` including pre-climax transitions, `ndcY >= -0.12` on steep pure banks `|roll| > 25°`, preserving `INV-09` and comfort limits) plus Black Hole `2.85×` quad & shader assertions in `tests/solar-loom.test.ts`

**Checkpoint**: All P1 and P2 user stories (`US1`–`US8`) are complete and verified.

---

## Phase 11: User Story 9 - Organic Solar Atmosphere, Cohesive Nebula, Backlit Asteroids & Brushed-Graphite Fins (Priority: P3)

**Goal**: Replace mechanical pinwheel solar rays with organic geometry-occluded light + heat-scaled horizontal lens streaks, strengthen background galactic nebula continuity and cool close-cloud harmony, restore sculptural eclipse-edge backlit relief on cool asteroids, and integrate curved highway side fins into dark brushed-graphite outer rails (`FR-013`, `FR-014`, `FR-017`, `FR-018`).

**Independent Test**: Verify via automated shader/scene contract assertions in `tests/solar-loom.test.ts` (zero pinwheel harmonics in `SHAFT_FRAG`, heat-increasing `flareStrength`, softer `NEBULA_BAKE_FRAG` + `0.22` gas layer, cool-harmonized `CANYON_PILLAR_FRAG`, eclipse diffraction + ambient fill in `ASTEROID_FRAG`, and softened dark-graphite `HARDWARE_FRAG`) plus visual inspection.

- [ ] T029 [P] [US9] Replace `sin(ang * 11.0) * cos(ang * 6.0)` pinwheel modulation in `SHAFT_FRAG` with low-frequency 3-prime-harmonic organic corona modulation in `src/scenarios/solar-loom/post.ts`
- [ ] T030 [P] [US9] Update `this.postFrame.flareStrength` in `SolarLoomScene.update()` in `src/scenarios/solar-loom/scene.ts` so the horizontal anamorphic streak scales cleanly with `starHeat` (`0.10` silent, `0.58 * (0.15 + 0.85 * smoothstep(0.25, 0.85, starHeat))` active) (see `data-model.md` §6: `SolarLoomScene.postFrame.flareStrength`)
- [ ] T031 [P] [US9] Update `NEBULA_BAKE_FRAG` (`smoothstep(0.44, 0.90, rawCloud)` + `0.22` galactic gas layer), `CANYON_PILLAR_FRAG` (cool-regime pink attenuation for `uStarHeat < 0.45`), `ASTEROID_FRAG` (include `SOLAR_PALETTE_GLSL`, add solar-facing eclipse diffraction rim + `0.012 * craterAo` ambient nebula fill), and `HARDWARE_FRAG` (`~35%` softer front specular & brushed dark-graphite shell albedo) in `src/scenarios/solar-loom/shaders.ts`
- [ ] T032 [US9] Add automated shader/scene assertions for organic `SHAFT_FRAG` rays, heat-increasing `flareStrength`, cohesive `NEBULA_BAKE_FRAG`/`CANYON_PILLAR_FRAG`, backlit eclipse relief in `ASTEROID_FRAG`, and dark-graphite `HARDWARE_FRAG` fins in `tests/solar-loom.test.ts`

**Checkpoint**: All nine user stories (`US1`–`US9`) are implemented and covered by automated unit/contract tests.

---

## Phase 12: Polish, Official Documentation Sync & Verification Gates

**Purpose**: Synchronize official project documentation to `version: 10`, execute all mandatory repository quality gates, confirm strict scenario isolation, and record the manual `1080p` GPU verification gate.

- [ ] T033 [P] Synchronize **The Solar Loom** product summary (`version: 10`, preserving `DECIDED` discipline) in `docs/PRODUCT_SPEC.md`
- [ ] T034 [P] Synchronize **The Solar Loom** version and Section 9.2 technical summary (`version: 10`) in `docs/TECHNICAL_ARCHITECTURE.md`
- [ ] T035 Run all mandatory automated verification gates (`npm run typecheck`, `npm test`, `npm run build`) and verify via `git status --short` that zero sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`), shared modules, or `server/` files were modified
- [ ] T036 Execute manual live `1080p @ 60 FPS` WebGL 2 GPU visual verification checklist per `specs/010-solar-loom-v10-polish/quickstart.md` (run `npm run server` + `npm run dev` in browser with real audio playback; leave unchecked if not executed in browser)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup — `T001`)**: Runs first to confirm baseline health.
- **Phase 2 (Foundational — `T002–T003`)**: Depends on `T001`; blocks all story test checkpoints (`version: 10`).
- **Phases 3–11 (User Stories `US1`–`US9`)**: All depend on Phase 2 completion and are ordered by priority (`P1`: `US1–US4` → `P2`: `US5–US8` → `P3`: `US9`). Stories touching distinct files may execute in parallel; tasks touching the same file (`shaders.ts`, `scene.ts`, `analysis.ts`, `path.ts`, `tests/solar-loom.test.ts`) should be sequenced cleanly to avoid merge conflicts.
- **Phase 12 (Polish & Verification — `T033–T036`)**: Depends on Phases 3–11 completion.

### User Story Dependencies

- **US1 (`P1`)**: Independent after Phase 2 (`path.ts`, `shaders.ts`).
- **US2 (`P1`)**: Independent after Phase 2 (`geometry.ts`, `shaders.ts`, `scene.ts` — shares `uStarRadiusRad` with `US1`'s `applyStarScale`).
- **US3 (`P1`)**: Independent after Phase 2 (`shaders.ts`).
- **US4 (`P1`)**: Independent after Phase 2 (`analysis.ts`, `scene.ts`, `shaders.ts`).
- **US5 (`P2`)**: Independent after Phase 2 (`shaders.ts` `SOLAR_PALETTE_GLSL` coordinates cleanly with `US1` Red Giant stops; `scene.ts` `evalStarColors`).
- **US6 (`P2`)**: Independent after Phase 2 (`shaders.ts`, `scene.ts`).
- **US7 (`P2`)**: Independent after Phase 2 (`analysis.ts` `buildCorridorZones`; aligns Comet reserve `[anchor - 6 s, anchor + 8 s]` with `US2` full comet-window conduit suppression).
- **US8 (`P2`)**: Independent after Phase 2 (`path.ts`, `shaders.ts`, `scene.ts`).
- **US9 (`P3`)**: Independent after Phase 2 (`post.ts`, `scene.ts`, `shaders.ts`).

### Parallel Opportunities per Story

```text
# US1 parallel edits (distinct files):
T004 [P] [US1] path.ts  ||  T005 [P] [US1] shaders.ts  -->  T006 [US1] tests/solar-loom.test.ts

# US2 parallel edits (distinct files):
T007 [P] [US2] geometry.ts  ||  T008 [P] [US2] shaders.ts  -->  T009 [US2] scene.ts  -->  T010 [US2] tests/solar-loom.test.ts

# US4 parallel edits (distinct files):
T013 [P] [US4] analysis.ts  ||  T014 [P] [US4] scene.ts  ||  T015 [P] [US4] shaders.ts  -->  T016 [US4] tests/solar-loom.test.ts

# US5 parallel edits (distinct files):
T017 [P] [US5] shaders.ts  ||  T018 [P] [US5] scene.ts  -->  T019 [US5] tests/solar-loom.test.ts

# US6 parallel edits (distinct files):
T020 [P] [US6] shaders.ts  ||  T021 [P] [US6] scene.ts  -->  T022 [US6] tests/solar-loom.test.ts

# US8 parallel edits (distinct files):
T025 [P] [US8] path.ts  ||  T026 [P] [US8] shaders.ts  ||  T027 [P] [US8] scene.ts  -->  T028 [US8] tests/solar-loom.test.ts

# US9 parallel edits (distinct files):
T029 [P] [US9] post.ts  ||  T030 [P] [US9] scene.ts  ||  T031 [P] [US9] shaders.ts  -->  T032 [US9] tests/solar-loom.test.ts

# Phase 12 parallel documentation sync:
T033 [P] docs/PRODUCT_SPEC.md  ||  T034 [P] docs/TECHNICAL_ARCHITECTURE.md  -->  T035 gates  -->  T036 GPU check
```

---

## Implementation Strategy

### MVP First (Phase 1 + Phase 2 + User Story 1)
1. Complete `T001`–`T003` (baseline + `version: 10` identity).
2. Complete `T004`–`T006` (`US1` Thermonuclear Red Giant & `22.5°` FOV-compensated star).
3. Validate independently via `node --test tests/solar-loom.test.ts`.

### Incremental Full Delivery (`v10`)
1. Complete remaining `P1` hero-impact stories (`US2` solar-cleared conduits, `US3` seamless mega-ring plasma, `US4` sweeping astrophysical comet) and validate with `node --test tests/solar-loom.test.ts`.
2. Complete `P2` narrative, chroma, horizon, and Black Hole / bank-framing stories (`US5`–`US8`) and validate with `node --test tests/solar-loom.test.ts`.
3. Complete `P3` atmospheric and material finishing (`US9`).
4. Synchronize `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`, run full gates (`npm run typecheck`, `npm test`, `npm run build`), and complete manual `1080p` GPU sign-off (`T036`).
