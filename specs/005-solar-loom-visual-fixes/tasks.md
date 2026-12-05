---

description: "Executable task list for The Solar Loom v5 deep-space framing, horizon continuity, zone choreography, and celestial visual upgrades"
---

# Tasks: The Solar Loom — Deep-Space Framing, Horizon Continuity, Zone Choreography & Celestial Visual Upgrades (v5)

**Input**: Design documents from `specs/005-solar-loom-visual-fixes/`  
**Prerequisites**: `plan.md`, `spec.md` (with Clarifications Session `2026-12-02`), `research.md`, `data-model.md`, `contracts/scenario-interfaces.md`, `quickstart.md`

**Tests**: Automated pure-module invariant tests (`tests/solar-loom.test.ts` via `node --test`) ARE required per Sonora Constitution Principle VII and `spec.md` (`SC-001`–`SC-008`, `FR-017`, `FR-018`).

**Organization**: Tasks are grouped by user story (`US1`–`US6`) in priority order so each slice can be implemented and validated independently. All production code changes stay strictly encapsulated inside `src/scenarios/solar-loom/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same phase)
- **[Story]**: User story mapping (`[US1]`–`[US6]`) for user story phases only (omitted in Setup, Foundational, and Polish phases)
- Every task includes exact file paths; implementing tasks cite `data-model.md` with exact `Entity.field` identifiers for every constrained field

## Path Conventions

- **Scenario pure modules (Worker- & Node-safe)**: `src/scenarios/solar-loom/logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts` (`noiseVolume.ts` unchanged)
- **Scenario Three.js / WebGL 2 modules**: `src/scenarios/solar-loom/shaders.ts`, `scene.ts` (`post.ts` unchanged)
- **Automated invariant tests**: `tests/solar-loom.test.ts`
- **Official documentation**: `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Verify the existing v4 baseline compiles and passes all automated suites cleanly before starting v5 work.

- [X] T001 Verify clean v4 baseline by running `npm run typecheck`, `npm test`, and `npm run build` against existing `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts` (confirming `0` pre-existing failures)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared v5 scenario version advance, expanded near streaming window, and the exclusive corridor-zone timeline required by horizon LOD (`US2`), zone choreography & asteroids (`US3`), and peak meteor open-sky framing (`US4`).

**⚠️ CRITICAL**: No user story work should begin until this phase is complete.

- [X] T002 Bump `solarLoomLogic.version` from `4` to `5` and expand near streaming defaults (`segmentsAhead: 8`, `viewDistance: 2800`) in `src/scenarios/solar-loom/logic.ts` per `contracts/scenario-interfaces.md` §1 (`FR-017`, `FR-004`) while preserving `interpret()` G1–G8 band isolation
- [X] T003 Define `CORRIDOR_ZONE` (`CORRIDOR_ZONE.open`, `CORRIDOR_ZONE.rings`, `CORRIDOR_ZONE.asteroids`), `CorridorZoneSpan` (`CorridorZoneSpan.kind`, `CorridorZoneSpan.t0`, `CorridorZoneSpan.t1`, `CorridorZoneSpan.bufferBeforeS`, `CorridorZoneSpan.bufferAfterS`, `CorridorZoneSpan.thermalRegime`), `SolarLoomAnalysis.corridorZone`, `SolarLoomAnalysis.corridorZoneSpans`, and pure `sampleCorridorZone()` in `src/scenarios/solar-loom/analysis.ts` per `data-model.md` §1 and `contracts/scenario-interfaces.md` §2, scheduling concise alternating ring/asteroid acts separated by open-space buffers and reserving peak `ionic-comet` framing as `CORRIDOR_ZONE.open` (`FR-007`, `FR-009`)

**Checkpoint**: Foundation ready — `version: 5`, expanded near streaming window, and deterministic `corridorZone` timeline support all downstream user stories.

---

## Phase 3: User Story 1 - Sweeping Multi-Directional Track Freedom & Amplified Climax Field of View (Priority: P1) 🎯 MVP

**Goal**: Replace magnetic star-centering steering with sustained multi-quadrant sweeping arcs guaranteed to keep at least `50%` of the fixed living star visible inside the balanced `16:10`/`3:2` reference viewing frame (`1.58` aspect ratio) across all curves and `360°` rolls, paired with an amplified peak climax vertical field of view (`~134°–136°` real observed peak, `139°` ceiling) while keeping calm valleys serene (`62°–72°`).

**Independent Test**: Run `INV-01` and `INV-02` invariant tests in `tests/solar-loom.test.ts` and play a dynamic track with wide turns, `360°` corkscrew rolls, and intense climaxes — confirming sustained `> 30°` off-center arcs, `100%` `>= 50%` star visibility in the `1.58` reference frame, strict vestibular comfort bounds (`ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`), and peak climax vertical FOV `~134°–136°` (`62°–72°` calm valleys).

### Implementation for User Story 1

- [X] T004 [US1] Update `SOLAR_LOOM_FOV` (`SOLAR_LOOM_FOV.min`, `SOLAR_LOOM_FOV.neutral`, `SOLAR_LOOM_FOV.max`), export `SOLAR_LOOM_STAR_REF_ASPECT`, `SOLAR_LOOM_STAR_NDC_LIMIT`, `MAX_YAW_RAD`, `MAX_PITCH_RAD`, and pure `projectStarToReferenceNdc()` returning `StarReferenceProjection` (`StarReferenceProjection.dotForward`, `StarReferenceProjection.ndcX`, `StarReferenceProjection.ndcY`, `StarReferenceProjection.halfVisible`) per `data-model.md` §2 and `contracts/scenario-interfaces.md` §2, and refactor `createSolarLoomPath()` in `src/scenarios/solar-loom/path.ts` to compute the recalibrated climax FOV wave, multi-quadrant macro-arc steering (`stepDist = 155 m` / `95 m` short), and iterative rolled Bishop-Frame star-frustum projection safeguard within strict vestibular clamps (`FR-001`, `FR-002`, `FR-003`)
- [X] T005 [P] [US1] Adjust `starQuadHalf` wide-FOV clamp and subtle climax solar radius counterbalance (`+8%` at peak climax) in `src/scenarios/solar-loom/scene.ts` so the living star remains crisp and monumental at `134°–136°` climax FOV without quad clipping (`FR-003`)

### Invariant Tests for User Story 1

- [X] T006 [US1] Update and add `INV-01` (`SC-001`) and `INV-02` (`SC-002`) tests in `tests/solar-loom.test.ts` verifying `projectStarToReferenceNdc(..., SOLAR_LOOM_STAR_REF_ASPECT)` keeps `|ndcX| <= 0.98`, `|ndcY| <= 0.98`, `dotForward > 0` across `100%` of timestamps (including `360°` corkscrews), sustained `> 30°` angular exploration on dynamic tracks, vestibular comfort bounds, `SOLAR_LOOM_FOV.max === 139`, climax peak `>= 131°` (`< 138.9°`), calm valleys `<= 74°`, and smooth FOV transitions (depends on T004)

**Checkpoint**: User Story 1 (MVP) is complete and independently verifiable via `npm test` and live flight inspection.

---

## Phase 4: User Story 2 - Extended Horizon Visibility & Seamless Progressive Detail (Priority: P1)

**Goal**: Extend forward draw distance roughly `2.6×` (`~800 m → ~2,100 m`) via Sonora's native `farField` LOD layer with low-poly distant geometry, bit-exact near/far placement parity, complementary screen-space IGN stochastic dissolve eliminating the solid-black opaque-fade pop-in bug, and nearest-first instanced pool sorting.

**Independent Test**: Run `INV-03` invariant tests in `tests/solar-loom.test.ts` and ride through high-speed (`>= 200 km/h`) ring, spire, and asteroid chapters — confirming `>= 1,800 m` early distant emergence, bit-exact near/far world-matrix parity (`< 1e-6 m`), seamless `< 1e-5 m` far ribbon joins, zero sudden solid-black silhouette flashes, and zero dropped forward structures.

### Implementation for User Story 2

- [X] T007 [US2] Refactor discrete slot seeding (`G3` portals, `G3c` spires, `G4a` asteroids) to global `(worldSeed, domainTag, globalSlotIndex)` deterministic hashes and implement pure `buildSolarLoomFarSegment()` emitting zero-copy transferable `SolarLoomFarSegment` (`SolarLoomFarSegment.index`, `SolarLoomFarSegment.startDistance`, `SolarLoomFarSegment.length`, `SolarLoomFarSegment.ribbon.vertices`, `SolarLoomFarSegment.ribbon.spineFactor`, `SolarLoomFarSegment.ribbon.indices`, `SolarLoomFarSegment.megaRings.matrices`, `SolarLoomFarSegment.megaRings.meta`, `SolarLoomFarSegment.megaRings.count`, `SolarLoomFarSegment.spires.matrices`, `SolarLoomFarSegment.spires.meta`, `SolarLoomFarSegment.spires.count`, `SolarLoomFarSegment.asteroids.matrices`, `SolarLoomFarSegment.asteroids.spin`, `SolarLoomFarSegment.asteroids.meta`, `SolarLoomFarSegment.asteroids.count` per `data-model.md` §5 and `contracts/scenario-interfaces.md` §2) in `src/scenarios/solar-loom/geometry.ts` (`FR-004`, `FR-005`)
- [X] T008 [US2] Wire `solarLoomLogic.farField` (`segmentLength: 360`, `segmentsAhead: 7`, `segmentsBehind: 1`, delegating to `buildSolarLoomFarSegment`) in `src/scenarios/solar-loom/logic.ts` per `contracts/scenario-interfaces.md` §1 (`FR-004`) (depends on T007)
- [X] T009 [P] [US2] Replace opaque `col * fade` black-silhouette attenuation across all near opaque fragment shaders (`RIBBON_FRAG`, `HARDWARE_FRAG`, `RING_FRAG`, `TORUS_FRAG`, `SPIRE_FRAG`, `ASTEROID_FRAG`, `CRYSTAL_FRAG`) with screen-space `ign(gl_FragCoord.xy)` stochastic dissolve (`uHandoverRange = vec2(660, 780)` for far-paired layers, `uNearOnlyFade = vec2(580, 760)` for near-only layers, outputting unattenuated `vec4(col, 1.0)`) and author lightweight complementary `FAR_RIBBON_VERT/FRAG`, `FAR_RING_VERT/FRAG`, `FAR_SPIRE_VERT/FRAG`, and `FAR_ASTEROID_VERT/FRAG` (`uHandoverRange` + `uFarFadeRange = vec2(1760, 2100)`) in `src/scenarios/solar-loom/shaders.ts` per `contracts/scenario-interfaces.md` §3 (`FR-004`, `FR-005`)
- [X] T010 [US2] Implement low-poly far geometry builders (16-seg mega-ring, 6-sided spire prism, subdiv-0 displaced asteroid), `addFarSegment()` / `removeFarSegment()` lifecycle, far instanced pools (`FAR_RING_CAPACITY = 160`, `FAR_SPIRE_CAPACITY = 128`, `FAR_ASTEROID_CAPACITY = 768`), expanded near pool capacities (`BRACKET_CAPACITY = 192`, `COLLAR_CAPACITY = 160`, `RING_CAPACITY = 96`, `TORUS_CAPACITY = 64`, `SPIRE_CAPACITY = 64`, `ASTEROID_CAPACITY = 768`, `CRYSTAL_CAPACITY = 256`), nearest-first forward segment sorting in `rebuildSimplePool()` / `rebuildHardwarePools()` and far pool rebuilders, and full far resource cleanup in `dispose()` in `src/scenarios/solar-loom/scene.ts` per `contracts/scenario-interfaces.md` §§1, 4 (`FR-004`, `FR-005`, `FR-006`) (depends on T007, T009)

### Invariant Tests for User Story 2

- [X] T011 [US2] Add `INV-03` (`SC-003`) tests in `tests/solar-loom.test.ts` verifying `solarLoomLogic.farField` window (`360 m × 7 ahead`), far ribbon seam continuity `< 1e-5 m`, bit-exact matrix parity (`< 1e-6 m`) between each `far` segment and its 3 overlapping `near` segments for `megaRings`, `spires`, and `diameter >= 7.5 m` `asteroids`, and depth `<= 1` zero-copy TypedArray transferability (depends on T007, T008)

**Checkpoint**: User Stories 1 and 2 are independently functional and verified — wide orbital flight and `~2.1 km` seamless LOD horizon are complete.

---

## Phase 5: User Story 3 - Dedicated Ring & Asteroid Zones with Enriched Lava and Ice Asteroids (Priority: P1)

**Goal**: Enforce `100%` mutual exclusion between concise alternating Ring Stretches and Asteroid Stretches (pushing spires strictly to the distant outer periphery `>= 135 m` in asteroid zones and suppressing ring portals over peak meteor framing), triple asteroid density around the corridor while preserving `buildCraggyAsteroidGeometry()` shape and `[1.8..32.0 m]` sizes untouched, and deliver single-draw-call 3D procedural mineral basalt, HDR molten lava veins (hot/intense), and frosted cratered glacial ice (calm/cool on all non-silent tracks).

**Independent Test**: Run `INV-04` and `INV-05` invariant tests in `tests/solar-loom.test.ts` and play both cool/calm and hot/intense tracks — confirming `0` asteroids in ring zones/buffers, `0` rings or `< 135 m` spires in asteroid zones, `0` ring portals overlapping peak meteor windows, `>= 2.5×` asteroid density with exact `[1.8..32.0 m]` bounds and untouched rock geometry, glowing lava-veined plates when hot (`0` ice), and frosted cratered ice rocks when cool (`0` lava).

### Implementation for User Story 3

- [X] T012 [US3] Implement pure `computePortalIntervals()` driven strictly by `SolarLoomAnalysis.corridorZoneSpans` of kind `'rings'`, enforce `100%` zone mutual exclusion across `G3` mega-rings, `G2b` collar hoops (`kind = 1` restricted to `CORRIDOR_ZONE.rings` outside `±45 m` portal margins), `G3b` obsidian tori, `G3c` spires (enforcing `ASTEROID_SPIRE_MIN_LAT_DIST = 135.0` outer-periphery clearance inside `CORRIDOR_ZONE.asteroids`), and `G4a` asteroids (restricted strictly to `CORRIDOR_ZONE.asteroids` on non-silent tracks), and triple asteroid density (`ASTEROID_SLOT_SPACING = 6.0`, `2–4` stones/slot with balanced hemisphere framing and preserved `[1.8..32.0 m]` diameter/proportion formulas) populating `SolarLoomSegment.asteroids.matrices`, `SolarLoomSegment.asteroids.spin`, `SolarLoomSegment.asteroids.meta`, and matching `SolarLoomFarSegment.asteroids.meta` (`data-model.md` §5, `contracts/scenario-interfaces.md` §2) in `src/scenarios/solar-loom/geometry.ts` (`FR-007`, `FR-008`, `FR-009`, `FR-010`)
- [X] T013 [P] [US3] Upgrade `ASTEROID_VERT` / `ASTEROID_FRAG` and `FAR_ASTEROID_VERT` / `FAR_ASTEROID_FRAG` in `src/scenarios/solar-loom/shaders.ts` to consume `aAstMeta` (`vec4`: `seedOff, variantRoll, mineralTint, crackFreq`) and `uStarHeat`, implementing object-space 3D `tNoise` mineral rock variation, hot-regime domain-warped Worley HDR molten lava veins (`> 2.2` Bloom core) with distance-attenuated `dFdx/dFdy` plate bevels (`< 380 m`), cool-regime frosted cratered blue-white glacial ice with crisp specular/Fresnel and crater relief, distance shader LOD (`>= 380 m` single lookup), and lightweight thermal tinting in `FAR_ASTEROID_FRAG` per `contracts/scenario-interfaces.md` §3 (`FR-008`, `FR-009`, `FR-010`)
- [X] T014 [US3] Attach `aAstMeta` (`InstancedBufferAttribute`, stride 4) to both `astMesh` and `farAstMesh`, update near/far asteroid pool rebuilders to copy `meta` alongside `spin`, and bind `this.uStarHeat` to `astMat` and `farAstMat` while keeping `buildCraggyAsteroidGeometry()` 100% unmodified in `src/scenarios/solar-loom/scene.ts` per `contracts/scenario-interfaces.md` §§3, 4 (`FR-008`, `FR-009`, `FR-010`) (depends on T012, T013)

### Invariant Tests for User Story 3

- [X] T015 [US3] Update existing portal/asteroid tests and add `INV-04` (`SC-004`) and `INV-05` (`SC-005`) tests in `tests/solar-loom.test.ts` verifying concise `10–15 s` alternating `corridorZoneSpans` with `>= 3.5 s` open buffers, `0` asteroids in ring zones/buffers, `0` rings (portals/collars/tori) and `0` spires with `latDist < 135 m` in asteroid zones, `0` ring portals during peak `ionic-comet` framing, `>= 2.5×` asteroid count with `[1.8..32.0 m]` sizes and `>= 10.0 m` clearance, balanced `asteroids.meta` lava/ice rolls, cool-track ice asteroid stretches on non-silent tracks, and `0` asteroids/rings on silent tracks (depends on T012)

**Checkpoint**: User Stories 1, 2, and 3 are independently verified — clean alternating thematic acts and enriched lava/ice asteroids work across both near and far horizon layers.

---

## Phase 6: User Story 4 - Luminous Dual-Mode Ice Meteor & Blazing Fireball (Priority: P1)

**Goal**: Retain the meteor as a selective top-2 signature landmark, fix its trajectory to sweep obliquely across clean open sky (`obliqueSin >= 0.70`, clearance `>= 240 m`), and render a full-resolution pre-Bloom 4-part 3D meteor directly in `worldScene` (heated sculpted nucleus + ray-space coma halo + 3 coaxial Fresnel-softened parabolic 3D tail shells with animated filaments + 256 streaming sparks) morphing smoothly between white/electric-blue **Ice Meteor** (cool/calm) and white-yellow/orange/crimson **Blazing Fireball** (hot/intense).

**Independent Test**: Run `INV-06` invariant tests in `tests/solar-loom.test.ts` and visually inspect tracks selecting `ionic-comet` in cool and hot passages — confirming oblique cross-sky silhouette clear of ring portals, zero dark polka-dot rock artifacts, unmistakable luminous multi-layered 3D tail + spark wake with native HDR Bloom, smooth thermal morph across `uStarHeat`, volumetric integrity during `360°` rolls, and hardware depth occlusion behind foreground track structures.

### Implementation for User Story 4

- [X] T016 [US4] Preserve `ionic-comet` selective top-2 macro-event scoring, set `COMET_MIN_CLEARANCE_M = 240.0`, and redesign pure stateless `evaluateCometFlyby()` in `src/scenarios/solar-loom/analysis.ts` to populate `CometFlybyState` (`CometFlybyState.visible`, `CometFlybyState.visibility`, `CometFlybyState.wx`, `CometFlybyState.wy`, `CometFlybyState.wz`, `CometFlybyState.tailDirX`, `CometFlybyState.tailDirY`, `CometFlybyState.tailDirZ`, `CometFlybyState.curveDirX`, `CometFlybyState.curveDirY`, `CometFlybyState.curveDirZ`, `CometFlybyState.camDistanceM`, `CometFlybyState.obliqueSin` per `data-model.md` §4 and `contracts/scenario-interfaces.md` §2) along an oblique upper-lateral cross-sky arc with reverse-velocity tail alignment (`FR-011`)
- [X] T017 [P] [US4] Remove obsolete `COMET_VOL_VERT` / `COMET_VOL_FRAG` and author pre-Bloom dual-mode shaders `COMET_CORE_VERT/FRAG` (leading-edge bow heating, frosted ice crystal vs boiling incandescent fireball, zero Worley polka dots), `COMET_HALO_VERT/FRAG` (ray-space radial coma & bow shock), `COMET_TAIL_VERT/FRAG` (3 coaxial parabolic shells via `aShellLayer`, Fresnel `pow(abs(dot(n, v)), 1.65)` edge softening, animated `tNoise` 3D filaments, near-axial guard, white/electric-blue/violet ↔ white-yellow/orange/crimson palettes via `uStarHeat`), and `COMET_DEBRIS_VERT/FRAG` (`256` stateless streaming tail sparks/embers) in `src/scenarios/solar-loom/shaders.ts` per `contracts/scenario-interfaces.md` §3 (`FR-011`, `FR-012`, `FR-013`)
- [X] T018 [US4] Remove `cometVolMesh` from `nebulaScene` (and `volumetricMaterials`), build merged 3-shell coaxial parabolic `cometTailGeo`, camera-facing `cometHaloGeo`, and `256`-particle trailing-cone `cometDebrisGeo` inside `worldScene` (`sceneTarget` pre-Bloom with `ADDITIVE_PRESERVE_ALPHA` and hardware `depthTest: true`), drive transforms/uniforms (`uStarHeat`, `uTailDir`, `uTailGlow`, `uVisibility`) from `evaluateCometFlyby()` in `update()`, and dispose all new meteor geometries/materials in `dispose()` in `src/scenarios/solar-loom/scene.ts` per `contracts/scenario-interfaces.md` §§1, 3 (`FR-011`, `FR-012`, `FR-013`) (depends on T016, T017)

### Invariant Tests for User Story 4

- [X] T019 [US4] Update and add `INV-06` (`SC-006`) tests in `tests/solar-loom.test.ts` verifying `ionic-comet` remains selective top-2 eligible, `evaluateCometFlyby()` enforces `camDistanceM >= 240.0`, strict orthogonality `|dot(tailDir, curveDir)| < 1e-5`, oblique profile `obliqueSin >= 0.70` across peak visibility, and stateless arbitrary-time reproducibility (depends on T016)

**Checkpoint**: All four Priority-1 user stories (`US1`–`US4`) are complete and independently verified.

---

## Phase 7: User Story 5 - Properly Oriented, Continuous, Varied-Scale Background Galaxies (Priority: P2)

**Goal**: Eliminate edge-on paper-thin galaxies by fixing the scratch-vector aliasing bug and rendering ray-space 3D tilted spiral disks (`18°–45°`) with spherical/oblate glowing cores immune to high-FOV corner stretch, maintain `3–4` simultaneously visible galaxies from second `0` onward via 4 staggered virtual-depth (`1/z`) lanes with distant emergence and natural edge exit/replacement, and guarantee the prior average (`7.5°`) as minimum alongside simultaneous medium (`+30%`) and large (`+60%`) tiers rotating across quadrants.

**Independent Test**: Run `INV-07` invariant tests in `tests/solar-loom.test.ts` and inspect sky frames across calm, sweeping-turn, and `135°`-FOV climax timestamps (including screen corners) — confirming `3–4` simultaneously visible galaxies at all timestamps from `t = 0`, zero paper-thin silhouettes (`18°–45°` oblique tilt + 3D bulge), `>= 7.5°` minimum scale with simultaneous `+30%` medium and `+60%` large galaxies, safe clearance from star/black hole, and smooth distant approach + exit replacement.

### Implementation for User Story 5

- [X] T020 [US5] Upgrade `BackgroundGalaxySpec` (`GalaxySizeTier`, `BackgroundGalaxySpec.id`, `BackgroundGalaxySpec.lane`, `BackgroundGalaxySpec.cycle`, `BackgroundGalaxySpec.quadrant`, `BackgroundGalaxySpec.tier`, `BackgroundGalaxySpec.startS`, `BackgroundGalaxySpec.endS`, `BackgroundGalaxySpec.fadeInS`, `BackgroundGalaxySpec.fadeOutS`, `BackgroundGalaxySpec.anchorFwdX`, `BackgroundGalaxySpec.anchorFwdY`, `BackgroundGalaxySpec.anchorFwdZ`, `BackgroundGalaxySpec.anchorRightX`, `BackgroundGalaxySpec.anchorRightY`, `BackgroundGalaxySpec.anchorRightZ`, `BackgroundGalaxySpec.anchorUpX`, `BackgroundGalaxySpec.anchorUpY`, `BackgroundGalaxySpec.anchorUpZ`, `BackgroundGalaxySpec.vx`, `BackgroundGalaxySpec.vy`, `BackgroundGalaxySpec.zFar`, `BackgroundGalaxySpec.zExit`, `BackgroundGalaxySpec.virtualRadius`, `BackgroundGalaxySpec.cruiseRadiusRad`, `BackgroundGalaxySpec.tiltRad`, `BackgroundGalaxySpec.orientationRad`, `BackgroundGalaxySpec.armCount`, `BackgroundGalaxySpec.spinDirection`, `BackgroundGalaxySpec.paletteVariant`, `BackgroundGalaxySpec.seedPhase`), implement 4-lane virtual-depth scheduling with per-cycle quadrant permutation and 7-point star/BH clearance validation, and export pure `buildGalaxyScheduleForPath()` and `resolveGalaxyState()` returning `ResolvedGalaxyState` (`ResolvedGalaxyState.spec`, `ResolvedGalaxyState.visible`, `ResolvedGalaxyState.visibility`, `ResolvedGalaxyState.progress`, `ResolvedGalaxyState.dirX`, `ResolvedGalaxyState.dirY`, `ResolvedGalaxyState.dirZ`, `ResolvedGalaxyState.apparentRadiusRad` per `data-model.md` §3 and `contracts/scenario-interfaces.md` §2) in `src/scenarios/solar-loom/analysis.ts` (`FR-014`, `FR-015`, `FR-016`)
- [X] T021 [P] [US5] Upgrade `GALAXY_VERT` and `GALAXY_FRAG` in `src/scenarios/solar-loom/shaders.ts` to celestial ray-space 3D evaluation (`vWorldDir`, `uGalDir`, `uGalRight`, `uGalUp`, `uGalRadiusRad`, `uTiltRad`, `uOrientation`) pairing a `18°–45°` inclined spiral disk (with subtle dust-lane depth tilt) and a separate 3D oblate/spherical central bulge immune to high-FOV rectilinear corner stretching per `contracts/scenario-interfaces.md` §3 (`FR-014`)
- [X] T022 [US5] Fix `buildCelestialBasis` scratch aliasing (`this.tmpVecB` → dedicated `this.tmpVecD`), expand `GALAXY_POOL_SIZE` from `3` to `6`, cache `buildGalaxyScheduleForPath(analysis, ctx.path, ctx.worldSeed)` in `attach()`, drive all active galaxy slots via `resolveGalaxyState()` with `1.32×` quad margin and ray-space uniforms in `update()`, and dispose all `6` galaxy materials cleanly in `dispose()` in `src/scenarios/solar-loom/scene.ts` per `contracts/scenario-interfaces.md` §§1, 3, 4 (`FR-014`, `FR-015`, `FR-016`) (depends on T020, T021)

### Invariant Tests for User Story 5

- [X] T023 [US5] Update and expand `INV-07` (`SC-007`) tests in `tests/solar-loom.test.ts` verifying `3 <= visibleGalaxies <= 6` at `100%` of timestamps `t ∈ [0, durationS]` (including `t = 0`, short tracks, and silent tracks), `>= 1` `'medium'` (`cruiseRadiusRad >= 9.75°`) and `>= 1` `'large'` (`cruiseRadiusRad >= 12.0°`) concurrently visible at all times, `cruiseRadiusRad >= 7.5°` minimum floor, `18° <= tiltRad <= 45°` across `100%` of specs, 7-point trajectory clearance from star (`>= 24°`) and BH (`>= 28°`), smooth virtual-depth growth across `progress`, and monotonic stateless `galaxySpinPhase` (depends on T020)

**Checkpoint**: User Story 5 is complete and independently verified — all nine user-requested visual and structural improvements are now implemented.

---

## Phase 8: User Story 6 - Deterministic Reproducibility, Everyday-Hardware Smoothness & Zero Regression (Priority: P3)

**Goal**: Verify bit-exact v5 determinism and stateless out-of-order reconstruction across all new subsystems, enforce zero per-frame allocations and deliberate GPU resource disposal hygiene, and verify zero regression across `Synthwave Dimension`, `Voxel Dreamscape`, and shared Sonora infrastructure.

**Independent Test**: Run `INV-08` determinism and full cross-scenario test suites (`npm test`), verify zero heap churn or un-disposed GPU objects in `scene.ts`, and confirm `Synthwave Dimension` and `Voxel Dreamscape` pass untouched.

### Implementation & Verification for User Story 6

- [X] T024 [US6] Audit `src/scenarios/solar-loom/scene.ts` to confirm zero per-frame object allocations in `update()` / `render()` / `addFarSegment()` / `removeFarSegment()` and verify `dispose()` explicitly releases every near/far geometry, material, instanced buffer attribute, far ribbon entry, meteor mesh, and galaxy pool material (`FR-018`)
- [X] T025 [P] [US6] Update and expand `INV-08` (`SC-008`) tests in `tests/solar-loom.test.ts` verifying `solarLoomLogic.version === 5`, bit-identical reproducibility across fresh seeds, and stateless out-of-order arbitrary-time reconstruction (`t = 120 s → 15 s → 120 s`) across `path.poseAt()`, `path.fovAt()`, `sampleCorridorZone()`, `buildSolarLoomSegment()`, `buildSolarLoomFarSegment()`, `evaluateCometFlyby()`, and `resolveGalaxyState()` (`FR-017`, `FR-018`)

**Checkpoint**: All six user stories (`US1`–`US6`) are implemented and verified by pure invariant suites.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Run mandatory project quality gates, synchronize official Sonora documentation (preserving `DECIDED`/`PROPOSED`/`OPEN` status tags and non-disclosure rules), and execute the live GPU validation checklist.

- [X] T026 Run mandatory verification gates (`npm run typecheck`, `npm test`, `npm run build`) from repository root confirming `0` TypeScript errors, `0` test failures across all scenarios (`tests/solar-loom.test.ts`, `tests/synthwave.test.ts`, `tests/voxel.test.ts`, and all shared/server suites), and clean Vite production build (`FR-018`, `SC-008`)
- [X] T027 [P] Synchronize **The Solar Loom** v5 product specification summary (sweeping track with `>= 50%` star framing, `62°–139°` wave FOV peaking `~134°–136°`, `farField` extended horizon, exclusive alternating `10–15 s` ring/asteroid zones with lava/ice asteroids preserving geometry, dual-mode Ice Meteor / Blazing Fireball, and `3–4` varied-scale 3D galaxies; `version: 5`) in `docs/PRODUCT_SPEC.md` preserving `DECIDED`/`PROPOSED`/`OPEN` status markers and strict non-disclosure rules (`FR-018`)
- [X] T028 [P] Synchronize **The Solar Loom** v5 technical architecture entry (`farField` 360 m LOD + complementary IGN dissolve, global-slot near/far parity, `corridorZone` scheduler, `aAstMeta` tri-regime asteroid shader, pre-Bloom 4-part 3D meteor in `worldScene`, 4-lane ray-space galaxy pool; `version: 5`) in `docs/TECHNICAL_ARCHITECTURE.md` preserving `DECIDED`/`RECOMMENDED`/`PROPOSED`/`OPEN` status markers and strict non-disclosure rules (`FR-018`)
- [ ] T029 Execute live WebGL 2 browser visual & `60 FPS @ 1080p` inspection checklist from `specs/005-solar-loom-visual-fixes/quickstart.md` (Scenarios A, B, and C covering desktop widescreen and throttled mobile profiles, verifying zero console/GL errors and clean GPU memory release on repeated launches)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup — `T001`)**: No dependencies; establishes green v4 baseline.
- **Phase 2 (Foundational — `T002`, `T003`)**: Depends on `T001`; BLOCKS all user stories (`version: 5`, expanded near streaming window, `corridorZone` timeline).
- **Phase 3 (`US1` — `T004`–`T006`)**: Depends on Phase 2. Independent of `US2`–`US5`. Recommended first increment (MVP).
- **Phase 4 (`US2` — `T007`–`T011`)**: Depends on Phase 2. Independent of `US1`, `US4`, `US5`. Establishes global-slot seeding and `farField` plumbing reused by `US3`.
- **Phase 5 (`US3` — `T012`–`T015`)**: Depends on Phase 2 (`T003`) and `US2` (`T007`, `T009`, `T010` so `corridorZone` exclusion and `aAstMeta` integrate cleanly across both near and far asteroid layers without rework).
- **Phase 6 (`US4` — `T016`–`T019`)**: Depends on Phase 2 (`T003` reserves meteor open-sky window). Independent of `US1`, `US2`, `US3`, `US5`.
- **Phase 7 (`US5` — `T020`–`T023`)**: Depends on Phase 2 (and benefits from `US1`'s final `path.poseAt()` for path-anchored galaxy framing in `T020`/`T022`). Independent of `US2`, `US3`, `US4`.
- **Phase 8 (`US6` — `T024`–`T025`)**: Depends on `US1`–`US5` completion for comprehensive end-to-end determinism and disposal audit.
- **Phase 9 (Polish — `T026`–`T029`)**: Depends on `US6` completion (`T026` gates before/after `T027`–`T028` doc sync, followed by `T029` live GPU inspection).

### Within Each User Story

- Pure logic (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) and GLSL shaders (`shaders.ts`, marked `[P]`) can proceed in parallel because they modify separate files with pre-defined uniform/attribute contracts (`contracts/scenario-interfaces.md` §3).
- Three.js integration (`scene.ts`) depends on the pure logic and shader contracts for that story.
- Story invariant tests (`tests/solar-loom.test.ts`) validate every pure contract immediately upon pure-module completion.

### Parallel Opportunities

- **Within `US1`**: `T004` (`path.ts`) and `T005` (`scene.ts`) edit different files and can run in parallel.
- **Within `US2`**: `T007` (`geometry.ts`) and `T009` (`shaders.ts`) can run in parallel before `T010` (`scene.ts`).
- **Within `US3`**: `T012` (`geometry.ts`) and `T013` (`shaders.ts`) can run in parallel before `T014` (`scene.ts`).
- **Within `US4`**: `T016` (`analysis.ts`) and `T017` (`shaders.ts`) can run in parallel before `T018` (`scene.ts`).
- **Within `US5`**: `T020` (`analysis.ts`) and `T021` (`shaders.ts`) can run in parallel before `T022` (`scene.ts`).
- **Within `US6` & Polish**: `T024` (`scene.ts`) and `T025` (`tests/solar-loom.test.ts`) can run in parallel; `T027` (`docs/PRODUCT_SPEC.md`) and `T028` (`docs/TECHNICAL_ARCHITECTURE.md`) can run in parallel.

---

## Parallel Examples per User Story

```text
# US1 parallel batch:
- T004 [US1] Sweeping macro-arc steering, climax FOV, and star projection in src/scenarios/solar-loom/path.ts
- T005 [P] [US1] Wide-FOV star quad clamp & climax radius counterbalance in src/scenarios/solar-loom/scene.ts

# US2 parallel batch:
- T007 [US2] Global-slot seeding & buildSolarLoomFarSegment() in src/scenarios/solar-loom/geometry.ts
- T009 [P] [US2] Complementary IGN dissolve & FAR_* shaders in src/scenarios/solar-loom/shaders.ts

# US3 parallel batch:
- T012 [US3] Zone-driven portals, ring/asteroid exclusion, periphery spires & 3x asteroids + meta in src/scenarios/solar-loom/geometry.ts
- T013 [P] [US3] Tri-regime mineral/lava/ice ASTEROID_FRAG & FAR_ASTEROID_FRAG in src/scenarios/solar-loom/shaders.ts

# US4 parallel batch:
- T016 [US4] Oblique cross-sky evaluateCometFlyby() in src/scenarios/solar-loom/analysis.ts
- T017 [P] [US4] Pre-Bloom dual-mode COMET_CORE/HALO/TAIL/DEBRIS shaders in src/scenarios/solar-loom/shaders.ts

# US5 parallel batch:
- T020 [US5] 4-lane virtual-depth galaxies & resolveGalaxyState() in src/scenarios/solar-loom/analysis.ts
- T021 [P] [US5] Celestial ray-space 3D GALAXY_VERT/FRAG in src/scenarios/solar-loom/shaders.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (`T001`) + Phase 2 (`T002`–`T003`).
2. Complete Phase 3 (`US1`: `T004`–`T006`).
3. **STOP & VALIDATE**: Run `npm run typecheck && npm test` to confirm `INV-01`/`INV-02` pass and verify sweeping orbital flight + climax FOV live.

### Incremental Delivery (Recommended Execution Order)
1. **Setup + Foundational** (`T001`–`T003`) → `version: 5` & `corridorZone` ready.
2. **US1** (`T004`–`T006`) → Sweeping multi-directional arcs + `>= 50%` star framing + `~134°–136°` climax FOV.
3. **US2** (`T007`–`T011`) → `~2.1 km` native `farField` LOD + zero solid-black pop-in + nearest-first pools.
4. **US3** (`T012`–`T015`) → Exclusive `10–15 s` ring/asteroid acts + outer-periphery spires + 3× denser lava/ice asteroids (exact shape/size preserved).
5. **US4** (`T016`–`T019`) → Pre-Bloom oblique 3D Ice Meteor / Blazing Fireball.
6. **US5** (`T020`–`T023`) → Fix `tmpVecD` bug + `3–4` varied-scale ray-space 3D galaxies always visible.
7. **US6 + Polish** (`T024`–`T029`) → Full v5 determinism & disposal audit, `typecheck`/`test`/`build` green gates, docs sync, and live GPU inspection.

---

## Notes

- Zero changes to shared infrastructure (`src/scenarios/types.ts`, `src/experience/`, `src/world/`, `src/audio/`, `server/`, `post.ts`, `noiseVolume.ts`) or other scenarios (`synthwave`, `voxel`).
- Hard user constraint: `buildCraggyAsteroidGeometry()` and `[1.8..32.0 m]` asteroid diameter/proportion bounds MUST remain completely unchanged (`FR-008`, `FR-009`).
- Every constrained field in `data-model.md` is explicitly cited via `Entity.field` in its implementing task (`T003`, `T004`, `T007`, `T012`, `T016`, `T020`).
- Zero private local-reference names or paths appear anywhere in this task list or any committed artifact.
