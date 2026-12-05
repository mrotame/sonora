# Phase 0 Research & Architectural Decisions: The Solar Loom v6 Visual Polish

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-03 | **Target Scenario**: `solar-loom` (`version: 5 → 6`)

All technical unknowns identified from the feature specification and codebase inspection are resolved below. Every decision respects `.specify/memory/constitution.md` (Core Principles I–VII), approved stack ADRs (`docs/TECH_STACK.md` ADRs 0001–0012), installed `three@0.187.0` + WebGL 2 + GLSL ES 3.00 APIs, and strict zero-regression isolation across scenarios.

---

## R1 — Free, Unpredictable Orbital Highway With Local Comfort Limiting & `>= 50%` Solar Framing (`FR-012`, `FR-013`, `FR-014`)

### Decision
Replace the v5 absolute-origin directional presets (`HORIZONTAL_DIRS`, `ASCENDING_DIRS`, `DESCENDING_DIRS`), forced periodic `arcSign` alternation, rigid angle caps (`MAX_YAW_RAD = 58°`, `MAX_PITCH_RAD = 36°`), and global scale-down turn limiter in `src/scenarios/solar-loom/path.ts` with a **star-relative FOV-envelope free trajectory generator** paired with a **localized window-masked curvature/comfort limiter** (`ω_turn <= 20°/s`, `α_turn <= 35°/s²`, preserving `ω_roll <= 60°/s`, `α_roll <= 60°/s²`) and a **localized `>= 50%` star-frustum projection safeguard** (`SOLAR_LOOM_STAR_REF_ASPECT = 1.58`).

### Technical Mechanics
1. **Preliminary Dynamic FOV Envelope:** Compute `fovTable(t)` first from speed and acoustic curves so every macro-node `k` knows the exact vertical half-FOV `halfV = fov(tk) * 0.5` (`~31°` calm → `~68°` climax) and reference horizontal half-FOV `halfH = atan(tan(halfV) * 1.58)` (`~43.5°` calm → `~75.7°` climax).
2. **Star-Relative Off-Center Free Walk (No Solar Center-Pull):**
   - Express target bearings `(dYaw, dPitch)` relative to the fixed star bearing `(starYaw, starPitch)` rather than `-Z`, bounded by the live FOV envelope:
     - Outside `360°` corkscrew roll spans: elliptical/rectangular perimeter up to `0.90 × halfH` horizontally and `0.90 × halfV` vertically (clamped safely below polar singularities at `|yaw| <= 80°`, `|pitch| <= 72°`).
     - Inside `360°` corkscrew roll spans: inscribed circle of radius `0.90 × halfV` around `starDir`, guaranteeing the rotating reference frame never clips the star past `50%` during any roll angle.
   - Remove forced `arcSign` sign flipping. Instead, derive a deterministic per-song motion personality from `(worldSeed, percussiveIndex, spectralCentroidHz, intensityCeiling)` plus local `(section, mood, valley, buildup, bass, mid, high, flux)` that holds off-center bearings across `1–3` macro-nodes (target radial excursion `0.55–0.92` of the available FOV envelope) and transitions freely to any distinct octant (e.g., high-left → deep-left, far-right → steep-climb → far-left) without swinging back through `(0, 0)`.
   - **Calm non-silent passages (`FR-012`):** Continue roaming freely off-center within the narrower calm FOV (`~62°–72°`, excursion `0.48–0.84` of `halfH/halfV`) at a slower, gentler turning rate rather than recentering on the star. Only `analysis.isSilent === true` holds straight/level `(0, 0)`, and the post-music `5.0 s` epilogue (`t > musicEndS`) settles smoothly to level.
3. **Localized Comfort Limiter (`FR-014`):**
   - Raise internal turning safety margins to `MAX_TURN_OMEGA = 19.0°/s` (below `20°/s` limit) and `MAX_TURN_ALPHA = 32.5°/s²` (below `35°/s²` limit).
   - Remove global `scale = 1 / over` attenuation across the whole song. Instead, build a smooth local mask (`±0.6 s` around violating frames only) and blend `yaw`/`pitch` toward locally blurred curves strictly inside that mask, with a local angular-slew clamp fallback if isolated spikes remain. Non-violating climbs, dives, and sweeps remain `100%` unattenuated.
4. **Localized Star Framing Safeguard (`FR-013`):**
   - Permit the living star to reach `|ndcX|, |ndcY| <= 0.95` (final safeguard threshold `0.94`, hard invariant `<= 0.98`, `halfVisible === true` on `100%` of timestamps) instead of pulling back to `0.88`.
   - Bisect toward `starDir` only at violating frames and smooth strictly within a `±0.45 s` local mask, followed by a final FOV refresh + exact framing check.

### Rationale
- Eliminates all five coupled causes of center-pull (origin-anchored presets, forced sign alternation, rigid angle caps, global turn-rate rescaling, and global safeguard blurring) in one unified mathematical model.
- Guarantees `100%` deterministic arbitrary-time reconstruction and zero `>= 50%` solar framing violations, including across `360°` corkscrew rolls.

### Alternatives Considered
- **Pure velocity-integrated 3D random walk without FOV-envelope targeting:** Frequently drives the trajectory straight behind the star (`dotForward <= 0`), forcing heavy safeguard clamping that causes artificial bounce-back artifacts and turn-acceleration spikes. Rejected.
- **Keeping `15°/s` / `25°/s²` turning limits:** Explicitly superseded by user clarification choosing slightly more agile `<= 20°/s` turn rate and `<= 35°/s²` turn acceleration.

---

## R2 — Strictly Scenario-Isolated Beat Detection & Unison Beat-Synced Floating Rings (`FR-008`, `FR-009`, `FR-010`, `FR-011`)

### Decision
1. Create a **completely self-contained pure module `src/scenarios/solar-loom/beats.ts`** (zero imports from `src/scenarios/voxel/` or `src/scenarios/synthwave/`, zero changes to shared `Timeline` or other scenarios) that performs deterministic whole-track tempo estimation and dynamic-programming beat tracking on the `Timeline`'s 100 Hz `flux` and `bass` tracks, plus a stateless closed-form evaluator `evaluateFloatingRingBeat(beatGrid, trackTime, fallbackDrive)` for exact sub-frame beat pulse and beat age.
2. Redesign **floating off-track rings (`obsidianTori`)** in `src/scenarios/solar-loom/geometry.ts` as a span-owned deterministic generator (`emitFloatingToriForRange`) that places **`12–16` (strictly `>= 10`) floating off-track rings** inside every `corridorZoneSpans` entry with `kind === 'rings'` across all thermal regimes (cool, warm, hot/climax) and track speeds/durations — preserving existing track-encircling `megaRings` portals (`3–5` per portal) unchanged.
3. Upgrade `TORUS_VERT` and `TORUS_FRAG` in `src/scenarios/solar-loom/shaders.ts` (and pool capacity `TORUS_CAPACITY: 64 → 128` in `scene.ts`) to drive **unison outward radial expansion (`+12%` base, combined radial peak `<= 1.18` with rim vibration) + crisp resonant rim standing-wave vibration + beat-synchronized luminous glow** (crossing the `1.05` selective Bloom threshold cleanly on beat peaks and decaying smoothly before the next beat).

### Technical Mechanics
1. **Isolated Beat Tracker (`src/scenarios/solar-loom/beats.ts`):**
   - Computes onset strength `raw[i] = flux[i] + 1.5 * max(0, bass[i] - bass[i - 1])`, removes local `0.4 s` moving mean via prefix sums, and normalizes by standard deviation.
   - Estimates global tempo lag via autocorrelation across `[60..180] BPM` weighted by a log-normal prior centered at `120 BPM` (`sigma = 1 octave`), producing a `confidence ∈ [0, 1]` metric from normalized autocorrelation peak strength and active onset variance.
   - Runs dynamic programming (`tightness = 100`) to extract beat timestamps, trims weak leading/trailing beats (`< 0.5 × RMS onset`), and drops beats in silent frames (`energy <= SILENCE_LEVEL`).
   - Memoized per `Timeline` via `WeakMap<Timeline, SolarLoomBeatGrid>` (zero persistence, zero memory leaks).
2. **Stateless Beat Pulse & Beatless Fallback (`evaluateFloatingRingBeat`):**
   - Binary search finds the latest beat `tPrev <= trackTime` and next beat `tNext > trackTime`.
   - When `beatGrid.beats.length > 0`, `beatGrid.confidence >= 0.12`, and `dtSince = trackTime - tPrev <= 1.6 s`:
     - `attack = smoothstep(0, 0.018, dtSince)`
     - `tau = clamp(period * 0.36, 0.09, 0.32)`
     - `pulse = attack * exp(-max(0, dtSince - 0.018) / tau) * (0.78 + 0.22 * strength)`
     - `age = dtSince`
   - When a passage is beatless (`dtSince > 1.6 s` or `confidence < 0.12`, e.g., ambient drone): smoothly crossfades over `0.45 s` into a calm organic low-frequency swell derived statelessly from `sampleCurve(analysis.section, ...)` and `sampleCurve(analysis.fluxEnvelope, ...)` (`pulse <= 0.42`, gentle low-frequency motion, never strobing and never frozen).
   - When `analysis.isSilent === true`: strictly `pulse = 0`, `age = 0`.
3. **Span-Guaranteed `>= 10` Floating Off-Track Rings (`geometry.ts`):**
   - Precomputes deterministic `FloatingTorusPlacement[]` per `rings` span (`span.kind === 'rings'`), emitting **`12–16`** rings per full span (and strictly **`>= 10`** even on short `< 30 s` or slow `60 km/h` `10 s` spans) with origin-point ownership inside `[startDistance, endDistance)`.
   - Distributed freely across varied longitudinal positions, varied azimuths around the corridor (left, right, upper-left, upper-right, lower-flanks), scales `majorR ∈ [3.6..7.8 m]` (`outerR = majorR * 1.28`), and off-track radial distances `rCenter = 22.0 + outerR .. 58.0 + outerR` (pushed outward to `>= 26.0 + outerR` whenever within `±18 m` of a mega-ring portal so floating rings never clip portals).
   - Pairwise minimum separation `>= 1.35 * (outerR_A + outerR_B) + 4.0 m` prevents overlapping rings; minimum track-surface clearance at peak `1.18×` (`+18%`) combined radial expansion + rim vibration stays `>= 12.0 m` (`>= 10.0 m` from camera eye, strictly exceeding the `>= 6.0 m` safety cylinder).
4. **Unison Radial Pulse + Resonant Rim Vibration (`TORUS_VERT` / `TORUS_FRAG`):**
   - `TORUS_VERT` receives `uRingBeatPulse` and `uRingBeatAge`. `THREE.TorusGeometry(1.0, 0.28, 12, 28)` lies in local XY with tube azimuth `phi = atan(position.y, position.x)`.
   - Applies radial scale `1.0 + 0.12 * uRingBeatPulse` plus standing-wave rim vibration (`0.038 * uRingBeatPulse * (sin(age * 44.0) * cos(3*phi + phase) + 0.55 * sin(age * 68.0 + 1.1) * sin(5*phi - phase))` radially — peak `0.038 × 1.55 = 0.0589`, guaranteeing combined radial scale `<= 1.1789 < 1.18` — and `0.035 * uRingBeatPulse * sin(age * 52.0 + 2*phi)` along local Z) with normal modulation for dynamic specular shimmer.
   - `TORUS_FRAG` preserves dark polished obsidian speculars and adds beat-synchronized `uAccentColor` / `uStarColor` luminous Fresnel + rim glow peaking at `~1.4–1.95` HDR luminance on beats (triggering crisp Stage 4 Bloom on each beat and settling cleanly below the `1.05` threshold between beats).

### Rationale
- Directly fulfills user clarification: `>= 10` abundance and beat synchronization target the smaller floating off-track rings while preserving track-encircling portal tunnels untouched.
- Closed-form binary search at `trackTime` guarantees sub-frame precision and 100% stateless arbitrary-time determinism without polluting `SolarLoomParams` single-band isolation.
- Completely isolates beat tracking inside `src/scenarios/solar-loom/beats.ts` per Constitution Principle IV and user non-sharing mandate.

### Alternatives Considered
- **Promoting beat tracking into shared `src/audio/intelligence/timeline.ts` or importing `voxel/beats.ts`:** Explicitly prohibited by user decision (zero cross-scenario coupling / zero regression risk to `Voxel Dreamscape`) and Constitution Principle IV. Rejected.
- **Modifying `megaRings` portal tunnels instead of `obsidianTori`:** Explicitly ruled out by user clarification. Rejected.

---

## R3 — Physically Grounded Sunlight-Shaded Ice & High-Contrast Dark Matte Fire Asteroids (`FR-005`, `FR-006`, `FR-007`)

### Decision
Retain `buildCraggyAsteroidGeometry()` (`IcosahedronGeometry(1.0, 1)` craggy displacement) and `[1.8..32.0 m]` size distributions `100%` unchanged, and re-engineer the **Ice (`isIce`)** and **Fire (`isLava`)** material branches consistently across all three shading tiers in `src/scenarios/solar-loom/shaders.ts`: Near (`ASTEROID_FRAG < 380 m`), Mid-Range LOD (`ASTEROID_FRAG >= 380 m`), and Far (`FAR_ASTEROID_FRAG 660–2100 m`).

### Technical Mechanics
1. **Ice Asteroids (`isIce`, `FR-005`):**
   - **Faceted Volume:** Compute geometric face normal `vec3 facetN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)))` (aligned with `baseN`), blend `0.72` geometric facet + `0.28` smooth `baseN`, and keep micro-bump restrained (`0.18 * (nTex - 0.5) + 0.08 * (nFine - 0.5)`) so distinct polygonal ice planes catch sharp light-and-shadow breaks instead of turning into a blurred smooth ball.
   - **Genuine Shadow Side (Zero Self-Emission):** Reduce ambient shadow fill from `0.34` to `vec3(0.014, 0.030, 0.056)` (deep cool space shadow). Multiply all diffuse ice reflection (`0.68 * ndotl`) and crater-lip relief (`0.14 * lip * ndotl`) strictly by `ndotl = max(dot(nIce, l), 0.0)` and `starTint = mix(vec3(0.78, 0.91, 1.0), uStarColor, 0.65)`.
   - **Sunlight-Gated Specular & Rim (Zero Halo Glow):** Gate Fresnel glancing reflection strictly by sunlit terminator `sunRimMask = smoothstep(-0.08, 0.35, dot(nIce, l))` at low gain (`0.26 * sunRimMask * iceFresnel`) and gate sharp crystalline specular (`pow(max(dot(nIce, h), 0.0), 72.0) * (0.78 + 0.42 * rough)`) by `smoothstep(0.0, 0.16, ndotl)`. Keep peak diffuse + specular crisp and reflective (`<= 1.02` outside pinpoint glints) so ice never triggers an artificial self-luminous bloom aura.
   - **Mid/Far LOD Parity:** Apply identical dark shadow ambient (`~0.025`), `dFdx/dFdy` faceted normal (`FAR_ASTEROID_FRAG` & `>= 380 m` branch), and sunlight-gated `ndotl` + `sunRimMask` reflection so approaching ice rocks never pop or flatten.
2. **Fire Asteroids (`isLava`, `FR-006`):**
   - **Darker Matte Volcanic Crust:** Use deep charred basalt albedo (`vec3(0.004, 0.004, 0.005) * (0.45 + 0.55 * rough)`), slash sunlight reflection (`sunSide` diffuse `0.10 → 0.035`, specular `0.16 → 0.03`), and reduce backlit `rimFire` by `~75%` (`0.18 + 0.14 * uRimBoost`, gated by `smoothstep(-0.10, 0.40, ndotl)`) so pure volcanic stone reads as dark matte charred rock rather than golden-olive reflective metal.
   - **Fewer, Sparser, Much More Intense Molten Veins:** Halve spatial crack frequency (`pLava = vObjPos * crackFreq * 2.15 + seedVec`), mask with low-frequency tectonic fracture clusters (`veinCluster = smoothstep(0.36, 0.68, warpTex.r)`), and tighten vein thresholds (`veinOuter = smoothstep(0.76, 0.90, 1.0 - worley) * veinCluster`, `veinCore = smoothstep(0.86, 0.97, 1.0 - worley) * veinCluster`). Boost molten core HDR radiance (`mix(vec3(2.2, 0.16, 0.01), vec3(4.2, 1.15, 0.08), veinOuter)` → white-hot `vec3(6.2, 4.4, 1.65)` on `veinCore`) so sparse razor-sharp fissures ignite Stage 4 Bloom brilliantly against the dark crust.
   - **Mid/Far LOD Parity:** Use matched charred dark crust (`0.004..0.006`), cut `uStarColor` rim by `75%`, and emit sparse high-contrast fissures (`smoothstep(0.78, 0.95, 1.0 - nCoarse.g)` at `>= 380 m`; thresholded sparse ember glow in `FAR_ASTEROID_FRAG`).

### Rationale
- Fixes all observed ice and fire material issues at zero extra draw calls, zero geometry changes, and negligible ALU delta (`dFdx/dFdy` is already free hardware 2×2 quad math in WebGL 2).
- Seamless parity across near/LOD/far prevents distance popping during `60–240 km/h` flight.

### Alternatives Considered
- **Separate meshes/materials for ice, basalt, and fire asteroids:** Triples instanced draw calls and splits pool management without improving visual quality. Rejected.
- **Lowering Stage 4 Bloom threshold or changing `post.ts`:** Risks degrading track neon rails, living star, and dual-mode meteor bloom. Keeping `post.ts` untouched and calibrating material radiance to the existing `1.05` prefilter is cleaner and safer.

---

## R4 — Spaced, Size-Balanced, Off-Screen-Only Background Galaxies (`FR-001`, `FR-002`, `FR-003`, `FR-004`)

### Decision
1. Redesign `buildGalaxyScheduleForPath()` and `resolveGalaxyState()` in `src/scenarios/solar-loom/analysis.ts` around a **chronological staggered depth roster** that:
   - Maintains **`3` to `4` visible on-screen spiral galaxies** at `100%` of timestamps (mix of distant/small emerging galaxies and closer/larger approaching galaxies, including `>= 1` medium and `>= 1` large tier).
   - Strictly validates every candidate galaxy trajectory across its **entire active overlap interval** against ALL previously placed concurrent galaxies to guarantee center-to-center angular separation:
     $$\theta\big(\hat{d}_A(t),\, \hat{d}_B(t)\big) \ge 1.4 \cdot \big(r_A(t) + r_B(t)\big) + 6^\circ$$
     in addition to existing star (`>= 24°`) and black hole (`>= 28°`) clearance.
   - Computes each galaxy's `endS` directly from exact camera-frustum exit (`isGalaxyInsideScreen(..., exitAspect = 1.90)` returning `false` continuously along the deterministic `path.poseAt(t)` and `path.fovAt(t)`), so **`fadeOut` occurs exclusively AFTER the galaxy's full disk has exited the viewing frame** (`visibility === 1.0` for `100%` of on-screen frames).
2. Expand `GALAXY_POOL_SIZE` in `src/scenarios/solar-loom/scene.ts` from `6` to `8` so staggered newly emerging distant galaxies never starve an approaching galaxy whose on-screen lifetime extends during a sweeping turn or high-FOV climax.
3. Update `GALAXY_FRAG` in `src/scenarios/solar-loom/shaders.ts` to scale core intensity, disk gain, bulge sharpness, and additive alpha smoothly as a function of `uGalRadiusRad`, keeping smaller distant galaxies crisp and well below the `1.05` Bloom prefilter while large galaxies remain luminous and detailed.

### Technical Mechanics
1. **Staggered Depth Motion Past Screen Borders (`vz` Progression):**
   - Each galaxy starts genuinely far away (`zFar ∈ [3.4, 4.3]`, smaller initial apparent radius `~4.0°–6.2°`) and advances continuously at speed `zSpeed` past `z = 0` down to `zMin = -0.8` (sweeping smoothly outward across the sky dome until passing completely behind the viewing frustum even at `139°` climax FOV!).
   - At `t = 0`, 4 initial staggered galaxies are pre-seeded at depths `[0.12, 0.36, 0.60, 0.80]` of their visible approach (representing small/distant, small-plus/mid-far, medium/mid-near, large/near) in 4 distinct quadrants, strictly verified pairwise for `>= 1.4*(rA + rB) + 6°`.
2. **Chronological Replacement & Full-Overlap Separation Verification:**
   - Advance a deterministic scheduler cursor across `[0, totalSpan]` in `0.5 s` increments.
   - Whenever the count of galaxies whose centers/disks are on-screen (`isGalaxyInsideScreen` on the `1.58` reference frame) falls below `4` (or an approaching galaxy crosses the outer screen margin `> 82%` of half-FOV), spawn a new distant galaxy (`zFar ∈ [3.4, 4.3]`) in an unoccupied sky quadrant, choosing its tier to preserve continuous `medium` and `large` representation.
   - For each candidate `(vx, vy, zFar, zSpeed)`, first compute its exact deterministic off-screen exit time `endS` using `path.poseAt(t)` and `path.fovAt(t)` (`exitAspect = 1.90` covering `16:10` and `16:9` with margin; fade-out begins strictly after `offScreenS`!).
   - Then sample `12` evenly spaced points across every overlapping time window `[max(startA, startB), min(endA, endB)]` with every already-scheduled overlapping galaxy `B`, accepting the candidate ONLY when:
     - `starAngle >= 24°`,
     - `bhAngle >= 28°` (when black hole active),
     - `sep(A, B) >= 1.4 * (rA + rB) + 6°` at EVERY overlap sample!
   - If the primary quadrant is congested (e.g., narrow `62°` calm FOV with the living star occupying one quadrant), search alternate quadrants and slightly smaller distant `zFar` / wider lateral offsets until a `100%` separation-compliant trajectory is found.
3. **Size-Scaled Luminance (`GALAXY_FRAG`):**
   - `float sizeFactor = smoothstep(0.065, 0.215, uGalRadiusRad);`
   - `float bulgeExp = mix(22.0, 14.0, sizeFactor);` (`bulge = exp(-bulgeR * bulgeR * bulgeExp)`)
   - `float coreGain = mix(0.46, 0.96, sizeFactor);`
   - `float diskGain = mix(0.62, 1.04, sizeFactor);`
   - `vec3 bulgeCol = vec3(0.95, 0.78, 0.58);`
   - `float alphaCap = mix(0.76, 0.92, sizeFactor);`
   - Result: small galaxies (`~4.5°–7.5°`) peak at luminance `~0.45–0.65` (well below `1.05` Bloom prefilter → crisp spiral arms, zero white smudge), while large galaxies (`~12°–16°`) shine brightly (`~0.92–1.05`) with vivid spiral structure and warm golden-white cores.

### Rationale
- Solving galaxy exit times deterministically against `path.poseAt(t)` and `path.fovAt(t)` preserves `100%` stateless arbitrary-time reconstruction (`resolveGalaxyState(spec, t)`) while making premature on-screen fade-outs mathematically impossible.
- Checking pairwise angular separation across full temporal overlaps (instead of single-point birth checks) prevents approaching galaxies from drifting too close mid-flight.

### Alternatives Considered
- **Runtime stateful galaxy spawning in `scene.ts`:** Violates Constitution Principle III (arbitrary-time stateless reconstruction) and breaks deterministic replay. Rejected.
- **Global bloom attenuation in `post.ts`:** Dims track rails, star corona, and meteor. Fixing small-galaxy brightness directly in `GALAXY_FRAG` via `uGalRadiusRad` targets the root cause cleanly.

---

## R5 — Version Advance, Performance Budget & Graphics API Verification (`FR-015`, `FR-016`)

### Decision
- Advance `solarLoomLogic.version` from `5` to `6` in `src/scenarios/solar-loom/logic.ts`.
- Keep all Three.js / WebGL 2 / GLSL ES 3.00 usage strictly within verified `three@0.187.0` primitives already proven in `src/scenarios/solar-loom/scene.ts`:
  - `THREE.TorusGeometry(1.0, 0.28, 12, 28)` + `THREE.InstancedMesh` (`TORUS_CAPACITY = 128`, 1 draw call).
  - `THREE.PlaneGeometry(1, 1)` + `THREE.ShaderMaterial` (`GALAXY_POOL_SIZE = 8`, 2 triangles each = 16 triangles total).
  - Standard GLSL ES 3.00 `dFdx`/`dFdy`, `smoothstep`, `sin`/`cos`, `atan`, `exp` (zero new extensions, zero new render targets, `post.ts` unchanged).
- Maintain `0` per-frame heap allocations in `SolarLoomScene.update()` and complete `.dispose()` cleanup for all 8 galaxy materials and resized torus buffers.
- Keep `src/scenarios/voxel/*`, `src/scenarios/synthwave/*`, `src/scenarios/types.ts`, `src/experience/*`, `src/world/*`, `src/audio/*`, `server/*`, and `package.json` `100%` untouched.

### Rationale
- Zero added render passes, zero added textures, `+2` tiny 2-triangle celestial planes, and `+64` instanced torus slots (same single draw call) preserve the `60 FPS` at `1080p` target on both desktop and mobile hardware.
