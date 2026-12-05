# Phase 1 Interface & Shader Contracts: The Solar Loom v9 Art-Direction Polish

**Feature**: `009-solar-loom-art-polish` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

This document specifies all TypeScript module exports, Three.js geometry contracts, GLSL ES 3.00 shader uniform contracts, and post-processing pipeline stages added or updated in `src/scenarios/solar-loom/` for version `9`. **Zero shared Sonora interfaces outside `src/scenarios/solar-loom/` are modified.**

---

## 1. Scenario Logic Contract (`src/scenarios/solar-loom/logic.ts`)

```ts
export const solarLoomLogic: ScenarioLogic<SolarLoomParams, SolarLoomSegment> = {
  id: 'solar-loom',
  version: 9,
  stableSongSeed: true,
  // config, createPath, interpret, generateSegment, farField signatures unchanged
};
```

- `solarLoomLogic.version === 9`
- `solarLoomLogic.stableSongSeed === true` (ADR 0013)
- `SolarLoomParams` G1..G8 isolated parameter contract remains `100%` unchanged.

---

## 2. Pure Analysis & Path Exports (`analysis.ts` & `path.ts`)

### `src/scenarios/solar-loom/analysis.ts`
Preserves all existing exports and adds/exports deterministic tuning constants for unit-test invariant checks:

```ts
export const CORKSCREW_MAX_REVOLUTIONS = 2;
export const CORKSCREW_BREATHER_MIN_S = 8.0;
export const CORKSCREW_BREATHER_MAX_S = 12.0;
export const STAR_HEAT_RISE_TAU_S = 0.95;
export const STAR_HEAT_FALL_TAU_S = 4.0;
```

- `evaluateCometFlyby(...)` signature unchanged; guarantees `visibility > 0` throughout `(startS, endS)`, `visibility >= 0.95` at `anchorTimeS`, local-frame `(H, V, F)` upper-sky anchoring across `[anchor - 8, anchor + 8]`, `camDistanceM >= 240 m`, `obliqueSin >= 0.70`, and `dot(tailDir, curveDir) === 0`.
- `selectMacroEvents(...)` quantized landmark selection logic remains unchanged so every song preserves its exact exclusive production landmark (`kerr-black-hole` XOR `ionic-comet`) and `nebulaRift` across `v8 → v9`.

### `src/scenarios/solar-loom/path.ts`
Preserves `SOLAR_LOOM_FOV = { min: 62, neutral: 70, max: 139 }`, `SOLAR_LOOM_SPEED`, `SOLAR_LOOM_STAR_REF_ASPECT = 1.58`, `SOLAR_LOOM_STAR_NDC_LIMIT = 0.96`, `starDirectionAt`, `projectStarToReferenceNdc`, and `createSolarLoomPath`, and exports:

```ts
export const SOLAR_LOOM_STAR_MIN_NDC_Y = -0.05;
export const STAR_FOV_REF_DEG = 72.0;
export const STAR_FOV_COMPENSATION = 0.75;
export const STAR_MAX_RADIUS_DEG = 26.0;
export const STAR_QUAD_MAX_HALF_ANGLE_DEG = 76.0;

/**
 * Pure stateless FOV-compensated angular radius (radians) for the Living Star.
 * Scales smoothly with wide FOV (up to 139°) using ~75% optical compensation relative to 72° cruise,
 * strictly bounded below STAR_MAX_RADIUS_DEG so starRadiusRad * 2.34 never clips the proxy quad.
 */
export function computeFovCompensatedStarRadiusRad(
  starHeat: number,
  valley: number,
  climaxW: number,
  section: number,
  fovDeg: number,
  isSilent: boolean,
): number;
```

### `src/scenarios/solar-loom/geometry.ts`
Preserves all existing exports and exports conduit scale bounds:

```ts
export const SPIRE_MIN_HEIGHT = 650.0;
export const SPIRE_MAX_HEIGHT = 1200.0;
export const SPIRE_STAR_CLEARANCE_DEG = 14.0;
```

---

## 3. Procedural Mesh Geometry Contracts (`src/scenarios/solar-loom/scene.ts`)

| Builder Export | v9 Contract |
|----------------|-------------|
| `buildBracketGeometry()` *(exported)* | Continuous swept curved chamfered aerodynamic fin per side (`12–16` arc stations, smooth normals, `aChannelMask = 0.0`, outer guardrail clearance `\|x\| >= 4.02 m`, front-facing winding, zero `BoxGeometry` calls). |
| `buildSpireGeometry()` | Open-ended (`openEnded = true`) tapered cylindrical shaft (`y ∈ [-0.5, +0.5]`) with raised recessed structural collars; zero flat end caps. |
| `buildFarSpireGeometry()` | Open-ended (`openEnded = true`) 6-sided tapered cylinder matching near spire shaft. |
| `buildMegaRingGeometry()`, `buildCollarHoopGeometry()`, `buildObsidianTorusGeometry()`, `buildCraggyAsteroidGeometry()`, `buildFarAsteroidGeometry()` | Preserved intact (all existing geometry invariants continue passing). |

---

## 4. GLSL ES 3.00 Shader Uniform & Behavior Contracts (`shaders.ts` & `scene.ts`)

All shaders remain strict GLSL ES 3.00 / WebGL 2, using `safeNormalize()`, `clamp(dot(...), 0.0, 1.0)`, `pow(max(1.0 - ndotv, 0.0), exp)`, and computing `dFdx`/`dFdy` strictly before any `discard`.

| Shader | Updated / Added Uniforms & Varyings | Behavioral Contract |
|--------|-------------------------------------|---------------------|
| `NEBULA_BAKE_FRAG` | *(unchanged)* | Adds subtle broad smooth FBM gas layer (`<= 0.14` weight) strictly along `galBand` beneath bright filaments; keeps `65%–75%` velvet-black void. |
| `GALAXY_FRAG` | *(unchanged)* | Sharper spiral arm power (`2.35`), deeper inter-arm & mid-plane dust contrast (`1.55`), boosted mid/far `diskGain` (`mix(0.76, 1.08, sizeFactor)`), and stronger warm-core vs. cool-arm contrast. |
| `STAR_UNIFIED_FRAG` | *(unchanged)* | Deeper limb darkening (`pow(ndotv, 0.92)`), darker solar pores (`poreCol * 0.22`), lower flat disc interior `baseGain` (`0.68..0.84`) so convective granulation survives ACES + bloom without washing out white. |
| `RIBBON_FRAG` | **Added**: `uniform samplerCube tNebulaCube;` (replaces `tNoise` env blotch lookup) | Samples `tNebulaCube` along galactic-rotated `reflDir` with `nebulaDualPalette` at restrained gain `(0.14 + 0.36 * fresnel)` over dark smoked glass `vec3(0.007, 0.010, 0.016)`; compresses grazing solar reflection via `rawSunSpec / (1.0 + 0.68 * rawSunSpec)`. |
| `FAR_RIBBON_FRAG` | **Added**: `uniform samplerCube tNebulaCube;`, `uniform float uTime;`, `uniform float uStarHeat;`, `uniform float uSlopeBias;` | Luminance-matched to `RIBBON_FRAG` dark smoked-glass deck + sky reflection; smooth quadratic rail attenuation + smooth alpha fade-out across `[1500, 2100 m]` (`transparent: true, depthWrite: true`), eliminating linear seam & white horizon spear. |
| `HARDWARE_FRAG` | *(unchanged)* | Restrained satin specular (`specShell * 0.95`) complementing smooth curved chamfered brackets. |
| `RING_FRAG` | *(unchanged)* | Tightened `edgeSpill` (`smoothstep(0.72, 0.98, ...)` at `0.32`), refined `neonPower` (`0.86 * distGlow + steadyFill`), darker titanium shell — crisp housing-vs-trim separation, zero beat strobing. |
| `FAR_RING_VERT` / `FAR_RING_FRAG` | **Added varying**: `varying vec3 vRingAxis;` | Computes `faceAlign = abs(dot(ringAxis, v))`; smoothly attenuates distant edge-on rings (`dist > 720 m`) to eliminate floating coiled-spring silhouettes. |
| `TORUS_VERT` / `TORUS_FRAG` | **Added varying**: `varying float vLocalZ;` | Keeps dark glossy obsidian interior (`beatGlow` diffuse `0.04`), concentrating beat pulse onto sharp outer Fresnel (`pow(..., 3.8)`) and crisp slender equatorial glow line (`exp(-pow(vLocalZ / 0.022, 2.0))`). |
| `SPIRE_FRAG` / `FAR_SPIRE_VERT` / `FAR_SPIRE_FRAG` | **Added varying** on `FAR_SPIRE_VERT`: `varying vec3 vLocalPos;` | Smooth end opacity fade `endFade = smoothstep(0.50, 0.34, abs(vLocalPos.y))` (`if (endFade < 0.02) discard;`, `transparent: true`, `NormalBlending`, `depthWrite: true`, `gl_FragColor = vec4(col, endFade)`) + subtle longitudinal fluting. |
| `CANYON_PILLAR_FRAG` | *(unchanged)* | `STEPS = 12`, 3D noise-warped organic radial envelope (`radialWarp`), `nebulaDualPalette`-harmonized cloud hues, deeper dark dust core vs. sunlit rim contrast. |
| `ASTEROID_FRAG` / `FAR_ASTEROID_FRAG` | *(unchanged)* | Weights basalt `rimFire` by physical star direction `smoothstep(-0.25, 0.45, dot(baseN, l))`; close (`< 140 m`) volcanic asteroids slightly widen magma fissure continuity while keeping `crackFreq * 2.15` and dark matte rock. |
| `CRYSTAL_FRAG` | **Added**: `uniform float uIntroReveal;` | Matches all other 8 corridor shaders: early discard `if (uIntroReveal <= 0.001) discard;` + IGN horizon dissolve; bound to shared `this.uIntroReveal` on `crysMat` in `scene.ts` (`9` bound corridor materials total). |
| `DUST_VERT` / `DUST_FRAG` | *(unchanged)* | Cool crystalline particles capped at `4.5 px` radius with soft feathered SDF (`smoothstep(0.46, 0.14, d)`) and crisp pinpoint starlight core glint. |

---

## 5. Post-Processing Pipeline Contract (`src/scenarios/solar-loom/post.ts`)

`SolarPostAdapter` and `SolarPostFrame` interfaces remain **`100%` unchanged**. Internal stages of `SolarPost`:

1. **Stage 1a/1b**: Celestial Pass + Main World Pass into adaptive MSAA HDR `sceneTarget` + resolved `DepthTexture` *(unchanged)*.
2. **Stage 2a**: `1/2`-res Volumetric Close Nebula Pass (`nebulaScene` -> `nebulaTarget`) *(unchanged)*.
3. **Stage 2b *(NEW)***: `1/2`-res `3×3` Gaussian Denoise Pass (`NEBULA_BLUR_FRAG`: `nebulaTarget` -> `nebulaBlurTarget`), smoothing IGN raymarch jitter at `< 0.12 ms` GPU cost (`1080p`). `FINAL_FRAG` reads `tNebula = this.nebulaBlurTarget.texture`. Both `nebulaBlurTarget` and `nebulaBlurMat` resize in `resize()`, mirror `UnsignedByteType` fallback when float buffers are unavailable, and dispose cleanly in `dispose()`.
4. **Stage 3**: `1/4`-res Real-Occlusion Crepuscular Sunbeams (`SHAFT_FRAG`) — tightened diffuse radial decay (`exp(-rDist * rDist * mix(11.5, 8.2, uStarHeat))`), tightened `tightHalo` (`mix(12.5, 8.2, uStarHeat)`), stronger directional ray contrast (`pow(rayVis, 1.25)`), preserving deep velvet-black vacuum outside the solar cone.
5. **Stage 4**: 4-Level Selective Bloom (`BLOOM_DOWN_FRAG` with `finiteClamp` + `BLOOM_UP_FRAG`) *(unchanged)*.
6. **Stage 5**: Final Composite (`FINAL_FRAG`: Kerr lens + denoised 3D close nebula + occluded shafts + bloom + flare + ACES + IGN) *(unchanged)*.
