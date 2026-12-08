# Research: The Solar Loom — Highway Spectrum Analyzer, Calm Starfield & Ending Sun Stability

**Branch**: `014-solar-loom-spectrum-stars` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## 1. Multi-Band Logarithmic Spectrum Extraction & Ballistics

- **Decision**: Extend `analyzeTrack()` in [src/audio/analysis/analyze.ts](../../src/audio/analysis/analyze.ts) to compute an optional 16-band logarithmic audio spectrum (`SPECTRUM_BAND_COUNT = 16`, spanning `28 Hz` to `12,000 Hz`) inside the existing `2048`-sample Hann-windowed STFT loop at `100 Hz`, packed into an optional `spectrum` object (`bands`, `rate`, `data: Float32Array` of length `frames * bands`) on `TimelineData` ([src/audio/intelligence/timeline.ts](../../src/audio/intelligence/timeline.ts)) and transferred zero-copy from [src/world/generation/world.worker.ts](../../src/world/generation/world.worker.ts). Apply gentle high-frequency tonal tilt compensation (`+1.8 dB/octave` above `250 Hz`), normalize all 16 bands against a **single shared track-wide 98th-percentile dynamic reference** (`peakSpectrumRef`), and precompute stateless causal attack/decay ballistics (`τ_attack = 30 ms`, `τ_decay = 210 ms`) plus smooth ending taper in `analyzeSolarLoom()` ([src/scenarios/solar-loom/analysis.ts](../../src/scenarios/solar-loom/analysis.ts)).
- **Rationale**:
  - `analyzeTrack()` already performs the full STFT pass in the Web Worker; computing 16 triangular-weighted log-frequency bands inside that loop avoids duplicating FFT logic in a scenario (`create-or-update-scenario` rule) and adds < 2% CPU overhead with zero extra Worker passes.
  - Using a **single shared track-wide dynamic reference** across all 16 bands (rather than independent per-band 98th percentiles) ensures quiet verses produce restrained bars, climactic drops expand to full analyzer width, and isolated bass/midrange/treble passages activate only their matching frequency bands without amplifying noise in silent bands.
  - Keeping `spectrum` optional on `TimelineData` preserves 100% backward compatibility with synthetic test timelines (`tests/analyze.test.ts`, `tests/world.test.ts`, `tests/voxel.test.ts`, `tests/solar-loom.test.ts`) and sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`); when `spectrum` is absent, `analyzeSolarLoom()` deterministically synthesizes the 16-band envelope from the 5 baseline tracks (`bass`, `mid`, `high`, `energy`, `flux`).
  - Precomputing causal attack/decay ballistics in a deterministic 100 Hz table (`Float32Array`) keeps runtime evaluation `O(1)` per frame and 100% stateless / arbitrary-time reconstructible (`sampleSpectrumAt(analysis, t, out)`).
- **Alternatives considered**:
  - *Real-time Web Audio `AnalyserNode` on the main thread*: Rejected because `AnalyserNode` violates whole-track pre-analysis determinism / arbitrary-time reconstruction (Constitution Principle III & `TECHNICAL_ARCHITECTURE.md` Section 5.1) and would not share a track-wide dynamic reference across quiet vs. climactic sections.
  - *Independent per-band normalization*: Rejected because quiet or treble-sparse passages inflate background noise to full width (Clarification 4).
  - *64-band high-resolution spectrum*: Rejected because 16 bands (`3.8 MB` for a 10-minute track at 100 Hz) fit cleanly into a `uniform float uSpectrum[16]` shader array, match the spatial legibility of road-anchored bars on a moving 3D lane, and consume minimal memory.

## 2. Smooth Smoked-Glass Highway & Continuous Mirrored Center Spectrum Strip

- **Decision**:
  - Remove all existing procedural deck patterns (`circuitPattern`, `trussDiagA/B/Cross`, `fineGoldThreads`, `redLines`) from `RIBBON_FRAG` ([src/scenarios/solar-loom/shaders.ts](../../src/scenarios/solar-loom/shaders.ts)) so the glass surface outside the center analyzer channel (`|u| ∈ [0.324, 0.725]`) renders purely as sleek, dark smoked-mirror glass reflecting `tNebulaCube` and `uStarColor` while preserving the existing dual LED rails (`|u| ∈ [0.745, 0.845]`) and brushed outer guardrails (`|u| ∈ [0.875, 1.055]`).
  - Implement a shared `SPECTRUM_STRIP_GLSL` shader helper used identically by **both** `RIBBON_FRAG` (near `< 584 m`) and `FAR_RIBBON_FRAG` (far `>= 580 m`), driven by `uniform float uSpectrum[16]`.
  - Geometry/layout in UV space (`vUv.x ∈ [-0.72, +0.72]` across the glass deck, `vUv.y = s / 8.0` where `1` unit = `8 m` arc-length):
    - **Center spine**: crisp luminous white core (`|vUv.x| < ~0.013`, anti-aliased with `fwU`) flanked by subtle palette-tinted edge glow (`uAccentColor` / `uStarColor`).
    - **Mirrored horizontal segmented bars**: occupy `|vUv.x| ∈ [0.024, 0.324]` (~45% of the `1.44`-wide glass lane), leaving clean smoked-glass margins beside both LED rails. Along `vUv.y`, repeating road-anchored banks (e.g., `16 m` bank period = `2.0` units in `vUv.y`, containing `30` or `32` discrete bars per bank ordered symmetrically `bass → mid → treble → mid → bass`) expand symmetrically outward from the spine proportionally to `uSpectrum[band]`.
    - **Segmented bar styling & distance anti-aliasing**: each horizontal bar is divided into crisp lit segments with subtle dark inter-segment dividers and `fwidth`-clamped anti-aliasing. As `fwidth(vUv.y)` approaches Nyquist (`~0.35–0.85` of a bar pitch) and distance grows, longitudinal bar dividers smoothly blend into the continuous averaged band envelope (`detailKeep` / `nyquistBlend`) rather than popping out or shimmering, so the center spectrum strip remains smoothly continuous across `[580, 584] m` all the way to the `FAR_RIBBON_FRAG` horizon dissolve (`horizonAlpha`).
    - **Glass-panel layering**: compose the emissive spine and spectrum bars *under* the smoked-glass surface (`glassBase` sky nebula reflection + solar specular sheen + Fresnel reflection), with elevated smoked-glass opacity keeping mega-ring underpasses restrained while keeping the embedded analyzer razor-sharp.
- **Rationale**:
  - Keeping the analyzer entirely in `RIBBON_FRAG` and `FAR_RIBBON_FRAG` using the existing `19`-vertex / `7`-vertex ribbon UVs (`vUv.x`, `vUv.y`) and `uSpectrum[16]` avoids adding extra meshes, draw calls, or segment descriptor bloat, while guaranteeing bit-exact continuity across near/far ribbon handover (`[580, 584] m`) and climax spine narrowing (`spineFactor`).
  - Nyquist-blending bar gaps into the continuous band envelope in `FAR_RIBBON_FRAG` solves mid-range disappearance and moiré aliasing simultaneously.
- **Alternatives considered**:
  - *Instanced 3D bar meshes along the highway*: Rejected because curved 3D spline banks would add thousands of instances per segment, break the flush smoked-glass panel reflection aesthetic, and introduce near/far LOD popping.
  - *Fading out the spectrum strip at `95–310 m` like the old `detailKeep`*: Rejected because FR-002 explicitly requires uninterrupted visibility from foreground to horizon fade.

## 3. Aliasing-Free Background Starfield & Calm Cosmic Dust

- **Decision**:
  - Upgrade `starLayer()` in `SKY_DOME_FRAG` ([src/scenarios/solar-loom/shaders.ts](../../src/scenarios/solar-loom/shaders.ts)):
    - Evaluate `float fwDir = max(length(fwidth(gDir)), 1e-4);` unconditionally before any cube-face projection or early branch so 2×2 helper pixels stay valid across cube edges and FOV transitions.
    - Compute exact cell-space pixel footprint `pxCell = fwDir * scale`.
    - Clamp Gaussian spot sigma and diffraction glint widths to at least `~0.75 * pxCell` (`effSigma = max(baseSigma, pxCell * 0.78)`), multiplying intensity by energy-preserving area attenuation `(baseSigma / effSigma)^2` (with smooth sub-pixel rolloff and gentle bloom-safe ceiling) so sub-pixel pinpricks never pop, strobe, or flash across the `1.05` bloom threshold during camera rotation, axial roll, or `62°–139°` FOV surges.
    - Add a slow, subtle, per-star phase-varied organic luminance pulse (`omega ∈ [0.22, 0.55] rad/s`, ~11–28 s period, `~±18%` gentle modulation) independent of audio transients (`uFluxGlow` / `high`).
  - Soften and slow nearby cosmic dust (`DUST_VERT` & `DUST_FRAG` in `shaders.ts`, `dustSparkle` in `logic.ts`):
    - Lower `vSpark` angular frequency in `DUST_VERT` from `2.2 + 4.0 * aSeed.x` (~1 Hz strobe) to `0.35 + 0.55 * aSeed.x` (~7–18 s calm drift) and reduce twinkle modulation range in `DUST_FRAG` (`0.78 + 0.28 * vSpark * uDustSparkle`).
    - Decouple `uDustSparkle` from rapid `features.high` transient spikes by driving it gently (`0.18 + 0.42 * energy/smooth-high` or smoothed 100 Hz curve) and tightening energy-preserving `subPxFade` attenuation on small distant motes.
- **Rationale**:
  - The root cause of the "chuvisco" static-snow flicker is sub-pixel star radii (`0.02–0.05` pixels wide at `scale = 118` and `235` under `139°` FOV) sampled without `fwidth` filtering, compounded by `~1 Hz` high-transient-modulated `vSpark` in `DUST_VERT`. Energy-conserving Gaussian footprint filtering mathematically eliminates point-sampling aliasing across any display DPR and FOV.
- **Alternatives considered**:
  - *Removing fine star layers altogether*: Rejected because sparse large stars alone look flat; proper `fwidth` energy-preserving filtering keeps deep-space richness while completely eliminating single-pixel popping.
  - *Adding a temporal TAA pass*: Rejected because temporal history violates stateless arbitrary-time reconstruction (Constitution Principle III) and adds ghosting/latency.

## 4. Pulse-Free Living Star Through Track Endings

- **Decision**: Address all four interacting root causes identified in the codebase:
  1. **Smooth silence & ending gating (`src/scenarios/solar-loom/analysis.ts`)**:
     - Leave `valleyAndBuildupCurves()` in [src/scenarios/dynamics.ts](../../src/scenarios/dynamics.ts) untouched so sibling scenarios (`Synthwave`, `Voxel`) are 100% unaltered.
     - Inside `analyzeSolarLoom()`, smoothly gate `valley`, `buildup`, and `climaxWeight` using continuous `smoothstep(SILENCE_LEVEL * 0.6, SILENCE_LEVEL * 4.5, energy[i])` and a smooth pre-ending/epilogue taper (`1 - smoothstep(musicEndS - 1.5, musicEndS + 1.0, t)`), replacing the single-frame `energy <= SILENCE_LEVEL` and `i >= musicEndFrame` hard resets that previously snapped `valley` (`~0.9 → 0.0`), `rawHeat` (`+0.31` jump), and star radius (`+19%` snap) on quiet endings and silence crossings.
     - Extend the `isCalmEnding` thermal cooldown ramp cleanly to short tracks as well (`musicEndS >= 6`), and add a smooth epilogue thermal/prominence damping envelope across all ending types (calm, intense, abrupt).
  2. **Precomputed smoothed & ending-damped solar corona / prominence envelopes (`analysis.ts`, `logic.ts`, `scene.ts`)**:
     - Precompute deterministic, stateless `100 Hz` smoothed solar modulation curves (`starCoronaEnvelope` from softly smoothed `bass` with `τ ≈ 0.45 s` + smooth silence gate, and `starProminenceEnvelope` from softly smoothed `mid` with `τ ≈ 0.55 s`) inside `analyzeSolarLoom()`, damped smoothly toward resting baseline across `[musicEndS - 1.5, musicEndS + 2.5]` (and clamped to `0` on silent tracks).
     - In `SolarLoomScene.update()`, drive `uCoronaPulse`, `uProminenceWave`, and `postFrame.coronaPulse` from these smooth, ending-damped curves (preserving `SolarLoomParams` interface compatibility and `interpret()` purity/isolation tests) so clamped end-of-file frames (`Timeline.evaluate` clamping at `n - 1`) and low-frequency tail rumbles never whip the corona, prominences, or crepuscular sunbeams during the final seconds or 5-second epilogue.
  3. **Balanced white-crossover luminance (`SOLAR_PALETTE_GLSL` in `shaders.ts` & `evalStarColors` in `scene.ts`)**:
     - Calibrate the `0.26` Stellar White stop (`whiteCore` from `(1.00, 1.00, 1.00)` to `(0.78, 0.78, 0.78)`, `whiteHot` to `(0.90, 0.90, 0.90)`) and smooth photosphere/prominence gain across `heat ∈ [0.14, 0.42]` in `STAR_UNIFIED_FRAG` so luminance rises/falls monotonically between Cool Blue (`L ≈ 0.72`), Stellar White (`L ≈ 0.78`), and Golden Yellow (`L ≈ 0.83`) without crossing the `1.05` bloom prefilter threshold in a bright mid-cooldown flash, while strictly preserving every hue-purity invariant (`B >= G >= R` for `h <= 0.26`, `max - min <= 0.05` at `0.26`, `R >= G >= B` for `h >= 0.26`).
- **Rationale**: Each of these four mechanisms contributes to end-of-track pulses in different song types (fade-outs trigger the `SILENCE_LEVEL` snap; abrupt/intense endings trigger the clamped `Timeline.evaluate` bass/mid spike and `musicEndFrame` `climaxWeight` snap; cooling red/gold-to-blue songs trigger the `0.26` white-crossover bloom surge). Fixing all four in concert guarantees smooth, monotonic settling across every ending archetype.
- **Alternatives considered**:
  - *Mutating `valleyAndBuildupCurves()` in `src/scenarios/dynamics.ts`*: Rejected to guarantee zero behavioral changes in `Synthwave Dimension` and `Voxel Dreamscape` (FR-010).
  - *Runtime stateful EMA inside `SolarLoomScene.update()`*: Rejected because per-frame stateful smoothing violates stateless arbitrary-time reconstruction (Constitution Principle III).

## 5. Versioning, Determinism & Isolation

- **Decision**: Increment `solarLoomLogic.version` from `13` to `14` while preserving `stableSongSeed: true` (ADR 0013). Keep `Voxel Dreamscape` and `Synthwave Dimension` untouched. Add zero new npm dependencies.
- **Rationale**: Per Constitution Development Workflow ("Scenario & Generation Versioning") and ADR 0013, incrementing `solarLoomLogic.version` signals the updated visual/analysis grammar while `stableSongSeed: true` keeps every song's orbital trajectory, star direction, galaxy schedule, and Black Hole identity permanently anchored to the song.
- **Alternatives considered**: Keeping `version: 13` was rejected because `SolarLoomAnalysis` and shader behavior are materially updated.
