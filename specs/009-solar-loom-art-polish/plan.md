# Implementation Plan: The Solar Loom — Art-Direction Polish, Visible Comet, FOV-Compensated Star & Visual Contrast

**Branch**: `009-solar-loom-art-polish` (working git branch: `002-solar-loom-scenario`) | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-solar-loom-art-polish/spec.md` (including `Clarifications Session 2026-12-05`).

---

## Summary

Upgrade **The Solar Loom** exclusively inside `src/scenarios/solar-loom/` (advancing `solarLoomLogic.version: 8 → 9` while preserving `stableSongSeed: true` under ADR 0013) to deliver all ten prioritized art-direction improvements (`P1–P10`, `FR-001..FR-021`) without altering sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`), shared infrastructure, or the `60 FPS @ 1080p` budget:

1. **Visible, Heroically Framed Comet/Meteor (P1 — FR-001, FR-002)**: Fix the broken local `smooth()` fade-out clamp in `evaluateCometFlyby()` (`analysis.ts`) using shared `smoothstep()` with adaptive short-window fades, anchor the comet's trajectory in the pitch-aligned roll-free local highway basis `(H, V, F)` at `poseFn(clampedT)` so it sweeps heroically across the upper forward sky for `16 s` around `anchorTimeS` even during steep downward dives (`>= 240 m` clearance), and orient its tail away from the Living Star while preserving `obliqueSin >= 0.74`.
2. **Dark Smoked-Mirror Glass Highway & Glare Control (P2 — FR-003, FR-004)**: Bind the existing baked `tNebulaCube` cubemap (`0` extra VRAM) on `RIBBON_FRAG` (`shaders.ts` / `scene.ts`) so the dark smoked-glass deck reflects the true overhead celestial vault rather than low-frequency `tNoise` blotches, and compress grazing-angle solar highlights (`rawSunSpec / (1.0 + 0.68 * rawSunSpec)`) to eliminate white center blowouts.
3. **Preserved Super-Speed FOV (`139°`), ~75% Star Optical Compensation & Above-Deck Framing (P3 — FR-005, FR-006, FR-007)**: Keep `SOLAR_LOOM_FOV` (`62°–139°`) completely intact; add pure `computeFovCompensatedStarRadiusRad()` (`path.ts`, consumed by `scene.ts`) scaling the Living Star's angular radius via `75%` optical FOV compensation relative to `72°` cruise (capped at `26.0°`, `26.0° × 2.34 = 60.84° << 76°` proxy quad limit, targeting `~28%–35%` screen height including corona at `130°–139°` with `0` edge clipping); and enforce `ndcY >= -0.05` (`47.5%` from bottom of `1.58` reference frame) outside `corkscrew-360` windows in `path.ts` so the Living Star never sinks beneath the glass deck.
4. **High-Contrast Solar Lighting, Boiling Photosphere & Full Crimson Climax (P4 — FR-008, FR-009, FR-010)**: Tighten `wideFalloff` (`exp(-rDist² * mix(11.5, 8.2, uStarHeat))`) and `tightHalo` in `SHAFT_FRAG` (`post.ts`) to preserve velvet-black deep space while keeping occluded crepuscular shafts crisp; deepen convective pores, limb darkening (`pow(ndotv, 0.92)`), and controlled disc-interior gain in `STAR_UNIFIED_FRAG` (`shaders.ts`); and recalibrate `intensityCeiling` (`smoothstep(0.06, 0.20, peakEnergyRms) * (0.88 + 0.12 * percussiveIndex)`) in `analysis.ts` so `-14 LUFS` energetic tracks reach `>= 0.85` Crimson Red Giant at climaxes while quiet ambient tracks stay `< 0.62`.
5. **Climax-Aligned Corridor Choreography & Phrased 360° Roll Cadence (P5 — FR-011, FR-012, FR-013)**: Refactor `buildCorridorZones()` (`analysis.ts`) into a two-stage climax-anchored + gap-filled scheduler with parity scoring so `100%` of primary post-intro climaxes (outside comet showcase buffers) overlap active stretches and multi-peak energetic tracks include high-energy Ring Stretches alongside Asteroid Stretches; cap `corkscrew-360` bursts to `1` rotation (`<= 2` at extreme peaks) separated by `8–12 s` of dramatic `±35°–50°` beat-aligned banking breathers on extended climaxes.
6. **Monumental Tapered Conduits & Smooth Volumetric Clouds (P6 — FR-014, FR-015)**: Expand vertical conduits (`G3c`) to `650–1,200 m` open-ended cylinders (`geometry.ts`, `scene.ts`) with smooth `endFade` opacity taper, subtle longitudinal fluting, reduced open-buffer clustering, and `>= 14°` angular clearance from the Living Star; upgrade close volumetric nebula clouds (`G8b`, `shaders.ts`, `post.ts`) to `12` noise-warped raymarch steps with deeper dark dust cores plus a lightweight `1/2`-res `3×3` Gaussian denoise pass (`NEBULA_BLUR_FRAG`) in `SolarPost`.
7. **Obsidian Floating Rings, Crisp Mega-Rings & Soft Distant Curve Profiles (P7 — FR-016)**: Preserve glossy dark obsidian interiors on `TORUS_FRAG` (`G3b`) by shifting beat glow to a sharp outer Fresnel rim and slender equatorial accent line (`vLocalZ`); tighten `RING_FRAG` (`G3`) `edgeSpill` and `neonPower` for crisp titanium-vs-trim separation; and attenuate edge-on distant rings (`vRingAxis`) in `FAR_RING_FRAG`.
8. **Spotless 20 s Opening, Delicate Stardust & Seamless Far Highway (P8 — FR-017, FR-018)**: Gate `G4b` ice crystals by `ts >= introPhysicalStartS` (`0` on silent tracks) in `geometry.ts` and bind shared `uIntroReveal` on `CRYSTAL_FRAG`/`crysMat` (`9` corridor materials total); refine cool `G7` stardust crystals (`<= 4.5 px`, feathered SDF + pinpoint glint); and luminance-match `FAR_RIBBON_FRAG` to `RIBBON_FRAG` with `tNebulaCube` reflections and smooth `[1500, 2100 m]` alpha fade-out.
9. **Layered Sky Nebula, Directional Asteroid Rims & Sharper Galaxies (P9 — FR-019)**: Add subtle broad smooth FBM gas along `galBand` in `NEBULA_BAKE_FRAG`; gate basalt `rimFire` by `smoothstep(-0.25, 0.45, dot(baseN, l))` in `ASTEROID_FRAG`/`FAR_ASTEROID_FRAG` with slightly more continuous close (`< 140 m`) volcanic magma fissures; and sharpen `GALAXY_FRAG` spiral-arm and dust-lane contrast at mid/far distances.
10. **Sleek Chamfered Curved Brackets & Stateless Asymmetric Cool-Down (P10 — FR-020, FR-021)**: Replace blocky 3-box `buildBracketGeometry()` (`scene.ts`) with continuous 14-station swept chamfered curved fins; replace symmetric `starHeat` blur (`analysis.ts`) with precomputed stateless asymmetric exponential smoothing (`τ_rise = 0.95 s`, `τ_fall = 4.0 s`) for organic ending cool-downs; and synchronize `tests/solar-loom.test.ts`, `docs/PRODUCT_SPEC.md`, and `docs/TECHNICAL_ARCHITECTURE.md`.

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (strict ESM with native Node.js `>= 24` type stripping for `tests/`, `server/`, `tools/`)
**Primary Dependencies**: React `19.3.1`, Three.js `0.187.0` (WebGL 2 / GLSL ES 3.00), Vite `8.3.8` — **zero new dependencies**
**Storage**: Ephemeral client-side memory + existing browser-local `sonora-audio-cache` IndexedDB (unchanged)
**Testing**: Node.js built-in `node:test` (`npm test` → `node --test tests/*.test.ts`), `npm run typecheck` (`tsconfig.json` + `tsconfig.server.json`), `npm run build`
**Target Platform**: Modern desktop & mobile browsers supporting WebGL 2 + Web Audio API + Dedicated Web Workers
**Project Type**: Client-side procedural 3D WebGL web application (auxiliary audio-acquisition server untouched)
**Performance Goals**: Sustained `60 FPS` at `1080p` across desktop and mobile devices; added `1/2`-res `3×3` nebula denoise pass `< 0.12 ms` at `1080p`; `tNebulaCube` highway reflection reuses existing baked cubemap at `0` extra VRAM
**Constraints**: Pure DOM/Three-free scenario logic in Worker & Node; byte-derived determinism (`SHA-256`, zero `Math.random()`); ADR 0013 `stableSongSeed: true` preserved across `v8 → v9`; stateless arbitrary-time `t` evaluation; `>= 6.0 m` camera clearance; `>= 50%` Living Star framing (`1.58` aspect); `0` changes to `Voxel Dreamscape`, `Synthwave Dimension`, shared audio/worker/experience infra, or `server/`; strict non-disclosure of local private references
**Scale/Scope**: Strictly isolated scenario update touching `7` Solar Loom modules (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `shaders.ts`, `scene.ts`, `post.ts`), `1` unit test suite (`tests/solar-loom.test.ts`), and `2` documentation files (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Constraint | Pre-Design Status | Post-Design Status | Notes |
|------------------------|-------------------|--------------------|-------|
| **I. World-First Musical Experience** | PASS | PASS | Automatic uninterrupted journey; zero user DSP/transport controls; enhances musical choreography and visual storytelling. |
| **II. Strict Client-Side Processing** | PASS | PASS | Zero changes to `server/`; 100% client-side analysis, generation, and WebGL 2 rendering. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | Increments `solarLoomLogic.version: 8 → 9` per Quality Gates while preserving ADR 0013 (`stableSongSeed: true`), SHA-256 byte identity, zero `Math.random()`, and `100%` stateless arbitrary-time `t` evaluation (including precomputed 100 Hz asymmetric `starHeat`). |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Zero edits outside `src/scenarios/solar-loom/`; pure math stays in `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`; GPU shaders/meshes/post stay in `shaders.ts`, `scene.ts`, `post.ts`; zero cross-scenario imports. |
| **V. Ephemeral Music Data & Privacy** | PASS | PASS | Zero persistence of music catalogs, hashes, history, or analysis data. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Zero new npm dependencies; native TS + Three.js `0.187.0` + `node:test`. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Pure-Node invariants in `tests/solar-loom.test.ts`; single Worker unchanged; explicit `.dispose()` updated for `nebulaBlurTarget` & `nebulaBlurMat`; all 3 mandatory gates (`typecheck`, `test`, `build`) required. |
| **Version-Verified Graphics Policy** | PASS | PASS | Every WebGL 2 / GLSL ES 3.00 construct (`samplerCube` reuse on `RIBBON_FRAG`/`FAR_RIBBON_FRAG`, `1/2`-res `WebGLRenderTarget` `NEBULA_BLUR_FRAG`, `safeNormalize`, bounded `dot`/`pow`, pre-discard `dFdx`/`dFdy`, `finiteClamp`) verified directly against installed Three.js `0.187.0`. |
| **Local Reference Non-Disclosure** | PASS | PASS | Zero private local reference filenames, paths, or external game titles appear in any spec, plan, research, data-model, contract, quickstart, code, test, or doc artifact. |

---

## Project Structure

### Documentation (this feature)

```text
specs/009-solar-loom-art-polish/
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 root-cause, optical & graphics research
├── data-model.md                        # Phase 1 pure TypeScript entities & validation invariants
├── quickstart.md                        # Phase 1 automated & live validation guide
├── checklists/
│   └── requirements.md                  # Spec quality checklist
├── contracts/
│   └── solar-loom-v9-contracts.md       # Phase 1 TypeScript, geometry, GLSL & post-pass contracts
└── tasks.md                             # Phase 2 output (/speckit-tasks — not yet created)
```

### Source Code (repository root)

```text
src/
└── scenarios/
    └── solar-loom/
        ├── logic.ts                     # Advance version: 8 -> 9 (keep stableSongSeed: true & G1..G8 isolation)
        ├── analysis.ts                  # P1: fix evaluateCometFlyby visibility (smoothstep) + (H,V,F) upper-sky arc + anti-star tail;
        │                                # P4: recalibrate intensityCeiling smoothstep(0.06, 0.20, peakEnergyRms);
        │                                # P5: two-stage climax-anchored buildCorridorZones + energetic parity variety +
        │                                #     phrased 1-2 rev corkscrew bursts with 8-12 s ±35°-50° banking breathers;
        │                                # P10: precomputed stateless asymmetric EMA on starHeat (τ_rise=0.95s, τ_fall=4.0s)
        ├── path.ts                      # P3: preserve 62°-139° FOV; add pure computeFovCompensatedStarRadiusRad() (~75% comp, <= 26° cap);
        │                                #     enforce non-corkscrew above-deck star framing (SOLAR_LOOM_STAR_MIN_NDC_Y = -0.05)
        ├── geometry.ts                  # P6: monumental 650-1,200 m conduits, thinned open-buffer density, >= 14° star clearance;
        │                                # P8: gate G4b ice crystals by ts >= introPhysicalStartS & 0 on silent tracks
        ├── shaders.ts                   # P2: tNebulaCube smoked-mirror RIBBON_FRAG + compressed solar specular;
        │                                # P4: high-contrast boiling STAR_UNIFIED_FRAG photosphere;
        │                                # P6: SPIRE_FRAG/FAR_SPIRE_FRAG endFade + fluting; 12-step noise-warped CANYON_PILLAR_FRAG;
        │                                # P7: dark-obsidian equatorial-line TORUS_FRAG; crisp RING_FRAG; edge-on FAR_RING_FRAG;
        │                                # P8: uIntroReveal on CRYSTAL_FRAG; delicate 4.5 px DUST_VERT/FRAG; seamless FAR_RIBBON_FRAG;
        │                                # P9: layered NEBULA_BAKE_FRAG gas; directional ASTEROID_FRAG/FAR_ASTEROID_FRAG rims + close veins;
        │                                #     sharper GALAXY_FRAG arms & dust contrast;
        │                                # P10: satin HARDWARE_FRAG specular
        ├── scene.ts                     # P2/P8: bind tNebulaCube on ribbonMat & farRibbonMat + transparent farRibbonMat;
        │                                # P3: drive starMesh radius/scale via computeFovCompensatedStarRadiusRad() (update & render);
        │                                # P6: open-ended buildSpireGeometry()/buildFarSpireGeometry() + transparent NormalBlending;
        │                                # P8: bind shared uIntroReveal on crysMat (9 corridor materials);
        │                                # P10: sleek 14-station chamfered curved buildBracketGeometry() (exported)
        └── post.ts                      # P4: tighten SHAFT_FRAG radial fog decay & boost occluded ray punch;
                                         # P6: add 1/2-res 3x3 NEBULA_BLUR_FRAG denoise pass (nebulaBlurTarget + resize + dispose)

tests/
└── solar-loom.test.ts                   # Update v9 invariants (version===9, 9 uIntroReveal materials, silent=0 crystals,
                                         # recalibrated loudness tiers) + add comprehensive tests for P1..P10 / SC-001..SC-008

docs/
├── PRODUCT_SPEC.md                      # Post-implementation sync to Solar Loom v9 (preserve DECIDED/PROPOSED/OPEN)
└── TECHNICAL_ARCHITECTURE.md            # Post-implementation sync to Solar Loom v9 architecture & shaders
```

**Structure Decision**: Keep `100%` of implementation code strictly inside `src/scenarios/solar-loom/` and tests inside `tests/solar-loom.test.ts`. Zero modifications to `src/world/`, `src/audio/`, `src/App.tsx`, `src/scenarios/types.ts`, `src/scenarios/dynamics.ts`, `src/scenarios/voxel/`, `src/scenarios/synthwave/`, or `server/`.

---

## Implementation Phases & Verification Strategy

1. **Pure Logic, Trajectory, Thermal & Choreography Core (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`)**:
   - Bump `solarLoomLogic.version` `8 → 9` (`stableSongSeed: true` unchanged).
   - **P1**: Fix `evaluateCometFlyby()` visibility via `smoothstep()` with adaptive short-window fades, anchor trajectory in pitch-aligned roll-free `(H, V, F)` at `poseFn(clampedT)`, and blend anti-solar tail direction with `obliqueSin >= 0.74`.
   - **P3**: Add `computeFovCompensatedStarRadiusRad()` (`75%` optical compensation, `26.0°` cap, `76°` quad ceiling) and enforce smooth-ramped non-corkscrew `ndcY >= -0.05` above-deck star framing in `createSolarLoomPath()`.
   - **P4 + P10**: Recalibrate `intensityCeiling` (`smoothstep(0.06, 0.20, peakEnergyRms) * (0.88 + 0.12 * percussiveIndex)`) and replace symmetric `starHeat` blur with stateless 100 Hz asymmetric EMA (`τ_rise = 0.95 s`, `τ_fall = 4.0 s`) + `0.35 s` `blur2`.
   - **P5**: Implement two-stage climax-anchored `buildCorridorZones()` with energetic Ring/Asteroid parity selection, and subdivide extended climaxes in `rollEvents` into `1–2` rev `corkscrew-360` bursts separated by `8–12 s` beat-aligned `±35°–50°` banking breathers.
   - **P6 + P8**: Expand `emitSpiresForRange()` conduits to `650–1,200 m` with reduced open-buffer density and `>= 14°` star clearance; gate `G4b` ice crystals strictly by `ts >= introPhysicalStartS` and `0` on silent tracks.
2. **Shaders, Procedural Meshes, Scene Wiring & Post-Processing (`shaders.ts`, `scene.ts`, `post.ts`)**:
   - **P2 + P8**: Bind `tNebulaCube` on `ribbonMat` & `farRibbonMat`; upgrade `RIBBON_FRAG` to dark smoked-mirror reflections + compressed solar specular; luminance-match `FAR_RIBBON_FRAG` with smooth `[1500, 2100 m]` alpha dissolve; bind `uIntroReveal` on `CRYSTAL_FRAG`/`crysMat`; refine `DUST_VERT`/`DUST_FRAG` cool crystals (`<= 4.5 px`, feathered glints).
   - **P3**: Wire `computeFovCompensatedStarRadiusRad()` into `SolarLoomScene.update()` and live `camera.fov` refresh in `render()`.
   - **P4 + P6**: Tighten `SHAFT_FRAG` radial fog decay and add `1/2`-res `3×3` `NEBULA_BLUR_FRAG` pass (`nebulaBlurTarget` + `resize` + `dispose`) in `SolarPost`; deepen `STAR_UNIFIED_FRAG` convective granulation & limb contrast; upgrade `CANYON_PILLAR_FRAG` to `12` noise-warped steps with deeper dust cores; switch `buildSpireGeometry()`/`buildFarSpireGeometry()` to open-ended cylinders with smooth `endFade` & longitudinal fluting.
   - **P7 + P9 + P10**: Upgrade `TORUS_VERT/FRAG` (dark obsidian body + `vLocalZ` equatorial line), `RING_FRAG` (crisp titanium/trim separation), `FAR_RING_VERT/FRAG` (edge-on `vRingAxis` attenuation), `NEBULA_BAKE_FRAG` (broad `galBand` gas layer), `ASTEROID_FRAG`/`FAR_ASTEROID_FRAG` (directional `dot(baseN, l)` basalt rim + close volcanic magma veins), `GALAXY_FRAG` (sharper arms & dust contrast), and export smooth 14-station swept chamfered `buildBracketGeometry()`.
3. **Invariant Unit Tests, Documentation Sync & Mandatory Gates (`tests/solar-loom.test.ts`, `docs/`)**:
   - Update affected v8 test assertions (`version === 9`, `9` `uIntroReveal` corridor bindings, silent `0` crystals, recalibrated `-14 LUFS` vs. ambient loudness tiers) and add targeted invariant tests for every `SC-001..SC-008` requirement.
   - Sync `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md` to Solar Loom `v9` (preserving `DECIDED`/`PROPOSED`/`OPEN` discipline).
   - Run `npm run typecheck`, `npm test`, and `npm run build` and verify all three pass cleanly.

---

## Complexity Tracking

> No Constitution violations exist. All ten improvements remain strictly isolated inside `src/scenarios/solar-loom/` with zero new dependencies, zero shared-infrastructure changes, and full compliance with Principles I–VII and ADR 0013.
