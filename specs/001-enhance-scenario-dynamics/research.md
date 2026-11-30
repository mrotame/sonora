# Research Findings: Enhance Scenario Musical Dynamics

**Branch**: `001-enhance-scenario-dynamics` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

This document consolidates the technical research and design decisions resolving all open architectural and algorithmic questions for the 11 musical-dynamics enhancements across **Synthwave Dimension** and **Voxel Dreamscape**.

---

## 1. Shared Pure Math Utilities vs. Scenario Duplication

- **Decision**: Create a single pure, DOM-free, Three.js-free helper module `src/scenarios/dynamics.ts` containing generic signal-shaping and interval-selection functions (`meanCenteredNormalize`, `sigmoidSlope`, `sigmoidResponse`, `boostSlopeContrast`, `selectClimaxSpans`, `valleyAndBuildupCurves`). Both `src/scenarios/synthwave/` and `src/scenarios/voxel/` import from `src/scenarios/dynamics.ts` without ever importing from each other.
- **Rationale**:
  - Directly satisfies Constitution Principle IV ("Functionality SHOULD only be promoted from a scenario into shared infrastructure when a second concrete scenario requires it" and "Scenarios MUST NOT ... import from one another").
  - Both shipped scenarios need identical mathematical invariants (monotonicity, silence immunity, determinism, exact endpoints) while keeping their visual mappings, thresholds, and artistic identities 100% isolated inside their own folders.
  - Pure Worker/Node-safe math functions can be verified directly by `node --test` unit tests.
- **Alternatives considered**:
  - *Duplicate the math inside both `synthwave/path.ts` and `voxel/path.ts`*: Rejected because maintaining two copies of iterative contrast boosting, climax quantile selection, and valley/buildup detectors risks drift and doubles invariant test boilerplate.
  - *Extend `src/audio/intelligence/timeline.ts`*: Rejected because `Timeline` is generic audio-analysis infrastructure; scenario-specific pacing and dramatic-arc heuristics should remain at the scenario utility layer until a broader shared musical-intelligence schema is approved.

---

## 2. S-Curve Slope Saturation Model (FR-001)

- **Decision**: Replace hard linear clamps (`Math.max(-max, Math.min(max, raw))`) in both `synthwave/path.ts` and `voxel/path.ts` with a $C^\infty$ hyperbolic tangent (`Math.tanh`) saturation curve:
  - Symmetric bounds `[-maxSlope, +maxSlope]` (Synthwave):
    $$\text{target} = \text{maxSlope} \cdot \tanh\left(\frac{\text{raw}}{\text{maxSlope}}\right)$$
  - Asymmetric bounds `[maxDescent, maxClimb]` with `maxDescent < 0 < maxClimb` (Voxel Nether):
    $$\text{target} = \begin{cases} \text{maxClimb} \cdot \tanh\left(\dfrac{\text{raw}}{\text{maxClimb}}\right), & \text{raw} \ge 0 \\ |\text{maxDescent}| \cdot \tanh\left(\dfrac{\text{raw}}{|\text{maxDescent}|}\right), & \text{raw} < 0 \end{cases}$$
- **Rationale**:
  - Preserves unit slope ($\text{d}(\text{target})/\text{d}(\text{raw}) = 1$) at $\text{raw} = 0$ on both sides, ensuring $C^1$ continuity through flat road and identical gentle-change responsiveness to the existing linear model.
  - Smoothly approaches the physical limit without ever creating a flat clipping plateau (`|target| < max` strictly for all finite inputs).
  - Requires zero lookup tables, zero allocations, and runs in nanoseconds inside the path-building loop.
- **Alternatives considered**:
  - *Precomputed 10,000-entry lookup table*: Unnecessary memory and initialization overhead when `Math.tanh` is natively fast, exact, and $C^\infty$ in V8/SpiderMonkey/JavaScriptCore.
  - *Rational soft-clip `x / (1 + |x|)`*: Approaches asymptotes too slowly (still at 50% when `raw = max`), flattening mid-range slope expressiveness.

---

## 3. Mean-Centered Piecewise Intensity Normalization (FR-002)

- **Decision**: Replace linear `[q02, q98]` min-max scaling with a mean-centered piecewise normalization over active (non-silent) frames:
  - Filter active frames where `energy[i] > SILENCE_LEVEL`. If fewer than 2 active frames exist or `hi - lo < 1e-9` (where `lo = quantile(active, lowQ)`, `hi = quantile(active, highQ)`), return a flat `0.5` curve.
  - Compute arithmetic mean `avg` over active frames, clamped strictly inside `[lo + 1e-6, hi - 1e-6]` when `hi > lo`.
  - Map every frame `v = curve[i]`:
    $$\text{norm}(v) = \begin{cases} 0.5 + 0.5 \cdot \text{clamp}_{[0,1]}\left(\dfrac{v - \text{avg}}{\text{hi} - \text{avg}}\right), & v \ge \text{avg} \\ 0.5 \cdot \text{clamp}_{[0,1]}\left(\dfrac{v - \text{lo}}{\text{avg} - \text{lo}}\right), & v < \text{avg} \end{cases}$$
- **Rationale**:
  - On heavily loudness-compressed tracks where most energy clusters near the top of the range, `avg` shifts upward with the cluster, stretching quieter-than-average passages across `[0, 0.5)` and louder-than-average passages across `[0.5, 1.0]`.
  - On balanced dynamic-range tracks (`avg ≈ (lo + hi) / 2`), the piecewise map naturally reduces to standard linear normalization.
  - In Voxel Dreamscape, applying this to `section` (`lowQ = 0.10`, `highQ = 0.98`) aligns cleanly with the 50% cave threshold and 70% Nether threshold so compressed tracks still visit open road, caves, and Nether proportionally.
- **Alternatives considered**:
  - *Rank/CDF equalization*: Destroys relative magnitude differences (a tiny 1% ripple in a quiet section gets the same slope as a huge chorus drop). Piecewise mean-centering preserves linear proportionality within each half.

---

## 4. Bounded Iterative Minimum Elevation Contrast (FR-003)

- **Decision**: After computing the candidate slope profile for a non-silent track (Synthwave whole track; Voxel per Nether visit), evaluate its robust slope span `contrast = quantile(slope, 0.95) - quantile(slope, 0.05)` over the active region:
  - **Silence & flat-signal guard**: Skip boosting entirely if the track is silent (`maxEnergy <= SILENCE_LEVEL`) or if the raw unnormalized intensity spread `hi - lo < 1e-4` (pure silence or constant synthetic tone stays 100% flat).
  - **Iterative boost**: While `contrast < minContrast` (`0.30` for Synthwave; `0.35` for a Voxel Nether visit) and `iter < 6`, multiply the effective slope gain by `1.25` (capped at `3.5x` total gain) and recompute the S-curved slope.
- **Rationale**:
  - Guarantees that low-contrast ambient or drone tracks with subtle real dynamics still sculpt perceptible hills and descents.
  - Because `sigmoidSlope` bounds the output strictly within `[-maxSlope, +maxSlope]` (or `[maxDescent, maxClimb]`), boosting gain never violates slope safety limits or creates abrupt jumps.
  - Running at most 6 passes over a 100 Hz array (60,000 samples for a 10-minute track) takes `< 8 ms` total in the Worker during loading.
- **Alternatives considered**:
  - *Single analytic multiplier `minContrast / contrast`*: Because `tanh` and asymmetric EMA smoothing are nonlinear, a single linear multiplier overshoots or undershoots; bounded iteration (up to 6 passes) converges predictably and deterministically.

---

## 5. S-Curve Visual Intensity Response (FR-004)

- **Decision**: Introduce `sigmoidResponse(x: number, steepness = 5.5): number`, an endpoint-normalized logistic curve on `[0, 1]`:
  $$\sigma(x) = \frac{1}{1 + e^{-k(x - 0.5)}}, \quad f(x) = \frac{\sigma(\text{clamp}_{[0,1]}(x)) - \sigma(0)}{\sigma(1) - \sigma(0)}$$
  Apply it inside `synthwave/logic.ts` (`interpret`) and `voxel/logic.ts` (`interpret`) + `voxel/cavePulse.ts` (`pulseOf`).
- **Rationale**:
  - Guarantees exact `f(0) = 0`, `f(0.5) = 0.5`, `f(1) = 1`, strict monotonicity, and smooth derivative everywhere.
  - Suppresses mid-low visual muddiness during calm passages while letting peaks pop vividly, without any harsh step threshold or binary flicker.
- **Alternatives considered**:
  - *Cubic smoothstep `3x² - 2x³`*: Fixed mild steepness (`k ≈ 3` equivalent); a parameterized normalized logistic curve allows subtle tuning (`k = 5..6`) while remaining trivial to compute.

---

## 6. Stateless Delivery of Slope, Valley, and Buildup Signals to Renderers (FR-006, FR-007, FR-010, FR-011, FR-012)

- **Decision**: Deliver all time/distance-indexed path and musical-arc signals (`roadSlope`, `valley`, `buildup`, `netherSlope`) baked inside each scenario's near segment descriptor (`SynthwaveSegment` and `VoxelSegment`) and sample them statelessly in `ScenarioScene.update()` from `distance = -cameraPosition.z`. Do **not** alter `Experience` (`src/experience/controller/experience.ts`) or `ScenarioLogic.interpret`.
- **Rationale**:
  - Matches the proven pattern already used in `SynthwaveSegment.roadY` and `VoxelSegment.mood / hour / rails / cavePulse`.
  - Keeps `Experience` and `ScenarioTypes` completely agnostic of scenario-specific visual concepts (Constitution Principle IV).
  - Guarantees 100% stateless arbitrary-time reconstruction (Constitution Principle III, SC-001): jumping directly to any timestamp `t` reads the exact same interpolated `slope`, `valley`, and `buildup` values as uninterrupted playback, with zero per-frame accumulation drift.
  - Tiny memory footprint: ~41 floats (164 B) per track on an 80 m Synthwave near segment; ~33 floats (132 B) per track on a 64 m Voxel segment; transferred zero-copy by `transferablesOf()` in `world.worker.ts`.
- **Alternatives considered**:
  - *Pass `TrackPath` into `ScenarioScene.update()`*: Would require modifying `ScenarioScene` and `Experience` for scenario-specific visual state, coupling shared controller infrastructure to scenario internals.
  - *Smooth features frame-by-frame in `ScenarioScene.update()`*: Introduces frame-rate and frame-history dependence, violating arbitrary-time reconstruction (FR-012).

---

## 7. Synthwave Dynamic FOV & Slope-Responsive Color Temperature (FR-005, FR-006)

- **Decision**:
  - **Dynamic FOV (`synthwave/path.ts`)**: Implement `TrackPath.fovAt(t)` (already supported by `Experience.updateCamera`) using a precomputed `fov: Float64Array`:
    - `fovMinDeg = 60` (slowest climb), `fovNeutralDeg = 70` (flat cruise, calm ending, and epilogue), `fovMaxDeg = 86` (fastest steep descent) — a **26° total span** (exceeding SC-003's 18° minimum).
    - Target FOV blends normalized log-speed (65%) and normalized downward slope (35%), smoothly easing toward `fovNeutralDeg` via `flattenAt(t)` and epilogue `ending`, filtered with a `0.35 s` time constant inside `createTrackPath`.
  - **Slope Color Temperature (`synthwave/scene.ts`)**:
    - Compute `uSlopeTemp = clamp(-roadSlope / PATH.maxSlope, -1, 1)` (`-1` = steepest climb / cool blue-violet, `0` = flat / classic Synthwave, `+1` = steepest descent / warm magenta-orange).
    - Share `uSlopeTemp` in `skyUniforms` and `terrainUniforms` to subtly shift horizon haze bands, road edge neon, and mountain peak highlights without losing the cyan/magenta Synthwave identity.
- **Rationale**:
  - Reuses the existing `TrackPath.fovAt` hook in `Experience`, requiring zero controller changes.
  - Calm endings flatten `roadSlope` to `0`, automatically settling both FOV (`70°`) and color temperature (`0.0`) to neutral for the final sunset shot.
- **Alternatives considered**:
  - *Uniform global hue rotation*: Distorts the iconic cyan ground grid and yellow road dashes; targeted tinting of road edges, mountain peak accents, and horizon haze preserves artistic fidelity.

---

## 8. Voxel Dreamscape Slope-Responsive Nether Atmosphere (FR-007)

- **Decision**: Bake `netherSlope: Float32Array | null` (sampled every 2 m along the 64 m segment, only when `nether !== null`) from `path.slopeAt(path.timeAt(d))`. In `VoxelScene.update()`, when `this.inNether` is true, interpolate `netherSlope` at `distance = -cameraPosition.z` and map `warmth = clamp(-slope / Math.abs(NETHER_PATH.maxDescent), -0.4, 1.0)`:
  - Blend `uHorizon` / `uZenith` (Nether haze), `uAmbUp`, and `uAmbDown` smoothly between a cooler/darker obsidian-crimson palette (`warmth = -0.4` on climbs/flats) and a brighter fiery lava-orange palette (`warmth = 1.0` on steep 45° drops).
- **Rationale**:
  - Uses the smooth continuous Nether grade rather than the quantized 0/-1 rail steps so the haze breathes smoothly as the minecart pitches into drops.
  - Purely updates existing uniform `THREE.Color` objects with zero extra draw calls or shader permutations.
- **Alternatives considered**:
  - *Drive haze from `smoothRailSlopeAt`*: Quantized 45° ramps would cause step-like color jumps on flat-to-ramp transitions.

---

## 9. Climax Archways in Both Scenarios (FR-008, FR-009)

- **Decision**:
  - **Climax Span Selection (`selectClimaxSpans` in `src/scenarios/dynamics.ts`)**:
    - Given an intensity slice over `[tStart, tEnd]` and target top share `share` (`0.18` for Synthwave, `0.20` for each Voxel Nether visit):
    - Return empty if the slice is silent or has negligible variance (`hi - lo < 1e-4`).
    - Threshold at quantile `1 - share` (`q = 0.82` for Synthwave; `q = 0.80` for Voxel Nether visit), extract contiguous intervals, merge gaps `< minGapS` (`1.5 s`), drop blips `< minSpanS` (`1.5 s` Synthwave; `1.0 s` Voxel Nether).
    - In Synthwave, exclude the calm-ending window when `calmness > 0.5` so calm endings never spawn archways.
  - **Synthwave Dimension (`synthwave/logic.ts` + `synthwave/scene.ts`)**:
    - Origin-point ownership rule: in `generateSegment`, place archways at fixed world-space multiples `d = k * 32` (`ARCH_SPACING = 32 m`) falling in `[startDistance, startDistance + length)` where `path.timeAt(d)` lies inside a climax span.
    - Pack `[d, roadY, intensity]` into `archways: Float32Array` on near `SynthwaveSegment`.
    - Render all active segments' archways via **one single scene-level `THREE.InstancedMesh`** (capacity 128, rebuilt/updated only when segments are added or removed — not per frame!), using a lightweight custom geometric arch `BufferGeometry` (beveled/octagonal twin pillars at `x = ±14 m` + overhead crossbeam at `y = 16 m`, completely clear of the road `±12 m` and eye height `2.4 m`) and a shared GLSL ES 3.00 `ShaderMaterial` sharing `uGlow`, `uSlopeTemp`, and `uFog`. Cost: **1 draw call**, `< 3k triangles`.
  - **Voxel Dreamscape (`voxel/nether.ts` + `voxel/logic.ts`)**:
    - Compute per-visit climax spans inside `netherClimaxSpans(timeline)` (memoized per `Timeline`).
    - In `buildNetherVolume`, for every row `bd` inside a climax span that aligns to `bd % 8 === 0` (matching `NETHER.pillarSpacing = 8` so arches rise naturally above bridge pillars) AND satisfies `Math.abs(p.bd - bd) > 4` for all portals:
      - Place side columns of `B.netherBricks` at `bx = ±3`, `y = dl..dl + 6`, inner corbels at `bx = ±2, y = dl + 5`, overhead lintel at `bx = -3..3, y = dl + 6`, and a central glowing keystone (`B.netherGlowstone` at `bx = 0, y = dl + 6`, which pulses on bass with existing Nether glowstone!).
      - Clearance: seated camera eye is at `dl + 2.4`; lowest archway block over the track (`bx = -1..1`) is at `dl + 6` (`3.6 m` above eye, and still `2.6 m` clear on 45° ramps). Never touches rails (`bx = 0, y = dl + 1`) or portal frames (`±4` rows buffer).
      - Rendered through the existing greedy-meshed Nether chunk geometry: **0 extra draw calls**, **0 extra shaders**.
- **Rationale**:
  - Satisfies origin-point ownership, zero seam duplication, zero portal/camera collisions, and 60 FPS mobile/desktop budget.
- **Alternatives considered**:
  - *Per-archway individual `THREE.Mesh` in Synthwave*: Rejected to avoid unnecessary draw-call growth during dense climax stretches.
  - *Separate non-voxel overlay mesh for Voxel Nether arches*: Rejected because voxel-native blocks automatically inherit flood-filled lighting, AO, Nether fog, and the block-world aesthetic at zero extra draw calls.

---

## 10. Musical Valley & Pre-Climax Buildup Detection and Visuals (FR-010, FR-011)

- **Decision**:
  - **Pure Detector (`valleyAndBuildupCurves` in `src/scenarios/dynamics.ts`)**:
    - **Valley (`0..1`)**: Using `detail` (~1.5 s centered blur) and `context` (~14 s centered blur), where `energy[i] > SILENCE_LEVEL`:
      `drop = context[i] - detail[i]`
      `valley[i] = smoothstep(0.08, 0.28, drop) * smoothstep(0.65, 0.20, detail[i])`
      (High when energy drops significantly below its surrounding context AND is genuinely calm; 0 in silence.)
    - **Buildup (`0..1`)**: Compare a short forward-centered window `lead = boxBlur(detail, 0.6 s)` evaluated slightly ahead against a trailing window `trail` (~3.5 s behind):
      `rise = lead[i] - trail[i]`
      `buildup[i] = smoothstep(0.08, 0.28, rise) * smoothstep(0.20, 0.65, detail[i])`
      Smoothed with a 0.5 s centered blur so anticipation ramps smoothly into climaxes and subsides cleanly afterward; 0 in silence.
    - In **Voxel Dreamscape**, additionally blend in a deterministic transition anticipation ramp (`smoothstep(t0 - 4.0, t0, t)`) approaching every scheduled cave mouth and Nether entry portal so buildup visuals reliably telegraph dimension transitions even on sudden musical jumps.
  - **Visual Mappings**:
    - **Synthwave (`synthwave/scene.ts`)**:
      - `uValley` (`0..1`): lowers star visibility threshold slightly & boosts star clarity (`SKY_COLOR`), softens and widens the solar halo aura, and reduces ember sway/fall agitation smoothly (via uniform `uValley` modulating ember sway amplitude and halo softness while remaining a pure function of `uTime`, `aRand`, and `uSalt`).
      - `uBuildup` (`0..1`): intensifies the solar halo ring and horizon glow band progressively ahead of a drop.
    - **Voxel (`voxel/scene.ts`)**:
      - `uValley` (`0..1`): Overworld floating cubes rise smoothly higher (`+10 * uValley` m, strictly outside `CUBE_CLEAR_X`/`CUBE_CLEAR_Y`), slow their ambient wobble, and shift edge glow toward serene cool cyan-amethyst.
      - `uBuildup` (`0..1`): Overworld floating cubes increase edge shimmer and gentle spin energy, and portal blocks (`B.portal`, `FLAG.energy` with `BAND.none`) brighten progressively via `uEnergy` + `uBuildup` ahead of cave/Nether thresholds.
- **Rationale**:
  - Completely deterministic, zero-lag (centered pre-analysis), stateless at render time, and strictly compliant with Constitution Principles I–IV.
- **Alternatives considered**:
  - *Dual-pass inverted-curve path reconstruction*: Overkill for visual valley detection when a centered context-vs-detail difference produces a direct, continuous `[0, 1]` valley signal in $O(N)$ time with zero extra path passes.

---

## 11. Scenario Version Increments & Compatibility (FR-013)

- **Decision**:
  - Increment `synthwaveLogic.version` from `17` to `18`.
  - Increment `voxelLogic.version` from `35` to `36`.
- **Rationale**: Both scenarios change deterministic terrain/rail elevation and add climax archways for the same audio bytes, which Constitution Development Workflow ("Scenario & Generation Versioning") requires reflecting via a scenario version bump.
