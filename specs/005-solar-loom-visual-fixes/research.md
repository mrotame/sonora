# Phase 0 Research & Architectural Decisions: The Solar Loom v5

**Feature**: `005-solar-loom-visual-fixes`  
**Date**: 2026-12-02  
**Spec**: [spec.md](./spec.md)  
**Target Stack**: TypeScript `7.0.2`, Three.js `0.187.0`, WebGL 2, GLSL ES 3.00, Node `>=24` (`node --test`), zero new dependencies.

This document resolves every technical and mathematical design question across the nine targeted upgrades in **The Solar Loom** (`version: 4 → 5`), documenting the selected decision, concrete rationale, and evaluated alternatives.

---

## R1. Sweeping Multi-Directional Track Curves & Exact ≥50% Living Star Framing (`FR-001`, `FR-002`)

### Decision
Replace the short-stride (`78 m`) immediate-return `lateralBias` steering (`|lateralBias| > 0.18 rad` ≈ `10.3°`) in `src/scenarios/solar-loom/path.ts` with a **sustained multi-quadrant macro-arc planner** (`stepDist = 155 m` on full tracks, `95 m` on `< 25 s` tracks; `MAX_YAW_RAD = 58°`, `MAX_PITCH_RAD = 36°`; C² `blur2` reduced from `1.4 s` to `0.95 s`), followed by an **exact deterministic star-frustum projection safeguard** calibrated against the approved balanced reference aspect ratio **`SOLAR_LOOM_STAR_REF_ASPECT = 1.58`** (midway between `3:2 = 1.50` and `16:10 = 1.60`).

Because a circular solar disk projected onto a viewport has at least `50%` of its area visible whenever its center bearing `starDir` lies within the frustum boundary (`|ndcX| <= 1.0` and `|ndcY| <= 1.0`), the safeguard builds the rolled Bishop Frame `(R(t), U(t), F(t))` alongside `fovTable(t)` and enforces:

```text
dotF = dot(starDir, F(t)) > 0
|dot(starDir, R(t)) / (dotF * tan(fovAt(t)/2) * 1.58)| <= 0.95
|dot(starDir, U(t)) / (dotF * tan(fovAt(t)/2))|        <= 0.95
```

Whenever a sample exceeds `0.95`, `F(t)` is rotated along the minimal great-circle arc toward `starDir` just enough to land inside `0.91`, smoothed lightly (`blur2` `0.30 s`), and re-clamped to strict vestibular limits (`ω_turn <= 14.2°/s < 15°/s`, `α_turn <= 23.0°/s² < 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`) across bounded refinement passes.

### Rationale
- Removes all four stacked constraints that kept the v4 highway magnetically centered on the star (`MAX_YAW = 28°`, `lateralBias > 10.3°` reversal on the very next node, heavy `1.4 s` cancellation blur, and fixed `42°` cone ignoring dynamic FOV).
- Computing the safeguard directly on the rolled `(R(t), U(t), F(t))` frame handles `360°` corkscrew rolls automatically (tightening off-center excursion smoothly during vertical roll alignments so ≥50% of the star stays on-screen through the full rotation) without sliding the star against the fixed starfield.
- Couples cleanly with the widened climax FOV (R2): wider climax FOV naturally unlocks even bolder sweeping climax arcs while calm valleys still explore ~`±36°–44°` horizontally.
- Exported pure helper `projectStarToReferenceNdc(pose, fovDeg, starDir, aspect)` enables exact Node unit-test verification of `SC-001` at `100%` of timestamps.

### Alternatives Considered
- **Orientation-independent circular cone (`angle <= 0.95 * vFOV/2`)**: Simpler dot product and portrait-safe, but caps calm horizontal excursion to `~30°–33°`, leaving substantial unused horizontal framing on `16:9` / `16:10` displays (rejected during clarification in favor of `16:10`/`3:2` balanced framing).
- **Elastic orbital tracking of `uStarDir` following camera turns**: Allows arbitrary turns on all aspect ratios, but breaks physical deep-space anchoring by sliding the star across fixed background stars (rejected under Principle I and visual realism requirements).

---

## R2. Amplified Wave Field of View at Musical Climaxes (`FR-003`)

### Decision
Raise `SOLAR_LOOM_FOV.max` from `118°` to **`139°`** (keeping `min: 62°`, `neutral: 70°`; asymptotic center `100.5°`, half-span `38.5°`) and recalibrate the `drive` weights and `tanh` transfer in `src/scenarios/solar-loom/path.ts`:

```text
drive = 0.50 * uSpeed + 0.16 * uDive + 0.24 * sec + 0.08 * bui + 0.36 * climaxW + 0.10 * eWave - 0.24 * val
baseFov = 100.5 + 38.5 * tanh(2.05 * drive - 1.08)
```

Compute the preliminary `fovTable(t)` before the R1 star-frustum safeguard (since `uDive` contributes only a modest `0.16` term) and refresh `fovTable(t)` once after final `pitch(t)` convergence so the star-frustum check and published `fovAt(t)` match identically. Also adjust `starQuadHalf` safety clamp in `scene.ts` (if needed at `139°` vFOV) and give a subtle `+8%` climax star-radius counterbalance so the living star stays visually monumental as FOV opens.

### Rationale
- In v4, `baseFov = 90 + 28 * tanh(1.95 * drive - 1.12)` relied heavily on `uDive` (`0.26`) and `bui` (`0.12`, which drops to `0` during climaxes), saturating real observed climax peaks around `~100°–108°` well below `118°`.
- Increasing `climaxW` (`0.16 → 0.36`) and `sec` (`0.18 → 0.24`) while raising the asymptotic ceiling to `139°` drives real observed climaxes to **`~133°–136°`** vertical FOV (`+28%–30%` genuine visual jump over prior `~105°` peaks; `~153°–154°` horizontal FOV on `16:9` with clean geometry proportions), while calm valleys remain serene at `~64°–70°` and the asymptotic curve never flat-clips at the ceiling.
- Zero extra GPU cost, 100% pure and deterministic in `path.ts`.

### Alternatives Considered
- **Literal `118° × 1.30 = 153.4°` vertical FOV**: Causes `165°` horizontal FOV on `16:9` with `7.5×` corner stretch, severe track foreshortening, and near-plane clipping risks (rejected by user in favor of calibrated real-peak `+28%–30%`).
- **Post-processing Panini / cylindrical lens warp in `FINAL_FRAG`**: Requires remapping `uSunUv`, `uBHScreen`, `tShafts`, and `tNebula` UVs and introduces resampling blur on crisp pinpoint stars (rejected for complexity and sharpness loss).

---

## R3. Extended Draw Distance via Native `farField` LOD + Complementary IGN Dissolve (`FR-004`, `FR-005`, `FR-006`)

### Decision
1. **Opt in to Sonora's native `ScenarioLogic.farField` layer** in `src/scenarios/solar-loom/logic.ts` (already wired end-to-end in `Experience`, `SegmentManager`, `SegmentQueue`, and `world.worker.ts` with zero changes to shared infrastructure):
   - Near window: `segmentLength: 120`, `segmentsAhead: 8` (up from `7`, guaranteeing `>= 840 m` loaded ahead at worst-case segment boundary), `segmentsBehind: 2`.
   - Far window: `farField.config = { segmentLength: 360, segmentsAhead: 7, segmentsBehind: 1 }` (guaranteeing `>= 2,160 m` loaded ahead at worst-case boundary, up to `2,520 m` max).
   - `viewDistance: 2800` (up from `2400`).
2. **Eliminate the opaque-fade solid-black pop-in bug across ALL opaque world shaders** (`RIBBON_FRAG`, `HARDWARE_FRAG`, `RING_FRAG`, `TORUS_FRAG`, `SPIRE_FRAG`, `ASTEROID_FRAG`, `CRYSTAL_FRAG`, plus the new `FAR_*` shaders):
   - Remove `col * fade` attenuation on opaque materials (`transparent: false`), which previously painted solid 100% black silhouettes whenever `fade >= 0.01`.
   - Replace with **complementary screen-space Interleaved Gradient Noise (`ign(gl_FragCoord.xy)`) stochastic dissolve** emitting unattenuated `vec4(col, 1.0)` (preserving hardware Z-buffer writes and exact `alpha = 1.0` god-ray occlusion!):
     - **Near ↔ Far Handover band `[660 m, 780 m]`** (strictly inside guaranteed `840 m` near load):
       - Near paired layers (`ribbon`, `megaRings`, `spires`, `asteroids` with `diameter >= 7.5 m`): discard when `smoothstep(660.0, 780.0, dist) > ign(gl_FragCoord.xy)`.
       - Far paired layers (`farRibbon`, `farMegaRings`, `farSpires`, `farAsteroids`): discard when `smoothstep(660.0, 780.0, dist) <= ign(gl_FragCoord.xy)` (exact pixel partition with zero holes and zero Z-fighting!).
     - **Near-only groups** (`G2b` brackets/collars, `G3b` obsidian tori, `G4b` ice crystals, small asteroids `< 7.5 m`): dissolve smoothly via `ign(gl_FragCoord.xy)` over `[580 m, 760 m]`.
     - **Far horizon dissolve `[1,760 m, 2,100 m]`** (strictly inside guaranteed `2,160 m` far load): `far` shaders dissolve smoothly to zero before reaching the unloaded horizon edge.
3. **Bit-identical `near` / `far` placement parity:**
   - Refactor discrete object slot seeding in `geometry.ts` so every object's position, orientation, and scale derives strictly from `(worldSeed, domainTag, globalSlotIndex)` rather than segment-local `input.seed` (which differs between `'segment'` and `'far-segment'` in `world.worker.ts`). Both `buildSolarLoomSegment` and `buildSolarLoomFarSegment` invoke the exact same shared pure slot generators with origin-point ownership `d ∈ [startDistance, startDistance + length)`.
4. **Low-poly `farField` geometry + lightweight `FAR_*` shaders:**
   - `farRibbon`: 7-vertex cross-section × `18` axial samples per `360 m` (`20 m` spacing, `~20×` fewer tris/m).
   - `farMegaRings`: 16-segment chamfered lathe (vs 48), zero `tNoise` / zero plasma lightning.
   - `farSpires`: 6-sided tapered prism (vs 12-sided + 4 collars).
   - `farAsteroids`: subdiv-0 displaced icosahedron (`20` tris vs `80`), filtered strictly to `diameter >= 7.5 m` (sub-pixel rocks omitted past `700 m`), lightweight thermal tint shader without 3D bump or `dFdx/dFdy`.
5. **Nearest-first pool population in `scene.ts`:**
   - Sort loaded segment indices by forward priority (current & ahead segments ascending first, then behind segments descending) inside `rebuildSimplePool` and `rebuildHardwarePools` (and far equivalents), sizing capacities generously (`ASTEROID_CAPACITY = 768`, `RING_CAPACITY = 96`, `SPIRE_CAPACITY = 64`, `FAR_RING_CAPACITY = 160`, `FAR_SPIRE_CAPACITY = 128`, `FAR_ASTEROID_CAPACITY = 768`) so approaching structures are never truncated.

### Rationale
- Achieves `~2.6×` draw distance (`~800 m → ~2,100 m`) using Sonora's existing Worker/Controller `farField` plumbing with zero edits to shared infrastructure (`Experience`, `SegmentManager`, `world.worker.ts`).
- Shared `(worldSeed, globalSlotIndex)` seeding mathematically guarantees zero seam jump between `far` and `near` at the `660–780 m` handover — directly verifiable via pure Node unit tests.
- Complementary IGN dissolve eliminates the solid-black silhouette bug while keeping 100% opaque depth writes and god-ray occlusion without alpha-sorting overhead.
- Only `+3` far instanced draw calls + `~7` tiny far ribbon meshes (`< 250` tris each), keeping mobile 60 FPS headroom intact.

### Alternatives Considered
- **Expanding `near` window to `14` segments (`1.68 km`) without `farField`**: Doubles Worker segment payload memory and renders full 19-vert ribbons and 48-seg rings at 1.5 km, stressing mobile vertex throughput and giving less horizon reach (`1.56 km` vs `2.1 km`).
- **Fragment-only shader LOD on expanded `near` segments**: Leaves full high-poly vertex counts active far away and limits draw distance.

---

## R4. Exclusive Concise Alternating Corridor Zones (`corridorZone` in `analysis.ts`) (`FR-007`)

### Decision
Add a deterministic 100 Hz zone schedule `corridorZone: Uint8Array` and structured `corridorZoneSpans: readonly CorridorZoneSpan[]` to `SolarLoomAnalysis` in `src/scenarios/solar-loom/analysis.ts` with three mutually exclusive states:

- `CORRIDOR_ZONE.open = 0` (`ZONE_OPEN`): clean reflective glass highway, edge brackets (`kind = 0`), deep sky, galaxies, cool ice crystals (`G4b` when cool), nebula clouds (`G8b`), and clean framing window for the Relativistic Black Hole (`G5`) and Dual-Mode Meteor (`G6`).
- `CORRIDOR_ZONE.rings = 1` (`ZONE_RINGS`): exclusive architectural ring act — hosts monumental mega-ring portals (`G3`, anchored directly inside each `ZONE_RINGS` span via `computePortalIntervals`), trackside fiery collar hoops (`G2b kind = 1`, outside `±45 m` portal breathing zones), floating obsidian tori (`G3b`, outside `±45 m` portal zones), and normal flanking megastructure conduits (`G3c`). **Zero** `G4a` asteroids!
- `CORRIDOR_ZONE.asteroids = 2` (`ZONE_ASTEROIDS`): exclusive cosmic asteroid belt act — hosts high-density thermally varied asteroids (`G4a` basalt/lava/ice). **Zero** `G3` mega-ring portals, **zero** `G2b` collar hoops (`kind = 1`), and **zero** `G3b` floating obsidian tori! Vertical megastructure conduits (`G3c`) are strictly pushed to the **distant outer periphery** (`latDist >= 135 m`, reduced spawn density — **zero** close-range flanking pillars `< 135 m`, per Clarification Session Q3 = Option C).

**Zone scheduling rules (per Clarification Session Q2 = Option C & Specify Q2 = Option A):**
- Silent tracks (`isSilent === true`): `ZONE_OPEN` everywhere (`0` rings, `0` asteroids).
- Non-silent tracks: partition `[introPadS, musicEndS - outroPadS]` into concise alternating thematic blocks of **`10–15 s`** (`6–10 s` scaled on `< 30 s` short tracks), strictly separated by **`3.5–5.0 s`** (`2.5 s` on very short tracks) of `ZONE_OPEN` breathing buffer!
- **Peak Meteor Open-Sky Reservation:** Whenever `ionic-comet` is selected among top-2 macro-events, reserve its peak framing interval (`[anchorTimeS - 7.5, anchorTimeS + 7.5]` clamped inside `[startS, endS]`) strictly as `ZONE_OPEN` so **zero** mega-ring portals overlap peak meteor visibility.
- **Musical Alignment & Cool/Hot Asteroid Eligibility:** Block boundaries snap softly (`±2.0 s`) to nearby local musical transitions (climax onset/offset, buildup peaks, valley edges) while preserving `10–15 s` bounds. Alternate cleanly between `ZONE_RINGS` and `ZONE_ASTEROIDS` across both cool/calm stretches (delivering glacial ice asteroid blocks on non-silent tracks!) and hot/intense stretches (delivering molten lava asteroid blocks and intense climax mega-ring portals), biasing slightly toward extra asteroid blocks when `asteroid-belt` is a selected macro-event.
- **Portal Generation Driven by `ZONE_RINGS` Spans:** Replace fixed-period `140 + pIdx * 310 m` portal placement with pure `computePortalIntervals(analysis, path, worldSeed)` iterating `corridorZoneSpans` of kind `ZONE_RINGS`, placing `1` or `2` spaced portals (`3–4` rings at `31 m` in climax, `3–5` rings at `28 m` in moderate) strictly inside each `ZONE_RINGS` arc-length span with clean edge inset so no ring ever bleeds into buffers or `ZONE_ASTEROIDS`.

### Rationale
- Guarantees **100% mathematical mutual exclusion** verifiable in pure Node tests (`SC-004`) across all near and far segments.
- Concise `10–15 s` alternating blocks with `3.5–5.0 s` open buffers create crisp, rhythmic chapter variety multiple times per track while letting cool stretches showcase glacial ice asteroids and hot stretches showcase volcanic lava asteroids cleanly.
- Anchoring portals to `ZONE_RINGS` spans guarantees every Dedicated Ring Stretch visibly delivers hero portals regardless of track speed (`60–240 km/h`).

### Alternatives Considered
- **Patching `PORTAL_PERIOD = 310 m` with ad-hoc `asteroid-belt` exclusion masks**: Brittle, causes empty ring stretches when a `12 s` zone misses a `310 m` tick, and cannot support multiple alternating cool/hot asteroid blocks cleanly.
- **Purely spatial distance modulo blocks (`floor(d / 500)`)**: Ignores musical transitions and meteor windows, violating Principle I.

---

## R5. High-Density Asteroids + Volcanic Lava Veins & Glacial Ice Materials With Exact Geometry Preservation (`FR-008`, `FR-009`, `FR-010`)

### Decision
- **Strict Geometry & Size Preservation:** Keep `buildCraggyAsteroidGeometry()` (`IcosahedronGeometry(1.0, 1)` displacement in `scene.ts`) and the diameter/proportion distribution (`1.8..32.0 m` power-law, `sx/sy/sz` bounds in `geometry.ts`) **100% unchanged**.
- **Increased Density & Framing:**
  - Reduce `ASTEROID_SLOT_SPACING` from `12.5 m` to **`6.0 m`** inside `ZONE_ASTEROIDS`.
  - Generate `2–4` stones per slot (boosted slightly when `asteroid-belt` is a selected macro-event) across two balanced radial layers (`14–40 m` near corridor + `40–106 m` midground, strictly maintaining `surface >= 10.0 m` clearance from the spline), biasing `~68%` into the upper/lateral forward hemisphere (`theta ∈ [-18°, 198°]`) and `~32%` into the lower hemisphere so belts feel richly populated around the viewer without leaving empty voids below.
  - Raise `ASTEROID_CAPACITY = 768` in `scene.ts` (single `InstancedMesh` = **1 draw call** for all near rocks, lava, and ice!).
- **Per-Instance `aAstMeta` Attribute (Stride 4, Zero-Copy Transferable):**
  - Add `asteroids.meta: Float32Array` (`[seedOff, variantRoll, mineralTint, crackFreq]`) to `SolarLoomSegment.asteroids` and `SolarLoomFarSegment.asteroids`.
  - `variantRoll ∈ [0, 1)`:
    - Hot thermal regime (`lavaBlend = smoothstep(0.46, 0.64, uStarHeat)`): instances with `variantRoll >= 0.52` (`~48%`) ignite glowing molten lava veins; `0` ice asteroids appear.
    - Cool thermal regime (`iceBlend = 1.0 - smoothstep(0.28, 0.44, uStarHeat)`): instances with `variantRoll < 0.48` (`~48%`) transform into frosted, cratered glacial blue-white ice asteroids; `0` lava veins appear.
    - Remaining stones across every regime render varied dark mineral rock types (`mineralTint` shifting across charcoal basalt, dark iron-oxide, cool slate, and obsidian).
- **Single-Pass Tri-Regime 3D Procedural Fragment Shader (`ASTEROID_FRAG`):**
  - Samples existing `64³` `Data3DTexture` (`tNoise`, `0` extra VRAM, `0` UV seams) in rotated object space (`vObjPos * crackFreq + seedVec`):
    - **Lava plates & veins:** domain-warped Worley channel (`tNoise.g`) forms dark jagged volcanic plates separated by bright molten fissures (`vein = smoothstep(0.56, 0.88, 1.0 - warpedWorley)`) with HDR emissive gradient deep crimson → bright molten orange → yellow-white core (`> 2.2` triggering Stage 4 Bloom naturally), enhanced below `380 m` by `dFdx/dFdy` height-derivative plate bevels.
    - **Glacial ice rocks:** frosty blue-white albedo (`#88bce8` → `#e8f6ff`), deep slate-blue crater cavities (`#142a48`) sculpted from `tNoise.g` + fine micro-crater `tNoise.b`, crisp specular highlights (`pow(ndoth, 56)`), cyan-white glacial Fresnel rim, and `dFdx/dFdy` crater-lip relief below `380 m`.
    - **Distance shader LOD:** beyond `380 m`, attenuates `dFdx/dFdy` to zero and falls back to 1 coarse `tNoise` lookup to protect mobile 60 FPS even with `~3×` more rocks.

### Rationale
- Reuses `tNoise` (`0` extra VRAM, `0` boot bake time) and keeps **1 draw call** for all near asteroids.
- Strictly obeys the user's non-negotiable rule not to alter asteroid shape or size while achieving high visual fidelity for volcanic lava plates and cratered glacial ice.
- Smooth `uStarHeat` ramps guarantee zero harsh popping if thermal state shifts across a belt while strictly separating lava (`> 0.46`) from ice (`< 0.44`) so neither contradicts the active thermal regime (`FR-010`).

### Alternatives Considered
- **3 separate `InstancedMesh`es + 2D triplanar procedural textures (`512×512`)**: Triples draw calls, triples texture taps per fragment (XY/YZ/XZ projections), adds `~2 MiB` VRAM + boot latency, and freezes rock type at segment generation time instead of reacting smoothly to `uStarHeat`.

---

## R6. Luminous Dual-Mode Ice Meteor & Blazing Fireball in Pre-Bloom `worldScene` (`FR-011`, `FR-012`, `FR-013`)

### Decision
1. **Selective Top-2 Retention & Oblique Cross-Sky Trajectory (`analysis.ts`):**
   - Preserve `ionic-comet` as one of the 4 candidates competing for top-2 `macroEvents` (per Clarification Session Q1 = Option A).
   - Redesign `evaluateCometFlyby()` so the meteor sweeps **obliquely across the upper-lateral forward sky** at `360–560 m` from the camera (strict track clearance `>= 240 m`), orienting `tailDir` along the **normalized reverse flight velocity** (with a subtle orbital curve vector `dustCurve` orthogonal to `tailDir`) so the angle between `tailDir` and the camera sightline stays **`45°–85°`** — never pointing head-on at the camera!
   - Update `COMET_MIN_CLEARANCE_M` to `240.0` (safely outside all track structures, spires, and rings while delivering dramatic visual scale and crisp tail parallax).
2. **Move Entire 4-Part Meteor Assembly Into `worldScene` (`sceneTarget`, Stage 1b Pre-Bloom) & Remove From `nebulaScene`:**
   - **Part 1 — Dual-Mode Sculpted Nucleus (`cometCoreMesh`, scaled ~`0.78×` of `buildCometCoreGeometry` ≈ `20 m` radius, opaque, `depthWrite: true, depthTest: true`):**
     - Receives `uStarHeat`, `uTime`, `uTailDir` so the leading bow face (`dot(n, -uTailDir)`) glows intensely from atmospheric/plasma heating (fixing the dark backlit silhouette and eliminating the Worley polka-dot `ventMask` bug!).
     - Smooth thermal morph `fireMix = smoothstep(0.36, 0.64, uStarHeat)`: frosted luminous blue-white glacial rock (`HDR 1.8–2.8`) ↔ blazing incandescent white-yellow/orange fireball (`HDR 2.6–4.0`).
   - **Part 2 — Ray-Space Head Halo / Coma (`cometHaloMesh`, 2-tri camera-facing quad, `ADDITIVE_PRESERVE_ALPHA`, `depthWrite: false, depthTest: true`):**
     - Soft radial coma with leading bow-shock compression wrapping the nucleus seamlessly into the tail root (`HDR 1.6–2.8` feeding native Bloom).
   - **Part 3 — 3 Nested Coaxial Parabolic 3D Tail Shells (`cometTailMesh`, 1 merged `BufferGeometry`, `560 m` length, `ADDITIVE_PRESERVE_ALPHA`, `depthWrite: false, depthTest: true`, `side: THREE.DoubleSide`):**
     - Three coaxial gently curved open parabolic shells (inner core jet, turbulent filament sheath, wide outer gossamer mist) oriented along `tailDir` + subtle curve along `dustCurve`.
     - Fragment shader applies **Fresnel edge softening `pow(abs(dot(n, v)), 1.65)`** (zero hard cone edges from any angle or `360°` corkscrew roll!) + animated high-speed `tNoise` 3D filaments flowing backward along the tail + near-axial viewing compensation.
     - Cool Ice palette: white core `(2.6, 2.8, 3.2)` → electric-blue/cyan filaments `(0.22, 0.80, 1.45)` → cool blue-violet outer mist `(0.38, 0.36, 0.95)`.
     - Hot Fireball palette: white-yellow core `(3.4, 2.9, 1.5)` → fiery orange tongues `(2.1, 0.55, 0.08)` → crimson-red outer wisps `(1.15, 0.12, 0.05)`.
   - **Part 4 — Streaming Spark/Ember Wake (`cometDebrisPoints`, `256` particles, `ADDITIVE_PRESERVE_ALPHA`, `depthWrite: false, depthTest: true`):**
     - Distributed statelessly inside the trailing tail cone via `fract(seed + uTime * spd)`, shifting smoothly from icy blue-white sparks to glowing orange-red embers with `uStarHeat`.
   - Zero changes needed in `SolarPost` (`post.ts`)! Because all 4 layers draw into `sceneTarget` with `ADDITIVE_PRESERVE_ALPHA` (leaving `dstAlpha` intact), Stage 4 Bloom picks up the entire meteor natively at full resolution with exact hardware depth occlusion behind foreground track/rings/asteroids and `< 0.25 ms` GPU cost.

### Rationale
- Fixes all 6 root-cause failures simultaneously (head-on `ionDir`, `+475 m` AABB mismatch, 10-step raymarch undersampling, Stage 2 Bloom exclusion, backlit polka-dot core, and missing thermal duality).
- Delivers full-resolution luminous filament crispness + HDR Bloom + hardware Z-buffer occlusion at a fraction of volumetric raymarch GPU cost (ideal for 60 FPS mobile).

### Alternatives Considered
- **Fixed 32-step OBB raymarcher + new pre-bloom volumetric target in `SolarPost`**: Adds heavy mobile fragment cost (`32` `sampler3D` taps/pixel), requires an extra `WebGLRenderTarget` and composition pass in `SolarPost`, and produces softer `1/2`-res tail filaments.
- **200+ instanced billboard sprites along a spline**: High alpha overdraw on mobile GPUs and risks looking like discrete puffs instead of smooth glowing filaments.

---

## R7. Continuous 3–4 Background Galaxies, Ray-Space 3D Inclination (`±45°`) & Guaranteed Scale Tiers (`FR-014`, `FR-015`, `FR-016`)

### Decision
1. **Fix critical vector-aliasing bug in `src/scenarios/solar-loom/scene.ts:1700`:**
   - Add dedicated scratch vector `private readonly tmpVecD = new THREE.Vector3();` and pass `this.tmpVecD` as `scratchBack` to `buildCelestialBasis(...)` (never reusing `this.tmpVecB` for both `outRight` and `scratchBack`).
2. **Upgrade `GALAXY_VERT` & `GALAXY_FRAG` to Celestial Ray-Space 3D Evaluation:**
   - Pass `vWorldDir = wp.xyz - cameraPosition` and per-slot basis uniforms `uGalDir`, `uGalRight`, `uGalUp`, `uGalRadiusRad`, `uTiltRad ∈ [18°, 45°]`, `uOrientation ∈ [0, 2π)`.
   - Evaluate exact celestial angular coordinates around `uGalDir` (identical proven pattern as `STAR_UNIFIED_FRAG` and `BH_QUAD_FRAG`), making every galaxy **100% immune to rectilinear edge-stretching even in viewport corners at `136°` climax FOV**!
   - Separate the **3D tilted spiral disk** (`diskP = vec2(pr.x, pr.y / cos(uTiltRad))`, strictly `<= 45°` → `1/cos <= 1.414` + subtle dust-lane depth tilt) from a **3D oblate/spherical central bulge** (`bulgeR = length(vec2(pr.x, pr.y / mix(1.0, cos(uTiltRad), 0.30)))`), completely eliminating the paper-thin silhouette.
   - Size the tangent quad generously (`1.32×` of `tan(currentAngRad)`) so angular projection never clips at quad edges.
3. **4 Staggered Continuous Virtual-Depth Lanes + Stratified Scale Tiers (`analysis.ts`):**
   - Expand `GALAXY_POOL_SIZE` from `3` to **`6`** in `scene.ts` (4 simultaneously visible lanes + up to 2 smooth entry/exit handoff overlaps).
   - Model 4 continuous lanes (`lane = 0..3`) with staggered phase offsets `{0.00, 0.25, 0.50, 0.75}` and cycle durations `~30–44 s` (large tier slightly slower for monumental parallax; scaled proportionally for `< 30 s` tracks, with negative cycle-0 `startS` so **3–4 galaxies are already visible from `t = 0.0 s`**!).
   - **Guaranteed Scale Hierarchy (prior average `7.5°` radius = new minimum `1.00×`):**
     - Lane 0 (`small`): cruising radius **`7.5°–8.1°`** (`1.00×–1.08×`)
     - Lane 1 (`small-plus`): cruising radius **`8.0°–8.7°`** (`1.07×–1.16×`)
     - Lane 2 (`medium`): cruising radius **`9.75°–10.2°`** (`1.30×–1.36×`, **+30%!**)
     - Lane 3 (`large`): cruising radius **`12.0°–12.45°`** (`1.60×–1.66×`, **+60%!**)
     - At each cycle, deterministically permute the 4 sky quadrants (`UL, UR, ML, MR`) across the 4 lanes via `deriveSeed(worldSeed, 'galaxy-quad', cycleIdx)` so the large (`+60%`) and medium (`+30%`) galaxies rotate naturally across the entire sky over the course of a song while **always guaranteeing >= 1 medium and >= 1 large visible simultaneously**!
   - **Virtual 3D Perspective Approach & Exit (`resolveGalaxyState(spec, trackTime)`):**
     - Each galaxy spec holds a fixed celestial anchor frame `(anchorFwd, anchorRight, anchorUp)` — anchored on `normalize(mix(starDir, F(tMid), 0.70))` via pure `buildGalaxyScheduleForPath(analysis, path, worldSeed)` so galaxies remain **100% physically fixed against the starfield** while staying framed in the viewer's forward sky even during wide `±45°` sweeping track turns!
     - Virtual depth `vz(prog)` advances smoothly from `zFar = 4.0` down to `zExit = 0.36`, yielding `dir(prog) = normalize(anchorRight * vx + anchorUp * vy + anchorFwd * vz(prog))` and true `1/z` perspective angular radius `alpha(prog) = atan(rVirtual / hypot(vx, vy, vz(prog)))` (smooth fade-in `3.0 s` while small & distant; smooth fade-out as it sweeps past the outer screen edges while the next cycle of that lane has already emerged small in the distance!).
   - **Clearance Validation:** Validate 7 trajectory points `prog ∈ [0, 1]` against `starDir` (`>= 24° + extraRadius`), active `bhFlyby.approachDir` (`>= 28°`), and concurrent lanes.

### Rationale
- Eliminates both the matrix-aliasing corruption bug and `62°` over-flattening while protecting galaxy silhouettes under `136°` climax FOV.
- Virtual-depth `1/z` progression inside `celestialScene` gives the exact cinematic feel of distant emergence, steady approach, and edge exit/replacement without degrading Z-buffer precision (`worldScene` depth remains untouched).
- Path-aware fixed celestial anchor ensures wide sweeping curves (R1) never turn the viewer away into an empty sky void.

### Alternatives Considered
- **3D tilted `mesh.quaternion` in world/celestial space**: Camera oblique angle near screen edges adds onto the mesh tilt (`45° + 35° = 80°`), re-creating paper-thin galaxies at high FOV.
- **Physical 3D galaxies inside `worldScene`**: Requires pushing `camera.far >= 20,000 m`, severely degrading Z-buffer precision and causing highway/ring Z-fighting.

---

## Summary of Zero-Clarification Technical Readiness

| Topic | Resolved? | Shared Infra Touched? | New Dependencies? | Scenario Version Impact |
| --- | --- | --- | --- | --- |
| R1 Sweeping Track & ≥50% Star Framing (`1.58` ref) | Yes | No | None | `version: 4 → 5` |
| R2 Amplified Climax FOV (`~134–136°` real, `139°` max) | Yes | No | None | `version: 4 → 5` |
| R3 Native `farField` LOD + Complementary IGN Dissolve | Yes | No (uses existing `farField`) | None | `version: 4 → 5` |
| R4 Exclusive Alternating Corridor Zones (`10–15 s`) | Yes | No | None | `version: 4 → 5` |
| R5 Dense Lava/Ice Asteroids (Exact Geometry Preserved) | Yes | No | None | `version: 4 → 5` |
| R6 Dual-Mode Ice Meteor / Fireball in `worldScene` | Yes | No (`post.ts` untouched) | None | `version: 4 → 5` |
| R7 3–4 Ray-Space 3D Galaxies + Virtual-Depth Tiers | Yes | No | None | `version: 4 → 5` |
