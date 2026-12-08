# Feature Specification: The Solar Loom — Calm-Passage Spectrum Sensitivity & Clean Bar Rendering

**Feature Branch**: `002-solar-loom-scenario` (feature directory: `specs/015-solar-loom-spectrum-polish`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Ficou quase perfeito, mas na introdução e em momentos mais calmos, o espectro fica muito fraco. Ele deveria ser um pouco mais sensivel em momentos mais simples. Além disso, encontrei um bug. Em alguns momentos, um resquicio do circuito antigo fica na estrada poluindo. Rode o cenario, verifique frame a frame para ter uma ideia e proponha melhorias em relação ao espectro e a sujeira resquicio do cirtuito antigo."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Clean, Artifact-Free Center Spectrum Bars Without Grid or Circuit Remnants (Priority: P1)

While traveling along The Solar Loom's orbital glass highway across all camera angles, curves, and distances, the player sees each horizontal spectrum bar along the center spine as a crisp, unbroken glowing bar resting on dark smoked glass—completely free of internal longitudinal grooves, crosshatched grid lines, speckled moiré interference in the midground, phantom stubs hugging the spine during silence, or seam glitches at distant road transitions.

**Why this priority**: Internal vertical cuts across the bars and mid-distance aliasing create grid-like and dotted patterns that look like leftover circuit lines polluting the smoked-glass road, directly undermining the clean glass-panel aesthetic seen in the reference design.

**Independent Test**: Can be fully tested by viewing straight, curved, and sloped segments across calm and high-energy passages from near foreground to horizon fade, verifying that every visible bar is solid horizontally, no dark vertical lines slice through the bars, no stippled/grid interference appears mid-road, quiet bands leave the spine clean without ghost ticks, and the distant highway blends smoothly to the horizon.

**Acceptance Scenarios**:

1. **Given** an active track driving high-amplitude bars across the center analyzer channel, **When** viewing the highway from foreground to horizon, **Then** each horizontal bar renders as a solid, continuous luminous pill separated solely along the direction of travel by clean dark glass gaps, with zero vertical dividing grooves creating a circuit-like grid.
2. **Given** curved or elevated highway stretches viewed into the mid-range distance (`~70 m` to the horizon), **When** longitudinal bars converge in perspective, **Then** adjacent bars blend smoothly into a uniform glowing envelope without speckled, checkered, or zig-zag interference patterns on the road deck, and without near-to-far seam artifacts.
3. **Given** silent frames or inactive high-frequency bands during a calm section, **When** inspecting the edges immediately flanking the white center spine, **Then** inactive frequency bands stay cleanly retracted behind the spine without leaving permanent protruding tick marks or dotted seams along the road.

---

### User Story 2 - Expressive Spectrum Sensitivity in Intros and Calm Passages (Priority: P1)

During track introductions, minimal verses, soft ambient bridges, and delicate melodic passages, the mirrored center spectrum analyzer visibly breathes, ripples, and reacts in real time across bass, midrange, and treble bands rather than hugging the center spine as flat, barely perceptible slivers. At the same time, major drops and climactic sections retain full-impact expansion so calm moments feel alive while peaks still feel unmistakably louder and more dramatic.

**Why this priority**: Many songs open with `20–60` seconds of minimalist intro or alternate between sparse verses and heavy drops; an analyzer tuned purely against climax peak volume renders the centerpiece road display nearly static for large portions of the journey.

**Independent Test**: Can be tested by playing tracks with quiet minimalist introductions, melodic midrange bridges, light high-hat/percussion patterns, and full-volume climactic drops, confirming clearly visible rhythmic bar motion during intros and calm passages while preserving recognizable dynamic growth into drops.

**Acceptance Scenarios**:

1. **Given** a quiet track introduction or calm minimalist verse (`~25–35%` of peak track loudness), **When** viewing the mirrored spectrum banks along the highway center, **Then** bass, melodic midrange, and light percussion clearly extend bars into the center glass lane with readable rhythmic movement rather than sitting flat against the white spine.
2. **Given** gentle midrange vocals, synths, or crisp hi-hats in simple low-density passages, **When** observing the outer half of each mirrored frequency bank, **Then** midrange and treble bars register distinct, balanced motion aligned with those instruments without requiring full-band drop volume.
3. **Given** a transition from a calm verse into a full-intensity drop or climax, **When** comparing bar excursions across both sections, **Then** calm bars stay comfortably restrained compared to climaxes, while climax bars expand cleanly to full channel width without fusing into an unreadable solid wall.

---

### Edge Cases

- **True silence or pre-song/post-song stillness**: Heightened low-level sensitivity MUST NOT amplify background silence or sensor noise into false bar motion; silent intervals remain completely calm along the clean center spine.
- **Tracks with uniformly quiet or uniformly loud mastering**: Adaptive local sensitivity MUST lift genuine musical detail in dynamic tracks while keeping uniformly quiet tracks restrained and preventing uniformly loud tracks from pegging every bar at maximum width.
- **Extreme viewing angles and horizon curves**: Tight turns, hills, banked curves, and wide field-of-view surges MUST NOT expose vertical grid moiré, flickering sub-pixel bars, or boundary seams along the glass highway.
- **Stateless arbitrary-time playback**: Evaluating or seeking directly to any timestamp MUST yield the exact same spectrum bar widths and clean smoked-glass appearance without depending on prior frame history.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Unbroken Solid Horizontal Spectrum Bars)**: Each horizontal bar inside The Solar Loom's center highway spectrum strip MUST render as a single unbroken horizontal glowing element spanning its amplitude width from the white center spine, without internal vertical segmentation slits that form longitudinal parallel lines or grid patterns across the road.
- **FR-002 (Moire-Free Distance Continuity & Clean Zero-Floor)**: The center spectrum strip MUST smoothly blend adjacent longitudinal bars before sub-pixel aliasing or checkered interference can occur in the mid-to-far highway distance, MUST retract inactive frequency bands cleanly without leaving fixed protruding stubs beside the spine, and MUST transition across the near-to-far highway rendering boundary cleanly with zero overlapping seam artifacts.
- **FR-003 (Clear Longitudinal Bar Separation)**: Adjacent horizontal bars along the road MUST maintain distinct, well-proportioned dark smoked-glass gaps between consecutive frequency steps so individual bars remain crisp and legible both in delicate quiet phrases and at full-width climaxes.
- **FR-004 (Perceptual Loudness Response for Calm & Intro Sensitivity)**: The spectrum analyzer MUST apply perceptual loudness scaling (compressing extreme dynamic-range disparities rather than mapping amplitude nearly linearly) combined with a bounded, smooth local-context sensitivity boost so quiet introductions and simple passages produce expressive, readable bar excursions while still clearly distinguishing quiet verses from full-power climaxes.
- **FR-005 (Balanced Tonal Presence Across Midrange & Treble)**: Frequency weighting across the analyzer's logarithmic bands MUST provide sufficient midrange and high-frequency presence so delicate vocals, synths, and light percussion during simple passages animate their corresponding mirrored bars clearly without artificial noise amplification in silent bands.
- **FR-006 (Architectural & Experience Preservation)**: All improvements MUST remain scoped strictly to The Solar Loom's spectrum responsiveness and highway glass rendering, MUST remain stateless and deterministically reconstructible at any timestamp, MUST keep deterministic song-seed identity intact (incrementing scenario version cleanly while preserving song-anchored world geometry), MUST leave sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`) unchanged, and MUST preserve smooth `60 FPS` performance with zero added external dependencies.

### Key Entities *(include if feature involves data)*

- **Mirrored Highway Spectrum Bar**: A solid, horizontally continuous glowing frequency bar embedded under the reflective smoked glass on both sides of the white center spine, cleanly separated from longitudinal neighbors and tapering cleanly into distance.
- **Perceptual Spectrum Envelope**: The deterministic, stateless, timestamp-evaluated loudness-compressed and gently context-balanced multi-band amplitude profile driving calm-passage sensitivity and climax headroom.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Zero Circuit or Grid Artifacts)**: Frame-by-frame inspection across full-track sweeps (`1 s` intervals from `0 s` to end-of-epilogue) reveals `0` frames exhibiting vertical bar slits, longitudinal grid lines inside the analyzer, mid-distance checkered moiré speckles, ghost stubs beside the spine in silence, or near-far boundary seams on the glass road.
- **SC-002 (Intro & Calm-Passage Readability)**: During quiet introductions and low-energy passages (`~25–35%` of peak track loudness), active dominant frequency bars visually occupy **`~25–55%`** of the available analyzer half-width (compared to hugging near `< 15%` previously) with clear distinction from resting silent bands (`0%`).
- **SC-003 (Dynamic Headroom & Bar Separation at Climax)**: During full-intensity climaxes, peak bars reach `90–100%` of channel half-width while preserving visible dark smoked-glass spacing between consecutive longitudinal bars across `>= 85%` of the near foreground strip.
- **SC-004 (Quality, Determinism & Smooth Frame Rate)**: Automated quality and verification gates pass `100%` with zero regressions to sibling scenarios, arbitrary-timestamp evaluation reproduces identical values within strict tolerance, and frame rendering sustains `60 FPS` at `1080p`.

## Assumptions

- **Existing Multi-Band Pipeline Retained**: The 16-band logarithmic whole-track spectrum analysis, mirrored longitudinal bank arrangement (`bass → mid → treble → mid → bass`), luminous white center spine, scenario thermal palette shifts, starfield anti-aliasing, and ending Living Star stabilization introduced in the preceding slice remain in place and are refined rather than replaced.
- **Solid Bar Aesthetic Matches Reference**: Removing the vertical sub-slits inside each bar aligns directly with the user's original reference image, where bars are uninterrupted horizontal neon segments flanked by smoked glass.
- **Adaptive Sensitivity Remains Subordinate to Climaxes**: Local context boosting in quiet passages is capped so a calm intro still reads visibly softer and calmer than a full drop or climax.
