# Research & Technical Decisions: The Solar Loom v4 Refinements

**Feature**: `004-solar-loom-visual-refinements`  
**Date**: 2026-12-02  
**Target Stack**: TypeScript 7.0.2, React 19.3.1, Vite 8.3.8, Three.js `0.187.0` (WebGL 2 / GLSL ES 3.00), Node.js `>=24` (`node --test`). Zero new npm dependencies.

All graphics APIs below were verified directly against the installed `node_modules/three@0.187.0` and `node_modules/@types/three@0.187.0` packages per Sonora's Version-Verified Graphics Policy.

---

## R1. 1:1 Physical Celestial Roll Coupling & Solar Optical Stability (`FR-001`, `FR-002`)

- **Decision**: Remove the v3 periodic celestial roll decoupling (`MAX_CELESTIAL_ROLL_RAD = 15° * sin(trackRoll)`, `tmpRollQuat`, and `tmpInvRollQuat`) in `src/scenarios/solar-loom/scene.ts`. Synchronize `celestialCamera` directly with `camera` (`celestialCamera.position.copy(camera.position)`, `celestialCamera.quaternion.copy(camera.quaternion)`, identical projection matrices) and unify `uStarDirWorld === uStarDirCelestial` as a single fixed deep-space direction per track. Preserve existing route dynamics (`path.ts`) and corkscrew minimum duration (`>= 8.0 s`, `<= 60°/s` roll rate) completely unchanged. In `src/scenarios/solar-loom/post.ts`, verify and widen the smooth radial `onScreen` falloff of crepuscular shafts and anamorphic flare (`uSunUv`) so rotating the star through all `360°` around the screen center never clips or flickers near edges at high FOV (`100°–118°`).
- **Rationale**: Infinite astronomical distance eliminates translational parallax, never rotational camera orientation. Exact 1:1 quaternion coupling restores physically believable rotation for the living star, starfield, nebulae, and galaxies during banked turns and `360°` corkscrews, eliminates the artificial counter-rotation of `uStarDirWorld` (which previously rotated specular reflections and comet tail alignment inconsistently against the sky), and reduces per-frame quaternion math. Retaining the separate `celestialScene` → `clearDepth()` → `worldScene` render pass preserves infinite depth ordering and the `tScene.a = 0.0` god-ray occlusion invariant without any roll decoupling.
- **Alternatives considered**:
  - *Slower corkscrews (`>= 9.5–10.0 s`)*: Rejected per user clarification Q4 (Option A) to keep route geometry and all `8–9 s` climax corkscrews intact.
  - *Camera roll-lag behind track*: Rejected per user clarification Q4 (Option A) and to avoid unnecessary `PathPose` complexity and lens-edge clearance risk at `eyeHeight = 2.0 m`.

---

## R2. Volumetric 3D Raymarched Ionic Comet at Mid-Far Clearance (`FR-003`, `FR-004`)

- **Decision**: Replace the v3 3-crossed-plane comet tail (`buildCometTailGeometry` + `COMET_TAIL_FRAG`) and flat circular coma billboard (`COMET_COMA_FRAG`) with a three-part physical assembly:
  1. **Sculpted Day/Night Nucleus (`worldScene`, opaque `alpha = 1.0`)**: Subdivided irregular rocky-icy `IcosahedronGeometry(26, 3)` displaced by deterministic multi-frequency faceted ridges (no uniform sine waves). Fragment shader (`COMET_CORE_FRAG`) applies directional solar illumination (`dot(N, uStarDir)`), genuine dark shadowed crust on the anti-solar side, 3D surface bump relief from `tNoise`, and localized bright sublimation vents/fissures concentrated strictly on the sunlit face (capped HDR `<= 1.65` so rocky texture stays legible instead of clipping to flat white).
  2. **Unified 3D Volumetric Raymarched Coma & Dual Tail (`nebulaScene`, Stage 2 1/2-res `nebulaTarget` with `tDepth` & `tNoise` 64³)**: Render a single `THREE.BackSide` bounding box (`12` triangles) aligned to the comet's local tail basis `[sideAxis, upAxis, tailAxis]` inside the existing `SolarPost` Stage 2 volumetric pass (`VOLUMETRIC_NEBULA_BLEND`). For each pixel ray intersecting the bounding box (clamped against the resolved full-res `tDepth` so track, rings, spires, and asteroids cleanly occlude the comet), march `10–12` IGN-jittered steps in local comet coordinates `(zAlong, perpXY)`:
     - **Parabolic Bow-Shock Coma**: Smooth compressed parabolic envelope wrapping `zAlong ∈ [-0.08, 0.22]`, peaking cleanly around the sunlit head and flowing seamlessly into the tails.
     - **Straight Filamentous Ion Tail (Type I)**: Narrow conical beam strictly along anti-solar axis `-uStarDir`, modulated by two rotated multi-scale 3D lookups in `tNoise` (`g` and `b` channels with multiplicative erosion, zero repetitive UV curtain striping), electric blue-cyan emission with rapid exponential luminance falloff so background stars remain visible through the tail.
     - **Curved Translucent Dust Tail (Type II)**: Broader, softer, gently curving sheet/cone whose centerline deflects quadratically (`curveOffset * zAlong²`) along the inertial trail vector perpendicular to `-uStarDir`, shaded in soft silver-violet translucent haze with low opacity (`<= 0.45`) preserving starry backdrop visibility.
  3. **Sparkling Micro-Debris (`worldScene`, `THREE.Points`, `~128` particles, `ADDITIVE_PRESERVE_ALPHA`)**: Deterministic stateless particles spawned in local comet space streaming along the inner coma and dust trail (`age = fract(seed + uTime * rate)`), anchoring colossal scale and motion at full native resolution.
  4. **Mid-Far Stateless Positioning (`600–950 m`)**: Compute comet position purely from `(trackTime, path, cometEvent, starDir)` using a co-moving oblique ballistic offset (`~55%` forward co-motion with the track around `anchorTimeS`, lateral offset `>= 480 m`, vertical offset `220–300 m`, clamped strictly to `>= 580 m` from both camera and nearby track poses, peaking around `620–920 m`). Compute the dual-tail dust curvature vector so the tail fans gracefully diagonally away from the corridor instead of cutting across `G3c` spires.
- **Rationale**: `SolarPost` already executes Stage 2 (`nebulaTarget` at 1/2 resolution with resolved `tDepth` and shared `tNoise` 64³). Reusing this pass for the comet costs only `1` additional draw call over ~10–25% of 1/2-res pixels while completely eliminating crossed-plane creases, flat billboard rotation artifacts during `360°` rolls, repetitive UV stripes, and hard geometry intersections. Full-res nucleus + 128 micro-debris points provide crisp foreground-style sharpness while the raymarched gas provides smooth continuous 3D volume.
- **Alternatives considered**:
  - *Multi-layer conical/tubular meshes*: Lower shader math complexity, but hollow shells can still look thin/edged at oblique angles and require delicate seam blending between coma and dual cones.
  - *300–500 instanced billboard sprites*: High translucent overdraw on mobile/integrated GPUs and difficult to form sharp, continuous plasma ion streamers without particle-puff artifacts.

---

## R3. Deep-Space 3D Orbital Fly-By Relativistic Black Hole (`FR-005`, `FR-006`, Q1 = Option B)

- **Decision**: Move `G5` (Relativistic Black Hole) from the infinite `celestialScene` into `worldScene` as a **fixed deep-space 3D orbital fly-by landmark** anchored tightly to the primary climax span:
  1. **Concise Climax Fly-By Window (`analysis.ts`)**: Anchor `kerr-black-hole` to the primary climax span (longest/strongest `climaxSpans` entry, falling back to `0.66 * musicEndS` only when no climax span exists). Set a tight active envelope `bhSpan = clamp(primarySpanLen + 10, 14, 24)` (`startS = anchor - 0.62 * bhSpan`, `endS = anchor + 0.38 * bhSpan`, capped at `<= 0.18 * musicEndS` on standard songs `>= 85 s`, proportional on short tracks `< 30 s`), ensuring the viewer approaches during buildup, reaches dramatic lateral climax framing at `anchorTimeS`, and passes physically behind within `~14–26 s` total.
  2. **Deterministic 3D Fly-By Placement (`computeBlackHoleFlyby` pure function)**:
     - Evaluate `anchorPose = path.poseAt(anchorTimeS)`. Derive horizontal roll-immune lateral axis `hRight = normalize(-fz, 0, fx)`.
     - Project `starDir` onto `hRight` (`dot(starDir, hRight)`) and strictly choose the **opposite lateral flank** (`bhSide = starSide >= 0 ? -1 : 1`) so the Black Hole never crowds the Living Star's corona.
     - Place candidate `bhWorldPos` at `anchorPose + fwd * (380..460 m) + hRight * (bhSide * 520..620 m) + worldUp * (55..130 m)`:
       - At `t = anchor - 14 s` (`~50 m/s` speed): distance `~1,150–1,350 m` (well inside `camera.far = 2400 m` with smooth emergence ramp over first `4.5 s` so zero far-plane pop-in ever occurs), bearing `~25°–32°` off-axis.
       - At `t = anchor` (climax peak): distance `~660–760 m`, bearing `~46°–54°` opposite the star, with physical shadow radius `BH_PHYSICAL_SHADOW_R = 32 m` → apparent shadow radius `atan(32 / 700) ≈ 2.6°` (accretion disk diameter `~19.5°` — monumental yet restrained!).
       - At `t = anchor + 6..8 s`: sweeps gracefully across lateral screen border (`dist ~520–560 m`) and passes behind the viewer physically.
     - **Path Clearance Verification Scan**: Scan path poses every `14 m` across `[startS - 2 s, endS + 2 s]`. If any curved track point comes closer than `360 m` to `bhWorldPos` (disk outer radius `3.75 × 32 m = 120 m`, leaving `>= 240 m` clear buffer past all spires `60–160 m` and asteroids `<= 95 m`), shift outward along `hRight * bhSide` in `60 m` steps until clearance `>= 360 m` is strictly satisfied (never exceeding `1,850 m` approach distance at `startS`).
  3. **3D Ray-Space Rendering & Exact Occlusion (`worldScene`, `BH_QUAD_VERT` / `BH_QUAD_FRAG`)**:
     - Keep `BH_QUAD_FRAG`'s exact angular ray-space evaluation (`rNorm = atan(sinA, cosA) / uBhShadowRad`), now anchored dynamically each frame to `uBhDir = normalize(bhWorldPos - cameraPosition)` and `uBhShadowRad = atan(BH_PHYSICAL_SHADOW_R, camDist)`.
     - Orient the fixed physical-size quad (`2 * BH_PHYSICAL_SHADOW_R * 3.85 ≈ 246 m`) toward `cameraPosition` using a world-up-stabilized tangent basis (`uBhRight = normalize(uBhDir × worldUp)`, `uBhUp = normalize(uBhRight × uBhDir)`), so the relativistic accretion disk keeps its fixed `-19°` 3D tilt in space and rotates `1:1` naturally during `360°` corkscrew rolls with zero perspective distortion even at `115°` FOV.
     - Render in `worldScene` with **`depthTest: true`**, **`depthWrite: false`**, **`NORMAL_PRESERVE_ALPHA`** (leaving `tScene.a = 0.0` on open sky pixels while allowing opaque track, mega-rings, pillars, and asteroids in front to occlude the Black Hole pixel-accurately via hardware depth test!), `renderOrder: 1`.
     - Project `bhWorldPos` through main `camera` in `updateBlackHoleScreen(camera)` for `FINAL_FRAG`'s foreground-masked Schwarzschild lensing (`tScene.a == 0` check at both source and destination UVs), smoothly fading out lensing via `edgeFade` near screen borders (`|ndc| ∈ [0.82, 1.30]`) and zeroing completely when `dot(toBh, camFwd) <= 0` (once passed behind viewer).
  4. **Gentle Solar-Corona Contrast Yielding**: When the Black Hole is visible and in front (`bhPresence ∈ [0, 1]`), gently attenuate `shaftStrength`, `flareStrength`, and solar corona intensity by `25%–35%` (`1 - 0.30 * bhPresence`) and attenuate background sky nebula & galaxies locally so the climax has clean, uncrowded visual contrast.
- **Rationale**: Directly fulfills user clarification Q1 (Option B). Placing the Black Hole at `~660–760 m` lateral climax distance inside `camera.far = 2400 m` avoids far-plane clipping completely, guarantees genuine 3D parallax and physical fly-by exit without needing a separate far camera or depth hack, gives pixel-exact hardware occlusion behind track/rings/pillars, and keeps `FINAL_FRAG` foreground-masked lensing 100% compatible.
- **Alternatives considered**:
  - *Infinite celestial sky landmark (Option A)*: Rejected per user clarification Q1 in favor of true 3D fly-by parallax.
  - *Temporary solar eclipse / protagonist swap (Option C)*: Rejected per user clarification Q1.
  - *Placing BH at `1,600–2,400 m`*: Rejected because it risks far-plane clipping (`viewDistance = 2400 m`) and weakens perceptible 3D parallax during a concise `14–26 s` climax window.

---

## R4. Cool-Exclusive 3D Ice Crystals & Thermally Adaptive Stardust (`FR-007`, `FR-008`, Q3 = Option B)

- **Decision**: Fix both ice-emitting systems cleanly and independently of `asteroid-belt`:
  1. **`G4b` 3D Faceted Ice Crystals (`geometry.ts`, `shaders.ts`, `scene.ts`)**:
     - Decouple `G4b` completely from `if (asteroidEvent && !analysis.isSilent)`. Give `G4b` its own deterministic slot loop (`CRYSTAL_SLOT_SPACING = 13.0 m`) active on **all tracks — including completely silent tracks** (honoring Q3 Option B: *"calmer = colder = ice"*).
     - Compute local thermal coldness at each slot timestamp `ts`:
       - When `analysis.isSilent`: `coldWeight = 0.65` (serene, balanced cool ice presence along the mirrored corridor).
       - Otherwise: `heat = sampleCurve(analysis.starHeat, analysis.rate, ts)`, `climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, ts)`, `valley = sampleCurve(analysis.valley, analysis.rate, ts)`.
       - `coldWeight = (1 - smoothstep(0.26, 0.42, heat)) * (1 - smoothstep(0.15, 0.42, climaxW)) * (0.85 + 0.30 * valley)`.
       - Hard cutoff: if `heat >= 0.42` or `coldWeight <= 0.04` → **`0` crystals spawned** (strict zero in warm/golden/crimson/intense passages!).
     - Spawn `1–2` translucent faceted shards per cold slot (`diameter: 1.2–5.8 m`, lateral/radial corridor ring `12–56 m` strictly maintaining `surfaceClearance >= 10.0 m`, i.e., `>= 8.0 m` from camera eye, zero overlap with `6.0 m` safety cylinder). Increase `CRYSTAL_CAPACITY` in `scene.ts` from `160` → `224` so sustained cool stretches never truncate.
     - Update `CRYSTAL_FRAG` to receive `uStarHeat`, adding a gentle cool crystalline glow boost when `uStarHeat < 0.35` and a smooth safety edge fade if camera transitions rapidly into high heat (secondary polish on top of spatial baked exclusion).
  2. **`G7` Near-Viewer Stardust & Micro-Crystal Flecks (`DUST_VERT`, `DUST_FRAG`, `scene.ts`)**:
     - Pass `uStarHeat` into `dustMat` uniforms.
     - Compute `coldMorph = 1.0 - smoothstep(0.32, 0.46, uStarHeat)`.
     - Define micro-crystal threshold dynamically: `crystalThresh = mix(1.01, 0.72, coldMorph)` — in calm cool stretches (`uStarHeat <= 0.32`), the top **`~28%`** of dust particles (`aSeed.x > 0.72`, up from `15%`) render as crisp faceted icy blue-white diamonds; as `uStarHeat` rises across `0.32 → 0.46`, every icy diamond smoothly softens in shape and shifts color into warm golden-amber soft stardust (`0%` blue-white icy flecks at `uStarHeat >= 0.46`!).
- **Rationale**: Solves both root causes (`G4b` previously coupled to hot peak `asteroid-belt` and `G7` permanently rendering 15% blue-white diamond ice flecks even under a crimson red giant), satisfies Q3 (`calmer = colder = ice` even in silence), maintains spatial permanence (crystals belong physically to cool regions of the track rather than popping out in mid-air), and reduces climax vertex/draw load.
- **Alternatives considered**:
  - *Shader-only discard of uniformly spawned crystals*: Rejected because visible crystals ahead would pop/shrink unnaturally in mid-air as camera heat changes and waste half the instance pool.
  - *Three-tier thermal debris (ice → clean → fiery embers)*: Rejected to avoid adding extra visual particles/clutter during hot climaxes (`FR-012`).

---

## R5. One-Time GPU Procedural Physical-Channel Nebula Cubemap Bake (`FR-009`, Q2 = Option A)

- **Decision**: Implement a deterministic one-time GPU cubemap bake during scene initialization (executed once on the first `render()` call invoked by `Experience.prepare()` while the loading screen is displayed) into a `THREE.WebGLCubeRenderTarget(512, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false })` (~`6.0 MiB` VRAM):
  1. **Verified Three.js `0.187.0` Mechanics**:
     - `THREE.WebGLCubeRenderTarget` sets `texture.isRenderTargetTexture = true` and exposes `CubeTexture`.
     - `THREE.CubeCamera(0.1, 10, nebulaCubeTarget)` renders all 6 faces (`PX, NX, PY, NY, PZ, NZ`) cleanly in `WebGLCoordinateSystem`, automatically restoring the renderer's active render target, cube face, mipmap level, and `xr.enabled` flag (`three.core.js:51540–51613`).
     - In Three.js `0.187.0`, `flipEnvMap = +1` for render-target cubemaps (`three.module.js:3161`) and `#define textureCube texture` is active in WebGL 2 (`three.module.js:6759`), so `SKY_DOME_FRAG` samples `textureCube(tNebulaCube, gDir)` directly with zero X-inversion or face seams.
     - Bake geometry is a centered `BoxGeometry(2, 2, 2)` (`side: THREE.BackSide`, `depthTest: false`, `depthWrite: false`, `vWorldDir = position`), immediately disposed (geometry + material + temporary `Scene` + `CubeCamera`) right after the single bake call so zero transient bake objects remain in memory.
  2. **Bake Shader (`NEBULA_BAKE_FRAG`) — 4 Physical Channels (No Marbled Liquid Domain Warp!)**:
     - Eliminates aggressive isotropic 3-channel domain warp (`0.36` / `-0.25`) that created liquid-mixing swirls. Uses instead a 12-step spherical pseudo-volumetric depth march with **rotated multi-octave Ridged Multifractal (`1 - |2n - 1|`) + multiplicative erosion + inverted Worley cellular cavities** seeded deterministically by `uSalt` and `uRiftAxis`, strictly confined to an organic oblique cosmic band + 2–3 localized dust complexes covering **`~20%–35%` of the sky** (leaving `65%–80%` near-zero for clean velvet-black starfield).
     - Computes Beer-Lambert optical self-shadowing along a tangential illumination vector toward embedded star clusters / `uStarDir`, writing **4 decoupled physical channels** into `[0, 1]` RGBA8:
       - `R`: Faint diffuse outer emission gas veil;
       - `G`: Crisp, narrow **star-lit ionization rim fronts** along dark dust pillar edges (`max(0, dustDensity - dustShifted) * (1 - coreAbsorb)`);
       - `B`: Secondary warmer inner gas / star-forming emission pockets;
       - `A`: **Dark molecular dust optical depth** (opaque pillars that block background stars and rear emission!).
  3. **60 FPS Runtime Sampling in `SKY_DOME_FRAG`**:
     - Replaces v3's 3 sequential 3D `tNoise` lookups with **1 single `textureCube(tNebulaCube, gDir)` lookup** (faster at 60 FPS than v3!).
     - Dynamically recolors `R`, `G`, `B` using `nebulaDualPalette(uStarHeat, uSlopeBias)` + star rim tint, attenuates stars & rear gas using `dustOcclude = 1.0 - 0.88 * neb.a`, restrains overall luminance (~`45%` lower peak than v3 so foreground stays hero), and keeps sharp multi-magnitude procedural stars rendered at full native resolution on top.
     - Fallback safety: if `renderer` has not yet baked (e.g., headless Node construction without WebGL) or context resets, `tNebulaCube` stays cleanly guarded; `nebulaCubeTarget.dispose()` runs unconditionally in `SolarLoomScene.dispose()`.
- **Rationale**: Directly implements user clarification Q2 (Option A). Baking 12-step ridged/Worley pseudo-volumetric physics once during `prepare()` (~15–35 ms one-time startup) achieves Hubble-like dark dust pillars and thin ionization fronts that would be prohibitively slow per-frame on mobile/integrated GPUs, while actually **improving runtime 60 FPS performance** (1 cubemap lookup vs. 3× 3D texture fetches) and preserving 100% dynamic Cool → Golden → Crimson thermal recoloring via the 4 physical channels.
- **Alternatives considered**:
  - *Pure real-time analytical multi-layer shader (Option B)*: Rejected per user clarification Q2; constrained to fewer octaves at 60 FPS and weaker dust-pillar definition.
  - *3–5 localized quad decals (Option C)*: Rejected per user clarification Q2; higher risk of visible quad borders and still faces real-time octave ceiling.

---

## R6. Enlarged, Detailed, Stateless Rhythm-Synced Background Galaxies (`FR-010`)

- **Decision**: Remove the tiny static `distantGalaxy()` helper from `SKY_DOME_FRAG` (saving fragment cost on 100% of sky pixels) and replace it with a dedicated **Progressing Galaxy System**:
  1. **Stateless Pre-Integrated Rhythm Spin Phase (`analysis.ts`)**:
     - Compute a deterministic cumulative phase array `galaxySpinPhase: Float32Array` at `rate = 100 Hz` across `[0, durationS + 6 s]`:
       $$\phi(t) = \int_0^t \left(\omega_{\text{base}} + \omega_{\text{rhythm}} \cdot \text{drive}(\tau)\right) d\tau$$
       where $\omega_{\text{base}} = 0.08\text{ rad/s}$ (gentle serene drift even in silence/pauses), $\omega_{\text{rhythm}} = 0.42\text{ rad/s}$, and $\text{drive}(\tau)$ is a `blur2(0.16 s)`-smoothed blend of `0.60 * fluxEnvelope + 0.40 * energy` (`0` when `isSilent`).
     - Monotonically non-decreasing ($\omega_{\text{base}} > 0$) → **always rotates forward**, accelerates noticeably on energetic beats/phrases, glides smoothly during pauses, and is **100% stateless and reproducible at any arbitrary timestamp `t`** via `sampleCurve(analysis.galaxySpinPhase, analysis.rate, t)`!
  2. **Deterministic Staggered Progression Schedule (`analysis.ts`)**:
     - Generate `4–7` `BackgroundGalaxySpec` entries across `[0, musicEndS]` (scaling proportionally to `2–3` on very short tracks `< 30 s`, and `2` serene slow-drifting galaxies on silent tracks), spaced so **`1–2` galaxies are concurrently visible** via staggered windows (`fadeIn: 6 s`, plateau `18–28 s`, `fadeOut: 6 s`, shortened proportionally for short tracks).
     - Each galaxy deterministically specifies from `deriveSeed(worldSeed, 'galaxies')`: sky direction (`dirX, dirY, dirZ`, enforced `>= 28°` from `starDir` and `>= 32°` from any black-hole climax approach bearing), angular radius (`5.5°–9.5°`, i.e., `2.5×–3.5×` larger than v3's `~2.6°`!), inclination/tilt (`1.25–2.15` aspect ratio), position-angle roll, arm count (`2` or `3`), spin direction (`±1`), gentle progression angular drift (`6°–10°`) + scale growth (`0.82× → 1.14×`) across its window, and realistic warm-bulge + cool-arm/violet/amber spiral tint.
  3. **Dedicated Celestial Quad Pool (`scene.ts`, `GALAXY_VERT` / `GALAXY_FRAG`)**:
     - Allocate a fixed pool of `3` lightweight `PlaneGeometry(1, 1)` meshes (`6` triangles total) in `celestialScene` (`renderOrder: -50`, `ADDITIVE_PRESERVE_ALPHA`, `depthTest: false`, `depthWrite: false`, zero per-frame allocations).
     - Each frame, assign the up to `3` active scheduled galaxies (`vis > 0.005`) to the pool slots, anchored at `GALAXY_DISTANCE = 1080` in `celestialScene` (automatically rotating `1:1` with `celestialCamera`!).
     - `GALAXY_FRAG` evaluates logarithmic spiral arms (`ang * armCount + armTightness * log(r + 0.15) - spinDir * uSpinPhase`), warm glowing core/bulge (`exp(-r² * 7.5)`), dark radial dust lanes carved with `tNoise`, subtle bright star-forming H-II knots along the arms, soft radial envelope fading cleanly to `0` well before quad edges (zero border seams!), and gentle contrast attenuation (`1 - 0.40 * bhPresence`) during closest black-hole approach.
- **Rationale**: Keeps `SKY_DOME_FRAG` lean (galaxy math runs only on the `~3%–6%` of pixels covered by active galaxy quads instead of 100% of the screen), guarantees 100% stateless reproducibility under Constitution Principle III via pre-integrated `galaxySpinPhase`, preserves monumental background scale, and delivers unmistakable cosmic progression throughout every track.
- **Alternatives considered**:
  - *3D deep-space fly-by galaxy discs*: Rejected because flying past an entire galaxy in 15 seconds at `120 km/h` miniaturizes its astronomical scale into a small hologram.
  - *2-slot uniform array inside `SKY_DOME_FRAG`*: Rejected because it executes spiral + noise math on 100% of sky pixels every frame and mixes sky-vault and galaxy shader responsibilities.

---

## R7. Climax-Only Compositional Budget & `±45 m` Portal Breathing Zone (`FR-011`, `FR-012`)

- **Decision**: Keep calm and moderate passages (`starHeat <= 0.58 && climaxWeight <= 0.30` outside portal zones) untouched, and add two pure deterministic coordination layers in `analysis.ts`, `geometry.ts`, and `shaders.ts`:
  1. **Intense-Section Dominant Hero Archetype (`analysis.ts`)**:
     - For every high-intensity stretch (`starHeat > 0.58 || climaxWeight > 0.30`), deterministically select **one primary hero focus** (`ClimaxFocusKind`) based on active macro-events and time index:
       - `'portals-singularity'` (during `kerr-black-hole` fly-by window or primary climax spans outside peak `asteroid-belt` core): hero = **Mega-Rings `G3` + Speed Streaks `G7b` (+ BH/Star)** → suppresses `G3b` obsidian tori (`0%`), cuts `G4a` asteroids (`-85%` to `-100%`), trims `G3c` spires (`-70%`, keeping only distant silhouettes `latDist >= 105 m`), and reduces `G8b` close nebula clouds (`-65%`).
       - `'asteroid-belt'` (during the core `70%` of an active `asteroid-belt` macro-event): hero = **Backlit Asteroids `G4a` + Red Giant Star + Trackside Collars `G2b`** → skips `G3` mega-ring portals inside the core belt window, suppresses `G3b` obsidian tori (`0%`), and reduces `G3c` spires and `G8b` close nebula clouds by `-75%`.
       - `'canyon-spires'` (when neither BH nor core asteroid belt dominates a secondary intense stretch): alternates cleanly by distance sector between **Mega-Rings `G3`** (suppressing nearby spires/clouds) and **Vertical Spires `G3c` + Close Nebula Clouds `G8b`** (suppressing portals/tori), guaranteeing at most `2` complementary hero groups coexist in any intense stretch.
  2. **`±45 m` Portal Spatial Breathing Zone (`geometry.ts`)**:
     - Pre-compute the exact deterministic list of active `PortalInterval` spans `[portalStartD, portalEndD]` overlapping `[startDistance - 60, endDistance + 60]` inside `buildSolarLoomSegment()` BEFORE placing `G2b`, `G3b`, `G3c`, and `G4a`. Because portal selection depends purely on `(pIdx, portalSeed, path, analysis)` — never on segment index — every segment computes the **exact same portal intervals** across boundaries (zero seam artifacts!).
     - For any candidate distance `d` within `[portalStartD - 45 m, portalEndD + 45 m]`:
       - `G2b` collars: **suppressed** (replaced by low-profile deck brackets or omitted so zero collar-inside-ring double-hoop overlaps occur!).
       - `G3b` obsidian tori: **suppressed** (`0` tori inside portal breathing zones).
       - `G3c` vertical spires: **suppressed** whenever `latDist < 105 m` (only distant peripheral silhouettes allowed).
       - `G4a` asteroids: **suppressed** whenever `rCenter < 42 m` or `diameter > 18 m` (zero boulders inside the mega-ring view cone or blocking the star!).
  3. **Peak Scale & Luminance Calibration (`geometry.ts`, `shaders.ts`)**:
     - Climax mega-ring clusters: change `ringCount` in climax from `5` tight rings (`24 m` spacing) to **`3–4` rings** (`3` or `4` by `portalSeed`) at **`PORTAL_CLIMAX_RING_SPACING = 31.0 m`** (up from `24.0 m`), preserving the `3–5` range for moderate portals (`3–4` in climax).
     - `RING_FRAG` (`shaders.ts`): recalibrate `neonPower` from `1.45 + 1.25 * uFluxGlow + 0.55 * uRingAccent` down to **`0.95 + 0.80 * uFluxGlow + 0.35 * uRingAccent`** (and tighten inner bloom spill) so dark titanium bevels and sunlit inner barrels stay crisp instead of fusing into an overexposed white wall.
     - Peak asteroids (`geometry.ts`): reduce maximum diameter from `50 m` (`1.8 + pow(r, 2.6) * 48.2`) to **`32 m`** (`1.8 + pow(r, 2.4) * 30.2`) and widen `ASTEROID_SLOT_SPACING` from `9.0 m` → **`12.5 m`**, preserving dramatic scale hierarchy without forming a solid rock wall.
- **Rationale**: Surgical, spatially baked solution that leaves calm and moderate parts of every song intact, introduces zero mid-air pop-out artifacts, reduces GPU triangle and volumetric overdraw precisely during peak climax load, and guarantees deterministic cross-segment seam consistency.
- **Alternatives considered**:
  - *Whole-song mutually exclusive biome chapters*: Rejected because `FR-012` explicitly requires keeping calm and moderate stretches untouched.
  - *Real-time shader fade-out of solid geometry during climaxes*: Rejected because solid pillars, tori, and boulders fading in mid-air looks like a rendering glitch and fails to eliminate structural overlap inside portal cones.

---

## R8. Governance, Performance Budget & Zero-Regression Summary

- **Scenario Version**: Increment `solarLoomLogic.version` from `3` → `4` (`src/scenarios/solar-loom/logic.ts`) per Constitution *Scenario & Generation Versioning*.
- **Shared Infrastructure Impact**: **Zero changes** required to `src/scenarios/types.ts`, `src/experience/`, `src/audio/`, `src/world/`, `src/home/`, `server/`, `src/scenarios/synthwave/`, or `src/scenarios/voxel/`. Everything stays cleanly isolated inside `src/scenarios/solar-loom/` (plus unit tests in `tests/solar-loom.test.ts` and post-implementation sync of `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`).
- **Net Performance & Memory Delta vs. v3**:
  - **Runtime 60 FPS Sky Cost**: **Improved** (1 cubemap fetch replacing 3× 3D texture fetches + removing per-pixel distant galaxies from full-screen sky dome).
  - **Runtime Climax Cost**: **Improved** (fewer concurrent rings/asteroids/spires/close-nebula clouds during peaks, zero 3D ice crystals in climaxes, and shorter `14–26 s` active lensing window for the Black Hole vs. `56%` of the track).
  - **Comet Cost**: Neutral (`+1` 1/2-res volumetric draw in existing Stage 2 `nebulaTarget` only during active comet window, replacing 3 full-res additive tail planes + coma billboard).
  - **VRAM Delta**: `+6.0 MiB` (`512×512×6` RGBA8 `WebGLCubeRenderTarget`, disposed cleanly in `dispose()`), negligible on both desktop and modern mobile GPUs, with zero new dependencies.
