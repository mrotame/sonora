# Implementation Plan: Enhance Scenario Musical Dynamics

**Branch**: `001-enhance-scenario-dynamics` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-enhance-scenario-dynamics/spec.md`

## Summary

Deliver 11 lightweight, deterministic musical-dynamics enhancements across **Synthwave Dimension** and **Voxel Dreamscape** without rewriting either scenario or altering core audio/camera infrastructure:
1. Extract shared pure signal-shaping math into `src/scenarios/dynamics.ts` (mean-centered piecewise intensity normalization, smooth `tanh` S-curve slope saturation, bounded iterative minimum elevation contrast with silence immunity, endpoint-normalized logistic S-curve visual response, deterministic top-quantile climax span selection, and zero-lag valley/buildup detectors).
2. Upgrade **Synthwave Dimension** (`version: 17 -> 18`) with S-curved road slopes, mean-centered normalization, minimum elevation contrast, dynamic vertical FOV (`60°..86°`, neutral `70°` on calm endings/epilogue via `TrackPath.fovAt`), slope-responsive road/mountain/horizon color temperature, instanced luminous geometric climax archways on the top 15%–20% passages (1 draw call), and valley/buildup sky, solar halo, and ember responses.
3. Upgrade **Voxel Dreamscape** (`version: 35 -> 36`) with mean-centered intensity curves, S-curved Nether rail slopes with per-visit minimum elevation contrast, S-curved reactive lighting (`interpret` and `cavePulse`), slope-responsive Nether haze/ambient warmth, voxel-native nether-brick climax archways on the top 20% of each Nether visit (0 extra draw calls, portal-cleared), and Overworld valley/buildup floating cube and portal anticipation responses.

All time/distance-varying visual signals (`roadSlope`, `netherSlope`, `valley`, `buildup`, `archways`) are precomputed deterministically in the Worker and delivered inside near segment descriptors, preserving stateless arbitrary-time reconstruction and keeping `Experience` and `ScenarioLogic` completely scenario-agnostic.

## Technical Context

**Language/Version**: TypeScript 7.0 (`tsconfig.json` for browser/Worker; `tsconfig.server.json` with `erasableSyntaxOnly` for Node `>=24` native type stripping)

**Primary Dependencies**: React 19.3, Vite 8.3, Three.js 0.187 (WebGL 2 + GLSL ES 3.00), zero new runtime or dev dependencies

**Storage**: N/A (ephemeral in-memory / Worker-transferable data only; existing IndexedDB audio-byte cache and `localStorage` volume are untouched)

**Testing**: Node.js built-in test runner (`npm test` → `node --test tests/*.test.ts`), `npm run typecheck`, `npm run build`

**Target Platform**: Modern desktop and mobile browsers supporting WebGL 2, Web Audio API, and Web Workers

**Project Type**: Client-side procedural 3D web application (React UI shell + direct Three.js renderer + single dedicated Web Worker)

**Performance Goals**: 60 FPS at 1080p across desktop and mobile devices (`+1` total draw call in Synthwave for instanced archways; `+0` draw calls in Voxel Dreamscape; `< 10 ms` extra Worker path precomputation for a 10-minute track)

**Constraints**:
- Strict client-side processing; zero backend changes
- 100% deterministic from `(audioIdentity, scenarioId, scenarioVersion, generationVersion)` with stateless arbitrary-time reconstruction
- No `Math.random()`, no per-frame simulation drift for new signals, no user-facing controls, no camera route/look-limit changes
- Version bumps required: `synthwaveLogic.version` (`17 -> 18`), `voxelLogic.version` (`35 -> 36`)

**Scale/Scope**: 1 new pure utility module (`src/scenarios/dynamics.ts`), targeted edits to 9 existing scenario modules (`synthwave/{path,logic,scene}.ts`, `voxel/{path,schedule,nether,cavePulse,logic,scene}.ts`), and comprehensive unit tests in `tests/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-Design Status | Post-Design Verification |
|---|---|---|
| **I. World-First Musical Experience** | PASS | All 11 enhancements sculpt terrain, architecture, lighting, haze, sky, and particles automatically. Zero new user-facing controls; camera stays strictly straight-line forward with unchanged look limits (`±65°` yaw, `+55°/-30°` pitch, slow recentering) and level Voxel view (`pathTilt = 0`). |
| **II. Strict Client-Side Processing** | PASS | Zero changes to `server/` or audio acquisition. All new computation runs client-side in the existing Web Worker and Three.js main-thread renderers. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | Audio identity (`SHA-256` of delivered bytes) and silence preservation are untouched. No `Math.random()`. All new path tables, climax archways, slope temperatures, and valley/buildup signals are pure functions of `(Timeline, worldSeed)` and evaluated statelessly by `t` or `distance`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | Shared pure math is promoted to `src/scenarios/dynamics.ts` only because both concrete scenarios require it; it has zero scenario-specific or Three.js/DOM knowledge. Scenarios never import from each other. `Experience`, `Timeline`, `SegmentManager`, and `ScenarioLogic` stay completely unchanged and scenario-agnostic. |
| **V. Ephemeral Music Data & Privacy** | PASS | Zero new persistence; all path/arc tables are memoized only in ephemeral `WeakMap<Timeline, ...>` instances and discarded when the experience ends. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | Zero new npm dependencies; pure TypeScript + Three.js 0.187 (`InstancedMesh`, `ShaderMaterial`) + GLSL ES 3.00 verified against installed Three.js 0.187. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | Single dedicated Web Worker preserved; all new `Float32Array` segment fields transfer zero-copy via existing `transferablesOf()`. New GPU resources (Synthwave archway `InstancedMesh` geometry & material) are explicitly disposed in `SynthwaveScene.dispose()`. Invariant unit tests added for determinism, seam continuity, silence immunity, FOV range, archway clearance, and valley/buildup signals. |
| **Scenario Versioning & Verification Gates** | PASS | `synthwaveLogic.version` bumps `17 -> 18`; `voxelLogic.version` bumps `35 -> 36`. Mandatory gates (`npm run typecheck`, `npm test`, `npm run build`) documented in `quickstart.md`. |

**Gate Result**: ALL GATES PASS (zero violations).

## Project Structure

### Documentation (this feature)

```text
specs/001-enhance-scenario-dynamics/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/
│   └── dynamics-api.md  # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── scenarios/
│   ├── dynamics.ts              # NEW: pure shared math (normalization, S-curves, contrast boost, climax, valley/buildup)
│   ├── synthwave/
│   │   ├── path.ts              # UPDATE: mean-centered intensity, S-curve slope, min contrast, dynamic FOV, climax & arc signals
│   │   ├── logic.ts             # UPDATE: version 18, S-curved interpret, segment roadSlope/valley/buildup/archways
│   │   └── scene.ts             # UPDATE: slope color temperature, valley/buildup sky & embers, instanced climax archways
│   └── voxel/
│       ├── path.ts              # UPDATE: mean-centered curves, S-curve Nether slope, per-visit min contrast, arc signals
│       ├── schedule.ts          # UPDATE: per-visit Nether climax span selection (top 20%)
│       ├── nether.ts            # UPDATE: voxel nether-brick climax archways with portal clearance
│       ├── cavePulse.ts         # UPDATE: S-curve response on band pulses
│       ├── logic.ts             # UPDATE: version 36, S-curved interpret, segment netherSlope/valley/buildup, archway hook
│       └── scene.ts             # UPDATE: slope-responsive Nether haze/ambient, valley/buildup floating cubes & portal glow

tests/
├── dynamics.test.ts             # NEW: unit tests for shared dynamics math invariants (determinism, silence, S-curves, climax, valleys)
├── world.test.ts                # UPDATE: Synthwave path S-curve, min contrast, dynamic FOV, climax archways, valley/buildup, seam tests
└── voxel.test.ts                # UPDATE: Voxel mean-centered curves, Nether S-curve slope, climax archway clearance, valley/buildup tests
```

**Structure Decision**: Keep Sonora's existing single-project frontend + Worker layout intact. Add one pure scenario-utility module (`src/scenarios/dynamics.ts`) shared by both scenarios without creating cross-scenario imports or modifying `src/experience/`, `src/audio/`, `src/world/`, or `server/`.

## Complexity Tracking

No Constitution Check violations — no entries required.
