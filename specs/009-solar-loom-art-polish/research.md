# Phase 0 Research & Technical Decisions: The Solar Loom v9 Art-Direction Polish

**Feature**: `009-solar-loom-art-polish` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

This document resolves every algorithmic, optical, geometric, and WebGL 2 / Three.js `0.187.0` graphics unknown across all ten art-direction priorities (`P1–P10`, `FR-001..FR-021`) for **The Solar Loom** (`solarLoomLogic.version: 8 → 9`), strictly isolated to `src/scenarios/solar-loom/`.

---

## Research Task 1 (P1): Comet/Meteor Zero-Visibility Defect & Local-Up Heroic Framing (`FR-001`, `FR-002`)

### Root Cause Confirmed in Codebase
In `src/scenarios/solar-loom/analysis.ts` (`evaluateCometFlyby`), the local helper:
```ts
const smooth = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / Math.max(1e-4, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
```
clamps `edge1 - edge0` to `>= 1e-4`. In the fade-out call `smooth(cometEvent.endS, cometEvent.endS - 4.0, trackTime)`, `edge1 - edge0 === -4.0`, which collapses to `+1e-4`; every timestamp `trackTime < endS` produces a negative numerator clamped to `0`, making `visibility === 0` for the entire encounter. Additionally, `wy = refPose.y + vertOff + refPose.fy * fwdOff` offsets vertically along global `+Y` with a sluggish `coMovingT = anchor + 0.40 * dt` anchor, causing the comet to drift out of the upper forward frame during steep downward dives (`pitch <= -30°`).

### Decision
- Replace the buggy local `smooth()` helper in `evaluateCometFlyby()` with the shared `smoothstep(a, b, x)` already imported from `src/scenarios/dynamics.ts` (which supports descending `a > b` edges identically to Black Hole visibility), with adaptive fade durations `fadeInS = Math.min(3.5, span * 0.25)` and `fadeOutS = Math.min(4.0, span * 0.28)` so even compressed/short windows cleanly reach `1.0` around `anchorTimeS`.
- Anchor `evaluateCometFlyby()` to the roll-free, pitch-aligned local highway basis `(H, V, F)` evaluated at the live clamped pose `poseFn(clampedT)` (where `H = normalize((-fz, 0, fx))` and `V = normalize(H × F)` tilts naturally perpendicular to `F` on climbs and dives without spinning during `360°` corkscrews).
- Parameterize the oblique cross-sky arc in `(H, V, F)` around `dt = clampedT - cometEvent.anchorTimeS` so that throughout `[anchorTimeS - 8 s, anchorTimeS + 8 s]` the comet sweeps smoothly across the upper forward sky (`vertOff > 0`, `fwdOff ∈ [340, 460] m`, `latOff` crossing upper-flank to upper-center, `camDistanceM >= 240 m` strictly enforced).
- Blend the anti-solar direction `-starDir` with the comet's reverse apparent motion when constructing `tailDir`, followed by the existing orthogonalization guarantee (`obliqueSin >= 0.74`, `curveDir ⊥ tailDir`), preserving both Ice and Fire modes.

### Rationale
Using `V = normalize(H × F)` (pitch-aligned, roll-free) guarantees heroic upper-sky framing during steep `-32°` dives while avoiding any dizzying orbital whipping of the comet during banked turns or `360°` rolls.

### Alternatives Considered
- **Using `refPose.u` directly for `vertOff`**: Rejected because `refPose.u` rotates `360°` during corkscrew rolls, causing the comet's world position to spin around the highway rather than traveling along a majestic cosmic trajectory.
- **Keeping `coMovingT` at `0.40`**: Rejected because at `160–220 km/h`, `8 s` equals `355–488 m` along a curving/diving route, pushing the comet outside the forward upper frustum for half of the `16 s` peak window.

---

## Research Task 2 (P2): Sky-Faithful Dark Smoked-Mirror Reflections & Glare Compression (`FR-003`, `FR-004`)

### Root Cause Confirmed in Codebase
`RIBBON_FRAG` (`src/scenarios/solar-loom/shaders.ts`) currently synthesizes `envNeb` from low-frequency `tNoise` (`64³`) with aggressive gain `(0.45 + 1.35 * fresnel)`, painting oversized blurry purple/blue or rust/teal blotches disconnected from the real sky dome. At grazing solar angles (`dot(reflDir, l) ≈ 1`), `sunReflBroad * (0.35 + 0.65 * fresnel) + sunReflTight * 2.4` exceeds `3.2` linear HDR, washing the road center out into flat solid white after ACES + bloom.

### Decision
- Bind the existing baked cubemap `tNebulaCube` (`this.nebulaCubeTarget.texture`, already residing in VRAM for `SKY_DOME_FRAG`, zero additional memory or render passes) as a uniform on `ribbonMat` (and `farRibbonMat` for seamless horizon parity).
- Rotate `reflDir` by the same slow galactic angle `uTime * (6.2831853 / 1500.0)` used in `SKY_DOME_FRAG`, sample `vec4 neb = texture(tNebulaCube, reflGDir)`, and reconstruct the exact sky nebula color via `nebulaDualPalette(uStarHeat, uSlopeBias, nebA, nebB)` at restrained mirror gain `(0.14 + 0.36 * fresnel)` over a deep smoked-glass base `vec3(0.007, 0.010, 0.016)`.
- Tighten `sunReflBroad` (`pow(..., 22.0)` instead of `14.0`) and compress the combined grazing solar reflection via smooth Reinhard-like shoulder `rawSunSpec / (1.0 + 0.68 * rawSunSpec)` so the star's reflection stays a rich, metallic highlight rather than a flat white blowout.

### Rationale
Reusing `tNebulaCube` guarantees `100%` directional and chromatic alignment between the overhead celestial vault and the glass deck reflection at negligible GPU cost (single hardware cubemap tap, replacing a 3D texture fetch).

### Alternatives Considered
- **Planar reflection render pass**: Rejected — doubles world-scene geometry draw calls and threatens the `60 FPS @ 1080p` mobile/desktop budget without improving deep-sky reflection fidelity.
- **Raising `tNoise` frequency only**: Rejected — would still fail to match the actual overhead nebula bands and galactic orientation.

---

## Research Task 3 (P3): Extreme FOV Preservation, Balanced ~75% Star Optical Compensation & Above-Deck Framing (`FR-005`, `FR-006`, `FR-007`)

### Root Cause & Optical Derivation
1. **Perspective Shrinkage Under Extreme Wide FOV**:
   - In perspective projection, a star of angular radius $\theta$ spans vertical screen height fraction $\frac{\tan\theta}{\tan(\text{fov}/2)}$ (disc) and roughly $1.65\times$ that including visible corona.
   - Keeping `SOLAR_LOOM_FOV = { min: 62, neutral: 70, max: 139 }` preserves the super-speed sensation (`~131°–136°` at climaxes). At `134°` (`tan(67°) ≈ 2.356`) relative to cruise reference `STAR_FOV_REF_DEG = 72°` (`tan(36°) ≈ 0.7265`), `fovRatio = 3.243`.
   - With `STAR_FOV_COMPENSATION = 0.75` (`75%` optical compensation):
     `effRatio = 1.0 + 0.75 * max(0.0, fovRatio - 1.0)` (at `134°`, `effRatio = 2.682`).
   - Crucially, `STAR_UNIFIED_FRAG` evaluates prominences/corona out to `rNorm = 2.28`, and the proxy quad half-angle is `starRadiusRad * 2.34`. If `starRadiusRad` exceeded `~30.7°`, the proxy quad clamp (`72°`) would clip the outer corona with flat edges.
   - Calibrating the pre-compensation base thermal radius to `[4.0°, 10.6°]` (`heatRadiusDeg = 4.2 + 3.4 * smoothstep(0.16, 0.52, starHeat) + 2.8 * smoothstep(0.60, 0.92, starHeat)`, `climaxScale = 1 + 0.08 * climaxW`) and applying `starRadiusRad = min(MAX_STAR_RADIUS_RAD, atan(tan(baseRadiusRad) * effRatio))` with `MAX_STAR_RADIUS_DEG = 26.0°` (and proxy quad clamp raised to `76°`, where `26.0° * 2.34 = 60.84° << 76°`) yields:
     - Calm blue (`fov 72°`, `heat 0.08`): `θ = 4.2°` → disc `10.1%`, visible corona `~17%` of screen height.
     - Golden cruise (`fov 85°`, `heat 0.48`): `θ = 8.8°` → disc `16.9%`, visible corona `~28%` of screen height.
     - Climax (`fov 134°`, `heat 0.90`): `θ = 26.0°` → disc `20.7%`, visible corona (`~1.55–1.65×`) `~31%–35%` of screen height, `0` quad/corona clipping!
     - Peak `139°` ceiling: `θ = 26.0°` → disc `18.2%`, visible corona `~29%–32%` of screen height, generous dark space framing!

2. **Above-Deck Living Star Framing (`FR-007`)**:
   - In `path.ts`, macro-node targets allowed `ny ∈ [-0.89, +0.89]`. Positive `ny` tilts highway tangent `F` *above* `starDir`, forcing the star into negative `ndcY` (`-0.33..-0.70`, behind the translucent glass deck!).
   - **Decision**:
     - Export `SOLAR_LOOM_STAR_MIN_NDC_Y = -0.05` (`47.5%` from bottom edge of the balanced `1.58` reference frame).
     - Outside `corkscrew-360` windows, restrict macro-node vertical offset `ny` to `[-0.89, +0.02]` so non-corkscrew trajectories freely sweep horizontally (`±0.89`) and dive steeply while keeping the Living Star naturally in the upper sky (`ndcY >= 0`). Inside `corkscrew-360` windows, preserve full circular `360°` targeting so steep climbs (`> 28°`) and full barrel-roll inversions remain thrilling.
     - In `runLocalizedStarSafeguard()`, compute a smooth `corkW(t)` mask (`0` outside `[ev.t0 - 1.5, ev.t1 + 1.5]`, `1` inside `[ev.t0, ev.t1]`) and enforce `ndcY >= lerp(SOLAR_LOOM_STAR_MIN_NDC_Y, -SOLAR_LOOM_STAR_NDC_LIMIT, corkW)` alongside `|ndcX| <= SOLAR_LOOM_STAR_NDC_LIMIT` and `ndcY <= SOLAR_LOOM_STAR_NDC_LIMIT` (bisecting strictly at violating frames toward `starDir` with `targetMinY = lerp(-0.02, -targetLimit, corkW)` so localized smoothing + turn-limit enforcement holds `ndcY >= -0.05` at `100%` of non-corkscrew timestamps while respecting `ω_turn <= 20°/s`, `α_turn <= 35°/s²`).
     - Export `computeFovCompensatedStarRadiusRad()` as a pure helper so unit tests directly validate optical scale and zero-clipping bounds across `[62°, 139°]`.

### Rationale
Unites full `139°` super-speed adrenaline, monumental `28%–35%` climax star presence, zero corona clipping, and `100%` above-deck non-corkscrew star framing without introducing any centering bias.

### Alternatives Considered
- **Capping FOV at `110°–115°`**: Explicitly rejected by project owner; wide FOV (`up to 139°`) is essential for super-speed excitement.
- **Raising `starDirectionAt` elevation**: Rejected because `starDirectionAt(worldSeed)` is frozen by `stableSongSeed` (ADR 0013) and must stay identical across `v8 → v9`.

---

## Research Task 4 (P4): Contained Solar Fog, Boiling Photosphere Contrast & `-14 LUFS` Thermal Calibration (`FR-008`, `FR-009`, `FR-010`)

### Decision
1. **Tight Radial Falloff in `SHAFT_FRAG` (`post.ts`)**:
   - Change `wideFalloff` from `exp(-rDist * rDist * mix(6.5, 4.2, uStarHeat))` to `exp(-rDist * rDist * mix(11.5, 8.2, uStarHeat))` and `tightHalo` to `exp(-rDist * mix(12.5, 8.2, uStarHeat)) * (0.32 + 0.24 * uStarHeat)`.
   - Raise angular ray modulation (`shaftOrganic = 0.65 + 0.35 * sin(ang * 11.0 + ...) * cos(ang * 6.0 - ...)`) and apply `pow(rayVis, 1.25)` so occluded crepuscular shafts pop dramatically while outer space stays velvet black.
2. **Boiling Photosphere Contrast in `STAR_UNIFIED_FRAG` (`shaders.ts`)**:
   - Keep the disc interior's base luminance controlled (`baseGain = mix(0.68, 0.84, smoothstep(0.15, 0.75, effHeat))`) so it does not cross the bloom prefilter (`1.05`) uniformly.
   - Deepen limb darkening (`pow(ndotv, 0.92)`), deepen convective pores (`pore = smoothstep(0.48, 0.16, cells)`, mixing toward `poreCol * 0.22` with weight `0.90`), and concentrate HDR brightness exclusively into sharp convective filaments (`activeFissure`), rare incandescent flares (`hotSpot`), and the chromospheric limb (`outerRim`).
3. **Recalibrated Loudness-to-Thermal Ceiling (`analysis.ts`)**:
   - Change `intensityCeiling` from `smoothstep(0.05, 0.28, peakEnergyRms) * (0.82 + 0.18 * percussiveIndex)` to:
     `clamp(smoothstep(0.06, 0.20, peakEnergyRms) * (0.88 + 0.12 * percussiveIndex), 0.18, 1.0)`.
   - Verification across acoustic regimes:
     - Quiet/ambient (`peakEnergyRms <= 0.14`): `intensityCeiling <= 0.57 < 0.62` (strictly below Crimson Red Giant).
     - Energetic `-14 LUFS` streaming tracks (`peakEnergyRms ≈ 0.195–0.21`): `intensityCeiling ≈ 0.94–0.99`, reaching `starHeat >= 0.85` (full Crimson Red Giant) at major climax peaks.
     - Loud mastered tracks (`peakEnergyRms >= 0.28`): `intensityCeiling = 1.0`.

### Rationale
Restores dark-vacuum contrast, makes convective solar granulation survive ACES + bloom cleanly, and unlocks the full 3-regime thermal progression on real-world YouTube-normalized tracks without overheating ambient music.

### Alternatives Considered
- **Lowering bloom strength globally**: Rejected because mega-ring trim, glass rails, and floating ring rims rely on the existing selective bloom threshold (`1.05`).

---

## Research Task 5 (P5): Climax-Anchored Corridor Zones, Energetic Ring Variety & Phrased Roll Cadence (`FR-011`, `FR-012`, `FR-013`)

### Decision
1. **Two-Stage Anchor-Then-Fill Corridor Scheduling (`buildCorridorZones` in `analysis.ts`)**:
   - **Stage 1 (Climax Anchoring)**: Collect post-intro `climaxSpans` with `>= 2.0 s` runway inside `[introPhysicalStartS, limitEnd]` outside any active Comet peak open-sky reserve `[cometLo, cometHi]`. Anchor `minDur..maxDur` windows covering each primary climax span (handling long `> 30 s` climaxes by anchoring a `30 s` window over the climax's main peak, and enforcing `>= minBuffer` separation between anchors).
   - **Stage 2 (Gap Filling)**: Deterministically fill free intervals before, between, and after anchors with `minDur..maxDur` (or `minValidFragment..maxDur` when bounded) windows separated by `10.5–14.5 s` open-sky buffers (`2.5–5.0 s` on `< 50 s` short tracks), strictly honoring `[cometLo, cometHi]` open-sky reservation and `>= introPhysicalStartS`.
   - **Stage 3 (Parity Selection for Thermal Variety)**: Evaluate both strictly alternating parities (`rings`-first vs. `asteroids`-first). When `>= 2` windows are energetic/climax (`overlapsClimax || meanHeat >= 0.48`), choose the parity yielding both `>= 1` energetic Ring Stretch and `>= 1` energetic Asteroid Stretch; break ties with the existing cool-first-asteroids / seeded preference.
2. **Phrased Corkscrew Cadence (`rollEvents` in `analysis.ts`)**:
   - Compute `beats = detectSolarLoomBeats(timeline)` before generating `rollEvents` so sub-event boundaries can softly snap (`±0.6 s`) to musical beats when beat confidence `>= minConfidence`.
   - Enforce `CORKSCREW_MAX_REVOLUTIONS = 2` (`1` rev nominal `8.0–10.0 s`; `2` revs `16.0–17.5 s` only at extreme peaks).
   - For extended climaxes (`dur > 18.5 s`), subdivide into alternating `corkscrew-360` bursts (`1` rev, up to `2` at extreme peaks) separated by `8.0–12.0 s` (`~10.0 s` nominal) dramatic `'bank'` breathers (`±35°–50°`, velocity/acceleration capped to `<= 57°/s`, `<= 57°/s²`, with `0.25 s` clean zero-roll cushion between sub-events so `α_roll <= 60°/s²` holds everywhere).

### Rationale
Guarantees major musical climaxes land inside active architectural stretches with thermal variety across Rings and Asteroids, while turning `35 s` multi-spin marathons into punchy, rhythmically phrased bursts with clear scenic breathers.

### Alternatives Considered
- **Increasing greedy soft-snap radius from `3 s` to `12 s`**: Rejected because greedy left-to-right cursor marching can still strand a climax right after a buffer or lock all climaxes onto the same alternation parity.

---

## Research Task 6 (P6): Monumental Tapered Conduits (`G3c`) & Smooth Artifact-Free Volumetric Clouds (`G8b`) (`FR-014`, `FR-015`)

### Decision
1. **Conduits (`geometry.ts`, `scene.ts`, `shaders.ts`)**:
   - Raise conduit height in `emitSpiresForRange()` from `180–380 m` to `650–1,200 m` (`SPIRE_MIN_HEIGHT = 650`, `SPIRE_MAX_HEIGHT = 1200`), thin open-buffer density (`0.45` retention + `>= 95 m` lateral offset in `ZONE_OPEN`), and reject/flip candidate placements whose horizontal sightline from `ds` or `ds - 100 m` falls within `14°` (`dot > cos(14°)`) of `starDirectionAt(worldSeed)` (keeping near/far parity bit-exact since both layers call `emitSpiresForRange`).
   - Make the main cylinder shaft open-ended (`openEnded = true`) in `buildSpireGeometry()` and `buildFarSpireGeometry()`.
   - Pass `vLocalPos` in both `SPIRE_VERT` and `FAR_SPIRE_VERT`; add smooth end-fade `float endFade = smoothstep(0.50, 0.34, abs(vLocalPos.y));` with `if (endFade < 0.02) discard;`, `transparent: true`, `NormalBlending`, `depthWrite: true`, and `gl_FragColor = vec4(col, endFade);` plus subtle longitudinal architectural fluting (`sin(atan(vLocalPos.z, vLocalPos.x) * 8.0)`).
2. **Smooth Volumetric Nebula Clouds (`shaders.ts`, `post.ts`)**:
   - In `CANYON_PILLAR_FRAG`, increase `STEPS` from `8` to `12`, warp the radial boundary with 3D noise (`radialWarp = clamp(r2 + (n0.r - 0.5) * 0.42 + (n1.g - 0.5) * 0.18, 0.0, 1.0); env = pow(max(1.0 - radialWarp, 0.0), 1.85)`), harmonize `cloudHue` with `nebulaDualPalette`, and increase dark absorbing dust core vs. sunlit edge contrast.
   - In `SolarPost` (`post.ts`), add a single lightweight `1/2`-resolution `3×3` Gaussian smoothing pass (`NEBULA_BLUR_FRAG`) from `nebulaTarget` into `nebulaBlurTarget` (both resized in `resize()` and disposed in `dispose()`), feeding `nebulaBlurTarget.texture` to `FINAL_FRAG`.

### Rationale
An open-ended `650–1,200 m` conduit with smooth `NormalBlending` end fade-out eliminates flat caps and stippled tip dither while cleanly tapering god-ray occlusion (`tScene.a`). A `1/2`-res `3×3` Gaussian filter matches the low-discrepancy spatial distribution of IGN raymarch jitter, completely erasing stippled grain at `< 0.12 ms` GPU cost (`1080p`).

### Alternatives Considered
- **Full-resolution 24-step raymarching without blur**: Rejected — `12×` more fragment work (`4×` pixels × `3×` steps), risking mobile/mid-range `60 FPS` regression.

---

## Research Task 7 (P7): Obsidian Floating Rings (`G3b`), Crisp Mega-Rings (`G3`), & Distant Ring Profile Attenuation (`FR-016`)

### Decision
- **`TORUS_VERT` / `TORUS_FRAG` (`G3b`)**: Pass `vLocalZ = position.z` from vertex shader; replace flat diffuse beat wash (`0.38`) with near-zero body fill (`0.04`), sharp outer rim Fresnel (`pow(max(1.0 - ndotv, 0.0), 3.8)`), and a crisp slender equatorial glow line (`exp(-pow(vLocalZ / 0.022, 2.0))`) so the glossy dark obsidian body stays rich and dark on every beat.
- **`RING_FRAG` (`G3`)**: Narrow inner barrel `edgeSpill` (`smoothstep(0.72, 0.98, abs(vLocalPos.z) / 0.48)`, gain `0.64 -> 0.32`), dial `neonPower` (`1.15 -> 0.86`) and `innerBounce` (`0.42 -> 0.24`), sharpening dark chamfered titanium vs. thin luminous trim separation while preserving steady always-lit illumination (zero beat strobing).
- **`FAR_RING_VERT` / `FAR_RING_FRAG`**: Pass world-space ring normal `vRingAxis = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)))`; attenuate distant edge-on rings (`dist > 720 m`, low `abs(dot(vRingAxis, v))`) via `profileVis = mix(1.0, smoothstep(0.16, 0.55, faceAlign), smoothstep(720.0, 1080.0, dist))` (scaling color and gently dissolving edge-on distant rings) to prevent coiled-spring horizon silhouettes.

### Rationale
Preserves all existing rhythm/beat sync and `INV-15` contracts while dramatically improving industrial material separation and distant horizon readability.

---

## Research Task 8 (P8): Spotless 20 s Opening (`G4b`), Delicate Stardust (`G7`), & Seamless Far Highway (`FR-017`, `FR-018`)

### Decision
- **Ice Crystals (`G4b`)**: In `geometry.ts`, return `0` crystals when `analysis.isSilent` and skip slots with `ts < analysis.introPhysicalStartS`. In `shaders.ts` (`CRYSTAL_FRAG`), add `uniform float uIntroReveal;` with early discard & IGN horizon dissolve, and bind `uIntroReveal: this.uIntroReveal` on `crysMat` in `scene.ts` (bringing shared intro-reveal corridor materials from `8` to `9`).
- **Cool Crystalline Stardust (`G7`)**: In `DUST_VERT`, tighten crystal physical size (`mix(0.09, 0.19, aSeed.y)`) and cap pixel radius to `4.5 px` (down from `9.0 px`). In `DUST_FRAG`, soften the crystal SDF edge (`smoothstep(0.46, 0.14, d)`) and add an exponential bright pinpoint core + subtle star glint.
- **Far Highway Horizon (`FAR_RIBBON_FRAG`)**: Bind `tNebulaCube`, `uTime`, `uStarHeat`, and `uSlopeBias` on `farRibbonMat` with `transparent: true`, `depthWrite: true`; match `RIBBON_FRAG`'s dark smoked-glass base (`vec3(0.007, 0.010, 0.016)`), sky-aligned reflection, and compressed solar highlight; attenuate rails quadratically across `[700, 1950 m]` and smoothly fade alpha/color to zero across `[1500, 2100 m]` so there is zero linear handover seam and zero bright white horizon spear.

### Rationale
Guarantees a `100%` spotless `20.0 s` opening, refined sparkling foreground particles, and an invisible near↔far highway seam into deep space.

---

## Research Task 9 (P9): Layered Sky Nebula (`G8`), Directional Asteroid Rims & Magma Veins (`G4a`), & Sharper Galaxies (`G8c`) (`FR-019`)

### Decision
- **`NEBULA_BAKE_FRAG`**: Add a broad, low-luminance smooth FBM gas underlayer (`0.14` max weight) strictly modulated by `galBand` beneath the sharp ridged filaments, preserving `65%–75%` velvet-black deep space outside the galactic plane.
- **`ASTEROID_FRAG` & `FAR_ASTEROID_FRAG`**: Weight basalt `rimFire` by physical star alignment `sunRimWeight = smoothstep(-0.25, 0.45, dot(baseN, l))` across near, `>= 380 m` LOD, and far shaders (eliminating artificial `360°` outline halos). On close volcanic asteroids (`dist < 140 m`), smoothly widen `veinCluster` and `veinOuter` slightly for more continuous glowing magma fissures while keeping `crackFreq * 2.15` and dark matte crust intact.
- **`GALAXY_FRAG`**: Sharpen spiral arm contrast (`pow(..., 2.35)` vs `1.95`, `(0.10 + 1.05 * arms)`), slightly lift mid/far `diskGain` (`mix(0.76, 1.08, sizeFactor)`), and increase equatorial dust-lane absorption (`1.55` at mid-plane) and warm-core vs. cool-arm color separation.

---

## Research Task 10 (P10): Chamfered Curved Track Edge Brackets (`G2b`) & Stateless Asymmetric Thermal Cool-Down (`FR-020`)

### Decision
- **`buildBracketGeometry()` (`scene.ts`)**: Replace the 3 sharp-edged `BoxGeometry` boxes per side with a continuous 14-station swept curved chamfered aerodynamic fin per side (`|x| >= 4.02 m`, 6-vertex beveled hexagonal cross-section tapering smoothly toward the upper tip, outward-facing front winding, smooth vertex normals, `aChannelMask = 0.0`), exported for geometry verification tests. Soften `specShell` (`1.45 -> 0.95`) in `HARDWARE_FRAG`.
- **Stateless Asymmetric `starHeat` Smoothing (`analysis.ts`)**: Replace symmetric `blur2(rawHeat, 1.8, rate)` with a deterministic 100 Hz forward asymmetric EMA (`τ_rise = 0.95 s` responsive warm-up, `τ_fall = 4.0 s` organic ember cool-down) followed by a light `0.35 s` `blur2` polish, clamped strictly to `[0, intensityCeiling]`.

### Rationale
Eliminates low-poly foreground boxiness and replaces jarring end-of-song color snaps with an organic `~3.5–4.5 s` thermal cool-down while remaining `100%` precomputed, deterministic, and stateless at arbitrary timestamps `t`.

---

## Version-Verified Three.js `0.187.0` / WebGL 2 / GLSL ES 3.00 Checks

- `THREE.WebGLCubeRenderTarget.texture` (`samplerCube`) bound concurrently on `skyMat`, `ribbonMat`, and `farRibbonMat`: verified native in Three.js `0.187.0` (`SKY_DOME_FRAG` already uses it).
- `THREE.WebGLRenderTarget` `1/2`-res `nebulaBlurTarget` with `THREE.HalfFloatType` (falling back to `THREE.UnsignedByteType` identically to `nebulaTarget` when float color buffer extensions are absent): verified in `src/scenarios/solar-loom/post.ts`.
- All new/modified GLSL shaders strictly adhere to GLSL ES 3.00 NaN-safe practices (`safeNormalize`, `clamp(dot(...), 0.0, 1.0)`, `pow(max(1.0 - ndotv, 0.0), exp)`, `dFdx`/`dFdy` before `discard`, `textureLod(..., 0.0)` inside loops).
- All unknowns resolved — **0 `NEEDS CLARIFICATION` items remain**.
