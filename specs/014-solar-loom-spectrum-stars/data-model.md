# Data Model: The Solar Loom — Highway Spectrum Analyzer, Calm Starfield & Ending Sun Stability

**Branch**: `014-solar-loom-spectrum-stars` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## 1. `TimelineSpectrumData` & `TimelineData` Extension (`src/audio/intelligence/timeline.ts`)

- **Entity**: `TimelineSpectrumData` (optional field `spectrum` on `TimelineData`).
- **Fields**:
  - `bands: number` — fixed logarithmic band count (`SPECTRUM_BAND_COUNT = 16`, spanning `28 Hz` to `12,000 Hz`).
  - `rate: number` — sampling rate in Hz matching `TimelineData.rate` (`100` Hz).
  - `data: Float32Array` — flat row-major buffer of length `frameCount * bands`, where frame `f`, band `b` (`0 <= b < bands`) is stored at `f * bands + b`, normalized in `[0, 1]` against a **single shared track-wide 98th-percentile dynamic reference** after gentle high-frequency tonal tilt compensation.
- **Validation & Invariants**:
  - Optional on `TimelineData` (`spectrum?: TimelineSpectrumData`) so existing synthetic test timelines (`{ rate, durationS, tracks }`) remain valid without modification.
  - Silent tracks (`peakEnergyRms === 0` or `scale === 0`) produce all `0` values.
  - `world.worker.ts` clones `spectrum.data.slice()` into the transferred `TimelineData` copy and adds `copy.spectrum.data.buffer` to the postMessage transferable list when present.
  - `Timeline.evaluateSpectrum(t, out)` performs stateless linear interpolation between frames `i` and `j`, clamping `t` to `[0, durationS]`, and returns `out` (zeroing `out` if `spectrum` is absent).

## 2. `SolarLoomAnalysis` Extensions (`src/scenarios/solar-loom/analysis.ts`)

- **New Fields on `SolarLoomAnalysis`**:
  - `spectrumBands: number` — `16` (`SOLAR_LOOM_SPECTRUM_BANDS`).
  - `spectrumEnvelope: Float32Array` — `100 Hz` interleaved `[frame * 16 + b]` buffer storing deterministic attack/decay-ballistics-smoothed band levels (`τ_attack = 30 ms`, `τ_decay = 210 ms`) in `[0, 1]`, smoothly tapered to `0` at `musicEndS` / silence. When `timeline.data.spectrum` is absent (synthetic unit-test timelines), deterministically synthesized from `bass`, `mid`, `high`, `energy`, and `flux` across the 16 band weights.
  - `starCoronaEnvelope: Float32Array` — `100 Hz` smooth, silence-gated, ending-damped solar corona modulation envelope in `[0, 1]`, smoothly converging to resting `0` across `[musicEndS - 1.5, musicEndS + 2.5]` and identically `0` on silent tracks.
  - `starProminenceEnvelope: Float32Array` — `100 Hz` smooth, silence-gated, ending-damped solar prominence modulation envelope in `[0, 1]`, converging smoothly to resting `0` across `[musicEndS - 1.5, musicEndS + 2.5]` and identically `0` on silent tracks.
- **Refined Existing Fields**:
  - `valley: Float32Array` & `buildup: Float32Array` — smoothly silence-gated (via `smoothstep` around `SILENCE_LEVEL`) and smoothly tapered across `musicEndS` so zero single-frame step resets occur at silence thresholds.
  - `climaxWeight: Float32Array` — smoothly tapered across `[musicEndS - 0.5, musicEndS + 1.5]` instead of hard-zeroing at `i >= musicEndFrame`.
  - `starHeat: Float32Array` — consumes the smoothly gated `valley`, eliminating `+0.31` upward spikes at fade-outs; extends `isCalmEnding` thermal cool-down cleanly to shorter tracks (`musicEndS >= 6`).
- **State Transitions & Stateless Evaluation**:
  - All curves are precomputed once per `(Timeline, worldSeed)` and memoized in `WeakMap<Timeline, Map<string, SolarLoomAnalysis>>`.
  - `sampleSpectrumAt(analysis, trackTimeS, out)` evaluates `spectrumEnvelope` statelessly by linear interpolation at arbitrary `trackTimeS`.

## 3. Highway Center Spectrum Strip (`RIBBON_FRAG`, `FAR_RIBBON_FRAG`, `SolarLoomScene`)

- **Coordinate Space** (derived directly from existing `PROFILE` UVs in `geometry.ts`, zero geometry/buffer format changes):
  - `vUv.x ∈ [-0.72, +0.72]` across the smoked-glass lane; `absU = abs(vUv.x)`.
  - `vUv.y = s / 8.0`, where `s` is world-space arc-length in meters along the spline.
  - **Center Spine**: `absU ∈ [0, 0.014]` — crisp luminous white core with subtle palette-tinted edge glow (`uAccentColor` / `uStarColor`).
  - **Mirrored Spectrum Channel**: `absU ∈ [0.024, 0.324]` (~45% of total `1.44`-unit glass lane width), flanked by clean unpatterned smoked-glass margins `absU ∈ [0.324, 0.725]` before the dual LED rails (`[0.745, 0.845]`).
  - **Longitudinal Bank Topology**: repeating road-anchored banks along `vUv.y` (`16 m` bank period = `2.0` UV units, `30` or `32` discrete bars per bank), ordered symmetrically `bass (0) → mid (7..8) → treble (15) → mid (8..7) → bass (0)`.
  - **Live Driver**: `uniform float uSpectrum[16]` updated once per frame from `sampleSpectrumAt(analysis, trackTime, spectrumScratch)`.
  - **Distance Continuity**: shared `SPECTRUM_STRIP_GLSL` routine runs in both `RIBBON_FRAG` (`dist < 584 m`) and `FAR_RIBBON_FRAG` (`dist >= 580 m`), using `fwidth(vUv.y)` to blend segmented bars smoothly into the continuous averaged spectrum band envelope at mid/far distances and fading cleanly with `horizonAlpha`.

## 4. Anti-Aliased Background Starfield & Calmed Cosmic Dust (`SKY_DOME_FRAG`, `DUST_VERT`, `DUST_FRAG`)

- **Starfield Layers (`SKY_DOME_FRAG`)**:
  - Three cube-projected procedural star layers (`scale = 44.0, 118.0, 235.0`) driven by `gDir`.
  - **Spatial Filter**: unconditional pre-branch `fwDir = max(length(fwidth(gDir)), 1e-4)` -> `pxCell = fwDir * scale` -> `effSigma = max(baseSigma, pxCell * 0.78)` with area-conserving attenuation `(baseSigma / effSigma)^2` and matching glint footprint filtering.
  - **Pulse Modulation**: per-star deterministic phase `hash31(key + 9.1) * 2π`, ultra-slow frequency `omega ∈ [0.22, 0.55] rad/s`, gentle amplitude `~±18%`, zero audio transient modulation.
- **Cosmic Dust (`DUST_VERT`, `DUST_FRAG`)**:
  - Slowed `vSpark` frequency (`0.35 + 0.55 * aSeed.x`), smoothed `uDustSparkle` range, and area-preserving sub-pixel attenuation on distant motes.

## 5. Ending Solar Envelope (`STAR_UNIFIED_FRAG`, `SOLAR_PALETTE_GLSL`, `SolarLoomScene`, `SolarPost`)

- **Palette Luminance Calibration**:
  - 5-stop hue-pure stops (`0.00` Blue → `0.26` Stellar White → `0.50` Golden Yellow → `0.74` Solar Orange → `1.00` Crimson Red) calibrated so Stellar White crossover (`0.26`) maintains balanced relative luminance between Blue and Gold (`max - min <= 0.05`, `B >= G >= R` for `h <= 0.26`, `R >= G >= B` for `h >= 0.26`), preventing mid-cooldown bloom threshold flashes.
- **Smooth Ending Damping**:
  - Star angular radius (`computeFovCompensatedStarRadiusRad`), corona elasticity (`uCoronaPulse`), limb prominences (`uProminenceWave`), buildup halo (`uBuildup`), and crepuscular sunbeams (`SHAFT_FRAG`) all consume smoothly gated, epilogue-damped curves so the final 15 seconds and 5-second epilogue settle monotonically with zero snaps or pulses.
