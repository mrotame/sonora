# Implementation Plan: The Solar Loom — Stationary 3D Deep-Space Galaxies, Calm Intro, Stable Exclusive Landmarks & Artifact-Free Asteroids

**Branch**: `008-solar-loom-cosmic-fixes` (working git branch: `002-solar-loom-scenario`) | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-solar-loom-cosmic-fixes/spec.md` (including `Clarifications Session 2026-12-03`).

---

## Summary

Upgrade **The Solar Loom** (`src/scenarios/solar-loom/`, advancing `solarLoomLogic.version: 7 → 8` with opt-in `stableSongSeed: true`) plus minimal, backward-compatible shared identity support (`src/world/identity/seed.ts`, `src/scenarios/types.ts`, `src/App.tsx`) to resolve all seven visual, spatial, pacing, and consistency defects:

1. **Stationary 3D Deep-Space Galaxies (FR-001, FR-002)**: Anchor every background galaxy at an immovable 3D world-space coordinate `P_gal = (wx, wy, wz)` flanking future highway poses at medium-deep lateral clearance (`3,200–6,200 m`), capping peak apparent scale to `[5.5°, 9.2°]` radius (`~11°–18.4°` diameter, `~35%–45%` smaller than v7) while keeping `3–4` forward-visible staggered galaxies and zero mid-screen fade-outs.
2. **True Volumetric 3D Galaxy Depth & Fixed Orientation (FR-002, FR-003)**: Replace camera-facing 2D galaxy billboards with a fixed 3D world-space disk frame `(diskU, diskV, diskNormal)` (edge-on guarded to `25°–72°` oblique inclination across approach and passage) rendered via 5 front-to-back height slabs + analytic 3D oblate spheroidal bulge + equatorial absorbing dust transmittance in `GALAXY_FRAG` (`1` draw call per galaxy).
3. **Realistic Slow Astronomical Galaxy Spin (FR-004)**: Slow `galaxySpinPhase` by `~20×` (`0.008–0.020 rad/s`, `~0.46°–1.15°/s`, 1 revolution every `5–13 min`), driven solely by slow `mood` with zero percussive surges.
4. **Visually Clear 20-Second Calm Opening (FR-007, FR-008)**: Keep the entire forward horizon visually clear of asteroids, tunnel rings, floating rings, megastructure spires/conduits, and Black Hole/Meteor landmarks throughout `[0, 20.0 s]` on normal-length tracks (`>= 50 s`) by combining a deferred physical start (`introPhysicalStartS ≈ 30–34 s`, scaled on shorter tracks) with a stateless `uIntroReveal = smoothstep(introClearS, introClearS + 2.5, trackTime)` corridor horizon dissolve, and anchoring landmarks strictly after `introClearS + 1.0`.
5. **Version-Independent Song Signature, Exclusive Prod Landmarks, Rare Meteors & Mandatory DEV Dual-Landmark (FR-009, FR-010, FR-011, FR-012)**:
   - Add `createSongSignatureSeed(audioIdentity, scenarioId)` and `createScenarioSeed(id, opts)` in `src/world/identity/seed.ts` with opt-in `stableSongSeed?: boolean` on `ScenarioLogic` (enabled only on `solarLoomLogic`; `Voxel Dreamscape` and `Synthwave Dimension` remain 100% untouched).
   - Remove `worldSeed` tie-breaking, `asteroid-belt`, and `nebula-rift` from landmark competition (keeping `nebulaRift` as an independent subtle atmospheric accent on calm/harmonic tracks).
   - In production mode, emit strictly `1` landmark per non-silent song (`Black Hole XOR Meteor/Comet`) from quantized stable musical metrics calibrated to `~15%–20%` rare Meteor / `~80%–85%` Black Hole.
   - In local development mode (`import.meta.env.DEV === true`), obligatorily emit **both** Black Hole and Meteor/Comet (cleanly separated beyond the calm opening) for testing.
6. **100% Flicker-Free Cratered Asteroid Surfaces (FR-005, FR-006)**: Eliminate the exact `pow(1.0 - max(dot(n, v), 0.0), ...)` → `NaN` and `normalize(l + v)` → `NaN` bugs across all shaders in `shaders.ts`, add analytical pixel-chord crater gradient AA and distance-broadened specular roughness, remove 8-bit `nFine` domain-warp and the `380 m` LOD pop, and add portable `finiteClamp` in `BLOOM_DOWN_FRAG` (`post.ts`).

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (strict ESM with native Node.js `>= 24` type stripping for `tests/`, `server/`, `tools/`)
**Primary Dependencies**: React `19.3.1`, Three.js `0.187.0` (WebGL 2 / GLSL ES 3.00), Vite `8.3.8` — **zero new dependencies**
**Storage**: Ephemeral client-side memory + existing browser-local `sonora-audio-cache` IndexedDB (unchanged)
**Testing**: Node.js built-in `node:test` (`npm test` → `node --test tests/*.test.ts`), `npm run typecheck` (`tsconfig.json` + `tsconfig.server.json`), `npm run build`
**Target Platform**: Modern desktop & mobile browsers supporting WebGL 2 + Web Audio API + Dedicated Web Workers
**Project Type**: Client-side procedural 3D WebGL web application (with untouched auxiliary audio-acquisition server)
**Performance Goals**: Sustained `60 FPS` at `1080p` across desktop and mobile hardware; volumetric 3D galaxy shader `< 0.3 ms` per frame; `0` shading cost for corridor elements during `[0, 20.0 s]` via early discard
**Constraints**: Pure DOM/Three-free scenario logic in Worker & Node; byte-derived determinism (`SHA-256`, zero `Math.random()`); stateless arbitrary-time `t` evaluation; `>= 6.0 m` camera clearance; `>= 50%` Living Star framing (`1.58` aspect); `0` changes to `Voxel Dreamscape`, `Synthwave Dimension`, or `server/`; strict non-disclosure of local private references
**Scale/Scope**: Focused update touching `3` shared identity/wiring files (`seed.ts`, `types.ts`, `App.tsx`), `6` Solar Loom modules (`logic.ts`, `analysis.ts`, `geometry.ts`, `shaders.ts`, `scene.ts`, `post.ts`), `2` test suites (`tests/seed.test.ts`, `tests/solar-loom.test.ts`), and `3` documentation files (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/TECH_STACK.md`)

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Constraint | Pre-Design Status | Post-Design Status | Notes |
|------------------------|-------------------|--------------------|-------|
| **I. World-First Musical Experience** | PASS | PASS | Automatic uninterrupted journey; no user DSP/transport controls added; calm opening enhances musical progression. |
| **II. Strict Client-Side Processing** | PASS | PASS | Zero changes to `server/`; 100% client-side analysis, generation, and WebGL 2 rendering. |
| **III. Deterministic World Identity & Stateless Reconstruction** | JUSTIFIED OPT-IN EXTENSION | JUSTIFIED OPT-IN EXTENSION | See **Complexity Tracking** below. `createWorldSeed` stays 100% unchanged for default scenarios; `createSongSignatureSeed` (`stableSongSeed: true`) is an explicit owner-approved opt-in for **The Solar Loom** (documented as ADR 0013 in `docs/TECH_STACK.md`), preserving `SHA-256` byte identity, `deriveSeed`, zero `Math.random()`, and stateless `t` evaluation. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Pure math stays in `analysis.ts`, `geometry.ts`, `logic.ts`, `seed.ts`; GPU shaders/meshes stay in `shaders.ts`, `scene.ts`, `post.ts`; `seed.ts` stays scenario-agnostic; zero cross-scenario imports. |
| **V. Ephemeral Music Data & Privacy** | PASS | PASS | Zero persistence of hashes, catalogs, history, or analysis data. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Zero new npm dependencies; native TS + Three.js `0.187.0` + `node:test`. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Pure-Node invariants in `tests/seed.test.ts` and `tests/solar-loom.test.ts`; single Worker preserved; explicit `.dispose()` preserved; all 3 mandatory gates (`typecheck`, `test`, `build`) required. |
| **Version-Verified Graphics Policy** | PASS | PASS | Verified against Three.js `0.187.0` `ShaderMaterial` WebGL 2 preamble (`sampler3D` `texture()`, portable IEEE-754 `finiteClamp`, `clamp(dot(...), 0.0, 1.0)`, `safeNormalize`). |
| **Local Reference Non-Disclosure** | PASS | PASS | Zero private local reference filenames or external game titles appear in any spec, plan, code, test, or doc artifact. |

---

## Project Structure

### Documentation (this feature)

```text
specs/008-solar-loom-cosmic-fixes/
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 root-cause & graphics research
├── data-model.md                        # Phase 1 pure TypeScript entities & invariants
├── quickstart.md                        # Phase 1 automated & live validation guide
├── checklists/
│   └── requirements.md                  # Spec quality checklist (16/16 passing)
├── contracts/
│   └── solar-loom-v8-contracts.md       # Phase 1 TypeScript & GLSL uniform contracts
└── tasks.md                             # Phase 2 output (/speckit-tasks — not yet created)
```

### Source Code (repository root)

```text
src/
├── App.tsx                              # Resolve scenario seed via createScenarioSeed()
├── world/
│   └── identity/
│       └── seed.ts                      # Add createSongSignatureSeed() + createScenarioSeed() (preserve createWorldSeed())
└── scenarios/
    ├── types.ts                         # Add optional `stableSongSeed?: boolean` on ScenarioLogic
    └── solar-loom/
        ├── logic.ts                     # Advance version: 7 -> 8, set stableSongSeed: true
        ├── analysis.ts                  # Stationary 3D P_gal + fixed 3D disk frame, ~20x slower spin,
        │                                # introClearS/introPhysicalStartS + introRevealAt(),
        │                                # purely musical exclusive prod landmark (~15-20% Meteor) + DEV dual-landmark,
        │                                # decoupled atmospheric nebulaRift
        ├── geometry.ts                  # Enforce ts >= introPhysicalStartS in emitSpiresForRange()
        ├── shaders.ts                   # Volumetric 5-slab + 3D bulge + dust-occluding GALAXY_FRAG;
        │                                # NaN-safe clamp/safeNormalize across all shaders;
        │                                # analytical pixel-chord crater AA, unwarped nFine, smooth 380m LOD
        ├── scene.ts                     # Bind fixed 3D disk uniforms & uGalCamRel for stationary galaxies;
        │                                # bind shared uIntroReveal uniform on corridor materials;
        │                                # read analysis.nebulaRift for sky backdrop accent
        └── post.ts                      # Portable finiteClamp() NaN/Inf guard in BLOOM_DOWN_FRAG

tests/
├── seed.test.ts                         # Add tests for createSongSignatureSeed() & createScenarioSeed()
└── solar-loom.test.ts                   # Update v8 invariants + add tests for stationary 3D galaxies,
                                         # slow spin, 20s clear intro, prod exclusive/rare Meteor,
                                         # DEV dual-landmark separation, cross-version invariance, NaN-safe shaders

docs/
├── PRODUCT_SPEC.md                      # Post-implementation sync to Solar Loom v8 (preserve DECIDED/PROPOSED/OPEN)
├── TECHNICAL_ARCHITECTURE.md            # Post-implementation sync to Solar Loom v8 + opt-in stableSongSeed
└── TECH_STACK.md                        # Add concise ADR 0013 documenting opt-in version-independent song signature seed
```

**Structure Decision**: Preserve Sonora's existing single-project frontend + Worker + Node test structure. Keep all visual/musical changes strictly inside `src/scenarios/solar-loom/` and limit shared changes exclusively to the 3 minimal backward-compatible identity entry points (`seed.ts`, `types.ts`, `App.tsx`) without altering `WorkerRequest`, `WorldWorker`, `world.worker.ts`, `Experience`, `voxel/`, `synthwave/`, or `server/`.

---

## Implementation Phases & Verification Strategy

1. **Shared Identity Support (`seed.ts`, `types.ts`, `App.tsx`, `tests/seed.test.ts`)**:
   - Add `createSongSignatureSeed` and `createScenarioSeed` without modifying `createWorldSeed`.
   - Add `stableSongSeed?: boolean` to `ScenarioLogic`; wire `createScenarioSeed` in `App.tsx`.
   - Verify `tests/seed.test.ts`, `tests/voxel.test.ts`, and `tests/world.test.ts` remain 100% green.
2. **Solar Loom Pure Logic & Analysis (`logic.ts`, `analysis.ts`, `geometry.ts`)**:
   - Bump `solarLoomLogic.version` `7 → 8` and enable `stableSongSeed: true`.
   - Implement `introClearS`, `introPhysicalStartS`, and `introRevealAt(t, introClearS)`; guard `buildCorridorZones`, `emitSpiresForRange`, and macro landmark start times (`startS >= introClearS + 1.0`).
   - Refactor `selectMacroEvents`: remove `worldSeed` tie-break, `asteroid-belt`, and `nebula-rift` competition; compute independent `nebulaRift`; enforce production `Black Hole XOR Meteor` (`~15%–20%` Meteor) and mandatory non-overlapping `DEV` dual-landmark mode (`IS_DEV` / `options.devBothLandmarks`).
   - Refactor `buildGalaxyScheduleForPath` and `resolveGalaxyState` for stationary 3D `P_gal` flanking future `poseAt(tPass)` with medium-deep clearance (`3,200–6,200 m`), `[5.5°, 9.2°]` peak radius, fixed edge-on-safe 3D orthonormal disk frame `(diskU, diskV, diskNormal)`, `>= 2,600 m` polyline clearance, `>= 24°` Star / `>= 28°` BH / `>= 18°` inter-galaxy separation, and `~20×` slower `mood`-driven `galaxySpinPhase` (`0.008–0.020 rad/s`).
3. **Solar Loom Shaders, Scene & Post-Processing (`shaders.ts`, `scene.ts`, `post.ts`)**:
   - Rewrite `GALAXY_FRAG` for true 3D ray-space volumetric 5-slab disk + oblate 3D spheroidal bulge + front-to-back equatorial dust occlusion using `uDiskU`, `uDiskV`, `uDiskN`, `uGalCamRel`, and update `scene.ts` galaxy uniform upload.
   - Bind shared `uIntroReveal` uniform on all corridor shaders (`ring`, `torus`, `spire`, `pillar`, `ast`, `farRing`, `farSpire`, `farAst`) for guaranteed zero horizon visibility during `[0, 20.0 s]` with smooth distant dissolve over `[20.0, 22.5 s]`.
   - Fix all unclamped `dot` / `pow(1.0 - ndotv, ...)` and `normalize(l + v)` `NaN` bugs across `shaders.ts`; add analytical pixel-chord crater gradient AA, distance-broadened specular roughness, unwarped `nFine`, and smooth `180–340 m` crater LOD fade; add `finiteClamp` in `BLOOM_DOWN_FRAG` (`post.ts`).
   - Update `scene.ts` to read `analysis.nebulaRift` instead of searching `macroEvents`.
4. **Tests, Documentation & Mandatory Verification Gates**:
   - Update & expand `tests/solar-loom.test.ts` and `tests/seed.test.ts` covering every SC-001..SC-006 invariant.
   - Sync `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`, and add concise ADR 0013 in `docs/TECH_STACK.md`.
   - Execute `npm run typecheck`, `npm test`, and `npm run build` and report actual outcomes.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Opt-in `createSongSignatureSeed(audioIdentity, scenarioId)` (`stableSongSeed: true`) decoupling a song's seed from `scenarioVersion` / `generationVersion` (extension to Constitution Principle III) | Project owner explicitly chose (`Clarifications Session 2026-12-03 Q2 → Option C`) that a song's **complete** cosmic signature in **The Solar Loom** (exclusive landmark, timing, highway path, galaxies, stars, and stretches) MUST remain permanently frozen across future visual-polish version updates rather than scrambling whenever `scenarioVersion` increments. | Landmark-only decoupling inside `analysis.ts` (Option A/B) still scrambled highway trajectories, starfield, galaxy layout, and stretch variation on every future version bump, which the owner explicitly rejected. Keeping `createWorldSeed` untouched and gating `createSongSignatureSeed` behind an opt-in `stableSongSeed?: boolean` preserves 100% existing Principle III behavior for `Voxel Dreamscape` and `Synthwave Dimension`, requires zero Worker/Experience protocol changes, preserves `SHA-256` byte identity and stateless determinism, and will be formally recorded as **ADR 0013** in `docs/TECH_STACK.md`. |
