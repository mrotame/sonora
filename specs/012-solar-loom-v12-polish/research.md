# Phase 0 Research & Engineering Decisions: The Solar Loom v12

**Feature**: `specs/012-solar-loom-v12-polish` | **Date**: 2026-12-08  
**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

---

## R1 — Complete Comet Removal & Preserved Black Hole Subset (`FR-001`, `FR-002`, `SC-001`)

- **Current Codebase Findings (`analysis.ts`, `geometry.ts`, `logic.ts`, `shaders.ts`, `scene.ts`, `tests/solar-loom.test.ts`)**:
  - `src/scenarios/solar-loom/analysis.ts` defines `'ionic-comet'` in `MacroEventKind`, `COMET_*` constants, `CometExitMode`, `CometFlightSpec`, `CometFlybyState`, `computeCometFlightSpec`, `evaluateCometFlyby`, `devBothLandmarks`, and the `prefersMeteor` branch inside `selectMacroEvents`, plus `cometLo` / `cometHi` open-sky corridor splitting inside `buildCorridorZones`.
  - `src/scenarios/solar-loom/geometry.ts` suppresses conduits in `emitSpiresForRange` during `[cometEv.startS, cometEv.endS]`.
  - `src/scenarios/solar-loom/logic.ts` includes `cometTailGlow` in `SolarLoomParams` (internal to `solar-loom`; zero shared contract dependencies).
  - `src/scenarios/solar-loom/shaders.ts` defines `COMET_CORE_VERT/FRAG`, `COMET_HALO_VERT/FRAG`, `COMET_TAIL_VERT/FRAG`, and `COMET_DEBRIS_VERT/FRAG`.
  - `src/scenarios/solar-loom/scene.ts` allocates `cometGroup`, `buildCometCoreGeometry`, `buildCometTailGeometry`, `cometHaloMesh`, and `cometDebrisPoints` (`COMET_DEBRIS_COUNT = 256`).
- **Decision**:
  1. Remove all Comet types, constants, trajectory math, shaders, geometries, scene meshes, `cometTailGlow` parameter, `emitSpiresForRange` comet exclusion, and `buildCorridorZones` comet reserve splitting.
  2. In `selectMacroEvents`, keep the exact quantized musical boundary (`prefersMeteor = dynRangeQ >= 0.42 && maxBuildupQ >= 0.48 && meteorIndex >= 0.62`, zero `worldSeed` tie-breaking):
     - Tracks in the ~80–85% non-comet subset (`!prefersMeteor`) emit `[kerr-black-hole]` in both production and local development (`devBothLandmarks` removed so DEV matches PROD).
     - Tracks in the ~15–20% former-comet subset (`prefersMeteor`) emit `macroEvents: []` (neither Black Hole nor Comet), letting Ring Stretches, Asteroid Stretches, conduits, clouds, and stationary galaxies flow across the full post-intro track without forced headline landmarks or empty reserves.
- **Rationale**: Eliminates the problematic landmark cleanly across all builds while preserving deterministic song-signature identity on the ~80–85% Black Hole subset (ADR 0013) and restoring continuous alternating corridor acts across all tracks.
- **Alternatives Considered**:
  - *Reassigning all 100% of tracks to the Relativistic Black Hole*: Rejected during clarification (`Session 2026-12-08`, Q4 Option B) to preserve dynamic-buildup variety and existing song-signature landmark identities.
  - *Leaving dead comet code gated behind flags*: Rejected to reduce shader/bundle footprint and eliminate maintenance debt.

---

## R2 — Distant Anti-Aliasing & Stipple-Free Horizon Smoothing (`FR-003`, `SC-002`)

- **Current Codebase Findings (`post.ts`, `shaders.ts`, `scene.ts`, `geometry.ts`)**:
  1. **HiDPI MSAA Shutdown (`post.ts:466`)**: `const samples = renderer.getPixelRatio() <= 1.25 ? 4 : 0;` disables MSAA completely on any HiDPI / Windows 125%–200% / Retina display (`DPR > 1.25`). Furthermore, because `SolarPost` renders into an offscreen `WebGLRenderTarget` and composites via fullscreen quad (`FINAL_FRAG`), `WebGLRenderer({ antialias: true })` never affects 3D scene edges.
  2. **Post-Tonemap Aliasing**: High-contrast HDR rails, far mega-ring rims, and distant conduit edges sit directly against pitch-black space (`0.0`). Even with `4×` MSAA at `1×` DPR, post-ACES tonemapped edges show severe stair-stepping (`<= 4` coverage steps on bright `> 1.0` HDR edges) and crawling shimmer.
  3. **Binary Stochastic `ign` Pixel-Hole Discards (`shaders.ts`)**: `RING_FRAG`, `FAR_RING_FRAG`, `SPIRE_FRAG`, `FAR_SPIRE_FRAG`, `TORUS_FRAG`, `HARDWARE_FRAG`, `ASTEROID_FRAG`, `FAR_ASTEROID_FRAG`, and `CRYSTAL_FRAG` use `if (... && ign(gl_FragCoord.xy) < cut) discard;`, punching 1-pixel stippled holes that crawl and sparkle violently in motion.
  4. **Sub-Pixel UV Shimmer on Rails & Far Geometry (`shaders.ts`, `scene.ts`, `geometry.ts`)**: `RIBBON_FRAG` and `FAR_RIBBON_FRAG` evaluate `isNeonRail`, `railCenter`, `outerAccent`, and `isMetalGuard` using fixed `smoothstep` UV thresholds without `fwidth(absU)` derivative filtering, causing single-pixel flickering and breaks past `~250 m`. Low-segment far meshes (`FAR_RIBBON_SAMPLES = 32`, `farRing` `20` radial segments, `farSpire` `6` radial segments, `farAst` subdivision `1`) also exaggerate polygonal edge steps on curved approaches.
- **Decision**:
  1. **Adaptive Multi-Sampled Scene Target on All DPRs (`post.ts`)**: Clamp `samples` against `renderer.capabilities.maxSamples` (verified in installed `three@0.187.0`): `min(maxSamples, 4)` when `DPR <= 1.25` and `min(maxSamples, 2)` when `DPR > 1.25` (with automatic `0` fallback only if `maxSamples < 2`).
  2. **Dedicated Lightweight Single-Pass FXAA Pass (`post.ts`)**: Split `FINAL_FRAG` output into a reusable `UnsignedByteType` (`LinearFilter`) `ldrTarget` storing perceptual luma (`dot(rgb, vec3(0.299, 0.587, 0.114))`) in `.a` (pre-IGN-dither), then execute an in-house GLSL ES 3.00 `FXAA_FRAG` pass (cardinal + diagonal edge detection, 8-step span traversal, bounded subpixel softening `<= 0.55` that early-outs on flat void and preserves near-field micro-circuits and stars) followed by the final `ign` debanding dither to screen. Zero external dependencies, 1 extra draw call (`~0.2 ms` at `1080p`).
  3. **Eliminate Binary `ign` Stipple Discards (`shaders.ts`, `scene.ts`)**:
     - On already-transparent layers (`TORUS_FRAG`, `FAR_RING_FRAG`, `FAR_SPIRE_FRAG`, `FAR_ASTEROID_FRAG`, `SPIRE_FRAG`, `CRYSTAL_FRAG`): replace every `ign` `discard` with smooth multiplicative alpha attenuation (`alpha *= ...`).
     - On opaque near rings (`RING_FRAG`) and near asteroids (`ASTEROID_FRAG`): draw `farRingMesh` / `farAstMesh` (`transparent: true, depthWrite: false`, `renderOrder = 1`) smoothly ramping `0 -> 1` right ahead of a crisp handoff distance (`480 m` rings, `580 m` asteroids) while `ringMesh` / `astMesh` (`opaque`, `depthWrite: true`, `renderOrder = 2`) cover `< 480 m` / `< 580 m` solidly (`alpha = 1.0`, preserving exact `tScene.a = 1.0` god-ray occlusion), and smoothly scale-fade small asteroids (`< 7.5 m`), Black Hole pocket asteroids, and upcoming-zone solar-suppressed asteroids in `ASTEROID_VERT` / `FAR_ASTEROID_FRAG` instead of punching `ign` pixel holes.
     - On `HARDWARE_FRAG`: fade `uNearOnlyFade` cleanly (`transparent: true`, smooth alpha + distance glow attenuation) without `ign` discards.
  4. **Analytical `fwidth` Rail Filtering & Smoother Far LOD Silhouettes (`shaders.ts`, `geometry.ts`, `scene.ts`)**:
     - Upgrade `isNeonRail`, `railCenter`, `outerAccent`, and `isMetalGuard` in `RIBBON_FRAG` and `FAR_RIBBON_FRAG` with `fwidth(absU)`-adaptive smoothstep filtering and energy-conserving coverage attenuation (`baseWidth / max(baseWidth, fw)`), matching `aaLine`.
     - Increase `FAR_RIBBON_SAMPLES` (`32 -> 48`), `buildFarMegaRingGeometry` (`20 -> 32` tubular segments), `buildFarSpireGeometry` (`6 -> 12` radial segments), and `buildFarAsteroidGeometry` (`IcosahedronGeometry(1.0, 1)` -> `2`) for smooth curved horizon silhouettes within negligible triangle budget (`< +15k` tris across the entire far field).
- **Rationale**: Addresses every root cause simultaneously — MSAA coverage, post-tonemap edge jaggies on both 1× and HiDPI screens, shimmering stipple holes, sub-pixel rail breaks, and faceted far curves — while keeping near details sharp and `60 FPS` at `1080p`.
- **Alternatives Considered**:
  - *TAA (Temporal Anti-Aliasing)*: Rejected because history buffers violate Sonora's strict stateless arbitrary-time reconstruction invariant (Constitution Principle III & Section 7.4).
  - *SSAA / 2× supersampling*: Rejected due to `4×` fill-rate cost risking `< 60 FPS` on mobile and modest desktop GPUs.
  - *Alpha-to-coverage alone*: Rejected because it degrades into binary cutout when MSAA is unavailable and blurs `tScene.a` god-ray occlusion.

---

## R3 — Pure Blue → Yellow → Red Living Star & World Accents (`FR-004`, `FR-005`, `SC-003`)

- **Current Codebase Findings (`shaders.ts`, `scene.ts`, `analysis.ts`)**:
  1. **Palette Off-Hues (`SOLAR_PALETTE_GLSL`, `evalStarColors`)**: `aquaCore = (0.36, 0.42, 1.00)` and `outAccent = (0.32, 0.24, 1.00)` shift blue into purple/violet; `champCore = (1.00, 0.50, 0.34)` and `champAccent = (1.00, 0.42, 0.28)` shift mid-heat into salmon-pink before reaching orange-gold; `nebulaDualPalette` uses violet (`0.125, 0.038, 0.22`) in cool mode and emerald-teal (`0.015, 0.145, 0.135`) in mid mode, while `CANYON_PILLAR_FRAG` blends `cViolet = (0.24, 0.055, 0.38)` directly into close clouds reflected by the glass track.
  2. **Slow Mid-Song Cooling & Volume Compression (`analysis.ts:1384–1432`)**: `STAR_HEAT_FALL_TAU_S = 4.0 s` plus `0.28 * mood` (`12 s` blur) keeps the star red/orange across `5–8 s` quiet mid-song drops; `intensityCeiling = smoothstep(0.06, 0.20, peakEnergyRms) * ...` suppresses dynamically contrasted moderate-loudness tracks (`peakEnergyRms ~ 0.08–0.13`) below Yellow/Red.
- **Decision**:
  1. **Mathematically Hue-Pure Thermal Curve (`SOLAR_PALETTE_GLSL`, `evalStarColors`)**:
     - Structure all star stops (`core`, `hot`, `pore`, `rim`, `outAccent`) across **Blue (`0.00`) → Luminous Stellar White-Gold Crossover (`0.26`) → Pure Golden Yellow (`0.50`) → Fiery Solar Orange (`0.74`) → Crimson Red Giant (`1.00`)**:
       - On the cool branch (`heat <= 0.26`): strictly enforce `B >= G >= R` (e.g., `blueCore = (0.22, 0.62, 1.00)` → `whiteCore = (0.96, 0.96, 0.98)`), making violet/purple (`R > G`) and green (`G > B`) mathematically impossible.
       - At the crossover (`heat = 0.26`): achromatic stellar white (`R ≈ G ≈ B`, spread `<= 0.04`), bridging cleanly without pink or green.
       - On the warm/hot branch (`heat >= 0.26`): strictly enforce `R >= G >= B` (`whiteCore` → `yellowCore = (1.00, 0.84, 0.12)` → `orangeCore = (1.00, 0.44, 0.04)` → `redCore = (0.98, 0.14, 0.015)`), making olive-green (`G > R`) and salmon-pink (`B > G` or washed `B >= 0.25`) mathematically impossible!
       - Because convex `smoothstep` interpolation preserves linear half-space inequalities (`B >= G >= R` and `R >= G >= B`), `0` violet, pink, or olive casts can occur at ANY `heat ∈ [0, 1]`.
  2. **Separate Foreground Palette vs. Sky-Dome Backdrop (`SOLAR_PALETTE_GLSL`, `CANYON_PILLAR_FRAG`, `RIBBON_FRAG`)**:
     - Clarified by User (`Session 2026-12-08`, Q1 Option A): Split `nebulaDualPalette` (used by close volumetric clouds, glass highway reflections, aerodynamic fins, rings, spires, crystals, asteroids) to pure **Sapphire/Cobalt Blue → Warm Ivory → Amber-Gold → Crimson-Ember** (`0` purple, `0` emerald-green, removing `cViolet` from `CANYON_PILLAR_FRAG`), while introducing `skyNebulaDualPalette` strictly inside `SKY_DOME_FRAG` so the distant background sky dome preserves subtle deep-space astronomical depth contrast.
     - Align `RIBBON_FRAG` deck pattern regime weights (`wBlue`, `wGold`, `wRed`) cleanly with Blue (`0..0.34`), Yellow (`0.34..0.68`), and Red (`0.68..1.0`).
  3. **Track-Adaptive Thermal Curve & Balanced Cool-Down (`analysis.ts`)**:
     - Replace `STAR_HEAT_FALL_TAU_S = 4.0` with `1.65 s` (paired with `STAR_HEAT_RISE_TAU_S = 0.95 s`, clarified in Q2 Option A) and rebalance `rawHeat` weights (`0.62 * section + 0.16 * mood + 0.28 * climaxMask - 0.34 * valley + centroidWarmth`) so mid-song breakdowns cool smoothly toward Yellow/Blue.
     - Calibrate `intensityCeiling` using both `peakEnergyRms` AND active dynamic contrast (`sectionNormResult.activeSpread`, `percussiveIndex`): dynamic songs reach `[0.88, 1.00]` regardless of mastering loudness (traversing Blue → Yellow → Red), while genuinely quiet/flat ambient tracks (`peakEnergyRms <= 0.14` with low percussiveness & narrow dynamic spread) remain restrained `< 0.62`.
- **Rationale**: Guarantees crisp Blue → Yellow → Red storytelling on every dynamic track with zero off-hues on the star or foreground highway and natural cooling during drops.
- **Alternatives Considered**:
  - *Direct Blue-to-Yellow linear RGB lerp without a white pivot*: Produces desaturated gray-green midpoint casts.
  - *Symmetric `0.95 s` decay*: Slightly too twitchy on short rhythmic gaps; `1.65 s` preserves smooth organic stellar inertia while tracking breakdowns reliably.

---

## R4 — Hybrid Musical-Pace Speed & Field of View (`FR-006`, `FR-007`, `SC-004`)

- **Current Codebase Findings (`analysis.ts`, `beats.ts`, `path.ts`, `geometry.ts`)**:
  - Currently `path.ts` drives speed purely from `drive = clamp(sec - 0.25 * val, 0, 1)`, where `sec` averages `~0.42–0.50` in active verses (`exp(lerp(ln(60), ln(240), 0.45)) = 112 km/h` and frequently `75–105 km/h`), while `computeFovTable` evaluates `100.5 + 38.5 * tanh(2.05 * drive - 1.08)` (`~74°–88°` in verses). Global BPM (`beats.bpm`) and local rhythmic/onset cadence are completely ignored!
  - `analysis.ts` computes `introPhysicalStartS` using the same speed curve ahead of `introClearS = 20.0 s` (`+720 m` horizon lead).
- **Decision**:
  1. **Deterministic 100 Hz `musicalPace` Signal (`analysis.ts`)**:
     - Combine three normalized signals within `analyzeSolarLoom()`:
       - **Global Tempo Factor**: `tempoScore = smoothstep(65, 165, beats.bpm)` weighted by `tempoConf = smoothstep(0.10, 0.32, beats.confidence)`.
       - **Local Rhythmic / Onset Cadence**: centered `2.0 s` (`blur2(..., 1.0, rate)`) measure of `rawOnset = flux + 0.8 * max(0, Δbass) + 0.5 * max(0, Δhigh)` smoothly mapped via `smoothstep(0.025, 0.26, localOnset)` so half-time tracks with dense percussion still read briskly and beatless ambient drones fall back naturally.
       - **Local Active Energy & Contrast Gate**: `rawEnergyNorm = energy / max(q90ActiveEnergy, 0.08)` and `activityGate = smoothstep(0.06, 0.28, 0.70 * rawEnergyNorm + 0.30 * sec) * (1 - 0.70 * valley)`, ensuring quiet introductions/soft pads on high-BPM tracks remain calm (`Edge Cases`).
     - Compute `effectiveTempo = lerp(cadence, max(tempoScore, 0.55 * cadence + 0.45 * tempoScore), tempoConf)` and `activeBasePace = clamp(0.46 * effectiveTempo + 0.34 * sec + 0.20 * cadence, 0, 1)`.
     - Blend base drive with climax surge (`+ 0.34 * climaxWeight + 0.12 * buildup`) scaled by `activityGate` (`musicalPace[i] ∈ [0, 1]`):
       - Fast driving verses (`>= 110 BPM`): `musicalPace ~ 0.60–0.84` → `~138–192 km/h`!
       - Slow-tempo verses (`<= 80 BPM`): `musicalPace ~ 0.22–0.52` → `~81–124 km/h`!
       - Slow-tempo intense climaxes (`<= 80 BPM`, `climaxWeight ~ 1.0`): `musicalPace ~ 0.77–0.95` → `~175–224 km/h`! (Clarified Q3 Option A).
       - Fast-tempo intense climaxes: `musicalPace ~ 0.94–1.00` → `~222–240 km/h`!
       - Quiet openings & valleys: `~60–90 km/h`.
  2. **Coupled Wide-Dynamic FOV Curve (`path.ts`)**:
     - Drive `computeFovTable` from `uPace` (`musicalPace`), `uSpeed`, `uDive`, `climaxWeight`, `buildup`, and `valley` using a shifted curve (`tanh(2.15 * fovDrive - 0.68)` or calibrated piecewise `smoothstep` around `neutral = 70°`..`139°`) with preserved `0.40 s` open / `0.85 s` close inertia:
       - Quiet valleys / openings: `~63°–78°`
       - Slow-tempo verses (`<= 80 BPM`): `~72°–90°`
       - Fast driving verses (`>= 110 BPM`): `~96°–120°`
       - Slow-tempo intense climaxes: `~116°–134°`
       - Fast-tempo intense climaxes: `~131°–139°`
  3. **Synchronized Horizon Lead & Beat-Sync Verification (`analysis.ts`, `geometry.ts`)**:
     - Use `musicalPace` inside `introPhysicalStartS` horizon-lead calculation (`+720 m` ahead of `introClearS`) so post-intro structures still glide organically from the horizon at higher cruising pace.
     - `computeTunnelRingPlacements` and `path.ts` star-framing/turn-comfort limits remain strictly enforced (`<= 35 ms` beat error, `>= 16.0 m` spacing, `ω_turn <= 20°/s`, `>= 50%` star visibility, `>= 6.0 m` obstacle clearance).
- **Rationale**: Makes speed and FOV genuinely track musical speed and energy across the whole track while safeguarding quiet intros, beatless ambient tracks, slow-tempo climaxes, and beat-locked ring accuracy.
- **Alternatives Considered**:
  - *Global BPM-only multiplier*: Fails on quiet openings of fast tracks, tempo-changing tracks, and beatless ambient music.
  - *Expanding max bounds above `240 km/h` / `139°`*: Rejected (`Session 2026-12-08`, Q2 Option A) because >139° FOV clips sky/star geometry and >240 km/h compromises ring readability and turn comfort.
