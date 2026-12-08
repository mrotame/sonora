# Interface & Invariant Contracts — The Solar Loom v11

**Feature**: `specs/011-solar-loom-v11-polish` | **Date**: 2026-12-08  
**Scope**: Strictly internal to `src/scenarios/solar-loom/` and verified by `tests/solar-loom.test.ts`. Zero shared contracts (`src/scenarios/types.ts`, `shared/contract.ts`, `src/world/`, `src/audio/`, `server/`) or sibling scenarios (`voxel`, `synthwave`) are modified.

---

## 1. Pure Logic, Beat, Path & Geometry Contracts (Worker- and Node-Safe)

### 1.1 `src/scenarios/solar-loom/logic.ts`
- `solarLoomLogic.version === 11`
- `solarLoomLogic.stableSongSeed === true`
- Cross-version identity invariant (ADR 0013): `createScenarioSeed({ audioIdentity, scenarioId: 'solar-loom', scenarioVersion: 11 }, { stableSongSeed: true })` MUST equal `v8`, `v9`, and `v10` bit-for-bit.

### 1.2 `src/scenarios/solar-loom/analysis.ts`
- **Multi-Phase Comet Trajectory (`computeCometFlightSpec`, `evaluateCometFlyby`)**:
  - Exported constants: `COMET_MIN_STAR_SEPARATION_DEG = 18.0`, `COMET_OVERTAKE_MIN_HEAT = 0.65`, `COMET_OVERTAKE_MIN_SPEED_KMH = 165.0`, `COMET_OVERTAKE_MIN_LAT_M = 120.0`, `COMET_MAX_ANGULAR_STEP_DEG = 4.0`.
  - Off-screen arrival: at `t = startS + 0.01`, projected screen coordinate at `fovAt(t)` and `16:9` aspect lies strictly outside the visible viewport (`max(|ndcX|, |ndcY|) > 1.05`), and `visibility === 1.0` upon entering the viewport (zero mid-screen fade-in).
  - Smooth star-cleared flight: across `100%` of `0.1 s` steps in `(startS, endS)`, angular separation from `starDir` is `>= 18.0°` and step-to-step angular displacement `Δθ <= 4.0°` (zero teleports).
  - Dual-branch exits:
    - On calm/moderate post-center tracks (`exitMode === 'deep-space'`): comet accelerates smoothly past `camDistanceM > 2,000 m` before dissolving to `visibility === 0`.
    - On fast, strong orange/crimson post-center tracks (`exitMode === 'overtake'`): comet drifts to `-entrySide`, maintains lateral clearance `>= 120.0 m`, and passes `> 600.0 m` behind camera (`fwdOff < -600.0`) before deactivation.
  - Stateless arbitrary-time reconstruction: evaluating timestamps in random order produces bit-identical `CometFlybyState`.
- **Balanced Multi-Climax Choreography & Comet Drop Coverage (`buildCorridorZones`)**:
  - Preserves strict `rings <-> asteroids` alternation and spotless `20.0 s` calm opening (`introClearS`).
  - On normal tracks (`>= 50 s`) with `2+` hot climaxes/peaks: at least one hot climax/peak occurs in a Ring Stretch and at least one in an Asteroid Stretch (verified post gap-closing).
  - Comet corridor reserve narrows to `[anchor - 5.0 s, anchor + 4.5 s]` (scaled on `< 50 s`); sustained energetic drops coinciding with a Comet have `<= 16.0 s` open sky past `anchor`.
  - `introPhysicalStartS` on normal tracks (`>= 50 s`) sits at horizon lead (`d(introPhysicalStartS) - d(introClearS) >= 650 m` when track length allows) so first structures emerge from the distant horizon after `t = 20.0 s`.
- **Black Hole Staging & Calm Ending (`selectMacroEvents`, `computeBlackHoleFlyby`, `analyzeSolarLoom`)**:
  - Exported constants: `BH_ASTEROID_CLEARANCE_DEG = 18.0`, `BH_PEAK_CLEARANCE_WINDOW_S = 6.0`.
  - No `corkscrew-360` roll burst overlaps `[bhEvent.anchorTimeS - 5.5, bhEvent.anchorTimeS + 5.5]`.
  - At `bhEvent.anchorTimeS`, Black Hole off-axis angle lies inside a balanced compositional frame (`22°..46°` rather than `> 65°` viewport margin) while preserving `>= 380 m` track clearance and `>= 28°` star/galaxy clearance.
  - When `isCalmEnding === true` (`musicEndS >= 18`), `starHeat` cools smoothly to `<= 0.14` by `musicEndS - 1.5` (and stays `<= 0.14` through epilogue).

### 1.3 `src/scenarios/solar-loom/beats.ts` & `src/scenarios/solar-loom/geometry.ts`
- **Beat-Locked Tunnel Rings (`computeTunnelRingPlacements`, `ringExitTime`)**:
  - `TUNNEL_EXIT_LEAD_S === 0.0` (zero systematic `+95 ms` lag).
  - On rhythmic tracks with `confidence >= 0.12` (including `96 / 128 / 150 BPM` across slow `60–95 km/h` and fast `180–230 km/h` stretches): `>= 90%` of beat-locked tunnel rings satisfy `|ringExitTime(path, ring.distanceM) - ring.beatTimeS| <= 0.035 s` (`<= 35 ms`).
  - On steady-tempo stretches, consecutive ring time intervals lock onto a consistent `1×` or `2×` beat period (standard deviation `<= 45 ms`) while preserving `>= 16.0 m` physical spacing.
  - Beatless tracks (`confidence < 0.12`) fall back smoothly to even `~28.0 m` architectural spacing.
- **Conduits, Clouds, Asteroids, Crystals & Ribbon Geometry (`geometry.ts`)**:
  - `SPIRE_STAR_CLEARANCE_DEG >= 20.0`; `emitSpiresForRange` emits `0` conduits across `[comet.startS, comet.endS]` and preserves near/far parity.
  - `emitCanyonPillarsForRange` gates strictly by `ts >= analysis.introPhysicalStartS` and enforces lateral track clearance `latDist >= rxScale + 26.0` (zero clouds intersecting the glass deck).
  - `emitAsteroidsForRange` enforces `>= 18.0°` angular clearance around the Black Hole event horizon during `[bh.anchorTimeS - 6.0, bh.anchorTimeS + 6.0]` with bit-exact near/far parity.
  - `buildRibbonData` emits normalized `aTangent` (`vec3` attribute) for both near and far ribbons, with `FAR_RIBBON_SAMPLES >= 32` and `< 1e-5 m` segment seam continuity.
  - `emitIceCrystalsForRange` uses elongated prismatic scaling (`sy / sx >= 3.0`) while maintaining `>= 6.0 m` camera clearance (`>= 10.0 m` crystal surface clearance).

### 1.4 `src/scenarios/solar-loom/path.ts`
- During `corkscrew-360` rolls: star orbital radius tightened (`cRad <= 0.46`) and vertical safeguard floor raised (`minAllowedY >= -0.52`), reducing deck-occlusion duration while preserving `100%` `>= 50%` visibility and all vestibular comfort limits (`ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`).
- Non-corkscrew tiered star framing (`ndcY >= -0.05` for `|roll| <= 25°`, `>= -0.12` for `|roll| > 25°`) remains `100%` intact.

---

## 2. Shader, Post-Processing & Scene Contracts (`shaders.ts`, `post.ts`, `scene.ts`)

### 2.1 Olive-Free Thermal Palette Contract (`SOLAR_PALETTE_GLSL`, `evalStarColors`)
- Across `100%` of `heat ∈ [0.0, 1.0]` sampled in `0.01` steps:
  - `outCore`, `outAccent`, rim, and pore colors satisfy **`G <= Math.max(R, B) + 0.035`** (mathematically excluding muddy olive-green and chartreuse casts during warm→cool transitions and calm endings).
  - At `heat = 1.0` (Red Giant), `R > G > B` holds (zero salmon-pink desaturation under ACES).

### 2.2 Shader & Scene Material Contracts (GLSL ES 3.00, NaN-Safe)
- `SPIRE_FRAG` & `FAR_SPIRE_FRAG`: dissolve over `smoothstep(uStarRadiusRad * 1.85, uStarRadiusRad * 2.85, starAng)`; bind `tNebulaCube` for `> 550–650 m` atmospheric depth haze and fade out smoothly by `1,380 m`; both `spireMat` and `farSpireMat` set `depthWrite: false`; `FAR_SPIRE_FRAG` receives `vSpireMeta` for medium-range architectural detail.
- `RING_FRAG` & `FAR_RING_FRAG`: matched `profileVis` (`smoothstep(0.30, 0.76, faceAlign)`) + earlier handover `[420, 520] m` + full far dissolve by `900 m` (zero coiled-spring stacking).
- `TORUS_FRAG` & `torusMat`: `transparent: true, depthWrite: false`, binds `uStarRadiusRad`, dissolves across `smoothstep(uStarRadiusRad * 1.15, uStarRadiusRad * 1.95, starAng)`.
- `RIBBON_FRAG` & `FAR_RIBBON_FRAG`: consume baked `aTangent` (zero noisy `dFdx/dFdy` tangent calculation); Nyquist-faded `aaLine` + `detailKeep` (`95–310 m`) on all diagonal engraving; identical `railFade` (`260–680 m`); smooth complementary alpha cross-fade `[520, 640] m` (`farRibbonMat.depthWrite = false`); monotonic arc-length dissolve (`520–1,080 m` straight / `380–760 m` curved) with distance-attenuated grazing Fresnel/specular; elevated smoked-glass opacity (`0.68–0.80` base + `centerSmoke`).
- `buildBracketGeometry` & `HARDWARE_FRAG`: low-profile swept aerodynamic fins (`maxY <= 0.50 m`); samples `tNebulaCube` with dark titanium-graphite albedo (zero violet `tNoise` synthesis).
- `NEBULA_BAKE_FRAG` & `SKY_DOME_FRAG`: smooth multi-scale `softFbm` veils preserving `65%–70%` velvet-black void and softer cool-regime rim contrast.
- `CANYON_PILLAR_FRAG`, `NEBULA_BLUR_FRAG`, `FINAL_FRAG` (`post.ts`): center-texel depth + `22 m` soft raymarch depth feathering; bilateral depth-aware 3×3 blur and bilateral depth-guided upsample binding existing `sceneTarget.depthTexture` (zero new render targets or passes).
- `buildCrystalShardGeometry` & `CRYSTAL_FRAG`: hexagonal bipyramidal elongated prism (`transparent: true, depthWrite: false`), deep translucent sapphire interior + `tNebulaCube` refraction + sharp Fresnel (`pow(..., 3.8)`) & specular (`pow(..., 110)`).
- `ASTEROID_FRAG` & `FAR_ASTEROID_FRAG`: narrow dual-ridge tectonic volcanic fissures (`< 120 m`) with separated crimson walls and incandescent amber-white cores; `uStarRadiusRad` + `uAsteroidZoneBlend` solar suppression for far upcoming asteroids (`> 240 m`); `uBhDir` + `uBhClearStrength` `18°` Black Hole clearance.
- `cometCoreMat`: `transparent: true` with clean distance-driven alpha fade (zero black opaque mid-screen silhouette).
- Complete GPU disposal preserved in `SolarLoomScene.dispose()` and `SolarPost.dispose()` with zero added runtime dependencies.
