# Design Contracts: The Solar Loom Contour & Occlusion Fixes (`013`)

**Feature**: `specs/013-solar-loom-contour-fixes` | **Date**: 2026-12-08  
**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

---

## 1. Render Pipeline Contract (`src/scenarios/solar-loom/post.ts`)

1. **Adaptive MSAA Coverage (`SolarPost.resize`)**:
   - Compute `desiredSamples = w * h <= 2_800_000 ? 4 : 2;` clamped to `renderer.capabilities.maxSamples` (`samples = maxSamples >= 2 ? Math.min(maxSamples, desiredSamples) : 0`), preserving `4×` MSAA on standard `1080p` and `150%` HiDPI desktops.
2. **Pre-Bloom Scene Edge-AA Pass (`aaSceneTarget` + `SCENE_AA_FRAG`, Stage 1c)**:
   - Immediately after resolving `sceneTarget` (`Stage 1a + 1b`), execute `SCENE_AA_FRAG` outputting to reusable `aaSceneTarget` (`this.type`, `LinearFilter`), properly resized in `resize()` and disposed in `dispose()`.
   - Edge detection MUST evaluate perceptual post-ACES gamma luma (`acesTonemap(rgb * uExposure) -> pow(1 / 2.2) -> dot(..., vec3(0.299, 0.587, 0.114))`).
   - Early-out floor MUST be `<= 1.0 / 64.0` (`max(1.0 / 64.0, rangeMax * (1.0 / 8.0))`) so low-contrast dark silhouettes against deep space are smoothed.
   - Subpixel blend factor `blendL` MUST use 8-neighbor FXAA 3.11 weighted averaging (`(2 * (N + S + E + W) + (NW + NE + SW + SE)) / 12.0`) and cap quadratic subpixel shift at `<= 0.30` so continuous `1–3`-pixel diagonal lines never fragment into beaded dots.
   - Endpoint walk MUST run `8` iterations, advance UV *before* sampling only when `!reached`, and NEVER step past the final sampled coordinate.
   - Final edge sample MUST apply Karis HDR luminance weighting between center and shifted neighbor `.rgb` (suppressing HDR jagged tooth blowout while preserving glowing `> 1.0` interiors) and linearly blend `.a` so smoothed geometric edges propagate cleanly to `SHAFT_FRAG`, `BLOOM_DOWN_FRAG`, and `FINAL_FRAG`.
3. **Full-Resolution Solar Ray Silhouette Mask (`SHAFT_FRAG` + `FINAL_FRAG`)**:
   - All downstream consumers of the scene buffer (`shaftMat`, `downMat`, `finalMat`) MUST read `aaSceneTarget.texture`.
   - `1/4`-res `SHAFT_FRAG` MUST NOT bake hard per-pixel `selfOpen` edge cutouts; `FINAL_FRAG` MUST apply `mix(0.10, 1.0, 1.0 - clamp(baseScene.a, 0.0, 1.0))` directly onto `tShafts` at full screen resolution.
   - `FINAL_FRAG` MUST render directly to `previous` with final `ign(gl_FragCoord.xy)` 8-bit debanding.

---

## 2. Material Depth & Occlusion Contract (`src/scenarios/solar-loom/scene.ts`)

1. **Zero `depthWrite: false` on Structural World Meshes**:
   - `astMat`, `farAstMat`, `ringMat`, and `farRingMat` MUST be opaque (`transparent: false, depthTest: true, depthWrite: true`, `renderOrder = 2`).
   - `spireMat` (`renderOrder = 1`), `farSpireMat` (`renderOrder = 1`), `torusMat` (`renderOrder = 2`), `hwMat` (`renderOrder = 4`), `farRibbonMat` (`renderOrder = 5`), and `ribbonMat` (`renderOrder = 6`) MUST ALL enable `depthWrite: true` and `depthTest: true`.
   - Only intentionally volumetric/translucent-additive overlays remain `depthWrite: false`: `bhMat` (`renderOrder = 3`, occluding behind foreground corridors while cleanly covering far behind-BH geometry), `crysMat` (`renderOrder = 7`), `pillarMat` (`nebulaScene`), and `dustMat` (`renderOrder = 10`).
2. **Preserved Scene Invariants**:
   - All existing v10/v11/v12 geometry buffers and capacities (`buildFarMegaRingGeometry` `32` radial, `buildFarSpireGeometry` `12` radial without end-cap vertices `|ny| < 0.95`, `buildFarAsteroidGeometry` subdiv-`2`, `FAR_RIBBON_SAMPLES = 48`, `SOLAR_PALETTE_GLSL`, `nebulaDualPalette` vs `skyNebulaDualPalette`) remain completely intact.

---

## 3. Shader Anti-Aliasing & Transition Contract (`src/scenarios/solar-loom/shaders.ts`)

1. **Zero Stochastic Pixel-Hole `discard` & Pre-Discard Derivatives**:
   - Maintain `0` occurrences of `ign(...)` + `discard` across world/far shaders.
   - Evaluate all `fwidth(...)` derivatives BEFORE the first `discard;` in `RIBBON_FRAG`, `FAR_RIBBON_FRAG`, `TORUS_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `ASTEROID_FRAG`, and `FAR_ASTEROID_FRAG`.
2. **Non-Overlapping Distance Handovers (Zero Double-Alpha Dips)**:
   - `ASTEROID_FRAG` (`< 580.0 m`) vs `FAR_ASTEROID_FRAG` (`[576.0, 1040.0) m`): `FAR_ASTEROID_VERT` smoothly scales `[1040 -> 780] m` (`spawnScale -> 0`) + solar/BH clears; `FAR_ASTEROID_FRAG` blends distant rim/rock smoothly into cosmic mist while writing `alpha = 1.0`.
   - `RING_FRAG` (`< 480.0 m`) vs `FAR_RING_FRAG` (`[476.0, 900.0) m`): `RING_VERT` & `FAR_RING_VERT` replace binary `profileVis < 0.05` cutout and alpha fade with smooth minor-tube scaling around major ring radius + color fade; both write `alpha = 1.0`.
   - `SPIRE_FRAG` (`< 722.0 m`) vs `FAR_SPIRE_FRAG` (`[718.0, 2100.0) m`): discard faint tip fragments (`alpha < 0.04`) so invisible spire ends do not write phantom depth, and dissolve `farSpire` horizon smoothly toward `atmCol`.
   - `RIBBON_FRAG` (`< 584.0 m`) vs `FAR_RIBBON_FRAG` (`>= 580.0 m`): `FAR_RIBBON_FRAG` blends smoked deck into `tNebulaCube` atmospheric mist (`atmCol`) before dropping cleanly at the far horizon tip, preventing dark smudges against bright skies.
3. **Subpixel Prefiltering**:
   - `RIBBON_FRAG` & `FAR_RIBBON_FRAG`: evaluate signed `fwidth(vUv.x)` + exact interval coverage `bandCov(absU, fwU, a, b)` for `isNeonRail` (`[0.745, 0.845]`) and `isMetalGuard` (`[0.875, 1.055]`).
   - `TORUS_FRAG`: filter `eqLine` width with `fwidth(vLocalZ)` (`eqW = max(0.022, fwZ * 1.10)` + energy normalization `0.022 / eqW`) and damp `fresnel` / `specSharp` by normal variance `fwN`.
   - `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`: damp `rim` / `eclipseRim` / `collar` / `flute` by `fwN` / `fwY` so `1–2`-pixel outlines remain smooth without bright stair-step teeth.

---

## 4. Compatibility, Isolation & Verification Contract

- **Scenario Isolation**: Only `src/scenarios/solar-loom/{post,scene,shaders}.ts`, `tests/solar-loom.test.ts`, and `docs/{PRODUCT_SPEC,TECHNICAL_ARCHITECTURE}.md` (sync if technical descriptions in Section 9.2 change) are touched. Pure Worker generation modules (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `beats.ts`) and all shared modules / sibling scenarios remain unmodified, preserving `solarLoomLogic.version = 12` and ADR 0013 per-song identity continuity.
- **Automated Verification (`tests/solar-loom.test.ts`)**: Update `v12` `US3` (`post.ts` `SCENE_AA_FRAG` / `aaSceneTarget` / full-res shaft mask / depthWrite & opaque far-pool invariants / pre-discard `fwidth` & `bandCov` / `TORUS` `eqW` & `fwN` filtering) while retaining `100%` of deterministic/musical-pace/hue-purity/comet-removal tests green.
