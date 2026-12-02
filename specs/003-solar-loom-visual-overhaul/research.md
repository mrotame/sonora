# Phase 0 Technical Research: The Solar Loom v2 Overhaul

**Feature**: `003-solar-loom-visual-overhaul` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

This document resolves all technical unknowns for bringing **The Solar Loom** (`solar-loom` v2) to full visual parity with the 7 reference images in `docs/briefs/` while honoring Sonora's `60 FPS @ 1080p` target on everyday desktop and mobile GPUs and keeping Three.js `0.187.0` / WebGL 2 / GLSL ES 3.00 usage version-verified.

---

## R-01 — Shared Camera 3D Orientation, Scene Attachment & Telemetry Fix

* **Decision**:
  1. Extend `TrackPath` (`src/scenarios/types.ts`) with optional `poseAt?(t: number): PathPose` (`x, y, z, fx, fy, fz, ux, uy, uz, roll`). In `Experience.updateCamera()`, when `poseAt` is defined, compute `camera.position = pose.pos + pose.up * eyeHeight`, construct an orthonormal basis matrix from `(R = normalize(F × U), U, -F)`, convert to pre-allocated `baseQuat`, and compose local free-look (`camera.quaternion = baseQuat * localLookQuat`, `YXZ` order with `pitch` and `-yaw`). When `poseAt` is absent, run the existing straight-line path verbatim.
  2. Extend `ScenarioScene` with optional `attach?(ctx: ScenarioSceneContext)` (`timeline`, `worldSeed`, `path`) invoked once in `Experience` constructor before `prepare()`.
  3. Extend `TimelineData` (`src/audio/intelligence/timeline.ts`) with optional `peakEnergyRms?: number` and `spectralCentroidHz?: number`, computed inside the existing FFT loop in `src/audio/analysis/analyze.ts` and forwarded in `src/world/generation/world.worker.ts`.
  4. In `Experience`, set `this.renderer.info.autoReset = false` and call `this.renderer.info.reset()` once at the start of `draw()` so multi-pass scenarios (`VoxelPost`, `SolarPost`) report truthful cumulative per-frame draw calls and triangles in `#stats`.
* **Rationale**: Directly fixes the 9 failing `npm run typecheck` errors, the camera drifting off the curving 3D track, the frozen blue state (`this.analysis === null`), missing macro-events, and the misleading `1 draws | 0k tris` readout — with zero runtime overhead and 100% backward compatibility for `synthwave` and `voxel-dreamscape`.
* **Alternatives Considered**:
  * *Rotating the world around a static `-Z` camera*: Rejected because it breaks world-space segment streaming, instanced matrices, and clean 3D reflection/parallax semantics.
  * *Adding a full 100 Hz `spectralCentroid` `Float32Array` track*: Unnecessary for current thermal class/warmth weighting when a single energy-weighted global `spectralCentroidHz` scalar (plus `peakEnergyRms`) solves the problem with zero extra memory transfer and zero Worker buffer overhead.

---

## R-02 — Precomputed 64³ Periodic 3D Noise Volume (`noiseVolume.ts`) for Modest GPUs

* **Decision**: Add a pure, deterministic, Three.js-free module `src/scenarios/solar-loom/noiseVolume.ts` generating a periodic `64×64×64` RGBA `Uint8Array` (`1.0 MiB`, `< 45 ms` one-time CPU build using deterministic integer hashes, zero `Math.random()`) uploaded once in `SolarLoomScene` as a `THREE.Data3DTexture` (`THREE.RGBAFormat`, `THREE.UnsignedByteType`, `THREE.LinearFilter`, `THREE.RepeatWrapping`, `unpackAlignment = 1`, verified directly against `src/scenarios/voxel/post.ts` under Three.js `0.187.0`).
  * **Channel R**: Billowy Perlin-Worley cloud density (`4+8+16` gradient octaves eroded by inverted cellular billows) — drives cosmic nebula clouds and 3D canyon pillars.
  * **Channel G**: Sharp cellular Worley/convective ridge pattern (`8+16` octaves) — drives solar photosphere granulation, comet plasma filaments, and black hole accretion spirals.
  * **Channel B**: High-frequency turbulence detail (`16+32`) — drives solar limb prominences, rock micro-roughness, and nebula edge erosion.
  * **Channel A**: Coarse dark-dust clumping (`4+8` soft blobs) — drives light-absorbing nebula cores so clouds have authentic dark silhouettes instead of uniform bright glow.
* **Rationale**: Alpha v1's `SKY_DOME_FRAG` ran `5 × fbm3` = **15 full 3D Simplex noise evaluations per pixel at full resolution**, consuming heavy ALU budget while producing flat, pool-caustic-like fog. Replacing per-pixel Simplex chains with 3–4 hardware-trilinear `texture(tNoise, p)` fetches cuts sky fragment cost by ~6× on integrated/mobile GPUs while producing far richer organic billows, convective solar cells, and turbulent filaments.
* **Alternatives Considered**:
  * *Keeping per-pixel 3D Simplex noise*: Rejected — too slow on modest GPUs/mobile and visually flat without Worley/cellular billow shaping.
  * *128³ 3D texture (`8 MiB`)*: Rejected — 8× slower CPU startup and 8× VRAM with negligible visual benefit over `64³` when combined with domain warping.

---

## R-03 — High-Contrast Velvet Cosmos & Real-Occlusion 1/4-Res Crepuscular God-Rays

* **Decision**:
  1. **Alpha-Channel Occlusion Convention**: `SKY_DOME_FRAG` and `STAR_CORE_FRAG` (and additive prominence/tail shaders) write `alpha = 0.0` (unoccluded sky / light source), while opaque/solid world geometry (track rails/keel, mega-rings, obsidian tori, vertical megastructure pillars, rocky asteroids, crystal shards, black hole shadow) writes `alpha = 1.0` (with translucent glass deck writing partial occlusion `alpha ~ 0.45–0.75`).
  2. **1/4-Resolution Occluded Shaft Pass (`SHAFT_FRAG`)**: Replace alpha v1's unoccluded `sin(ang * 14.0)` radial pinwheel in `post.ts` with a `24`-step screen-space radial occlusion march toward `uSunUv` using stateless IGN pixel jitter (same proven WebGL 2 pattern as `src/scenarios/voxel/post.ts`), sampling `1.0 - clamp(texture(tScene, uv).a, 0.0, 1.0)`. Modulate lightly with soft low-frequency polar break-up so shafts look organic and fade smoothly off-screen or when the star is behind the camera.
  3. **Deep Velvet-Black Space (`45%–60%` clean void)**: Lower `baseVoid` to near-black linear (`0.001..0.004`), remove the full-screen `hgWide` milky wash, apply high-contrast nebula coverage masking (`smoothstep(0.38, 0.85, ...)`), multiply cloud interiors by dark dust absorption (`tNoise.a`), and pair 2 complementary nebula hues per thermal regime (Indigo+Violet in Blue; Emerald-Teal+Golden-Amber in Gold; Deep Crimson+Ember in Red Giant).
  4. **Selective 4-Level Bloom & Subtle Anamorphic Flare**: Upgrade bloom chain to `4` mip levels (`1/2 → 1/4 → 1/8 → 1/16`) with crisp threshold `smoothstep(1.1, 2.4, lum)` so only genuinely emissive rails, mega-ring linings, electric arcs, comet core, and star rim bloom; add a 4-line horizontal anamorphic star streak in `FINAL_FRAG` weighted toward calm/canyon regimes.
* **Rationale**: Completely eliminates the #1 visual defect in `shot_01` (sunburst stripes painted on top of the foreground track) and `shot_01`–`shot_06` (milky blue screen wash), while running at `< 0.5 ms` on modest GPUs thanks to 1/4-resolution marching (`480×270` at 1080p).
* **Alternatives Considered**:
  * *Full depth-buffer volumetric raymarching*: Rejected — expensive on mobile/integrated GPUs and unnecessary when alpha-channel sky/geometry occlusion already handles both opaque silhouettes and translucent glass cleanly.

---

## R-04 — Legible Convective Living Star & Single-Quad Limb Prominences

* **Decision**:
  1. **Calibrated Photosphere HDR Range**: Keep mean photosphere surface luminance in `[0.85, 1.55]` linear (well below ACES white saturation), dark convective pores in `[0.25, 0.45]`, and incandescent convective ridges/active regions in `[2.2, 3.4]` HDR, sampled via 2 domain-warped `tNoise` (`G`, `B`) lookups rotating smoothly in `uTime`.
  2. **Single-Quad Solar Prominence Billboard (`2` triangles)**: Replace the 3 thin `STAR_ARCS` ribbons with a camera-aligned quad (`PlaneGeometry(1, 1)` scaled to `3.1×` star radius) drawn directly around the star sphere in the Celestial Pass (`depthTest = false`, additive blending). Its fragment shader maps polar coordinates `(r, atan(y, x))` into `tNoise.gb` to sculpt asymmetric boiling solar flare loops, radial plumes, and glowing rim corona wrapping all 360° around the stellar edge.
  3. **Regime-Driven Angular Scale**: Compact `6°–9°` apparent diameter in calm/blue passages, `16°–20°` in golden cruise/buildup, and `26°–34°` in crimson red-giant climaxes.
* **Rationale**: Solves the flat white clipped circle completely while using only `2` extra triangles for rich 360° solar prominences matching Refs 2, 4, 5, and 7.
* **Alternatives Considered**:
  * *3D volumetric shell mesh around the star*: Rejected — higher vertex/overdraw cost and harder to keep crisp plasma edge silhouettes at arbitrary roll angles.

---

## R-05 — Always-Continuous Reflective Glass Track & Analytical Reflections

* **Decision**:
  1. **100% Continuous Track (`ribbonAlpha = 1.0`)**: Remove `1 - ringMode` hiding in `geometry.ts`. The continuous track always runs through the center of mega-ring portals. During peak accelerator climaxes (`climaxSpine ∈ [0, 1]`), a smooth vertex/shader width blend streamlines the deck into a sleek central dual-rail spine (`4.4 m` wide vs `8.0 m` cruise) without ever vanishing.
  2. **19-Vertex Architectural Cross-Section**: Recessed translucent reflective glass center (`|x| <= 2.9 m`), elevated glowing dual inner rails (`|x| ∈ [2.95, 3.35]`, `y = 0.20`), taller brushed dark-metallic outer guardrails (`|x| ∈ [3.45, 4.05]`, `y = 0.34`), fine outer accent lip (`|x| = 4.15`), and chamfered lower structural keel (`y = -0.36`). Total `< 1,000` vertices per `120 m` segment (`RIBBON_SAMPLES = 48`).
  3. **Zero-Pass Analytical Glass Reflections**: In `RIBBON_FRAG`, compute `vec3 R = reflect(-V, N)`. Evaluate crisp starlight specular ribbon (`pow(max(dot(R, uStarDir), 0.0), 120.0)` + soft `18.0`) plus one `tNoise` lookup along `R` tinted by the active dual-color nebula palette, weighted by Schlick Fresnel (`F0 = 0.06`, strong at grazing road angles).
  4. **Regime-Blended `fwidth` Surface Artistry**: Smoothly blend by `uStarHeat`:
     * `0.0–0.35` (Cool Blue): symmetric/orthogonal + 45° etched micro-circuit traces via cell-hashed UV segments + subtle glowing circuit nodes (Refs 1, 3).
     * `0.35–0.70` (Golden Cruise/Canyon): diagonal triangular glass-truss lines (`u+v`, `u-v` with `fwidth`) + fine longitudinal golden threads (Refs 2, 6).
     * `0.70–1.00` (Crimson Red Giant): clean smoked translucent glass reflecting fiery red-orange dual rails (Ref 4).
  5. **Spaced Edge Brackets & Track Collar Hoops**: Single shared `InstancedMesh` (`cap 192`) for curved structural edge brackets on curves (Refs 1, 2) and tight metallic collar hoops hugging the track in fiery/high-heat passages (Ref 4).
* **Rationale**: Delivers the exact glossy reflective glass roller-coaster look across all 7 references with **zero SSR / planar reflection passes** and only `1` extra instanced draw call for hardware accents.

---

## R-06 — Monumental Spaced Mega-Ring Portals, Obsidian Tori, Megastructure Spires & 3D Nebula Canyon Pillars

* **Decision**:
  1. **Spaced Portals of `3–5` Heavy Mega-Rings (No 35-Ring "Slinky")**: In `geometry.ts`, place portals at deterministic arc-length intervals (`portalPeriod = 240 m`, each portal containing `3–5` rings spaced `32 m` apart along the curve; during active `climaxSpans`, allow `5` rings at `28 m` spacing). Rebuild `buildMegaRingGeometry()` with **48 smooth radial segments**, heavy beveled profile (`innerR = 10.5 m` >> `6.0 m` eye clearance, `outerR = 13.8 m`, `depth = 2.6 m`), **zero external square pegs**, procedural segmented metal panels in fragment shader, and wide inner emissive lining that ignites with irregular high-voltage white-gold plasma lightning arcs (`noise1D(ang, uTime)`) when `uClimax > 0.25`.
  2. **Floating Glossy Obsidian Tori (`InstancedMesh`, cap `48`)**: Smooth thick torus (`TorusGeometry(1.0, 0.28, 16, 36)` scaled `4.5–11 m` radius) placed asymmetrically beside/above curves (`centerOffset >= 16 m + outerR`, strictly clear of the `6.0 m` eye cylinder) during golden/cruise passages, shaded as near-black polished obsidian with strong Fresnel solar reflections (Ref 2).
  3. **Monumental Vertical Megastructure Columns & Spires (`InstancedMesh`, cap `48`)**: Compound dark metallic vertical column + collar rings + stepped monolith spire (`~140` tris/inst, height `160–380 m`) placed laterally `55–160 m` off-axis in conduit/canyon stretches, writing `alpha = 1.0` so they slice dramatically across crepuscular god-rays (Refs 6, 7).
  4. **3D-Parallax Nebula Canyon Pillars (`InstancedMesh`, cap `48`, `2` tris/inst)**: Large semi-billboarded vertical cloud cards (`width 90–180 m`, `height 220–420 m`) flanking `70–240 m` laterally during harmonic/golden stretches and `nebula-rift`. Fragment shader computes 2-tap directional density difference toward `uSunDir` in `tNoise` for dark dust-absorbing cores + glowing emerald/violet/amber sun-lit rims, with smooth distance, edge, and grazing-angle fades (`depthWrite = false`, `alpha = 0.0` so clouds don't hard-mask sky shafts awkwardly or use soft transmittance).
* **Rationale**: Replaces the most criticized visual artifact of alpha v1 ("wire slinky with ship-wheel pegs") with all four architectural depth landmarks from Refs 2, 5, 6, and 7 using only `4` instanced draw calls (`< 24k` triangles total).

---

## R-07 — Backlit Craggy Asteroid Silhouettes, Double-Arch Relativistic Black Hole, Filamentous Comet & Kinetic Starfield

* **Decision**:
  1. **Dual-Pool Asteroid Belt (`G4a` Craggy Rocks + `G4b` Sparkling Ice/Quartz Shards)**:
     * `G4a` (`InstancedMesh`, cap `256`, `IcosahedronGeometry(1, 2)` displaced by multi-frequency ridge/crater displacement = `~320` tris): **completely remove `iceVeins`!** Near-black volcanic/mineral base (`vec3(0.012, 0.011, 0.015)`), micro-roughness via `tNoise.b`, intense thin star-colored backlit rim light, power-law diameter `1.8–50 m` with surface strictly `>= 10.0 m` clear of spline (`rCenter >= 10.0 + radius + margin`).
     * `G4b` (`InstancedMesh`, cap `160`, sharp faceted elongated crystal polyhedron = `~48` tris): bright cool-white/specular translucent-look crystal fragments populating outer belt fringes (Refs 2, 4).
  2. **Relativistic Double-Arch Black Hole (`G5` — Single Analytical Billboard Quad, `2` tris!)**:
     * Replace `SphereGeometry + RingGeometry` with a single camera-aligned Celestial Pass quad (`renderOrder = -85`, `depthTest = false`) evaluating a closed-form gravitational-lensing projection:
       - Pitch-black shadow (`r < 1.0`, `alpha = 1.0` to occlude light behind it) + razor-thin bright Einstein photon ring (`exp(-pow((r - 1.02)/0.025, 2.0))`).
       - Tilted equatorial accretion disk crossing in front of the shadow (`tNoise.g` Keplerian spirals + hot white-gold approaching → fiery orange-rust receding Doppler gradient).
       - **Upper & lower gravitationally lensed halo arches** folding the back side of the disk over and under the shadow (`r_arch` mapped continuously around `r ∈ [1.02, 2.35]`), faithfully matching Ref 5 in `< 0.25 ms` without raymarching loops!
     * Keep viewport-safe background Schwarzschild deflection in `FINAL_FRAG`.
  3. **Monumental Filamentous Ionic Comet (`G6`)**:
     * Bright incandescent displaced core (`radius 42 m`, blazing cyan-white rocky ice crust + additive coma quad) + 3 curved crossed fan ribbons (`2,200 m` long) sampling `tNoise.gb` stretched along `uTime` with multi-layer chromatic gradient: white-cyan core → turbulent turquoise streaks → wispy violet-magenta outer fringes (Ref 1).
  4. **Faceted Foreground Crystals (`G7`) + Climax Peripheral Speed Streaks (`G7b`)**:
     * In `DUST_FRAG`, 15% of particles (`vSeed > 0.85`) render a crisp rotated diamond/pentagon crystal SDF inside `gl_PointCoord` (zero extra draw calls!) while 85% render luminous stardust motes.
     * Add `G7b` (`THREE.LineSegments`, `200` radial 3D streak segments = `1` draw call, `400` vertices) wrapping in a peripheral cylindrical shell (`r = 10–35 m` around camera forward) that smoothly fades in and elongates above `170 km/h` and during climaxes (Ref 5) — zero tunnel enclosure!
* **Rationale**: Closes every single remaining visual mismatch from the micro-audit while staying ultra-lightweight (`~4` draw calls for all macro landmarks + particles combined).

---

## R-08 — Mobile/Modest-GPU Safeguards & Adaptive MSAA

* **Decision**:
  * In `SolarPost.resize()`, use `samples: dpr <= 1.25 ? 4 : 0` on `sceneTarget` (high-DPR mobile screens `>= 2×` already get hardware supersampling and avoid costly mobile MSAA resolve stalls on `RGBA16F`).
  * Keep automatic `EXT_color_buffer_float` / `EXT_color_buffer_half_float` detection falling back cleanly to `THREE.UnsignedByteType` with scaled exposure so standard-precision GPUs never crash or clip black.
  * Keep total frame draw calls `<= 32` (`~24–29` worst-case) and triangles `<= 80,000` (`~55k–70k` typical peak), with zero per-frame JS object allocations.
* **Rationale**: Directly fulfills the user's explicit constraint ("não queremos que só um PC com uma RTX 5090 rode o cenario") and Constitution's `60 FPS @ 1080p` desktop + mobile target.
