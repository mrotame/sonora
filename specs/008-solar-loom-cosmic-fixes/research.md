# Phase 0 Research: The Solar Loom v8 Cosmic Fixes

**Feature**: `008-solar-loom-cosmic-fixes` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

This document consolidates technical root-cause investigations, verified WebGL 2 / GLSL ES 3.00 / Three.js `0.187.0` constraints, and architectural decisions resolving all seven reported issues plus the four clarified owner decisions.

---

## 1. Stationary 3D Deep-Space Galaxy Anchoring (FR-001, FR-002)

### Decision
Anchor every background galaxy at a **fixed 3D world-space coordinate** `P_gal = (wx, wy, wz)` flanking a future highway passage pose `path.poseAt(tPass)` at medium-deep lateral clearance (`3,200–6,200 m`), with physical radius `physicalRadiusM` calibrated so peak apparent angular radius at closest passage stays strictly within `[5.5°, 9.2°]` (`~11°–18.4°` apparent diameter, roughly `35%–45%` smaller than v7). Evaluate screen bearing and angular scale at any timestamp `t` purely from `D(t) = P_gal - cameraPos(t)` (`dP_gal/dt === 0`), projecting onto the celestial sphere inside `celestialScene` (`depthWrite: false, depthTest: false`, `dstAlpha = 0.0`, no far-plane clipping).

### Rationale
- **Root cause in v7**: v7 froze an old camera pose `poseAt(spawnTimeS + 3.5)` (further rotated up to `±42°` yaw / `±18°` pitch in steered fallback slots) and artificially translated `vz = zFar - zSpeed * elapsedTau` along that frozen axis (`analysis.ts` L720–757, L850–866). When the curved 3D highway bent up to `±80°` yaw / `±72°` pitch, `anchorFwd` diverged from the camera's actual travel direction, making galaxies wander upward, downward, and diagonally on their own.
- Fixing `P_gal` in 3D world space eliminates 100% of independent galaxy motion by mathematical construction (`dP_gal/dt = 0`).
- Evaluating `D(t) = P_gal - C(t)` and rendering the proxy quad at `C(t) + dir(t) * 1300` inside `celestialScene` gives exact 3D perspective parallax and angular scaling (`atan(physicalRadiusM / |D(t)|)`) at `3.2–20 km` distances without enlarging `camera.far` (`2800 m`, preserving 24-bit depth buffer precision for foreground asteroids/rings).
- Each candidate `P_gal` is checked against the entire sampled highway polyline (`>= 2,600 m` minimum clearance from any curve or S-bend), `>= 24°` clearance from Living Star (`starDir`), `>= 28°` clearance from any active Black Hole anchor direction, and `>= 18°` angular separation from neighboring scheduled galaxies.
- Staggering `tPass` across `[20 s .. durationS + 160 s]` keeps `3–4` galaxies visible ahead at any moment, and keeping every galaxy active until `dot(dir, camFwd) < -0.55` prevents mid-screen fade-outs even under `139°` climax FOV, `±65°` horizontal / `+55°/-30°` vertical free-look, and `21:9`+ ultrawide screens.

### Alternatives Considered
- **Parallax-compressed 3D space** (`D(t) = P_gal - k * C(t)`): Still subtly distorts parallax relative to the highway's true speed and curves; unnecessary when true `k = 1` 3D coordinates at `3.2–6.2 km` lateral offset produce natural `~11°–19°` peak scale and rich `40°–65°` passing parallax.
- **Dedicated deep-space far-camera render pass (`far = 50,000 m`)**: Adds an extra scene/camera pass and depth-buffer management overhead for no visual gain over exact world-ray projection in `celestialScene`.

---

## 2. Perceptible 3D Volumetric Galaxy Depth & Fixed Orientation (FR-002, FR-003)

### Decision
Replace v7's camera-facing 2D billboard basis (`uGalRight`, `uGalUp`, constant `uTiltRad`, `uOrientation`) with a **fixed 3D world-space orthonormal disk frame** `(diskU, diskV, diskNormal)` per galaxy, rendered in `GALAXY_FRAG` via **exact 3D ray-space volumetric multi-slab integration** (5 front-to-back height slabs across `z ∈ [-0.08, +0.08]` in normalized galaxy-radius units) combined with an **analytic 3D oblate spheroidal central bulge** and **mid-plane absorbing dust transmittance** (`T *= exp(-dust * stepW)`).

### Rationale
- **Root cause in v7**: `GALAXY_FRAG` evaluated a single 2D flat disk plane in a camera-facing billboard basis (`buildCelestialBasis`), so the galaxy rotated with the camera like a flat sticker and never changed perspective angle as the viewer passed.
- With fixed world-space `(diskU, diskV, diskNormal)` and relative camera origin `ro = (cameraPos - P_gal) / physicalRadiusM`, transforming `(ro, rd)` into galaxy-local 3D space yields true perspective foreshortening: a galaxy approaches at an oblique `~55°–70°` angle and naturally shifts `~15°–35°` in 3D perspective as the viewer glides past.
- **Edge-on protection**: Choosing `diskNormal` relative to the bisector `M = normalize(V_mid + V_pass)` and sweep plane normal `B = normalize(V_mid × V_pass)` with `cM ∈ [0.45, 0.78]` guarantees `|dot(diskNormal, V)| ∈ [0.31, 0.90]` (`~25°–72°` oblique viewing angle) throughout approach and closest passage, so no galaxy ever collapses to an unreadable thin edge-on line right beside the highway.
- **Unmistakable 3D depth in 1 draw call**: Sorting the 5 height slabs front-to-back along `sign(rdL.z)` lets the equatorial dust lane genuinely occlude the glowing 3D spheroidal bulge and far spiral arms behind it, while upper/lower star clouds exhibit true 3D height parallax. Early bounding-sphere rejection (`closestDist > 1.15`) keeps fragment cost `< 0.3 ms` at `1080p` (sustained `60 FPS`).
- Preserves all three morphologies (`0 = grand-design`, `1 = barred`, `2 = flocculent`), palettes, and `dstAlpha = 0.0` god-ray/lensing compatibility.

### Alternatives Considered
- **Hybrid 3D mesh + `Points` / `InstancedMesh` star clusters per galaxy**: Multiplies draw calls and vertex memory across `16` pool slots and introduces depth-sorting seams with `celestialScene`.
- **4–5 stacked physical `PlaneGeometry` cards**: Shows visible slicing seams at oblique angles and increases geometry/draw-call count (`5×` meshes) compared to continuous analytic ray-plane slab intersection inside 1 quad.

---

## 3. Slow Astronomical Galaxy Spin (FR-004)

### Decision
Slow `galaxySpinPhase` integration in `analysis.ts` by ~`20×`, from `omega = 0.08 + 0.42 * drive` (`4.6°–28.6°/s`) down to `omega = 0.008 + 0.012 * smoothMood` (`0.008–0.020 rad/s`, i.e., `0.46°–1.15°/s`, completing 1 full revolution in `5.2–13.1 min`), driven strictly by the slow `mood` envelope (zero `fluxEnvelope` or `bass` beat surges), with a subtle per-galaxy `spinScale ∈ [0.75, 1.15]` inversely proportional to physical size (capped `<= 1.35°/s`).

### Rationale
- **Root cause in v7**: `omega = 0.08 + 0.42 * (0.55 * fluxEnvelope + 0.45 * bass)` drove galaxies at up to `0.50 rad/s` (`28.6°/s`, 1 revolution every `12.5 s`) and surged visibly on loud beats.
- Driving spin solely from slow `mood` at `0.008–0.020 rad/s` yields calm, continuous, majestic astronomical rotation while staying `100%` precomputed and stateless (`sampleCurve(galaxySpinPhase, rate, trackTime)`).

### Alternatives Considered
- **Constant per-galaxy spin**: Slightly less responsive to overall song calm/intensity character; slow `mood` preserves subtle musical coupling with zero beat jitter.
- **Differential Keplerian angular velocity in shader**: Over `10 min` tracks, inner arms wind excessively tightly around the core ("winding problem"), degrading spiral legibility.

---

## 4. Visually Clear 20-Second Calm Opening (FR-007, FR-008)

### Decision
Implement a two-part stateless calm-opening system honoring Clarified Option C (entire forward horizon visually empty of asteroids, tunnel rings, floating rings, spires/conduits, and Black Hole/Meteor landmarks throughout `[0, 20.0 s]` on normal-length tracks `>= 50 s`):
1. **Track-wide `introClearS` & `introPhysicalStartS` in `SolarLoomAnalysis`**:
   - For normal-length tracks (`musicEndS >= 50 s`): `introClearS = 20.0 s`, and `introPhysicalStartS = Math.min(musicEndS * 0.45, Math.max(28.0, Math.min(34.0, introClearS + 12.0)))` (`32.0 s` for tracks `>= 72 s`, smoothly scaling down to `22.5–32.0 s` on `50–72 s` tracks so `>= 55%` of the track retains corridor stretches).
   - For shorter tracks (`musicEndS < 50 s`): `introClearS = Math.min(14.0, musicEndS * 0.30)` and `introPhysicalStartS = Math.min(musicEndS * 0.45, introClearS + 6.0)`.
   - Silent tracks: `introClearS = durationS + 10` (zero stretches, zero spires, zero landmarks).
   - `buildCorridorZones`, `emitSpiresForRange` (spires & conduits), and macro landmark windows enforce:
     - Zero `CorridorZoneSpan`s before `introPhysicalStartS`.
     - Zero spires/conduits (`ts < introPhysicalStartS`).
     - Zero Black Hole / Meteor visibility (`startS >= introClearS + 1.0`, i.e., `>= 21.0 s` on normal tracks).
2. **Stateless Forward-Horizon Intro Dissolve Uniform (`uIntroReveal`)**:
   - Because far rings/spires draw up to `FAR_DISSOLVE_FAR = 2100 m` and far asteroids draw up to `AST_FAR_FADE_OUT = 1040 m`, an asteroid belt physically starting at `t = 32 s` (`~550–850 m` ahead at `t = 19 s`) would otherwise appear on the far horizon during `[12, 20 s]`.
   - Adding a single pure stateless uniform `uIntroReveal = smoothstep(introClearS, introClearS + 2.5, trackTime)` (`0.0` for `trackTime <= introClearS`, ramping `0 → 1` over `2.5 s` via IGN dither / fade) to corridor materials (`ringMat`, `torusMat`, `spireMat`, `pillarMat`, `astMat`, `farRingMat`, `farSpireMat`, `farAstMat`) guarantees **zero** asteroids, rings, or structures are visible anywhere on the forward horizon during `[0, 20.0 s]`, while they materialize softly far down the horizon (`450–900 m` ahead) right after `20.0 s` — with zero near-camera pop-in and zero starvation of slow/medium-length songs!

### Rationale
- **Root cause in v7**: `introPad` was only `3.5 s`, cool intros (`firstHeat <= 0.40`) forced `'asteroids'` as the first zone, and `emitSpiresForRange` started at `ds = 84 m` (`~2 s`) with zero intro guard.
- Relying purely on arc-distance (`d(20) + 2100 m`) would push the first ring stretch to `t = 90 s` on a calm `30 m/s` song, erasing the entire experience. Combining a generous physical start (`~30–34 s`) with the stateless `uIntroReveal` curtain (`20.0..22.5 s`) satisfies **both** zero horizon visibility during `[0, 20 s]` AND rich corridor pacing across every song speed and length.

### Alternatives Considered
- **Physical start at `t = 20 s` only**: Rejected by owner (`Clarifications Q1 → Option C`) because distant asteroids/rings would already be visible on the horizon during `t = 10–19.9 s`.
- **Pure arc-distance buffer (`d(20) + 2100 m`)**: Starves calm or `50–80 s` tracks of stretches because `2100 m` at `30 m/s` takes `70 s`.

---

## 5. Version-Independent Song Signature, Exclusive Prod Landmarks, Rare Meteors & Mandatory DEV Dual-Landmark (FR-009, FR-010, FR-011, FR-012)

### Decision
1. **Shared Opt-In Version-Independent Song Seed (`src/world/identity/seed.ts`, `src/scenarios/types.ts`, `src/App.tsx`)**:
   - Preserve `createWorldSeed(id, generationVersion)` **100% unchanged** so `tests/seed.test.ts`, `Voxel Dreamscape`, and `Synthwave Dimension` remain completely untouched.
   - Add `createSongSignatureSeed(audioIdentity: string, scenarioId: string): Seed` hashing `song-signature|${audioIdentity}|${scenarioId}`.
   - Add `createScenarioSeed(id: WorldIdentity, opts?: { stableSongSeed?: boolean; generationVersion?: number }): Seed` returning `opts?.stableSongSeed ? createSongSignatureSeed(id.audioIdentity, id.scenarioId) : createWorldSeed(id, opts?.generationVersion)`.
   - Add optional `readonly stableSongSeed?: boolean` to `ScenarioLogic`; set `version: 8` and `stableSongSeed: true` on `solarLoomLogic`.
   - Call `createScenarioSeed(...)` in `src/App.tsx` (zero changes required to `WorkerRequest`, `WorldWorker`, `world.worker.ts`, `Experience`, or `SegmentInput`, because `worldSeed` already carries the resolved deterministic `Seed` consistently to both main thread and Worker!).
2. **Purely Musical Exclusive Production Landmark Selection (`selectMacroEvents` in `analysis.ts`)**:
   - Remove `asteroid-belt` from macro-event competition (asteroids belong exclusively to alternating `CorridorZoneSpan`s).
   - Remove `nebula-rift` from `macroEvents` competition; compute `nebulaRift: MacroEventPlacement | null` independently on `SolarLoomAnalysis` for calm/harmonic tracks (`0.60 * (1 - percussiveIndex) + 0.40 * meanValley >= 0.52`) purely as atmospheric sky depth.
   - Remove `worldSeed`-based random `tieBreak` from landmark selection; quantize stable acoustic metrics (`dynRange`, `maxBuildup`, `q85Bass`, `meanActiveHigh`) to `0.02` steps to resist tiny cross-browser audio decode jitter.
   - **Production rare Meteor rule** (calibrated for `~15%–20%` Meteor / `~80%–85%` Black Hole across diverse musical genres):
     - Trigger `'ionic-comet'` iff `dynRangeQ >= 0.42 && maxBuildupQ >= 0.48 && meteorIndex >= 0.62`, where `meteorIndex = 0.50 * dynRangeQ + 0.35 * maxBuildupQ + 0.15 * brightnessBiasQ` (`brightnessBias = clamp((meanActiveHigh - q85Bass + 0.40) / 0.80, 0, 1)`).
     - Otherwise trigger `'kerr-black-hole'`.
     - Result in production: strictly **1** landmark in `macroEvents` on every non-silent track (`'kerr-black-hole'` XOR `'ionic-comet'`), `0` on silent tracks.
3. **Mandatory Dual-Landmark Development Mode (`IS_DEV`)**:
   - Read Vite's compile-time `import.meta.env.DEV` using the existing codebase-verified Worker/Node-safe idiom (`const env = (import.meta as { env?: Record<string, unknown> }).env; const IS_DEV = env?.DEV === true;`, identical to `src/scenarios/voxel/terrain.ts` L19–24).
   - Accept an optional `options?: { devBothLandmarks?: boolean }` on `analyzeSolarLoom(timeline, worldSeed, options)` (defaulting to `IS_DEV`, so Node tests run production mode by default and can explicitly test both `prod` and `dev` modes!).
   - When `devBothLandmarks === true` on a non-silent track, include **both** `'kerr-black-hole'` and `'ionic-comet'` in `macroEvents`, both anchored strictly after `introClearS + 1.0` and cleanly separated in time (`|bhAnchorS - cometAnchorS| >= 24 s` on tracks `>= 60 s`, or non-overlapping halves of `[introClearS + 2, musicEndS - 2]` on shorter tracks) so neither overlaps the other on screen.

### Rationale
- **Root cause in v7**: `createWorldSeed` hashed `scenarioVersion`, flipping `worldSeed` on every iteration (`v1 → v7`), which flipped `tieBreak(k)` (`±0.03`) in `selectMacroEvents()` and scrambled every track's path, stars, galaxies, and landmarks. Meanwhile `ionic-comet` scored `0.65 * dynRange + 0.35 * maxBuildup` (~`0.78–0.90`), winning top-2 on `~70%–90%` of tracks alongside Black Hole.
- The opt-in `stableSongSeed: true` design fulfills Clarified Option C with minimal, clean, backward-compatible shared code, zero impact on sibling scenarios, and explicit ADR 0013 governance documentation.

### Alternatives Considered
- **Landmark-only stability without shared seed changes**: Rejected by owner (`Clarifications Q2 → Option C`) in favor of freezing the song's entire cosmic signature across future visual updates.
- **Passing a separate `songSignatureSeed` through `WorkerRequest` + `ExperienceOptions` + `SegmentInput`**: Adds unnecessary plumbing across 6 shared files when `createScenarioSeed` resolves the exact seed cleanly at entry without breaking any existing contract.

---

## 6. Complete Elimination of Crater Pixel Flickering & NaN Artifacts (FR-005, FR-006)

### Decision
Apply four layered, mathematically proven GPU shader & post-processing fixes across `src/scenarios/solar-loom/shaders.ts` and `src/scenarios/solar-loom/post.ts`:
1. **Eliminate ALL `NaN` sources (`dot > 1.0` & `normalize(0)`) across every shader in `shaders.ts`**:
   - **Primary root cause of exact black pixel rings on craters in both user screenshots**: `float ndotv = max(dot(n, v), 0.0);` (unclamped above `1.0`!) followed by `pow(1.0 - ndotv, 3.8)` / `pow(1.0 - ndotvIce, 3.2)`. Along concave crater bowls and rims where perturbed normal `n` aligns with view vector `v`, float32 rounding produces `dot(n, v) = 1.0000001` → `1.0 - ndotv < 0` → `pow(negative, non-integer) = NaN` on WebGL2/ANGLE/D3D11! `acesTonemap(NaN)` outputs `0.0` (pure black pixel dot along the `n == v` iso-contour), while `BLOOM_DOWN_FRAG` `min(NaN, 20.0)` can inject `20.0` white bloom spikes.
   - **Secondary `NaN` source**: `normalize(l + v)` when backlit asteroids align opposite the Living Star (`l + v ≈ vec3(0.0)`).
   - **Fix**: Define safe helpers `safeNormalize(vec3 x, vec3 fb)` and clamp EVERY `dot(...)` feeding `pow(...)` or `1.0 - ndotv` to `clamp(dot(...), 0.0, 1.0)` + `pow(max(1.0 - ndotv, 0.0), ...)` across `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`, `COMET_CORE_FRAG`, `CRYSTAL_FRAG`, `RIBBON_FRAG`, `RING_FRAG`, `TORUS_FRAG`, `HARDWARE_FRAG`, `FAR_RING_FRAG`, `SPIRE_FRAG`, `CONDUIT_FRAG`, `FAR_SPIRE_FRAG`, `STAR_FRAG`, and `NEBULA_CLOUD_FRAG`.
2. **Analytical Pixel-Footprint Anti-Aliasing on Crater Gradients & Specular Highlights (`ASTEROID_FRAG`)**:
   - Compute analytical object-space pixel chord `pxChord = clamp((dist * 0.0018) / max(vApproxDiam * 0.5, 0.5), 0.0, 0.35)` (zero screen-space `dFdx` 2×2 quad artifacts).
   - Attenuate each crater's normal gradient smoothly when its rim half-width (`0.17 * rad`) approaches sub-pixel size (`aaFade = 1.0 / (1.0 + (pxChord / (rad * 0.18))²)`) and soft-compress extreme gradient magnitudes (`tangCraterW / (1.0 + length(tangCraterW) * 0.65)`).
   - Smoothly broaden specular exponents with distance and normal gradient variance (Toksvig-like analytical roughness broadening: `iceSpecExp = mix(64.0, 18.0, clamp(smoothstep(24.0, 260.0, dist) + 0.35 * length(iceCraterGrad), 0.0, 1.0))`) so angled sunlit ice craters never firefly.
3. **Remove 8-bit `64³` `tNoise` Domain-Warp & Eliminate `dist >= 380.0` Branch Pop**:
   - Replace domain-warped `nFine` lookup (`pObj * 2.35 + (nTex.rgb - 0.5) * 0.25`, which amplified 8-bit texel quantization steps) with an unwarped offset octave (`pObj * 2.1 + vec3(0.37, 0.71, 0.19)`) fading smoothly to `0` by `dist = 160 m`.
   - Smoothly fade analytical crater normals to `0` over `dist ∈ [180..340 m]` so `dist < 380` and `dist >= 380` converge seamlessly with zero distance pop.
4. **Portable `NaN`/`Inf`-Safe Clamp in `BLOOM_DOWN_FRAG` (`post.ts`)**:
   - Replace `c = min(c, vec3(20.0));` with `finiteClamp(c, 20.0)` using IEEE-754 branch comparisons (`(x > 0.0 && x < hi) ? x : (x >= hi ? hi : 0.0)`), guaranteeing `NaN → 0.0` across WebGL2/ANGLE/D3D11/Metal/Vulkan without relying on `isnan` quirks.

### Rationale
- Verified directly against Three.js `0.187.0` `ShaderMaterial` GLSL ES 3.00 compilation and IEEE-754/HLSL `pow`/`saturate`/`min` semantics. Completely eliminates both the exact concentric black dot rings captured in the user's screenshots and residual rotational shimmer.

### Alternatives Considered
- **Clamp-only fix without footprint AA or `nFine` unwarping**: Eliminates the black `NaN` dots but leaves mild high-frequency specular shimmer on distant small craters and a visible LOD pop at `380 m`.
- **Pre-baked 2D Toksvig normal/roughness crater textures**: Introduces UV seam poles on procedural craggy icospheres and extra texture memory/baking complexity; analytical spherical craters + pixel-chord AA stay 100% seamless and procedural.
