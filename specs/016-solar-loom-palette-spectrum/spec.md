# Feature Specification: The Solar Loom — Golden Mid-Speed Palette & High-Speed Spectrum Motion

**Feature Branch**: `016-solar-loom-palette-spectrum`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Temos dois juster para fazer no cenario Solar Loom. 1 - A cor. Na parte média da musica, o cenario fica branco. Branco deve ser uma cor de transição, não uma cor ativa. A musica em velocidade média deveria ser Amarelo dourado. Calmo = azul super nova, médio = Amarelo dourado, intenso = Laranja, Extremo = Vermelho Gigante vermelha. 2 - Em alta velocidade, as barras de espectro na pista não conseguem acompanhar e ficam presas em uma unica posição. Isso deve ser corrijido."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Active Golden Yellow Mid-Regime with Brief White Crossover Transition (Priority: P1)

As a song progresses through calm openings, moderate-pace verses and choruses, intense drops, and extreme climaxes in The Solar Loom, the Living Star, sunlight, highway rails, ring trims, spectrum bars, close clouds, and glass reflections embody four unmistakably distinct active color regimes: **Supernova Blue** during calm passages, **Golden Yellow** during moderate energy and medium travel speeds, **Solar Orange** during intense sections, and **Red Giant Crimson** during extreme climaxes. Pure white appears solely as a fleeting crossover bridge when warming out of or cooling back into Supernova Blue, never as a sustained active state where medium music lingers or washes out.

**Why this priority**: Moderate sections and medium-speed grooves make up the bulk of most songs; having the world stall in washed-out white during those passages strips the scenario of warmth, contrast, and musical readability.

**Independent Test**: Can be fully tested across tracks with calm intros/valleys, medium-speed active sections, intense builds/choruses, and extreme climaxes (plus calm endings), verifying that calm moments read Supernova Blue, medium-speed active sections settle cleanly in saturated Golden Yellow, intense passages shift into rich Solar Orange, extreme climaxes burn Red Giant Crimson, and white appears only briefly during cool-to-warm and warm-to-cool crossings.

**Acceptance Scenarios**:

1. **Given** a non-silent track playing through a moderate-energy or medium-speed passage, **When** inspecting the Living Star, illuminated highway rails, spectrum bars, ring accents, and highway glass reflections, **Then** the dominant active color reads clearly as rich Golden Yellow rather than white, pale cream, or desaturated silver-gray.
2. **Given** a track spanning all four musical intensity levels, **When** comparing calm passages, moderate/medium-speed passages, intense passages, and extreme climaxes, **Then** the world clearly presents Supernova Blue (calm), Golden Yellow (medium), Solar Orange (intense), and Red Giant Crimson (extreme) without passing through green, olive, violet, or pink casts.
3. **Given** a gradual warm-up from Supernova Blue into Golden Yellow (or cool-down from Golden Yellow back to Supernova Blue), **When** observing the crossover between cool and warm hues, **Then** white serves strictly as a brief transitional inflection point rather than a plateau where the scene rests during steady music.

---

### User Story 2 - Smooth, Freeze-Free Track Spectrum Bar Motion at High Speed (Priority: P1)

When The Solar Loom surges into fast rhythmic grooves and high-speed climaxes (up to maximum orbital speed), the mirrored horizontal spectrum bars embedded along the center of the reflective glass highway continue streaming fluidly beneath the viewer in sync with forward travel rather than locking visually into a fixed screen position, stuttering backwards, or collapsing into a stationary strobe pattern.

**Why this priority**: High-speed surges and climaxes are the signature kinetic moments of the experience; having the centerpiece highway spectrum visually freeze in place directly contradicts the sensation of extreme velocity.

**Independent Test**: Can be fully tested across slow (`~60 km/h`), medium (`~120 km/h`), fast (`~140–195 km/h`), and peak (`~240 km/h`) speeds on a continuous playback sweep, verifying that individual spectrum bars stream smoothly past the camera without locking to a static screen position or exhibiting backward stroboscopic motion.

**Acceptance Scenarios**:

1. **Given** a fast-paced track cruising through active rhythmic grooves (`~135–195 km/h`, including the `~144 km/h` speed range) or peaking at maximum speed (`~240 km/h`), **When** observing the center spectrum bars on the foreground and midground glass highway, **Then** the bars move continuously and fluidly past the viewer in clear forward-travel motion without locking into a stationary screen position or crawling backwards.
2. **Given** a track accelerating smoothly from calm speed (`~60 km/h`) through medium speed (`~120 km/h`) into an extreme climax (`~240 km/h`) and decelerating back down, **When** watching the spectrum strip continuously across speed transitions, **Then** bar separation, rhythmic amplitude responsiveness, and visual continuity remain smooth and legible without abrupt popping or distracting flicker.
3. **Given** calm, slow, and medium-speed passages, **When** inspecting the spectrum strip on the smoked-glass deck, **Then** the existing clean unbroken mirrored horizontal bars and crisp white center spine remain sharp, reactive, and free of grid or circuit artifacts.

---

### Edge Cases

- **Silence and near-silent ambient passages**: True silence and minimal calm passages remain serenely in Supernova Blue with the spectrum retracted cleanly behind the spine; heightened mid-range Golden Yellow calibration must not push quiet ambient tracks into false warm regimes.
- **Uniformly loud vs. dynamic quieter tracks**: Both high-loudness tracks and dynamically contrasting quieter tracks reach Golden Yellow at medium intensity, Solar Orange in intense sections, and Red Giant Crimson at true climaxes, while genuinely flat low-energy ambient tracks remain restrained in the cooler range.
- **Rapid speed fluctuations and varying display refresh rates**: Speed transitions across the temporal stroboscopic lock bands and moderate variations in display frame pacing must not cause sudden bar popping or frozen bar lockups.
- **Arbitrary timestamp evaluation and seek parity**: Evaluating world thermal color and spectrum bar layout at any arbitrary timestamp produces the exact same deterministic state regardless of playback history or traversal direction.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Four-Tier Active Thermal Progression)**: The Solar Loom's thermal palette MUST establish four distinct active visual regimes across the Living Star, cast sunlight, highway rails, center spectrum bars, ring trims, close clouds, and deck reflections: **Supernova Blue** (calm), **Golden Yellow** (medium energy / medium speed), **Solar Orange** (intense), and **Red Giant Crimson** (extreme climax).
- **FR-002 (White Strictly as Brief Transition)**: Pure white MUST operate solely as a narrow, short-lived transitional bridge between Supernova Blue and Golden Yellow so the world does not linger in white during steady moderate music, while preserving hue-pure color transitions free of green, olive, violet, or pink intermediate casts.
- **FR-003 (Speed-Coupled Mid-Regime Calibration)**: Thermal mapping MUST align moderate musical intensity and medium travel pace reliably with saturated Golden Yellow (accounting for highlight compression so golden surfaces read unmistakably yellow-gold rather than washed-out white), while preserving calm Supernova Blue at low energy/valleys/calm endings, Solar Orange at high intensity, and Red Giant Crimson at extreme climaxes.
- **FR-004 (Freeze-Free High-Speed Spectrum Continuity)**: The highway center spectrum display MUST maintain smooth, legible forward-travel motion across the entire `60–240 km/h` speed range, eliminating stroboscopic frame-step lockups where bars appear stuck in a fixed screen position or reverse-crawling at high speeds.
- **FR-005 (Cross-Speed Visual Continuity & Musical Fidelity)**: Any adaptation of the spectrum strip at high speeds MUST transition smoothly across speed changes without visual pops, keep bars visually anchored to the highway without appearing to drag along with the camera, and preserve real-time multi-band musical amplitude readability and clean dark spacing between bars.
- **FR-006 (Determinism, Scenario Isolation & Performance)**: All adjustments MUST remain strictly confined to The Solar Loom (leaving sibling scenarios and shared audio-analysis contracts unchanged), preserve stateless arbitrary-timestamp determinism and permanent song-seed identity (updating the scenario version cleanly), introduce zero external dependencies, and sustain `60 FPS` at `1080p`.

### Key Entities *(include if feature involves data)*

- **Four-Regime Thermal Progression**: The continuous intensity-and-pace-driven color curve mapping musical energy and speed through active Supernova Blue, a brief neutral white crossover, active Golden Yellow, active Solar Orange, and active Red Giant Crimson.
- **Speed-Adaptive Highway Spectrum Pattern**: The deterministic highway-anchored spectrum bar layout whose longitudinal spatial frequency and smoothing adapt smoothly with travel speed so bar motion remains legible and free of stroboscopic lockup from calm cruise to peak velocity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Zero Sustained White Plateau in Medium Music)**: Across representative dynamic tracks, `0%` of steady moderate-intensity / medium-speed passages settle in neutral or washed-out white; sampled medium-pace sections consistently display saturated Golden Yellow across the Living Star, highway accents, and reflections.
- **SC-002 (Clear Four-Regime Visual Separation)**: Sampling across calm openings/valleys, moderate medium-speed verses, intense builds/choruses, and extreme climaxes demonstrates unmistakable visual separation across Supernova Blue, Golden Yellow, Solar Orange, and Red Giant Crimson with `0` off-hue green, olive, violet, or pink artifacts.
- **SC-003 (Zero High-Speed Spectrum Lockup)**: Continuous motion inspection across fast grooves (`~135–195 km/h`, specifically including `~144 km/h`) and peak surges (`~240 km/h`) confirms `0` instances of spectrum bars appearing frozen in a single screen position or moving backwards against track travel.
- **SC-004 (Smooth Transitions, Determinism & Gates)**: Speed transitions across the full `60–240 km/h` envelope exhibit zero abrupt pattern jumps, arbitrary-timestamp evaluation reproduces identical state within strict deterministic bounds, `100%` of automated verification gates pass with zero sibling-scenario regressions, and rendering sustains `60 FPS` at `1080p`.

## Assumptions

- **Existing Thermal Hue-Purity Constraints Remain Valid**: Keeping a narrow neutral white inflection point between cool blue and warm gold remains the cleanest way to prevent green/olive or purple/pink intermediate casts in linear color mixing, provided it is compressed into a brief transition rather than an active plateau.
- **Existing `60–240 km/h` Speed & `62°–139°` FOV Envelopes Preserved**: Travel speeds and dynamic field-of-view curves remain unchanged; the spectrum bars adapt to those speeds rather than slowing down the craft.
- **Existing Unbroken Bar Aesthetic Retained**: The clean solid horizontal spectrum bars, white center spine, and calm-passage sensitivity established previously remain the visual baseline.
