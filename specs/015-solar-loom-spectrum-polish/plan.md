# Implementation Plan: The Solar Loom — Calm-Passage Spectrum Sensitivity & Clean Bar Rendering

**Branch**: `015-solar-loom-spectrum-polish` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [spec.md](./spec.md)

## Summary

Refine **The Solar Loom** (`solar-loom`, `version: 14 → 15` with `stableSongSeed: true` preserved per ADR 0013) to eliminate all grid/aliasing remnants inside and along the highway center spectrum strip and elevate musical sensitivity across quiet intros and calm passages:

1. **Clean, Unbroken Horizontal Bars & Aliasing/Seam Elimination (`FR-001`–`FR-003`)**: Remove internal vertical dividing slits (`segF = fract(uNorm * 8.0)` / `segMask`) from `SPECTRUM_STRIP_GLSL` (`src/scenarios/solar-loom/shaders.ts`) so every horizontal bar renders as a solid, continuous glowing pill matching the glass-panel reference aesthetic without longitudinal grid lines. Widen longitudinal dark gaps slightly (`24` bars per `16 m` bank, crisp dark spacing), shift longitudinal Nyquist rolloff earlier (`smoothstep(0.18, 0.56, nyquistV)`) so distant mid-road bars merge smoothly before pixel interference/speckling occurs, cleanly retract zero-energy bands without phantom baseline stubs next to the white spine (`activeBar` smooth gate), and eliminate the `4 m` near/far overlap seam (`[580, 584] m`) in favor of a single clean cutoff (`580.0 m`).
2. **Expressive Intro & Calm-Passage Sensitivity with Climax Headroom (`FR-004`, `FR-005`)**: Slightly increase high-frequency spectral tilt in shared track analysis (`src/audio/analysis/analyze.ts`, `SPECTRUM_TILT_DB_PER_OCT: 1.8 → 2.5` above `200 Hz`, shared track-wide 98th-percentile reference unchanged), and add a deterministic, stateless slow local-context adaptive boost (`blur2` ~`7 s` over per-frame spectral peaks, capped at `~1.55x–1.75x`, gated cleanly by silence threshold) combined with perceptual logarithmic loudness compression inside `buildSpectrumEnvelope()` (`src/scenarios/solar-loom/analysis.ts`). This lifts calm intros and simple passages into clear `~25–55%` bar excursions while preserving silent rest (`0%`) and full climax headroom (`90–100%`).

## Technical Context

**Language/Version**: TypeScript 7.0 (strict mode, native Node `>= 24` type stripping for `server/` and `tests/`).

**Primary Dependencies**: React 19.3, Three.js 0.187 (WebGL 2 + GLSL ES 3.00), Vite 8.3; zero runtime backend dependencies; zero new packages introduced.

**Storage**: Non-persistent in-memory processing for timeline, spectrum, and world state; existing browser-local `sonora-audio-cache` IndexedDB (`500 MB` LRU, audio bytes only) and `localStorage` `sonora.volume` unchanged.

**Testing**: Node.js built-in test runner (`npm test` via `node --test tests/*.test.ts`), TypeScript compiler (`npm run typecheck`), Vite production build (`npm run build`), plus headless WebGL2 frame-by-frame GPU review harness (`.preview/solar-loom-review/capture.mjs`).

**Target Platform**: Modern WebGL 2-capable desktop and mobile browsers (`1080p` and HiDPI displays) + Node `>= 24` pure-logic verification.

**Project Type**: Client-heavy procedural 3D web application (`src/`, `shared/`) with auxiliary Node acquisition backend (`server/`).

**Performance Goals**: Sustain `60 FPS` at `1080p` (`0` extra draw calls, `0` per-frame heap allocations, slightly lower fragment shader ALU by removing per-fragment vertical segmentation math).

**Constraints**: Stateless arbitrary-time reconstruction (`sampleSpectrumAt`), deterministic song-signature identity (`stableSongSeed: true`, ADR 0013), zero modifications to sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`), zero added user controls, GLSL ES 3.00 derivative safety (`fwidth` computed prior to conditional `discard`).

**Scale/Scope**: Targeted edits across `src/audio/analysis/analyze.ts`, `src/scenarios/solar-loom/{analysis.ts,logic.ts,shaders.ts,scene.ts}`, unit tests (`tests/analyze.test.ts`, `tests/solar-loom.test.ts`), and project documentation (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`).

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Gate | Status | Compliance Notes |
|---|---|---|
| **I. World-First Musical Experience** | PASS | Keeps the spectrum embedded under the smoked-glass highway reflections while tightening fidelity to the reference bar aesthetic; zero user controls or UI sliders added. |
| **II. Strict Client-Side Processing** | PASS | All spectral tilt, local-context loudness shaping, and fragment rendering execute client-side; backend untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | Precomputed `100 Hz` `spectrumEnvelope` uses causal attack/decay + symmetric local-context `blur2` over immutable `TimelineData`, yielding bit-identical arbitrary-time lookup via `sampleSpectrumAt(analysis, t, out)`. Incrementing `solarLoomLogic.version` (`14 → 15`) with `stableSongSeed: true` follows ADR 0013 and Versioning rules. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | Only generic tonal tilt tuning happens in shared `analyze.ts` (preserving exact 5 baseline tracks and scalars); scenario-specific loudness shaping & GLSL visuals stay inside `src/scenarios/solar-loom/`; `voxel` and `synthwave` remain untouched. |
| **V. Ephemeral Music Data & Privacy** | PASS | No persistence added; envelopes remain strictly in-memory for the active session. |
| **VI. Lean Native Stack & Zero-Bloat** | PASS | Pure TypeScript + GLSL ES 3.00 on existing Three.js 0.187 / WebGL 2; zero new dependencies. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | Unit tests verify perceptual/adaptive dynamic invariants, silent-track zeroing, `v8..v15` `stableSongSeed` parity, and clean shader invariants (no vertical slit segmentation, single-threshold handover). |
| **Technology & Workflow Gates** | PASS | Mandatory `npm run typecheck`, `npm test`, and `npm run build` gates plus docs sync (`PRODUCT_SPEC.md`, `TECHNICAL_ARCHITECTURE.md`); zero private local reference names disclosed. |

*Post-Phase-1 Re-Check*: **PASS** — `data-model.md`, `contracts/spectrum-polish.md`, and `quickstart.md` satisfy all gates with zero exceptions.

## Project Structure

### Documentation (this feature)

```text
specs/015-solar-loom-spectrum-polish/
├── spec.md                              # Feature specification
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 root-cause & tuning decisions
├── data-model.md                        # Phase 1 envelope & bar layout entities/invariants
├── quickstart.md                        # Phase 1 automated & frame-by-frame validation guide
├── contracts/
│   └── spectrum-polish.md               # Module contracts for analyze.ts & solar-loom/*
└── tasks.md                             # Phase 2 output (/speckit-tasks - not created here)
```

### Source Code (repository root)

```text
src/
├── audio/
│   └── analysis/
│       └── analyze.ts                   # Tuned HF spectral tilt (+2.5 dB/oct > 200 Hz, unchanged 5 baseline tracks)
└── scenarios/
    └── solar-loom/
        ├── analysis.ts                  # Bounded local-context gain + perceptual log compression in buildSpectrumEnvelope()
        ├── logic.ts                     # solarLoomLogic.version: 14 -> 15 (stableSongSeed: true)
        ├── shaders.ts                   # Clean unbroken horizontal bars (no segMask), zero-floor retraction, earlier Nyquist merge, exact handover discard
        └── scene.ts                     # Single-threshold uRibbonHandover alignment with shader handover

tests/
├── analyze.test.ts                      # Updated HF tonal-balance verification alongside band-separation & silence checks
└── solar-loom.test.ts                   # v15 version/seed parity, calm-intro sensitivity vs climax headroom, clean unbroken bar shader checks

docs/
├── PRODUCT_SPEC.md                      # Sync Solar Loom summary (v15)
└── TECHNICAL_ARCHITECTURE.md            # Sync Section 5.3 / 9.2 Solar Loom v15 polish summary
```

**Structure Decision**: Keep whole-track FFT spectral tilt refinement in shared `src/audio/analysis/analyze.ts` (preserving exact baseline 5 tracks) while confining perceptual compression, local-context loudness boost, and clean horizontal bar rendering inside `src/scenarios/solar-loom/`.

## Complexity Tracking

*No Constitution Check violations — table omitted.*
