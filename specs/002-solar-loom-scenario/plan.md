# Implementation Plan: The Solar Loom (`solar-loom` v1)

**Branch**: `002-solar-loom-scenario` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md) | **Brief**: [docs/briefs/solar-loom.md](../../docs/briefs/solar-loom.md)

**Input**: Feature specification from `specs/002-solar-loom-scenario/spec.md` and authoritative scenario brief `docs/briefs/solar-loom.md` (V3).

---

## Summary

Implement **The Solar Loom** (`solar-loom`, `version: 1`) as Sonora's official third procedural 3D visual scenario (replacing the provisional `Cybernetic Corridor` placeholder in `docs/PRODUCT_SPEC.md`). The scenario delivers an open 360° × 360° orbital flight along a 12-direction bounded 3D spline with twist-free parallel-transport orientation (*Bishop Frame*), smooth `360°` corkscrew rolls in sustained climaxes, a fixed deep-space living Star (`G1`, visible within `<= 42°` for `>= 70%` of the track) gliding along a continuous emotional **Luminous Blue → Golden-Amber → Vivid Crimson Red Giant** intensity gradient capped by real track energy, a hybrid Quantum Ribbon (`G2`) ↔ Magnetic Induction Rings (`G3`, centered on camera eye trajectory) track, 2 deterministic acoustic macro-events per song (`G4`–`G6`, `G8`-rift), world-space 3D parallax crystal dust (`G7`), and a 5-stage HDR post-processing pipeline (`SolarPost`) with automatic WebGL 2 fallback.

To support full 3D orbital orientation, local-space free-look, real unnormalized track peak intensity, and clean global celestial evaluation without breaking existing scenarios, this plan includes **three minimal, strictly backward-compatible shared contract extensions**:
1. Optional `TrackPath.poseAt?(t): PathPose` (`src/scenarios/types.ts`) + local-frame look composition in `Experience.updateCamera()` (`src/experience/controller/experience.ts`).
2. Optional scalar `TimelineData.peakEnergyRms?: number` exposed by `src/audio/analysis/analyze.ts` (reusing the 98th-percentile RMS `ref` already computed before normalization) and copied by `src/world/generation/world.worker.ts`.
3. Optional `ScenarioScene.attach?(ctx: ScenarioSceneContext)` (`src/scenarios/types.ts`) invoked once in `Experience` constructor.

Existing scenarios (`synthwave` v18 and `voxel-dreamscape` v36) and `SpeedGraph` (`src/experience/hud/speedGraph.ts`) remain completely untouched and 100% regression-free.

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (ES modules, strict mode), GLSL ES 3.00 shaders, Node.js `>=24`  
**Primary Dependencies**: Three.js `0.187.0` (`@types/three@^0.187.0`, direct Three.js — no React Three Fiber), React `19.3.1` (home UI only), Vite `8.3.8`  
**Storage**: N/A (100% ephemeral in-memory execution; existing client IndexedDB audio cache untouched)  
**Testing**: Native Node test runner (`npm test` → `node --test tests/*.test.ts`), `npm run typecheck`, `npm run build`, plus real-browser Look-Dev verification  
**Target Platform**: Modern desktop & mobile browsers with WebGL 2 (graceful fallback when `EXT_color_buffer_float` / `EXT_color_buffer_half_float` is absent)  
**Project Type**: Client-side procedural 3D web application (main thread renderer + 1 dedicated Web Worker for analysis and segment generation)  
**Performance Goals**: `60 FPS` at `1080p` on desktop and mobile; `<= 32` total draw calls per frame; `< 1.5 ms` volumetric pass budget on integrated/mobile GPUs; zero per-frame object allocations in `update()`/`render()`  
**Constraints**: 100% client-side; bit-exact determinism from SHA-256 of delivered audio bytes; 100% stateless arbitrary-time reconstruction; pure Three.js-free/DOM-free `logic.ts`/`path.ts`/`analysis.ts`/`geometry.ts`; zero cross-scenario imports; `6.0 m` unobstructed camera safety cylinder  
**Scale/Scope**: 1 new complete S-Tier scenario (`src/scenarios/solar-loom/`), 3 backward-compatible shared hooks, home-screen art (`src/home/scenarioArt.tsx`), comprehensive invariant test suite (`tests/solar-loom.test.ts`), and documentation updates (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)

---

## Constitution Check

*GATE: Evaluated before Phase 0 and re-checked post Phase 1 design.*

| Principle | Gate Status | Compliance Verification |
| :--- | :---: | :--- |
| **I. World-First Musical Experience** | **PASS** | Pure 3D orbital cosmos with dynamic emotional star lighting; zero spectrum bars, zero user DSP/generation/transport controls (only global volume); bounded local free-look with recentering. |
| **II. Strict Client-Side Processing & Ephemeral Acquisition Boundary** | **PASS** | Analysis (`analyze.ts`), pre-analysis/segment generation (dedicated Web Worker), and WebGL 2 rendering run 100% client-side. Zero backend changes. |
| **III. Deterministic World Identity & Stateless Reconstruction** | **PASS** | Uses `deriveSeed`, `createRng`, `rand`, `rand2` (`src/world/identity/seed.ts`) with zero `Math.random()`. All large-surface curves (`section`, `mood`, `starHeat`) use zero-lag `blur2`; transient ring flash (`M9`) uses a precomputed deterministic causal decay envelope (`WeakMap<Timeline>`) sampled purely by `t` (zero per-frame EMA state). Audio silence is never trimmed. |
| **IV. Modular Scenario & Renderer Isolation** | **PASS** | `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts` are 100% pure TypeScript (zero `three` or DOM imports) and run in the Web Worker and Node tests; `peakEnergyRms` is a generic acoustic scalar already computed in `analyze.ts`; zero cross-scenario imports (`synthwave/`/`voxel/`); `scene.ts`, `shaders.ts`, `post.ts` own all Three.js objects and full `dispose()`. |
| **V. Ephemeral Music Data & Privacy Discipline** | **PASS** | Zero persistence of music catalogs, playback history, source URLs, audio hashes, PCM buffers, or `SolarLoomAnalysis` (ephemeral `WeakMap<Timeline>` in RAM only); existing browser-local IndexedDB audio cache untouched. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | **PASS** | Zero new npm dependencies added. Uses installed Three.js `0.187.0` + WebGL 2 + GLSL ES 3.00 + native `node --test`. |
| **VII. Invariant-Driven Testing & Execution Discipline** | **PASS** | Mandatory `tests/solar-loom.test.ts` & `tests/analyze.test.ts` invariants, single dedicated Web Worker, explicit GPU resource `dispose()`, explicit GPU budget (`<= 32` draw calls, `60 FPS @ 1080p`, `HalfFloatType` → `UnsignedByteType` fallback, zero per-frame allocations), and mandatory `typecheck`/`test`/`build` + Look-Dev gates. |
| **Versioning & Local Supplementary References** | **PASS** | `id: 'solar-loom'`, `version: 1` (`create`). All artifacts sanitized strictly into Sonora's native vocabulary with zero mention of private local reference files, paths, or proprietary terms. |

---

## Project Structure

### Documentation (this feature)

```text
specs/002-solar-loom-scenario/
├── spec.md                              # Feature specification (/speckit-specify)
├── checklists/
│   └── requirements.md                  # Spec quality validation checklist
├── plan.md                              # This file (/speckit-plan)
├── research.md                          # Phase 0 technical research & mitigations
├── data-model.md                        # Phase 1 data structures, seeds, and R1–R14 math
├── contracts/
│   └── scenario-interfaces.md           # Phase 1 shared & internal module contracts
├── quickstart.md                        # Phase 1 validation, Look-Dev & S-Tier checklist
└── tasks.md                             # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
src/
├── audio/
│   ├── analysis/
│   │   └── analyze.ts                   # [EXTEND] Expose optional scalar peakEnergyRms (98th-percentile RMS already computed)
│   └── intelligence/
│       └── timeline.ts                  # [EXTEND] Optional peakEnergyRms?: number on TimelineData
├── experience/
│   └── controller/
│       └── experience.ts                # [EXTEND] Compose poseAt?(t) + localLookQuat; call scene.attach?(ctx)
├── world/
│   └── generation/
│       └── world.worker.ts              # [EXTEND] Copy optional peakEnergyRms scalar alongside tracks
├── home/
│   └── scenarioArt.tsx                  # [EXTEND] Add 'solar-loom' SVG icon and backdrop
├── scenarios/
│   ├── types.ts                         # [EXTEND] Add PathPose, TrackPath.poseAt?, ScenarioSceneContext, ScenarioScene.attach?
│   ├── logics.ts                        # [EXTEND] Register solarLoomLogic for Web Worker
│   ├── registry.ts                      # [EXTEND] Register 'The Solar Loom' (SolarLoomScene)
│   └── solar-loom/                      # [NEW] Complete isolated scenario module
│       ├── analysis.ts                  # Pure: WeakMap<Timeline> pre-analysis (M1–M14, intensityCeiling, starHeat gradient, macro-events, flux envelope, mode schedule)
│       ├── path.ts                      # Pure: 12-direction 3D C² spline, Bishop Frame, roll/bank profiles, angular comfort clamps, >=70% fixed-star visibility, TrackPath + poseAt
│       ├── geometry.ts                  # Pure: Worker-safe Ribbon mesh extrusion (G2), eye-centered Ring transforms (G3), Asteroid placements (G4)
│       ├── logic.ts                     # Pure: ScenarioLogic<SolarLoomParams, SolarLoomSegment> (version: 1, interpret, generateSegment)
│       ├── shaders.ts                   # GLSL ES 3.00 shaders for G1–G8 (convection, Blue→Gold→Vivid Red star gradient, fwidth ribbon, titanium rings, obsidian shards, Kerr disk, comet, dust, 360° sky)
│       ├── post.ts                      # SolarPost 5-stage HDR pipeline (MSAA sceneTarget, 1/4-res corona, 3-level bloom, conditional Kerr lens, ACES + IGN)
│       └── scene.ts                     # Three.js ScenarioScene: G1–G8 pools/meshes, attach(), update(), render(), full dispose()
tests/
└── solar-loom.test.ts                   # [NEW] Mandatory invariant suite (determinism, vestibular caps, >=70% fixed-star visibility, clearance, starHeat gradient, statelessness, silence, contrast, isolation)
docs/
├── PRODUCT_SPEC.md                      # [UPDATE] Promote The Solar Loom as official 3rd scenario (replacing provisional Cybernetic Corridor)
└── TECHNICAL_ARCHITECTURE.md            # [UPDATE] Document optional TrackPath.poseAt?, ScenarioScene.attach?, and TimelineData.peakEnergyRms
```

**Structure Decision**: Extends Sonora's established single-project modular layout with a clean, self-contained `src/scenarios/solar-loom/` directory separating pure Worker/Node modules (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) from Three.js GPU modules (`shaders.ts`, `post.ts`, `scene.ts`), mirroring the proven separation of `src/scenarios/voxel/`.

---

## GPU & Memory Budget + `very_high` Visual Milestones

* **Streaming Config**: `segmentLength = 120`, `segmentsAhead = 7` (`840 m`), `segmentsBehind = 2` (`240 m`), `viewDistance = 2400`, `farField = undefined` (distal shader fade `560–820 m`).
* **Draw Call Ceiling**: `<= 32` draw calls/frame total:
  * Celestial pass (`depthTest = false`, beyond `820 m` horizon: `G8` sky dome `1` + `G1` star sphere `1` + `G1` coronal arcs `1` + `G5` BH `0–2`) = `3–5` calls
  * Main world pass (`depthTest = true`: `G2` active ribbon segments `<= 10` + `G3` 1 shared `InstancedMesh` + `G4` 1 shared `InstancedMesh` + `G6` comet `0–2` + `G7` 1 `Points`) = `<= 15` calls
  * `SolarPost` passes (`1` volumetric corona + `6` 3-level bloom down/up + `1` final composite/lens/ACES) = `8` calls
  * **Total worst-case**: `~28 <= 32` draw calls/frame.
* **Per-Segment Geometry Budget**:
  * `G2` Quantum Ribbon: `<= 4,200` vertices/segment (`Float32Array`, stride 8: `pos xyz`, `normal xyz`, `uv`; plus `Float32Array` `modeAlpha`, transferable to main thread with zero copy).
  * `G3` Induction Rings: single shared `InstancedMesh` cap `128` (composite geometry ~`480` tris/ring).
  * `G4` Crystalline Asteroids: single shared `InstancedMesh` cap `384` (faceted geometry ~`96` tris/shard, GPU tumbling).
  * `G7` Star Dust: static `2,048` vertices, 0 per-frame CPU updates.
  * `G8` Sky Dome: procedural analytical 360° shader, **0 MB cubemap VRAM**.
* **Zero Per-Frame Allocations**: All `Vector3`, `Matrix4`, `Quaternion`, `Color`, and `Euler` scratch objects are pre-allocated at module/class scope in `experience.ts`, `scene.ts`, and `post.ts`.
* **Complete Resource Disposal**: `removeSegment()` disposes expired `G2` `BufferGeometry` and removes ring/asteroid slot indices; `dispose()` frees all geometries, materials, instanced meshes, and `SolarPost` render targets.
* **2-Milestone Verification Strategy (`very_high`)**:
  1. **Milestone 1 (Base Scene Verified)**: Implement shared extensions, pure `analysis.ts`/`path.ts`/`geometry.ts`/`logic.ts`, full `tests/solar-loom.test.ts` (green), and `scene.ts` rendering directly (`renderer.render`) with all `G1..G8` visible. Verify in browser with **0 WebGL/GLSL/console errors**, smooth 3D flight/roll, local look, and fixed star visible `>= 70%` before activating `SolarPost`.
  2. **Milestone 2 (HDR Post-Processing & Look-Dev)**: Enable `SolarPost` (`render()`), verify volumetric corona, 3-level bloom, conditional Kerr lensing, ACES + IGN dither, `HalfFloatType` → `UnsignedByteType` fallback, `60 FPS @ 1080p` telemetry (`onStats`), 4 portfolio keyframes, calibrate Blue → Gold → Vivid Red Giant `starHeat` gradient on the reference calibration track, and capture real `.webp` backdrop for `src/home/scenarioArt.tsx`.

---

## Domain Rules Enforcement for Downstream Phases (`/speckit-tasks` & `/speckit-implement`)

Downstream task generation (`tasks.md`) and implementation MUST explicitly enforce:
1. **All 6 mandatory test blocks** from `.agents/skills/create-or-update-scenario/references/known-pitfalls-and-tests.md` plus The Solar Loom's specific invariants (angular comfort limits including short-bank `α_roll`, `>= 70%` fixed-star visibility `<= 42°`, Bishop Frame continuity, `6.0 m` eye clearance with centered `G3` rings, stateless `M9` flash, real-intensity `starHeat` gradient, deterministic macro-event selection, zero regression).
2. **All applicable items of the S-Tier Finish Checklist** (`.agents/skills/create-or-update-scenario/references/scenario-references.md`, reproduced in `quickstart.md`) with zero justified waivers needed.
3. **Strict Worker/Node purity** (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts` import zero Three.js/DOM) and **symmetric `G1..G8` group isolation** across `Params`, `interpret()`, and `scene.ts`.

---

## Complexity Tracking

No Constitution violations exist. The 3 backward-compatible shared hooks (`TrackPath.poseAt?`, `TimelineData.peakEnergyRms`, `ScenarioScene.attach?`) are minimal opt-in extensions explicitly approved during specification and justified below for architectural clarity:

| Extension | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| `TrackPath.poseAt?(t)` + local look in `Experience` | True 3D spline + Bishop Frame + 360° roll with intuitive local-space mouse/touch look (`FR-004`–`FR-008`). | Rotating the whole world around a fixed `-Z` camera breaks clean world-space streaming, instancing, and camera position semantics. |
| `TimelineData.peakEnergyRms` in `analyze.ts` | Scaling the Blue → Gold → Vivid Red Giant star gradient ceiling to the track's real acoustic loudness (`FR-013`) so calm/medium songs do not force Red Giant. | `tracks.energy` is P98-normalized to `1.0` per track, erasing absolute loudness differences; exposing the already-computed `ref` scalar adds zero CPU cost and zero extra buffers. |
| `ScenarioScene.attach?(ctx)` | Global celestial bodies (`G1`, `G5`, `G6`, `G8`) read immutable track-wide pre-analysis purely by time `t` (`FR-014`). | Smuggling track-wide curves inside chunk descriptors mixes global celestial state with local segment streaming; putting state in `interpret()` violates Principle III. |
