# Implementation Plan: The Solar Loom — Deep-Space Framing, Horizon Continuity, Zone Choreography & Celestial Visual Upgrades (v5)

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/005-solar-loom-visual-fixes`) | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/005-solar-loom-visual-fixes/spec.md`

---

## Summary

Upgrade **The Solar Loom** (`src/scenarios/solar-loom/`, advancing `version: 4 → 5`) across nine integrated visual, spatial, and compositional improvements with zero changes to shared Sonora infrastructure (`Experience`, `SegmentManager`, `Timeline`, `world.worker.ts`, `server/`, or other scenarios) and zero new third-party dependencies:

1. **Sweeping Track Curves & `>= 50%` Living Star Framing (`FR-001`, `FR-002`):** Replace short-stride immediate-return `lateralBias` steering in `path.ts` with sustained multi-quadrant macro-arcs (`stepDist = 155 m`, `MAX_YAW = 58°`, `MAX_PITCH = 36°`) constrained by an exact deterministic star-frustum projection pass calibrated to the approved `16:10`/`3:2` balanced reference ratio (`SOLAR_LOOM_STAR_REF_ASPECT = 1.58`, `|ndcX|, |ndcY| <= 0.96`), keeping `100%` compliance with vestibular comfort limits and fixed deep-space star anchoring.
2. **Amplified Peak Climax FOV (`FR-003`):** Raise `SOLAR_LOOM_FOV.max` from `118°` to `139°` and recalibrate the `drive`/`tanh` wave in `path.ts` so real observed musical climaxes surge smoothly to `~134°–136°` vertical FOV (`+28%–30%` over prior `~105°` peaks) while calm valleys remain serene at `~62°–72°`.
3. **Extended Draw Distance & Seamless LOD (`FR-004`, `FR-005`, `FR-006`):** Opt into Sonora's native `ScenarioLogic.farField` layer (`360 m × 7 ahead` → `>= 2,160 m` loaded horizon; `viewDistance: 2800`; near `segmentsAhead: 8` → `>= 840 m`) with low-poly far geometry + lightweight `FAR_*` shaders, shared global-slot seeding for bit-exact `near ↔ far` matrix parity, complementary screen-space IGN dissolve (`660–780 m` handover, `1,760–2,100 m` far dissolve) replacing the opaque solid-black `col * fade` bug, and nearest-first pool population in `scene.ts`.
4. **Exclusive Concise Alternating Zones & Enriched Lava/Ice Asteroids (`FR-007`–`FR-010`):** Add a deterministic 100 Hz `corridorZone` timeline in `analysis.ts` alternating concise `10–15 s` Dedicated Ring Stretches and Dedicated Asteroid Stretches separated by `3.5–5.0 s` open-space buffers (and reserving peak meteor framing as `ZONE_OPEN`). Push spires to the distant outer periphery (`latDist >= 135 m`) inside `ZONE_ASTEROIDS`. Triple asteroid density (`ASTEROID_SLOT_SPACING = 6.0 m`, `ASTEROID_CAPACITY = 768`) while preserving `buildCraggyAsteroidGeometry()` and `[1.8..32.0 m]` sizes 100% untouched, adding per-instance `aAstMeta` for single-draw-call 3D procedural dark mineral, HDR molten lava veins (`dFdx/dFdy` plate bevels when hot), and frosted cratered glacial ice (when cool, eligible on all non-silent tracks).
5. **Luminous Dual-Mode Ice Meteor & Blazing Fireball (`FR-011`–`FR-013`):** Keep `ionic-comet` as a selective top-2 signature landmark, redesign `evaluateCometFlyby()` for an oblique cross-sky trajectory (`obliqueSin >= 0.70`, clearance `>= 240 m`), and render a 4-part meteor (heated dual-mode sculpted nucleus + ray-space coma halo + 3 coaxial Fresnel-softened parabolic 3D tail shells with animated 3D filaments + 256 streaming sparks) directly inside `worldScene` (`sceneTarget` pre-Bloom, native hardware depth occlusion, zero `post.ts` changes) morphing seamlessly via `uStarHeat` between white/electric-blue Ice Meteor and white-yellow/orange/crimson Blazing Fireball.
6. **3–4 Properly Oriented, Varied-Scale 3D Galaxies (`FR-014`–`FR-016`):** Fix the `tmpVecB` scratch-vector aliasing bug in `scene.ts:1700` (`tmpVecD`), upgrade `GALAXY_FRAG` to celestial ray-space 3D tilted disk (`18°–45°`) + 3D oblate bulge immune to high-FOV edge stretching, expand `GALAXY_POOL_SIZE` to `6`, and schedule 4 staggered virtual-depth (`1/z`) lanes anchored to fixed celestial directions along the track so `3–4` galaxies (including guaranteed minimum `>= 7.5°`, medium `+30%`, and large `+60%` tiers permuted across quadrants) are always visible with natural distant approach and edge exit/replacement.

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (strict mode, ESM; Node.js `>=24` native type stripping for `tests/` and `server/`)  
**Primary Dependencies**: `three` `0.187.0` (`@types/three` `0.187.0`), `react` `19.3.1`, `vite` `8.3.8` — **zero new dependencies**  
**Storage**: N/A (strictly client-side ephemeral in-memory execution; existing browser-local IndexedDB audio-byte cache and `localStorage` volume untouched)  
**Testing**: Node built-in test runner (`npm test` → `node --test tests/*.test.ts`) + TypeScript typecheck (`npm run typecheck`) + production Vite bundle (`npm run build`)  
**Target Platform**: Modern desktop & mobile browsers supporting WebGL 2 + GLSL ES 3.00 + Web Audio API + Web Workers  
**Project Type**: Client-side interactive procedural 3D web application (React UI shell + independent Three.js renderer + 1 dedicated Web Worker + narrowly scoped Node acquisition backend)  
**Performance Goals**: Sustain `60 FPS` at `1080p` on everyday desktop and mobile GPUs (`<= 1` draw call for all near asteroids, `+3` far instanced draw calls, `< 0.25 ms` pre-Bloom 3D meteor, zero per-frame allocations)  
**Constraints**: Deterministic byte-derived seeding (`deriveSeed`/`rand`, zero `Math.random()`), stateless arbitrary-time `t` reconstruction, Worker-safe pure scenario logic isolated from Three.js/DOM, strict preservation of `buildCraggyAsteroidGeometry()` shape & `[1.8..32.0 m]` sizes, strict vestibular bounds (`ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`), `>= 6.0 m` viewer clearance, zero external art assets, full GPU `.dispose()` hygiene  
**Scale/Scope**: Single scenario upgrade (`src/scenarios/solar-loom/*`, `tests/solar-loom.test.ts`, plus post-implementation sync of `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`)

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-verified after Phase 1 design.*

| Principle / Constraint | Pre-Research Status | Post-Design Status | Verification Notes |
| --- | --- | --- | --- |
| **I. World-First Musical Experience** | PASS | PASS | Music structure drives sweeping arcs, climax FOV wave, alternating `10–15 s` thematic zones, thermal lava/ice asteroid materials, dual-mode meteor mood, and rhythm-synced galaxy spin. Zero user-facing DSP/transport controls added; camera remains automatic forward flight with fixed deep-space star anchoring. |
| **II. Strict Client-Side Processing & Acquisition Boundary** | PASS | PASS | `100%` client-side; zero modifications to `server/` or audio acquisition. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `solarLoomLogic.version` increments `4 → 5`. All new systems (`corridorZone`, sweeping path, star projection, global-slot near/far parity, 4-lane virtual-depth galaxies, oblique meteor, `aAstMeta`) derive strictly from `deriveSeed`/`rand` and evaluate statelessly at arbitrary `trackTime` `t`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Zero changes to shared infrastructure (`Experience`, `Timeline`, `SegmentManager`, `world.worker.ts`) and zero cross-scenario imports. Pure logic (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) remains 100% DOM/Three-free and Worker/Node-safe; Three.js & GLSL remain isolated in `scene.ts` and `shaders.ts`. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero new persistent storage; analysis remains ephemeral WeakMap-memoized in memory only. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Uses exact installed Three.js `0.187.0` + WebGL 2 + GLSL ES 3.00 features already verified in the scenario (`InstancedMesh`, `InstancedBufferAttribute`, `Data3DTexture`, `dFdx/dFdy`, `CustomBlending`, `ShaderMaterial`). Zero new npm packages or external post-processing libraries; `post.ts` stays untouched. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Automated pure Node invariant contracts (`INV-01`–`INV-08`) verify star frustum visibility, FOV bounds, zone mutual exclusion, near/far matrix parity, asteroid density/bounds, meteor obliqueness, galaxy concurrency/tiers/tilt, and arbitrary-time determinism. All new GPU objects explicitly released in `dispose()`. |
| **Version-Verified Graphics & Performance Policy** | PASS | PASS | Verified against `three@0.187.0` and existing GLSL ES 3.00 shaders. Single-draw asteroids with distance shader LOD (`< 380 m`), low-poly `farField`, and mesh-based pre-Bloom meteor protect `60 FPS @ 1080p` on mobile. |
| **Mandatory Gates & Non-Disclosure** | PASS | PASS | `npm run typecheck`, `npm test`, and `npm run build` mandated before completion; zero private local-reference names or paths in any committed artifact. |

**Gate Verdict:** **ALL GATES PASS (Zero Violations)** — no Complexity Tracking exceptions required.

---

## Project Structure

### Documentation (this feature)

```text
specs/005-solar-loom-visual-fixes/
├── plan.md                        # This file (/speckit-plan output)
├── research.md                    # Phase 0 architectural & math decisions
├── data-model.md                  # Phase 1 entity, TypedArray, and invariant specs
├── quickstart.md                  # Phase 1 verification commands & GPU checklist
├── contracts/
│   └── scenario-interfaces.md     # Phase 1 module exports, shader & pool contracts
├── checklists/
│   └── requirements.md            # Spec quality checklist (16/16 passing)
└── tasks.md                       # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
src/
└── scenarios/
    └── solar-loom/
        ├── analysis.ts            # MODIFY: corridorZone (10–15 s alternating acts + meteor open-sky reserve),
        │                          #         4-lane virtual-depth galaxy roster & scale tiers (+30%/+60%),
        │                          #         resolveGalaxyState(), buildGalaxyScheduleForPath(), oblique evaluateCometFlyby()
        ├── path.ts                # MODIFY: macro-arc multi-quadrant steering (stepDist 155 m, MAX_YAW 58°, MAX_PITCH 36°),
        │                          #         amplified FOV wave (max 139°, real climax ~134–136°),
        │                          #         exact star-frustum projection safeguard (REF_ASPECT 1.58, >=50% visible),
        │                          #         exported projectStarToReferenceNdc()
        ├── geometry.ts            # MODIFY: zone-driven portal intervals & strict zone exclusion (rings vs asteroids vs
        │                          #         outer-periphery spires >= 135 m), global-slot deterministic seeding,
        │                          #         3x denser asteroids + aAstMeta (exact diameter/shape preserved),
        │                          #         new buildSolarLoomFarSegment() (360 m low-poly farField)
        ├── logic.ts               # MODIFY: version: 4 -> 5, segmentsAhead: 8, viewDistance: 2800,
        │                          #         farField: { segmentLength: 360, segmentsAhead: 7, segmentsBehind: 1 }
        ├── shaders.ts             # MODIFY: celestial ray-space 3D GALAXY_VERT/FRAG (18°–45° tilt + 3D bulge),
        │                          #         tri-regime ASTEROID_FRAG (mineral / HDR lava veins + bevel / glacial ice + LOD),
        │                          #         complementary IGN dissolve across all opaque near shaders (fix black pop-in),
        │                          #         new FAR_RIBBON/RING/SPIRE/ASTEROID lightweight shaders,
        │                          #         new 4-part pre-Bloom dual-mode COMET_CORE/HALO/TAIL/DEBRIS shaders (remove COMET_VOL)
        └── scene.ts               # MODIFY: fix tmpVecB aliasing -> tmpVecD, GALAXY_POOL_SIZE = 6 + ray-space uniforms,
                                   #         addFarSegment() / removeFarSegment() + low-poly far geometries & pools,
                                   #         nearest-first pool sorting & expanded capacities (ASTEROID_CAPACITY = 768),
                                   #         aAstMeta instanced attribute, 4-part pre-Bloom meteor in worldScene (remove from
                                   #         nebulaScene), full dispose() cleanup

tests/
└── solar-loom.test.ts             # MODIFY: update version 4 -> 5 & superseded v4 assertions; add full v5 invariant
                                   #         suite covering INV-01 through INV-08

docs/
├── PRODUCT_SPEC.md                # POST-IMPL SYNC: update The Solar Loom entry to version 5 (preserve DECIDED/PROPOSED/OPEN)
└── TECHNICAL_ARCHITECTURE.md      # POST-IMPL SYNC: document Solar Loom v5 farField, zones, galaxies, and pre-Bloom meteor
```

**Unchanged / Strictly Out of Scope:**
- `src/scenarios/solar-loom/post.ts` and `src/scenarios/solar-loom/noiseVolume.ts` (reused as-is)
- `src/scenarios/synthwave/*`, `src/scenarios/voxel/*`, `src/scenarios/types.ts`, `src/experience/*`, `src/world/*`, `src/audio/*`, `server/*`, `package.json`

**Structure Decision**: Keep all v5 code strictly inside the existing 6 scenario files under `src/scenarios/solar-loom/` plus `tests/solar-loom.test.ts`, preserving Sonora's single-scenario module boundary (Constitution Principle IV) without introducing extra files or modifying shared engine code.

---

## Phased Implementation Strategy (Preview for `/speckit-tasks`)

To keep dependencies clean and testable at every milestone:
1. **Milestone 1 — Pure Path & Framing (`path.ts`, `analysis.ts`):** Implement amplified climax FOV (`max: 139°`), sustained macro-arc steering, exact `1.58` star-frustum safeguard (`projectStarToReferenceNdc`), and verify `INV-01` & `INV-02`.
2. **Milestone 2 — Exclusive Zones, Global-Slot Parity & `farField` Generation (`analysis.ts`, `geometry.ts`, `logic.ts`):** Implement `corridorZone` (`10–15 s` alternating blocks + meteor open-sky reserve), zone-anchored `computePortalIntervals`, global-slot deterministic seeding, high-density `aAstMeta` asteroids (preserving exact shape/sizes), outer-periphery spires (`>= 135 m`) in asteroid zones, `buildSolarLoomFarSegment`, and bump `version: 5` + `farField` config; verify `INV-03`, `INV-04`, `INV-05`.
3. **Milestone 3 — Pure Galaxy Roster & Oblique Meteor Trajectory (`analysis.ts`):** Implement 4-lane virtual-depth galaxies (`>= 7.5°` min, `+30%` medium, `+60%` large, `18°–45°` tilt, `buildGalaxyScheduleForPath`, `resolveGalaxyState`) and oblique cross-sky `evaluateCometFlyby` (`obliqueSin >= 0.70`, clearance `>= 240 m`); verify `INV-06` & `INV-07`.
4. **Milestone 4 — Shaders & Three.js Scene Integration (`shaders.ts`, `scene.ts`):** Fix `tmpVecD` aliasing, wire ray-space 3D galaxies (`pool = 6`), complementary IGN dissolve + `farField` meshes/pools + nearest-first sorting, tri-regime lava/ice `ASTEROID_FRAG`, 4-part pre-Bloom dual-mode meteor in `worldScene`, and complete `.dispose()` hygiene.
5. **Milestone 5 — Invariant Verification & Documentation Sync (`tests/solar-loom.test.ts`, `docs/`):** Run `npm run typecheck`, `npm test`, `npm run build` (`INV-01`–`INV-08` + zero regressions), synchronize `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`, and complete GPU visual checklist in [quickstart.md](./quickstart.md).

---

## Complexity Tracking

*No Constitution Check violations exist — this table is intentionally empty.*
