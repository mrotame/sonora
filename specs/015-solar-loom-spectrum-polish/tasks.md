# Tasks: The Solar Loom — Calm-Passage Spectrum Sensitivity & Clean Bar Rendering

**Input**: Design documents from `/specs/015-solar-loom-spectrum-polish/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/spectrum-polish.md](./contracts/spectrum-polish.md), [quickstart.md](./quickstart.md)

**Tests**: Automated invariant unit tests in `tests/analyze.test.ts` and `tests/solar-loom.test.ts` plus headless GPU frame-by-frame inspection per Constitution Principle VII and [quickstart.md](./quickstart.md).

**Organization**: Tasks are grouped by user story (`US1`, `US2`) so each visual/analytical improvement can be verified cleanly against its acceptance criteria.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`; omitted in Setup and Polish phases)

---

## Phase 1: Setup (Scenario Versioning & Baseline)

**Purpose**: Establish baseline verification and increment The Solar Loom scenario version (`14 → 15`) under ADR 0013 (`stableSongSeed: true`).

- [X] T001 Verify clean baseline gates (`npm run typecheck`, `npm test`, `npm run build`) before edits in package.json
- [X] T002 Increment `solarLoomLogic.version` from `14` to `15` while preserving `stableSongSeed: true` in src/scenarios/solar-loom/logic.ts

---

## Phase 2: User Story 1 - Clean, Artifact-Free Center Spectrum Bars Without Grid or Circuit Remnants (Priority: P1) 🎯 MVP

**Goal**: Remove internal vertical dividing lines (`segMask` / `fract(uNorm * 8.0)`), mid-distance Nyquist stippling/moiré, ghost baseline stubs beside the white spine, and the `4 m` near/far ribbon overlap seam so every horizontal bar reads as a crisp, unbroken glowing bar on dark smoked glass from foreground to horizon.

**Independent Test**: Render curved, straight, silent, calm, and climax highway stretches from near foreground through horizon dissolve; confirm unbroken horizontal bars (zero vertical grooves), zero stippled mid-distance aliasing, clean spine edges in silence, and zero handover seams at `580 m`.

### Implementation & Tests for User Story 1

- [X] T003 [US1] Remove vertical bar slicing (`segF = fract(uNorm * 8.0)`, `nyquistU`, `segDetail`, `segGap`, `segMask`) from `SPECTRUM_STRIP_GLSL` (`evalHighwaySpectrum`), replace the `0.045` floor with clean zero-signal retraction (`activeBar`), refine bank layout (`24` bars per `16 m` bank, `gapV >= 0.24`, earlier `barDetail` Nyquist merge `smoothstep(0.18, 0.56, nyquistV)`), and switch near/far handover discards to single cutoff `uHandoverRange.x` in `RIBBON_FRAG` and `FAR_RIBBON_FRAG` per [data-model.md](./data-model.md) (Section 3) in src/scenarios/solar-loom/shaders.ts
- [X] T004 [US1] Align `uRibbonHandover` single-threshold cutoff (`580.0`) on `ribbonMat` and `farRibbonMat` (depends on T003) in src/scenarios/solar-loom/scene.ts
- [X] T005 [US1] Update `solarLoomLogic.version` checks (`14 → 15`, `v8..v15` `stableSongSeed` parity) and add shader contract tests verifying zero longitudinal bar slicing (`fract(uNorm * 8.0)` / `segMask`), clean zero-floor retraction, and single-threshold ribbon handover parity in tests/solar-loom.test.ts

**Checkpoint**: User Story 1 complete — center spectrum bars are solid, moiré-free, and seam-free from foreground to horizon fade.

---

## Phase 3: User Story 2 - Expressive Spectrum Sensitivity in Intros and Calm Passages (Priority: P1)

**Goal**: Make the mirrored spectrum bars noticeably expressive and responsive across bass, midrange, and treble during quiet intros and simple passages while keeping silent intervals strictly calm (`0%`) and preserving clear dynamic headroom into full-power climaxes.

**Independent Test**: Play/analyze quiet intros, midrange/treble calm passages, silent intervals, and full drops; confirm dominant calm bars reach `~25–55%` half-width (compared to `< 15%` before), silent intervals stay `0%`, and drops still expand distinctly to `90–100%` without pegging into a solid wall.

### Implementation & Tests for User Story 2

- [X] T006 [P] [US2] Tune high-frequency tonal tilt (`SPECTRUM_TILT_DB_PER_OCT = 2.5` above `SPECTRUM_TILT_REF_HZ = 200` Hz, bounded cap `4.5`) for `TimelineData.spectrum` per [data-model.md](./data-model.md) (Section 1, preserving all 5 baseline tracks and scalars bit-exact) in src/audio/analysis/analyze.ts
- [X] T007 [US2] Add deterministic `blur2` (`7.0 s`) local-context adaptive gain (`1.0x..1.65x` bounded against active track ceiling) and perceptual logarithmic loudness compression (`log1p(5.5 * x) / log1p(5.5)`) gated by silence/ending into `buildSpectrumEnvelope()` for `SolarLoomAnalysis.spectrumEnvelope` per [data-model.md](./data-model.md) (Section 2) in src/scenarios/solar-loom/analysis.ts
- [X] T008 [US2] Calibrate `pow(effAmp, 0.92)` amplitude-to-width curve in `SPECTRUM_STRIP_GLSL` (`evalHighwaySpectrum`) so lifted perceptual calm envelopes and full climax excursions map cleanly onto bar excursion (depends on T003, T007) in src/scenarios/solar-loom/shaders.ts
- [X] T009 [P] [US2] Verify updated HF tonal tilt, logarithmic band separation (`80 Hz`, `800 Hz`, `5,000 Hz`), shared dynamic reference, and silent-track zeroing on `TimelineData.spectrum` in tests/analyze.test.ts
- [X] T010 [US2] Add unit tests validating calm-passage sensitivity lift (~25% amplitude track), silent-interval strict zeroing, preserved climax headroom (`max_calm < max_climax`), and arbitrary-timestamp `sampleSpectrumAt` determinism on `SolarLoomAnalysis.spectrumEnvelope` (depends on T007) in tests/solar-loom.test.ts

**Checkpoint**: User Story 2 complete — intro and calm passages drive lively, balanced bass/mid/treble bars with clean silence zeroing and clear climax contrast.

---

## Phase 4: Polish & Cross-Cutting Verification

**Purpose**: Synchronize project documentation and run final automated + frame-by-frame GPU verification ([quickstart.md](./quickstart.md)).

- [X] T011 [P] Update `The Solar Loom` summary (`version: 15`, calm-passage perceptual spectrum sensitivity and unbroken bar polish) in docs/PRODUCT_SPEC.md
- [X] T012 [P] Update Section 5.3 / 9.2 (`solar-loom` `version: 15`, unbroken bar rendering, `580 m` single handover, and perceptual + local-context envelope shaping) in docs/TECHNICAL_ARCHITECTURE.md
- [X] T013 Run full verification gates (`npm run typecheck`, `npm test`, `npm run build`), capture post-fix `1 s` headless GPU frames (`node .preview/solar-loom-review/capture.mjs frames_v15_1s 0 243 1`), and inspect intro, calm, curve handover, and climax contact sheets/frames per specs/015-solar-loom-spectrum-polish/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: `T001` → `T002` — completes before any story implementation.
- **User Story 1 (Phase 2)** and **User Story 2 (Phase 3)**: Can proceed in parallel or sequentially after Phase 1 (`T008` in US2 shares `shaders.ts` after `T003` in US1 to avoid conflicting edits on `SPECTRUM_STRIP_GLSL`).
- **Polish (Phase 4)**: Depends on `T003–T010` completion (`T011` and `T012` parallelizable; `T013` runs final checks and frame inspection).

### Parallel Opportunities

- `T006` (`src/audio/analysis/analyze.ts`) and `T003` (`src/scenarios/solar-loom/shaders.ts`) touch completely separate files and can run in parallel.
- `T009` (`tests/analyze.test.ts`) can run in parallel with `T007`/`T008`.
- `T011` (`docs/PRODUCT_SPEC.md`) and `T012` (`docs/TECHNICAL_ARCHITECTURE.md`) can run in parallel before `T013`.

---

## Parallel Example: User Story 1 & User Story 2

```text
After T001-T002:
  Batch A: T003 (shaders.ts US1 clean bars) + T006 (analyze.ts US2 HF tilt)
  Batch B: T004 (scene.ts handover) + T007 (analysis.ts US2 perceptual/context envelope) + T009 (tests/analyze.test.ts)
  Batch C: T008 (shaders.ts US2 curve alignment) + T005/T010 (tests/solar-loom.test.ts)
  Batch D: T011 (PRODUCT_SPEC.md) + T012 (TECHNICAL_ARCHITECTURE.md) -> T013 (gates + GPU frame sweep)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (`T001–T002`).
2. Complete Phase 2 (`T003–T005`) to eliminate all grid/moiré/stub/handover visual bugs on the road first.
3. Proceed immediately to Phase 3 (`T006–T010`) so intro and calm sensitivity gains are verified cleanly over the solid bar rendering.
4. Finish with Phase 4 (`T011–T013`) documentation sync, full build/test gates, and GPU frame-by-frame visual verification.
