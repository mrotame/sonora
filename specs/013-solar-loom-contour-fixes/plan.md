# Implementation Plan: The Solar Loom — Distant Contour Anti-Aliasing, Thin-Line Continuity & Clean Depth Occlusion

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/013-solar-loom-contour-fixes`) | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-solar-loom-contour-fixes/spec.md`

## Summary

Deliver three coordinated rendering, shader-filtering, and post-processing fixes (`FR-001`–`FR-008`, `SC-001`–`SC-005`) strictly isolated inside **The Solar Loom** (`src/scenarios/solar-loom/{post,shaders,scene}.ts` + `tests/solar-loom.test.ts`), preserving `v12`'s deterministic world logic (`logic.ts` `version: 12`, `stableSongSeed: true` per ADR 0013) untouched:

1. **Pre-Bloom Perceptual Edge Anti-Aliasing & Full-Res Solar Masking (`post.ts` — `R1`)**: Replace post-tonemap `ldrTarget` + broken `FXAA_FRAG` with pre-bloom Stage 1c `SCENE_AA_FRAG` into `aaSceneTarget` (`HalfFloatType` / fallback) evaluating perceptual sRGB luma edge detection (`1/64` min floor catching dark silhouettes), 8-neighbor FXAA 3.11 weighted averaging (`subpix <= 0.30` preserving `1–3`-px curves), clean 8-step endpoint walk without trailing-UV overshoot, Karis HDR edge weighting for `.rgb` + smoothed `.a` occlusion, pixel-budgeted `4×`/`2×` MSAA across `1×` and `150%` HiDPI desktops, and full-res `baseScene.a` solar-shaft cutout moved from `1/4`-res `SHAFT_FRAG` into `FINAL_FRAG`.
2. **Derivative-Clamped Shaders & Exact Stripe Coverage (`shaders.ts` — `R2`)**: Evaluate all `fwidth(...)` gradients before conditional `discard`; replace `fwidth(absU)` and widening rail thresholds in `RIBBON_FRAG`/`FAR_RIBBON_FRAG` with signed `fwidth(vUv.x)` and exact pixel-interval box coverage `bandCov`; Nyquist-fade spire `collar`/`flute` detail; damp grazing `rim`/`eclipseRim`/`fresnel`/`specSharp` via normal-variance `fwN` on spires, tori, and asteroids; and filter `TORUS_FRAG` equatorial `eqLine` via `fwidth(vLocalZ)`.
3. **True Depth Occlusion & Clean Horizon Dissolves (`scene.ts`, `shaders.ts` — `R3`)**: Restore solid opaque `depthWrite: true` pools on `farAstMat`, `ringMat`, and `farRingMat` via continuous vertex emergence scaling / minor-tube tapering instead of `depthWrite: false` or binary `RING_FRAG` `profileVis < 0.05` `discard`; enable `depthWrite: true` on `spireMat`, `farSpireMat`, `torusMat`, `hwMat`, and `farRibbonMat` with crisp partitioned handovers (`476/480`, `576/580`, `718/722`, `580/584` m); reorder `bhMesh` to `renderOrder = 3`; and blend `FAR_RIBBON_FRAG` into `tNebulaCube` atmospheric mist before vanishing so curved far track tips leave zero dark grey smudges.

## Technical Context

**Language/Version**: TypeScript `7.0.2` (`tsconfig.json` + Node.js `>=24` native type stripping for `tests/` and `server/`)  
**Primary Dependencies**: Three.js `0.187.0` (WebGL 2, GLSL ES 3.00), React `19.3.1`, Vite `8.3.8` — **zero new dependencies**  
**Storage**: N/A (zero persistence; stateless per-frame uniform evaluation)  
**Testing**: Node.js built-in test runner (`node --test` via `npm test` and targeted `node --test tests/solar-loom.test.ts`), `npm run typecheck`, and `npm run build` + live WebGL 2 hardware GPU visual verification  
**Target Platform**: Modern WebGL 2 desktop & mobile browsers (`1×` and HiDPI screens, `1080p` @ `60 FPS`)  
**Project Type**: Client-side procedural 3D audiovisual web application (isolated inside `src/scenarios/solar-loom/`)  
**Performance Goals**: Sustain `60 FPS` at `1080p` (`0` extra full-screen targets beyond swapping `ldrTarget -> aaSceneTarget`, `0` per-frame JS allocations, complete GPU disposal)  
**Constraints**: Stateless arbitrary-time `t` reconstruction (`0` TAA history buffers); WebGL 2 / GLSL ES 3.00 (`pre-discard` derivatives, verified against installed `three@0.187.0` multisample renderbuffer & `WebGLRenderLists` behavior); strict isolation from pure Worker generation modules (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `beats.ts`) and sibling scenarios; non-disclosure compliance for local references  
**Scale/Scope**: 3 rendering modules inside `src/scenarios/solar-loom/` (`post.ts`, `shaders.ts`, `scene.ts`), `tests/solar-loom.test.ts`, and `docs/TECHNICAL_ARCHITECTURE.md` / `docs/PRODUCT_SPEC.md` if technical summary updates are warranted upon completion

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | Pre-Design Status | Post-Design Status | Verification Notes |
| :--- | :---: | :---: | :--- |
| **I. World-First Musical Experience** | PASS | PASS | Purely visual contour/occlusion rendering refinement; zero transport, DSP, or procedural parameter controls added; camera & secondary entities unchanged. |
| **II. Strict Client-Side Processing & Ephemeral Boundary** | PASS | PASS | `server/`, acquisition adapters, and decoding remain completely untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `beats.ts`, and `stableSongSeed: true` (ADR 0013) remain untouched (`version: 12` world layout bit-identical); `SCENE_AA_FRAG`, Karis weighting, vertex scaling, and shader filtering evaluate statelessly at single instant `t` with zero frame-history state. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Modifications isolated strictly to main-thread GPU modules (`post.ts`, `shaders.ts`, `scene.ts`) inside `src/scenarios/solar-loom/`; Worker modules, shared infrastructure, `Voxel Dreamscape`, and `Synthwave Dimension` remain untouched. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistent client/server data introduced. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Pure GLSL ES 3.00 + Three.js `0.187.0`; `SCENE_AA_FRAG` + `aaSceneTarget` written in-house (swapping `ldrTarget` -> `aaSceneTarget`); zero external npm or post-processing libraries. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | All shader/post/material invariants verified in `tests/solar-loom.test.ts` alongside `npm run typecheck`, `npm test`, `npm run build`, and complete `dispose()` coverage for `aaSceneTarget` + `sceneAaMat`. |
| **Version-Verified Graphics & Non-Disclosure Guardrails** | PASS | PASS | `WebGLRenderTarget` multisample renderbuffers, `WebGLRenderLists` opaque/transparent queue sorting, `alphaToCoverage` limitations, and `renderOrder` ties verified directly against installed `node_modules/three/build/three.module.js` (`0.187.0`); zero private local reference names/content leaked. |

**Gate Result**: **PASS** (0 violations; Complexity Tracking not required).

## Project Structure

### Documentation (this feature)

```text
specs/013-solar-loom-contour-fixes/
├── spec.md                                 # Contour, thin-line & depth occlusion specification (FR-001..FR-008)
├── checklists/
│   └── requirements.md                     # Spec validation checklist (16/16 passing)
├── plan.md                                 # This file (/speckit-plan output)
├── research.md                             # Phase 0 code-verified engineering decisions R1..R3
├── data-model.md                           # Phase 1 rendering entities, depth order & state invariants
├── contracts/
│   └── solar-loom-v13-contract.md          # Phase 1 post/material/shader verification contracts
├── quickstart.md                           # Phase 1 automated gates & 1x/HiDPI GPU verification steps
└── tasks.md                                # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root — strictly scoped rendering & test files)

```text
src/scenarios/solar-loom/
├── post.ts     # R1: swap ldrTarget/FXAA_FRAG -> aaSceneTarget/SCENE_AA_FRAG pre-bloom (1/64 floor, 8-neighbor subpix<=0.30,
│               #     8-step walk without trailing advance, Karis HDR edge weighting), w*h<=2.8M 4x MSAA, full-res shaft mask in FINAL_FRAG
├── shaders.ts  # R2+R3: signed fwidth(vUv.x) + bandCov rail/guardrail coverage; pre-discard derivatives across all world/far shaders;
│               #        fwN/fwY/eqW prefiltering on tori, spires & asteroids; crisp partitioned handovers (476/480, 576/580, 718/722, 580/584);
│               #        opaque vertex scale/tube-taper on farAst & rings/farRing; farRibbon atmospheric mist blend into atmCol
└── scene.ts    # R3: opaque depthWrite:true on farAstMat & farRingMat; depthWrite:true on spireMat, farSpireMat, torusMat, farRibbonMat;
                #     updated renderOrder hierarchy (opaque 2; spires 1; tori 2; bh 3; hw 4; farRibbon 5; ribbon 6; crys 7; dust 10)

tests/
└── solar-loom.test.ts  # Update superseded v12 FXAA/ldrTarget/handover assertions and enforce 013 post/shader/depthWrite contracts

docs/                   # Updated on completion if Section 9.2 technical pipeline summary reflects post/shader updates
├── PRODUCT_SPEC.md            # Sync Solar Loom distant AA / contour summary if needed
└── TECHNICAL_ARCHITECTURE.md  # Sync Section 9.2 SolarPost / shader contour & depth notes cleanly
```

**Structure Decision**: Keep changes hermetically confined to the three WebGL 2 GPU modules (`post.ts`, `shaders.ts`, `scene.ts`) inside `src/scenarios/solar-loom/` and contract assertions in `tests/solar-loom.test.ts`. Zero Worker changes, zero `logic.version` changes, zero shared contracts touched, and zero sibling-scenario impact.

## Implementation Phases Overview

1. **Pre-Bloom `SCENE_AA_FRAG`, Adaptive MSAA & Full-Res Solar Shaft Mask (`post.ts` — `R1`)**:
   - Replace `ldrTarget` + `FXAA_FRAG` with `aaSceneTarget` (`this.type`) + `SCENE_AA_FRAG` running right after Stage 1b (`sceneTarget` MSAA resolve), computing perceptual post-ACES luma (`>= 1/64`), 8-neighbor FXAA 3.11 subpixel cap (`<= 0.30`), non-overshooting 8-step walk, Karis HDR blend on `.rgb`, and linear AA blend on `.a`.
   - Set pixel-budgeted `desiredSamples = w * h <= 2_800_000 ? 4 : 2`, remove low-res `selfOpen` mask from `SHAFT_FRAG`, apply full-resolution `baseScene.a` shaft mask + restore `ign` debanding directly in `FINAL_FRAG`, and update `resize()`/`dispose()`.
2. **Derivative-Clamped Shaders, `bandCov` Rails & Horizon Fade Transitions (`shaders.ts` — `R2`, `R3`)**:
   - Ensure every `fwidth(...)` runs before any `discard`.
   - Upgrade `RIBBON_FRAG` / `FAR_RIBBON_FRAG` to signed `fwidth(vUv.x)` + `bandCov` interval integration and blend `FAR_RIBBON_FRAG` sky mist (`atmCol`) cleanly ahead of horizon vanish.
   - Prefilter `TORUS_FRAG` `eqLine` (`fwidth(vLocalZ)`), `SPIRE_FRAG`/`FAR_SPIRE_FRAG` `collar`/`flute`/`rim` (`fwY`, `fwN`), and `ASTEROID_FRAG`/`FAR_ASTEROID_FRAG` rims (`fwN`); convert `RING_VERT`/`FAR_RING_VERT` & `FAR_ASTEROID_VERT` to smooth vertex scaling/tube tapering so solid rings and far asteroids remain `alpha = 1.0`.
3. **Depth-Writing Pools & Render Order Hierarchy (`scene.ts` — `R3`)**:
   - Configure `farAstMat` & `farRingMat` as opaque (`transparent: false, depthWrite: true`), enable `depthWrite: true` on `spireMat`, `farSpireMat`, `torusMat`, and `farRibbonMat`, partition handover thresholds cleanly, and finalize `renderOrder` (`spires: 1, tori: 2, bh: 3, hw: 4, farRibbon: 5, ribbon: 6, crys: 7, dust: 10`).
4. **Tests, Build Gates & Live GPU Verification (`tests/solar-loom.test.ts`, `quickstart.md`)**:
   - Update contract tests in `tests/solar-loom.test.ts` per [solar-loom-v13-contract.md](contracts/solar-loom-v13-contract.md), verify `npm run typecheck`, `npm test`, and `npm run build`, and visually verify live partial playback on `https://www.youtube.com/watch?v=EasD4DCtJbs` (`1×` and `1.5×` DPR).

## Complexity Tracking

No Constitution violations — no exceptions or added architectural complexity required.
