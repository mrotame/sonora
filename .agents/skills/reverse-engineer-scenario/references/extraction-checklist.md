# Extraction Checklist — What to Hunt in Every File

Use this checklist while reading each batch so you never miss exact numbers, equations, or non-obvious implementation nuances.

---

## 1. Shared Infrastructure (Extract Once, Briefly)
- `src/audio/analysis/analyze.ts`: `FEATURE_RATE_HZ`, `WINDOW`, frequency band ranges (`BASS_RANGE_HZ`, `MID_RANGE_HZ`, `HIGH_RANGE_HZ`), `NORMALIZATION_PERCENTILE`, exact formulas for `energy`, bands, and `flux`.
- `src/audio/intelligence/timeline.ts`: `TRACK_NAMES`, `SILENCE_LEVEL`, `musicEndFrame` / `musicEndS`, `evaluate()`.
- `src/scenarios/dynamics.ts`: which helpers this scenario imports (`blur2`, `meanCenteredNormalize`, `sigmoidSlope`, `sigmoidResponse`, `boostSlopeContrast`, `selectClimaxSpans`, `valleyAndBuildupCurves`) and their default parameters.
- `src/world/identity/seed.ts`: `GENERATION_VERSION`, `createWorldSeed`, `deriveSeed`, `rand` / `rand2`.
- `src/experience/controller/experience.ts`: `NEAR_PLANE`, `DEFAULT_FOV`, `DEFAULT_PATH_TILT`, `EPILOGUE_S`, `MAX_PIXEL_RATIO`, `updateCamera` tilt/FOV application.

---

## 2. Scenario Planning & Music Logic (`logic.ts`, `path.ts`, `schedule.ts`, `beats.ts`, etc.)
Hunt for every:
- `ScenarioLogic` metadata: `id`, `version`, `config` (`segmentLength`, `speed`, `segmentsAhead`, `segmentsBehind`, `eyeHeight`, `viewDistance`, `pathTilt`, `speedGraph`), `farField.config`.
- Exported constant objects (`PATH`, `PACE`, `TERRAIN`, `FAR_TERRAIN`, `SCHEDULE`, `BEATS`, `NETHER_PATH`, etc.) — copy **every** numeric value, unit, and range!
- `WeakMap` caches (memoization per `Timeline` or `Seed`).
- Exact intensity pipeline: weights (`loudnessWeight`, `fluxWeight`, `loudnessFloorDb`), smoothing half-widths (`detailS`, `sectionS`, `contextS`, `moodS`), normalization quantiles (`lowQ`, `highQ`), silence guards (`isSilent`, `activeSpread < ...`).
- Slope/speed/height math: `sigmoidSlope` bounds, asymmetric `tau` (`kUp` / `kDown`), `boostSlopeContrast` (`minContrast`, `stepFactor`, `maxBoost`, `maxIterations`), `ln(speed)` formula, Euler integration step, binary search `timeAt(d)`.
- Special structural logic: calm ending detection, climax span share/minSpan/minGap/cutoffs, valley/buildup ramps, hysteresis thresholds, beat trackers, quantization bands, frustum/geometry math.
- `interpret(features, seed)`: check whether `sigmoidResponse` is applied, copy the **exact** formula for every returned field in `Params`.

---

## 3. World Generation & Meshing (`logic.ts`, `terrain.ts`, `chunk.ts`, `nether.ts`, `light.ts`, `mesher.ts`, `far.ts`, etc.)
Hunt for every:
- Continuous world-space fields: noise type (value/Perlin/FBM/Worley), octave count, lacunarity, scales, domain warping, ridges, masks, height caps (`softTop`).
- Discrete object placement: spacing constants, origin-point ownership `[startDistance, startDistance + length)`, clearance margins, exclusion zones.
- Descriptor interface (`*Segment` / `FarSegment`): list **every** field, its typed array type (`Float32Array`, `Int16Array`, `Uint32Array`), and whether near vs. far leaves it empty/null.
- Bit-packing / vertex layouts: `VERTEX_STRIDE`, bit shifts/multipliers (`PACK`), flags (`FLAG`), greedy-meshing equality checks, diagonal flip rules, light attenuation/emission tables.
- Performance skips / caches: `OVERWORLD_SKIP_MARGIN`, `cornerCache`, shared index caches, zero-copy `transferablesOf`.

---

## 4. Rendering, Shaders & Post-Processing (`scene.ts`, `post.ts`, `atmosphere.ts`, `textures.ts`, etc.)
Hunt for every:
- Scene objects & draw-call count: `Mesh`, `InstancedMesh` (and capacity), `Points` (and count), `SphereGeometry` sky dome, overlay scenes/cameras (`near`/`far` overrides).
- `frustumCulled = false`, `renderOrder`, `side`, `depthWrite`, `depthTest`, `blending` / `CustomBlending` factors.
- Every GLSL `uniform`, `attribute`, `#define` (`FAR_LAYER`), and key visual formula:
  - Near/far handoff (screen-space IGN dither vs. `uNearClip` discard).
  - Distance fog range, curve exponent, `FOG_CAP`, alpha encoding (`1 - fog`).
  - Color temperature / slope tinting (`uSlopeTemp`, `warmth`), valley/buildup shifts (`uValley`, `uBuildup`).
  - Dynamic vertex displacement (mountain growth, breathing pulse, waving plants, anchored horizon ring `uGround[]`, ember `uRoad[]`).
  - Texture atlas layout (`DataArrayTexture` dimensions, layers, animation frame counts, mipmap/filtering settings, `textureGrad`).
- Post-processing pipeline (if `render()` exists on `ScenarioScene`): render targets, pixel type + fallback (`HalfFloatType` → `UnsignedByteType`), MSAA samples, resolution fractions (`1/2`, `1/4`, mip levels), ray-march step counts, tonemapping curve, portal/screen flashes, output dither.

---

## 5. Mandatory "Subtle Findings & Nuances" Audit (For Section 7 & Callouts)
Before writing Section 7, actively check for these 6 common hidden nuances:
1. **Dual signal sources:** Does terrain height or decoration use a different intensity/energy curve than the path? (e.g. raw `energy` vs. normalized `intensityTrack`).
2. **Stateful main-thread smoothing:** Does `scene.ts::update` keep `private` smoothed fields (`1 - exp(-dt / tau)`) instead of being purely stateless?
3. **Unused or bypassed descriptor fields:** Is any field computed in `logic.ts` / Worker not actually read by `scene.ts`?
4. **Static vs. music-reactive elements:** Which prominent visuals intentionally do **not** react to music?
5. **Numerical / shader workarounds:** Float interpolation rounding (`floor(x + 0.5)`), `frustumCulled = false` due to vertex-shader lift, dead branches, cache size caps, `fwidth` anti-shimmer blends.
6. **Silent / atypical track behavior:** What happens when `energy <= SILENCE_LEVEL` throughout? (Flat path, zero climax spans, zero valley/buildup, calm/static visuals).
