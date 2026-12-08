# Implementation Plan: The Solar Loom — v12 Comet Removal, Distant Anti-Aliasing, Natural Sun Gradient & Musical Pace Responsiveness

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/012-solar-loom-v12-polish`) | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-solar-loom-v12-polish/spec.md`

## Summary

Deliver four high-impact visual, kinetic, and structural upgrades (`FR-001`–`FR-008`, `SC-001`–`SC-005`) for **The Solar Loom** (`version: 11 -> 12`, preserving `stableSongSeed: true` per ADR 0013), strictly isolated within `src/scenarios/solar-loom/` and `tests/solar-loom.test.ts`:
1. **Complete Comet Removal (`R1` / `US4`)**: Remove all Comet/Meteor visuals, trajectory generators, macro selection branches, `cometTailGlow` parameter, and comet corridor/spire exclusions across both production and local development while keeping the Relativistic Black Hole strictly on its existing ~80–85% non-comet song subset and running uninterrupted alternating Ring/Asteroid corridors across all tracks.
2. **Distant Anti-Aliasing & Stipple-Free Horizon (`R2` / `US3`)**: Enable adaptive MSAA across HiDPI displays (`DPR > 1.25`), add a lightweight single-pass post-tonemap FXAA pass (`ldrTarget` + `FXAA_FRAG` in `post.ts`), eliminate binary `ign(...)` pixel-hole `discard` across world/far shaders via clean smooth-alpha cross-fades and vertex-level scale attenuation, add `fwidth(absU)` derivative filtering to track rails/guardrails (`RIBBON_FRAG` / `FAR_RIBBON_FRAG`), and refine far LOD mesh tessellation (`FAR_RIBBON_SAMPLES = 48`, `32`-seg far rings, `12`-seg far spires, subdiv-2 far asteroids).
3. **Pure Blue → Yellow → Red Living Star & Foreground Harmony (`R3` / `US2`)**: Replace purple/salmon/emerald off-hues across `SOLAR_PALETTE_GLSL`, `evalStarColors`, `CANYON_PILLAR_FRAG`, and `RIBBON_FRAG` with mathematically hue-pure **Blue → Stellar White Crossover → Golden Yellow → Solar Orange → Crimson Red** stops (`B >= G >= R` below crossover, `R >= G >= B` above crossover) on the star, sunlight, rails, ring trims, close clouds, and highway reflections (preserving subtle astronomical contrast only in `skyNebulaDualPalette` on the distant sky dome), paired with track-adaptive thermal scaling and balanced responsive mid-song cooling (`~0.95 s` rise / `~1.65 s` fall).
4. **Hybrid Musical-Pace Speed & Field of View (`R4` / `US1`)**: Add a deterministic `100 Hz` `musicalPace` curve combining global tempo (`beats.bpm` gated by confidence), `2.0 s` local onset cadence, track-relative active energy gating, `section`, `buildup`, `climaxWeight`, and `valley`, raising active driving sections of fast tracks into `~135–195 km/h` and `~95°–122°` while keeping quiet high-BPM openings calm, slow-tempo (`<= 80 BPM`) verses relaxed (`~80–125 km/h`, `~70°–92°`) with strong climax surges (`~175–225 km/h`, `~115°–135°`), and `<= 35 ms` tunnel-ring beat synchronization intact.

## Technical Context

**Language/Version**: TypeScript 7.0 (`tsconfig.json` + Node.js `>= 24` native type stripping for `tests/` and `server/`)  
**Primary Dependencies**: Three.js `0.187.0` (WebGL 2, GLSL ES 3.00), React `19.3.1`, Vite `8.3.8` — **zero new dependencies**  
**Storage**: N/A (ephemeral per-execution analysis & `WeakMap` memoization only; existing browser IndexedDB audio cache untouched)  
**Testing**: Node.js built-in test runner (`node --test` via `npm test`, targeted `node --test tests/solar-loom.test.ts`), `npm run typecheck`, and `npm run build`  
**Target Platform**: Modern WebGL 2 desktop and mobile browsers (standard `1×` DPR and HiDPI `>= 1.5×` displays, `1080p` @ `60 FPS`)  
**Project Type**: Client-side procedural 3D audiovisual web application (scenario-isolated inside `src/scenarios/solar-loom/`)  
**Performance Goals**: Sustain `60 FPS` at `1080p` (`~0.2 ms` lightweight single-pass FXAA, zero per-frame JS allocations, complete GPU disposal)  
**Constraints**: Stateless arbitrary-time `t` reconstruction; byte-derived deterministic seeding with `stableSongSeed: true` (ADR 0013); strict isolation from `Voxel Dreamscape`, `Synthwave Dimension`, `src/world/`, `src/audio/`, `src/experience/`, and `server/`; GLSL ES 3.00 NaN-safe idioms (`safeNormalize`, pre-discard derivatives); `>= 6.0 m` camera obstacle clearance; `>= 50%` Living Star framing  
**Scale/Scope**: 7 existing TypeScript modules inside `src/scenarios/solar-loom/` (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `shaders.ts`, `post.ts`, `scene.ts`), `tests/solar-loom.test.ts`, and official `docs/` (`PRODUCT_SPEC.md`, `TECHNICAL_ARCHITECTURE.md` synchronized during implementation)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Pre-Design Status | Post-Design Status | Verification Notes |
| :--- | :---: | :---: | :--- |
| **I. World-First Musical Experience** | PASS | PASS | Purely automatic music-driven world; zero DSP/transport UI controls added; bounded camera look preserved; Black Hole remains a secondary non-protagonist celestial body. |
| **II. Strict Client-Side Processing & Ephemeral Boundary** | PASS | PASS | `server/` and audio acquisition pipeline are `100%` untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `solarLoomLogic.version: 11 -> 12` with `stableSongSeed: true` (ADR 0013); `musicalPace`, `starHeat`, `macroEvents`, `corridorZone`, speed/FOV tables, and FXAA/shader states are stateless and reconstruct identically at arbitrary `t`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Pure Worker/Node modules (`logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`) remain DOM/Three.js-free; zero changes to `voxel`, `synthwave`, `src/world/`, `src/audio/`, or `src/experience/`. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistent storage added; memoization stays ephemeral in `WeakMap<Timeline, ...>`. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Pure TypeScript + Three.js `0.187.0` + WebGL 2 + GLSL ES 3.00; zero external npm packages or third-party post-processing libraries (`FXAA_FRAG` + `ldrTarget` written in-house in `post.ts`). |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Automated Node invariant tests planned in `tests/solar-loom.test.ts` covering `SC-001`–`SC-005` (Comet removal, BH subset, out-of-order reconstruction, hue-purity math, pace/FOV speed & tempo scaling, HiDPI AA/stipple regressions, ADR 0013); single Web Worker unchanged; full GPU disposal in `SolarPost.dispose()` & `SolarLoomScene.dispose()`. |
| **Technology, Graphics & Versioning Guardrails** | PASS | PASS | `capabilities.maxSamples` and `WebGLRenderTarget` verified against installed `three@0.187.0`; `scenarioVersion` bumped `11 -> 12`; zero private reference disclosures in any artifact. |

**Gate Result**: **PASS** (0 violations; Complexity Tracking not required).

## Project Structure

### Documentation (this feature)

```text
specs/012-solar-loom-v12-polish/
├── spec.md                                 # Clarified v12 specification (FR-001..FR-008, SC-001..SC-005)
├── checklists/
│   └── requirements.md                     # Validated specification quality checklist (16/16 passing)
├── plan.md                                 # This file (/speckit-plan output)
├── research.md                             # Phase 0 code-verified engineering decisions R1..R4
├── data-model.md                           # Phase 1 entities, transitions & invariants
├── contracts/
│   └── solar-loom-v12-contract.md          # Phase 1 pure-module & shader/post contracts
├── quickstart.md                           # Phase 1 automated gates & 1080p/HiDPI visual checklist
└── tasks.md                                # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root — strictly scoped files touched by v12)

```text
src/scenarios/solar-loom/
├── logic.ts        # Bump version: 11 -> 12 (stableSongSeed: true preserved); remove cometTailGlow from SolarLoomParams
├── analysis.ts     # R1: remove Comet types/flight/reserves/devBothLandmarks & retain BH on ~80-85% subset;
│                   # R3: track-adaptive intensityCeiling + STAR_HEAT_FALL_TAU_S = 1.65 s;
│                   # R4: 100 Hz hybrid musicalPace curve & unified speed-anchored introPhysicalStartS
├── path.ts         # R4: hybrid musicalPace speed & wide-dynamic FOV curve (preserving 60-240 km/h, 62°-139° & comfort/star invariants)
├── geometry.ts     # R1: remove Comet spire suppression; R2: FAR_RIBBON_SAMPLES = 48
├── shaders.ts      # R1: remove COMET_* shaders;
│                   # R2: eliminate ign pixel-hole discard across world/far shaders, crisp ring/asteroid handoffs, fwidth rail AA;
│                   # R3: pure Blue -> White -> Yellow -> Orange -> Red SOLAR_PALETTE_GLSL, split skyNebulaDualPalette, remove cViolet
├── post.ts         # R2: clamp MSAA against capabilities.maxSamples (4x 1x-DPR / 2x HiDPI), add ldrTarget + FXAA_FRAG pass + disposal
└── scene.ts        # R1: remove Comet meshes/geometries/updates;
                    # R2: smooth-handoff renderOrder & upgraded farRing (32), farSpire (12), farAst (subdiv 2);
                    # R3: pure Blue -> Yellow -> Red evalStarColors synchronized with GLSL stops

tests/
└── solar-loom.test.ts  # Replace legacy Comet tests with v12 Comet-removal, BH-subset, AA/stipple, hue-purity, thermal cooling, and pace/FOV invariant tests

docs/                   # Synchronized when v12 implementation completes (Constitution Documentation Maintenance)
├── PRODUCT_SPEC.md            # Update Solar Loom summary to version: 12
└── TECHNICAL_ARCHITECTURE.md  # Update Solar Loom version & Section 9.2 to version: 12
```

**Structure Decision**: Reuse the existing scenario-isolated architecture under `src/scenarios/solar-loom/`, strictly preserving the boundary between pure Worker/Node modules (`logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`) and Three.js/WebGL 2 rendering (`shaders.ts`, `post.ts`, `scene.ts`). Zero new source files, zero shared infrastructure modifications, and zero sibling-scenario changes.

## Implementation Phases Overview

1. **Versioning & Complete Comet Removal (`logic.ts`, `analysis.ts`, `geometry.ts`, `shaders.ts`, `scene.ts` — `R1`)**:
   - Bump `solarLoomLogic.version` (`11 -> 12`) preserving `stableSongSeed: true`; remove `cometTailGlow`, all `COMET_*` constants/types/functions/shaders/meshes, `devBothLandmarks` branching, and comet corridor/spire reserves while keeping the Black Hole strictly on its `!prefersMeteor` ~80–85% song subset across prod and dev.
2. **Pure Blue → Yellow → Red Thermal Curve & Responsive Dynamics (`analysis.ts`, `shaders.ts`, `scene.ts` — `R3`)**:
   - Recalibrate `SOLAR_PALETTE_GLSL` and `evalStarColors` to strictly hue-pure `Blue -> White Crossover -> Yellow -> Orange -> Red` curves (`B >= G >= R` cool, `R >= G >= B` warm/hot), split foreground `nebulaDualPalette` from `skyNebulaDualPalette` (`SKY_DOME_FRAG`), remove `cViolet` from `CANYON_PILLAR_FRAG`, adjust `RIBBON_FRAG` pattern weights, tune `STAR_HEAT_FALL_TAU_S` (`1.65 s`) and contrast-aware `intensityCeiling`.
3. **Hybrid Musical-Pace Speed & Field of View (`analysis.ts`, `path.ts` — `R4`)**:
   - Compute deterministic `100 Hz` `musicalPace` in `analysis.ts` combining global BPM (`tempoScore` × `tempoConf`), `2.0 s` local onset cadence, energy activity gate, `section`, `buildup`, `climaxWeight`, and `valley`; unify `introPhysicalStartS` horizon-lead speed integration; drive `createSolarLoomPath` speed (`60–240 km/h`) and `computeFovTable` (`62°–139°`) to match driving verses (`~135–195 km/h`, `~95°–122°`), calm slow-BPM verses (`~80–125 km/h`, `~70°–92°`) with strong climax surges, quiet-opening restraint, and `<= 35 ms` ring beat sync.
4. **Distant Anti-Aliasing & Stipple-Free Smoothing (`post.ts`, `shaders.ts`, `scene.ts`, `geometry.ts` — `R2`)**:
   - Enable `capabilities.maxSamples`-clamped adaptive MSAA on both `1×` and HiDPI displays, add `ldrTarget` + `FXAA_FRAG` post-tonemap edge smoothing (with final `ign` dither and complete disposal), remove `ign` pixel-hole `discard` across world/far shaders via clean alpha blending and depth-safe handoffs (`480 m` rings, `580 m` asteroids, vertex scaling for small/cleared asteroids), add `fwidth(absU)` rail filtering, and upgrade far LOD mesh segment counts (`FAR_RIBBON_SAMPLES = 48`, `32`-seg far rings, `12`-seg far spires, subdiv-2 far asteroids).
5. **Automated Invariant Tests, Gates & Docs Sync (`tests/solar-loom.test.ts`, `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)**:
   - Update `tests/solar-loom.test.ts` to validate every contract in [solar-loom-v12-contract.md](contracts/solar-loom-v12-contract.md), run `npm run typecheck`, `npm test`, and `npm run build`, and update official `docs/` for `version: 12`.

## Complexity Tracking

No Constitution violations — no exceptions or added architectural complexity required.
