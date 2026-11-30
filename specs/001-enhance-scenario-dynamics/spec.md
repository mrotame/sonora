# Feature Specification: Enhance Scenario Musical Dynamics

**Feature Branch**: `001-enhance-scenario-dynamics`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Apply lightweight, high-impact musical-dynamics improvements inspired by local reference analysis to both existing visual scenarios (Synthwave Dimension and Voxel Dreamscape) without rewriting them from scratch: (1) S-curve slope mapping for road and Nether rail elevation, (2) mean-centered piecewise intensity normalization for better contrast in dynamically compressed tracks, (3) S-curve visual intensity response for reactive scene elements, (4) guaranteed minimum elevation contrast on flat-dynamic tracks, (5) dynamic field of view driven by slope/speed in Synthwave Dimension, (6) slope-responsive color temperature in Synthwave Dimension and (9) slope-responsive Nether atmosphere/haze in Voxel Dreamscape, (7) luminous geometric climax archways on the top 15%-20% most intense passages in Synthwave Dimension, (10) nether-brick climax archways on the top 20% most intense passages inside each Nether visit in Voxel Dreamscape, and (8 & 11) expressive musical valley and pre-climax buildup visual contrast in both scenarios."

## Clarifications

### Session 2026-11-30

- Q: Which set of improvements should remain in scope for this specification? → A: Keep all 11 improvements (P1–P3), including pre-climax buildups in Synthwave Dimension (FR-010).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Expressive Terrain Dynamics & Contrast Across All Music Styles (Priority: P1)

When a user plays any non-silent music track—whether it has wide dynamic range or is heavily loudness-compressed—the music-driven road in Synthwave Dimension and the Nether minecart rails in Voxel Dreamscape rise and descend with smooth, organic curves rather than abruptly hitting flat slope ceilings or staying nearly level.

**Why this priority**: Terrain elevation and pacing form the core structural signature of both scenarios. Improving how musical intensity maps to slope immediately elevates the entire journey across every track.

**Independent Test**: Play three contrasting tracks (a high-dynamic-range track, a heavily compressed/loud track, and a low-contrast ambient track) in both Synthwave Dimension and Voxel Dreamscape and verify that climbs and descents transition smoothly without flat ceiling plateaus, maintain balanced contrast above and below average loudness, and exhibit noticeable elevation variation on low-contrast non-silent tracks.

**Acceptance Scenarios**:

1. **Given** a user plays a track with strong transitions between calm verses and intense choruses in Synthwave Dimension or inside the Voxel Dreamscape Nether, **When** musical intensity approaches its extremes, **Then** the road or rail slope saturates smoothly along an S-shaped curve instead of clipping abruptly at a flat maximum or minimum angle.
2. **Given** a user plays a heavily compressed track whose loudness stays clustered near the top of its range, **When** the experience evaluates musical intensity across the track, **Then** passages below the track's average intensity still produce discernible climbs and passages above the average still produce discernible descents.
3. **Given** a user plays a non-silent track with very flat, uniform dynamics, **When** the path profile is constructed, **Then** the system boosts slope contrast within bounded limits so the road or Nether rails still exhibit gentle, perceptible elevation changes rather than remaining completely flat.

---

### User Story 2 - Dynamic Field of View & Slope-Responsive Atmosphere (Priority: P1)

As the camera accelerates down intense descents or slows up calm climbs, the visual perspective and environmental atmosphere visibly respond to the road's slope and musical intensity: Synthwave Dimension widens its field of view on fast descents and shifts road/horizon color temperature from cooler tones on climbs to warmer tones on descents; Voxel Dreamscape intensifies its Nether haze toward fiery lava warmth on steep minecart drops and cools/darkens it on level or climbing stretches; and both scenarios apply S-curved intensity responses to reactive lighting and atmospheric elements so calm and intense moments feel unmistakably distinct.

**Why this priority**: Dynamic perspective and slope-coupled atmosphere deliver the strongest immediate sensory upgrade to speed perception and musical immersion with lightweight visual changes.

**Independent Test**: Play a track with clear calm climbs and intense descents in both scenarios and observe that Synthwave Dimension's field of view expands noticeably on fast descents and narrows on slow climbs, road/horizon hues shift smoothly between cooler climb tones and warmer descent tones, Voxel Dreamscape's Nether haze warms during steep drops, and reactive lights/glows show clear separation between calm and intense passages.

**Acceptance Scenarios**:

1. **Given** a user is experiencing Synthwave Dimension, **When** the camera transitions from a slow uphill climb to a high-speed downhill descent, **Then** the camera's vertical field of view widens smoothly in proportion to speed/slope and narrows smoothly back as the camera slows on climbs or enters the ending/epilogue.
2. **Given** a user is experiencing Synthwave Dimension, **When** the road slopes upward versus downward, **Then** the road edges, mountain peak accents, and horizon glow subtly shift toward cooler blue-violet tones during climbs and warmer magenta-orange tones during descents while preserving the Synthwave visual identity.
3. **Given** a user is riding the minecart inside the Nether in Voxel Dreamscape, **When** the rails pitch into a steep descent versus leveling out or climbing, **Then** the Nether haze and ambient warmth shift smoothly toward brighter fiery orange-red during descents and deeper dark-red/obsidian tones during flatter or climbing passages.
4. **Given** a user plays a track with moderate dynamic variation in either scenario, **When** reactive lighting, glow, and atmospheric elements respond to musical intensity, **Then** their intensity follows an S-shaped response curve that keeps calm moments restrained and makes intense moments vividly stand out.

---

### User Story 3 - Climax Archway Landmarks on Peak Musical Passages (Priority: P2)

During the most intense musical peaks of a track, the environment rewards the user with dramatic overhead architectural landmarks that rush past the camera and heighten forward speed parallax: luminous geometric archways along the road during the top 15%–20% most intense passages in Synthwave Dimension, and nether-brick archways framing the bridge during the top 20% most intense passages within each Nether visit in Voxel Dreamscape.

**Why this priority**: Climax landmarks add memorable visual punctuation and close-range speed parallax during choruses and drops without altering the overall layout of calmer sections.

**Independent Test**: Play a track with distinct choruses or drops in both scenarios and confirm that archways appear exclusively during the highest-intensity passages (top 15%–20% in Synthwave Dimension; top 20% within each Nether visit in Voxel Dreamscape), align cleanly with the road/rail elevation, never block the camera's forward view, and reproduce identically on replay.

**Acceptance Scenarios**:

1. **Given** a user is experiencing Synthwave Dimension on a track with identifiable intensity peaks, **When** the camera enters one of the top 15%–20% most intense passages of the track, **Then** evenly spaced luminous geometric archways frame the road overhead, aligned to the road's elevation and glowing in harmony with the scene's atmosphere.
2. **Given** a user is inside a Nether visit in Voxel Dreamscape, **When** the minecart enters the top 20% most intense passages of that visit, **Then** nether-brick archways span over the bridge above the rails without colliding with portals or obstructing the camera's seated view.
3. **Given** a user replays the exact same audio file in either scenario, **When** the camera reaches the same timestamps, **Then** every climax archway appears at the exact same location and visual state.

---

### User Story 4 - Musical Valleys & Pre-Climax Buildup Contrast (Priority: P3)

Rather than simply dimming effects during quiet breakdowns or waiting passively until a drop hits, both worlds respond expressively to musical valleys (sudden drops in energy below the surrounding context) and pre-climax buildups (sustained rises in intensity): Synthwave Dimension unveils clearer stars, a serene solar halo, and gentler drifting embers during valleys while heightening solar/atmospheric tension during buildups; Voxel Dreamscape lets its Overworld floating cubes drift higher and more serenely during calm valleys while building visual energy in floating cubes and portals ahead of cave and Nether transitions.

**Why this priority**: Celebrating quiet breathing room and anticipating major drops deepens the emotional arc of the journey, complementing the structural and climax enhancements of P1 and P2.

**Independent Test**: Play a track containing a clear breakdown/valley followed by a rising buildup into a chorus in both scenarios and verify that valley passages trigger the calm atmospheric signature while rising buildups visibly increase anticipation just before the climax.

**Acceptance Scenarios**:

1. **Given** a user is experiencing Synthwave Dimension during a calm musical valley where energy drops significantly below the surrounding context, **When** the camera passes through the valley, **Then** the sky stars appear clearer, the sun's halo softens serenely, and drifting embers move more gently rather than abruptly vanishing.
2. **Given** a user is experiencing Synthwave Dimension during a sustained pre-climax buildup, **When** intensity rises continuously toward a peak, **Then** the horizon and solar halo progressively intensify to telegraph the oncoming drop.
3. **Given** a user is on the Overworld road in Voxel Dreamscape during a calm musical valley, **When** energy drops below the surrounding context, **Then** the surreal drifting floating cubes rise and glow serenely, maintaining clear separation from the road.
4. **Given** a user is approaching a cave mouth or Nether portal transition during a rising buildup in Voxel Dreamscape, **When** intensity climbs toward the transition, **Then** floating cubes and nearby portal glow progressively heighten in visual energy ahead of the threshold.

---

### Edge Cases

- **Silent or near-silent audio**: Must remain completely calm and level—neither mean-centered normalization nor minimum relief contrast may amplify background noise into artificial climbs, descents, or climax archways.
- **Very short tracks (under 15 seconds)**: Climax selection, valley/buildup detection, and slope contrast adjustments must degrade gracefully without errors, overlapping portals/archways, or visual pops.
- **Tracks with no Nether visits in Voxel Dreamscape**: Overworld day/night progression, valley/buildup cube responses, and S-curved lighting must work normally without forcing Nether visits or archways.
- **Calm or fading endings in Synthwave Dimension**: The existing rule that flattens the road over the final 10 seconds of a calm/fading ending must be preserved; dynamic FOV, slope color temperature, and climax archways must smoothly settle to a neutral, calm state for the ending and 5-second epilogue.
- **Portal and bridge clearance in Voxel Dreamscape**: Nether climax archways must never overlap obsidian portal frames, obstruct seated minecart sightlines, or break rail continuity on 45-degree ramps.
- **Camera and control invariants**: The camera must continue moving strictly forward in a straight line (no horizontal curves, loops, or corkscrews), user look limits (±65° horizontal, +55° up / -30° down with automatic recentering) must remain unchanged, Voxel Dreamscape's camera must continue staying level on slopes, and no user-facing tuning controls may be added.
- **Arbitrary-time state reconstruction**: Evaluating any timestamp directly—regardless of frame rate or prior frame history—must yield the exact same slope, FOV, color temperature, archway placement, and valley/buildup state as uninterrupted playback.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Both Synthwave Dimension (road path) and Voxel Dreamscape (Nether rail path) MUST map intensity-driven target slopes through a smooth S-shaped saturation curve rather than a hard linear clamp, eliminating abrupt flat plateaus at maximum climb or descent angles.
- **FR-002**: Both scenarios MUST normalize musical intensity using a mean-centered piecewise scale (separately mapping values below and above the track's average intensity) so dynamically compressed tracks retain distinct calm and intense ranges.
- **FR-003**: For non-silent tracks whose computed elevation profile falls below a minimum contrast threshold, both scenarios MUST iteratively boost slope contrast within bounded safe limits so the path exhibits perceptible climbs and descents, while leaving silent or near-silent tracks completely flat.
- **FR-004**: Both scenarios MUST apply an S-shaped response curve to reactive visual intensity parameters so lighting, glow, and atmospheric elements show clear visual contrast between calm and intense passages without harsh binary switching.
- **FR-005**: Synthwave Dimension MUST dynamically modulate its camera's vertical field of view as a smooth, deterministic function of road speed and slope—widening on fast descents and narrowing on slow climbs—and smoothly return toward a neutral field of view during calm endings and the epilogue.
- **FR-006**: Synthwave Dimension MUST subtly modulate the color temperature of road accents, mountain peak highlights, and horizon atmosphere based on the current road slope, shifting toward cooler tones on climbs and warmer tones on descents while preserving the scenario's retro-futuristic Synthwave palette.
- **FR-007**: Voxel Dreamscape MUST subtly modulate Nether haze and ambient warmth based on the current Nether rail slope, intensifying toward fiery lava-orange warmth on steep descents and cooling/darkening toward deep red-obsidian tones on level or climbing stretches.
- **FR-008**: Synthwave Dimension MUST deterministically identify the top 15%–20% most intense passages of a non-silent track (target selection share prior to minimum-span filtering, gap merging, and calm-ending exclusion) and place luminous geometric archways framing the road along those passages, anchored to road elevation and clear of the camera's path.
- **FR-009**: Voxel Dreamscape MUST deterministically identify the top 20% most intense passages within each Nether visit (target selection share prior to minimum-span filtering, gap merging, and portal-clearance exclusion) and place nether-brick archways over the bridge along those passages, respecting portal clearance margins and seated minecart sightlines.
- **FR-010**: Synthwave Dimension MUST detect musical valleys (sustained energy drops below local context) and pre-climax buildups (sustained intensity rises), responding to valleys with clearer stars, a calmer solar halo, and gentler ember motion, and to buildups with progressively heightened solar/horizon anticipation.
- **FR-011**: Voxel Dreamscape MUST detect musical valleys and pre-climax buildups, responding to Overworld valleys with calmer, elevated drifting floating cubes and to buildups ahead of cave/Nether transitions with progressively heightened cube and portal visual energy.
- **FR-012**: Every new path, archway, valley/buildup, FOV, and atmospheric behavior MUST be strictly deterministic from the audio file's byte identity, scenario identifier, scenario version, and generation version, and MUST be reconstructible at any arbitrary timestamp independently of frame rate or frame history.
- **FR-013**: Any scenario whose deterministic world generation output changes MUST increment its scenario version, while keeping all modifications isolated within each scenario without altering the straight-line camera rule, user look boundaries, or automatic hands-free UX.
- **FR-014**: All visual and structural additions MUST preserve the 60 FPS at 1080p performance target across desktop and mobile devices without introducing external dependencies or heavy rendering overhead.

### Key Entities *(include if feature involves data)*

- **Musical Intensity Profile**: A deterministic, time-indexed curve derived from a track's pre-analyzed audio, normalized around the track's average energy to distinguish calm valleys, neutral passages, and intense peaks across diverse dynamic ranges.
- **Elevation & Slope Profile**: A deterministic, time-indexed representation of road or Nether rail height, slope, speed, and field of view shaped by an S-curve saturation model and bounded minimum contrast guarantee.
- **Climax Region**: A deterministic set of spatial/temporal intervals representing the highest-intensity passages of a track (top 15%–20% in Synthwave Dimension) or of a Nether visit (top 20% in Voxel Dreamscape) where overhead archway landmarks are placed.
- **Valley & Buildup Signal**: A deterministic, time-addressable measure of local energy drop below surrounding context (valley) and sustained upward intensity trend (buildup) used to drive poetic calm and pre-drop anticipation visuals.
- **Slope-Responsive Atmosphere State**: A deterministic visual state combining slope-driven color temperature shifts and S-curved reactive intensity for lighting, glow, haze, and sky/particle accents.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Replaying the same audio file in either scenario produces 100% identical terrain elevation, FOV values, archway placements, and visual states at any sampled timestamp, and evaluating any arbitrary timestamp directly matches uninterrupted playback.
- **SC-002**: On dynamically compressed or low-contrast non-silent tracks, both Synthwave Dimension and Voxel Dreamscape (when Nether visits occur) exhibit smooth, continuous slope variation with zero abrupt flat clipping plateaus at slope limits, while silent tracks remain 100% flat with zero climax archways.
- **SC-003**: In Synthwave Dimension, camera vertical field of view spans a smooth, perceptible range (at least 18 degrees between slowest climbs and fastest descents) and road/horizon color temperature visibly distinguishes climbs from descents without breaking the scenario's visual identity.
- **SC-004**: Climax archways appear exclusively within the selected climax passages (targeting the top 15%–20% most intense passages in Synthwave Dimension and the top 20% most intense passages inside each Nether visit in Voxel Dreamscape before minimum-span filtering and calm-ending/portal exclusions), with zero camera collisions or portal overlaps.
- **SC-005**: In both scenarios, musical valleys and pre-climax buildups produce visually distinct calm and anticipation states compared to steady neutral passages (with synthetic breakdown/buildup test tracks reaching clearly elevated signal peaks versus near-zero steady baselines), verifiable across contrasting test tracks.
- **SC-006**: Both scenarios maintain smooth real-time playback targeting 60 frames per second at 1080p with continuous seamless transitions, stable memory usage over full-length tracks (up to 10 minutes), and all automated consistency checks passing.

## Assumptions

- All improvements build on the existing whole-track music pre-analysis; no changes to audio acquisition, music identity rules, or core audio playback are required.
- Horizontal curves, 360-degree loops, corkscrews, and interactive gameplay elements are explicitly out of scope (per `FR-013` and project governance).
- Scenario-specific visual palettes and tuning bounds (such as exact Synthwave FOV degrees, archway spacing, and color shift intensity) will be calibrated during planning and implementation to stay faithful to each scenario's established artistic identity.
- Because terrain elevation, intensity normalization, and climax archway placement alter deterministic generated worlds for the same audio, both Synthwave Dimension and Voxel Dreamscape will increment their scenario versions upon implementation.
