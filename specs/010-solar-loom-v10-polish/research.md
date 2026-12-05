# Phase 0 Technical Research — The Solar Loom v10 Cinema Polish

**Feature**: `specs/010-solar-loom-v10-polish`  
**Date**: 2026-12-05  
**Status**: Complete (0 open technical unknowns)

All ten art-direction refinements (`P1–P10`, `FR-001`–`FR-018`) were audited directly against the live `v9` modules in `src/scenarios/solar-loom/` (`logic.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `shaders.ts`, `post.ts`, `scene.ts`) and Three.js `0.187` / WebGL 2 / GLSL ES 3.00 constraints.

---

## R1 — Thermonuclear Red Giant ACES Palette & Commanding `22.5°` FOV-Compensated Star (`FR-001`, `FR-002`)

- **Decision**:
  1. In `SOLAR_PALETTE_GLSL` (`src/scenarios/solar-loom/shaders.ts`), recalibrate the Red Giant regime to ACES-friendly blackbody hues with zero blue-channel pink bias:
     - `redHot = vec3(1.00, 0.68, 0.18)` (incandescent orange-gold core & active convective filaments)
     - `redCore = vec3(0.98, 0.22, 0.02)` (volcanic orange-red primary photosphere; green `>>` blue so ACES desaturates toward warm amber-orange instead of salmon-pink)
     - `redPore = vec3(0.22, 0.012, 0.004)` (deep crimson-maroon pores and limb darkening)
     - `redRim = vec3(0.96, 0.18, 0.015)` (deep crimson-orange rim without pastel washout)
  2. In `STAR_UNIFIED_FRAG` (`shaders.ts`), deepen photosphere limb darkening (`pow(ndotv, 1.08)`), shift convective core heat toward the center (`mix(poreCol * 0.55, coreCol, ...)` + center-weighted `hotCol` radiance), reduce `outerRim` brightness over the disc (`0.95 -> 0.42`) so the center always reads hotter than the limb, and smooth `softRim` across `rNorm = 1.0` (`smoothstep(0.96, 1.04, rNorm)` with softer decay) to eliminate the detached double-shell edge.
  3. In `src/scenarios/solar-loom/path.ts`, set `STAR_MAX_RADIUS_DEG = 22.5` and `STAR_FOV_COMPENSATION = 0.70` (per user visual selection **Option B**), preserving commanding climax presence (`~30%` screen height disc / `~43%` with corona at `134°` FOV) while moderating the extreme `26°` `v9` cap and keeping `22.5° * 2.34 = 52.65° <= 76°` (`STAR_QUAD_MAX_HALF_ANGLE_DEG`) with generous unclipped quad margin.
- **Rationale**: In `v9`, `redCore = vec3(0.95, 0.09, 0.12)` had `B > G`, which ACES filmic tonemapping directly rotates toward pink/salmon at HDR luminance; combined with bright `outerRim`, the edge appeared hotter than the center. Removing the blue bias and centering incandescent heat restores true physical limb darkening and fiery Red Giant aesthetics. Setting the cap to `22.5°` / `0.70` honors the user's explicit visual preference for monumental climax presence while trimming the `v9` `26°` extreme.
- **Alternatives considered**:
  - `19.5° / 0.65` or `17.5° / 0.55` caps: visually previewed at `FOV = 134°` and rejected by the project owner in favor of Option B (`22.5° / 0.70`).
  - Modifying the global ACES tonemapper in `post.ts`: rejected because ACES correctly preserves deep-space contrast across all regimes; fixing the linear HDR red-giant emission color solves the root cause cleanly.

---

## R2 — Fragment-Level Solar-Disc Conduit Protection & Peripheral Concentration (`FR-003`, `FR-004`)

- **Decision**:
  1. Share a single reactive uniform `uStarRadiusRad` across `starMat`, `spireMat`, and `farSpireMat` in `scene.ts`, updated once per `applyStarScale(fovDeg)` call (zero per-frame allocations).
  2. In `SPIRE_FRAG` and `FAR_SPIRE_FRAG` (`shaders.ts`), compute `float starAng = acos(clamp(dot(safeNormalize(vWorldPos - uCamPos, vec3(0.0, 0.0, -1.0)), l), -1.0, 1.0))` and apply `float starClear = smoothstep(uStarRadiusRad * 1.05, uStarRadiusRad * 1.65, starAng)` to `alpha = endFade * starClear` (discarding when `alpha < 0.02`).
  3. In `emitSpiresForRange()` (`geometry.ts`), export `ASTEROID_OPEN_SPIRE_MIN_LAT_DIST = 180.0`:
     - Suppress conduits completely (`continue`) whenever `ts` falls inside any active `ionic-comet` macro-event window `[comet.startS, comet.endS]` (covering the entire comet encounter including its final fade-out, per Clarification Q1 Option A).
     - Push conduits in both `CORRIDOR_ZONE.asteroids` AND `CORRIDOR_ZONE.open` to `>= 180.0 m` lateral distance (`180 + rand * 55 m`) with very sparse retention (`0.28` in open buffers, `0.32` in asteroid stretches, per Clarification Q2 Option A), concentrating full monumental conduit density inside `CORRIDOR_ZONE.rings`.
     - Preserve bit-exact near/far parity because both `buildNearSegment` and `buildFarSegment` call `emitSpiresForRange()`.
- **Rationale**: Static horizontal `14°` segment-generation clearance cannot prevent `1,200 m`-tall vertical towers from crossing `uStarDir` in 3D during curved climbs/dives. Evaluating exact live `acos(dot(viewDir, uStarDir))` against live FOV-scaled `uStarRadiusRad` in `SPIRE_FRAG`/`FAR_SPIRE_FRAG` guarantees 100% solar-disc protection from every angle at ~4 ALU ops per spire pixel and zero extra draw calls.
- **Alternatives considered**:
  - Dynamically hiding entire spire instances on CPU per frame: rejected because a 1 km tower partially crossing the star would pop entirely in/out of existence instead of dissolving smoothly around the disc.

---

## R3 — Seamless `360°`-Periodic Mega-Ring Plasma, Shoulder Roll-Off & Clean Cool Reflections (`FR-005`, `FR-006`)

- **Decision**:
  1. In `RING_FRAG` (`shaders.ts`), remove the non-periodic `noise1D(ang * 8.5)` lightning path (whose `8.5 * 2π` discontinuity caused the 9-o'clock radial seam and symmetric `<><><>` zigzag). Replace with inherently `360°`-periodic 3D texture sampling along the unit circle `vec2 ringUnit = vec2(cos(ang), sin(ang))`:
     - Sample `tNoise` at `vec3(ringUnit * 1.35 + vec2(vRingMeta.y * 3.1, -vRingMeta.y * 2.3), uTime * 0.42)` and a higher-frequency octave `vec3(ringUnit * 3.2, -uTime * 0.68 + vRingMeta.y * 5.7)`.
     - Sculpt slender, irregular, organically spaced electrical filaments (`exp(-abs(zNorm - arcCenter) * 24.0)` gated by sparse periodic burst masks) and lower `hotspots` gain (`1.7 -> 0.55`).
  2. Apply smooth shoulder compression `vec3 compressed = rawHi / (1.0 + 0.55 * rawHi)` over the combined `lightning + sunRefl + neonStrip` contribution on `innerBarrel` and `neonStrip` so peak climaxes stay incandescent without blowing out broad patches to flat `#FFFFFF`.
  3. Reduce `envNeb` weighting on `innerBarrel` from `(0.46 + 0.85 * fresnel)` to `(0.16 + 0.35 * fresnel)` to remove accidental blue/violet-red rainbow banding on cool rings.
- **Rationale**: Using `(cos(ang), sin(ang))` directly as spatial coordinates into the periodic 3D noise volume guarantees exact `C^∞` continuity across `-π/+π` mathematically (zero seam at 9 o'clock), while replacing `noise1D` with `tNoise` reuses an already-bound sampler at comparable cost.
- **Alternatives considered**:
  - Integer-multiplier `noise1D(ang * 8.0)`: still produces repetitive mechanical 1D zigzag waves; periodic 3D circle sampling yields much more natural irregular plasma arcs.

---

## R4 — Wide Cross-Sky Comet Traversal, `>= 18°` Solar Repulsor & Astrophysical Dual Tail (`FR-007`, `FR-008`)

- **Decision**:
  1. In `evaluateCometFlyby()` (`analysis.ts`), export `COMET_MIN_STAR_SEPARATION_DEG = 18.0`:
     - Parameterize normalized encounter progress `uSweep = clamp((clampedT - cometEvent.startS) / span, 0, 1)` (smoothly spanning `[-1, +1]` centered on `anchorTimeS`).
     - Sweep widely across the forward sky in the roll-free pitch-aligned local frame `(H, V, F)`: `latOff = sideSign * lerp(-340, +300, uSweep)`, diagonal altitude arc `vertOff = 205 - 95 * uSweep + 28 * Math.sin(Math.PI * uSweep)`, `fwdOff = clamp(425 - 45 * Math.sin(Math.PI * uSweep), 350, 460)`.
     - After enforcing `camDistanceM >= COMET_MIN_CLEARANCE_M (240 m)`, check angular separation `sep = acos(clamp(dot(camToComet, starDirUnit), -1, 1))`. Whenever `sep < 18.5°` (small safety margin above `18.0°`), smoothly deflect `camToComet` orthogonally away from `starDirUnit` (biasing upward `+V` and toward the sweep tangent so the comet glides cleanly around the sun without ever dipping below the highway or violating `240 m` clearance).
     - Update the reverse-velocity tail component to follow the wider sweep tangent while preserving `obliqueSin >= 0.74`.
  2. In `buildCometTailGeometry()` (`scene.ts`, exported for unit testing), separate the 3 coaxial shells into an astrophysical straighter ion core vs. curved outer dust envelope and slim the inner core by `~35%`:
     - Layer `0.0` (slender turbulent ion core): `baseR: 5.8`, `spread: 18.0`, `len: 520.0`, `curveY: 18.0` (was `baseR: 9.0, spread: 28.0, curveY: 52.0`)
     - Layer `0.5` (mid plasma sheath): `baseR: 13.0`, `spread: 46.0`, `len: 560.0`, `curveY: 64.0`
     - Layer `1.0` (curved dust tail): `baseR: 22.0`, `spread: 86.0`, `len: 600.0`, `curveY: 115.0`
  3. In `COMET_TAIL_FRAG`, `COMET_CORE_FRAG`, `COMET_HALO_FRAG`, and `COMET_DEBRIS_FRAG` (`shaders.ts`):
     - Moderate inner-core peak emission (`* 0.65`) and deepen turbulent filament modulation so the core reads as glowing ionized filaments rather than a solid white rod.
     - Replace direct 2-stop `mix(ice, fire, fireMix)` with a 3-stop bridge passing through warm luminous white-gold (`vec3(2.15, 1.95, 1.45)` / `vec3(1.45, 1.25, 0.82)`) around `fireMix = 0.5`, eliminating the muddy violet-pink mid-state at `t = 104 s`.
     - Boost `COMET_DEBRIS_VERT` point size (`clamp((3.4 + 4.0 * aSeed.y) * uProjScale / dist, 2.0, 8.0)`) and `COMET_DEBRIS_FRAG` spark luminance (`* 1.45`) with warm white-gold mid-transition so the trailing ember shower stands out crisply.
- **Rationale**: Sweeping `latOff` across `640 m` at `~400 m` distance spans `> 75°` of cross-sky travel over the encounter window instead of hovering in one quadrant; explicit `>= 18°` orthogonal angular repulsion from `starDir` guarantees mathematically that the comet can never overlap the solar disc; and a 3-stop warm white-gold bridge avoids RGB complementary cancellation between cyan and orange-red.
- **Alternatives considered**:
  - Keeping fixed `dtSweep * 15` velocity: rejected because at `400 m` forward distance `±120 m` spans only ~`30°` total and drifts slowly when the camera turns with it.

---

## R5 — Chroma-Preserving Blue → Gold Thermal Bridge (`FR-009`)

- **Decision**:
  - In `SOLAR_PALETTE_GLSL` (`shaders.ts`) AND `evalStarColors()` (`scene.ts`, exported as pure helper or mirrored via shared pure function for unit testing), replace direct 2-stop linear RGB blending across `heat ∈ [0.18..0.48]` with a 3-stop piecewise smooth ramp:
    - `tA = smoothstep(0.16, 0.30, heat)` (`Cool Blue` → `Luminous Aqua-Turquoise`)
    - `tB = smoothstep(0.28, 0.42, heat)` (`Aqua-Turquoise` → `Bright Champagne-Amber`)
    - `tC = smoothstep(0.40, 0.54, heat)` (`Champagne-Amber` → `Golden Sun`)
    - `t2 = smoothstep(0.62, 0.88, heat)` (`Golden Sun` → `Thermonuclear Red Giant`)
  - Anchor stops calibrated for high perceptual chroma across `heat ∈ [0.25..0.42]`:
    - `starCorePalette`: Blue `(0.52, 0.86, 1.00)` → Aqua `(0.42, 0.96, 0.92)` → Champagne-Amber `(1.00, 0.84, 0.44)` → Gold `(1.00, 0.72, 0.18)` → Red `(0.98, 0.22, 0.02)`
    - `evalStarColors` Accent (rails/rings): Cyan `(0.12, 0.90, 1.00)` → Turquoise `(0.14, 0.98, 0.82)` → Champagne-Gold `(1.00, 0.82, 0.34)` → Molten Gold `(1.00, 0.66, 0.10)` → Fiery Scarlet `(1.00, 0.22, 0.03)`
    - `starRimPalette` & `starPorePalette`: matching vivid turquoise/amber mid-stops so pores and rims never go flat gray.
- **Rationale**: Linear RGB interpolation between cyan `(0.12, 0.90, 1.00)` and gold `(1.00, 0.66, 0.10)` passes through `(0.56, 0.78, 0.55)` — nearly achromatic gray-olive — right where moderate-energy songs spend ~25% of their duration. Routing through aqua-turquoise (`G` high, `R` low) and champagne-amber (`R/G` high, `B` controlled) keeps HSV saturation strictly elevated (`S >= 0.48` on accents, `>= 0.35` on starlight) across the entire `0.25..0.42` band while leaving cool `< 0.18`, golden `0.54..0.62`, and crimson `>= 0.88` regimes untouched.
- **Alternatives considered**:
  - Full HSV/OKLCH conversion inside every fragment shader: slightly heavier ALU and harder to control luminance under ACES; 3 explicit RGB control stops achieve identical chroma purity with 2 `mix()` calls and exact CPU/GPU parity.

---

## R6 — Far-Field Horizon Dissolution & Axial Anisotropic Glass Specular (`FR-010`, `FR-011`)

- **Decision**:
  1. **Distant Mega-Rings (`FAR_RING_FRAG` + `farRingMat`)**:
     - Switch `farRingMat` (`scene.ts`) to `transparent: true, blending: THREE.NormalBlending, depthTest: true, depthWrite: false` (so smooth transparency blends cleanly over deep space without hard cutouts or dark depth-occluding halos).
     - In `FAR_RING_FRAG`, begin profile-angle attenuation earlier (`smoothstep(380.0, 820.0, dist)` blending `smoothstep(0.18, 0.58, faceAlign)`), add continuous distance fade `float farAlpha = smoothstep(1350.0, 850.0, dist)`, compute `float alpha = profileVis * farAlpha`, discard when `alpha < 0.01`, and output `vec4(col, alpha)` (keeping near/far `uHandoverRange` IGN handover intact).
  2. **Distant Highway (`FAR_RIBBON_FRAG`)**:
     - Compute analytical track forward tangent `tFwd` from `dFdx/dFdy` of `(vWorldPos, vUv)` BEFORE any `discard` so helper lanes stay valid.
     - Derive sideways-curve factor `float sideView = 1.0 - abs(dot(tFwd, v))` (`0` head-on, `1` viewed perpendicular on a side curve).
     - Anticipate illuminated rail fade to `pow(1.0 - smoothstep(480.0, 1200.0, dist), 2.0)` and modulate `horizonAlpha` via `smoothstep(mix(1650.0, 1200.0, sideView), mix(950.0, 720.0, sideView), dist)` so sideways far rails dissolve before sub-pixel aliasing and calm endings melt cleanly without a white spear.
  3. **Foreground Smoked-Glass Specular (`RIBBON_FRAG` + `FAR_RIBBON_FRAG`)**:
     - Compute analytical track tangent `tFwd` and lateral `tRight` from `(vWorldPos, vUv)` BEFORE `if (handCut ...) discard;`.
     - Replace circular `sunReflBroad = pow(dot(reflDir, l), 22.0)` with tightened, longitudinally anisotropic specular: project the half-vector `hVec` onto `(tRight, tFwd, n)` with tighter lateral width (`2.2x` squeeze along `tRight`) and elongated axial stretch (`0.72x` along `tFwd`) at exponent `44.0`, yielding a refined mirrored ribbon streak down the deck that keeps etched circuits crisp.
- **Rationale**: Solves all three horizon artifacts (`FAR_RING` coil spring, `FAR_RIBBON` dotted side stitch & ending spear, milky glass glare disc) purely in existing shaders with zero extra draw calls or geometry buffers.
- **Alternatives considered**:
  - Adding an explicit vertex tangent attribute to near/far ribbon geometry: unnecessary extra VRAM and descriptor fields when `dFdx/dFdy` of `(vWorldPos, vUv)` before discard is exact on smooth quad strips and zero-cost on CPU.

---

## R7 — Tightened Comet Reserve, `<= 22 s` Max Open-Sky Gap & Extended `36 s` Climax Coverage (`FR-012`)

- **Decision**:
  - In `buildCorridorZones()` (`src/scenarios/solar-loom/analysis.ts`):
    1. **Comet Reserve**: Set `cometLo = Math.max(cometEvent.startS, cometEvent.anchorTimeS - (isShort ? 2.0 : 6.0))` and `cometHi = Math.min(cometEvent.endS, cometEvent.anchorTimeS + (isShort ? 2.0 : 8.0))` (central peak `[anchor - 6 s, anchor + 8 s]`, allowing the post-drop stretch to begin right after `+8 s` while overlapping the comet's final `~4–6 s` fade-out).
    2. **Extended Climax Ceiling**: Introduce `extendedMaxDur = isShort ? 10.0 : isCompactMedium ? Math.min(26.0, minDur + 6.0) : 36.0`; when a Stage 1 climax candidate spans `cDur > 24.0 s` (or extends past `maxDur`), allow `desiredDur` up to `extendedMaxDur (36.0 s)` so a `35 s` final climax stays covered right through its conclusion (`~222 s`).
    3. **Gap-Bounded Stage 3 Parity Balancing**:
       - Before dropping an unanchored calm filler `cleanWindows[dropIdx]` to fix identical energetic index parity, check the resulting gap `resultingGap = next.t0 - prev.t1`.
       - NEVER drop a filler if `resultingGap > 22.0` s!
       - Instead, if dropping would create a `> 22.0 s` void (or if no droppable filler exists), search for the widest inter-window gap between `firstE` and `lastE` (or anywhere in `[introPad, limitEnd]` outside `[cometLo, cometHi]`) that can accommodate a compact intermediate stretch (`16–20 s`, leaving `>= 8.5 s` buffers on each side) and insert it — flipping parity cleanly with strict `rings <-> asteroids` alternation and zero `> 22 s` voids!
       - Finally, run a post-pass gap check across all consecutive post-intro windows (excluding gaps spanned by the intentional `[cometLo, cometHi]` reserve): if any free non-comet gap exceeds `22.0 s` and has `>= 33.0 s` span (enough for two buffers + a `14–20 s` stretch), insert a compact stretch, or if `22.0–33.0 s`, gently expand the adjacent non-comet boundaries (up to `extendedMaxDur`) to bring the open gap `<= 22.0 s` while preserving `>= 10.5 s` breathing buffers.
- **Rationale**: Directly eliminates both ~33 s voids observed in `v9` (`95–128 s` and `153–187 s`) and the `5.5 s` premature cutoff at the end of Climax 2, while preserving strict alternation, `10.5–14.5 s` nominal breathers, energetic Ring/Asteroid variety, and short/silent track safety.
- **Alternatives considered**:
  - Breaking strict `rings <-> asteroids` alternation to avoid parity conflicts: rejected because `FR-012` explicitly mandates preserving strict alternation.

---

## R8 — Organic Solar Rays, Heat-Modulated Anamorphic Streak & Cohesive Nebulae (`FR-013`, `FR-014`)

- **Decision**:
  1. In `SHAFT_FRAG` (`src/scenarios/solar-loom/post.ts`), replace `0.65 + 0.35 * sin(ang * 11.0 + uTime * 0.12) * cos(ang * 6.0 - uTime * 0.08)` with gentle low-frequency 3-prime-harmonic asymmetric corona modulation (`0.84 + 0.07 * sin(ang * 3.0 + uTime * 0.11) + 0.05 * cos(ang * 5.0 - uTime * 0.07) + 0.04 * sin(ang * 7.0 + uTime * 0.05)` — amplitude `~0.16`, zero pinwheel spokes), letting real geometry occlusion (`rayVis`) carry crepuscular beam structure.
  2. In `scene.ts` (`update()`), invert and calibrate `this.postFrame.flareStrength` so the horizontal anamorphic lens streak scales with thermal heat/energy:
     - Silent tracks: `0.10` (delicate whisper)
     - Active tracks: `0.58 * (0.15 + 0.85 * smoothstep(0.25, 0.85, starHeat))` (delicate `~0.09` in calm opening `t = 0 s`, rising smoothly to dramatic `~0.58` at climax peaks).
  3. In `NEBULA_BAKE_FRAG` (`shaders.ts`), soften filament edge thresholds (`smoothstep(0.56, 0.92, rawCloud)` → `smoothstep(0.44, 0.90, rawCloud)`) and raise the diffuse galactic gas underlayer along `galBand` (`0.14 -> 0.22`) while preserving `65%–70%` velvet-black deep space outside the band.
  4. In `CANYON_PILLAR_FRAG` (`shaders.ts`), attenuate pink/violet tinting during cool/calm regimes (`float coolCalm = 1.0 - smoothstep(0.25, 0.45, uStarHeat)`): scale down `cViolet` mix by `(1.0 - 0.85 * coolCalm)` and shift `nebB` toward deep indigo-cyan `mix(nebB, vec3(0.025, 0.095, 0.24), coolCalm * 0.72)` so cool close clouds read as cohesive indigo/cyan cosmic mist rather than isolated pink cotton puffs.
- **Rationale**: Removes every visible synthetic/procedural artifact in the sky dome, god-ray pass, and close clouds while costing zero additional texture taps or passes.
- **Alternatives considered**:
  - Removing the horizontal anamorphic streak entirely: rejected because a subtle heat-scaled streak adds cinematic sci-fi flair during high-energy climaxes without cluttering calm openings.

---

## R9 — Unclipped Extreme-FOV Black Hole & Tiered Non-Corkscrew Star Framing (`FR-015`, `FR-016`)

- **Decision**:
  1. **Black Hole (`scene.ts` + `BH_QUAD_FRAG`)**:
     - Expand `bhMesh` quad scale in `scene.ts` from `this.bhFlyby.outerDiskRadiusM * 2.15` to `this.bhFlyby.outerDiskRadiusM * 2.85` (zero clipping even at `139°` FOV peripheral corners!).
     - In `BH_QUAD_FRAG` (`shaders.ts`), fade the outer accretion disk and alpha smoothly to zero by `r = 3.55` (well before the `3.75` discard limit: `float outerFade = smoothstep(3.55, 2.85, r)` and `eqBand = smoothstep(0.82, 1.15, eqR) * smoothstep(3.52, 1.38, eqR)`), eliminating any hard edge cutoff.
     - Refine `eqFrontMask` from `smoothstep(0.24, -0.08, pr.y)` to `smoothstep(0.08, -0.16, pr.y)` so the front equatorial plasma crosses the lower event-horizon shadow as one crisp, clean luminous band instead of a doubled seam.
  2. **Tiered Above-Deck Star Framing (`path.ts`)**:
     - Export `SOLAR_LOOM_STAR_BANK_MIN_NDC_Y = -0.12` (`44%` from bottom edge of balanced reference frame) and `SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG = 25.0`.
     - Narrow `corkMask` pre/post ramp in `path.ts` from `±1.5 s` outside `[ev.t0, ev.t1]` to `±0.35 s` strictly coupled to actual `corkscrew-360` roll departure so pre-climax level flight (`t = 186 s`, `|roll| <= 25°`) has `corkW = 0` and obeys `SOLAR_LOOM_STAR_MIN_NDC_Y = -0.05` (`>= 47.5%`).
     - In `runLocalizedStarSafeguard()`, compute `bankW = smoothstep(25.0 * DEG, 38.0 * DEG, Math.abs(rollArr[i]!))` and set:
       - `nonCorkMinY = lerp(SOLAR_LOOM_STAR_MIN_NDC_Y, SOLAR_LOOM_STAR_BANK_MIN_NDC_Y, bankW)` (`-0.05` when `|roll| <= 25°`, `-0.12` at steep `±38°–50°` pure bank peaks, per Clarification Q4 Option B)
       - `minAllowedY = lerp(nonCorkMinY, -SOLAR_LOOM_STAR_NDC_LIMIT, corkW)`
       - `targetMinY = lerp(nonCorkMinY + (pass < 4 ? 0.03 : 0.045), -targetLimit, corkW)` (safety headroom above `minAllowedY` so post-pass `blur2` and `enforceLocalTurnLimits` never pull a corrected frame back below the bound!).
- **Rationale**: Fixes both `v9` findings (`bhMesh` edge clip + double front crossing under `133°` FOV, and `t = 186 s` pre-climax dip to `-0.118`) while honoring Clarification Q4 Option B so steep `±50°` banks preserve smooth natural curves bounded cleanly at `>= 44%`.
- **Alternatives considered**:
  - Enforcing `-0.05` even at `50°` pure bank: rejected by the project owner in Clarification Q4 in favor of Option B (`-0.05` level/moderate, `-0.12` steep bank peak).

---

## R10 — Sculptural Backlit Cool Asteroids & Brushed-Graphite Side Fins (`FR-017`, `FR-018`)

- **Decision**:
  1. In `ASTEROID_FRAG` (`shaders.ts`), include `${SOLAR_PALETTE_GLSL}` and add:
     - Narrow eclipse-edge solar diffraction strictly along the extreme backlit silhouette facing the Living Star: `float eclipseRim = pow(max(1.0 - ndotv, 0.0), 5.2) * pow(clamp(dot(-v, l), 0.0, 1.0), 2.5) * 0.42;`
     - Subtle crater-AO-modulated ambient nebula fill (`nebulaDualPalette(uStarHeat, 0.0, nebA, nebB); vec3 ambNeb = mix(nebA, nebB, 0.45) * 0.012 * craterAo;` — applied on both `< 380 m` and `>= 380 m` rock paths so LOD transition remains seamless, restoring subtle crater readability on large backlit cool rocks without reviving artificial `360°` halos).
  2. In `HARDWARE_FRAG` (`shaders.ts`), reduce shell/fin front specular gain by `~35%` (`specShell * 0.95 -> specShell * 0.60`, `sunReflShell * 0.28 -> 0.18`, `fresnel` accent `0.42 -> 0.26`) and align base shell albedo (`vec3(0.022, 0.026, 0.036) -> vec3(0.016, 0.020, 0.028)`) with the dark brushed-graphite outer guard-rails of `RIBBON_FRAG`.
  3. In `src/scenarios/solar-loom/logic.ts`, increment `solarLoomLogic.version: 9 -> 10` while keeping `stableSongSeed: true` (ADR 0013), ensuring zero changes to sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`) or shared infrastructure.
- **Rationale**: Restores three-dimensional silhouette craft on large cool backlit asteroids and integrates the sleek `v9` curved fins cleanly into the dark brushed-graphite highway frame at negligible GPU cost.
- **Alternatives considered**:
  - Raising `sunRimWeight` floor globally: rejected because a global floor revives the artificial `360°` outline halo removed in `v9`; `pow(1 - ndotv, 5.2) * pow(dot(-v, l), 2.5)` activates strictly when the viewer looks toward the sun past the rock's exact silhouette edge.
