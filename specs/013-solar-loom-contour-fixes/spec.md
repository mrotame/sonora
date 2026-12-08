# Feature Specification: The Solar Loom — Distant Contour Anti-Aliasing, Thin-Line Continuity & Clean Depth Occlusion

**Feature Branch**: `002-solar-loom-scenario` (feature directory: `specs/013-solar-loom-contour-fixes`)

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Vamos seguir com a correção que você sugerir" (following diagnostic inspection of distant and background contour artifacts in The Solar Loom during partial playback of `https://www.youtube.com/watch?v=EasD4DCtJbs`: jagged stepped bright rim teeth, dotted/beaded 1–3 px rings and far rails, low-contrast dark silhouette aliasing, horizontal far-track smearing and smudges, self-overlapping/zebra transparency and occlusion inversion between torus rings and conduits, and coarse stepped solar-ray silhouettes around asteroids; proceeding with holistic Solution 1).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Smooth, Continuous Contours & Thin Silhouettes on Distant Structures (Priority: P1)

Looking ahead along the cosmic corridor, towering conduits, floating torus rings, distant tunnel mega-rings, and rocky asteroids exhibit smooth, unbroken outer silhouettes and coherent edge highlights on both standard and high-density displays. Razor-thin curved structures (`1–3` pixels wide on screen) and bright silhouette rim accents flow cleanly along their entire curvature rather than fracturing into dotted bead necklaces, crawling bright pixel teeth, or broken dashed streaks. Subtle low-contrast dark silhouettes against deep-space backgrounds also receive clean edge smoothing instead of raw binary pixel stair-stepping.

**Why this priority**: Broken dotted rings and spiky bright-edge teeth on conduits and asteroids are the most immediately jarring visual defect across the background skyline; restoring smooth continuous geometry edges and unbroken thin lines directly resolves the core complaint.

**Independent Test**: Can be fully tested by playing or sampling passages containing distant curved approaches, towering conduit corridors, floating torus rings, tunnel mega-rings, and deep-space asteroids (for example, `t=12s–85s` on reference rhythmic tracks) and verifying zoomed contour inspections on both `1x` and high-DPI displays.

**Acceptance Scenarios**:

1. **Given** distant and mid-range towering conduits framed against open space or solar glow, **When** inspecting their vertical outlines, horizontal collar bands, and bright edge highlights, **Then** outlines step smoothly without hard jagged stair-stepping, dotted white rim spikes, or abrupt single-pixel edge discontinuities.
2. **Given** thin floating off-track rings and distant tunnel mega-rings spanning only a few screen pixels in thickness, **When** viewed in motion across curved arcs on either standard (`1x`) or high-density displays, **Then** each ring renders as a smooth, continuous solid arc rather than breaking into dotted bead-like segments or oscillating dark-bright gaps.
3. **Given** distant and mid-ground asteroids silhouetted against both luminous backgrounds (such as the galaxy or solar glow) and dark deep-space sky, **When** inspecting their rocky perimeter and grazing rim illumination, **Then** silhouettes appear smoothly anti-aliased without `1–2`-pixel binary staircase steps or sharp high-contrast outlines glued onto jagged edges.

---

### User Story 2 - True Physical Depth Occlusion & Overlap-Free Multi-Object Boundaries (Priority: P1)

Solid three-dimensional corridor structures — conduits, floating torus rings, tunnel mega-rings, curved track spans, and distant asteroids — obey natural front-to-back depth ordering as the viewer flies past them. Structures fade organically into view from the horizon without stippled pixel holes, while simultaneously never displaying translucent double walls, diagonal zebra-striped overlap patterns where rings cross conduits, or background rings falsely rendering on top of nearer foreground towers.

**Why this priority**: Previous transparency-based smoothing introduced severe visual corruption where structures appeared semi-ghosted, self-overlapped, and inverted in front-to-back order; clean physical occlusion is mandatory alongside edge smoothing so distant landmarks look solid and monumental.

**Independent Test**: Can be verified by capturing close-pass and distant tunnel stretches where floating torus rings, conduits, and curved track sections intersect visually along the camera sightline, confirming strict front-to-back occlusion, zero self-blending stripes, and zero stippled fade-in pixel holes.

**Acceptance Scenarios**:

1. **Given** floating torus rings positioned behind or intersecting alongside towering conduits along the camera sightline, **When** viewing overlapping silhouettes from any bank or pitch angle, **Then** nearer conduits cleanly hide the occluded portions of rings behind them with zero zebra-striped blending or inverted front-to-back drawing order.
2. **Given** solid three-dimensional curved structures emerging from the far draw horizon or crossing in front of the sky dome, **When** inspecting interior surfaces and overlapping bends, **Then** rear faces stay properly hidden behind front faces with zero translucent ghosting, zero mid-range opacity dips, and zero noisy stippled pixel-hole fade patterns.

---

### User Story 3 - Cohesive Distant Highway Rails & Clean Solar Silhouette Boundaries (Priority: P2)

Far ahead down sweeping highway curves and twists, the distant reflective track and its glowing dual rails remain crisp, distinct, and cleanly bounded against empty space without breaking into scattered bright dots, smearing horizontally across the cross-section, or trailing dark semi-transparent smudges off horizon bends. Where dark foreground or midground objects pass in front of the Living Star's solar rays, their outer glow cutout transitions smoothly without coarse boxy stepped haloes.

**Why this priority**: The orbital highway continuously leads the viewer's eye into the distance, and asteroids frequently silhouette across the Living Star; keeping curved horizon rails legible and solar cutouts smooth rounds out scenic polish across every camera angle.

**Independent Test**: Can be checked during curved track introductions, banked horizon bends, and asteroid passages silhouetted directly across the Living Star disc, inspecting rail separation, curve tips, and solar-shaft boundaries.

**Acceptance Scenarios**:

1. **Given** a curved or twisting section of the far orbital highway viewed ahead toward the horizon, **When** inspecting the glowing rails and outer track edges, **Then** left and right rails stay distinctly separated and continuous without dotted line breakup, cross-section color smearing, or trailing dark smudges along the far bend.
2. **Given** asteroids or other solid foreground structures crossing directly in front of the Living Star's radiant rays, **When** observing the dark silhouette perimeter against bright solar shafts, **Then** the boundary transitions cleanly without coarse boxy edge stepping or halo tearing.

---

### User Story 4 - Preserved Glow, Foreground Clarity & Responsive Real-Time Playback (Priority: P2)

Smoothing distant contours, thin arcs, and solar boundaries preserves the visual punch of neon accents, pitch-black deep-space contrast, crisp close-range track details, and smooth `60 FPS` playback at `1080p`. Jumping immediately to any arbitrary moment in a song reconstructs the exact same crisp frame without frame-history trailing, motion ghosting, or alterations to musical pacing, star thermal colors, or landmark choreography.

**Why this priority**: Anti-aliasing fixes must not smudge nearby surfaces, introduce ghosting under fast wide-angle motion, regress performance below real-time targets, or alter existing experience behavior.

**Independent Test**: Can be validated by benchmarking playback frame pacing at `1080p`, performing instant forward/backward seeks across intense high-speed rolls, and visually comparing foreground clarity and v12 scenario features before and after the fix.

**Acceptance Scenarios**:

1. **Given** a fast, high-energy musical sequence with wide perspective turns and dense corridor geometry, **When** running real-time playback at `1080p`, **Then** frame pacing sustains smooth `60 FPS` responsiveness without motion ghosting, smearing trails, or close-range track blurring.
2. **Given** arbitrary forward and backward jumps to any timestamp in any track, **When** inspecting distant contours, lighting, musical pace response, Blue-to-Yellow-to-Red star progression, and world layout, **Then** every frame reconstructs deterministically with identical visual quality and zero side effects on sibling scenarios or prior gameplay rules.

---

### Edge Cases

- **Extremely thin distant projections (`~1–2` screen pixels)**: Tilted torus rings, far conduits, and curving far rails remain unbroken rather than dropping pixels or oscillating in brightness along diagonals.
- **Extreme high-contrast vs. low-contrast edges**: Smoothing applies effectively both to bright glowing rims next to pure black sky and to subtle dark silhouettes over dark space, without flattening bright neon accents or skipping dim rock outlines.
- **Overlapping horizon fade and depth transitions**: Structures smoothly fading into visibility at the far horizon never expose interior back walls or corrupt background occlusion against closer objects.
- **High-density (HiDPI) vs. standard (`1x`) screens**: Edge smoothness and thin-line stability remain consistently effective on high-DPI displays without degrading due to lower subpixel coverage budgets.
- **Silhouettes crossing intense solar glare**: Solid dark bodies silhouetted in front of the Living Star maintain clean, solid dark interiors and smooth corona/ray transitions even during intense red climax radiance.
- **Rapid wide-angle camera banking and corkscrew turns**: Smooth contours remain stable without trailing ghost artifacts or direction-dependent flicker during fast camera rotation.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Continuous Thin Geometry & Grazing Rim Smoothing)**: Thin curved elements and grazing silhouette highlights — including floating torus rings, distant tunnel mega-rings, conduit rims, conduit collars, and asteroid edge rims — MUST render smoothly and continuously without dotted/beaded line fragmentation, crawling single-pixel sparkles, or jagged bright stair-step teeth.
- **FR-002 (Full-Range Edge Anti-Aliasing Without Halo Distortion)**: Contour anti-aliasing MUST smooth both high-contrast bright-to-dark silhouettes and subtle low-contrast dark-on-dark edges, while avoiding excessive neighbor blending or glow contamination that breaks thin `1`-pixel curves or smudges bright edges.
- **FR-003 (True Solid Depth Ordering & Artifact-Free Horizon Transitions)**: Solid three-dimensional structures (conduits, torus rings, mega-rings, far track spans, and distant asteroids) MUST preserve strict front-to-back physical occlusion with zero self-overlapping interior stripes, zero background-over-foreground drawing inversions, and horizon transitions free of stippled fade-in holes.
- **FR-004 (Cohesive Distant Curved Highway Rendering)**: Distant curved track segments and twists MUST preserve clear, unbroken glowing rail geometry and sharp outer boundary silhouettes without horizontal rail smearing, broken dashed pixels, double-wall overlap, or dark horizon smudging.
- **FR-005 (Smooth Solar-Ray Silhouette Boundaries)**: Transitions where solid world silhouettes block solar light shafts and cosmic haze MUST appear smooth and cohesive without coarse boxy stepped borders or transparency-induced mask inconsistencies.
- **FR-006 (Consistent Cross-Display Quality)**: Distant contour anti-aliasing and thin-line continuity MUST deliver consistent visual quality on both standard (`1x`) and high-density (`> 1.25x`) screens without dropping visibly in smoothness at higher display scales.
- **FR-007 (Preserved Near Sharpness & Active Visual Identity)**: Improvements MUST maintain sharp near-field track and crystal clarity, deep pitch-black space contrast, glowing neon punch, and all active Solar Loom behaviors (musical-pace speed and field of view, natural Blue → Yellow → Red star thermal progression, and complete Comet removal).
- **FR-008 (Stateless Determinism, Scenario Isolation & Real-Time Performance)**: Changes MUST remain isolated to The Solar Loom with zero external library additions and zero impact on sibling scenarios, MUST reconstruct identically for any arbitrary timestamp without frame-history state or temporal ghosting, and MUST sustain the `60 FPS` at `1080p` performance target.

### Key Entities *(include if feature involves data)*

- **Distant Corridor Silhouette**: The visual outer boundary, surface edge contrast, and horizon emergence behavior of distant conduits, torus rings, mega-rings, curved tracks, and asteroids viewed across mid-to-far range.
- **Thin Luminous Accent**: Any narrow curved trim, glowing highway rail, or grazing silhouette rim whose projected screen footprint approaches single-pixel scale.
- **Occlusion & Halo Boundary**: The front-to-back visibility boundary where overlapping solid corridor structures and solar atmospheric rays meet without visual bleed or stepped cutouts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Elimination of Broken Thin Lines & Bright Contour Teeth)**: Visual capture inspection across rhythmic passages containing distant track curves, conduit tunnels, floating torus rings, and deep-space asteroids (including `t=12s–85s` on reference music `https://www.youtube.com/watch?v=EasD4DCtJbs`) shows `0` dotted/beaded `1–3`-pixel ring breakups, `0` bright jagged rim spikes on conduit outlines, and smooth contours across both bright-rimmed and dark-on-dark silhouettes on both `1x` and high-DPI displays.
- **SC-002 (Elimination of Depth Inversion & Overlap Artifacts)**: Close and distant inspection of intersecting conduits, floating torus rings, mega-rings, and curved far track segments shows `0` instances of background rings drawing over nearer towers, `0` diagonal zebra-striped overlap artifacts, and `0` stippled pixel-hole fade artifacts.
- **SC-003 (Clean Far Highway & Solar Silhouette Borders)**: Far curved orbital track stretches retain legible dual rails free of horizontal smearing or trailing dark horizon smudges, and asteroids silhouetted against the Living Star display smooth ray borders free of coarse boxy haloes.
- **SC-004 (Sustained Performance, Sharpness & Stateless Reproduction)**: Playback sustains `60 FPS` at `1080p`, preserves near-field track and foreground crystal sharpness, and produces identical clean frames across out-of-order timestamp jumps with `0` motion ghosting.
- **SC-005 (Verification Gates & Scenario Isolation)**: `100%` of existing automated quality, determinism, and release verification checks pass cleanly with zero changes outside The Solar Loom and zero regressions to existing musical-pace, thermal star, or comet-removal behaviors.

## Assumptions

- **Incremental Refinement Over Active v12 State**: This specification builds directly upon the current v12 working state of The Solar Loom without altering world layout seeds, landmark selection odds, musical-pace envelopes, or Living Star color progressions.
- **World Generation Continuity**: Visual contour and rendering refinements do not change deterministic world geometry generation logic for a given track, leaving per-song layout identity untouched.
- **Single-Moment Visual Filtering**: Edge smoothing and contour stabilization rely strictly on information within the current evaluated moment without accumulating cross-frame motion history, preserving stateless determinism and preventing ghosting during rapid camera motion.
