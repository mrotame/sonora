# Phase 0 Research & Engineering Decisions: The Solar Loom Contour & Occlusion Fixes

**Feature**: `specs/013-solar-loom-contour-fixes` | **Date**: 2026-12-08  
**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

---

## R1 — Pre-Bloom Perceptual Edge Anti-Aliasing (`SCENE_AA_FRAG`), Karis HDR Weighting & Full-Resolution Solar Shaft Masking (`FR-001`, `FR-002`, `FR-005`, `FR-006`, `SC-001`, `SC-003`)

- **Current Codebase Findings (`post.ts`, `node_modules/three/build/three.module.js`)**:
  1. **Broken v12 `FXAA_FRAG` (`post.ts:323–430`)**:
     - `lumaSubpix = 0.25 * (lumaNS + lumaEW)` (`L356`) averages only the 4 cardinal neighbors while discarding the 4 already-fetched diagonals (`lumaNW/NE/SW/SE`, `L349–352`), and `blendL = clamp((rangeL / range) - 0.25, 0.0, 0.75) * (1.0 / 0.75) * 0.75` (`L358`) simplifies linearly to a `0.75` texel perpendicular shift (contradicting `012/research.md`'s quadratic `<= 0.55` curve). On thin `1–3`-pixel diagonal curves (`obsidianTori`, `farRibbon` rails, thin conduit highlights), all 4 cardinal taps fall in dark background (`rangeL / range -> 1.0`), forcing `0.75` texel cross-blends that chop arcs into beaded dots.
     - Early-out threshold `range < max(1.0 / 32.0, rangeMax * (1.0 / 12.0))` (`L343`) skips dark-on-dark asteroid/conduit silhouettes (`delta < 8/255`).
     - Edge endpoint walk runs only `4` iterations (`L401–410`, ~`6.5` px reach) and advances `uv1 -= offset * stepMul` / `uv2 += offset * stepMul` *after* the last texture lookup (`i = 3`), computing `dist1`/`dist2` (`L413–414`) from an unsampled UV.
     - `FXAA_FRAG` runs in Stage 6 on `ldrTarget` *after* `FINAL_FRAG` already added `tShafts`, `tBloom`, solar flare, and `acesTonemap` — spreading raw jagged HDR spikes through bloom first and contaminating edge gradients.
  2. **HDR MSAA Linear Resolve Behavior (`node_modules/three/build/three.module.js:12992`, `post.ts:584–597`)**:
     - Verified in `three@0.187.0` (`setupRenderTarget`): `WebGLRenderTarget` with `samples > 0` allocates multisampled renderbuffers (`renderbufferStorageMultisample`) resolved internally via `blitFramebuffer`, NOT `TEXTURE_2D_MULTISAMPLE` (`sampler2DMS`). Thus custom per-sample GLSL `texelFetch` resolves cannot attach directly to Three.js's built-in multisampled `WebGLRenderTarget` without non-standard WebGL extensions/private handles.
     - Additionally, `desiredSamples = renderer.getPixelRatio() <= 1.25 ? 4 : 2` (`post.ts:585`) cuts MSAA in half at standard desktop HiDPI scaling (`150%`), degrading edges on high-DPI displays (`FR-006`).
  3. **1/4-Res Solar Ray Foreground Cutout (`post.ts:115–119`)**:
     - `SHAFT_FRAG` executes at `1/4` screen resolution and multiplies shafts by `foregroundMask = mix(0.10, 1.0, selfOpen)` using `tScene.a`, baking coarse `4×4`-pixel stair-stepped cutouts around asteroids silhouetted against the Sun (`t=38s`).
- **Decision**:
  1. **Move Edge AA Upstream Before Bloom & Shafts (`Stage 1c`: `sceneTarget` -> `aaSceneTarget`)**:
     - Replace post-tonemap `ldrTarget` + `FXAA_FRAG` with a full-resolution `aaSceneTarget` (`this.type` — `HalfFloatType` normally, `UnsignedByteType` on low-precision fallback) fed by a corrected GLSL ES 3.00 FXAA 3.11 pass (`SCENE_AA_FRAG`) right after `Stage 1b`.
     - Inside `SCENE_AA_FRAG`, compute perceptual sRGB edge-detection luma `acesTonemap(rgb * uExposure) -> pow(1/2.2) -> dot(..., (0.299, 0.587, 0.114))` while keeping linear HDR outputs intact:
       - Lower early-out floor from `1.0 / 32.0` to **`1.0 / 64.0`** (`max(1.0 / 64.0, rangeMax * (1.0 / 8.0))`) so low-contrast dark silhouettes against deep space are cleanly anti-aliased without falsing on flat void (`FINAL_FRAG` applies `ign` debanding afterwards).
       - Compute genuine 8-neighbor FXAA 3.11 `lumaSubpix = (2.0 * (lumaNS + lumaEW) + (lumaNW + lumaNE + lumaSW + lumaSE)) / 12.0` with conservative quadratic thin-line-safe subpixel blend capped at **`0.28`** (preserving continuous `1`-px curves and glowing rails cleanly).
       - Traverse up to **`8` steps** (`1.0, 1.0, 1.5, 1.5, 2.5, 2.5, 4.0, 4.0` texels per direction -> `19` texels each way) advancing UV *before* sampling only when `!reached`, never shifting `uv1`/`uv2` past the last sampled position.
       - Apply **Karis luminance-weighted 2-tap HDR blend** (`w = 1 / (1 + lum)`) across `vUv` and its cross-edge neighbor `vUv + step` for `.rgb` when `finalOffset` shifts off-center (suppressing single-pixel HDR coverage blowout against black space while keeping interior HDR `> 1.0` glow intact for `BLOOM_DOWN_FRAG`), and linearly filter `.a` (`tScene.a`) so god-ray and Black Hole foreground occlusion masks inherit clean anti-aliased boundaries too!
  2. **Pixel-Budgeted Adaptive MSAA (`post.ts:585`)**:
     - Set `desiredSamples = w * h <= 2_800_000 ? 4 : 2;` clamped to `renderer.capabilities.maxSamples`, guaranteeing full `4×` MSAA across `1080p` standard and `150%` desktop HiDPI scaling while throttling gracefully to `2×` above ~`2.8M` pixels (4K).
  3. **Full-Resolution `foregroundMask` in `FINAL_FRAG` (`post.ts:115–119`, `293`)**:
     - Remove the coarse per-pixel `selfOpen` multiplier from `1/4`-res `SHAFT_FRAG` (keep radial `open = 1.0 - tScene.a` ray marching smooth across shafts) and apply `mix(0.10, 1.0, 1.0 - clamp(baseScene.a, 0.0, 1.0))` directly in `FINAL_FRAG` using the full-resolution smoothed `baseScene.a`, eliminating `4×4` blocky solar haloes at zero extra fetch cost.
     - Restore `ign(gl_FragCoord.xy)` debanding at the end of `FINAL_FRAG`, rendering directly to `previous`.
- **Rationale**: Fixes every post-processing root cause in one coherent pass within `SolarPost`'s existing target count (swapping `ldrTarget` for `aaSceneTarget`), stays 100% stateless across frames (`0` TAA history), and complies strictly with Three.js `0.187.0` and ADR 0005.
- **Alternatives Considered**:
  - *Full custom WebGL 2 `gl.texStorage2DMultisample` bypass (`sampler2DMS`)*: Rejected — bypasses Three.js `WebGLRenderTarget` internal framebuffer lifecycle (`three.module.js:12974–13008`), brittle across resize/fallback paths and unnecessary once grazing rim HDR spikes are pre-filtered and SCENE_AA uses Karis weighting.
  - *Multi-pass SMAA 1x with Area/Search LUT textures*: Higher shader/memory complexity; viable fallback later if morphological 8-step Lottes FXAA 3.11 + pre-filtered shaders still leaves corner steps.
  - *SSAA `1.5×–2×` internal resolution*: `2.25×–4×` fill-rate penalty threatens `60 FPS @ 1080p` on integrated/mobile GPUs.

---

## R2 — Derivative-Clamped Grazing Rims, Torus Lines, Conduit Collars & Box-Filtered Highway Rails (`FR-001`, `FR-004`, `SC-001`, `SC-003`)

- **Current Codebase Findings (`shaders.ts`, `geometry.ts`)**:
  1. `TORUS_FRAG` (`L1227–1248`) uses fixed `eqLine = exp(-pow(vLocalZ / 0.022, 2.0))`, un-clamped `pow(1.0 - ndotv, 3.8)`, and sharp `specSharp = pow(..., 110.0)` without `fwidth` filtering (`< 1 px` width at `200–600 m` causes sparkling dots).
  2. `SPIRE_FRAG` (`L1319–1332`) and `FAR_SPIRE_FRAG` (`L2218–2228`) compute high-frequency procedural `collarEdge = smoothstep(0.90, 0.99, abs(sin(vLocalPos.y * 42.0 + ...)))`, `flute`, and raw `pow(1.0 - ndotv, 4.0)` rim peaks right along grazing pixels (`10 -> 161 -> 34` sRGB luminance tooth measured at `t=85s`).
  3. `ASTEROID_FRAG` (`L1752–1758`, `1839–1840`) and `FAR_ASTEROID_FRAG` (`L2340–2349`) add intense `rim` + `eclipseRim` at subpixel rocky silhouette tangents.
  4. `FAR_RIBBON_FRAG` (`L2021–2088`) and `RIBBON_FRAG` (`L805–858`) evaluate `fwU = fwidth(absU)` (which folds gradient sign at center `vUv.x == 0`) and expand `edgeW = max(0.015, fwU * 1.15)` symmetrically across `[0.745, 0.845]`, smearing rails into guardrails when `fwU > 0.15` on far curves.
- **Decision**:
  1. **Pre-Discard Derivative Evaluation (`GLSL ES 3.00`)**: Evaluate all `fwidth(...)` gradients at the top of `void main()` strictly before any conditional `discard` branch (`2×2` helper-lane safety).
  2. **Exact Box-Filtered Stripe Coverage (`bandCov`) & Signed `fwidth(vUv.x)` in `RIBBON_FRAG` / `FAR_RIBBON_FRAG`**:
     - Replace `fwidth(absU)` with `float fwU = max(fwidth(vUv.x), 1e-4);` and use exact pixel-footprint interval overlap `bandCov(absU, fwU, a, b)` (analytical 1D pre-filtering integrating coverage strictly inside `[a - 0.55*fwU, b + 0.55*fwU]` normalized by span width). Keeps `[0.745, 0.845]` neon rails and `[0.875, 1.055]` guardrails strictly separated and energy-conserved at all horizon distances instead of smearing across the deck.
  3. **Normal-Variance (`fwidth(n)`) & Curvature Attenuation on Grazing Rims/Collars (`TORUS_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`)**:
     - Attenuate sharp grazing rims & specular exponents monotonically with pixel normal change `fwN = length(fwidth(n)) + fwidth(ndotv)` (`rimFilter = 1.0 / (1.0 + fwN * fwN * k)` and smooth silhouette rolloff near `ndotv < 0.08` at long distance), preventing bright HDR spike teeth on `1–2`-pixel outlines while keeping bevel glow rich across close/mid curves.
     - Filter `TORUS_FRAG` `eqLine` via `eqW = max(0.022, fwZ * 1.10)` with energy scaling `(0.022 / eqW)`.
     - Nyquist-fade `SPIRE_FRAG` / `FAR_SPIRE_FRAG` `collar` / `collarEdge` / `flute` using `fwidth(vLocalPos.y)` and `fwN` (matching `aaLine`'s proven Nyquist fade).

---

## R3 — Restoring True Physical Depth Occlusion & Artifact-Free Horizon Transitions (`scene.ts`, `shaders.ts`)

- **Current Codebase Findings (`scene.ts`, `shaders.ts`, `node_modules/three/build/three.module.js`)**:
  - Verified in `three@0.187.0` (`WebGLRenderLists.push`, lines `7968–7978`, and `renderObjects`, `17824–17826`): meshes with `transparent: true` move after all opaque meshes and render unsorted per instance when pooled into `InstancedMesh`. Setting `depthWrite: false` on `torusMat` (`renderOrder=2`), `spireMat` (`renderOrder=1`), `farSpireMat` (`renderOrder=1`), `farRingMat` (`renderOrder=1`), `farAstMat` (`renderOrder=1`), and `farRibbonMat` (`renderOrder=5`) broke self-occlusion on collared spires, caused background tori to draw over foreground spires, dropped overlapping handover opacity to `0.75`, left dark smears off `farRibbon` horizon tips (`gl_FragColor` fading `0.007` black glass over bright nebula), and diluted `tScene.a`.
  - Meanwhile, `RING_FRAG` still performs `if (profileVis < 0.05) discard;` (`L1061`).
- **Decision**:
  1. **Fully Opaque `depthWrite: true` Pools for Far Asteroids & All Mega-Rings (`farAstMat`, `ringMat`, `farRingMat`)**:
     - Make `farAstMat`, `ringMat`, and `farRingMat` `transparent: false, depthTest: true, depthWrite: true` (`opaqueObjects` queue, `renderOrder = 2`).
     - Replace `farAstMat` alpha fade with continuous `FAR_ASTEROID_VERT` scale emergence `0 -> 1` (`1040 -> 780 m`, plus solar & BH pocket scaling mirroring `ASTEROID_VERT`) paired with subtle `tNebulaCube` atmospheric mist blend near `[840, 1040] m` (`spawnAlpha` factor retained for shading consistency; outputs `alpha = 1.0`). Use clean non-overlapping handover thresholds (`astMat`: `dist >= 580.0` discard; `farAstMat`: `dist < 576.0 || dist >= uAstFarRange.y` discard).
     - Replace binary `RING_FRAG` `profileVis < 0.05` cutout and `farRingMat` transparency with vertex-level minor-radius tube tapering (`tubeScale` around major circle radius `MEGA_RING_INNER_RADIUS + 0.68`) + atmospheric color attenuation across `[260..480]` / `[476..900]` m (`ringMat`: `< 480.0`; `farRingMat`: `[476.0, 900.0)`), discarding cleanly only when `tubeScale <= 0.004`. Zero phantom dark silhouettes, zero binary `discard` edges, full Z-occlusion!
  2. **Depth-Writing Sires & Floating Tori + Clean Non-Smudging Far Ribbon (`spireMat`, `farSpireMat`, `torusMat`, `farRibbonMat`)**:
     - Enable **`depthWrite: true`** on **`spireMat`** (`renderOrder = 1`, `dist < 722.0`), **`farSpireMat`** (`renderOrder = 1`, `dist >= 718.0`, blending toward `atmCol` horizon haze across `[1450, 2100] m` and softly tapering tip fade), and **`torusMat`** (`renderOrder = 2`, scaling smoothly to `0` at `[620, 760]` / star limb via `TORUS_VERT` + `depthWrite: true`).
     - Reject invisible outer fade fragments (`if (alpha < 0.04) discard;`) so near-zero `endFade`/`starClear` tips never write phantom depth pixels against downstream transparent objects, while `100%`-body spires (`|y| <= 0.34`) and tori strictly occlude self-overlapping collars and behind-spires/behind-tori geometry in true 3D depth!
     - Re-order **`bhMesh`** (`depthTest: true, depthWrite: false`) to **`renderOrder = 3`** (after opaque pools, spires `1`, and tori `2`; before hardware `4`, far ribbon `5`, near ribbon `6`, crystals `7`, dust `10`), guaranteeing foreground spires/tori occlude the Black Hole while behind-BH far geometry does not pop over it.
     - Enable **`depthWrite: true`** on **`farRibbonMat`** (`renderOrder = 5`, `dist >= 580.0`, while `ribbonMat` clips at `dist >= 584.0` at `renderOrder = 6`) and blend `FAR_RIBBON_FRAG` deck/spec colors smoothly into `tNebulaCube` atmospheric mist (`atmCol`) ahead of outer horizon fade so curved highway tips dissolve cleanly into cosmic nebula glow instead of stamping dark grey transparency smears over bright galaxies/sky.
- **Rationale**: Completely removes depth inversion, self-overlapping collars, mid-handover `0.75` dips, and far-track dark horizon smudges without bringing back binary `ign` stipple holes (`SC-002`, `SC-003`).
- **Alternatives Considered**:
  - *`alphaToCoverage: true` for smooth distance fade*: Verified in `three@0.187.0` (`L7350, L9340`): moves materials out of `opaqueObjects`, quantizes fade ramps into `4` or `2` coarse stippled plateaus under MSAA, and drops to hard `alphaTest = 0.5` cutoff when MSAA is unavailable.
  - *Per-instance CPU distance sorting for transparent `InstancedMesh`*: Expensive per-frame buffer rebuilds, still leaves inter-mesh (`torusMesh` vs `spireMesh`) and intra-collar self-sorting broken.
