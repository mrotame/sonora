# Implementation Plan: The Solar Loom — Visual Realism, Celestial Physics & Climax Composition Refinements (v4)

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/004-solar-loom-visual-refinements`) | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [specs/004-solar-loom-visual-refinements/spec.md](./spec.md) (including Clarifications Session `2026-12-02`).

---

## Summary

Upgrade **The Solar Loom** from scenario `version: 3` to `version: 4` with seven focused refinements strictly encapsulated inside `src/scenarios/solar-loom/` (zero changes to shared infrastructure, backend, or sibling scenarios):

1. **1:1 Physical Celestial Roll Coupling (`FR-001`, `FR-002`)**: Remove the v3 `±15°` periodic celestial roll decoupling (`MAX_CELESTIAL_ROLL_RAD`) so `celestialCamera` copies `camera` 1:1 and `uStarDirWorld === uStarDirCelestial`, preserving existing `>= 8.0 s` corkscrew pacing and widening `onScreen` solar shaft/flare smoothness across full `360°` rolls.
2. **Volumetric 3D Raymarched Ionic Comet at Mid-Far Clearance (`FR-003`, `FR-004`)**: Replace crossed additive tail planes and flat coma billboard with a textured sunlit/shadowed rocky-icy nucleus (`worldScene`), a unified 1/2-res 3D raymarched parabolic coma + straight cyan ion tail + curved translucent silver-violet dust tail inside the existing `SolarPost` Stage 2 `nebulaTarget` (reading resolved `tDepth` and `tNoise` 64³), and `128` sparkling micro-debris `Points` positioned statelessly at `600–950 m` (`>= 580 m` clearance).
3. **Concise Deep-Space 3D Orbital Fly-By Black Hole (`FR-005`, `FR-006`, Q1 = Option B)**: Shorten `kerr-black-hole` to a tight climax-focused window (`14–26 s`, `<= 18%` of full-length songs) and move `G5` from `celestialScene` into `worldScene` as a deterministic 3D deep-space fly-by placed laterally opposite the Living Star (`minTrackClearanceM >= 360 m`, `<= 1,850 m` approach inside `camera.far = 2400 m`, `~2.1°–3.2°` peak shadow radius), using angular ray-space shading with hardware `depthTest: true` occlusion, `NORMAL_PRESERVE_ALPHA` preserving foreground-masked Schwarzschild lensing, subtle `25%–35%` solar-corona contrast yielding, and clean physical exit behind the viewer.
4. **Cool-Exclusive 3D Ice Crystals & Thermally Adaptive Stardust (`FR-007`, `FR-008`, Q3 = Option B)**: Decouple `G4b` from `asteroid-belt` and spawn `G4b` exclusively where local `starHeat < 0.42` and `climaxWeight < 0.42` — including silent and ambient tracks (`calmer = colder = ice`) with moderately richer cool presence and strict zero in hot passages; pass `uStarHeat` into `G7` dust to raise cool micro-crystal share (`15% → 28%`) and smoothly morph all icy diamonds into warm soft golden-amber stardust above `starHeat > 0.32–0.46`.
5. **One-Time GPU Procedural Physical-Channel Nebula Cubemap Bake (`FR-009`, Q2 = Option A)**: Replace v3's heavy domain-warped liquid sky nebula with a deterministic one-time GPU bake into a `512×512×6` `RGBA8` `THREE.WebGLCubeRenderTarget` (~`6 MiB` VRAM, verified against `three@0.187.0` with `THREE.CubeCamera` and `flipEnvMap = +1`) encoding 4 decoupled physical channels (`R` diffuse veil, `G` star-lit ionization rims, `B` inner gas, `A` dark molecular dust optical depth) confined to `~20%–35%` of the sky (`65%–80%` velvet-black starfield), reducing 60 FPS sky lookups from 3× 3D fetches to 1 cubemap fetch while retaining dynamic thermal recoloring and full-res sharp stars.
6. **Enlarged, Detailed, Stateless Rhythm-Synced Background Galaxies (`FR-010`)**: Schedule `4–7` distinct spiral galaxies (`5.5°–9.5°` radius, `1–2` visible concurrently, `>= 28°` from star & `>= 32°` from BH approach bearing) on `3` dedicated additive-preserve-alpha quads in `celestialScene` with spiral arms, dark dust lanes, warm bulge, and H-II knots, rotated continuously forward by a pre-integrated monotonic stateless `galaxySpinPhase: Float32Array` curve in `analysis.ts`.
7. **Climax-Only Compositional Budget & `±45 m` Portal Breathing Zone (`FR-011`, `FR-012`)**: Keep calm and moderate stretches intact; strictly in intense sections (`starHeat > 0.58 || climaxWeight > 0.30`), apply a pure deterministic `climaxFocus` hero-group budget (at most 2 complementary hero groups), enforce `±45 m` spatial exclusion around every mega-ring portal (suppressing overlapping collars, tori, close spires `< 105 m`, and large/central asteroids), moderate asteroid diameter (`50 m → 32 m`, spacing `9 → 12.5 m`), and recalibrate climax mega-rings (`3–4` rings spaced `31 m` with cleaner non-clipping `neonPower`).

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (strict mode, ESM), Node.js `>=24` (native type stripping for tests and server)  
**Primary Dependencies**: React `19.3.1`, Three.js `0.187.0` (WebGL 2 / GLSL ES 3.00), Vite `8.3.8` — **zero new dependencies**  
**Storage**: N/A (ephemeral in-memory scenario state only; existing IndexedDB audio-byte cache and `localStorage` volume untouched)  
**Testing**: `node --test tests/*.test.ts` (`npm test`), `npm run typecheck` (`tsconfig.json` + `tsconfig.server.json`), `npm run build`, plus live browser WebGL 2 visual inspection  
**Target Platform**: Modern desktop and mobile web browsers with WebGL 2 (automatic `HalfFloatType` → `UnsignedByteType` fallback preserved)  
**Project Type**: Client-side procedural 3D audiovisual web application (Vite + React + Three.js frontend, auxiliary zero-dependency Node acquisition backend untouched)  
**Performance Goals**: `60 FPS` at `1080p` on everyday desktop laptops, integrated GPUs, and modern mobile devices; equal or lighter runtime sky & peak climax GPU workload compared to v3  
**Constraints**: 100% deterministic byte-derived world identity; stateless arbitrary-time reconstruction (`t`); pure Worker/Node-safe generation modules strictly separated from Three.js rendering; explicit `.dispose()` on all GPU targets/geometries/materials; scenario version bump `3 → 4`; strict non-disclosure of private local references  
**Scale/Scope**: Single visual scenario refinement (`src/scenarios/solar-loom/*`, `tests/solar-loom.test.ts`, and post-implementation sync of `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`)

---

## Constitution Check

*GATE: Evaluated pre-design (before Phase 0) and re-verified post-design (after Phase 1).*

| Principle / Gate | Pre-Design Status | Post-Design Status | Verification Notes |
| :--- | :---: | :---: | :--- |
| **I. World-First Musical Experience** | PASS | PASS | Automatic self-driving audiovisual journey; zero new user controls; bounded look axes and continuous forward motion unchanged; stylization & optical clarity prioritized over heavy simulation. |
| **II. Strict Client-Side Processing** | PASS | PASS | Zero backend changes; all analysis, cubemap baking, volumetric rendering, and segment generation execute 100% client-side. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | Zero `Math.random()`; all new placements (`climaxFocus`, `galaxies`, `BlackHoleFlybySpec`, `CometFlybyState`, `G4b` cold ice, `nebulaCubeTarget`) derive from `worldSeed` via `deriveSeed`. Rhythm-synced galaxy rotation uses pre-integrated cumulative `galaxySpinPhase` sampled purely by `trackTime` — 100% frame-history independent. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Pure modules (`analysis.ts`, `path.ts`, `geometry.ts`, `noiseVolume.ts`, `logic.ts`) remain 100% DOM/Three.js-free and Worker/Node-safe. Three.js/GLSL stays strictly inside `shaders.ts`, `post.ts`, `scene.ts`. Zero changes to `Experience`, `Timeline`, `Synthwave Dimension`, or `Voxel Dreamscape`. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | No persistence added; all curves, cubemaps, and segments live strictly in memory for the active session and are discarded on exit. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Zero new npm dependencies; native Three.js `0.187.0` (`WebGLCubeRenderTarget`, `CubeCamera`, `ShaderMaterial`, `Data3DTexture`) and TypeScript only. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Pure Node invariant tests cover SC-001..SC-007 (1:1 roll coupling, comet `>= 580 m` clearance, BH 3D fly-by window/clearance/opposite flank, cool-exclusive + silent ice crystals, galaxy schedule & monotonic stateless phase, `±45 m` portal exclusion & climax hero budget, version `4` determinism). Temporary cubemap bake objects disposed immediately; `nebulaCubeTarget` & all new meshes/materials disposed in `dispose()`. |
| **Version-Verified Graphics Policy** | PASS | PASS | Verified `THREE.WebGLCubeRenderTarget`, `THREE.CubeCamera`, `flipEnvMap = +1` for render-target cubemaps, `#define textureCube texture`, and `DepthTexture` MSAA resolve directly against `node_modules/three@0.187.0`. |
| **Scenario Versioning & Doc Maintenance** | PASS | PASS | `solarLoomLogic.version` increments `3 → 4`; `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md` queued for sync upon completion. |

**Gate Result**: **ALL GATES PASS** (zero violations, zero exceptions required).

---

## Project Structure

### Documentation (this feature)

```text
specs/004-solar-loom-visual-refinements/
├── plan.md                         # This file (/speckit-plan output)
├── research.md                     # Phase 0 technical decisions & Three.js 0.187 API verification
├── data-model.md                   # Phase 1 pure & GPU data structures and validation rules
├── quickstart.md                   # Phase 1 automated gates & live GPU visual verification guide
├── contracts/
│   └── scenario-interfaces.md      # Phase 1 module, render-pass, and disposal contracts
├── checklists/
│   └── requirements.md             # Spec quality validation checklist (16/16 passing)
└── tasks.md                        # Phase 2 output (/speckit-tasks — not created yet)
```

### Source Code (repository root)

```text
src/
└── scenarios/
    └── solar-loom/                 # ALL production code changes isolated here
        ├── logic.ts                # Bump scenario version 3 -> 4
        ├── analysis.ts             # Concise BH window, climaxFocus, galaxies + galaxySpinPhase, pure BH/Comet flyby evaluators
        ├── geometry.ts             # Cool-exclusive G4b (incl. silent), ±45 m portal breathing zone, climax hero budget, asteroid/ring tuning
        ├── shaders.ts              # NEBULA_BAKE_FRAG, cubemap SKY_DOME_FRAG, GALAXY_VERT/FRAG, COMET_VOL_VERT/FRAG, upgraded COMET_CORE/DEBRIS, 3D BH_QUAD, thermal CRYSTAL/DUST, recalibrated RING_FRAG
        ├── post.ts                 # Multi-material Stage 2 volumetric sync (G8b + G6), uSolarDimming, smooth 360° onScreen falloff
        ├── scene.ts                # 1:1 celestialCamera lock, 1-time GPU cubemap bake + disposal, 3 galaxy quads, 3D worldScene BH fly-by, volumetric comet + debris, G4b capacity 224, G7 uStarHeat
        ├── path.ts                 # UNCHANGED (preserves route geometry & >= 8.0 s corkscrews)
        └── noiseVolume.ts          # UNCHANGED (reused by bake, comet volume, galaxies, BH, close nebula)

tests/
└── solar-loom.test.ts              # Updated v4 version/roll/ice assertions + new v4 invariant tests

docs/
├── PRODUCT_SPEC.md                 # Post-implementation sync: Solar Loom v4 behavior & 1:1 roll
└── TECHNICAL_ARCHITECTURE.md       # Post-implementation sync: Section 9.2 Solar Loom v4 pipeline
```

**Structure Decision**: Single-scenario isolated refinement within Sonora's existing `src/scenarios/solar-loom/` module structure. Zero shared engine, audio, Worker, home-screen, backend, or sibling scenario files require modification, strictly enforcing Constitution Principle IV.

---

## Implementation Strategy & Design Links

Execute in five cohesive, testable vertical slices (detailed into granular tasks in `/speckit-tasks`):

1. **Slice 1 — Pure Analysis & Deterministic Scheduling (`logic.ts`, `analysis.ts`)**:
   - Bump `solarLoomLogic.version` (`3 → 4`).
   - Shorten `kerr-black-hole` window to `14–26 s` (`<= 18%` full-length); add pure `computeBlackHoleFlyby()` and `evaluateCometFlyby()` (`>= 580 m`, target `600–950 m`).
   - Add `climaxFocus: Uint8Array` + `sampleClimaxFocus()`, `galaxies: BackgroundGalaxySpec[]` (`4–7` staggered, cleared from star & BH), and monotonic pre-integrated `galaxySpinPhase: Float32Array`.
   - *Reference*: [data-model.md](./data-model.md) §§1–2, [research.md](./research.md) R2/R3/R6/R7.

2. **Slice 2 — Pure Segment Geometry, Cool Ice & Climax Composition Budget (`geometry.ts`)**:
   - Decouple `G4b` from `asteroid-belt`, enabling cool-exclusive placement (`starHeat < 0.42`, `climaxWeight < 0.42`) across all tracks including silent tracks (`coldWeight = 0.65`) with moderately boosted density and strict `>= 10 m` surface clearance.
   - Pre-compute deterministic `PortalInterval[]` spans and enforce `±45 m` breathing zones (suppressing `G2b` collars, `G3b` tori, close `G3c` spires `< 105 m`, and large/central `G4a` asteroids).
   - Enforce `climaxFocus` hero budgeting strictly on intense stretches (leaving calm/moderate passages untouched), cap peak asteroid diameter (`32 m`, `12.5 m` spacing), and tune climax mega-rings (`3–4` rings at `31 m` spacing).
   - *Reference*: [data-model.md](./data-model.md) §3, [research.md](./research.md) R4/R7.

3. **Slice 3 — Shaders & Multi-Pass Pipeline (`shaders.ts`, `post.ts`)**:
   - Author `NEBULA_BAKE_VERT/FRAG` (12-step ridged multifractal + Worley dust + Beer-Lambert ionization fronts -> 4 physical RGBA channels) and refactor `SKY_DOME_FRAG` to 1 `textureCube(tNebulaCube, gDir)` lookup + sharp full-res stars (removing `distantGalaxy()`).
   - Author `GALAXY_VERT/FRAG` (logarithmic spiral arms, dark dust lanes, warm bulge, H-II knots, rhythm spin).
   - Author `COMET_VOL_VERT/FRAG` (10–12 step 3D raymarched parabolic coma + straight cyan ion tail + curved silver-violet dust tail with `tDepth` occlusion), `COMET_DEBRIS_VERT/FRAG`, and upgrade `COMET_CORE_FRAG` (day/night relief + sunlit fissures `<= 1.65 HDR`).
   - Upgrade `BH_QUAD_VERT/FRAG` for 3D world-space ray-anchored rendering (`depthTest: true`, `NORMAL_PRESERVE_ALPHA`); pass `uStarHeat` to `CRYSTAL_FRAG`, `DUST_VERT/FRAG`; moderate `RING_FRAG` `neonPower`.
   - Extend `SolarPost` (`post.ts`) for multi-material Stage 2 volumetric uniform sync (`G8b` + `G6`), `uSolarDimming`, and widened radial `onScreen` falloff across `360°` roll.
   - *Reference*: [contracts/scenario-interfaces.md](./contracts/scenario-interfaces.md) §2, [research.md](./research.md) R1–R7.

4. **Slice 4 — Scene Integration & GPU Resource Lifecycle (`scene.ts`)**:
   - Remove `MAX_CELESTIAL_ROLL_RAD` decoupling; lock `celestialCamera` 1:1 to `camera` and unify `uStarDirWorld === uStarDirCelestial`.
   - Wire one-time `512×512×6` `WebGLCubeRenderTarget` bake via `THREE.CubeCamera` on first `render()` (during `Experience.prepare()`), immediately disposing temporary bake objects and releasing `nebulaCubeTarget` in `dispose()`.
   - Mount `3` celestial galaxy quads, move `G5` Black Hole into `worldScene` using `computeBlackHoleFlyby()` and main-camera `updateBlackHoleScreen(camera)` + `solarDimming`, mount volumetric comet box in `nebulaScene` + sculpted nucleus & 128 debris points in `worldScene` using `evaluateCometFlyby()`, expand `CRYSTAL_CAPACITY` (`160 → 224`), and wire `uStarHeat` to `dustMat`/`crysMat`.
   - *Reference*: [contracts/scenario-interfaces.md](./contracts/scenario-interfaces.md) §§2.1–2.3.

5. **Slice 5 — Invariant Unit Tests, Verification Gates & Official Docs (`tests/solar-loom.test.ts`, `docs/`)**:
   - Update v3 assertions (version `3 → 4`, replace `MAX_CELESTIAL_ROLL_RAD` test with `1:1` coupling test, update silent-track & `G4b` crystal tests) and add v4 invariant suites covering `SC-001`–`SC-007`.
   - Run `npm run typecheck`, `npm test`, `npm run build`, and live browser WebGL 2 visual validation per [quickstart.md](./quickstart.md).
   - Synchronize `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md` (Section 9.2) reflecting *The Solar Loom v4*.

---

## Complexity Tracking

> No Constitution violations or architectural exceptions exist. All changes stay within `src/scenarios/solar-loom/`, introduce zero dependencies, preserve stateless determinism and Worker/main-thread separation, and improve or preserve 60 FPS runtime performance.
