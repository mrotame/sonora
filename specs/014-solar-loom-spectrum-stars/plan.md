# Implementation Plan: The Solar Loom — Highway Spectrum Analyzer, Calm Starfield & Ending Sun Stability

**Branch**: `014-solar-loom-spectrum-stars` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [spec.md](./spec.md)

## Summary

Upgrade **The Solar Loom** (`solar-loom`, `version: 13 → 14`, `stableSongSeed: true`) across three targeted visual and analytical refinements without altering sibling scenarios or adding user controls:

1. **Smooth Smoked-Glass Highway & Continuous Mirrored Center Spectrum Analyzer (`FR-001`–`FR-004`)**: Extend the shared Worker STFT pass (`src/audio/analysis/analyze.ts`, `src/audio/intelligence/timeline.ts`, `src/world/generation/world.worker.ts`) with an optional `16`-band logarithmic spectrum (`28 Hz–12 kHz`) normalized to a single shared track-wide 98th-percentile reference with gentle high-frequency tonal balance, smoothed deterministically in `src/scenarios/solar-loom/analysis.ts` (`τ_attack = 30 ms`, `τ_decay = 210 ms`). Remove irregular deck lines/circuits/trusses from `RIBBON_FRAG` and render a shared `SPECTRUM_STRIP_GLSL` center display across both `RIBBON_FRAG` and `FAR_RIBBON_FRAG` featuring a crisp luminous white center spine, mirrored horizontal segmented bars (`bass → mid → treble → mid → bass`) within the central ~45% lane, distance-aware Nyquist blending to horizon fade, smoked-glass reflections over the display, and full thermal palette synchronization.
2. **Flicker-Free Background Starfield & Calm Cosmic Dust (`FR-005`, `FR-006`)**: Add unconditional pre-branch `fwidth(gDir)` pixel-footprint Gaussian filtering and energy-preserving attenuation across all three cube-projected star layers and diffraction glints in `SKY_DOME_FRAG`, paired with a slow, subtle, per-star phase-varied organic pulse (`~11–28 s` period, zero audio transient coupling), and slow/soften `DUST_VERT`/`DUST_FRAG`/`dustSparkle` to eliminate rapid particle strobing.
3. **Pulse-Free Living Star Through Track Endings (`FR-007`–`FR-009`)**: Eliminate single-frame silence-threshold and `musicEndFrame` step discontinuities on `valley`, `buildup`, and `climaxWeight` inside `analyzeSolarLoom()`, replace raw clamped end-of-track `bass`/`mid` corona/prominence jitter with precomputed smoothed, ending-damped `starCoronaEnvelope` and `starProminenceEnvelope` curves, and calibrate the `0.26` Stellar White stop & crossover gain in `SOLAR_PALETTE_GLSL` / `evalStarColors` / `STAR_UNIFIED_FRAG` so thermal cool-downs stay visually balanced without mid-transition bloom flashes.

## Technical Context

**Language/Version**: TypeScript 7.0 (strict mode, native Node `>= 24` type stripping for `server/` and `tests/`).

**Primary Dependencies**: React 19.3, Three.js 0.187 (WebGL 2 + GLSL ES 3.00), Vite 8.3; zero runtime backend dependencies; zero new packages introduced.

**Storage**: Non-persistent in-memory processing for timeline, spectrum, and world state; existing browser-local `sonora-audio-cache` IndexedDB (`500 MB` LRU, audio bytes only) and `localStorage` `sonora.volume` unchanged.

**Testing**: Node.js built-in test runner (`npm test` via `node --test tests/*.test.ts`), TypeScript compiler (`npm run typecheck`), and Vite production build (`npm run build`).

**Target Platform**: Modern WebGL 2-capable desktop and mobile browsers (`1080p` and HiDPI displays) + Node `>= 24` pure-logic verification.

**Project Type**: Client-heavy procedural 3D web application (`src/`, `shared/`) with auxiliary Node acquisition backend (`server/`).

**Performance Goals**: Sustain `60 FPS` at `1080p` (`0` extra draw calls, `0` per-frame heap allocations, `~3.8 MB` max 10-min `Float32Array` spectrum buffer in RAM).

**Constraints**: Stateless arbitrary-time reconstruction (`timeAt` / `sampleSpectrumAt`), deterministic song-signature seeding (`stableSongSeed: true`, ADR 0013), strict isolation between scenarios (`Voxel Dreamscape` and `Synthwave Dimension` untouched), no user-facing transport/mapping controls, GLSL ES 3.00 / WebGL 2 derivative safety (`fwidth` evaluated strictly before conditional `discard`).

**Scale/Scope**: Touches `src/audio/analysis/analyze.ts`, `src/audio/intelligence/timeline.ts`, `src/world/generation/world.worker.ts`, `src/scenarios/solar-loom/{analysis.ts,logic.ts,shaders.ts,scene.ts}`, and unit tests (`tests/analyze.test.ts`, `tests/solar-loom.test.ts`).

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Gate | Status | Compliance Notes |
|---|---|---|
| **I. World-First Musical Experience** | PASS | Embedded smoked-glass spectrum integrates diegetically into the 3D highway beneath reflections while the 3D orbital world, lighting, trajectory, and landmarks remain driven by holistic musical structure; zero new user controls added. |
| **II. Strict Client-Side Processing** | PASS | Multi-band FFT spectrum extraction, ballistics, and rendering run strictly client-side (Web Worker + WebGL 2); acquisition backend untouched. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | Audio SHA-256 identity, `stableSongSeed: true` (ADR 0013), and `100 Hz` precomputed `spectrumEnvelope` / `starCoronaEnvelope` / `starProminenceEnvelope` ensure bit-identical arbitrary-time reconstruction with zero frame-history state or `Math.random()`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | Signal-level logarithmic band extraction stays in shared `src/audio/analysis/analyze.ts` + `Timeline` (optional `spectrum` field); Solar Loom interpretation/ballistics stay in `solar-loom/analysis.ts` and shaders/uniforms in `shaders.ts` / `scene.ts`; sibling scenarios (`voxel`, `synthwave`) completely isolated and unchanged. |
| **V. Ephemeral Music Data & Privacy** | PASS | Spectrum data lives strictly in memory for the current session and is discarded on disposal; no persistence added. |
| **VI. Lean Native Stack & Zero-Bloat** | PASS | Pure TypeScript + GLSL ES 3.00 on existing Three.js 0.187 / WebGL 2; zero external libraries or post-processing packages added. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | Single-Worker model preserved (`world.worker.ts` transfers `spectrum.data.buffer`); unit tests in `tests/analyze.test.ts` and `tests/solar-loom.test.ts` validate determinism, band separation, shader invariants, smooth ending continuity, and hue purity. |
| **Technology & Workflow Gates** | PASS | `npm run typecheck`, `npm test`, and `npm run build` remain mandatory; `solarLoomLogic.version` increments `13 → 14`; private local reference non-disclosure rules respected (`0` external game names/paths referenced). |

*Post-Phase-1 Re-Check*: **PASS** — `data-model.md`, `contracts/audio-spectrum.md`, `contracts/solar-loom-visuals.md`, and `quickstart.md` preserve every gate without exceptions.

## Project Structure

### Documentation (this feature)

```text
specs/014-solar-loom-spectrum-stars/
├── spec.md                              # Feature specification & clarifications
├── plan.md                              # This file (/speckit-plan output)
├── research.md                          # Phase 0 technical decisions & rationale
├── data-model.md                        # Phase 1 entities, fields & invariants
├── quickstart.md                        # Phase 1 validation & inspection guide
├── contracts/
│   ├── audio-spectrum.md                # Shared TimelineSpectrumData & Worker contract
│   └── solar-loom-visuals.md            # Solar Loom v14 analysis & shader contracts
└── tasks.md                             # Phase 2 output (/speckit-tasks - not created here)
```

### Source Code (repository root)

```text
src/
├── audio/
│   ├── analysis/
│   │   └── analyze.ts                   # +16-band logarithmic spectrum extraction (shared ref + tonal tilt)
│   └── intelligence/
│       └── timeline.ts                  # +optional TimelineSpectrumData & Timeline.evaluateSpectrum(t, out)
├── world/
│   └── generation/
│       └── world.worker.ts              # Transfer optional spectrum.data.buffer alongside baseline tracks
└── scenarios/
    └── solar-loom/
        ├── analysis.ts                  # +spectrumEnvelope ballistics, starCorona/Prominence envelopes, smooth ending/silence gating
        ├── logic.ts                     # version: 14 (stableSongSeed: true), softened dustSparkle driver
        ├── shaders.ts                   # Smooth smoked-glass + SPECTRUM_STRIP_GLSL (near/far), fwidth-filtered starfield + slow pulse, calmed dust, balanced white-crossover palette
        └── scene.ts                     # uSpectrum[16] uniform wiring, ending-damped solar uniforms, balanced evalStarColors

tests/
├── analyze.test.ts                      # Logarithmic band separation, shared dynamic reference, silent track & evaluateSpectrum tests
└── solar-loom.test.ts                   # v14 version/seed parity, spectrum strip & clean deck checks, starfield fwidth/pulse, ending continuity & white-crossover luminance checks
```

**Structure Decision**: Keep signal-level logarithmic spectrum extraction in the shared Audio Processing Engine (`src/audio/analysis/analyze.ts`, `src/audio/intelligence/timeline.ts`) as an optional field on `TimelineData` so no scenario duplicates FFT logic (`create-or-update-scenario` rule), while isolating all Solar Loom ballistics, smooth ending envelopes, and GLSL shader updates cleanly inside `src/scenarios/solar-loom/`.

## Complexity Tracking

*No Constitution Check violations — table omitted.*
