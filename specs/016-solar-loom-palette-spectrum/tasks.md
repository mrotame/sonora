# Tasks: The Solar Loom — Golden Mid-Speed Palette & High-Speed Spectrum Motion

**Input**: Design documents from `/specs/016-solar-loom-palette-spectrum/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/palette-spectrum.md](./contracts/palette-spectrum.md), [quickstart.md](./quickstart.md)

**Tests**: Automated invariant unit tests in `tests/solar-loom.test.ts` plus full quality gates and visual motion checks per Constitution Principle VII and [quickstart.md](./quickstart.md).

**Organization**: Tasks are grouped by user story (`US1`, `US2`) so each visual fix can be implemented, reasoned about, and verified independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`; omitted in Setup and Polish phases)

---

## Phase 1: Setup (Scenario Versioning & Baseline)

**Purpose**: Verify a clean pre-edit baseline and increment The Solar Loom scenario version (`16 → 17`) under ADR 0013 (`stableSongSeed: true`).

- [X] T001 Verify clean baseline gates (`npm run typecheck`, `npm test`, `npm run build`) before edits in package.json
- [X] T002 Increment `solarLoomLogic.version` from `16` to `17` while preserving `stableSongSeed: true` per [contracts/palette-spectrum.md](./contracts/palette-spectrum.md) in src/scenarios/solar-loom/logic.ts

---

## Phase 2: User Story 1 - Active Golden Yellow Mid-Regime with Brief White Crossover Transition (Priority: P1) 🎯 MVP

**Goal**: Replace the wide `0.26` White plateau with a brief zero-plateau crossover at `0.18` and establish four unmistakable active thermal regimes (**Supernova Blue** calm, **Golden Yellow** medium/medium-speed, **Solar Orange** intense, **Red Giant Crimson** extreme) across the Living Star, sunlight, highway accents, spectrum bars, clouds, and glass reflections.

**Independent Test**: Sweep dynamic, quiet-ambient, and calm-ending tracks across calm intros/valleys, medium-speed grooves, intense builds, and extreme climaxes; verify hue purity (`B >= G >= R` below `0.18`, neutral `0.18` crossover, `R >= G >= B` at/above `0.18`), `starHeat` placement in `[0.32, 0.56]` for medium-speed passages, and saturated Golden Yellow rendering free of washed-out white.

### Implementation & Tests for User Story 1

- [X] T003 [P] [US1] Re-architect `SOLAR_PALETTE_GLSL` (`Thermal Palette Stop Table.tW`, `Thermal Palette Stop Table.tG`, `Thermal Palette Stop Table.tO`, `Thermal Palette Stop Table.tR`, `Thermal Palette Stop Table.goldCore`, `Thermal Palette Stop Table.goldHot`, `Thermal Palette Stop Table.goldRim`, `aGold`/`bGold`) for a narrow `0.18` White crossover and saturated `[0.30, 0.56]` Golden Yellow plateau, and update `crossoverCalm`, `warmPhase`, `iceMix`, `fireMix`, `coolFade`, `coolFactor`, and `skyNebulaDualPalette` thresholds per [data-model.md](./data-model.md) in src/scenarios/solar-loom/shaders.ts
- [X] T004 [P] [US1] Update `evalStarColors()` (`Thermal Palette Stop Table.tW`, `Thermal Palette Stop Table.tG`, `Thermal Palette Stop Table.tO`, `Thermal Palette Stop Table.tR`, `outCore`, `outAccent`) and shift `flareStrength` warm ramp (`0.18..0.85`) per [data-model.md](./data-model.md) and [contracts/palette-spectrum.md](./contracts/palette-spectrum.md) in src/scenarios/solar-loom/scene.ts
- [X] T005 [P] [US1] Recalibrate `starHeat` (`Four-Regime Thermal Curve.localHeat`, `Four-Regime Thermal Curve.starHeat`, `Four-Regime Thermal Curve.intensityCeiling`, `Four-Regime Thermal Curve.isCalmEnding`) incorporating `musicalPace` (`0.22` weight) and realigning `goldenBand` and `isIntense` per [data-model.md](./data-model.md) in src/scenarios/solar-loom/analysis.ts
- [X] T006 [P] [US1] Align `CRYSTAL_HEAT_CUTOFF` and cool crystal thermal attenuation below the `[0.30, 0.56]` Golden Yellow regime per [contracts/palette-spectrum.md](./contracts/palette-spectrum.md) in src/scenarios/solar-loom/geometry.ts
- [X] T007 [US1] Update `solarLoomLogic.version` assertions (`17`, `v8..v17` `stableSongSeed` parity) and expand palette hue-purity (`0.18` white crossover, `[0.30, 0.56]` Golden Yellow plateau, luminance balance) and 4-regime `starHeat` calibration tests (depends on T002, T003, T004, T005, T006) in tests/solar-loom.test.ts

**Checkpoint**: User Story 1 complete — calm = Supernova Blue, medium/medium-speed = saturated Golden Yellow, intense = Solar Orange, extreme = Red Giant Crimson, with White strictly as a brief transition.

---

## Phase 3: User Story 2 - Freeze-Free Track Spectrum Bar Motion at High Speed (Priority: P1)

**Goal**: Eliminate high-speed stroboscopic lockup ("wagon-wheel lock", such as `144 km/h` = `1.00` bar/frame) on the center highway spectrum bars by blending road-anchored octave bar densities (`24 → 12 → 6` bars per `16 m` bank) smoothly with instantaneous track speed `uTrackSpeedMs`.

**Independent Test**: Inspect spectrum bar motion and shader behavior across `60 km/h`, `120 km/h`, `144 km/h`, and `240 km/h` (`60 FPS` pacing); verify world-anchored `vUv.y = s / 8.0` stays preserved, temporal displacement remains below `0.42` bar pitches per frame at every active octave, zero freezing or reverse crawling occurs, and bars remain crisp and reactive across all 16 frequency bands.

### Implementation & Tests for User Story 2

- [X] T008 [P] [US2] Add deterministic `uTrackSpeedMs` uniform (`Speed-Adaptive Highway Spectrum Pattern.uTrackSpeedMs`) evaluated statelessly from `path.distanceAt` around `trackTime` and bound to both `ribbonMat` and `farRibbonMat` per [data-model.md](./data-model.md) and [contracts/palette-spectrum.md](./contracts/palette-spectrum.md) (depends on T004) in src/scenarios/solar-loom/scene.ts
- [X] T009 [P] [US2] Implement Speed-Adaptive Octave Merging (`24 → 12 → 6` bars per `16 m` bank via `Speed-Adaptive Highway Spectrum Pattern.wOct1`, `Speed-Adaptive Highway Spectrum Pattern.wOct2`, widened 16-band pooling kernel, and `Speed-Adaptive Highway Spectrum Pattern.gapExtra`, preserving `Speed-Adaptive Highway Spectrum Pattern.vUv.y`) inside `SPECTRUM_STRIP_GLSL` per [data-model.md](./data-model.md) (depends on T003) in src/scenarios/solar-loom/shaders.ts
- [X] T010 [US2] Add unit and shader-contract tests verifying `uTrackSpeedMs` uniform binding on both ribbon materials, `24 → 12 → 6` octave blending thresholds (`60–240 km/h`), preserved unbroken horizontal bar rules, and arbitrary-timestamp speed/spectrum determinism (depends on T008, T009) in tests/solar-loom.test.ts

**Checkpoint**: User Story 2 complete — highway spectrum bars stay crisply separated, world-anchored, and smoothly streaming across `60–240 km/h` without stroboscopic freezing.

---

## Phase 4: Polish & Cross-Cutting Verification

**Purpose**: Synchronize project documentation and run mandatory verification gates plus visual inspection ([quickstart.md](./quickstart.md)).

- [X] T011 [P] Update `The Solar Loom` summary (`version: 17`, four active thermal regimes with brief White crossover, and speed-adaptive `24 → 12 → 6` octave spectrum continuity) in docs/PRODUCT_SPEC.md
- [X] T012 [P] Update `solar-loom` `v17` architectural summary (`uTrackSpeedMs`, octave spectrum layout, and recalibrated `starHeat` / palette stops) in docs/TECHNICAL_ARCHITECTURE.md
- [X] T013 Run full mandatory gates (`npm run typecheck`, `npm test`, `npm run build`), verify zero regressions to sibling scenarios, and perform visual frame/motion verification across calm, medium-speed, `144 km/h`, `240 km/h`, and climax passages per specs/016-solar-loom-palette-spectrum/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: `T001` → `T002` — completes before US1/US2 edits.
- **User Story 1 (Phase 2)** and **User Story 2 (Phase 3)**: US1 (`T003`–`T007`) and US2 (`T008`–`T010`) touch overlapping files (`scene.ts`, `shaders.ts`, `tests/solar-loom.test.ts`), so `T008` runs after `T004`, `T009` runs after `T003`, and `T010` runs after `T007`/`T008`/`T009`.
- **Polish (Phase 4)**: Depends on `T007` and `T010`; `T011` and `T012` run in parallel before `T013`.

### User Story Dependencies

- **User Story 1 (P1)**: Starts immediately after Phase 1 (`T002`). Independently testable.
- **User Story 2 (P1)**: Starts per-file immediately after `T003`/`T004` finish (`T008` after `T004`, `T009` after `T003`). Independently testable.

### Parallel Opportunities

- Within US1: `T003` (`shaders.ts`), `T004` (`scene.ts`), `T005` (`analysis.ts`), and `T006` (`geometry.ts`) edit disjoint files and can all execute in parallel.
- Within US2: `T008` (`scene.ts`) and `T009` (`shaders.ts`) edit disjoint files and can execute in parallel once `T003`/`T004` complete.
- Within Polish: `T011` (`docs/PRODUCT_SPEC.md`) and `T012` (`docs/TECHNICAL_ARCHITECTURE.md`) can execute in parallel.

---

## Parallel Example: User Story 1 & User Story 2

```text
After T001 → T002:
  Batch A (US1 core): T003 (shaders.ts) + T004 (scene.ts) + T005 (analysis.ts) + T006 (geometry.ts)
  Batch B (US1 tests + US2 core): T007 (solar-loom.test.ts) + T008 (scene.ts) + T009 (shaders.ts)
  Batch C (US2 tests + Docs): T010 (solar-loom.test.ts) + T011 (PRODUCT_SPEC.md) + T012 (TECHNICAL_ARCHITECTURE.md)
  Final Gate: T013 (typecheck + test + build + visual motion verification)
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Phase 1 (`T001`–`T002`).
2. Complete Phase 2 (`T003`–`T007`) — restores Golden Yellow mid-speed regime and removes active White plateau.
3. Validate US1 independently via unit tests and visual check.

### Incremental Delivery

1. Deliver US1 (`T003`–`T007`) → 4-regime thermal palette verified.
2. Deliver US2 (`T008`–`T010`) → freeze-free high-speed spectrum bars verified across `60–240 km/h`.
3. Synchronize docs & run final gates (`T011`–`T013`).
