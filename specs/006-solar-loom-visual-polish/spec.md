# Feature Specification: The Solar Loom — Free Orbital Motion, Beat-Synced Floating Rings, Asteroid Realism & Spaced Celestial Galaxies

**Feature Branch**: `002-solar-loom-scenario` (feature directory: `specs/006-solar-loom-visual-polish`)

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "Eight targeted visual, spatial, and musical improvements for The Solar Loom: (1) enforce wide visual separation between background galaxies while keeping 3–4 visible galaxies staggered along the journey from distant/small to near/large with minimum center separation >= 1.4 × (rA + rB) + 6°; (2) reduce brightness of smaller galaxies so they stay crisp and legible instead of turning into white blurs while keeping large galaxies bright; (3) prevent galaxies from vanishing while still visible on screen so they only disappear after completely exiting view; (4) fix ice asteroids so they reflect sunlight with clear faceted shadows instead of looking self-luminous and flat; (5) refine fire asteroids to have fewer, much more intense glowing lava veins over darker, less reflective volcanic rock; (6) ensure every dedicated ring stretch contains at least 10 floating off-track rings; (7) synchronize those floating rings with the music's beat so they glow brighter and physically vibrate in rhythm using scenario-isolated beat detection that remains completely independent from other scenarios; and (8) make the orbital highway move freely and unpredictably according to each song's acoustic signature — climbing high, diving low, and sweeping far left and right — constrained only by keeping at least 50% of the living star visible on screen."

## Clarifications

### Session 2026-12-03 (Pre-Specification User Decisions)

- Q: Should minimum galaxy separation override the `3–4` visible galaxies rule when space feels tight? → A: Both hold simultaneously. Because the journey moves along a route from point A to point B, galaxies must not spawn bunched together; instead, each new galaxy spawns farther away (smaller) while earlier galaxies approach closer (larger) and exit, continuously maintaining `3` to `4` visible galaxies (a mix of smaller and larger) across distinct sky regions.
- Q: How should the visual "millions of kilometers" separation between galaxies be formally expressed? → A: Minimum angular separation between any two simultaneously active galaxy centers of at least `1.4 × (rA + rB) + 6°` (where `rA` and `rB` are their apparent angular radii).
- Q: Should beat detection be moved into a shared module reused by both `Voxel Dreamscape` and `The Solar Loom`? → A: No. Beat detection MUST remain strictly isolated inside `The Solar Loom` (creating its own independent beat-detection logic without sharing or modifying `Voxel Dreamscape`), so future changes to one scenario can never break another.
- Q: Should the solar visibility constraint keep the entire living star inside the screen or retain the `>= 50%` visibility rule? → A: Retain the rule that at least `50%` of the living star MUST remain visible on screen.

### Session 2026-12-03

- Q: How should the 10 or more rings be distributed along each dedicated ring stretch (10–15 s)? → A: The rings in question are the smaller floating off-track rings hovering farther away from the orbital highway (not the large track-encircling portal tunnels, which stay unchanged). Their exact spacing and distance along the stretch do not need to follow a rigid tunnel or beat grid, as they hover off-track and visibly vibrate in rhythm with the music.
- Q: How fast and sharp should climbs, dives, and turns be allowed to be when the music changes direction? → A: Option B — Relax turning comfort bounds slightly to `<= 20°/s` turn rate and `<= 35°/s²` turn acceleration (while keeping `<= 60°/s` roll rate and `<= 60°/s²` roll acceleration) to enable more agile, dramatic maneuvers.
- Q: What should the physical vibration on the floating rings look like when each musical beat hits? → A: Option A — Unison radial pulse with resonant rim vibration: on each beat, all visible floating rings expand slightly outward and vibrate crisply along their rim (like a struck resonant hoop/gong) while glowing noticeably brighter, then settle smoothly before the next beat.
- Q: During calm non-silent passages (such as a soft intro or quiet verse), should the orbital highway still roam freely off-center or gently recenter toward the living star? → A: Option A — Remain free to roam off-center throughout all non-silent passages (moving more slowly and gently within the available field of view without pulling back toward the star), settling straight and level only during complete silence.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Free, Unpredictable Music-Shaped Orbital Highway With ≥50% Solar Visibility (Priority: P1)

Instead of repeatedly pulling back toward the living star and hovering near the center of the screen, the orbital highway feels genuinely free, dramatic, and unique to every song. Guided by each track's individual acoustic signature and deterministic world identity, the route climbs steeply upward, dives deeply downward, and sweeps far to the left and far to the right in unpredictable sequences — holding bold off-center trajectories without an artificial pendulum pull back through the solar center. The living star remains physically anchored in deep space, and the sole framing boundary governing the route is that at least `50%` of the living star stays visible within the reference viewing frame throughout the entire journey.

**Why this priority**: The motion of the orbital highway shapes every second of the experience. Eliminating the residual pull toward the star and unlocking bold climbs, dives, and wide lateral sweeps transforms the sensation of flying through space and gives every song a distinct spatial journey.

**Independent Test**: Can be validated by running multiple acoustically distinct songs (and distinct seeds) and verifying that each route produces bold, varied climbs, dives, and wide left/right sweeps that linger off-center near the edges of the allowed solar viewing envelope rather than gravitating back toward the center, while keeping at least `50%` of the living star visible at `100%` of timestamps (including during `360°` corkscrew rolls).

**Acceptance Scenarios**:

1. **Given** two songs with contrasting acoustic signatures (e.g., an intense percussive track vs. a flowing melodic track), **When** comparing their orbital paths over time, **Then** each song generates a distinct, non-repetitive sequence of high climbs, deep dives, and wide left/right sweeps rather than cycling predictably back toward the star center.
2. **Given** a dynamic track entering wider field-of-view passages and high-energy sections, **When** the route climbs upward, dives downward, or sweeps laterally, **Then** the route takes full advantage of the available viewing space — letting the living star drift all the way toward any edge or corner of the screen — without being globally flattened by a single sharp turn elsewhere in the track.
3. **Given** any moment along the entire track (including steep climbs, deep dives, wide lateral arcs, and `360°` corkscrew rolls), **When** observing the living star within the reference viewing frame, **Then** the star remains physically stationary against the background stars and at least `50%` of its disk stays visible at `100%` of timestamps.
4. **Given** a calm non-silent passage (such as a quiet intro or soft verse), **When** following the orbital highway, **Then** the route continues wandering freely off-center at a gentler, unhurried pace within the available viewing space without pulling back to center the star; only a completely silent track (and the existing `5 s` post-music epilogue) settles straight and level with steady baseline framing.

---

### User Story 2 - Abundant, Beat-Synchronized Floating Rings (≥10 Off-Track Rings With Rhythmic Glow & Vibration) (Priority: P1)

Whenever the orbital journey enters a dedicated ring stretch, the surrounding space comes alive with **at least 10 smaller floating rings** hovering freely off to the sides, above, and below the orbital highway (distinct from the larger track-encircling portal tunnels, which keep their existing form). Instead of appearing as a sparse handful of silent dark rings, these floating rings populate every dedicated ring stretch in abundance and react directly to the song's rhythm: on each musical beat, they glow noticeably brighter and physically vibrate in sync with the pulse — across calm, cruise, and climax sections alike — while remaining completely self-contained within **The Solar Loom** without touching or coupling to any other scenario.

**Why this priority**: Floating off-track rings are a signature visual motif of dedicated ring stretches in **The Solar Loom**, yet today they appear far too rarely and remain visually static with zero musical response. Ensuring at least `10` floating rings per dedicated ring stretch with unmistakable beat-locked glow and vibration makes the surrounding cosmos pulse physically with the music.

**Independent Test**: Can be validated by traversing dedicated ring stretches across cool, cruise, and hot/climax tracks, counting at least `10` floating off-track rings in every dedicated ring stretch (with zero rocky asteroids inside and existing portal tunnels preserved), observing clear brightness pulses and physical rhythmic vibration aligned to the song's beat outside as well as inside climaxes, and confirming zero changes to `Voxel Dreamscape` or `Synthwave Dimension`.

**Acceptance Scenarios**:

1. **Given** any non-silent track entering any dedicated ring stretch (whether cool, cruise, or hot climax, and slow or fast), **When** counting the floating off-track rings placed across that stretch, **Then** the stretch contains **at least 10 floating off-track rings** hovering naturally around the highway while preserving existing track-encircling portals, `100%` separation from rocky asteroids, and keeping the `>= 6.0 m` viewer safety clearance completely clear.
2. **Given** a rhythmic song playing through a dedicated ring stretch (including non-climax passages), **When** each musical beat hits, **Then** all visible floating rings respond in unison — noticeably brightening while pulsing slightly outward with a crisp resonant vibration along their rims that decays smoothly before the next beat, rather than staying static or reacting erratically to unrelated high-frequency noise.
3. **Given** a very calm or beatless ambient passage during a dedicated ring stretch, **When** traversing the stretch, **Then** at least `10` floating rings still appear and display gentle, non-jarring organic responsiveness without freezing or strobing erratically.
4. **Given** a completely silent track, **When** played from start to finish, **Then** zero floating rings appear and no beat pulsation triggers.

---

### User Story 3 - Realistic Sunlight-Lit Ice Asteroids & High-Contrast Dark Volcanic Fire Asteroids (Priority: P1)

Asteroids inside dedicated asteroid stretches look tangibly physical and naturally lit by the living star while preserving their exact sculpted shapes and size distribution. In calm, cool passages, icy asteroids no longer glow as if emitting their own light or look like flat painted stones: their sunlit faces catch crisp bright reflections from the living star, while faces turned away from the star drop into authentic cool shadow with clear faceted volume and zero artificial glowing aura. In hot, intense passages, volcanic fire asteroids feature noticeably darker, matte-like volcanic stone that reflects far less sunlight, carved by fewer, sparser, and much more intensely incandescent molten lava veins that burn brightly against the dark rock.

**Why this priority**: Asteroids occupy a large portion of foreground and midground screen area during asteroid stretches. Fixing self-luminous flat ice rocks and overly bright, noisy lava rocks immediately elevates the visual polish and depth perception of the entire scenario.

**Independent Test**: Can be validated by inspecting close-range, mid-range, and distant asteroids across both a cool/calm asteroid stretch and a hot/intense asteroid stretch, confirming natural sunlight-driven light-and-shadow contrast across faceted ice surfaces (dark shaded back faces, zero self-glow aura) and darker matte volcanic stone with fewer, sharper, more brilliant molten veins on fire asteroids, with zero changes to asteroid silhouettes or sizes.

**Acceptance Scenarios**:

1. **Given** an icy asteroid in a calm/cool asteroid stretch viewed at close, mid, or distant range, **When** inspecting its sunlit side versus the side facing away from the living star, **Then** the sunlit faces reflect bright icy starlight while the opposite faces fall cleanly into deep shadow with distinct faceted relief — never appearing self-illuminated, shadowless, flat, or ringed by an artificial glow halo.
2. **Given** a molten fire asteroid in a hot/intense asteroid stretch viewed at close, mid, or distant range, **When** inspecting its surface, **Then** the pure volcanic rock is substantially darker and far less reflective than before, and the molten lava forms fewer, sparser veins where each individual vein glows with dramatically higher intensity.
3. **Given** any asteroid stretch across any track, **When** inspecting asteroid geometry and spacing, **Then** every asteroid retains its exact existing sculpted shape, diameter range, density, and safe clearance from the viewer and orbital highway.

---

### User Story 4 - Well-Spaced, Balanced-Luminance, Screen-Aware Background Galaxies (Priority: P2)

The deep-space sky feels genuinely vast and astronomically coherent. Across the entire journey from point A to point B, **3 to 4 spiral galaxies** are continuously visible — a balanced mix of smaller distant galaxies emerging ahead and larger closer galaxies drifting toward the edges — without ever bunching together. Any two simultaneously visible galaxies maintain wide angular separation across the sky (reading visually as millions of kilometers apart). Smaller, more distant galaxies render with restrained, crisp luminance so their spiral arms and cores remain distinct rather than blowing out into white blurs, naturally gaining luminous presence as they grow larger. Finally, no galaxy ever blinks or fades out while still visible on screen: every galaxy stays alive until it has completely exited past the edges of the viewing frame.

**Why this priority**: Background galaxies frame every vista across the entire song. Preventing clustered galaxies, whiteout small-galaxy smudges, and mid-screen disappearances eliminates the three remaining visual breaks in the celestial backdrop.

**Independent Test**: Can be validated across full-length tracks (including high-FOV climaxes and sweeping off-center turns) by confirming: `3–4` simultaneously visible galaxies staggered from distant/small to near/large; angular separation of at least `1.4 × (rA + rB) + 6°` between every pair of concurrent galaxies; subdued, smudge-free luminance on smaller galaxies compared to larger ones; and zero galaxies fading out or vanishing while any part remains inside the viewing frame.

**Acceptance Scenarios**:

1. **Given** any moment along a full-length or short track, **When** observing the deep-space sky, **Then** `3` to `4` spiral galaxies are visible simultaneously in a staggered depth progression (some smaller and farther away, others larger and closer), and every pair of simultaneously active galaxies maintains center-to-center angular separation of at least `1.4 × (rA + rB) + 6°` (in addition to existing clearance from the living star and any active black hole).
2. **Given** a smaller/distant galaxy and a larger/closer galaxy visible in the same frame, **When** comparing their brightness and clarity, **Then** the larger galaxy remains bright and detailed while the smaller galaxy renders with noticeably softer luminance — preserving recognizable spiral structure with zero overexposed white-blur washout.
3. **Given** any visible galaxy approaching the edge of the screen during sweeping turns or widened climax field of view, **When** tracking it through the end of its lifecycle, **Then** it never fades out or vanishes while any portion of it is still visible on screen; it disappears only after gliding completely outside the viewing frame, as a new distant galaxy emerges elsewhere in an unobstructed sky region.

---

### User Story 5 - Scenario Isolation, Deterministic Replay & Everyday-Hardware Smoothness (Priority: P3)

All eight improvements strictly uphold Sonora's architectural principles and zero-regression standards. **The Solar Loom** advances cleanly to scenario version `6` so identical audio bytes reproduce bit-identical orbital routes, galaxy schedules, ring placements, beat pulses, and asteroid visuals — and evaluating any arbitrary timestamp reconstructs the exact same world state regardless of playback order or frame rate. Beat tracking and all new logic remain `100%` isolated inside **The Solar Loom**, leaving `Synthwave Dimension`, `Voxel Dreamscape`, and shared Sonora controls completely untouched, while sustaining the `60 FPS` at `1080p` target with zero new external dependencies.

**Why this priority**: Guarantees long-term stability, deterministic reproducibility, zero cross-scenario breakage, and smooth performance across desktop and mobile devices.

**Independent Test**: Can be validated by running deterministic replay and out-of-order timestamp reconstruction checks across all updated systems, confirming zero modifications to other scenarios' behavior, verifying all automated quality checks pass across every scenario, and checking `60 FPS` smoothness and resource cleanup during live playback.

**Acceptance Scenarios**:

1. **Given** identical audio file bytes evaluated twice or queried out of chronological order, **When** comparing route poses, galaxy positions/visibility/separation, ring placements, beat pulse states, and asteroid identities, **Then** all outputs match identically under scenario version `6`.
2. **Given** `Voxel Dreamscape` and `Synthwave Dimension`, **When** running their verification suites and live playback, **Then** neither scenario is altered and `100%` of their visual, musical, and behavioral traits remain unchanged.
3. **Given** **The Solar Loom** running through an abundant `>= 10`-floating-ring beat-synced stretch, a dense lava/ice asteroid stretch, and a high-FOV climax with spaced galaxies at `1080p`, **When** monitoring frame pacing and memory lifecycle, **Then** the experience targets smooth `60 FPS` with zero visual glitches, zero leaked resources on exit, and zero new external dependencies.

---

### Edge Cases

- **Very slow, cool, hot, or short dedicated ring stretch (e.g., `60 km/h` for `10 s` = `~167 m`, cool valley, intense climax, or a `< 30 s` track)**: The stretch must still contain at least `10` floating off-track rings distributed naturally off the orbital highway without overlapping each other, intersecting track-encircling portals, or invading the viewer's `>= 6.0 m` clearance cylinder, while preserving `0` asteroids inside the stretch.
- **Beatless ambient track or irregular rhythm during a dedicated ring stretch**: When no reliable rhythmic beat grid exists, placement still guarantees `>= 10` floating off-track rings and their glow/vibration falls back gracefully to smooth low-frequency musical motion without erratic flickering or total stillness.
- **Sweeping off-center turn right before a galaxy's scheduled exit**: If the track curves toward a galaxy that was approaching the edge of the screen, that galaxy MUST remain visible and continue progressing until it actually passes completely outside the viewing frame; meanwhile, newly spawned distant galaxies pick unobstructed sky quadrants maintaining `>= 1.4 × (rA + rB) + 6°` separation from all currently active galaxies (including the extended one).
- **Tight low-FOV calm valley (`~62°`) with living star plus 3–4 visible galaxies**: Staggered spawning places newly born galaxies farther away (smaller apparent radius) in unobstructed regions opposite the living star, ensuring `3–4` visible galaxies fit cleanly on screen while strictly obeying `>= 1.4 × (rA + rB) + 6°` separation from each other and safe clearance from the star.
- **`360°` corkscrew roll combined with an off-center route**: As the viewing frame rotates `360°` around the travel direction, the route continuously honors the `>= 50%` living-star visibility guarantee throughout the entire roll without snapping back to center before or after the roll.
- **Single sharp musical transition along an otherwise smooth track**: Enforcing turning comfort bounds must adjust curvature locally around the sharp transition rather than flattening climbs, dives, and curves across the rest of the song.
- **Distant-to-near transition on ice and fire asteroids**: Both the realistic sunlit/shadowed ice look and the darker matte rock + sparse intense lava veins must match seamlessly across distant, mid-range, and close-range views so asteroids never abruptly brighten, flatten, or shift texture tone as they approach.
- **Complete silence or near-silent track**: Zero rings and zero rocky asteroids appear; the orbital highway remains calm and steady; `3–4` well-spaced, properly scaled and softly lit galaxies remain present in the sky without vanishing on screen.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Background Galaxies — Spacing, Small-Scale Brightness & Screen-Aware Lifecycle
- **FR-001 (Guaranteed Minimum Inter-Galaxy Separation)**: Every pair of simultaneously active background spiral galaxies MUST maintain a center-to-center angular separation of at least `1.4 × (rA + rB) + 6°` (where `rA` and `rB` are their apparent angular radii at that moment), in addition to preserving existing angular clearance from the living star and any active black hole.
- **FR-002 (Continuous 3–4 Staggered Galaxy Presence Along the Journey)**: The sky MUST continuously display `3` to `4` visible spiral galaxies (a varied mix of smaller/distant and larger/closer scales, preserving existing oblique 3D orientation and rhythm-synced spin). Galaxies MUST spawn in staggered depth along the journey from point A to point B — a new distant galaxy emerging in a clear sky region as an earlier galaxy approaches and grows — rather than spawning bunched together.
- **FR-003 (Size-Scaled Galaxy Luminance Without Whiteout Blur)**: Galaxy brightness MUST scale smoothly with apparent size so large galaxies remain luminous and detailed while smaller/distant galaxies render noticeably dimmer with controlled core intensity, preventing small galaxies from blowing out into an overexposed white blur or halo smudge.
- **FR-004 (Off-Screen-Only Galaxy Disappearance)**: No galaxy may fade out or disappear while any part of it remains visible within the viewing frame; every galaxy MUST persist along its progression until its full visible extent has exited beyond the screen borders, even during sweeping turns or widened climax field of view.

#### Ice & Fire Asteroid Realism
- **FR-005 (Sunlight-Driven Shadowed Ice Asteroids)**: Ice asteroids in calm/cool passages MUST be shaded as reflective crystalline ice lit strictly by the living star — reflecting bright starlight on sunlit facets while dropping into genuine cool shadow on faces turned away from the star, exhibiting clear face-to-face volumetric relief (never flat or shadowless) and zero self-emissive glow or artificial silhouette halo, consistently across close, mid-range, and distant views.
- **FR-006 (Sparse, High-Intensity Lava Veins Over Darker Matte Fire Asteroids)**: Fire asteroids in hot/intense passages MUST display noticeably fewer, more sparsely spaced molten lava veins, with each individual vein burning with substantially higher luminous intensity, set against volcanic rock plates that are significantly darker and reflect far less sunlight, consistently across close, mid-range, and distant views.
- **FR-007 (Preserved Asteroid Geometry & Thermal Coherence)**: All asteroid surface improvements MUST strictly preserve existing sculpted asteroid shapes, diameter distribution, high-density belt framing, safe viewer clearance, and strict thermal coherence (zero lava in cold passages, zero ice in hot passages, zero rocky asteroids in silent tracks or dedicated ring stretches).

#### Abundant Beat-Synchronized Floating Rings
- **FR-008 (Minimum 10 Floating Off-Track Rings Per Dedicated Ring Stretch)**: Every Dedicated Ring Stretch MUST contain **at least 10 smaller floating off-track rings** hovering off to the sides, above, and below the orbital highway (distinct from the larger track-encircling portal tunnels, which retain their existing structure), preserving concise `~10–15 s` alternating thematic acts, `~3–5 s` open-space breathing margins, `0` rocky asteroids inside ring stretches, and `>= 6.0 m` viewer clearance across cool, cruise, hot/climax, and slow/short stretches alike.
- **FR-009 (Free Off-Track Distribution of Floating Rings)**: Within each Dedicated Ring Stretch, the `>= 10` floating off-track rings MAY be distributed freely at varied positions and off-track lateral/vertical distances (without requiring a rigid tunnel spacing or beat-aligned traversal intervals), provided they stay clearly visible around the highway, avoid colliding with track-encircling portals or invading the `>= 6.0 m` viewer safety clearance, and remain excluded from dedicated asteroid stretches.
- **FR-010 (Beat-Synchronized Floating-Ring Glow & Physical Vibration)**: During playback, all visible floating off-track rings MUST synchronize in unison to the music's beat — glowing noticeably brighter while pulsing slightly outward with a crisp resonant rim vibration (like a struck hoop) that decays smoothly before the next beat across calm, cruise, and climax stretches alike (not static and not triggered erratically by unrelated high-frequency transients), with a smooth organic fallback for beatless ambient passages and strictly preserving the `>= 6.0 m` viewer safety clearance at maximum expansion and vibration amplitude.
- **FR-011 (Strict Scenario-Isolated Rhythm Detection)**: Beat detection for **The Solar Loom** MUST live entirely inside **The Solar Loom** as an independent, deterministic, statelessly evaluable capability; it MUST NOT share, relocate, or modify rhythm-detection logic belonging to `Voxel Dreamscape` or any other scenario.

#### Free, Unpredictable Orbital Highway With ≥50% Solar Visibility
- **FR-012 (Unbiased Multi-Directional Freedom Driven by Musical Signature)**: The orbital highway MUST no longer pull back repeatedly toward centering the living star — neither during intense passages nor during calm non-silent verses or intros. Across every non-silent passage, it MUST explore climbs, dives, and wide left/right sweeps freely and unpredictably according to each song's unique acoustic signature and deterministic world seed (gliding more gently and slowly in calm passages within the available field of view, and settling straight and level only during complete silence and the existing `5 s` post-music epilogue) — eliminating forced periodic center-crossing alternation, removing artificial global amplitude flattening caused by isolated sharp transitions, and lifting rigid angle ceilings whenever wider field of view permits bolder excursions.
- **FR-013 (Sole Framing Constraint: ≥50% Living Star Visibility)**: Throughout `100%` of timestamps (including steep climbs, deep dives, wide lateral turns, dynamic field-of-view breathing, and `360°` corkscrew rolls), the deterministic orbital route MUST keep the living star physically anchored against the fixed starfield and guarantee that at least `50%` of the living star's disk remains visible within the balanced `16:10` / `3:2` reference viewing frame.
- **FR-014 (Turning Comfort Bounds for Freer Maneuvers)**: While preserving smooth curvature continuity and `<= 60°/s` roll rate / `<= 60°/s²` roll acceleration, the orbital route MUST enforce turning bounds of `<= 20°/s` turn rate and `<= 35°/s²` turn acceleration — applied locally so isolated sharp musical transitions never flatten climbs, dives, or turns elsewhere in the track.

#### Determinism, Isolation & Quality Guarantees
- **FR-015 (Scenario Version Advance & Stateless Reproducibility)**: Because deterministic route generation, galaxy scheduling, floating-ring placement, and beat-synced floating-ring analysis change from version `5`, **The Solar Loom** MUST advance to scenario version `6`, preserving `100%` byte-derived deterministic reproducibility and stateless arbitrary-time reconstruction across every updated system.
- **FR-016 (Performance, Resource Discipline & Zero Regression)**: All eight improvements MUST sustain the `60 FPS` at `1080p` target on everyday desktop and mobile hardware with zero new external dependencies, clean resource disposal on segment retirement and exit, `100%` unchanged behavior in `Synthwave Dimension`, `Voxel Dreamscape`, and shared UI/controls, and synchronized project documentation upon implementation.

### Key Entities

- **Staggered Sky Galaxy Roster**: The deterministic sequence of background spiral galaxies progressing from distant emergence to off-screen exit along the journey, each carrying sky trajectory, apparent size scale, size-coupled brightness attenuation, and guaranteed angular separation (`>= 1.4 × (rA + rB) + 6°`) from every concurrent galaxy as well as the living star and any black hole.
- **Sunlight-Shaded Ice & Volcanic Fire Asteroid Materials**: Surface appearance rules applied over the unchanged sculpted asteroid shapes, distinguishing sunlight-reflecting faceted glacial ice (with genuine dark shaded back faces) from dark matte volcanic stone etched with sparse, ultra-intense molten veins across near, mid, and distant views.
- **Abundant Beat-Synced Floating Ring Field**: A dedicated `10–15 s` ring stretch hosting `>= 10` smaller floating off-track rings scattered freely beside/above/below the highway (alongside the existing track-encircling portals), driven by **The Solar Loom**'s isolated beat pulse to glow brighter and physically vibrate in sync with the song's tempo.
- **Free Solar-Bounded Orbital Route**: The continuous, song-signature-driven 3D highway curve that freely climbs, dives, and sweeps laterally across the entire viewing space bounded solely by keeping `>= 50%` of the fixed living star visible inside the reference frame and adhering to smooth turning and rolling comfort bounds.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Guaranteed Galaxy Spacing With Continuous 3–4 Presence)**: Across `100%` of active timestamps on tested full-length and short tracks, `3` to `4` spiral galaxies remain simultaneously visible on screen in staggered distant-to-near progression, and `100%` of concurrent galaxy pairs satisfy center-to-center angular separation `>= 1.4 × (rA + rB) + 6°` (zero clustered or touching galaxies).
- **SC-002 (Crisp Small Galaxies & Zero Premature Disappearance)**: Visual verification confirms smaller/distant galaxies remain visibly legible without turning into whiteout blur smudges (noticeably lower luminance than large galaxies while preserving spiral detail), and `0` galaxies fade out or vanish while any portion remains inside the viewing frame across full tracks, sweeping turns, and peak climax field of view.
- **SC-003 (Physically Plausible Ice & Fire Asteroids)**: Visual inspection across close, mid-range, and distant views confirms icy asteroids exhibit clear sunlit-versus-shadowed facet contrast with dark shaded back faces and `0` self-luminous halo glow, while fire asteroids exhibit visibly darker matte rock with substantially fewer, brighter, high-contrast incandescent lava veins — with `0` changes to asteroid geometry or size bounds.
- **SC-004 (≥10 Beat-Synchronized Floating Rings Per Ring Stretch)**: Across `100%` of tested non-silent tracks (cool, cruise, hot/climax, slow, and fast), every dedicated ring stretch contains `>= 10` floating off-track rings (`0` rocky asteroids inside, existing track-encircling portals preserved), and live visual review confirms all visible floating rings respond in unison on each beat with brighter glow and crisp outward radial pulse plus resonant rim vibration across non-climax and climax sections while keeping `>= 6.0 m` viewer clearance untouched.
- **SC-005 (Free, Varied Orbital Motion With 100% ≥50% Solar Framing)**: Across diverse test tracks, orbital routes demonstrate substantially greater directional freedom and inter-song variety — exploring high climbs, deep dives, and sustained wide left/right sweeps without periodic pull back to the solar center (even during calm non-silent passages, settling level only on complete silence) — while maintaining `>= 50%` living-star visibility at `100%` of timestamps (including during `360°` corkscrew rolls) and `100%` compliance with the `<= 20°/s` turn rate, `<= 35°/s²` turn acceleration, `<= 60°/s` roll rate, and `<= 60°/s²` roll acceleration bounds.
- **SC-006 (Strict Isolation, Version 6 Determinism & 60 FPS Smoothness)**: Identical audio bytes and out-of-order timestamp queries yield `0` divergence under scenario version `6`; `Voxel Dreamscape` and `Synthwave Dimension` remain `100%` unmodified with `100%` of verification checks passing across all three scenarios; and live playback at `1080p` maintains the `60 FPS` smoothness target with zero runtime errors or leaked resources.

---

## Assumptions

- **Existing Core Guarantees Preserved (`DECIDED`)**: Exact `1:1` celestial roll coupling, physically stationary living star against the starfield, `>= 6.0 m` viewer safety clearance cylinder, dynamic wave field of view (`62°–139°`), `~2.1 km` extended horizon continuity, Dual-Mode Meteor behavior, concise `~10–15 s` alternating exclusive ring/asteroid stretches separated by `~3–5 s` open buffers, the `5 s` post-music epilogue settling smoothly to level, and preserved asteroid shapes/sizes (`1.8–32.0 m`) all remain intact.
- **Reference Viewing Proportion (`DECIDED`)**: The `>= 50%` living-star visibility guarantee continues to be anchored to the balanced `16:10` / `3:2` (`~1.58` aspect) reference viewing frame established in version `5` so deterministic track geometry stays consistent across displays.
- **Agile Turning Bounds (`DECIDED` by user clarification)**: Version `5`'s `<= 15°/s` turn rate and `<= 25°/s²` turn acceleration limits are intentionally relaxed to `<= 20°/s` turn rate and `<= 35°/s²` turn acceleration to permit sharper, faster climbs, dives, and lateral sweeps, while retaining `<= 60°/s` roll rate and `<= 60°/s²` roll acceleration.
- **Preserved Portal Tunnels & Expanded Floating Rings (`DECIDED` by user clarification)**: Version `5`'s existing track-encircling mega-ring portals (`3–5` rings per portal) remain unchanged; the `>= 10` ring minimum and beat-synchronized glow/vibration apply specifically to the smaller floating off-track rings hovering away from the orbital highway during Dedicated Ring Stretches.
- **Scenario Version Advance (`DECIDED` per project governance)**: Because deterministic route trajectories, galaxy schedules, floating-ring placements, and beat analysis change output for identical audio bytes, **The Solar Loom** advances from version `5` to version `6`.
- **Zero Cross-Scenario Coupling (`DECIDED` by user request & project constitution)**: Beat detection for **The Solar Loom** is created independently inside **The Solar Loom** with zero shared components or modification of `Voxel Dreamscape` or `Synthwave Dimension`.
- **Self-Contained Procedural Craft (`DECIDED`)**: All improvements remain `100%` client-side and procedurally generated with zero external assets and zero new third-party packages.
