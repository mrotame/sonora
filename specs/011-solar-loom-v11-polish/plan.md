# Implementation Plan: The Solar Loom — v11 Natural Comet Progression, Beat-Locked Tunnel Rings & Visual Polish

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/011-solar-loom-v11-polish`) | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-solar-loom-v11-polish/spec.md`

## Summary

Deliver ten coordinated experiential, rhythmic, choreographic, and art-direction improvements (`FR-001`–`FR-011`, `SC-001`–`SC-007`) for **The Solar Loom** (`version: 10 -> 11`, `stableSongSeed: true` preserved per ADR 0013) strictly isolated inside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and official `docs/`:
- **Natural Multi-Phase Comet Progression (`R1` / `US1`)**: Replace the camera-locked mid-screen-freezing comet and discontinuous solar repulsor (`analysis.ts`, `scene.ts`, `shaders.ts`) with a stateless `CometFlightSpec` featuring viewport-aware off-screen entry (`> 5%` outside frame at live FOV up to `139°`), fixed-side `C²` geodesic solar clearance (`>= 18°`, `<= 4.0° / 0.1 s`, zero teleports), continuous central drift, and hysteresis-free dual-branch exits (forward deep-space acceleration past `2,000 m` on calm/moderate passages vs. opposite-side relative deceleration and physical camera overtake past `-600 m` at `>= 120 m` lateral clearance on fast `>= 165 km/h` strong orange/crimson `>= 0.65` passages), plus transparent `cometCoreMat` and true world-space relative-velocity tail alignment.
- **Perceptually Tight Tunnel Ring Beat Sync (`R2` / `US2`)**: Remove the inverted `+95 ms` delay (`TUNNEL_EXIT_LEAD_S = 0.0`), refine `isRingVisibleInFrustumAt` to exact mesh geometry (`36` angles, `22`-iter monotonic bracketing), stabilize scenario-isolated bass beat centers in `beats.ts` (`3`-frame smoothing, `tightness = 180`), and replace erratic greedy beat-dropping with clean musical subdivision locking (`1×` / `2×` / `4×` beats on slower stretches, `0.5×` half-beat fill on slow-BPM fast spans, even `28 m` beatless fallback).
- **Unobstructed Solar Corona & Artifact-Free Horizon (`R3`, `R4` / `US3`)**: Expand conduit solar corona dissolution (`1.85–2.85 * uStarRadiusRad`, `depthWrite: false`, `20°` multi-point placement check), add `> 550–650 m` `tNebulaCube` atmospheric depth haze + `780–1,380 m` fade + medium-range `vSpireMeta` architectural detail; shorten tunnel ring dissolution (`420–520 m` handover, `30–76%` profile attenuation, full dissolve by `900 m`); add solar-disc fade to transparent floating off-track rings; bake analytical `aTangent` (`FAR_RIBBON_SAMPLES = 32`), align near/far rail fade (`260–680 m`) with smooth complementary alpha cross-fade (`520–640 m`), enforce monotonic arc-length horizon dissolve (`520–1,080 m` straight / `380–760 m` curved), and distance-attenuate grazing Fresnel specular to eliminate stitch dots, curved hooks/sickles, and straight spear tips.
- **Balanced Multi-Climax Acts, Drop Coverage & Organic Transitions (`R5` / `US4`)**: Fix multi-climax parity selection (`>= 1` Ring climax & `>= 1` Asteroid climax verified after gap sealing with strict alternation), narrow the Comet corridor reserve (`[anchor - 5.0, anchor + 4.5]`, `<= 14 s` trailing open gap while keeping conduits clear across `[startS, endS]`), gate `canyonPillars` by `introPhysicalStartS` and anchor `introPhysicalStartS` to horizon distance (`+720 m` ahead of `introClearS = 20.0 s`) for organic far-horizon emergence, tighten corkscrew star orbit radius (`cRad <= 0.46`, floor `-0.52`), and suppress far upcoming asteroids (`> 240 m`) across the solar disc outside Asteroid Stretches.
- **Material Craft, Black Hole Breathing Room & Olive-Free Finale (`R6`–`R10` / `US5`, `US6`)**: Add Nyquist-faded `aaLine` + `detailKeep` (`95–310 m`) on diagonal track engraving, reshape lateral edge brackets into sleek low-profile dark titanium-graphite aerodynamic fins sampling `tNebulaCube`, and deepen smoked-glass opacity under mega-rings; soften cool dome nebulae into multi-scale `softFbm` veils (`65%–70%` velvet-black void), enforce `latDist >= rxScale + 28.0` cloud-track clearance, and add `22 m` soft raymarch depth feather + bilateral depth-aware blur/upsample using existing `sceneTarget.depthTexture`; upgrade ice crystals to elongated translucent hexagonal bipyramidal prisms and close volcanic asteroids (`< 120 m`) to narrow dual-ridge two-stage crimson/amber-white fissures; align Black Hole peak with banked-flight breathers in a balanced `30°–38°` thirds frame with `>= 18°` asteroid clearance (`anchor ± 6 s`); and eliminate olive-green cool-down casts via cerulean-aqua/champagne-pearl stops (`G <= max(R, B) + 0.035`) + calm-ending `starHeat` cool-down ramp.

## Technical Context

**Language/Version**: TypeScript 7.0 (strict mode, client Vite bundle + Node.js `>= 24` native type stripping for tests/server)  
**Primary Dependencies**: Three.js `0.187` (WebGL 2, GLSL ES 3.00), React `19.3`, Vite `8.3` — **zero new dependencies**  
**Storage**: N/A (zero music persistence; existing browser-local IndexedDB audio-byte cache untouched)  
**Testing**: Node.js built-in test runner (`node --test` via `npm test`, targeted `node --test tests/solar-loom.test.ts`), plus `npm run typecheck` (client + server tsconfigs) and `npm run build`  
**Target Platform**: Modern WebGL 2 desktop and mobile browsers (`1080p` @ `60 FPS`)  
**Project Type**: Client-side procedural 3D audiovisual web application (scenario-isolated update inside `src/scenarios/solar-loom/`)  
**Performance Goals**: Sustain `60 FPS` at `1080p` (`~45` draw calls, zero new render targets or passes, zero per-frame JS allocations)  
**Constraints**: Stateless arbitrary-time `t` reconstruction; byte-derived deterministic seeding with `stableSongSeed: true` (ADR 0013); strict isolation from `Voxel Dreamscape`, `Synthwave Dimension`, `src/world/`, `src/audio/`, and `server/`; GLSL ES 3.00 NaN-safe idioms (`safeNormalize`, pre-discard derivatives); complete GPU resource disposal on exit; `>= 6.0 m` camera clearance cylinder  
**Scale/Scope**: 8 existing TypeScript modules inside `src/scenarios/solar-loom/` (`logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `shaders.ts`, `post.ts`, `scene.ts`), `tests/solar-loom.test.ts`, and official `docs/` (`PRODUCT_SPEC.md`, `TECHNICAL_ARCHITECTURE.md`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Pre-Design Status | Post-Design Status | Verification Notes |
| :--- | :---: | :---: | :--- |
| **I. World-First Musical Experience** | PASS | PASS | Automatic self-driving orbital journey; zero user-facing DSP/transport controls added; bounded local look preserved; Comet and Black Hole remain secondary non-protagonist celestial elements. |
| **II. Strict Client-Side Processing & Ephemeral Boundary** | PASS | PASS | `server/` and audio acquisition pipeline are `100%` untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `solarLoomLogic.version: 10 -> 11` with `stableSongSeed: true` (ADR 0013); `CometFlightSpec`, beat-locked tunnel rings, corridor schedule, Black Hole clearance, and all shader evaluations are pure functions of `(worldSeed, timeline, t)`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Pure Worker/Node modules (`logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`) remain DOM/Three.js-free; sibling scenarios (`voxel`, `synthwave`) and shared `src/world/` / `src/audio/` remain `100%` untouched. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistent music data, catalogs, or caches added. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Pure TypeScript + Three.js `0.187` + WebGL 2 + GLSL ES 3.00; zero new npm packages, zero post-processing libraries, zero extra render targets or passes. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Automated Node invariant tests extended in `tests/solar-loom.test.ts` covering `SC-001`–`SC-007` (out-of-order reconstruction, comet angular steps & exits, ring beat accuracy & cadence, parity, Black Hole clearance, olive-free thermal bridge, ADR 0013); single Web Worker unchanged; GPU disposal preserved. |
| **Technology, Graphics & Versioning Guardrails** | PASS | PASS | All shader/WebGL 2 features verified against Three.js `0.187` and GLSL ES 3.00; `scenarioVersion` bumped `10 -> 11`; official `docs/` synchronized; zero private reference disclosures in any committed artifact. |

**Gate Result**: **PASS** (0 violations; Complexity Tracking not required).

## Project Structure

### Documentation (this feature)

```text
specs/011-solar-loom-v11-polish/
├── spec.md                                 # v11 specification (FR-001..FR-011, SC-001..SC-007)
├── plan.md                                 # This file (/speckit-plan output)
├── research.md                             # Phase 0 code-verified decisions R1..R10
├── data-model.md                           # Phase 1 entities, state transitions & invariants
├── contracts/
│   └── solar-loom-v11-contract.md          # Phase 1 pure-module & shader/scene contracts
├── quickstart.md                           # Phase 1 automated gates & 1080p visual checklist
└── tasks.md                                # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root — strictly scoped files touched by v11)

```text
src/scenarios/solar-loom/
├── logic.ts        # Bump version: 10 -> 11; preserve stableSongSeed: true
├── beats.ts        # R2: 3-frame bass onset smoothing & tighter DP lock (tightness 100 -> 180)
├── analysis.ts     # R1: CometFlightSpec & dual-branch teleport-free evaluateCometFlyby;
│                   # R5: true multi-climax parity post gap-seal, narrowed Comet reserve, horizon-distance introPhysicalStartS;
│                   # R9: BH banked-flight breather coordination & 30°-38° compositional placement;
│                   # R10: calm-ending starHeat cool-down damping envelope
├── path.ts         # R5: tightened corkscrew star orbit (cRad <= 0.46, minAllowedY = -0.52)
├── geometry.ts     # R2: TUNNEL_EXIT_LEAD_S = 0.0, 36-angle exact-profile solver, 1x/2x/4x subdivision + 0.5x fill;
│                   # R3: 20° 3-point spire solar clearance; R4: baked aTangent & FAR_RIBBON_SAMPLES = 32;
│                   # R5: canyonPillars introPhysicalStartS gate; R7: latDist >= rxScale + 28.0 cloud clearance;
│                   # R8: elongated prismatic crystal scaling; R9: >= 18° BH peak asteroid clearance
├── shaders.ts      # R1: transparent cometCoreMat fade; R3: 1.85-2.85x spire corona fade, tNebulaCube haze, 780-1380m fade, FAR vSpireMeta;
│                   # R4: unified 260-900m ring profile/far dissolve, TORUS solar fade, aTangent matched ribbon cross-fade & spear-free dissolve;
│                   # R5: far upcoming asteroid solar-disc suppression; R6: Nyquist aaLine, detailKeep engraving, dark tNebulaCube fins, smoked glass;
│                   # R7: multi-scale softFbm cool dome nebula & 22m soft cloud depth feather;
│                   # R8: translucent sapphire prism crystals & narrow two-stage ridge-crevice lava fissures;
│                   # R9: uBhDir asteroid clearance; R10: olive-free cerulean-aqua -> champagne-pearl palette stops
├── post.ts         # R7: bind existing sceneTarget.depthTexture to NEBULA_BLUR_FRAG & FINAL_FRAG for bilateral depth-aware blur/upsample
└── scene.ts        # R1: CometFlightSpec wiring, transparent cometCoreMat, relative-velocity tail;
                    # R3/R4/R5/R9: spire depthWrite:false + tNebulaCube, transparent torusMat, farRibbonMat depthWrite:false, uAsteroidZoneBlend, uBhDir;
                    # R6: sleek low-profile swept buildBracketGeometry; R8: hexagonal bipyramidal buildCrystalShardGeometry + transparent crysMat;
                    # R10: synchronized olive-free evalStarColors

tests/
└── solar-loom.test.ts  # Automated v11 contract, invariant, ADR 0013, and shader regression tests

docs/
├── PRODUCT_SPEC.md            # Synchronize Solar Loom summary to version: 11
└── TECHNICAL_ARCHITECTURE.md  # Synchronize Solar Loom version & Section 9.2 to version: 11
```

**Structure Decision**: Reuse the existing single-scenario modular architecture under `src/scenarios/solar-loom/` preserving strict separation between Worker/Node-safe pure logic (`logic.ts`, `beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`) and main-thread Three.js/GLSL rendering (`shaders.ts`, `post.ts`, `scene.ts`). Zero new source files, zero shared-infrastructure edits, and zero modifications to sibling scenarios (`src/scenarios/voxel/`, `src/scenarios/synthwave/`).

## Implementation Phases Overview

1. **Versioning & Beat/Ring Synchronization (`logic.ts`, `beats.ts`, `geometry.ts` — `R2`)**:
   - Bump `solarLoomLogic.version` (`10 -> 11`), smooth bass beat onsets & tighten DP lock in `beats.ts`, set `TUNNEL_EXIT_LEAD_S = 0.0`, upgrade `isRingVisibleInFrustumAt` / `solveDistanceForExitTime`, and implement clean `1×`/`2×`/`4×` musical subdivision locking + `0.5×` half-beat gap fills.
2. **Natural Multi-Phase Comet Progression (`analysis.ts`, `scene.ts`, `shaders.ts` — `R1`)**:
   - Implement deterministic `CometFlightSpec` (`entrySide`, frozen `exitMode`, fixed-side `avoidDir`, `overtakeLatM`), `C²` off-screen entry, continuous central drift, `>= 18°` fixed-side geodesic star clearance (`<= 4.0° / 0.1 s`), dual-branch exits (`> 2,000 m` deep-space fade vs. opposite-side `>= 120 m` lateral pass to `< -600 m` behind camera), stateless relative-velocity tail orientation, and transparent `cometCoreMat`.
3. **Corridor Choreography, Corkscrew Framing, Black Hole Staging & Calm Finale (`analysis.ts`, `path.ts`, `geometry.ts`, `scene.ts`, `shaders.ts` — `R5`, `R9`, `R10`)**:
   - Fix multi-climax parity balancing post gap-sealing, tighten Comet corridor reserve (`[anchor - 5.0, anchor + 4.5]`, `<= 14 s` trailing open gap), gate `canyonPillars` and anchor `introPhysicalStartS` to horizon distance (`+720 m`), tighten corkscrew star orbit (`cRad <= 0.46`, floor `-0.52`), coordinate Black Hole peak with banked-flight breathers in `30°–38°` thirds framing + `>= 18°` asteroid clearance (`anchor ± 6 s`), add calm-ending `starHeat` cool-down envelope, and update `SOLAR_PALETTE_GLSL` / `evalStarColors` to olive-free stops (`G <= max(R, B) + 0.035`).
4. **Solar Corona Clearance & Artifact-Free Horizon Dissolution (`geometry.ts`, `shaders.ts`, `scene.ts` — `R3`, `R4`, `R5`)**:
   - Expand conduit solar clearance (`1.85–2.85 * uStarRadiusRad`, `depthWrite: false`, `20°` 3-point check), add `tNebulaCube` atmospheric haze + `780–1,380 m` fade + `FAR_SPIRE_FRAG` `vSpireMeta` detail; unify `RING_FRAG` / `FAR_RING_FRAG` profile & `900 m` dissolve (`[420, 520] m` handover); add `TORUS_FRAG` solar fade & `ASTEROID_FRAG` upcoming-zone solar suppression; bake ribbon `aTangent`, raise `FAR_RIBBON_SAMPLES = 32`, match near/far `railFade`, cross-fade smoothly over `[520, 640] m`, and apply monotonic arc-length dissolve + distance-attenuated specular.
5. **Material Craft, Aerodynamic Fins & Pixel-Free Nebulae (`geometry.ts`, `shaders.ts`, `post.ts`, `scene.ts` — `R6`, `R7`, `R8`)**:
   - Add Nyquist-faded `aaLine` + `detailKeep` (`95–310 m`) engraving fade, sleek low-profile `buildBracketGeometry` fins + dark `tNebulaCube` `HARDWARE_FRAG`, and elevated smoked-glass deck opacity; upgrade `NEBULA_BAKE_FRAG` to multi-scale `softFbm` veils (`65%–70%` void), enforce `latDist >= rxScale + 28.0` cloud clearance, add `22 m` soft depth feather in `CANYON_PILLAR_FRAG`, and wire bilateral depth-aware `NEBULA_BLUR_FRAG` + `FINAL_FRAG` in `post.ts`; upgrade crystals to elongated translucent hexagonal prisms and volcanic asteroids to narrow two-stage ridge-crevice fissures.
6. **Automated Invariant Tests & Documentation Synchronization (`tests/solar-loom.test.ts`, `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)**:
   - Extend `tests/solar-loom.test.ts` for all contracts in [solar-loom-v11-contract.md](contracts/solar-loom-v11-contract.md), run `npm run typecheck`, `npm test`, and `npm run build`, and update official `docs/` to `version: 11`.

## Complexity Tracking

No Constitution violations — no exceptions or added architectural complexity required.
