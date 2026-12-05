# Phase 0 Research: The Solar Loom — Smooth Cratered Asteroids, Beat-Synced Tunnel Discs & Persistent Realistic Galaxies (v7)

**Feature**: `specs/007-solar-loom-realism-rhythm/spec.md`  
**Date**: 2026-12-03  
**Runtime Baseline**: TypeScript `7.0.2`, `three@0.187.0`, WebGL 2, GLSL ES 3.00, Node.js `>= 24`

---

## R1. `Data3DTexture` Mipmap Generation in `three@0.187.0` (WebGL 2)

- **Decision**: Enable hardware 3D mipmaps on `SolarLoomScene.noiseTex` (`64×64×64` periodic RGBA8 `THREE.Data3DTexture`) by setting `noiseTex.generateMipmaps = true` and `noiseTex.minFilter = THREE.LinearMipmapLinearFilter` (keeping `magFilter = THREE.LinearFilter` and `RepeatWrapping` on `S/T/R`).
- **Rationale**:
  - Verified directly against installed `node_modules/three/build/three.module.js` (`three@0.187.0`):
    - `getMipLevels(texture, image)` returns `Math.log2(Math.max(width, height)) + 1 = 7` when `texture.generateMipmaps === true` (`64 → 32 → 16 → 8 → 4 → 2 → 1`).
    - In the `texture.isData3DTexture` upload branch, `state.texStorage3D(_gl.TEXTURE_3D, levels, glInternalFormat, 64, 64, 64)` allocates the full immutable 3D mip pyramid, `state.texSubImage3D(_gl.TEXTURE_3D, 0, ...)` uploads level 0, and `generateMipmap(_gl.TEXTURE_3D)` generates all 6 downsampled levels once on GPU upload (`THREE.RGBAFormat` + `THREE.UnsignedByteType` maps to `RGBA8`, which is guaranteed texture-filterable and color-renderable in WebGL 2.0 §3.7.7).
  - VRAM overhead for a 3D mipmap chain is `1/7 ≈ +14.3%` (`~0.14 MiB` over the existing `1.0 MiB` volume) with zero CPU cost and automatic hardware trilinear filtering across both asteroids (`ASTEROID_FRAG`) and small/distant galaxies (`GALAXY_FRAG`).
  - Shaders sampling `tNoise` inside raymarch loops (`VOLUMETRIC_NEBULA_FRAG`, `NEBULA_BAKE_FRAG`, etc.) remain safe because `textureLod(tNoise, ..., 0.0)` or uniform loop steps avoid divergent derivative artifacts.
- **Alternatives Considered**:
  - *Keep `LinearFilter` without mipmaps and manually blur in GLSL*: Increases fragment cost per asteroid/galaxy pixel and still aliases at oblique grazing angles.
  - *Upscale the 3D noise volume to `128³`*: Multiplies VRAM `8×` (`8 MiB`) and CPU generation time `8×` at startup without solving minification aliasing.

---

## R2. Analytical Object-Space Crater Gradients & Zero-Grain Asteroid Shading

- **Decision**: Replace screen-space Mikkelsen height derivatives (`perturbCraterNormal` using `dFdx`/`dFdy` on `vWorldPos`) in `ASTEROID_FRAG` with an **exact analytical object-space spherical crater gradient (`evalCratersAnalytical`)** using strictly `C¹`-smooth bowl and rim profiles, transformed via a unit-scale-normalized normal matrix (`mat3 vObjToWorldN`) passed from `ASTEROID_VERT`. Pair this with:
  1. Tangent-projected, distance-attenuated smooth micro-bump (using mipmapped `tNoise`) dampened smoothly toward silhouettes (`smoothstep(0.05, 0.35, dot(baseN, v))`).
  2. Continuous visible-hemisphere normal projection (`if (nv < 0.06) n = normalize(n + v * (0.06 - nv));`) replacing the discontinuous binary snap (`if (dot(n, v) < 0.0) n = baseN;`).
  3. Geometric shadow-terminator gating (`geoSunGate = smoothstep(-0.10, 0.22, dot(baseN, l))`) on specular and Fresnel highlights across rock, fire, and glacial ice (all 3 tiers: `< 380 m`, `>= 380 m` LOD, and `FAR_ASTEROID_FRAG`).
  4. Zero `discard` before any remaining screen-space derivatives (`facetN` in `ASTEROID_FRAG` / `FAR_ASTEROID_FRAG` evaluated at the top of `main()` before any `if (...) discard;`, and analytical lava crack bevel replacing `dFdx(worley)`).
- **Rationale**:
  - Screen-space `dFdx(craterH)` over `vWorldPos` (in world meters) scaled normal perturbation by `1/R`, exploding `6×–30×` on `1.8–4.0 m` rocks and producing `2×2` pixel quad blocks.
  - Injecting 8-bit `64³` `nTex.r` into `angDist` before a `C⁰` bowl kink (`u = 0.82`) caused `dFdx(craterH)` to differentiate voxel quantization steps into bright `2×2` dot rings around ice craters.
  - The binary `dot(n, v) < 0` snap flipped adjacent silhouette pixels between `rim ≈ 0.96` and `baseN` (pitch black), causing salt-and-pepper checkerboarding; checking perturbed `ndotlIce` instead of geometric `dot(baseN, l)` allowed exploded normals on the shadow side to fire `pow(..., 72.0)` specular white dots.
  - Analytical spherical derivatives use exact unit-sphere tangent vectors `tangOut = normalize(objDir - cDir * dot(objDir, cDir))` and `C¹` bowl `s² = (1 - (u/0.86)²)²` (zero slope at `u = 0` and `u = 0.86`) plus smoothly windowed Gaussian rim derivatives. Normalizing the column lengths of `vObjToWorldN` makes crater wall slope `100%` scale-invariant from `1.8 m` to `32.0 m` with equal or lower GPU cost (`0` extra texture lookups, `0` screen-space height derivatives).
- **Alternatives Considered**:
  - *Keep Mikkelsen `dFdx`/`dFdy` on `vObjPos` instead of `vWorldPos`*: Fixes `1/R` explosion, but WebGL 2 `dFdx`/`dFdy` still executes on `2×2` pixel quads and leaks blocky artifacts on small/grazing triangles.
  - *Tangent-space finite differences (3× `evalCraters` calls per fragment)*: Triples crater loop arithmetic (`30` iterations per fragment) and hurts mobile `60 FPS` headroom.
  - *Pre-baked normal cubemap or high-subdivision mesh (`1,280+` tris)*: Cubemap forces all `768` asteroids to share one crater layout (losing per-rock `seedOff` uniqueness); `1,280` tris × `768` instances approaches `1M` triangles.

---

## R3. Scenario-Isolated Bass-Beat Tracking & Exact 3D Curved-Highway Frustum-Exit Tunnel Solver

- **Decision**:
  1. Extend `src/scenarios/solar-loom/beats.ts` with a scenario-isolated `detectSolarLoomBassBeats(timeline)` function (WeakMap-memoized per `Timeline`, zero imports from `voxel/` or `synthwave/`) tracking positive bass onsets (`max(0, bass[i] - bass[i - 1])`) across `[60..180] BPM` with Ellis dynamic programming (`tightness = 100`), automatically falling back to `detectSolarLoomBeats(timeline)` when low-end pulse is weak.
  2. Replace `computePortalIntervals()` fixed-meter portal placement (`28/31 m`, `3–5` rings) with `computeTunnelRingPlacements(analysis, path, worldSeed)` (WeakMap-memoized per `TrackPath` so near and far segments share exact matrices):
     - For each candidate bass beat `t_b` inside a `ZONE_RINGS` span, solve by 16-iteration continuous bisection the exact arc-length `d_ring` where the 3D chamfered mega-ring (`R_in = 10.5 m`, `R_out = 11.85 m`, axial depth `±0.80 m`, oriented on the curved Bishop Frame `poseAt(path.timeAt(d_ring))`, centered at eye height `+2.0 m`) exits the reference `16:9` viewing frustum (`poseAt(t)`, `fovAt(t)`, near `0.5 m`) at `t_b + TUNNEL_EXIT_LEAD_S` (`0.095 s`).
     - Enforce `TUNNEL_MIN_SPACING_M = 16.0 m` (automatically stepping to every 2nd/3rd beat at slow speeds or fast tempos) and fill gaps `> TUNNEL_MAX_SPACING_M = 52.0 m` (including beatless spans) evenly at `~28 m`.
  3. Retire `G2b` fixed-`20 m` collar hoops inside `ZONE_RINGS` (keep curved deck-edge brackets `kind = 0` only), raise `RING_CAPACITY` (`96 → 192`) and `FAR_RING_CAPACITY` (`160 → 320`), keep `RING_FRAG` / `FAR_RING_FRAG` steadily always-lit with calm distant glow (zero beat strobing per User Clarification Q4=A), and maintain floating off-track ring (`G3b`) radial clearance outside the continuous `11.85 m` tunnel envelope.
- **Rationale**:
  - A mega-ring with `R_in = 10.5 m` exits a `70°` FOV frame `~15 m` (`0.54 s`) before its center crosses the camera eye, shrinking to `~2.1–4.2 m` (`0.03–0.06 s`) at `136°` climax FOV — and curves/rolls shift the exit point asymmetrically in 3D. Exact 3D frustum bisection against the curved `TrackPath` solves all three factors (`60–240 km/h`, `62°–139°` FOV, 3D banking/rolls) to `< 4 ms` error (`> 10×` tighter than `SC-001`'s `<= 50 ms` target).
  - Because `d_ring` is continuous (no 1 m voxel grid), every eligible beat lands accurately without quantization misses. WeakMap memoization keeps CPU cost to `~2–5 ms` once per track and guarantees `< 1e-6 m` bit-exact near ↔ far parity.
  - Keeping `detectSolarLoomBassBeats` inside `solar-loom/beats.ts` strictly upholds Constitution Principle IV and the explicit user isolation rule.
- **Alternatives Considered**:
  - *Closed-form straight-line FOV offset (`R_in / tan(fov/2)`)*: Misaligns on banked 3D curves and corkscrew rolls where ring edges sweep out one side earlier than the other.
  - *Rhythmic 4/8-beat portal bursts with gaps*: Rejected by user in Clarification Q1 (selected Option A: continuous bass-beat tunnel, retired collar hoops).
  - *Fixed-meter spacing with beat-flashing glow*: Rejected because physical screen exits remain off-beat, and user confirmed steady always-lit illumination (Q4=A).

---

## R4. Multi-Morphology `PREMULTIPLIED_PRESERVE_ALPHA` Astrophysical Galaxy Shader

- **Decision**: Switch `SolarLoomScene.galaxyMats` from `ADDITIVE_PRESERVE_ALPHA` to the existing `PREMULTIPLIED_PRESERVE_ALPHA` blend mode (`scene.ts:137`, preserving `dstAlpha = 0.0` for solar god-rays), expand `tiltRad` from `18°–45°` to `25°–72°` (User Clarification Q2=A), assign deterministic `morphology: 0 | 1 | 2` (`0 = grand-design`, `1 = barred`, `2 = flocculent`), and rewrite `GALAXY_FRAG` as a 5-layer ray-space astrophysical model using 4–5 mipmapped `tNoise` reads in rotated disk coordinates:
  1. **3D Oblate Bulge (Pop. II) + Optional Central Bar (`morphology == 1`)**: Smooth Sérsic-like warm ivory-golden bulge separated in inclination from the thin disk (`mix(1.0, cosTilt, 0.35)`), with zero spiral coil winding into the center.
  2. **Organically Warped Arms, Spurs & Cloud Texture (Pop. I)**: Open logarithmic pitch (`2.3..3.1` vs old `5.2`), multi-octave domain warp from broad/mid noise, radial arm onset mask (`smoothstep(0.08, 0.26, r)`, `0.24..0.40` for barred), secondary spurs/feathers, and fragmented multi-arm clouds for flocculent galaxies (`morphology == 2`).
  3. **Genuine Absorbing Dark Molecular Dust Lanes**: Filamentous dark charcoal-brown lanes offset to concave inner spiral edges and boosted on the near tilted half of the disk (`sinTilt`), darkening both the galaxy's own light and the background cosmos via premultiplied alpha opacity (`<= 0.94`).
  4. **Disk-Anchored H-II Star-Forming Knots**: High-frequency `nFine.g` rose-magenta knots strictly gated by `diskEnv * smoothstep(0.32, 0.72, arms) * (1.0 - 0.6 * dustMask)` — eliminating floating outer pink blobs permanently.
  5. **Size-Filtered Stellar Granulation & Luminance Scaling**: High-frequency pinpoint stellar texture smoothly attenuated below `uGalRadiusRad = 0.055 rad` (`~3.1°`) so distant `1.5°–3.0°` emerging galaxies stay shimmer-free and crisp below bloom (`1.05`) while closer galaxies reveal rich resolved starlight.
- **Rationale**:
  - Pure additive blending cannot darken the background nebula or carve opaque dust filaments across a luminous golden bulge; `PREMULTIPLIED_PRESERVE_ALPHA` delivers genuine physical light absorption and emission in a single 2-triangle quad with `0` extra VRAM, `0` startup bake cost, and full `139°` FOV ray-space accuracy.
- **Alternatives Considered**:
  - *Startup GPU-baked `512×512` galaxy atlas (`4–6` textures)*: Adds `4–8 MiB` VRAM, startup bake latency, and rigid rotating stamps; live shader gives unique per-galaxy continuous variation at negligible fragment cost.
  - *Hybrid quad + `THREE.Points` stellar clouds*: `gl_PointSize` distorts at `139°` FOV, multiplies draw calls, and complicates foreground dust occlusion.
  - *Keep additive blending and only fix `h2Knots`*: Cannot produce dark absorbing dust lanes.

---

## R5. Persistent Speed-Modulated Counter-Camera Galaxy Journey & Actual-View Pool Selection

- **Decision**:
  1. **Zero-Despawn Trajectory Model (`analysis.ts`)**: Retire timed `offScreenS` / `endS` / `fadeOutS` termination (`endS = Infinity`, `offScreenS = Infinity`). Define a pure, stateless, strictly monotonic highway-speed-modulated clock:
     $$\tau(t) = \begin{cases} t & t < 0 \\ 0.72\,t + 0.28\,\dfrac{\text{path.distanceAt}(t)}{v_{\text{cruise}}} & t \ge 0 \end{cases}$$
     yielding `0.87×` serene speed at `60 km/h`, `1.00×` at `110 km/h` cruise, and `1.33×` gentle surge at `240 km/h` climax while staying `100%` stateless and `O(log N)` at arbitrary `t` (Constitution Principle III).
  2. **Distant Emergence & Majestic Growth (`FR-012`, `FR-013` Q3=A)**: Spawn each new galaxy far ahead (`zFar ∈ [14.0, 22.0]`, lateral radius `r_perp ∈ [2.6, 5.2]`, `nominalApproachS ∈ [45, 70] s`, `zSpeed = zFar / nominalApproachS`) with soft distant `fadeInS = 3.5 s` while tiny (`~1.5°–3.0°` apparent radius). As `vz(t) = zFar - zSpeed * (tau(t) - tauStart)` decreases smoothly past `vz = 0` (`90°` abeam, peak grand scale `~10.5°–19.5°`, capped `<= 22°`) into `vz < 0` indefinitely behind the viewer, `visibility` remains `1.0` forever!
  3. **Staggered `t = 0` Opening & Continuous `3–4` Forward-Visible Replenishment (`FR-014`)**: Pre-stage `3–4` staggered galaxies at `t = 0` across varied depths (1 near/grand, 1 midground, 1–2 distant emerging) so even `< 30 s` tracks open with a rich multi-depth vista. Chronologically replenish whenever forward-visible count drops below `3` (or `< 4` with an imminent forward exit within `8 s`), validating `>= 24°` star clearance, `>= 28°` black-hole clearance, and `>= 1.4 × (rA + rB) + 6°` pairwise separation among simultaneously forward-visible galaxies.
  4. **Actual-View Dynamic Pool Selection (`scene.ts`, `GALAXY_POOL_SIZE = 16`)**: Expand the celestial galaxy quad pool from `8` to `16` (`32` triangles total) and perform zero-allocation pool selection inside `render(renderer, camera)` (with a `path.poseAt` fallback in `update()` for headless tests) using the **live `camera.getWorldDirection()` (which includes user `±65°/+55°/-30°` free-look!)**: include all visible galaxies with `dot(galDir, actualCamFwd) > -0.35`, sort descending by `dot(galDir, actualCamFwd)` into pre-allocated scratch buffers, and render the top `<= 16` quads.
- **Rationale**:
  - Removing `fadeOut` permanently eliminates mid-screen disappearances across mouse free-look, `21:9`/`32:9` ultrawide screens, reversing curves, and sudden FOV drops.
  - Because `vz(t)` depends solely on `(spec, t, path)` and pool selection depends solely on the instantaneous `camera` direction, world state never depends on frame history or past mouse movement (strictly satisfying Constitution Principle III).
  - On a maximum `10 min` track, total scheduled galaxies stay around `~25–45`, so evaluating `resolveGalaxyState` + sorting top `16` costs `< 0.03 ms`/frame with zero GC pressure.
- **Alternatives Considered**:
  - *Expand `offScreenS` cone to cover `±65°` look + `2.4` aspect*: Still spawns galaxies too close (`zFar ≈ 3.8`) in mid-screen and produces an awkward cone (`~140°`) where `endS` becomes redundant.
  - *Runtime visibility lock holding `visibility = 1.0` while in camera frustum*: Violates Constitution Principle III (depends on look history) and freezes galaxies in place when tracked.
  - *Fixed world-space parallax coordinates `(gx, gy, gz)`*: Unpredictable `±80°` yaw / `±72°` pitch highway S-bends can steer completely away from fixed coordinates, making `3–4` forward-visible guarantee and `>= 24°` solar clearance brittle.
