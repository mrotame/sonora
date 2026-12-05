# Implementation Plan: The Solar Loom — Free Orbital Motion, Beat-Synced Floating Rings, Asteroid Realism & Spaced Celestial Galaxies (v6)

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/006-solar-loom-visual-polish`) | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/006-solar-loom-visual-polish/spec.md`

---

## Summary

Upgrade **The Solar Loom** (`src/scenarios/solar-loom/`, advancing `version: 5 → 6`) to deliver eight targeted visual, spatial, and musical-synchronization improvements with **zero changes to shared Sonora infrastructure or sibling scenarios** (`Voxel Dreamscape`, `Synthwave Dimension`, `Experience`, `Timeline`, `SegmentManager`, `world.worker.ts`, `post.ts`, `server/`, `package.json`) and **zero new third-party dependencies**:

1. **Free, Unpredictable Music-Shaped Orbital Highway (`FR-012`–`FR-014`):** Replace absolute-origin directional presets, forced periodic `arcSign` center-crossing alternation, rigid `58°/36°` angle ceilings, and global turn-rate rescaling in `path.ts` with a **star-relative FOV-envelope free trajectory generator** (exploring steep climbs, deep dives, and wide left/right sweeps across intense and calm non-silent passages alike, settling level only on silence/epilogue), paired with a **localized window-masked comfort limiter** (`ω_turn <= 20°/s`, `α_turn <= 35°/s²`, preserving `ω_roll <= 60°/s`, `α_roll <= 60°/s²`) and a **localized `>= 50%` living-star frustum safeguard** (`SOLAR_LOOM_STAR_REF_ASPECT = 1.58`, `100%` of timestamps including `360°` corkscrew rolls).
2. **Abundant (`>= 10`) Beat-Synchronized Floating Off-Track Rings & Isolated Beat Detection (`FR-008`–`FR-011`):** Introduce a strictly scenario-isolated pure beat tracker in `src/scenarios/solar-loom/beats.ts` (zero imports from or modifications to `src/scenarios/voxel/`). Redesign floating off-track rings (`obsidianTori`) in `geometry.ts` as a span-owned deterministic generator guaranteeing `12–16` (`>= 10` minimum) non-overlapping floating rings in every Dedicated Ring Stretch across cool, warm, hot/climax, slow, and short tracks (preserving existing `3–5` track-encircling mega-ring portals unchanged). Expand `TORUS_CAPACITY` (`64 → 128`) and upgrade `TORUS_VERT` / `TORUS_FRAG` for unison outward radial expansion (`+12%`, combined radial peak `< 1.18` with rim vibration), crisp resonant standing-wave rim vibration, and beat-locked HDR glow (with smooth organic fallback on beatless ambient tracks and `>= 10 m` clearance at peak expansion).
3. **Physically Plausible Sunlight-Shaded Ice & High-Contrast Dark Matte Fire Asteroids (`FR-005`–`FR-007`):** Preserve `buildCraggyAsteroidGeometry()` and `[1.8..32.0 m]` sizes `100%` untouched while overhauling `ASTEROID_FRAG` (both `< 380 m` and `>= 380 m` LOD) and `FAR_ASTEROID_FRAG`:
   - **Ice:** `dFdx/dFdy` geometric facet normal relief, deep dark shadow-side ambient (`~0.02–0.05`), starlight-tinted `ndotl` diffuse, and strictly sunlight-gated specular & Fresnel rim reflection (zero self-glow aura, zero flat washout).
   - **Fire:** darker low-reflectivity matte charred volcanic stone (`~75%` lower rim wash, cut diffuse/specular reflection) carved by half-density, cluster-masked, razor-sharp ultra-intense HDR molten lava veins (`2.2..6.2` RGB core radiance).
4. **Spaced, Size-Balanced, Off-Screen-Only Background Galaxies (`FR-001`–`FR-004`):** Redesign `buildGalaxyScheduleForPath()` and `resolveGalaxyState()` in `analysis.ts` for chronological staggered depth spawning (`zFar 3.4..4.3` → `zExit <= 0`) that maintains `3–4` visible on-screen spiral galaxies at `100%` of timestamps, enforces center-to-center angular separation `>= 1.4 × (rA + rB) + 6°` across every overlapping pair's full shared lifetime (plus `>= 24°` star & `>= 28°` BH clearance), and defers fade-out strictly until after exact off-screen exit (`isGalaxyInsideScreen(..., 1.90) === false`). Expand `GALAXY_POOL_SIZE` (`6 → 8`) in `scene.ts` and scale luminance/bulge tightness smoothly by `uGalRadiusRad` in `GALAXY_FRAG` so small distant galaxies stay crisp and well below the `1.05` Bloom prefilter while large galaxies remain luminous.

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (strict mode, ESM; Node.js `>= 24` native type stripping for `tests/` and `server/`)  
**Primary Dependencies**: `three` `0.187.0` (`@types/three` `0.187.0`), `react` `19.3.1`, `vite` `8.3.8` — **zero new dependencies**  
**Storage**: N/A (strictly ephemeral client-side in-memory WeakMap memoization; existing IndexedDB audio-byte cache and `localStorage` volume unchanged)  
**Testing**: Node built-in test runner (`npm test` → `node --test tests/*.test.ts`) + TypeScript typecheck (`npm run typecheck`) + production Vite bundle (`npm run build`)  
**Target Platform**: Modern desktop and mobile browsers supporting WebGL 2 + GLSL ES 3.00 + Web Audio API + Web Workers  
**Project Type**: Client-side interactive procedural 3D web application (React UI shell + independent Three.js renderer + 1 dedicated Web Worker + narrowly scoped Node acquisition backend)  
**Performance Goals**: Sustain `60 FPS` at `1080p` on everyday desktop and mobile GPUs (`0` new render passes, `0` new textures, `1` draw call for all floating rings at `TORUS_CAPACITY = 128`, `+2` tiny 2-triangle galaxy planes at `GALAXY_POOL_SIZE = 8`, `0` per-frame allocations in `update()`)  
**Constraints**: Scenario version advance `5 → 6`; byte-derived deterministic seeding (`deriveSeed`/`rand`, zero `Math.random()`); stateless arbitrary-time `t` reconstruction; strictly zero imports from or edits to sibling scenarios (`src/scenarios/voxel/*`, `src/scenarios/synthwave/*`); Worker-safe pure scenario modules isolated from Three.js/DOM; preserved `buildCraggyAsteroidGeometry()` shape & `[1.8..32.0 m]` sizes; `>= 6.0 m` viewer safety clearance at peak ring expansion; `>= 50%` living-star visibility (`1.58` reference aspect) across `100%` of timestamps; turning comfort bounds `ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`; zero external art assets; full GPU `.dispose()` cleanup  
**Scale/Scope**: Single-scenario upgrade confined to `src/scenarios/solar-loom/*`, `tests/solar-loom.test.ts`, and post-implementation sync of `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-verified after Phase 1 design.*

| Principle / Constraint | Pre-Research Status | Post-Design Status | Verification Notes |
| --- | --- | --- | --- |
| **I. World-First Musical Experience** | PASS | PASS | Acoustic signature drives free multi-directional orbital motion, scenario-local beats drive unison radial/rim vibration & glow on floating rings, thermal curves drive realistic ice & volcanic fire asteroid materials, and galaxies progress across deep space. Zero DSP/transport UI controls added; camera remains automatic forward flight. |
| **II. Strict Client-Side Processing & Acquisition Boundary** | PASS | PASS | `100%` client-side; zero changes to `server/` or audio acquisition. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `solarLoomLogic.version` increments `5 → 6`. Beat detection (`beats.ts`), beat-pulse evaluation (`evaluateFloatingRingBeat`), free orbital path (`path.ts`), span-owned floating rings (`geometry.ts`), and chronological screen-aware galaxy schedule (`analysis.ts`) are `100%` pure, seeded via `deriveSeed`/`rand`, and statelessly reconstructible at any arbitrary timestamp `t`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Strict zero-sharing compliance: `src/scenarios/solar-loom/beats.ts` lives completely inside `solar-loom` with zero imports from `voxel/` or `synthwave/` and zero edits to shared `Timeline`, `Experience`, `SegmentManager`, or `world.worker.ts`. Pure Worker/Node modules (`beats.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) remain `100%` DOM/Three-free; Three.js/GLSL remain strictly isolated to `shaders.ts` and `scene.ts`. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistent storage added; beat grid and analysis stay WeakMap-memoized in ephemeral memory only. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Uses exact installed `three@0.187.0` + WebGL 2 + GLSL ES 3.00 features already verified in the scenario (`TorusGeometry`, `InstancedMesh`, `ShaderMaterial`, `dFdx`/`dFdy`). Zero new npm packages or external post-processing libraries; `post.ts` stays completely untouched. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Pure Node test invariants (`INV-01`–`INV-13` in `tests/solar-loom.test.ts`) verify free orbital exploration, `<= 20°/s` & `<= 35°/s²` limits, `100%` `>= 50%` star framing, isolated beat tracking + beatless fallback, `>= 10` floating rings per `rings` span + clearance, `3–4` visible staggered galaxies with `>= 1.4*(rA+rB)+6°` separation and zero on-screen fade-out, and version `6` determinism. All GPU objects explicitly released in `dispose()`. |
| **Version-Verified Graphics & Performance Policy** | PASS | PASS | Verified against `three@0.187.0` and WebGL 2 / GLSL ES 3.00. Single-draw instanced tori (`128`), `8` tiny celestial galaxy planes (`16` tris total), and zero extra post-processing passes protect `60 FPS @ 1080p` on desktop and mobile. |
| **Mandatory Gates & Non-Disclosure** | PASS | PASS | `npm run typecheck`, `npm test`, and `npm run build` mandated before completion; zero private local-reference names or paths in any committed artifact. |

**Gate Verdict:** **ALL GATES PASS (Zero Violations)** — no Complexity Tracking exceptions required.

---

## Project Structure

### Documentation (this feature)

```text
specs/006-solar-loom-visual-polish/
├── plan.md                        # This file (/speckit-plan output)
├── research.md                    # Phase 0 architectural & math decisions
├── data-model.md                  # Phase 1 entity, TypedArray, lifecycle & invariant specs
├── quickstart.md                  # Phase 1 automated gates & live GPU verification checklist
├── contracts/
│   └── scenario-interfaces.md     # Phase 1 module exports, shader uniforms & pool contracts
├── checklists/
│   └── requirements.md            # Spec quality checklist (16/16 passing)
└── tasks.md                       # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
src/
└── scenarios/
    └── solar-loom/
        ├── beats.ts               # NEW: strictly scenario-isolated deterministic beat tracker (60–180 BPM
        │                          #      autocorrelation + DP) & stateless evaluateFloatingRingBeat() evaluator
        ├── analysis.ts            # MODIFY: integrate SolarLoomBeatGrid on SolarLoomAnalysis; chronological
        │                          #         staggered galaxy scheduler guaranteeing 3–4 on-screen galaxies,
        │                          #         pairwise sep >= 1.4*(rA+rB)+6°, and exact off-screen-only fade-out
        │                          #         (offScreenS, angularSeparationRad, isGalaxyInsideScreen)
        ├── path.ts                # MODIFY: free star-relative FOV-envelope orbital motion across intense & calm
        │                          #         non-silent passages (lift MAX_YAW 80° / MAX_PITCH 72°, remove forced
        │                          #         arcSign flip & global turn scaling), localized comfort limiter
        │                          #         (<= 20°/s, <= 35°/s²), localized >= 50% star framing safeguard
        ├── geometry.ts            # MODIFY: span-owned computeFloatingToriPlacements() guaranteeing >= 10
        │                          #         (12–16 nominal) non-overlapping floating off-track rings per rings span
        │                          #         across all regimes/speeds with safe track/portal clearance; preserve
        │                          #         megaRings portals (3–5) and asteroid shapes/sizes untouched
        ├── logic.ts               # MODIFY: bump solarLoomLogic.version 5 -> 6 (keep interpret() isolated)
        ├── shaders.ts             # MODIFY: size-scaled luminance GALAXY_FRAG (prevent small-galaxy whiteout);
        │                          #         physically sunlit faceted shadow-rich ice & dark matte sparse-intense
        │                          #         fire across ASTEROID_FRAG (< 380 m & >= 380 m LOD) + FAR_ASTEROID_FRAG;
        │                          #         unison radial pulse + resonant rim vibration + beat glow in TORUS_VERT/FRAG
        └── scene.ts               # MODIFY: GALAXY_POOL_SIZE 6 -> 8, TORUS_CAPACITY 64 -> 128, wire
                                   #         uRingBeatPulse / uRingBeatAge / uAccentColor on torusMat from
                                   #         evaluateFloatingRingBeat() statelessly at trackTime; verify dispose()

tests/
└── solar-loom.test.ts             # MODIFY: update version 5 -> 6 and turning bounds (20°/s, 35°/s²);
                                   #         add v6 invariant tests INV-09 through INV-13

docs/
├── PRODUCT_SPEC.md                # POST-IMPL SYNC: update The Solar Loom entry to version 6 (preserve status tags)
└── TECHNICAL_ARCHITECTURE.md      # POST-IMPL SYNC: document Solar Loom v6 beats.ts, free path, floating rings,
                                   #                 asteroid realism, and spaced screen-aware galaxies
```

**Unchanged / Strictly Out of Scope:**
- `src/scenarios/solar-loom/post.ts` and `src/scenarios/solar-loom/noiseVolume.ts` (reused as-is)
- `src/scenarios/voxel/*`, `src/scenarios/synthwave/*` (zero cross-scenario edits or imports)
- `src/scenarios/types.ts`, `src/experience/*`, `src/world/*`, `src/audio/*`, `server/*`, `package.json`

**Structure Decision**: Confine all new and modified runtime logic strictly inside `src/scenarios/solar-loom/` (adding only one pure scenario-local module `beats.ts` to keep rhythm analysis modular and isolated from `analysis.ts` and `voxel/beats.ts`), accompanied by pure invariant tests in `tests/solar-loom.test.ts` and post-implementation documentation sync in `docs/`.

---

## Phased Implementation Strategy (Preview for `/speckit-tasks`)

1. **Milestone 1 — Scenario-Isolated Beat Detection & Abundant Floating Rings (`beats.ts`, `analysis.ts`, `geometry.ts`, `logic.ts`):** Implement `src/scenarios/solar-loom/beats.ts`, wire `beats` into `SolarLoomAnalysis`, implement span-owned `>= 10` `computeFloatingToriPlacements()` in `geometry.ts` (preserving portals & clearance), bump `version: 6` in `logic.ts`, and verify `INV-10` & `INV-11`.
2. **Milestone 2 — Free, Unpredictable Orbital Highway With Local Comfort Limiter (`path.ts`):** Implement star-relative FOV-envelope free trajectories (including calm non-silent passages), localized `<= 20°/s` & `<= 35°/s²` comfort limiting, localized `>= 50%` living-star frustum safeguard, and verify `INV-01`, `INV-02`, & `INV-09`.
3. **Milestone 3 — Spaced, Screen-Aware Background Galaxies (`analysis.ts`):** Implement `angularSeparationRad()`, `isGalaxyInsideScreen()`, and the chronological staggered `buildGalaxyScheduleForPath()` + off-screen-only `resolveGalaxyState()`, and verify `INV-07` & `INV-12`.
4. **Milestone 4 — Shaders & Three.js Scene Integration (`shaders.ts`, `scene.ts`):** Upgrade `TORUS_VERT`/`TORUS_FRAG` (unison radial expansion + resonant rim vibration + beat HDR glow, `TORUS_CAPACITY = 128`), `GALAXY_FRAG` (size-scaled luminance, `GALAXY_POOL_SIZE = 8`), and `ASTEROID_FRAG` + `FAR_ASTEROID_FRAG` (physically sunlit faceted shadowed ice & dark matte sparse-intense lava veins across all 3 LOD tiers), verifying `.dispose()` completeness.
5. **Milestone 5 — Full Verification & Documentation Sync (`tests/solar-loom.test.ts`, `docs/`):** Run `npm run typecheck`, `npm test`, and `npm run build` (`INV-01`–`INV-13` + zero sibling-scenario regressions), update `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`, and complete the GPU checklist in [quickstart.md](./quickstart.md).

---

## Complexity Tracking

*No Constitution Check violations exist — this table is intentionally empty.*
