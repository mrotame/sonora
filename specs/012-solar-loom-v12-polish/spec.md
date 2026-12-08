# Feature Specification: The Solar Loom — v12 Comet Removal, Distant Anti-Aliasing, Natural Sun Gradient & Musical Pace Responsiveness

**Feature Branch**: `002-solar-loom-scenario` (feature directory: `specs/012-solar-loom-v12-polish`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "1 - Vamos remover o cometa completamente. Não está dando certo. 2 - Objetos distantes estão com serrilhado muito forte. Precisamos suavizar isso 3 - A cor do sol está estranha. Ele deveria passar de azul para amarelo para vermelho gradualmente de acordo com a intensidade da musica 4 - A velocidade e o fov na maior parte da musica estão muito baixos. Precisamos que a velocidade do cenario e o fov acompanhem a velocidade da musica"

## Clarifications

### Session 2026-12-08

- Q: How should scenario speed and field of view follow the speed of the music throughout a track? → A: Option A — Hybrid musical pace combining song tempo (BPM), local rhythmic/onset cadence, and musical intensity so fast/pulsing tracks maintain brisk speed and wide FOV from verses onward, slow tracks and calm valleys ease back naturally, and climaxes reach peak velocity and FOV.
- Q: Should the current speed (`60–240 km/h`) and FOV (`62°–139°`) bounds be preserved while raising the main-body curve, or should the floor/ceiling also change? → A: Option A — Preserve the outer `60–240 km/h` and `62°–139°` limits so calm valleys still settle gently and climaxes peak cleanly, while shifting active driving sections into the upper-middle range (`~135–195 km/h` and `~95°–122°`).
- Q: How should the Living Star's Blue → Yellow → Red transition behave across tracks with different mastering volumes? → A: Option A — Track-adaptive progression with a gentle ambient safeguard so any normal dynamic track traverses Blue (calm) → Yellow (moderate/active) → Red (climax) regardless of mastering volume, while genuinely quiet/flat ambient tracks stay restrained in the cooler range.
- Q: After removing the Comet completely, should the Relativistic Black Hole appear on 100% of non-silent tracks or only on the ~80–85% subset that previously selected it? → A: Option B — Keep the Relativistic Black Hole strictly on its original ~80–85% non-silent track subset; the ~15–20% of dynamic-buildup tracks that previously selected the Comet proceed without a headline Black Hole/Comet landmark (preserving Ring Stretches, Asteroid Stretches, conduits, clouds, and stationary galaxies, with zero comet-reserved empty corridor gaps).
- Q: When shifting the Living Star to a pure Blue → Yellow → Red progression, should purple and emerald-green tints also be removed from the nearby nebula clouds, highway reflections, and sky dome? → A: Option A — Remove purple and emerald-green tints from the Living Star, sunlight, track rails, ring accents, close volumetric clouds, and glass highway reflections (keeping pure Blue → Yellow/Gold → Crimson/Red), while preserving subtle astronomical contrast in the distant background sky dome.
- Q: When musical intensity drops mid-song (for example, from a climax into a calm verse or breakdown), how quickly should the Living Star cool back down toward Yellow and Blue? → A: Option A — Balanced responsive cooling (~1.5–2.0 s cool-down alongside ~1.0 s warm-up) so mid-song breakdowns and calm verses visibly cool back toward Yellow and Blue alongside the music without jitter.
- Q: How should slow-tempo tracks (`<= 80 BPM`, such as slow electronic or downtempo songs) behave during their intense musical climaxes for speed and field of view? → A: Option A — Slow-tempo tracks glide calmly during verses and moderate passages (~80–125 km/h, ~70°–92°), while intense climaxes can still surge strongly (~175–225 km/h, ~115°–135°).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Scenario Speed & Field of View Synchronized to Musical Pace (Priority: P1)

Throughout an entire song — not merely during short climax bursts — the forward travel speed along the orbital highway and the camera's field of view actively follow the pace and rhythmic momentum of the music. Driving, fast-tempo tracks carry brisk forward speed and a visibly expansive field of view through verses, builds, and active grooves instead of feeling sluggish for most of the track, while gentler or slower-tempo songs glide at a calmer, narrower pace. Quiet valleys and openings still ease back comfortably to preserve dynamic contrast, and intense climaxes still surge to exhilarating super-speed and ultra-wide scale.

**Why this priority**: Travel speed and field of view define the core kinetic sensation across every second of the journey; raising the main-body responsiveness so speed and framing match the music's actual pace immediately fixes the flat, under-paced feel across the majority of a track.

**Independent Test**: Can be fully tested across contrasting tracks (for example, a fast driving track, a moderate mid-tempo track, and a slow downtempo/ambient track) by sampling scenario speed and vertical field of view across calm openings, main musical grooves, valleys, buildups, climaxes, and calm endings.

**Acceptance Scenarios**:

1. **Given** a fast-tempo or rhythmically energetic non-silent track during its main musical body (verses, active grooves, and transitions outside peak climaxes), **When** observing forward travel speed and vertical field of view, **Then** both rise well above the low cruise floor in cadence with the music's tempo and rhythmic energy rather than staying compressed at slow speeds and narrow viewing angles for most of the song.
2. **Given** two non-silent tracks with distinct musical tempos and rhythmic densities (for example, an energetic `140–175 BPM` track versus a calm `65–85 BPM` downtempo track), **When** comparing their main-body travel speeds and fields of view at similar relative song intensity, **Then** the faster, rhythmically busier track sustains noticeably higher cruise speed and wider field of view than the slower track.
3. **Given** quiet introductions, soft valleys, or calm endings inside an otherwise fast track, **When** rhythmic drive and energy subside, **Then** travel speed and field of view pull back smoothly to restore calm contrast before accelerating again cleanly as the beat returns.
4. **Given** intense musical climaxes on energetic tracks — including slow-tempo tracks (`<= 80 BPM`) during fierce climax surges — **When** musical momentum peaks, **Then** fast tracks reach peak velocity and perspective (up to `240 km/h` and `139°`) and slow-tempo tracks still surge strongly (`~175–225 km/h` and `~115°–135°`), while maintaining comfortable turn responsiveness, uninterrupted `>= 50%` Living Star framing, and tight beat alignment on tunnel rings.

---

### User Story 2 - Natural Blue-to-Yellow-to-Red Living Star Progression Driven by Musical Intensity (Priority: P1)

As musical intensity rises and falls, the Living Star (and the sunlight illuminating the surrounding world) transitions smoothly and naturally through **Blue → Yellow → Red**: cool blue during tranquil moments, luminous golden yellow during moderate and building sections, and fiery orange-crimson red at intense climaxes. The transition never detours through jarring violet, purple, salmon-pink, or muddy olive-green tints, and normal dynamic songs smoothly traverse the yellow middle stage rather than getting stuck in an unnatural off-hue zone.

**Why this priority**: The Living Star anchors every frame as the emotional centerpiece and visual barometer of musical intensity; awkward salmon-pink, purple, or olive intermediate colors break immersion throughout verses and transitions.

**Independent Test**: Can be fully tested across songs spanning calm intros, moderate energetic sections, fierce climaxes, and calm-ending cooldowns by inspecting the Living Star's surface, corona, and cast world light across the full intensity progression.

**Acceptance Scenarios**:

1. **Given** a non-silent track progressing continuously from calm passages through moderate energetic sections into intense climaxes, **When** inspecting the Living Star's photosphere, bright active zones, corona, and emitted sunlight, **Then** the star reads distinctly Blue in calm passages, passes smoothly through luminous stellar white-gold into clear Golden Yellow at moderate intensity, and deepens through fiery orange into Crimson Red at climaxes.
2. **Given** every intermediate transition point between Blue and Yellow or between Yellow and Red, **When** evaluating the Living Star's color across full playback or sampled intensity sweeps, **Then** zero purple/violet, pink/salmon, or muddy olive-green color casts appear on the star or its solar illumination.
3. **Given** standard dynamically mastered tracks (not solely ultra-loud tracks) rising into active verses, builds, and choruses, **When** musical intensity builds, **Then** the star transitions reliably into Yellow during energetic mid-sections and reaches Red at peak climaxes, while genuinely quiet/flat ambient tracks remain appropriately restrained in the cooler range.
4. **Given** a track transitioning from a hot Red climax into a calm ending, **When** musical intensity drops toward silence, **Then** the Living Star cools smoothly from Red back through Yellow into tranquil Blue without any muddy or off-hue detour.

---

### User Story 3 - Smooth Anti-Aliased Distant Objects & Clean Horizon Contours (Priority: P2)

Looking ahead down the orbital highway, distant structures — the far curving reflective glass track and glowing rails, distant mega-rings, floating off-track rings, towering megastructure conduits, and distant asteroids — appear smooth and cohesive rather than suffering from harsh jagged stair-stepping, stippled pixel holes, or high-contrast shimmering sparkles.

**Why this priority**: Severe jagged aliasing along thin distant contours against pitch-black space is immediately distracting in motion and detracts from the sleek monumental atmosphere across every display resolution.

**Independent Test**: Can be tested by capturing and inspecting motion across curved distant track approaches, distant Ring Stretches, floating off-track rings, distant conduits, and distant Asteroid Stretches on both standard and high-density screens.

**Acceptance Scenarios**:

1. **Given** any distant stretch of the reflective glass highway (including curved edges, glowing dual rails, and horizon fades), **When** viewing the track ahead during curves, climbs, dives, and banks, **Then** distant edges and rails appear smooth and continuous without severe stair-step jaggedness or flickering single-pixel breaks.
2. **Given** distant tunnel mega-rings, floating off-track rings, distant conduits, and distant asteroids viewed against velvet-black deep space or bright solar glare on either standard or high-density displays, **When** inspecting their outer silhouettes and thin luminous trims, **Then** edges render smoothly without heavy stair-stepped edges, crawling bright-pixel sparkles, or noisy stippled hole patterns.
3. **Given** near-field foreground elements (close track circuitry, near asteroids, ice crystals, and the Living Star), **When** distant anti-aliasing smoothing is active, **Then** close-range sharpness, deep-space contrast, starfield clarity, and smooth `60 FPS` performance remain uncompromised.

---

### User Story 4 - Complete Removal of the Comet Landmark & Uninterrupted Corridor Acts (Priority: P2)

The Comet/Meteor landmark is removed entirely from the experience across all tracks and modes. Tracks whose musical profile previously selected the Relativistic Black Hole (`~80–85%` of non-silent songs) retain it as their headline deep-space landmark, while the remaining dynamic-buildup tracks (`~15–20%`) proceed cleanly without a headline Black Hole or Comet landmark (spotlighting Ring Stretches, Asteroid Stretches, conduits, nebulae, and stationary galaxies). Across all tracks, alternating Ring Stretches and Asteroid Stretches flow cleanly without leaving empty sky corridors previously reserved for comet appearances.

**Why this priority**: Eliminating an unreliable visual element removes all remaining comet motion/framing flaws and restores uninterrupted corridor pacing across tracks that previously yielded long empty drops for the comet.

**Independent Test**: Can be tested across multiple contrasting tracks (including tracks that previously triggered the Comet in production, tracks that trigger the Black Hole, and local development runs) by confirming total absence of any comet elements, preserved Black Hole selection on its ~80–85% song subset, absence of forced headline landmarks on the remaining ~15–20% subset, and uninterrupted alternating corridor scheduling.

**Acceptance Scenarios**:

1. **Given** any track in either production or local development mode, **When** inspecting the entire track from start through the end of the epilogue, **Then** zero Comet/Meteor objects (nucleus, halo, tail, or debris wake) ever appear.
2. **Given** a non-silent track whose musical profile previously selected the Relativistic Black Hole (`~80–85%` subset) versus a dynamic-buildup track that previously selected the Comet (`~15–20%` subset), **When** cosmic landmarks are scheduled deterministically in either production or local development mode, **Then** the former receives the Relativistic Black Hole as usual while the latter runs cleanly without a Black Hole or Comet landmark.
3. **Given** mid-track drops or energetic stretches where a comet open-sky reserve previously cleared surrounding corridors, **When** corridor acts are generated, **Then** Ring Stretches and Asteroid Stretches alternate continuously with balanced buffer spacing and zero comet-induced empty corridors.

---

### Edge Cases

- **Silent or near-silent tracks**: Speed settles calmly at the quiet floor (`60 km/h` easing down through the epilogue), vertical field of view remains steady at neutral (`70°`), the Living Star stays calm cool Blue, and no Black Hole, Comet, rings, conduits, or asteroids appear.
- **Beatless or ambient tracks without clear rhythmic pulse**: When rhythmic tempo cannot be determined with confidence, speed and field of view fall back smoothly to spectral change activity and musical intensity rather than erratic tempo estimates, keeping calm ambient passages serene and slower than driving music.
- **Fast-tempo tracks with quiet openings or soft breakdowns**: A quiet ambient introduction on a high-BPM track does not race at high speed over silence or soft pads; travel speed and field of view stay calm during sparse/quiet stretches and surge smoothly as soon as energetic rhythms enter.
- **Very short tracks (`< 50 s`)**: Black Hole timing, alternating corridor acts, speed/FOV pacing, and Blue → Yellow → Red transitions scale gracefully to the available track duration without abrupt cutoffs.
- **Standard vs. high-density (HiDPI) displays**: Distant silhouette and line smoothing remains consistently effective across both standard and high-density displays rather than degrading or disappearing on high-resolution monitors.
- **Arbitrary out-of-order timestamp evaluation**: Speed, field of view, star thermal color, distant visuals, corridor acts, and Black Hole state reconstruct identically regardless of jump direction, playback history, or frame rate, while preserving permanent per-song world identity across scenario versioning (`v11 -> v12`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Complete Comet Removal)**: The Comet/Meteor landmark — including all comet visuals, trajectories, macro-event selection branches in production and local development, and comet-specific corridor open-sky reserves — MUST be completely removed from The Solar Loom.
- **FR-002 (Preserved Black Hole Subset & Unblocked Corridor Acts)**: Deterministic landmark selection MUST preserve the Relativistic Black Hole strictly on its existing non-comet song subset (`~80–85%` of non-silent tracks, keeping its spatial clearances and banking-breather staging), omit any headline Black Hole/Comet landmark on tracks whose musical profile previously selected the Comet (`~15–20%`), and allow alternating Ring Stretches and Asteroid Stretches across all tracks without comet-reserved empty sky gaps.
- **FR-003 (Smooth Distant Silhouettes & Anti-Aliased Horizon Edges)**: Distant world geometry and luminous trims — including distant glass track rails and outer edges, distant tunnel mega-rings, floating off-track rings, distant conduits, and distant asteroids — MUST render with smooth anti-aliased edges and continuous transitions across both standard and high-density displays, eliminating heavy jagged stair-stepping, stippled pixel-hole artifacts, and crawling edge shimmer while preserving foreground sharpness.
- **FR-004 (Natural Blue → Yellow → Red Solar Color Progression)**: The Living Star (core photosphere, active hot regions, convective pores, corona/rim, and cast sunlight) and foreground solar-driven world elements (track rails, ring accents, close volumetric clouds, and glass highway reflections) MUST progress gradually and naturally from cool Blue (low musical intensity) through luminous Golden Yellow (moderate intensity) to deep Crimson Red (high intensity), completely eliminating violet/purple, pink/salmon, emerald-green, and muddy olive-green intermediate casts, while allowing the distant background sky dome to preserve subtle deep-space astronomical contrast.
- **FR-005 (Intensity-Faithful Thermal Mapping)**: The Living Star's thermal level MUST track musical intensity smoothly upward and downward — using balanced responsive dynamics (`~1.0 s` warm-up, `~1.5–2.0 s` cool-down) and track-adaptive scaling with a gentle ambient safeguard — so any normal dynamic song (regardless of mastering loudness) traverses Blue in calm openings/valleys, Yellow through active moderate passages, Red at energetic climaxes, and visibly cools back toward Yellow/Blue during mid-song breakdowns and calm endings, while genuinely quiet/flat ambient tracks stay restrained in the cooler Blue-to-Yellow range.
- **FR-006 (Musical-Pace-Driven Speed & Field of View)**: Scenario travel speed and vertical field of view MUST preserve the `60–240 km/h` and `62°–139°` outer envelope while following a hybrid musical-pace driver combining global song tempo (BPM when confidently detected), local rhythmic/transient cadence, and musical energy so that active driving sections of fast/pulsing tracks cruise cleanly in the upper-middle range (`~135–195 km/h` and `~95°–122°` rather than `65–100 km/h` and `70°–85°`), slow-tempo tracks (`<= 80 BPM`) glide calmly through verses and moderate stretches (`~80–125 km/h` and `~70°–92°`) while still surging strongly during intense climaxes (`~175–225 km/h` and `~115°–135°`), quiet valleys ease back naturally toward the calm floor, and fast-track climaxes reach up to `240 km/h` and `139°`.
- **FR-007 (Framing, Safety & Beat-Sync Preservation)**: Elevated main-body speed and wider mid-track field of view MUST preserve tight musical beat synchronization on tunnel mega-rings, comfortable turn rates, uninterrupted `>= 50%` Living Star framing above the deck, and `>= 6.0 m` eye clearance from all obstacles.
- **FR-008 (Determinism, Scenario Isolation, Versioning & Performance)**: All changes MUST stay strictly isolated within The Solar Loom (without modifying sibling scenarios or generic shared audio/streaming contracts), MUST preserve deterministic stateless arbitrary-time reconstruction and permanent per-song world seed identity while incrementing the scenario version (`v11 -> v12`), MUST introduce zero new external dependencies, and MUST preserve the `60 FPS` at `1080p` target.

### Key Entities *(include if feature involves data)*

- **Musical Pace Envelope**: A deterministic, time-addressed measure of musical speed combining song tempo reliability, local rhythmic/transient density, and musical intensity to govern forward travel speed and vertical field of view continuously across a song.
- **Stellar Thermal Curve**: A continuous intensity-to-color progression governing the Living Star, sunlight, and foreground world accents (track rails, ring trims, close volumetric clouds, and highway reflections) smoothly through Blue → Yellow → Red with balanced `~1.0 s` warm-up / `~1.5–2.0 s` cool-down dynamics and without violet/purple, pink/salmon, emerald-green, or olive-green casts.
- **Distant Edge Smoothing Profile**: Visual anti-aliasing and horizon-fade behavior applied across distant corridor structures, tracks, rings, conduits, and asteroids across standard and high-density screens.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Total Comet Elimination & Preserved Black Hole Subset)**: Across `100%` of tested tracks in both production and local development modes, `0` Comet/Meteor visuals, trajectories, or comet-reserved empty corridor gaps appear at any timestamp; tracks in the Black Hole subset (`~80–85%`) retain their Relativistic Black Hole encounter while tracks in the former Comet subset (`~15–20%`) run cleanly without a headline Black Hole/Comet landmark and maintain uninterrupted alternating corridor acts.
- **SC-002 (Verified Distant Anti-Aliasing)**: Visual inspection across curved distant highways, distant Ring Stretches, floating rings, conduits, and Asteroid Stretches on both standard and high-density displays confirms smooth distant contours with `0` severe jagged stair-stepping, stippled pixel-hole artifacts, or crawling rail shimmer, while keeping near details sharp and sustaining the `60 FPS` target.
- **SC-003 (Clean Blue → Yellow → Red Star Curve)**: Sampling the Living Star across quiet/intro passages, moderate active sections, intense climaxes, and post-climax calm drops/breakdowns of dynamic tracks confirms a smooth **Blue → Yellow → Red** progression (`0` violet/purple, pink/salmon, emerald-green, or olive-green artifacts across `100%` of intensity levels), prompt mid-song cooling back toward Yellow/Blue during sustained drops (`~1.5–2.0 s` release scale), matching clean thermal harmony across foreground track/ring accents, close clouds, and highway reflections, and clean cool-down back to Blue on calm endings.
- **SC-004 (Musical-Pace-Synchronized Speed & FOV)**: Across driving rhythmic tracks (`>= 110 BPM`), active non-valley main-body travel speed averages within or above `~135–195 km/h` with `~95°–122°` vertical field of view (rather than hovering around `60–100 km/h` / `70°–85°`), clearly scales faster and wider than slow downtempo tracks (`<= 80 BPM`, whose verses/moderate sections glide in `~80–125 km/h` and `~70°–92°`), settles calmly on quiet openings/valleys within the `60–240 km/h` / `62°–139°` limits, and still surges strongly at peak climaxes (`>= 220 km/h` and `>= 130°` on fast tracks, and `~175–225 km/h` / `~115°–135°` on slow-tempo intense climaxes).
- **SC-005 (Determinism, Isolation & Verification Gates)**: `100%` of automated verification gates (type checking, deterministic unit/invariant tests including arbitrary-time reconstruction and permanent per-song seed continuity across `v11 -> v12`, and production build) pass with zero sibling-scenario modifications and zero added runtime dependencies.

## Assumptions

- **Relativistic Black Hole Scope After Comet Removal**: Removing the Comet does not reassign its `~15–20%` track subset to the Relativistic Black Hole; instead, the existing musical selection boundary (`~80–85%` Black Hole vs `~15–20%` former Comet) stays intact so the former Comet subset runs purely on Ring Stretches, Asteroid Stretches, conduits, nebulae, and stationary galaxies without any forced headline landmark or comet-reserved empty gaps, consistently across both production and local development.
- **Preserved Dynamic Speed & FOV Bounds**: The existing speed envelope (`60–240 km/h`, settling smoothly during the post-music epilogue) and field-of-view envelope (`62°–139°`, settling to `70°` in silence and epilogue) remain intact; the adjustment ensures the main body of music traverses the middle and upper-middle portions of those envelopes in sync with musical pace rather than staying compressed near the bottom until peak climaxes.
- **Tempo-Ambiguous Tracks**: When a song lacks a reliable beat pulse (such as beatless ambient drones or free-time classical passages), musical pace falls back naturally to smoothed spectral flux density and musical intensity so calm ambient tracks stay slow and tranquil.
- **Harmonized World Accents vs. Cosmic Nebula Contrast**: Track rails, ring accents, close volumetric clouds, and glass highway reflections harmonize cleanly with the star's Blue → Yellow → Red progression without purple, pink/salmon, emerald, or olive casts, while the distant background sky dome nebula preserves subtle deep-space celestial contrast.
- **Permanent Song Signature Identity**: Incrementing The Solar Loom's scenario version (`v11 -> v12`) preserves each song's version-independent seed, Living Star bearing, and stationary galaxy identity, updating only pacing, star thermal gradient, distant smoothing, and comet removal.
