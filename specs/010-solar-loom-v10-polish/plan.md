# Implementation Plan: The Solar Loom — v10 Cinema Polish, Thermonuclear Red Giant, Sweeping Comet & Horizon Purity

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/010-solar-loom-v10-polish`) | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/010-solar-loom-v10-polish/spec.md` (with 4 clarified design decisions from Session 2026-12-05).

## Summary

Deliver all ten prioritized art-direction refinements (`P1–P10`, `FR-001`–`FR-018`) for **The Solar Loom** (`version: 9 -> 10`) strictly isolated to `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and official `docs/`:
- **Hero Climax Fidelity (`P1`, `P2`, `P3`)**: Recalibrate the Red Giant photosphere palette to ACES-friendly incandescent orange-gold → volcanic orange-red → deep crimson-maroon with deepened limb darkening and a commanding `22.5°` / `0.70` FOV-compensated star scale (smooth single outer rim); add live fragment-level `uStarRadiusRad` solar-disc transparency clearing on near/far conduits while concentrating conduits in Ring Stretches, pushing them to `>= 180 m` in Asteroid Stretches and non-comet open buffers, and suppressing them across the full active Comet window; replace non-periodic `noise1D` mega-ring lightning with `360°`-periodic circle sampling in `tNoise`, shoulder-compressed peak luminance, and restrained cool metallic sky reflections.
- **Narrative, Chroma & Pacing (`P4`, `P5`, `P7`)**: Transform the Comet/Meteor into a wide cross-sky diagonal traversal (`640 m` lateral sweep) with `>= 18°` solar-center repulsion, a `~35%` slimmer turbulent ion core separated from a curved outer dust tail, a warm white-gold Ice→Fire color bridge, and vivid trailing sparks; eliminate the `25%–42%` gray-olive thermal dead zone via luminous aqua-turquoise and champagne-amber intermediate stops in both `SOLAR_PALETTE_GLSL` and `evalStarColors`; tighten corridor choreography with a `[anchor - 6 s, anchor + 8 s]` Comet open reserve, `<= 22 s` maximum unintended post-intro open-sky gaps during parity balancing, and up to `36 s` anchored coverage for extended final climaxes.
- **Horizon Optics, Extreme-FOV Black Hole & Material Craft (`P6`, `P8`, `P9`, `P10`)**: Dissolve distant mega-rings smoothly over `380–1,350 m` with continuous transparency (`farRingMat.transparent = true`), fade distant highway rails (`480–1,200 m`) and horizon (`950–1,650 m`, accelerated on sideways curves), and tighten foreground glass solar glare into an elongated axial streak; replace pinwheel solar rays with 3-prime-harmonic organic corona modulation, invert `flareStrength` to scale with heat, soften background nebula filaments with a richer galactic gas band (`65%–70%` dark vacuum), and harmonize cool close clouds; expand Black Hole quad clearance (`2.85×`) with smooth `r = 3.55` outer fade and crisp single front equatorial band; enforce tiered non-corkscrew Living Star framing (`ndcY >= -0.05` for `|roll| <= 25°` including pre-climax transitions, `>= -0.12` at steep pure bank peaks `|roll| > 25°`); and add narrow eclipse-edge backlit diffraction + faint nebula ambient fill on cool asteroids alongside `~35%` softer dark-graphite highway side fins.

## Technical Context

**Language/Version**: TypeScript 7.0 (strict mode, client Vite bundle + Node.js `>= 24` native type stripping for tests/server)  
**Primary Dependencies**: Three.js `0.187` (WebGL 2, GLSL ES 3.00), React `19.3`, Vite `8.3` — **zero new dependencies**  
**Storage**: N/A (zero music persistence; existing browser-local IndexedDB audio-byte cache untouched)  
**Testing**: Node.js built-in test runner (`node --test` via `npm test`, targeted `node --test tests/solar-loom.test.ts`), plus `npm run typecheck` (client + server tsconfigs) and `npm run build`  
**Target Platform**: Modern WebGL 2 desktop and mobile browsers (`1080p` @ `60 FPS`)  
**Project Type**: Client-side procedural 3D audiovisual web application (scenario-isolated module update inside `src/scenarios/solar-loom/`)  
**Performance Goals**: Sustain `60 FPS` at `1080p` (`~45` average draw calls, zero extra render targets or passes beyond `v9`, zero per-frame allocations)  
**Constraints**: Stateless arbitrary-time `t` reconstruction; byte-derived deterministic seeding with `stableSongSeed: true` (ADR 0013); strict isolation from `Voxel Dreamscape`, `Synthwave Dimension`, `src/world/`, `src/audio/`, and `server/`; GLSL ES 3.00 NaN-safe idioms (`safeNormalize`, pre-discard `dFdx/dFdy`); complete GPU resource disposal on exit  
**Scale/Scope**: 7 existing TypeScript modules inside `src/scenarios/solar-loom/` (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `shaders.ts`, `post.ts`, `scene.ts`), `tests/solar-loom.test.ts`, and official `docs/` (`PRODUCT_SPEC.md`, `TECHNICAL_ARCHITECTURE.md`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Pre-Design Status | Post-Design Status | Verification Notes |
| :--- | :---: | :---: | :--- |
| **I. World-First Musical Experience** | PASS | PASS | Automatic self-driving orbital journey; zero user-facing DSP/transport controls added; bounded local look preserved. |
| **II. Strict Client-Side Processing & Ephemeral Boundary** | PASS | PASS | `server/` and audio acquisition pipeline are `100%` untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `solarLoomLogic.version: 9 -> 10` with `stableSongSeed: true` (ADR 0013); all new comet sweep, corridor pacing, thermal stops, and shader evaluations are pure functions of `(worldSeed, timeline, t)`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Pure Worker/Node modules (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`) stay DOM/Three.js-free; `Voxel Dreamscape`, `Synthwave Dimension`, and shared `src/world/` / `src/audio/` remain `100%` untouched. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistent music data, caches, or catalogs added. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Pure TypeScript + Three.js `0.187` + WebGL 2 + GLSL ES 3.00; zero new npm packages or post-processing libraries. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Automated Node invariant tests extended in `tests/solar-loom.test.ts` for all `v10` contracts; single Web Worker unchanged; all GPU resources cleanly disposed in `dispose()`. |
| **Technology, Graphics & Versioning Guardrails** | PASS | PASS | All shader features verified against GLSL ES 3.00 / Three.js `0.187`; `dFdx/dFdy` called strictly before `discard`; `scenarioVersion` bumped `9 -> 10`; official docs synchronized; private local references excluded from committed files. |

**Gate Result**: **PASS** (0 violations; Complexity Tracking not required).

## Project Structure

### Documentation (this feature)

```text
specs/010-solar-loom-v10-polish/
├── spec.md                                 # Clarified v10 specification (FR-001..FR-018, SC-001..SC-009)
├── checklists/
│   └── requirements.md                     # 16/16 validated spec quality checklist
├── plan.md                                 # This file (/speckit-plan output)
├── research.md                             # Phase 0 code-verified decisions R1..R10
├── data-model.md                           # Phase 1 constants, uniform & state transition invariants
├── contracts/
│   └── solar-loom-v10-contract.md          # Phase 1 pure-module & shader/scene verification contracts
├── quickstart.md                           # Phase 1 automated gates & 1080p GPU visual checklist
└── tasks.md                                # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root — strictly scoped files touched by v10)

```text
src/scenarios/solar-loom/
├── logic.ts        # Bump version: 9 -> 10; preserve stableSongSeed: true
├── analysis.ts     # P4 sweeping comet + >= 18° star repulsor; P7 comet reserve, <= 22 s gap guard, 36 s climax cap
├── path.ts         # P1 STAR_MAX_RADIUS_DEG = 22.5, STAR_FOV_COMPENSATION = 0.70; P9 tiered bank framing & tightened corkMask
├── geometry.ts     # P2 >= 180 m asteroid/open-buffer spires + full comet-window conduit suppression
├── shaders.ts      # P1 Red Giant ACES palette; P2 spire uStarRadiusRad fade; P3 periodic ring plasma + roll-off + cool envNeb;
│                   # P4 3-stop ice->gold->fire comet + debris; P5 aqua/champagne thermal bridge; P6 far ring/ribbon & axial glass glare;
│                   # P8 nebula cohesion & cool close clouds; P9 BH outer fade & clean front crossing; P10 backlit asteroids & dark fins
├── post.ts         # P8 organic 3-prime-harmonic solar corona in SHAFT_FRAG (replacing pinwheel rays)
└── scene.ts        # P2 shared uStarRadiusRad uniform on star/spire/farSpire; P4 slim/curved buildCometTailGeometry;
                    # P5 chroma-preserving evalStarColors; P6 transparent farRingMat; P8 heat-modulated flareStrength; P9 2.85x bhMesh scale

tests/
└── solar-loom.test.ts  # Automated v10 contract, invariant, ADR 0013, and shader regression tests

docs/
├── PRODUCT_SPEC.md            # Synchronize Solar Loom summary to version: 10
└── TECHNICAL_ARCHITECTURE.md  # Synchronize Solar Loom version & Section 9.2 to version: 10
```

**Structure Decision**: Reuse the existing single-scenario modular architecture under `src/scenarios/solar-loom/` with strict Worker-safe pure logic (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`) separated from main-thread Three.js/GLSL rendering (`shaders.ts`, `post.ts`, `scene.ts`). Zero new source files, zero shared-infrastructure edits, and zero changes to sibling scenarios (`src/scenarios/voxel/`, `src/scenarios/synthwave/`).

## Implementation Design by Priority Pillar

1. **Foundation & Versioning (`logic.ts`)**:
   - Bump `solarLoomLogic.version` from `9` to `10` (`stableSongSeed: true` unchanged).
2. **Hero Star, Palette & Pure-Bank Framing (`path.ts`, `shaders.ts`, `scene.ts` — `P1`, `P5`, `P9`)**:
   - `path.ts`: Set `STAR_MAX_RADIUS_DEG = 22.5`, `STAR_FOV_COMPENSATION = 0.70`; export `SOLAR_LOOM_STAR_BANK_MIN_NDC_Y = -0.12` and `SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG = 25.0`; tighten `corkMask` pre/post ramps (`±0.35 s`) and apply tiered `nonCorkMinY` (`-0.05` for `|roll| <= 25°`, smooth to `-0.12` for steep `|roll| > 25°`) with headroom in `runLocalizedStarSafeguard()`.
   - `shaders.ts` & `scene.ts`: Update `SOLAR_PALETTE_GLSL` and `evalStarColors` (exported for tests) with both the ACES-safe thermonuclear Red Giant palette (`P1`) and the luminous aqua-turquoise / champagne-amber mid-range bridge (`P5`); deepen `STAR_UNIFIED_FRAG` limb darkening and smooth `softRim` (`P1`).
   - `scene.ts` & `shaders.ts`: Scale `bhMesh` to `outerDiskRadiusM * 2.85` and add smooth `r = 3.55` outer fade + refined `smoothstep(0.08, -0.16, pr.y)` front crossing in `BH_QUAD_FRAG` (`P9`).
3. **Solar-Cleared Conduits & Seamless Mega-Rings (`geometry.ts`, `shaders.ts`, `scene.ts` — `P2`, `P3`)**:
   - `geometry.ts`: Export `ASTEROID_OPEN_SPIRE_MIN_LAT_DIST = 180.0`; suppress spires across `[comet.startS, comet.endS]`; push both `asteroids` and `open` spires to `>= 180 m` with sparse retention (`0.32` / `0.28`), preserving near/far parity.
   - `scene.ts` & `shaders.ts`: Share `this.uStarRadiusRad` across `starMat`, `spireMat`, and `farSpireMat`; apply live `smoothstep(uStarRadiusRad * 1.05, uStarRadiusRad * 1.65, starAng)` fade in `SPIRE_FRAG` and `FAR_SPIRE_FRAG`.
   - `shaders.ts`: Replace `noise1D` in `RING_FRAG` with `360°`-periodic `(cos(ang), sin(ang))` sampling in `tNoise`, add shoulder compression `/(1.0 + 0.55 * ...)`, lower `hotspots` (`1.7 -> 0.55`), and reduce cool `envNeb` barrel weight (`0.16 + 0.35 * fresnel`).
4. **Sweeping Comet & Gap-Free Corridor Choreography (`analysis.ts`, `shaders.ts`, `scene.ts` — `P4`, `P7`)**:
   - `analysis.ts`: Export `COMET_MIN_STAR_SEPARATION_DEG = 18.0`; rewrite `evaluateCometFlyby()` with wide `640 m` cross-sky diagonal sweep and `>= 18°` orthogonal solar repulsor (`>= 240 m` highway clearance, `obliqueSin >= 0.74`).
   - `scene.ts` & `shaders.ts`: Export `buildCometTailGeometry()` with `~35%` narrower ion core (`baseR 5.8`, `curveY 18`) vs. curved outer dust tail (`baseR 22`, `curveY 115`); update `COMET_CORE/HALO/TAIL/DEBRIS_FRAG` with warm white-gold Ice→Fire bridge, moderated turbulent core (`* 0.65`), and clearer debris sparks.
   - `analysis.ts`: Update `buildCorridorZones()` with `[anchor - 6 s, anchor + 8 s]` Comet reserve, `extendedMaxDur = 36.0` for `> 30 s` climaxes, and gap-bounded Stage 3 parity balancing (`0` unintended non-comet post-intro gaps `> 22 s`, strict alternation).
5. **Horizon Purity, Organic Atmosphere & Material Finish (`shaders.ts`, `post.ts`, `scene.ts` — `P6`, `P8`, `P10`)**:
   - `shaders.ts` & `scene.ts`: Make `farRingMat` smoothly transparent (`depthWrite: false`) with `380–820 m` profile attenuation and `850–1,350 m` dissolve in `FAR_RING_FRAG`; add pre-discard analytical track tangent in `FAR_RIBBON_FRAG` and `RIBBON_FRAG` for earlier rail fade (`480–1,200 m`), side-curve-accelerated horizon fade (`950–1,650 m`), and elongated axial `sunReflBroad` (`pow(..., 44.0)`).
   - `post.ts`, `scene.ts`, `shaders.ts`: Replace `SHAFT_FRAG` pinwheel modulation with 3-prime-harmonic organic corona; scale `flareStrength` upward with `starHeat`; soften `NEBULA_BAKE_FRAG` edges (`0.44..0.90`) + `0.22` galactic gas band; harmonize `CANYON_PILLAR_FRAG` cool hues (`heat < 0.45`).
   - `shaders.ts`: Add solar-edge eclipse diffraction + `0.012 * craterAo` ambient nebula fill in `ASTEROID_FRAG`; tone down `HARDWARE_FRAG` front specular by `~35%` and match dark brushed-graphite rail albedo.
6. **Tests & Official Documentation (`tests/solar-loom.test.ts`, `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)**:
   - Add automated assertions covering every contract in [solar-loom-v10-contract.md](contracts/solar-loom-v10-contract.md), run `npm run typecheck`, `npm test`, and `npm run build`, and synchronize official `docs/` to `version: 10`.

## Complexity Tracking

No Constitution violations — no exceptions or added architectural complexity required.
