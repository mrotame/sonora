# Phase 0 Research: The Solar Loom — v11 Natural Comet Progression, Beat-Locked Tunnel Rings & Visual Polish

**Feature**: `specs/011-solar-loom-v11-polish` | **Date**: 2026-12-08  
**Scope**: Code-verified root causes and architectural decisions (`R1–R10`) strictly isolated to `src/scenarios/solar-loom/`. Zero external dependencies added; zero `NEEDS CLARIFICATION` items remain.

---

## R1. Natural Multi-Phase Comet Progression & Teleport-Free Star Clearance (FR-001, FR-002, FR-003)

- **Observed v10 Root Causes**:
  - `evaluateCometFlyby()` (`src/scenarios/solar-loom/analysis.ts:1893-2114`) locks the comet to `fwdOff = clamp(425 - 45*sin(π*u), 350, 460)` while sweeping only `640 m` laterally (`±38°`), so under wide FOV (`95°–139°`) the comet sits near screen center for `12+ s`, fades in inside the frame (`uSweep = 0` at `38.7°`), and fades out mid-screen (`uSweep = 1` at `35.2°`).
  - `cometCoreMat` (`src/scenarios/solar-loom/scene.ts:1518-1532`, `shaders.ts:2348`) is opaque (`depthWrite: true`) and outputs `vec4(col * uVisibility, 1.0)`, rendering as a black rock silhouette mid-screen before hard-discarding at `uVisibility < 0.01`.
  - Solar repulsion (`analysis.ts:1973-2030`) has a hard branch jump (`if (dot(o, V) < -0.20) o += uxS * 1.15`) and a near-axis singularity (`oLen -> 0`), causing `14°–22°` single-step angular teleports near the Living Star.

- **Decision**:
  1. Introduce a deterministic, stateless **`CometFlightSpec`** computed once per track from `(timeline, analysis, path, worldSeed, cometEvent)` with three `C²`-continuous phases evaluated purely at timestamp `t`:
     - **Phase 1 (Off-Screen Entry, `t ∈ [startS, centerStartS]`)**: Launches from strictly outside the live maximum viewport bounds (`> 5%` margin beyond `16:9` / `1.85` aspect edge even at `139°` vertical FOV) on deterministic `entrySide ∈ {-1, +1}` with `visibility = 1.0` (zero mid-screen fade-in), sweeping rapidly along a smooth cubic/quintic curve into the central forward sky (`fwd ≈ 460–540 m`).
     - **Phase 2 (Central Presence, `t ∈ [centerStartS, exitStartS]`)**: Maintains continuous gentle diagonal/elevation celestial drift across the forward sky (`~3.5–5.5 s`, scaled proportionally on `< 50 s` short tracks) so the comet never freezes rigidly at one screen coordinate.
     - **Phase 3 (Committed Dual-Branch Exit, `t ∈ [exitStartS, endS]`)**: Hysteresis-free exit mode committed deterministically from the post-center window `[anchorTimeS, min(musicEndS, anchorTimeS + 5.0)]`:
       - **Action A (`deep-space`, default for calm/moderate/golden passages)**: Accelerates smoothly forward past `2,400–2,750 m` (`> 2,000 m`), shrinking naturally via perspective and dissolving smoothly across far draw distance (`smoothstep(2680, 1960, camDistanceM)`).
       - **Action B (`overtake`, strictly when `windowPeakHeat >= 0.65` AND `windowSpeedKmh >= 165`)**: Decelerates smoothly relative to the camera, drifts laterally to `-entrySide * [145..175] m` (`>= 120 m`, `> 20×` the `6.0 m` camera safety cylinder), and travels past the camera to `fwdOff <= -720 m` (clearing nucleus + full `600 m` tail past the `±65°` max look angle before fading out behind the viewer).
  2. Replace the discontinuous repulsor with a **fixed-side continuous geodesic solar clearance barrier** (`targetMinSep = 19.5°`, outer blend `28°`) using a constant deterministic avoidance direction `sSafe` orthogonal to `starDir` biased toward the comet's entry/upper hemisphere — eliminating the `dot(o, V)` flip and axis singularity so step-to-step angular speed stays `<= 4.0° / 0.1 s` and separation stays `>= 18.0°` across all turns, climbs, dives, and rolls.
  3. Compute world-space relative velocity via stateless centered finite differences `(pos(t + dt) - pos(t - dt)) / (2*dt) - camVel(t)` for physically consistent tail orientation during both forward acceleration and camera overtake, and make `cometCoreMat` cleanly transparent (`transparent: true`, distance-based alpha).

- **Rationale**: Pure analytical evaluation from `CometFlightSpec` guarantees bit-exact arbitrary-time reconstruction (Constitution Principle III) while delivering physically authentic off-screen arrival, teleport-free star clearance, and music-branched physical exits.
- **Alternatives Considered**: Frame-by-frame physics integrator (rejected — violates stateless arbitrary-time reconstruction); keeping camera-locked `fwdOff = 425 m` with wider lateral sweep (rejected — still fails deep-space distance retreat and physical camera overtake).

---

## R2. Perceptually Tight Tunnel Ring Beat Synchronization (FR-004)

- **Observed v10 Root Causes**:
  - `geometry.ts:531` added `+TUNNEL_EXIT_LEAD_S` (`+0.095 s`) to `beatTimeS`, deliberately placing every ring exit `95 ms` **late**.
  - `isRingVisibleInFrustumAt()` (`geometry.ts:378-382`) tested a non-existent `[10.5, -0.80]` sample at coarse `15°` steps (`24` angles), and `solveDistanceForExitTime()` (`geometry.ts:472-499`) had curve-bracketing jumps to `dMax` and `±40–45 ms` clamping slop.
  - `beats.ts:302` used unsmoothed single-frame bass rise `max(0, bass[i] - bass[i - 1])` with loose DP `tightness = 100`, creating `±50–100 ms` local timing drift.
  - `geometry.ts:540-542` greedily skipped beats when `Δd < 16.0 m`, causing irregular `1–2–3` beat dropping on slow `60–95 km/h` stretches; `pushFillBetween` injected unsynced rings on slow-BPM fast spans.

- **Decision**:
  1. Remove the inverted `+95 ms` delay (`TUNNEL_EXIT_LEAD_S = 0.0`), refine `isRingVisibleInFrustumAt` to actual mesh profile coordinates (`[10.5, -0.46]`, `[10.5, +0.46]`, `[10.72, +0.66]`, `[11.85, +0.80]`, `36` sample angles, `22`-iteration bisection), and fix `solveDistanceForExitTime` to bracket monotonically from `path.distanceAt(targetExitS)` with strict out-of-range rejection instead of clamping to `dMin`/`dMax`.
  2. In `src/scenarios/solar-loom/beats.ts` (strictly scenario-isolated), apply a lightweight symmetric 3-frame smoothing kernel `[0.25, 0.5, 0.25]` to the bass onset novelty and raise DP tempo tightness (`100 -> 180`) to stabilize beat centers on steady rhythmic grooves without losing tempo tracking.
  3. Replace greedy beat-dropping with **clean musical subdivision locking** (`stride ∈ {1, 2, 4}`): within each Ring Stretch (or coherent speed sub-span), compute median single-beat physical spacing and select the smallest power-of-two musical stride satisfying `spacing >= 16.0 m`, snapping consistently onto `beatIdx % stride === phaseOffset`. When fast speeds + slow BPM create gaps `> 56 m` between consecutive synced beats, insert a midpoint **half-beat (`0.5×`)** ring rather than arbitrary `28 m` unsynced fill. Keep smooth even `28.0 m` fallback when `confidence < 0.12` or beats are absent.

- **Rationale**: Eliminates the `+95 ms` systematic lag at its source, tightens perceptual exit error to `<= 35 ms` (`>= 90%` of rings), and replaces erratic beat skipping with true half-time (`2×`) musical cadence on slower passages.
- **Alternatives Considered**: Anchoring rings purely to `camera.z == ring.z` (rejected — under wide FOV / `10.5 m` ring radius, visual screen-exit occurs noticeably before center crossing and depends on FOV/speed, whereas accurate frustum-exit solving with `lead = 0` aligns directly with the perceptual whoosh-past).

---

## R3. Solar Corona Conduit Clearance & Atmospheric Depth Perspective (FR-005)

- **Observed v10 Root Causes**:
  - `SPIRE_FRAG` and `FAR_SPIRE_FRAG` faded conduits over `uStarRadiusRad * [1.05, 1.65]` while the star's prominences and luminous corona extend to `2.28 * uStarRadiusRad` (`2.34` proxy quad).
  - `spireMat` and `farSpireMat` used `depthWrite: true`, stamping opaque depth bars into the god-ray occlusion mask and nebula depth buffer even for fading corona fragments.
  - Placement clearance checked only `14°` at `ds` and `ds - 100 m`, while conduits rendered as solid pitch-black silhouettes out to `2,100 m` with zero atmospheric haze and no collar/specular detail in `FAR_SPIRE_FRAG`.

- **Decision**:
  1. Expand fragment solar corona clearance in `SPIRE_FRAG` and `FAR_SPIRE_FRAG` to `smoothstep(uStarRadiusRad * 1.85, uStarRadiusRad * 2.85, starAng)`, set `depthWrite: false` on `spireMat` and `farSpireMat` (eliminating depth-mask god-ray bars across the corona), and widen placement clearance (`SPIRE_STAR_CLEARANCE_DEG = 20.0°` checked at `ds`, `ds - 120`, and `ds - 260 m`).
  2. Bind `tNebulaCube` and `uAccentColor` on both conduit materials; beyond `550–650 m`, progressively blend distant conduits into local background nebula atmosphere (`haze = smoothstep(550.0, 1220.0, dist)`) and dissolve smoothly to `0` over **`780–1,380 m`** (replacing harsh `1,760–2,100 m` black silhouettes).
  3. Pass `vSpireMeta` into `FAR_SPIRE_FRAG` and enrich medium-range (`120–750 m`) fluted/collared specular bevel highlights so flanking conduits read as monumental deep-space industrial columns.

- **Rationale**: Covers the entire `2.28×` solar corona cleanly with zero severed bar stubs, blends distant architecture organically into cosmic depth, and costs zero extra draw calls or render passes.
- **Alternatives Considered**: Removing conduits near Ring Stretches altogether (rejected — monumental flanking conduits are a core architectural signature of The Solar Loom).

---

## R4. Far Ring Dissolution, Floating Ring Solar Fade & Pure Far-Track Horizon (FR-006)

- **Observed v10 Root Causes**:
  - `FAR_RING_FRAG`'s `380–660 m` fade was unreachable (discarded `< 660 m`), near `RING_FRAG` ran solid to `780 m` without `profileVis`, and `farAlpha` persisted to `1,350 m` causing coiled-spring stacking on curves.
  - `torusMat` (floating off-track rings) was opaque with zero `uStarRadiusRad` solar-disc dissolution.
  - The far highway exhibited three distinct defects: (1) a 4×–10× luminance/alpha cliff and `0.5 m` chord sagitta mismatch across the `660–780 m` IGN dither handover (stitch dots), (2) non-monotonic `sideView` + noisy `dFdx/dFdy` tangents causing detached S-bend curved hooks/sickles, and (3) unattenuated grazing Fresnel specular extending to `1,650 m` creating sharp straight spear tips.

- **Decision**:
  1. **Tunnel Rings**: Shift mega-ring handover closer (`uRingHandover = [420, 520] m`), add matching `profileVis` (`smoothstep(0.30, 0.76, faceAlign)` ramping over `260–540 m`) to both `RING_FRAG` and `FAR_RING_FRAG`, and shorten full far-ring dissolution to **`560–900 m`** (down from `850–1,350 m`).
  2. **Floating Off-Track Rings**: Bind `uStarRadiusRad` to `torusMat`, switch to `transparent: true, depthWrite: false`, and dissolve smoothly across the solar disc via `smoothstep(uStarRadiusRad * 1.15, uStarRadiusRad * 1.95, starAng)`.
  3. **Far Glass Highway**:
     - Bake exact spline forward tangent `aTangent` (`vec3`) into both near and far ribbon geometries in `geometry.ts` (eliminating `dFdx/dFdy` derivative noise) and increase `FAR_RIBBON_SAMPLES` from `18` to `32` (`11.25 m` chords, cutting curve sagitta error by `~3.2×`).
     - Match `railFade` (`pow(1.0 - smoothstep(260.0, 680.0, dist), 1.8)`) and outer-edge brightness identically in `RIBBON_FRAG` and `FAR_RIBBON_FRAG`, replacing the binary IGN seam with a smooth complementary alpha cross-fade over `[520, 640] m` (`farRibbonMat.depthWrite = false`).
     - Shorten far highway dissolve to **`520–1,080 m` straight** and **`380–760 m` curving sideways**, enforce monotonicity along arc-length ahead `vArcAhead = vSegDist - uCamDist` (preventing S-bend hook re-emergence), and attenuate grazing Fresnel/specular reflections by `horizonAlpha * smoothstep(980.0, 420.0, dist)` (eliminating straight spear tips).

- **Rationale**: Eliminates all four geometric horizon artifacts simultaneously with negligible triangle overhead (`+~280` tris per far segment) and zero new render passes.
- **Alternatives Considered**: Raising near-ribbon stream distance to `1,600 m` and removing far ribbon (rejected — multiplies near vertex/memory budget and still would not fix straight spear tips or curved foreshortening).

---

## R5. Balanced Multi-Climax Choreography, Comet Drop Coverage, Corkscrew Framing & Organic Transitions (FR-007, FR-008)

- **Observed v10 Root Causes**:
  - `buildCorridorZones()` (`analysis.ts:2429-2631`) had a dead parity branch (`pRings.hasBoth === pAst.hasBoth`), used broad `meanHeat >= 0.48` instead of true hot climax/peak windows, and let `closeExcessNonCometGaps()` reverse parity fixes; its `[anchor - 6, anchor + 8]` Comet reserve was skipped by gap closing, creating `30+ s` empty drops.
  - `introPhysicalStartS` was a fixed `+12 s` offset (`200–400 m` ahead at `t = 20 s`), causing mid-screen stipple pop-in across `t = 20–22.5 s`, and `emitCanyonPillarsForRange()` lacked `introPhysicalStartS` gating.
  - `360°` corkscrew rolls orbited the star at wide `cRad = 0.50..0.84` with `minAllowedY = -0.96`, dragging the star deep behind the foreground track rails.
  - `ASTEROID_FRAG` and `FAR_ASTEROID_FRAG` had zero `uStarRadiusRad` or zone-state suppression, letting far upcoming small asteroids speckle the solar disc during open-sky and Ring stretches.

- **Decision**:
  1. **Multi-Climax Parity**: Track true hot climax/peak windows (`overlapsClimaxSpan || peakHeat >= 0.62`); when `2+` hot climax windows exist, ensure strict alternation covers at least one hot climax in a Ring Stretch and one in an Asteroid Stretch (allowing controlled buffer insertion or splitting an overlong `>= 32 s` span when needed) and re-validate parity **after** gap sealing while preserving permanent `worldSeed` determinism.
  2. **Comet Drop Coverage**: Tighten the post-peak Comet open-sky reserve to `[anchor - 5.0 s, anchor + 4.5 s]` (scaled on `< 50 s` tracks) and bound any trailing open-sky gap after `anchor` to `<= 14.0 s` (`<= 16 s` SC-005 budget) while keeping conduits suppressed across the full active Comet window `[comet.startS, comet.endS]`.
  3. **Organic Post-Intro Emergence**: Gate `emitCanyonPillarsForRange()` by `ts >= analysis.introPhysicalStartS`, and anchor `introPhysicalStartS` on normal tracks (`>= 50 s`) by **horizon distance ahead of `introClearS`** (`d(introClearS) + 720 m`, clamped within `[introClearS + 14.0, min(musicEndS * 0.45, introClearS + 32.0)]`) so first corridor structures sit beyond the far dissolve threshold at `t = 20.0 s` and emerge organically out of the horizon as the camera approaches rather than stipple-popping mid-screen.
  4. **Corkscrew Solar Framing**: Tighten `inCorkscrew` star orbit radius `cRad` in `path.ts` from `min(0.84, rFrac * 0.92)` to `min(0.46, rFrac * 0.56)` and raise the corkscrew vertical safeguard floor from `-0.96` to `-0.52`, cutting deck-occlusion duration while preserving dramatic full `360°` rolls.
  5. **Upcoming Asteroid Solar Suppression**: Bind `uStarRadiusRad` and smooth zone blend `uAsteroidZoneBlend` (`1.0` inside Asteroid Stretches, `0.0` in Open/Rings with `±1.5 s` ramp) on `astMat` and `farAstMat`; attenuate/discard distant (`> 240 m`) rocks falling within `uStarRadiusRad * 1.45` whenever `uAsteroidZoneBlend < 0.99`.

- **Rationale**: Preserves strict alternation, permanent song identity, and `>= 50%` visibility invariants while fixing every pacing and transition jarring point.
- **Alternatives Considered**: Breaking `rings <-> asteroids` alternation to force variety (rejected — violates FR-007 strict alternation requirement).

---

## R6. Reflective Glass Deck Engraving, Sleek Aerodynamic Edge Fins & Smoked-Glass Balance (FR-009a)

- **Observed v10 Root Causes**:
  - `trussDiagA/B` and `trussCross` in `RIBBON_FRAG` lacked `detailKeep`, and `aaLine()` saturated to solid `1.0` whenever `fw >= 0.5 / width`.
  - `buildBracketGeometry()` rose `0.72 m` above the guardrail in an outward horn, and `HARDWARE_FRAG` reflected synthesized non-void violet `tNoise` + cyan Fresnel = lilac glare.
  - `glassAlpha` dropped to `0.46` in golden regime, and the opaque `isKeel` triangles failed the depth test behind `depthWrite: true` glass deck triangles emitted earlier in the index buffer.

- **Decision**:
  1. Add Nyquist screen-space derivative roll-off `aaFade = 1.0 - smoothstep(0.28, 0.72, fw)` to `aaLine()` and multiply all diagonal truss and trace lines by `detailKeep = 1.0 - smoothstep(95.0, 310.0, dist)`.
  2. Reshape `buildBracketGeometry()` into sleek, low-profile rearward-swept aerodynamic fins integrated flush along the outer guardrail (`|x| = 4.04..4.34`, `y = 0.10..0.46`, elongated aft sweep `halfZ = 0.62 -> 0.14`), and update `HARDWARE_FRAG` to sample real `tNebulaCube` with dark brushed titanium-graphite albedo `(0.015, 0.018, 0.024)` and restrained Fresnel (zero lilac/purple reflection cast).
  3. Raise smoked-glass base opacity in `RIBBON_FRAG` (`mix(0.68, 0.80, wBlue * 0.5 + wRed * 0.4) + 0.24 * fresnel + centerSmoke + deckPattern * 0.28`, clamped `<= 0.95`) so lower mega-ring arcs softly glimmer beneath the deck without overpowering luminous deck circuitry.

- **Rationale**: Unifies highway surface, rails, and aerodynamic edge fins into one cohesive dark-metallic smoked-glass material language with zero extra draw calls.
- **Alternatives Considered**: Deleting lateral edge brackets entirely (rejected — aerodynamic edge fins provide essential motion parallax and structural silhouette along the glass ribbon).

---

## R7. Cool-Regime Astronomical Nebula Veils & Pixel-Free Volumetric Cloud-Track Blending (FR-009b)

- **Observed v10 Root Causes**:
  - `NEBULA_BAKE_FRAG` stacked 3× sharp `ridgedFbm` curls with steep `smoothstep(0.44, 0.90)` and aggressive `ionRim` outlines amplified 5× by `SKY_DOME_FRAG` in cool regime.
  - Volumetric clouds suffered 5 compounding defects along the glass track edge: half-res `2×2 min()` depth dilation + hard `discard`, zero depth-proximity feathering, depth-unaware 3×3 blur, depth-unaware bilinear upsample in `FINAL_FRAG`, and zero corridor clearance (`rxScale > latDist` engulfing the track).

- **Decision**:
  1. In `NEBULA_BAKE_FRAG`, replace hard `ridgedFbm` curl dominance with smooth multi-scale `softFbm` atmospheric gas veils (`0.78` weight) + subtle soft wisps (`0.22` weight), broaden mask transitions (`smoothstep(0.32, 0.92)`), retain `galBand` confinement (`65%–70%` velvet-black void), and soften cool-regime `ionRim` contrast in `SKY_DOME_FRAG`.
  2. In `geometry.ts` (`emitCanyonPillarsForRange`), enforce physical track clearance `latDist >= rxScale + 28.0` (`rxScale ∈ [52..92] m`) so volumetric ellipsoids frame the highway without physically slicing across the reflective glass deck.
  3. In `CANYON_PILLAR_FRAG`, replace `2×2 min()` dilation with center-texel depth + smooth `22 m` per-step depth-proximity feathering (`smoothstep(0.0, 22.0, sceneDist - t)`).
  4. Bind the existing `sceneTarget.depthTexture` to `NEBULA_BLUR_FRAG` and `FINAL_FRAG` (`post.ts`) for lightweight **depth-aware bilateral blur + bilateral upsample** (zero new render targets, zero new passes) so open-sky nebula glow never bleeds blocky 2×2 pixel staircases onto the track edge.

- **Rationale**: Fixes all five sources of stair-stepped track/cloud seams at their exact GPU pipeline stages while keeping the exact same `1/2`-res render budget (`60 FPS` at `1080p`).
- **Alternatives Considered**: Ray-marching volumetric clouds at full `1080p` resolution (rejected — 4× fragment cost threatens `60 FPS` mobile/mid-range GPU budget).

---

## R8. Translucent Prismatic Ice Crystals & Narrow Two-Stage Volcanic Lava Fissures (FR-009c)

- **Observed v10 Root Causes**:
  - `buildCrystalShardGeometry()` used a near-spherical `OctahedronGeometry(0.96, 1)` (`~1.4:1` aspect) and opaque `CRYSTAL_FRAG` with a bright `0.48` shadow floor + wide `pow(1-ndotv, 2.2)` white Fresnel (matte gray-white polyhedra).
  - `ASTEROID_FRAG` volcanic lava used low-freq F1 Worley blobs that widened inside `< 140 m`, multiplied away the crimson stage via `veinOuter`, and blew out to flat yellow under ACES/bloom (`9.3` HDR peak).

- **Decision**:
  1. Replace `buildCrystalShardGeometry()` (`scene.ts`) with a sharp flat-faceted **elongated hexagonal prism with tapered bipyramidal tips** (paired with elongated instance scaling `sy / sx ≈ 3.4..4.6` in `geometry.ts` while preserving safe collision radii).
  2. Upgrade `crysMat` / `CRYSTAL_FRAG` to `transparent: true, depthWrite: false` with `tNebulaCube` refraction, deep translucent glacial sapphire interior `(0.015, 0.045, 0.11)`, crisp `pow(1 - ndotv, 3.8)` icy cyan-blue Fresnel edges, solar subsurface glow, and sharp multi-facet specular glints (`pow(ndoth, 110.0)`).
  3. Replace F1 Worley blobs in `ASTEROID_FRAG` with **dual domain-warped ridge-crevice fissures** (`1.0 - abs(n * 2.0 - 1.0)`) that stay razor-narrow at close range (`< 120 m`) and composite two cleanly separated glowing stages: crimson fissure walls (`smoothstep(0.84, 0.93)` × `(1.85, 0.11, 0.015)`) framing narrow incandescent amber-white magma cores (`smoothstep(0.945, 0.988)` × `(4.2, 2.35, 0.72)`).

- **Rationale**: Elevates the two closest foreground materials (`< 120 m`) to cohesive high-craft stylization with minimal vertex/ALU delta.
- **Alternatives Considered**: Adding secondary normal/emissive texture maps for asteroids (rejected — 3D procedural `tNoise` ridge crevices remain seamless across arbitrary rock geometry with zero VRAM increase).

---

## R9. Black Hole Compositional Breathing Room & Banked-Flight Alignment (FR-010a)

- **Observed v10 Root Causes**:
  - `bhAnchorS` targeted the longest `climaxSpan` midpoint, colliding directly with `corkscrew-360` rolls.
  - `computeBlackHoleFlyby()` placed the Black Hole at `latDist = 640..740 m`, `fwdOff = 120..200 m` (`~77°` off-axis, pinned to viewport edge at moderate FOV).
  - `emitAsteroidsForRange()` and asteroid shaders had zero angular clearance around the Black Hole during `anchor ± 6 s`.

- **Decision**:
  1. Coordinate `rollEvents` with `bhEvent` in `analysis.ts`: whenever a `corkscrew-360` burst overlaps `[bhEvent.anchorTimeS - 5.5, bhEvent.anchorTimeS + 5.5]`, yield/re-phase the burst so peak Black Hole approach aligns with a dramatic `±35°–50°` **banked-flight breather** without lowering camera speed or FOV.
  2. Refine `computeBlackHoleFlyby()` placement (`fwdOff = 480..580 m`, `latDist = 290..360 m`, `elev = 110..175 m` -> `~30°–38°` off-axis compositional sweet spot while preserving `>= 380 m` track clearance, `>= 28°` star/galaxy clearance, and clean rear exit by `endS`).
  3. Enforce `>= 18.0°` foreground asteroid clearance (`BH_ASTEROID_CLEARANCE_DEG = 18.0`) during `[anchor - 6.0 s, anchor + 6.0 s]` in both `emitAsteroidsForRange()` (placement-time check with bit-exact near/far parity) and lightweight `uBhDir` / `uBhClearStrength` attenuation in `ASTEROID_FRAG` / `FAR_ASTEROID_FRAG`.

- **Rationale**: Protects the signature Relativistic Black Hole's compositional framing and sightlines even during dense asteroid belts and intense climaxes without altering pacing energy.
- **Alternatives Considered**: Forcing an open-sky corridor zone over the entire Black Hole window (rejected — breaks alternating Ring/Asteroid pacing and risks violating multi-climax coverage).

---

## R10. Olive-Free Thermal Bridge & Immaculate Contemplative Calm Ending (FR-010b)

- **Observed v10 Root Causes**:
  - Linear RGB interpolation between `aqua (0.04, 1.00, 0.74)` and `champagne (1.00, 0.84, 0.14)` spiked green channel dominance (`G = 0.92` vs `R = 0.52, B = 0.44` in accent; `0.44` vs `0.335/0.31` muddy olive in pores).
  - `starHeat` ignored `analysis.isCalmEnding`, lingering inside `[0.28, 0.42]` for `3–6 s` during calm finales.

- **Decision**:
  1. Recalibrate the intermediate `aqua` and `champagne` palette stops in both `SOLAR_PALETTE_GLSL` (`shaders.ts`) and `evalStarColors()` (`scene.ts`) so `B >= G` at the cerulean-aqua stop and `R >= G` at the warm champagne-pearl stop, guaranteeing **`G <= max(R, B) + 0.035`** across `100%` of `heat ∈ [0, 1]` (zero muddy olive-green cast across core, accent, rim, and pores while preserving vibrant cool-to-warm chroma).
  2. When `analysis.isCalmEnding === true` (`musicEndS >= 18`), apply a smooth stateless cool-down damping envelope across `[musicEndS - 11.0, musicEndS - 1.5]` so `starHeat` cools cleanly back to tranquil deep-space blue (`<= 0.14`) before the final frames and 5-second epilogue, complemented by the spear-free straight highway dissolution from R4.

- **Rationale**: Eliminates both the chromatic root cause (green-dominant linear RGB bridge) and the temporal root cause (sluggish post-climax thermal inertia during calm endings) without altering the three core thermal regimes.
- **Alternatives Considered**: Converting all shader color ramps to OKLab/HSV per fragment (rejected — unnecessary ALU complexity when properly balanced cerulean-aqua and champagne-pearl linear stops mathematically prevent green channel excess everywhere).
