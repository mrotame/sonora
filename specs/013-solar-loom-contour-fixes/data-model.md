# Phase 1 Data Model & Rendering State Architecture: The Solar Loom (`013-solar-loom-contour-fixes`)

**Feature**: `specs/013-solar-loom-contour-fixes` | **Date**: 2026-12-08  
**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

---

## 1. Key Entities & Architectural Mapping

Because `013-solar-loom-contour-fixes` builds incrementally on `v12` strictly inside the GPU rendering/shader pipeline (`shaders.ts`, `post.ts`, `scene.ts`), zero changes occur to Worker segment descriptors (`SolarLoomSegment`, `SolarLoomFarSegment`), procedural geometry layouts (`logic.ts`, `path.ts`, `analysis.ts`, `geometry.ts`, `beats.ts`), or permanent world seeds (`stableSongSeed: true`). The spec entities map directly to rendering contracts as follows:

| Spec Entity | Runtime Representation | Key Properties / Parameters | Invariants & Validation Rules |
| :--- | :--- | :--- | :--- |
| **Distant Corridor Silhouette** | `farAstMat` + `farRingMat` + `ringMat` (`opaqueObjects`) & `spireMat` + `farSpireMat` + `torusMat` + `farRibbonMat` (`transparentObjects` with `depthWrite: true`) | `transparent`, `depthWrite`, `depthTest`, `renderOrder`, vertex emergence scale / tube taper, non-overlapping handover thresholds (`476/480`, `576/580`, `718/722`, `580/584` m), horizon atmospheric `atmCol` blend | Zero `ign(...)` pixel-hole `discard`; zero `depthWrite: false` on solid/structural meshes; near handoff strictly partitions far depth to prevent double-alpha dips; near/far scale/haze vanishes before outer draw cutoff without phantom zero-color depth holes (`alpha < 0.04` early-discard on tip fades only). |
| **Thin Luminous Accent** | `RIBBON_FRAG`, `FAR_RIBBON_FRAG`, `TORUS_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG` | Signed `fwidth(vUv.x)`, `bandCov(absU, fwU, a, b)`, `fwidth(vLocalZ)` EQ-line filter, normal-variance `fwN = length(fwidth(n)) + fwidth(ndotv)`, Nyquist-faded `collar`/`flute`, grazing rim clamp | All `fwidth(...)` calls execute strictly prior to any conditional `discard`; `rail` (`[0.745, 0.845]`) and `guardrail` (`[0.875, 1.055]`) stay cleanly separated without cross-section smearing; `1–3` px accents conserve total energy instead of spiking HDR white teeth. |
| **Occlusion & Halo Boundary** | `SolarPost` render passes (`sceneTarget` -> `aaSceneTarget` -> `nebulaBlurTarget` -> `shaftTarget` -> `bloom` -> `FINAL_FRAG`) | `desiredSamples` pixel-budgeted `4×`/`2×` MSAA, `aaSceneTarget` (`HalfFloatType` / fallback), `SCENE_AA_FRAG` (8-step Lottes FXAA 3.11 + Karis HDR blend), `SHAFT_FRAG` without coarse self-cutout, `FINAL_FRAG` full-res `foregroundMask` | Single-moment evaluation (`0` temporal history); perceptual edge threshold `>= 1/64` smooths dark silhouettes against space; conservative `blendL <= 0.28` preserves `1`-px curves; `aaSceneTarget.a` propagates anti-aliased silhouettes to `FINAL_FRAG` solar shaft masking & BH lens mask; `4×4` boxy solar halo eliminated. |

---

## 2. World-Scene Depth & Render-Order Pipeline

Within `Stage 1b` (`SolarPost.render()` drawing `worldScene` into `sceneTarget` after `Stage 1a` `celestialScene` + `clearDepth()`):

| Pass Queue | Order (`renderOrder`) | Material / Pool | Distance Partition | Blending & Depth State |
| :--- | :--- | :--- | :--- | :--- |
| **Opaque (`opaqueObjects`)** | `2` | `astMesh` (`astMat`) | `0 .. < 580 m` (small scale-out) | `transparent: false`, `depthTest: true`, `depthWrite: true` |
| **Opaque (`opaqueObjects`)** | `2` | `farAstMesh` (`farAstMat`) | `576 .. < 1040 m` (vertex scale-in) | `transparent: false`, `depthTest: true`, `depthWrite: true` |
| **Opaque (`opaqueObjects`)** | `2` | `ringMesh` (`ringMat`) | `0 .. < 480 m` (vertex profile taper) | `transparent: false`, `depthTest: true`, `depthWrite: true` |
| **Opaque (`opaqueObjects`)** | `2` | `farRingMesh` (`farRingMat`) | `476 .. < 900 m` (vertex tube taper) | `transparent: false`, `depthTest: true`, `depthWrite: true` |
| **Transparent (`depthWrite` early)** | `1` | `spireMesh` (`spireMat`) | `0 .. < 722 m` | `transparent: true`, `NormalBlending`, `depthTest: true`, `depthWrite: true` |
| **Transparent (`depthWrite` early)** | `1` | `farSpireMesh` (`farSpireMat`) | `718 .. < 2100 m` (haze blend) | `transparent: true`, `NormalBlending`, `depthTest: true`, `depthWrite: true` |
| **Transparent (`depthWrite` mid)** | `2` | `torusMesh` (`torusMat`) | `0 .. < 760 m` (vertex scale-out) | `transparent: true`, `NormalBlending`, `depthTest: true`, `depthWrite: true` |
| **Transparent (`celestial overlay`)** | `3` | `bhMesh` (`bhMat`) | Flyby `500 .. 2400 m` | `NORMAL_PRESERVE_ALPHA`, `depthTest: true`, `depthWrite: false` |
| **Transparent (`track hardware`)** | `4` | `bracketMesh`, `collarMesh` (`hwMat`) | `0 .. FADE_FAR` | `transparent: true`, `depthTest: true`, `depthWrite: true` |
| **Transparent (`far highway`)** | `5` | `farRibbons` (`farRibbonMat`) | `580 .. horizon` (atm mist blend) | `transparent: true`, `depthTest: true`, `depthWrite: true`, `DoubleSide` |
| **Transparent (`near smoked glass`)** | `6` | `ribbons` (`ribbonMat`) | `0 .. < 584 m` | `transparent: true`, `depthTest: true`, `depthWrite: true`, `DoubleSide` |
| **Transparent (`translucent wisps`)** | `7` | `crysMesh` (`crysMat`) | `0 .. FADE_FAR` | `transparent: true`, `NormalBlending`, `depthTest: true`, `depthWrite: false` |
| **Additive particles** | `10` | `dustMesh` (`dustMat`) | Local field | `ADDITIVE_PRESERVE_ALPHA`, `depthTest: true`, `depthWrite: false` |

### State Transitions (Deterministic & Stateless)
- Every uniform (`uCamPos`, `uCamDist`, `uStarColor`, `uAccentColor`, `uStarHeat`, `uExposure`, `uBHScreen`, `uSunUv`) derives solely from current track time `t` and camera state — **zero frame-to-frame retention**.
- Disposing `SolarPost` and `SolarLoomScene` disposes `aaSceneTarget`, `sceneAaMat`, and every geometry/material/target with zero leaked GPU handles.
