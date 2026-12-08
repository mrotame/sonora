# Feature Specification: The Solar Loom — Highway Spectrum Analyzer, Calm Starfield & Ending Sun Stability

**Feature Branch**: `002-solar-loom-scenario` (feature directory: `specs/014-solar-loom-spectrum-stars`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "1) Replace the irregular procedural lines on the main reflective glass highway (keeping the two side LED rails intact) with a smooth smoked-glass plate containing a continuous center spectrum analyzer from start to finish, styled after the reference image, matching the glass-panel aesthetic, changing color with the scenario palette, and reacting dynamically as mirrored banks of real audio frequency bands; 2) Eliminate the rapid flickering/snow effect ('chuvisco') on background stars and give them a gentle, uncluttered slow pulse; 3) Eliminate the weird random pulses on the Sun that occur at the end of every song."

## Clarifications

### Session 2026-12-08

- Q: How should the repeating spectrum banks be arranged along the highway's length and across its glass width? (FR-002) → A: Road-anchored banks passing under the camera, symmetrically mirrored along length (`bass → mid → treble → mid → bass`) within the middle ~45% of the glass deck so clean smoked-glass margins flank both side LED rails.
- Q: How should the center spine and horizontal spectrum bars follow the scenario's thermal color palette? (FR-004) → A: Crisp luminous white center spine with subtle palette-tinted edge glow, while all horizontal spectrum bars shift hue cleanly to match the scenario's active thermal color palette.
- Q: Should nearby floating cosmic dust sparkles also be softened and slowed alongside distant sky dome stars to prevent rapid "chuvisco"? (FR-005, FR-006) → A: Yes — stabilize distant sky stars with pixel-footprint filtering and a slow organic pulse, and soften/slow floating cosmic dust sparkles so no backdrop points strobe rapidly.
- Q: How should spectrum bar lengths respond across quiet verses versus intense drops? (FR-003) → A: Shared track-wide dynamic reference with gentle tonal balance across bass, midrange, and treble so quiet passages produce restrained bars and climactic drops expand symmetrically to full channel width.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Smooth Glass Highway with Continuous Mirrored Center Spectrum Analyzer (Priority: P1)

While traveling along The Solar Loom's orbital highway, the player sees a clean, smooth dark smoked-glass road deck framed by the existing glowing dual side LED rails and brushed outer guardrails, completely free of the previous irregular unpatterned center lines. Running continuously down the center of the glass plate — from immediately in front of the viewer all the way into the distant horizon fade — is a luminous center spine flanked symmetrically on both sides by horizontal segmented neon bars arranged in repeating mirrored banks of real musical frequency bands. As the music plays, low-frequency beats drive the bass bars, vocals and synths move the midrange bars, and crisp percussion animates the treble bars in real time with smooth natural rise and decay, while the smoked-glass surface continues to reflect the sky and starlight cleanly over the embedded display and shifts color dynamically with the scenario's active thermal palette.

**Why this priority**: The highway dominates the lower half of the viewport throughout the entire experience; replacing the distracting irregular lines with a cohesive, music-reactive glass-panel spectrum strip is the centerpiece visual upgrade requested by the user.

**Independent Test**: Can be fully tested by playing tracks with distinct bass hits, midrange melodies, and high-frequency percussion across cool blue, golden, and crimson passages, verifying that the glass deck outside the center strip is smooth, both side LED rails remain intact, the mirrored spectrum strip spans continuously from foreground to horizon, bars respond accurately to individual frequency ranges, glass reflections remain visible over the bars, and colors follow the scenario's thermal progression.

**Acceptance Scenarios**:

1. **Given** any active musical track in The Solar Loom, **When** viewing the main highway deck from start to finish including the distant horizon, **Then** the outer glass deck is completely free of irregular circuit/truss lines, both edge LED rails remain unchanged, and a continuous glowing center spine with symmetric horizontal segmented bars spans seamlessly from foreground to horizon fade without disappearing at mid-range boundaries.
2. **Given** distinct bass-heavy, midrange-heavy, and treble-heavy moments in a song, **When** observing the mirrored frequency banks along the center strip, **Then** bars corresponding to each frequency region expand and recede proportionally and smoothly to their respective musical frequencies like a real spectrum analyzer, rather than pulsing uniformly or moving randomly.
3. **Given** transitions between cool blue, stellar white, golden yellow, solar orange, and crimson red scenario phases, **When** inspecting the center spectrum strip and surrounding glass deck, **Then** the horizontal spectrum bars smoothly adopt the scenario's active thermal color palette while the continuous center spine stays crisp luminous white with matching edge glow, and dark smoked-glass reflections remain clearly visible across the surface.

---

### User Story 2 - Flicker-Free Background Stars with Gentle Slow Pulse (Priority: P1)

Looking across the deep-space backdrop during calm openings, sweeping banked turns, wide field-of-view surges, and 360° corkscrew rolls, the background starfield appears crisp, steady, and serene. Stars no longer pop, strobe, or shimmer rapidly like static snow ("chuvisco") as the camera moves or zooms. Instead, background stars exhibit a subtle, unhurried, gentle breathing pulse with varied calm phases that adds quiet depth to deep space without polluting the screen or distracting from foreground landmarks.

**Why this priority**: Rapid background star flickering creates constant visual noise across the entire upper screen during normal camera motion; stabilizing the starfield and replacing shimmer with a gentle pulse immediately improves visual comfort and polish.

**Independent Test**: Can be tested by playing passages featuring wide field-of-view transitions (`62°` to `139°`), banked turns, and full `360°` rolls across both standard (`1x`) and high-density displays, confirming zero rapid pixel-popping shimmer and verifying a subtle, slow, calm pulse across individual stars.

**Acceptance Scenarios**:

1. **Given** sweeping camera turns, axial rolls, or dynamic field-of-view changes against dark deep space, **When** observing dense regions of background stars, **Then** stars remain visually stable without rapid single-pixel popping, static-snow shimmer ("chuvisco"), or bloom threshold flashing.
2. **Given** calm and active passages viewed over several seconds, **When** focusing on the background starfield, **Then** stars exhibit a gentle, slow, organic brightness pulse that stays subtle and uncluttered without strobing to high-frequency audio transients.

---

### User Story 3 - Calm, Pulse-Free Living Star Through Track Endings (Priority: P2)

As any song reaches its final seconds, fades out, or transitions into the post-music epilogue fade-to-black, the Living Star maintains smooth, predictable behavior. Its disc size, corona halo, limb prominences, brightness, and crepuscular sunbeams settle calmly and monotonically without sudden jumps, unexpected size snaps, brightness flashes, or erratic out-of-nowhere pulses.

**Why this priority**: Weird erratic sun pulses at the end of every song undermine the emotional resolution of the journey and break immersion right before the final fade-to-black.

**Independent Test**: Can be tested across tracks with gradual calm fade-outs, abrupt endings, high-energy climactic endings, and trailing silence by observing the final `15` seconds before music end through the `5`-second epilogue, verifying smooth continuity with zero erratic jumps in star radius, corona halo, or bloom brightness.

**Acceptance Scenarios**:

1. **Given** a track fading out smoothly or containing quiet gaps between final notes near the end of the music, **When** audio energy approaches or crosses the silence threshold, **Then** the Living Star's angular size, corona, and brightness transition smoothly without sudden jumps or erratic flickering.
2. **Given** a track ending abruptly at high energy or containing residual low-frequency decay after the music ends, **When** entering and progressing through the `5`-second post-music epilogue, **Then** corona and prominence activity damp smoothly to a calm resting state with zero unexpected pulses, residual bass spikes, or sudden scale snaps.
3. **Given** a track cooling thermally toward the calm ending palette at the end of the music, **When** the star color transitions across intermediate white-hot tones toward cool blue, **Then** overall star brightness and bloom stay visually balanced without a sudden mid-transition brightness surge or flash.

---

### Edge Cases

- **Silent or ultra-quiet tracks**: Center spectrum bars rest cleanly at a minimal baseline along the spine; background stars remain stable with a gentle pulse; the Living Star stays completely steady with zero erratic pulses.
- **Tracks with abrupt cuts vs. long trailing silence vs. sparse final notes**: Whether audio stops instantaneously at full volume, dips below the silence threshold repeatedly between final chords, or ends with low-frequency reverb tail, the Living Star settles smoothly without jumping or pulsing.
- **Extreme viewing angles and horizon distance**: At wide field-of-view surges (`139°`) and across curved far-horizon highway segments, both the center spectrum bars and background stars remain free of moiré shimmer, aliasing breakup, or abrupt distance cutoff seams.
- **Arbitrary timestamp reconstruction**: Seeking or evaluating any arbitrary timestamp directly produces the exact same spectrum bar state, starfield pulse phase, and ending star state without depending on frame history.
- **Dynamic thermal color shifts**: Spectrum bar colors smoothly remain hue-pure and legible across all five palette regimes (Blue, Stellar White, Gold, Orange, Crimson) without clipping into washed-out white blocks or disappearing into the dark glass.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Smooth Smoked-Glass Highway Surface)**: The Solar Loom's main highway deck MUST remove all existing irregular procedural center lines, circuits, trusses, and longitudinal threads outside the center analyzer channel so the smoked-glass surface remains clean and smooth while preserving the existing dual side LED rails, outer guardrails, and reflective glass aesthetic.
- **FR-002 (Continuous Mirrored Center Spectrum Analyzer)**: The center of the highway deck MUST display a thin continuous glowing spine line flanked symmetrically on both sides by segmented horizontal neon bars occupying the central ~45% of the glass lane (leaving clean smooth smoked-glass margins beside both side LED rails), arranged in road-anchored banks passing beneath the camera with symmetric longitudinal band ordering (`bass → mid → treble → mid → bass`) spanning continuously from foreground to horizon fade without popping or disappearing at mid-range distance transitions.
- **FR-003 (Real-Time Multi-Band Musical Reactivity)**: Each bar in the mirrored spectrum banks MUST represent a distinct logarithmic frequency band (covering bass, midrange, and treble) derived deterministically from the track's audio spectrum, scaled against a shared track-wide dynamic reference with gentle spectral tonal balance (so quiet passages remain restrained while climaxes expand fully) and reactive attack/smooth natural decay like an authentic real-time spectrum analyzer.
- **FR-004 (Glass-Panel Integration & Scenario Palette Synchronization)**: The center spectrum analyzer MUST preserve the dark smoked-glass panel look (maintaining sky/nebula reflections and solar specular sheen over the glass surface), MUST render a crisp luminous white center spine with subtle palette-tinted edge glow, and MUST dynamically shift the horizontal spectrum bars to match the scenario's active thermal color palette across all passages.
- **FR-005 (Aliasing-Free Background Starfield)**: Background sky stars MUST apply pixel-footprint-aware spatial filtering and energy-preserving attenuation across all star layers and diffraction glints so stars do not strobe, pop, or create static-snow shimmer ("chuvisco") during camera rotation, axial roll, or field-of-view changes on standard or high-density displays.
- **FR-006 (Gentle, Uncluttered Star & Cosmic Dust Pulse)**: Background sky stars MUST exhibit a slow, subtle, organically phased brightness pulse, and nearby floating cosmic dust particles MUST likewise have any rapid transient sparkle softened and slowed so no sky or space particles flash rapidly, strobe to audio transients, or clutter the viewport.
- **FR-007 (Smooth Ending Continuity & Silence Gating)**: Track-ending and silence transitions for musical envelopes (such as valley, buildup, and climax intensity) MUST be continuous and smooth, with zero abrupt single-frame resets when energy crosses silence thresholds or reaches the end of the music.
- **FR-008 (Epilogue & Ending Damping of Solar Corona & Prominences)**: Live solar corona and prominence modulation MUST smooth out high-frequency boundary jitter and damp cleanly into a calm resting state at the end of the music and throughout the `5`-second post-music epilogue, preventing residual low-frequency tails or clamped end frames from pulsing the Living Star or its crepuscular rays.
- **FR-009 (Balanced Thermal Cooldown Luminance)**: When the Living Star cools across intermediate thermal tones near the end of a track, its perceived brightness and bloom response MUST remain visually balanced without sudden white-crossover bloom surges.
- **FR-010 (Stateless Determinism, Scenario Isolation & Performance)**: All changes MUST be stateless and reconstructible at any arbitrary timestamp, MUST preserve deterministic song-signature identity and existing controls/experience rules, MUST NOT alter sibling scenarios (`Voxel Dreamscape` and `Synthwave Dimension`), MUST NOT introduce external dependencies, and MUST sustain `60 FPS` at `1080p`.

### Key Entities *(include if feature involves data)*

- **Highway Center Spectrum Strip**: The continuous central spine and symmetric segmented horizontal frequency-band bars embedded beneath the reflective smoked-glass highway surface from near camera to horizon dissolve.
- **Multi-Band Track Spectrum**: The deterministic, time-indexed set of logarithmic audio frequency bands extracted during track analysis and evaluated statelessly at playback time to drive the mirrored spectrum banks.
- **Anti-Aliased Background Starfield**: The multi-layer deep-space star backdrop filtered to screen pixel scale with gentle, slow, per-star phase-varied luminance modulation.
- **Ending Solar Envelope**: The continuous transition of Living Star radius, thermal color/luminance, corona elasticity, and prominence energy across the final musical seconds into the post-music epilogue.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Highway Deck & Center Spectrum Continuity)**: Visual inspection across intro, cruise, and climax stretches on `1080p` and high-DPI displays confirms `0` irregular unpatterned center lines on the glass deck, `100%` preservation of both side LED rails and smoked-glass reflections, and uninterrupted visibility of the mirrored center spectrum strip from the immediate foreground through the far horizon fade.
- **SC-002 (Authentic Multi-Band Spectrum Reactivity & Palette Cohesion)**: During isolated bass, midrange, and treble musical passages, the corresponding bars in each mirrored bank rise and decay distinctly in sync with those frequency regions while adapting seamlessly across Blue, White, Gold, Orange, and Crimson scenario phases.
- **SC-003 (Zero Background Star "Chuvisco")**: Motion inspection during wide FOV sweeps (`62°–139°`), banked turns, and `360°` corkscrew rolls shows `0` rapid single-pixel star popping, fast dust-particle flashing, or static-snow shimmer across the dark sky, while stars and space particles maintain a visibly calm, slow, subtle rhythm without screen clutter.
- **SC-004 (Pulse-Free Living Star Endings)**: End-of-track inspection across at least 3 ending styles (calm fade-out, intense climax ending, and abrupt cut / trailing silence) confirms `0` sudden star radius jumps, `0` erratic corona/ray pulses, and `0` unexpected brightness flashes during the final `15` seconds of music and the `5`-second epilogue.
- **SC-005 (Determinism, Isolation & Quality Gates)**: `100%` of automated verification gates (typechecking, full unit test suite, production build) pass with deterministic arbitrary-time reconstruction verified, zero regressions in sibling scenarios, and sustained `60 FPS` at `1080p`.

## Assumptions

- **Diegetic Spectrum Integration**: Embedding the spectrum analyzer inside the smoked-glass highway panel preserves Sonora's world-first visual philosophy because the surrounding 3D cosmos, trajectory, lighting, and landmarks remain shaped by holistic musical structure rather than acting as a standalone equalizer screen.
- **No New User Controls**: Consistent with Sonora's automatic experience rules, the spectrum analyzer, star pulse, and ending stabilization require no user-facing toggles or tuning sliders.
- **Incremental v14 Evolution**: All existing Solar Loom behaviors (orbital flight, star framing rules, Black Hole, galaxies, volumetric clouds, ring tunnels, asteroid belts, and permanent song-signature identity) remain intact except where specifically refined by this specification.
