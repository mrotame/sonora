# Contract: The Solar Loom v15 Spectrum Sensitivity & Clean Bar Polish

**Feature**: `015-solar-loom-spectrum-polish` | **Target Modules**:
- [src/audio/analysis/analyze.ts](../../../src/audio/analysis/analyze.ts)
- [src/scenarios/solar-loom/analysis.ts](../../../src/scenarios/solar-loom/analysis.ts)
- [src/scenarios/solar-loom/logic.ts](../../../src/scenarios/solar-loom/logic.ts)
- [src/scenarios/solar-loom/shaders.ts](../../../src/scenarios/solar-loom/shaders.ts)
- [src/scenarios/solar-loom/scene.ts](../../../src/scenarios/solar-loom/scene.ts)

## 1. Identity & Versioning (`logic.ts`)

- `solarLoomLogic.id === 'solar-loom'`
- `solarLoomLogic.version === 15` (incremented cleanly from `14`)
- `solarLoomLogic.stableSongSeed === true` (ADR 0013 preserved: song signature seed across `v8..v15` stays bit-identical)
- Zero modifications to sibling scenarios (`voxelLogic`, `synthwaveLogic`), `Timeline`, `world.worker.ts`, or `Experience`.

## 2. Shared Analysis Tonal Tilt (`analyze.ts`)

- `SPECTRUM_TILT_DB_PER_OCT = 2.5` above `SPECTRUM_TILT_REF_HZ = 200` (capped at `4.5`).
- Shared single track-wide normalization (`peakSpectrumRef`) preserved so isolated single-frequency tones (`80 Hz`, `800 Hz`, `5,000 Hz`) still peak strictly in their corresponding log bands, and quiet tracks with zero energy stay `0`.
- Baseline tracks (`energy`, `bass`, `mid`, `high`, `flux`) and scalar summaries (`peakEnergyRms`, `spectralCentroidHz`) remain unaltered.

## 3. Adaptive Perceptual Spectrum Envelope (`analysis.ts`)

- `buildSpectrumEnvelope()` remains a pure, deterministic precomputation over `(Timeline, n, rate, musicEndS, isSilent)` returning `Float32Array(n * 16)` in `[0, 1]`.
- Properties guaranteed by unit tests:
  - Silent intervals (`energy <= SILENCE_LEVEL * 0.6` or `isSilent`) stay strictly `0`.
  - Quiet musical passages (~25% of climax) produce elevated, clearly readable excursions (`mean` and dominant peaks noticeably above v14 raw values) without matching or exceeding climax peaks (`max_calm < max_climax` with clear headroom).
  - Stateless `sampleSpectrumAt(analysis, timeS, out)` returns bit-identical output on repeated/out-of-order timestamp lookups.

## 4. Shader & Handover Contracts (`shaders.ts`, `scene.ts`)

- `SPECTRUM_STRIP_GLSL` (`evalHighwaySpectrum`):
  - MUST NOT contain `segF` / `fract(uNorm * 8.0)` / longitudinal bar slicing (`segMask`).
  - MUST retract zero/near-zero bands cleanly via smooth thresholding (`activeBar`) with `0` baseline stub artifact when `effAmp === 0`.
  - MUST merge longitudinal bar gaps cleanly via `barDetail` (`smoothstep(0.18, 0.56, nyquistV)`) prior to sub-pixel aliasing while maintaining `>= 0.24` foreground inter-bar dark gap (`24` bars per `16 m` bank).
  - Shared identically by `RIBBON_FRAG` and `FAR_RIBBON_FRAG` with smoked-glass reflection composition (`glassBase + spectrumCol * ...`) and palette thermal colors unchanged.
- Ribbon handover (`uRibbonHandover`):
  - `RIBBON_FRAG`: `if (dist >= uHandoverRange.x) discard;`
  - `FAR_RIBBON_FRAG`: `if (dist < uHandoverRange.x) discard;`
  - Single cutoff `uHandoverRange.x = 580.0` (zero `580..584 m` overlap).
