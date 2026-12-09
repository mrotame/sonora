# Implementation Plan: The Solar Loom — Golden Mid-Speed Palette & High-Speed Spectrum Motion

**Branch**: `016-solar-loom-palette-spectrum` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [spec.md](./spec.md)

## Summary

Adjust **The Solar Loom** (`solar-loom`, `version: 16 → 17`, preserving `stableSongSeed: true` per ADR 0013) to resolve both reported visual issues:

1. **Active Four-Regime Thermal Progression with Brief White Crossover (`FR-001`–`FR-003`)**: Compress and shift the neutral white crossover in `SOLAR_PALETTE_GLSL` ([shaders.ts](../../src/scenarios/solar-loom/shaders.ts)) and `evalStarColors()` ([scene.ts](../../src/scenarios/solar-loom/scene.ts)) to a narrow, zero-plateau inflection at `0.18` (`tW` over `[0.10, 0.18]`, `tG` over `[0.18, 0.30]`), expand Golden Yellow into the full mid-range plateau `[0.30, 0.56]` with strengthened ACES-resistant gold saturation, keep Solar Orange at `[0.68, 0.80]` and Red Giant Crimson at `[0.88, 1.00]`, realign secondary crystal/ice/fire thresholds, and incorporate `musicalPace` into `starHeat` ([analysis.ts](../../src/scenarios/solar-loom/analysis.ts)) so calm passages stay Supernova Blue (`<= 0.14`), medium-speed passages render Golden Yellow (`~0.38–0.54`), intense sections render Solar Orange, and extreme climaxes burn Red Giant Crimson.
2. **Freeze-Free High-Speed Spectrum Bar Motion (`FR-004`, `FR-005`)**: Eliminate stroboscopic `60 FPS` lockups (such as `144 km/h` = `1.00` bar/frame for `0.667 m` bars) by passing deterministic instantaneous speed `uTrackSpeedMs` to `ribbonMat` and `farRibbonMat` and applying **Speed-Adaptive Octave Merging (`24 → 12 → 6` bars per `16 m` bank)** with widened spectral band pooling and subtle peak-speed gap softening in `SPECTRUM_STRIP_GLSL`, raising the `60 FPS` temporal Nyquist ceiling to `288 km/h` while keeping bars 100% anchored to the highway and preserving crisp readability up to `240 km/h`.

## Technical Context

**Language/Version**: TypeScript 7.0 (strict mode; native Node `>= 24` type stripping for `tests/` and `server/`).

**Primary Dependencies**: React 19.3, Three.js 0.187 (WebGL 2 + GLSL ES 3.00), Vite 8.3; zero new dependencies.

**Storage**: Non-persistent in-memory pre-analysis and render state; browser `sonora-audio-cache` IndexedDB and `localStorage` volume unchanged.

**Testing**: `npm run typecheck`, `npm test` (`node --test tests/*.test.ts`), `npm run build`, and headless WebGL 2 visual frame verification.

**Target Platform**: WebGL 2 desktop and mobile browsers (`1080p` and HiDPI) plus Node `>= 24` pure-logic unit tests.

**Project Type**: Client-side procedural 3D web application (`src/`, `shared/`) with auxiliary acquisition backend (`server/`).

**Performance Goals**: Sustain `60 FPS` at `1080p` with zero extra draw calls, zero per-frame heap allocations, and at most two lightweight octave evaluations per glass fragment.

**Constraints**: Pure Worker-safe scenario analysis, stateless arbitrary-timestamp evaluation, `stableSongSeed: true` preserved across `v16 → v17`, zero changes to sibling scenarios (`voxel`, `synthwave`) or shared audio analysis (`src/audio/`), and strict non-disclosure of private local references.

**Scale/Scope**: Targeted updates within `src/scenarios/solar-loom/{analysis.ts,geometry.ts,logic.ts,scene.ts,shaders.ts}`, `tests/solar-loom.test.ts`, and documentation sync (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`).

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Gate | Status | Compliance Notes |
|---|---|---|
| **I. World-First Musical Experience** | PASS | Enhances world-level thermal dramaturgy and highway spectrum motion automatically from music; zero user-facing controls added. |
| **II. Strict Client-Side Processing** | PASS | All thermal calibration, speed sampling, and GLSL octave blending run on the client; backend untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | `starHeat` and `uTrackSpeedMs` evaluate statelessly from `trackTime`; `solarLoomLogic.version` increments `16 → 17` with `stableSongSeed: true` (ADR 0013). |
| **IV. Modular Scenario & Renderer Isolation** | PASS | All changes remain strictly inside `src/scenarios/solar-loom/`; shared `src/audio/` and sibling scenarios (`voxel`, `synthwave`) remain untouched. |
| **V. Ephemeral Music Data & Privacy** | PASS | No persistence added; all curves live purely in memory during the session. |
| **VI. Lean Native Stack & Zero-Bloat** | PASS | Pure TypeScript and GLSL ES 3.00 on existing Three.js 0.187; zero external packages. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | Tests validate 4-regime thermal hue purity (`B>=G>=R` cool, neutral `0.18` crossover, `R>=G>=B` warm), speed-coupled `starHeat` calibration, `24 → 12 → 6` octave Nyquist invariants, and `stableSongSeed` parity. |
| **Technology & Workflow Gates** | PASS | `npm run typecheck`, `npm test`, and `npm run build` required before completion, plus sync of `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`. |

*Post-Phase-1 Re-Check*: **PASS** — `data-model.md`, `contracts/palette-spectrum.md`, and `quickstart.md` satisfy every constitutional principle without exceptions.

## Project Structure

### Documentation (this feature)

```text
specs/016-solar-loom-palette-spectrum/
├── spec.md                              # Feature specification
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 decisions & alternatives evaluated
├── data-model.md                        # Phase 1 thermal & spectrum octave entities
├── quickstart.md                        # Phase 1 verification & visual check guide
├── contracts/
│   └── palette-spectrum.md              # Module contracts inside src/scenarios/solar-loom/
└── tasks.md                             # Phase 2 output (/speckit-tasks - not created here)
```

### Source Code (repository root)

```text
src/
└── scenarios/
    └── solar-loom/
        ├── analysis.ts                  # Recalibrate starHeat with musicalPace; update goldenBand & isIntense
        ├── geometry.ts                  # Align CRYSTAL_HEAT_CUTOFF & crystal fade to new Golden Yellow floor (0.30)
        ├── logic.ts                     # Increment solarLoomLogic.version: 16 -> 17 (stableSongSeed: true)
        ├── scene.ts                     # Update evalStarColors(); bind deterministic uTrackSpeedMs to ribbon materials
        └── shaders.ts                   # Narrow white crossover (0.18), Golden Yellow plateau, Speed-Adaptive Octave Merging (24->12->6)

tests/
└── solar-loom.test.ts                   # Update & expand thermal palette, starHeat regime, and high-speed octave spectrum tests

docs/
├── PRODUCT_SPEC.md                      # Sync Solar Loom summary (v17)
└── TECHNICAL_ARCHITECTURE.md            # Sync Solar Loom v17 palette & spectrum summary
```

**Structure Decision**: Confine every change inside `src/scenarios/solar-loom/` (`analysis.ts`, `geometry.ts`, `logic.ts`, `scene.ts`, `shaders.ts`), its unit tests (`tests/solar-loom.test.ts`), and scenario summaries in `docs/`, leaving shared audio analysis and sibling scenarios untouched.

## Complexity Tracking

*No Constitution Check violations — table omitted.*
