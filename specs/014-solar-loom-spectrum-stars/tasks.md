# Tasks: The Solar Loom — Highway Spectrum Analyzer, Calm Starfield & Ending Sun Stability

**Input**: Design documents from `/specs/014-solar-loom-spectrum-stars/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Unit tests in `tests/analyze.test.ts` and `tests/solar-loom.test.ts` are included per Constitution Principle VII and [quickstart.md](./quickstart.md).

**Organization**: Tasks are grouped by phase and user story (`US1`, `US2`, `US3`) so each story can be implemented and validated cleanly against its acceptance criteria.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`; omitted in Setup, Foundational, and Polish phases)

---

## Phase 1: Setup (Scenario Versioning & Baseline)

**Purpose**: Establish baseline verification and increment Solar Loom scenario version (`13 → 14`) under ADR 0013 (`stableSongSeed: true`).

- [X] T001 Verify clean baseline gates (`npm run typecheck`, `npm test`, `npm run build`) before edits in package.json
- [X] T002 Increment `solarLoomLogic.version` from `13` to `14` while preserving `stableSongSeed: true` in src/scenarios/solar-loom/logic.ts

---

## Phase 2: Foundational (Shared Multi-Band Audio Spectrum Pipeline)

**Purpose**: Extend shared whole-track FFT analysis and `Timeline` with optional 16-band logarithmic spectrum extraction and zero-copy Worker transfer (`contracts/audio-spectrum.md`).

**⚠️ CRITICAL**: User Story 1 depends on `TimelineData.spectrum` and `Timeline.evaluateSpectrum(t, out)`. Sibling scenarios (`voxel`, `synthwave`) and existing 5-track outputs must remain untouched.

- [X] T003 Add `SPECTRUM_BAND_COUNT = 16`, optional `TimelineSpectrumData` fields (`TimelineSpectrumData.bands`, `TimelineSpectrumData.rate`, `TimelineSpectrumData.data`, `TimelineData.spectrum` per [data-model.md](./data-model.md)), and `Timeline.evaluateSpectrum(t, out)` in src/audio/intelligence/timeline.ts
- [X] T004 Implement 16-band logarithmic spectrum extraction (`28 Hz–12,000 Hz`, gentle `+1.8 dB/octave` tilt above `250 Hz`, single shared track-wide 98th-percentile dynamic reference, preserving exact 5 baseline tracks and scalars) populating `TimelineData.spectrum` per [data-model.md](./data-model.md) (`TimelineSpectrumData.bands`, `TimelineSpectrumData.rate`, `TimelineSpectrumData.data`) in src/audio/analysis/analyze.ts
- [X] T005 Clone and zero-copy transfer optional `data.spectrum.data.buffer` alongside baseline track buffers in src/world/generation/world.worker.ts
- [X] T006 [P] Add unit tests for logarithmic band separation (`80 Hz`, `800 Hz`, `5,000 Hz`), shared track-wide dynamic scaling, silent-track zeroing, `Timeline.evaluateSpectrum`, and absent-spectrum fallback in tests/analyze.test.ts

**Checkpoint**: Shared multi-band spectrum extraction and Worker transfer complete; `npm run typecheck` and `npm test` (analyze suite) pass.

---

## Phase 3: User Story 1 - Smooth Glass Highway with Continuous Mirrored Center Spectrum Analyzer (Priority: P1) 🎯 MVP

**Goal**: Replace irregular center deck lines with a smooth dark smoked-glass plate containing a continuous, mirrored, real-time 16-band spectrum analyzer (`bass → mid → treble → mid → bass`) with a crisp white center spine from foreground through far horizon dissolve, synced to the active thermal palette.

**Independent Test**: Play dynamic bass/mid/treble passages across all five thermal color phases (`Blue`, `Stellar White`, `Gold`, `Orange`, `Crimson`) and verify zero irregular deck lines, intact side LED rails and reflections, symmetric mirrored bar responsiveness, and seamless near/far continuity to the horizon.

### Implementation & Tests for User Story 1

- [X] T007 [US1] Add `SOLAR_LOOM_SPECTRUM_BANDS = 16`, `SolarLoomAnalysis.spectrumBands`, `SolarLoomAnalysis.spectrumEnvelope` (causal `30 ms` attack / `210 ms` decay ballistics, smooth silence/`musicEndS` taper, deterministic fallback from 5 tracks when `TimelineData.spectrum` is absent per [data-model.md](./data-model.md)), and stateless `sampleSpectrumAt(analysis, timeS, out)` in src/scenarios/solar-loom/analysis.ts
- [X] T008 [US1] Remove `circuitPattern`, `trussDiagA`, `trussDiagB`, `trussCross`, `fineGoldThreads`, and `redLines` from `RIBBON_FRAG`, and implement shared `SPECTRUM_STRIP_GLSL` (`evalHighwaySpectrum`) with `uniform float uSpectrum[16]`, crisp white center spine (`absU <= 0.014`), mirrored segmented bars (`absU ∈ [0.024, 0.324]`, `bass → mid → treble → mid → bass` along `vUv.y`), `fwidth`-based Nyquist blending, and smoked-glass reflection layering across both `RIBBON_FRAG` and `FAR_RIBBON_FRAG` in src/scenarios/solar-loom/shaders.ts
- [X] T009 [US1] Add `uSpectrum` (`Float32Array(16)`) uniform to `ribbonMat` and `farRibbonMat` and update it statelessly via `sampleSpectrumAt` in `SolarLoomScene.update()` (zero per-frame allocations) in src/scenarios/solar-loom/scene.ts
- [X] T010 [US1] Update `solarLoomLogic.version` assertions (`13 → 14` with `v8..v14` `stableSongSeed` parity), replace legacy `RIBBON_FRAG` `trussDiagA` assertions with clean-deck checks, and add unit tests for `spectrumEnvelope` attack/decay ballistics, `sampleSpectrumAt` arbitrary-time reconstruction, and `RIBBON_FRAG` / `FAR_RIBBON_FRAG` `SPECTRUM_STRIP_GLSL` parity in tests/solar-loom.test.ts

**Checkpoint**: User Story 1 complete — clean smoked-glass highway and continuous mirrored center spectrum analyzer work end-to-end across near and far ribbons.

---

## Phase 4: User Story 2 - Flicker-Free Background Stars with Gentle Slow Pulse (Priority: P1)

**Goal**: Eliminate rapid single-pixel popping and static-snow shimmer ("chuvisco") across background stars and nearby cosmic dust particles, replacing fast shimmer/strobing with a subtle, unhurried, per-star organic pulse.

**Independent Test**: Sweep across wide FOV surges (`62°–139°`), banked turns, and `360°` corkscrew rolls on `1×` and HiDPI displays; verify zero single-pixel popping or transient dust strobing while background stars maintain a slow, serene breathing pulse.

### Implementation & Tests for User Story 2

- [X] T011 [US2] Upgrade `starLayer()` in `SKY_DOME_FRAG` with unconditional pre-branch `fwDir = max(length(fwidth(gDir)), 1e-4)` pixel-footprint Gaussian & glint filtering, energy-conserving area attenuation `(baseSigma / effSigma)^2`, and slow per-star phase-varied organic pulse (`omega ∈ [0.22, 0.55] rad/s`, zero audio transient coupling per [data-model.md](./data-model.md)) in src/scenarios/solar-loom/shaders.ts
- [X] T012 [US2] Slow `vSpark` frequency (`0.35 + 0.55 * aSeed.x`), tighten energy-preserving `subPxFade` attenuation on distant motes in `DUST_VERT`, and narrow twinkle modulation in `DUST_FRAG` per [data-model.md](./data-model.md) in src/scenarios/solar-loom/shaders.ts
- [X] T013 [P] [US2] Soften `dustSparkle` calculation in `solarLoomLogic.interpret()` so nearby dust particles no longer strobe rapidly on high-frequency transients in src/scenarios/solar-loom/logic.ts
- [X] T014 [US2] Add unit tests verifying unconditional pre-branch `fwidth(gDir)` starfield filtering, slow organic star pulse (without `uFluxGlow` strobing), and calmed cosmic dust frequencies in tests/solar-loom.test.ts

**Checkpoint**: User Story 2 complete — background starfield and cosmic dust remain calm, steady, and shimmer-free under wide FOV sweeps and 360° rolls.

---

## Phase 5: User Story 3 - Calm, Pulse-Free Living Star Through Track Endings (Priority: P2)

**Goal**: Ensure the Living Star's angular radius, corona halo, prominences, brightness, and sunbeams settle smoothly and monotonically through the final seconds and 5-second post-music epilogue across fade-outs, intense climaxes, abrupt cuts, and trailing silence.

**Independent Test**: Inspect the final `15 s` before music end through the `5 s` epilogue across calm fade-out, intense climax, abrupt cut, and trailing-silence tracks; verify zero sudden star radius snaps, corona/sunbeam jitters, or mid-cooldown white-crossover bloom surges.

### Implementation & Tests for User Story 3

- [X] T015 [US3] Replace single-frame `SILENCE_LEVEL` and `musicEndFrame` step resets on `SolarLoomAnalysis.valley`, `SolarLoomAnalysis.buildup`, and `SolarLoomAnalysis.climaxWeight` with continuous `smoothstep` silence gating and ending taper inside `analyzeSolarLoom()`, extend `SolarLoomAnalysis.starHeat` cool-down gracefully to shorter tracks (`musicEndS >= 6`), and precompute `SolarLoomAnalysis.starCoronaEnvelope` and `SolarLoomAnalysis.starProminenceEnvelope` (damped smoothly to `0` across `[musicEndS - 1.5, musicEndS + 2.5]` per [data-model.md](./data-model.md)) in src/scenarios/solar-loom/analysis.ts
- [X] T016 [US3] Calibrate the `0.26` Stellar White stop (`whiteCore`, `whiteHot`) and smooth crossover luminance gain in `SOLAR_PALETTE_GLSL` and `STAR_UNIFIED_FRAG` so thermal cooling across `0.26` preserves hue purity (`B >= G >= R` below `0.26`, `max - min <= 0.05` at `0.26`, `R >= G >= B` above `0.26`) without a bloom threshold surge per [data-model.md](./data-model.md) in src/scenarios/solar-loom/shaders.ts
- [X] T017 [US3] Synchronize `evalStarColors` (`whiteCore` / `whiteHot` stop calibration) and drive `uCoronaPulse`, `uProminenceWave`, and `postFrame.coronaPulse` from `starCoronaEnvelope` and `starProminenceEnvelope` in `SolarLoomScene.update()` in src/scenarios/solar-loom/scene.ts
- [X] T018 [US3] Add unit tests verifying smooth continuity (no step jumps) of `valley`, `buildup`, `climaxWeight`, `starHeat`, `starCoronaEnvelope`, `starProminenceEnvelope`, and `computeFovCompensatedStarRadiusRad` across calm fade-out, abrupt high-energy cut, and trailing-silence endings, plus balanced white-crossover luminance and hue purity in tests/solar-loom.test.ts

**Checkpoint**: User Story 3 complete — Living Star transitions smoothly and predictably through every track ending and epilogue.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Synchronize project documentation and run final full verification gates (`quickstart.md`).

- [X] T019 [P] Update `The Solar Loom` entry (`version: 14`) and shared optional `TimelineData.spectrum` note in docs/PRODUCT_SPEC.md
- [X] T020 [P] Update Section 5.3 / 9.2 (`solar-loom` `version: 14`, spectrum analyzer, anti-aliased starfield, and ending solar stabilization) in docs/TECHNICAL_ARCHITECTURE.md
- [X] T021 Run full verification gates (`npm run typecheck`, `npm test`, `npm run build`) and verify zero sibling regressions (`tests/world.test.ts`, `tests/voxel.test.ts`) and non-disclosure compliance per specs/014-solar-loom-spectrum-stars/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately; `T002` (`version: 14`) can run after `T001`.
- **Foundational (Phase 2)**: Depends on Phase 1 (`T003` -> `T004` -> `T005`; `T006` can run in parallel once `T003`/`T004` interfaces are set). **BLOCKS User Story 1**.
- **User Story 1 (Phase 3, P1)**: Depends on Phase 2 (`T007` -> `T008` -> `T009` -> `T010`).
- **User Story 2 (Phase 4, P1)**: Can proceed independently of User Story 1 on logic (`T013`), while edits to shared `shaders.ts` (`T011`, `T012`) and `tests/solar-loom.test.ts` (`T014`) sequence cleanly after `T008`/`T010`.
- **User Story 3 (Phase 5, P2)**: `T015` (`analysis.ts`) sequences after `T007`; `T016` (`shaders.ts`) after `T011`/`T012`; `T017` (`scene.ts`) after `T009`, `T015`, `T016`; `T018` (`tests/solar-loom.test.ts`) after `T014`–`T017`.
- **Polish (Phase 6)**: Depends on Phases 3, 4, and 5 (`T019` and `T020` parallel, followed by `T021`).

### Parallel Opportunities

- **Foundational**: `T006` (`tests/analyze.test.ts`) can be written in parallel with `T005` (`world.worker.ts`) after `T003`/`T004`.
- **Cross-story**: Once Phase 2 completes, `T013` (`logic.ts` for US2) has no file overlap with US1 (`T007`–`T010`) and can run in parallel.
- **Polish**: `T019` (`docs/PRODUCT_SPEC.md`) and `T020` (`docs/TECHNICAL_ARCHITECTURE.md`) edit independent files and run in parallel.

---

## Parallel Example: Foundational & Story Overlap

```text
# After T003 & T004 complete:
Task T005: "Clone and zero-copy transfer optional data.spectrum.data.buffer in src/world/generation/world.worker.ts"
Task T006: "Add unit tests for logarithmic band separation... in tests/analyze.test.ts"

# Alongside US1 implementation (different file from analysis.ts / shaders.ts / scene.ts):
Task T013: "Soften dustSparkle calculation in solarLoomLogic.interpret() in src/scenarios/solar-loom/logic.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete **Phase 1: Setup** (`T001`–`T002`)
2. Complete **Phase 2: Foundational** (`T003`–`T006`)
3. Complete **Phase 3: User Story 1** (`T007`–`T010`)
4. **STOP and VALIDATE**: Run `npm run typecheck`, `npm test`, and inspect the smooth smoked-glass highway + mirrored center spectrum analyzer visually (`SC-001`, `SC-002`).

### Incremental Delivery

1. Setup + Foundational → Multi-band `Timeline.evaluateSpectrum` pipeline ready.
2. Add **User Story 1** → Smooth glass deck & continuous mirrored spectrum strip (`SC-001`, `SC-002`).
3. Add **User Story 2** → Flicker-free pixel-filtered starfield & calm dust (`SC-003`).
4. Add **User Story 3** → Smooth, pulse-free Living Star endings & balanced cooldown luminance (`SC-004`).
5. **Polish (`T019`–`T021`)** → Sync documentation and pass all verification gates (`SC-005`).
