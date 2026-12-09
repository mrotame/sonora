
# Sonora - Product Specification

> **Document purpose:** define what Sonora is, the experience it should provide, and the product-level rules its implementation must satisfy.
>
> **Status convention:** `DECIDED` means approved; `PROPOSED` means a candidate approach not yet approved; `OPEN` means unresolved.

## 1. Project overview

### 1.1 Concept

**DECIDED** — Sonora is a web application that takes a music source, analyzes its audio, and generates a procedural 3D visual world synchronized with the music.

The experience must go beyond a conventional audio visualizer or equalizer. Music should influence the world itself: its geometry, architecture, lighting, particles, atmosphere, deformations, and motion.

### 1.2 Project goals

- Create an immersive, music-synchronized 3D experience.
- Offer multiple visually distinct worlds that the user can choose from.
- Make the music meaningfully shape the environment, rather than merely driving bars or waveforms.
- Keep the experience visually compelling while using efficient techniques that avoid unnecessarily demanding hardware.
- Make the generated experience reproducible for the same audio content and scenario, within the defined determinism constraints.

### 1.3 Project context

**DECIDED** — Sonora is a personal portfolio project. The initial goal is to build a compelling and technically sound experience, not a commercial product.

## 2. User experience

### 2.1 Main flow

**DECIDED** — The MVP user flow is:

1. The user opens the application.
2. On the initial screen, the user provides a public YouTube video URL and chooses a visual scenario on that same screen.
3. The user presses the start button.
4. The application transitions to a loading screen.
5. During loading, Sonora obtains and processes the audio, analyzes the music, and prepares the deterministic world.
6. When preparation is complete, music playback and the visual experience start automatically.
7. The experience and world progression end when the music ends.

**DECIDED — Initial screen design (2026-11-18, user-approved prototype; updated 2026-12-01 for 3rd scenario)** — The brand "Sonora" sits at the top-left of the page. The URL field, the scenario selector and the start button are three separated blocks inside one dark neon-outlined panel (16:9 on wide screens). The scenario selector is a set of icon tiles (one per scenario, selected one highlighted), not a dropdown. Behind the panel, under a translucent purple veil, a blurred real screenshot of the selected scenario is shown: Synthwave Dimension shows its sunset with the city; Voxel Dreamscape shows the Overworld and the Nether split by a diagonal; The Solar Loom shows its curved reflective glass orbital highway, boiling star, dark megastructure conduits, and nebula vista. On a phone in portrait the tiles stack one per row; in landscape they sit side by side and wrap onto new rows. The loading screen reuses the same background and panel and shows the current step, a progress bar and a percentage. The percentage is an estimate, not a measurement of remaining time: only the music analysis reports real progress, while the other steps (audio acquisition, decoding, world building) advance by estimated ranges and never go backwards or reach the next step early. The current UI copy and error messages are in Brazilian Portuguese.

### 2.2 Playback behavior and controls

**DECIDED** — The MVP does not provide user-facing transport/playback controls.

There will be no:
- Pause or resume.
- Seek.
- Rewind or fast-forward.
- Playback-speed adjustment.
- User-facing playback interruption controls.

A persistent audio **volume slider** (0–100%, default 80%, persisted in `localStorage` as `sonora.volume`) is shown in the bottom-left corner across all screens, including playback.

The music starts automatically once loading and preparation are complete. The world advances during playback and the experience ends when the music ends.

This restriction applies to the user interface and MVP interaction model. It does **not** remove the underlying deterministic requirement to calculate or reconstruct world state at an arbitrary timestamp.

### 2.3 Camera and user perspective

**DECIDED**
- The camera represents the user and is the protagonist/perspective of the experience.
- The camera continuously advances forward in a straight line.
- The camera's forward movement is independent of its viewing direction.
- The user can look horizontally to either side, within a maximum range of 65 degrees from the forward direction (changed from 45 to 55 degrees on 2026-11-15 and to 65 degrees on 2026-11-16, user-authorized).
- The user can also look vertically, within independent limits of 55 degrees upward and 30 degrees downward (changed from 45/45, user-authorized 2026-11-15).
- The angular limits are independent on each axis. They do not define a combined viewing cone.
- The permitted viewing limits are:
  - Left: -65 degrees.
  - Right: +65 degrees.
  - Up: +55 degrees.
  - Down: -30 degrees.
- Looking around must not change the direction or route of forward movement.
- The camera is not free-look. Whenever the user stops moving the mouse (desktop) or lifts the finger (mobile), the view returns slowly and automatically to the forward-facing center.
- Look input: mouse movement on desktop and finger drag on mobile. Gyroscope input is not part of the MVP.
- The experience should be automatic; the user should not need to manually tune frequency mappings, musical sensitivity, lighting, or procedural-generation parameters.
- Vehicles, characters, creatures, and other entities may appear in the environment, provided they are secondary elements with behavior independent of the camera. They must not become a player-controlled protagonist or determine the camera's route.

### 2.4 Loading, errors, and atypical audio

**DECIDED — Loading**
- The loading screen shows the stages in sequence: obtaining the audio, preparing (decoding), analyzing, generating the world.
- The loading screen displays a monotonic progress bar and percentage: music analysis reports real progress, while acquisition, decoding, and world building advance through estimated ranges (Section 2.1).
- Audio acquisition has timeouts (150 s client polling timeout, 90 s server job timeout); on expiry it becomes an error with the option to try again. Decoding, analysis, and world building do not currently enforce per-stage timeouts.

**DECIDED — Errors**
- Failures of acquisition (backend unavailable; video invalid, private, too long, too large, live, blocked, rate-limited, busy, or quota exceeded), decoding, or the Worker are fatal to the experience.
- Uncertain analysis is not a failure: when tempo, beats, or structure are unreliable, scenarios degrade gracefully and rely on energy and transients.
- Error messages are one clear, non-technical sentence stating what happened and what the user can do. Every error returns the user to the initial screen with the URL preserved.
- The client retries transient network failures while polling job status; on the backend, acquisition performs bounded download retries and automatic fallback across configured RapidAPI providers (ADR 0012). Otherwise, the user decides whether to try again.

**DECIDED — Atypical audio**
- Silent or near-silent audio: the timeline is flat and the world stays calm and stable; not an error.
- Very short tracks: accepted, with no minimum duration in the MVP.
- Abrupt endings or trailing silence: the music is considered to end at its last non-silent moment (the audio itself is never trimmed). The experience then runs the end-of-experience epilogue below, so trailing silence longer than the epilogue is not played to the end (changed 2026-11-15, user-authorized; previously the world continued until the audio ended).
- Unstable tempo or no clear pulse: low beat confidence; scenarios rely on energy and transients.
- Tracks over 10 minutes: rejected at backend validation with a specific message.

**DECIDED — End of experience** — When the music ends, a 5-second epilogue follows: the camera keeps moving slowly (50 km/h in Synthwave Dimension, 25 km/h in Voxel Dreamscape, 38 km/h in The Solar Loom) while the screen fades to black, and then the experience ends and returns directly to the initial screen (`HomeScreen`) with a status banner. (Changed 2026-11-15, user-authorized; previously the experience ended exactly when the audio ended.)

**DECIDED — Voxel Dreamscape pace (2026-11-15, user-requested; camera updated 2026-11-16)** — In Voxel Dreamscape the camera speed follows the music's intensity on its own scale (40..100 km/h, cruise 63 km/h) and its field of view widens with the speed (2026-11-17, user-requested: the whole range is 40% wider, and it widens further inside the Nether, returning to normal after leaving it). The speed graph (Section 7.1) is shown, as in Synthwave. The epilogue speed is 25 km/h. The camera rides at a fixed height above a straight road; it rises and falls only with bridges (see the next entry) and, inside the Nether, with the descent. The view does not pitch with those slopes (2026-11-18, user-requested, Voxel only): as when walking in the block game it stays level while the camera goes up and down.

**DECIDED — Voxel Dreamscape as a block world, road, day/night and Nether (implemented, `version: 36`)** — Voxel Dreamscape looks as close as practical to a block-building game (general conventions only, not its code or identity), with 1 m cubic blocks and natural terrain: a sea level, hills and mountains, rivers and lakes that do not follow the camera, plains with oak/birch forests (plus dense spruce forests on very distant mountains), layers of grass, dirt, stone, andesite, tuff and ores, beaches, tall grass, ferns, flowers and sugar cane. The camera follows a straight 3-block cobblestone road at a fixed height, rising and falling over arched wood-and-cobblestone river bridges; overworld light posts have always-lit glowstone. Drifting floating cubes stay clear of the road, rising higher with a serene cool glow during Overworld musical valleys and heightening edge shimmer (alongside intensifying portal glow) during buildups ahead of cave mouths and Nether portals. The sky follows a day/night cycle with square sun/moon, stars, realistic volumetric clouds, and an in-house "shader pack" post-processing look (sunlight/sky light, light shafts, emissive glow, water reflections, waving plants, filmic tonemapping). Mean-centered music intensity on the track's own scale (excluding silence) drives three tiers: below 50% open road, 50%–69% mountain caves (entered via a natural valley mouth), and 70%–100% the Nether (always entered and exited from a cave via an obsidian portal with a short purple flash, with the Nether cavern continuing past the exit portal into the haze). Inside the Nether (classic Nether Wastes: netherrack, lava seas/falls, hanging glowstone clusters including on low overhangs, dark red haze), the camera rides seated (~1.4 m) in a solid block-style minecart over rails on a nether-brick bridge with music-driven S-curved descents up to 45° and per-visit minimum relief contrast; Nether haze and ambient warmth shift smoothly toward fiery lava-orange on steep descents and deeper obsidian-crimson on flatter or climbing stretches; nether-brick climax archways with pulsing glowstone keystones frame the bridge during the top 20% most intense passages of each visit (with portal clearance); and nether-brick fence posts hold always-lit redstone lamps spaced on bass beats (estimated scenario-locally by `voxel/beats.ts` until shared beat analysis is promoted). Exits from the Nether advance the day/night hour (last exit at night ~21 h, second-to-last at sunset ~17.5 h, earlier exits spread from morning to afternoon; tracks without Nether visits progress dawn to midnight). Reactive lighting in caves and the Nether follows S-curved frame-level audio bands directly: caves have no redstone ore, ceiling glowstone stays steadily lit, and cave wall-lamp glowstone pulses on the mids; Nether lava falls stay steadily lit while Nether hanging glowstone pulses on the bass.

**DECIDED — Synthwave Dimension musical dynamics (implemented, `version: 18`)** — Synthwave Dimension uses mean-centered intensity normalization, smooth S-curve slope saturation, and bounded minimum elevation contrast (keeping silent tracks flat), paired with a speed/slope-driven dynamic vertical field of view (60°–86°, settling smoothly to 70° on calm endings and the epilogue), slope-responsive color temperature (cooler blue-violet on climbs, warmer magenta-orange on descents), S-curved reactive lighting, instanced luminous geometric climax archways along the top 15%–20% most intense passages (excluding calm endings), and musical valley/buildup atmosphere (clearer stars, softer solar halo, and gentler ember sway in valleys; heightened solar halo and horizon glow during buildups).

**DECIDED — Calm ending (Synthwave Dimension, 2026-11-15, user-requested)** — When the last 10 seconds of music are calm or fade out, the road becomes straight and flat for them, so the final shot shows the city and the sunset together. An intense ending keeps following the music.

**DECIDED — The Solar Loom cosmic orbital journey (implemented, `version: 17`, updated 2026-12-08)** — The Solar Loom is a deep-space orbital journey riding a continuously curving, banking, and rolling 3D dark smoked-mirror reflective glass highway (sampling the live galactic nebula cubemap with elevated smoked-glass opacity, clean smooth outer glass margins with zero irregular center circuit/truss lines, an embedded continuous center spectrum analyzer featuring a crisp luminous white center spine and symmetric road-anchored mirrored unbroken horizontal neon bars (`64 → 32 → 24` speed-adaptive octave merging over a `64 m` bank cycle driven by deterministic instantaneous speed `uTrackSpeedMs` — `2` twin bars per channel for all 16 frequency bands at low speeds, `1` bar per channel at mid speeds, `12`-band coverage at `180–240 km/h`, expanded `+20%` high-speed lateral limit up to `|u| = 0.715` inside the glass deck with speed-progressive weak-channel repression and peak boost so strong high-speed pulses stand out dramatically, `bass → mid → treble → mid → bass`, zero internal vertical slits, clean zero-floor retraction, two-stage bar and `64 m` bank-wave Nyquist continuity eliminating high-speed `60 FPS` stroboscopic lockups across `60–240 km/h` and extending cleanly until horizon dissolve, and perceptual `log1p(3.5)` + `7.0 s` bounded local-context sensitivity with `+2.5 dB/oct` HF balance) driven deterministically by the 16-band logarithmic audio spectrum (`25 ms` attack / `145 ms` decay) and synchronized to the active thermal palette under glass reflections, signed `fwidth(vUv.x)` + exact `bandCov` pixel-box-filtered non-shimmering rails and guardrails across single-threshold `580 m` near `< 580 m` and far `>= 580 m` ribbons, baked unit track tangents `aTangent`, longitudinally anisotropic axial solar sheen, `depthWrite: true` physical occlusion, matched `260–680 m` rail fade, `tNebulaCube` atmospheric mist blend ahead of horizon vanish, and monotonic arc-length horizon dissolve over `520–1,080 m` straight / `380–760 m` curved — flanked by sleek low-profile swept dark titanium-graphite aerodynamic edge fins with smooth `transparent: true` distance fade and `tNebulaCube` reflection) through a high-contrast velvet-black cosmos (with pixel-footprint `fwidth(gDir)` anti-aliased cube-projected stars pulsing gently and slowly, and calmed non-strobing cosmic dust) toward an anchoring Living Star. Camera orientation follows a twist-free 3D Bishop Frame along free, unpredictable, song-signature-driven 3D orbital trajectories driven by a deterministic `100 Hz` hybrid `musicalPace` curve (combining global tempo × confidence, centered high-passed transient + rhythmic onset cadence, track-relative active energy gating, `section`, `buildup`, `climaxWeight`, and `valley`, `60–240 km/h`, `36 km/h` epilogue) that drive fast `>= 110 BPM` grooves cleanly (`~135–195 km/h` & `~95°–122°` in active verses), keep slow `<= 80 BPM` ballads unhurried in verses (`~80–125 km/h` & `~70°–92°`) with full climax surges (`~175–225 km/h` & `~115°–135°`), and pull back in quiet openings/valleys (without recentering bias, settling straight and level only on silence and during the 5-second post-music epilogue), bounded by agile vestibular comfort limits (`ω_turn ≤ 20°/s`, `α_turn ≤ 35°/s²`, `ω_roll ≤ 60°/s`, `α_roll ≤ 60°/s²`) and strict framing guaranteeing at least 50% of the fixed deep-space Living Star remains visible inside a balanced `16:10`/`3:2` (`1.58` aspect) reference viewing frame across 100% of timestamps while enforcing tiered non-corkscrew above-deck star framing (`ndcY >= -0.05` / `>= 47.5%` across level/moderate flight and pre-climax transitions `|roll| <= 25°`, bounded `ndcY >= -0.12` / `>= 44%` at steep pure banking peaks `|roll| > 25°`, relaxing exclusively during `360°` corkscrew rolls with tightened orbital radius `cRad <= 0.46` and raised vertical floor `minAllowedY >= -0.52`), with bounded local look offsets composed relative to the curved frame. Vertical FOV breathes smoothly like a wave across a wide dynamic range (`62°–139°` asymptotic `tanh` led by `musicalPace`, `speed`, `uDive`, `section`, `buildup`, `climaxWeight`, and `valley`), paired with `~70%` optical star scale compensation (`72°` reference FOV, `22.5°` commanding apparent radius cap, `76°` quad half-angle guard) and a single smooth outer chromosphere transition so the Living Star retains monumental spherical presence during extreme super-speed surges without quad clipping or double-shell rims, while the entire celestial vault (sky dome, Living Star, nebulae, and galaxies) rotates 1:1 with the camera (`CELESTIAL_ROLL_COUPLING = 1.0`). Contrast-aware mastering loudness normalization (`intensityCeiling ∈ [0.88, 1.0]` for dynamic contrasting tracks across mastering levels while flat quiet ambient `<= 0.14` stays `< 0.62`), pace-coupled `starHeat` (`section`, `mood`, `musicalPace`, `climaxMask`, `valley`, gated centroid warmth), and global spectral brightness calibrate a mathematically hue-pure four-regime progression (**Supernova Blue (`0.00–0.13`) → Brief Neutral White Crossover (`0.18`, zero plateau) → Natural Golden Yellow (`0.24–0.56`, medium energy / medium speed) → Solar Orange (`0.68–0.80`, intense) → Red Giant Crimson (`0.88–1.00`, extreme climax)**, strictly guaranteeing `B >= G >= R` at/below `0.18`, `max - min <= 0.05` at crossover `0.18`, and `R >= G >= B` at/above `0.18` with zero purple/violet, pink/salmon, emerald, or olive-green off-hues on the star, sunlight, rails, ring accents, close clouds, and highway reflections, while keeping `skyNebulaDualPalette` strictly isolated to the distant sky dome), smoothed by stateless asymmetric thermal inertia (`0.95 s` rise / `1.65 s` balanced responsive fall), smooth ending/silence envelope gating (`valley`, `buildup`, `climaxWeight`, `starCoronaEnvelope`, `starProminenceEnvelope` settling smoothly across the final seconds and 5-second epilogue), and a stateless calm-ending cool-down ramp (`isCalmEnding` returning `starHeat <= 0.14` by `musicEndS - 1.5 s`, scaled cleanly on shorter tracks, and through the epilogue), paired with organic 3-prime-harmonic geometry-occluded crepuscular sunbeams (full-resolution `aaSceneTarget.a` silhouette cutout in `FINAL_FRAG`, zero pinwheel spokes), a heat-responsive horizontal anamorphic lens streak, tightened high-contrast radial solar fog, and deeper boiling photospheric limb darkening and convective pores. Extended musical climaxes (`> 18.5 s`) phrase `360°` corkscrews into beat-snapped `1–2` revolution bursts separated by `8–12 s` dramatic banking breathers (`±35°–50°`), coordinated so zero `corkscrew-360` burst overlaps the Black Hole peak framing window (`anchor ± 5.5 s`). Rendering smoothness pairs pixel-budgeted `capabilities.maxSamples`-clamped adaptive MSAA (`4×` at `<= 2.8M` pixels covering `1080p` and `150%` desktop HiDPI, `2×` above) with a reusable `aaSceneTarget`, pre-bloom perceptual 8-step `SCENE_AA_FRAG` edge anti-aliasing + Karis HDR blend (`1/64` edge floor, 8-neighbor subpixel cap `0.28`) + downstream IGN debanding, normal-variance & derivative prefiltering (`eqW`, `fwN`, `fwY`) on tori/asteroids, zero stochastic `ign` pixel-hole `discard` across world/far shaders, opaque `depthWrite: true` near/far mega-ring (`< 480` / `[476, 900) m` tube-tapered) and asteroid (`< 580` / `[576, 1040) m` scale-emerged) pools plus `depthWrite: true` floating tori and ribbons for strict front-to-back physical occlusion, and upgraded horizon LOD resolution (`FAR_RIBBON_SAMPLES = 48`, `32`-segment far rings, and subdivision-`2` far asteroids extending to `~2.1 km` with bit-exact near/far parity). Every normal-length track (`>= 50 s`) opens with a spotless, visually clear `20.0 s` musical opening (`introClearS = 20.0 s`, scaling proportionally on `< 50 s` short tracks and staying completely open on silent tracks — including `0` ice crystals and `0` near-track volumetric clouds before `introPhysicalStartS`) where only the reflective highway, Living Star, sky, silky multi-scale `softFbm` galactic nebula band (`65%–70%` velvet-black void), delicate cool stardust glints (`<= 4.5 px`), and stationary deep-space galaxies appear, after which the first distant corridor stretch glides organically out of the far horizon (`introPhysicalStartS` anchored at `+720 m` horizon lead via unified `musicalPace` speed) over a `2.5 s` reveal (`uIntroReveal`). Beyond the calm opening, uninterrupted climax-anchored track choreography alternates spacious `20–30 s` Dedicated Ring Stretches (extending up to `36 s` for sustained `> 30 s` final climaxes) — featuring a continuous corridor of sleek chamfered track-encircling mega-ring tunnel discs (`360°`-periodic seamless plasma, shoulder compression, `[476, 900) m` tube-tapered far dissolve, whose exact 3D curved-frustum exits lock directly onto bass/kick beats with `TUNNEL_EXIT_LEAD_S = 0.0`, `<= 35 ms` tolerance, `36`-angle exact-profile solver, and span-level `1×`/`2×`/`4×` subdivision locking), `0` peripheral vertical structures, `0` asteroids, and floating obsidian beat rings — and Dedicated Asteroid Stretches (3× denser basaltic, narrow dual-ridge volcanic lava, and sunlit glacial ice asteroids with elongated sapphire ice crystals, `0` rings, `0` peripheral structures) separated by spacious `~10.5–14.5 s` (`<= 22 s` max gap) open-sky buffers with track-cleared volumetric nebula clouds (`22 m` depth feathering, bilateral depth-aware `1/2`-res blur/upsample). The sky anchors stationary volumetric 3D spiral galaxies (`dP_gal/dt === 0`, `3–4` forward-visible, `25°–72°` tilted, slow mood spin). Solar Loom opts in to version-independent song signature seeding (`stableSongSeed: true`, ADR 0013). With the Comet/Meteor landmark completely removed, the Relativistic Black Hole (`2.85×` unclipped quad, `r = 3.55` fade, balanced `30°–38°` thirds framing with `>= 380 m` track clearance, `>= 28°` star/galaxy clearance, `>= 18°` asteroid pocket, banked breather coordination) appears on its `~80–85%` musical subset (`macroEvents: []` elsewhere), plus optional calm `nebulaRift` backdrops. All world obstacles maintain a strict `>= 6.0 m` eye clearance cylinder.

## 3. Visual experience and scenarios

### 3.1 Visual direction

**DECIDED**
- Worlds may be abstract, surreal, stylized, or inspired by recognizable environments.
- Photorealism is not a requirement.
- Stylization is preferred when it helps avoid uncanny-valley results.
- Different scenarios should have clearly distinct visual identities.
- The MVP includes three initial scenarios based on the three concept-art references supplied for the project.

### 3.2 Initial scenarios

**DECIDED** — The MVP ships these three distinct visual worlds:

1. **Voxel Dreamscape** — a surreal voxel world built like a block-building game: natural terrain, a cobblestone road with bridges and caves, a day/night cycle, journeys into a Nether driven by the intense parts of the music, and drifting floating blocks as the surreal signature.
2. **Synthwave Dimension** — a retro-futuristic geometric environment with stylized mountains, luminous grid-like surfaces or lines, and a synthwave horizon.
3. **The Solar Loom** — a deep-space orbital highway weaving along free, music-shaped 3D dark smoked-mirror reflective glass trajectories driven by hybrid `musicalPace` kinetics (`60–240 km/h`, `62°–139°` wave FOV, `36 km/h` epilogue; fast driving grooves vs unhurried ballads with climax surges, quiet-intro restraint, smooth outer smoked-glass margins with an embedded continuous mirrored unbroken-bar center spectrum analyzer featuring perceptual + bounded local-context calm sensitivity, `64 m` cycle (`64 → 32 → 24` octave merging, `2` bars/channel at low speed), and `+20%` expanded high-speed peak range from foreground to horizon dissolve, signed `fwidth(vUv.x)` + `bandCov`-filtered rails, sleek transparent-faded titanium-graphite edge fins, baked `aTangent`, `depthWrite: true` single-threshold `580 m` handover + atmospheric mist horizon dissolve, tightened `cRad <= 0.46` corkscrew orbit framing, `>= 50%` Living Star visibility, commanding `22.5°` / `70%` FOV-compensated star scale, phrased `1–2` rev corkscrew bursts coordinated with Black Hole breathers, and agile `20°/s` turning comfort) through a spotless `20 s` visually clear opening (`+720 m` horizon-anchored physical emergence), stationary volumetric 3D deep-space spiral galaxies, pixel-footprint anti-aliased gentle-pulsing background stars and calmed cosmic dust, silky multi-scale `softFbm` galactic nebula bands (`65%–70%` velvet-black void), bilateral depth-aware stipple-free volumetric clouds clear of the track, pixel-budgeted `4×`/`2×` MSAA + pre-bloom 8-step Karis `SCENE_AA_FRAG` edge anti-aliasing + full-res solar shaft masking with upgraded `FAR_RIBBON_SAMPLES = 48` & dense far LOD silhouettes, solid `depthWrite: true` physical occlusion and normal-variance prefiltered rims across corona-cleared atmospheric horizons, uninterrupted climax-anchored alternating ring stretches (zero-lead `<= 35 ms` bass-beat-locked tunnel discs with musical subdivision locking, opaque tube-tapered `[476, 900) m` far dissolve, persistent non-popping obsidian beat rings) and dense flicker-free backlit-eclipse sunlit ice / dual-ridge volcanic fire asteroid belts with translucent sapphire ice crystals (zero peripheral spire structures), and the Relativistic Black Hole signature landmark (`>= 18°` asteroid clearance) on its non-comet `~80–85%` musical subset toward a living, boiling, hue-pure four-regime thermally evolving star (`Supernova Blue → brief White crossover → Golden Yellow → Solar Orange → Red Giant Crimson`, zero violet/pink/emerald/olive leakage on world elements) with contrast-aware mastering normalization, pace-coupled mid-speed Golden Yellow calibration, balanced `1.65 s` cooling, smooth ending/epilogue solar stabilization, and serene calm-ending return (`version: 17`, `stableSongSeed: true`, replacing the earlier provisional `Cybernetic Corridor` placeholder, user-authorized 2026-12-01; four-regime thermal palette and speed-adaptive spectrum motion updated 2026-12-08).

These names are provisional identifiers for discussion, not final product names. The supplied concept arts are visual references, not a requirement to reproduce every pixel or detail literally.

### 3.3 Scenario behavior

**DECIDED**
- The user chooses one of the available scenarios on the initial screen.
- The rest of the visual interpretation is automatic.
- Each scenario defines its own visual language and its own rules for interpreting musical information.
- Scenarios use shared music-analysis capabilities, but do not need to map musical features to visuals in the same way.
- The three initial scenarios share the same underlying application infrastructure; they are not three independent applications or pipelines.

Example mappings are illustrative, not approved final implementations:
- Low frequencies may influence building illumination in one scenario and terrain deformation in another.
- A musical climax may reorganize floating structures in one world, intensify a synthwave landscape in another, or activate mechanical architecture in a third.

### 3.4 Extensibility

**DECIDED** — The project should support adding new scenarios without redesigning the entire music-analysis or rendering system.

**DECIDED** — Scenarios are authored as code modules with typed configuration (see `TECHNICAL_ARCHITECTURE.md` Section 9).

## 4. How music influences the world

### 4.1 Multiple levels of musical information

The experience combines three levels of musical interpretation.

**DECIDED — Reactive**
- Amplitude and volume.
- RMS / signal energy.
- Spectrum and spectral characteristics.
- Frequency bands.
- Transients.

**DECIDED — Rhythmic**
- BPM estimation.
- Beat positions / beat tracking.
- Measures and subdivisions, where they can be inferred reliably.
- Rhythmic patterns and impacts.

**DECIDED — Interpretive**
- Structural sections and changes.
- Introductions, where detectable.
- Transitions and pauses.
- Climax or significant increases in musical intensity.
- Tension and calm.
- Unexpected changes or contrasts.

The system should combine these forms of information instead of relying on a single audio metric.

### 4.2 MVP analysis scope

**DECIDED — Current implementation vs. planned shared analysis**
- **Implemented in the shared pipeline (`src/audio/analysis/analyze.ts`, `src/audio/intelligence/timeline.ts`):** 5 continuous 100 Hz reactive tracks (`energy`, `bass`, `mid`, `high`, `flux`) plus optional 16-band logarithmic spectrum data (`TimelineData.spectrum`, `28 Hz–12,000 Hz`, normalized to a shared track-wide 98th-percentile reference and evaluated statelessly via `Timeline.evaluateSpectrum`).
- **Implemented scenario-locally (pending promotion to shared infra):** beat tracking (`src/scenarios/voxel/beats.ts` for Voxel Dreamscape and strictly isolated `src/scenarios/solar-loom/beats.ts` for The Solar Loom) and intensity-tier scheduling (`src/scenarios/voxel/schedule.ts`).
- **Planned shared capabilities (not yet in `src/audio/intelligence/timeline.ts`):** shared BPM/beat events, structural transitions/sections, climax/tension/calm estimates, and explicit uncertainty/confidence values.

The MVP does not require semantic certainty that a section is specifically a verse or chorus. A system may identify a significant increase in energy or a structural transition without assigning a conventional song-section label.

**Not required for the MVP**
- Advanced semantic recognition of verses and choruses.
- Instrument identification.
- Stem separation (for example, isolated vocals, drums, or bass).
- Music-genre recognition.
- Advanced harmonic analysis or chord progression recognition.

These may be considered future enhancements.

### 4.3 Scenario-specific interpretation

**DECIDED** — Shared analysis produces musical information that scenarios can interpret according to their own rules.

The music-analysis layer should not need to know the visual meaning of every feature. For example, a strong bass event may illuminate structures in one scenario and deform terrain in another.

## 5. Music analysis and playback synchronization

### 5.1 Pre-analysis and real-time analysis

**DECIDED — Current implementation (whole-track pre-analysis)** — The current implementation performs whole-track pre-analysis in a Web Worker and evaluates the precomputed `Timeline` at the current playback time on every frame. No real-time `AnalyserNode` playback analysis is currently implemented.

Pre-analysis:
- Analyzes the track as a whole.
- Produces deterministic time-indexed musical features (`energy`, `bass`, `mid`, `high`, `flux`, plus future rhythmic/structural events).
- Allows scenarios to plan visual changes and paths in advance (such as road elevation, cave/Nether scheduling, and calm endings).
- Keeps major world-generation decisions stable and reproducible.

**PROPOSED — Optional future real-time complement** — If real-time playback analysis (`AnalyserNode`) is added in the future to refine immediate transients or reactive details, it must **not** be the sole source for major procedural geometry decisions. Small playback or analysis variations must never cause the core world layout to change unpredictably.

### 5.2 Audio source

**DECIDED** — The MVP starts with a user-provided public YouTube video URL.

The source integration should remain isolated from the rest of the application so that the audio pipeline is not permanently coupled to YouTube.

**DECIDED** — The intended processing experience is temporary in-memory audio processing (plus the local browser cache in Section 6.7); the application is not intended to provide a music-download feature to users.

**DECIDED — Acquisition mechanism (experimental MVP)** — Sonora uses an auxiliary backend service to acquire the audio from the public YouTube URL and deliver the resulting `m4a` audio file to the frontend. In production (when `RAPIDAPI_KEY` is set), acquisition uses a prioritized 3-provider RapidAPI fallback chain (ADR 0012: `ytMp3M4a` → `ytToMp3` → `audioDownloaderConverter`), because YouTube blocks `yt-dlp` on Cloud Run datacenter IPs; locally (when `RAPIDAPI_KEY` is unset), the backend uses `yt-dlp` (ADR 0008). This relies on non-official extraction techniques for a personal, unpublished, non-commercial prototype and carries no claim of platform approval, long-term reliability, or legal clearance.

**DECIDED** — The backend's responsibility is limited to audio acquisition, temporary handling (memory or temporary disk), and delivery. It must not perform music analysis, musical intelligence, procedural generation, or 3D rendering. Those workloads remain on the user's device.

**DECIDED — Delivery flow** — Acquisition is asynchronous. The backend returns a job identifier (`202 Accepted`); the frontend polls job status and, when processing is complete, downloads the complete `m4a` audio file for public videos up to 10 minutes (and up to 16 MB). No `ffmpeg` or MP3 fallback exists in the backend runtime.

Temporary processing data may exist only for the duration required to complete the current request. It must not become persistent music data.

The user-facing input remains the YouTube video URL. The source integration must remain isolated so the acquisition mechanism can be replaced later.

## 6. Deterministic world generation and audio identity

### 6.1 Core requirement

**DECIDED** — The same acquired audio file (identical bytes) and the same scenario must generate the same world, provided the scenario version, generation version, and processing behavior remain the same.

This includes, as applicable:
- Geometry and object placement.
- Colors and visual palettes.
- Lighting behavior.
- Particle placement and motion.
- Procedural transformations.
- Other generated visual properties.

Changing the audio content or scenario should produce a different world identity.

The identity is based on the exact bytes of the audio file actually acquired for the current execution, not on the source URL itself and not on the decoded samples (see `TECH_STACK.md` ADR 0009).

### 6.2 Reconstructing an instant

**DECIDED** — The visual state must be reconstructible at an arbitrary point in the track, independently of the history of frame updates.

Examples:
- The state calculated for 2:35 must match the state that would appear at 2:35 during uninterrupted playback.
- Particle and animation states should be calculable from time, seed, and relevant musical parameters rather than relying exclusively on accumulated per-frame simulation.

The MVP does not expose seeking to the user. Arbitrary-time reconstruction remains an internal product/technical requirement for determinism and reliable state evaluation.

### 6.3 World identity and seed

**DECIDED — Identity inputs**

The world identity incorporates:
- The SHA-256 hash of the acquired audio file's bytes, exactly as delivered by the backend (the original m4a/AAC from yt-dlp, or, in production, the m4a obtained through the third-party APIs of ADR 0012).
- Scenario identifier.
- Scenario version.
- World-generation version.

Conceptual formula:

```text
Audio Identity = SHA-256(audio_file_bytes)

World Seed = HASH(
    audio_identity +
    scenario_id +
    scenario_version +
    generation_version
)
```

The SHA-256 hash is calculated over the delivered file before decoding. Decoded PCM (Section 6.4) is not part of the identity.

This is an identity for the exact delivered file, including its container and metadata. It is not robust acoustic recognition. Different encodings, mixes, edits, or cuts of the same recording may produce different hashes.

### 6.4 Canonical PCM representation

**DECIDED** — The MVP uses the following canonical PCM representation as the input of analysis and playback. It is not hashed (Section 6.3):

| Parameter | Definition |
|---|---|
| Sample rate | 44,100 Hz |
| Channels | Stereo (2 channels; mono duplicates the channel view) |
| Sample format | Float32 |
| Channel organization | Planar (two separate Float32 channels, non-interleaved) |
| Byte order | Little-endian |
| Volume normalization | None |

Both channels are preserved as two separate `Float32Array` channels in memory (avoiding a ~202 MiB interleave copy for a 10-minute track). No automatic volume normalization is applied.

The canonical PCM representation must be used consistently as the deterministic pre-analysis input.

### 6.5 Silence and audio boundaries

**DECIDED** — The complete audio is preserved; the identity covers the whole delivered file.

- Leading silence is preserved.
- Trailing silence is preserved.
- No automatic silence detection or trimming is applied to the audio.
- No automatic cropping is applied to the beginning or end of the audio.

Consequently, two otherwise identical recordings with different amounts of leading or trailing silence may have different audio identities.

### 6.6 Identity consistency and source changes

**DECIDED**
- The same exact audio file bytes must produce the same audio identity.
- The same audio identity, scenario identifier, scenario version, and generation version must produce the same world seed.
- The same world seed and deterministic generation behavior must produce the same world.
- The same YouTube URL with unchanged audio content should produce the same world, assuming the acquisition process delivers the same file bytes.
- If the audio associated with a URL changes, the resulting world may also change.
- The URL is a source locator, not the identity of the music.
- The MVP does not need to recognize the same musical composition across different encodings, edits, mixes, or versions.
- Small changes in audio may result in a different audio hash. The system should nevertheless avoid allowing small reactive variations to arbitrarily reorganize the central world structure.

**DECIDED — Accepted limitation** — Small technical differences in acquisition (for example a different yt-dlp version or container fixup, or a re-encoded source stream) may occasionally produce different file bytes and therefore a different audio identity, even when the source URL has not changed. This possibility is accepted in the MVP in favor of implementation simplicity and development speed.

The MVP does not require advanced acoustic fingerprinting, cross-encoding matching, or other mechanisms to identify equivalent recordings.

**DECIDED — Cross-browser determinism is not required** — The audio identity and world seed depend only on the delivered file bytes, so they are the same in every browser. The decoded samples and the musical timeline derived from them are expected to be reproducible within the same execution environment (same browser, version, and device class), but different browsers or devices may decode, resample, or analyze audio with minor numeric differences, producing a slightly different timeline and therefore a different world for the same URL. Some browsers also deliberately perturb Web Audio output between sessions as a privacy measure (measured in Brave: decoded samples differed between sessions by about 76 dB below the signal level, while Edge was bit-identical). The effect of such differences on the analysis output has not yet been measured. This is accepted in the MVP in favor of practicality. Reproducibility of identity and seed, and arbitrary-time reconstruction (Section 6.2) given the same timeline, remain required.

### 6.7 Persistence and recalculation

**DECIDED** — The MVP must not persist music-related data, with one exception: the local audio cache described below.

**DECIDED — Local audio cache (revised by the project owner)** — The client keeps the acquired audio file of each processed YouTube video in browser storage (IndexedDB, `sonora-audio-cache`), keyed by video id, so that entering the same video again does not require a new download. The cache is limited to 500 MB; the least recently used entries are evicted first. The cache is local to the browser, holds only the delivered audio bytes, and never leaves the device. If the cache is unavailable or fails, the app behaves as a cache miss. The server stores no music data (it only maintains an operational egress counter file in `STATE_FILE`, `/tmp/sonora-state.json` by default, which is ephemeral on Cloud Run). Non-music UI preferences such as the volume slider (`localStorage` `sonora.volume`) are also permitted.

Everything else below remains non-persistent:
- Source URLs.
- Acquired audio files (except in the local audio cache above).
- Canonical PCM data.
- Audio hashes or fingerprints.
- Music-analysis results.
- Generated world identities or seeds.
- Persistent history or catalogs of previously processed tracks.

The application must not maintain a persistent cache or catalog to associate URLs with previous audio identities or generated worlds. The audio cache stores only file bytes; identity is still computed from those bytes on every execution.

Audio acquisition, decoding, analysis, and identity calculation are performed for each execution. The audio identity is recalculated from the audio acquired and decoded during that execution.

Temporary in-memory data may be used while processing the current experience, but it must not be retained as persistent application data on the server or client.

The MVP does not guarantee that a previously generated world can be retrieved from a past execution. Reproducibility is based on receiving the same canonical audio data and using the same scenario and generation versions.

## 7. Procedural world structure

### 7.1 Segmented world

**DECIDED**
- The world is generated as a sequence of procedural segments.
- Each segment has a deterministic position and seed.
- Segments ahead of the camera should be generated in advance.
- Segments sufficiently far behind the camera should be discarded to control memory use.
- The experience should appear continuous without retaining the entire world in memory.

**DECIDED** — Segments have a fixed spatial length per scenario. They do not align with musical events; music shapes their content and the transitions between musical sections are smooth parameter changes. Camera forward speed is constant, except in Synthwave Dimension and Voxel Dreamscape (whose speed follows the music's intensity, see Section 2.4), where the camera speed and the road elevation follow the pace of the music (Audiosurf-style, continuously and second by second: calmer moments go uphill and slower, more intense moments go downhill and faster, in proportion to how much the music changes, so a gentle climb brakes a little and a steep one brakes a lot, and the cruise speed depends on the music's intensity rather than jumping to the maximum on any descent; see `TECHNICAL_ARCHITECTURE.md` Section 11). Seams are avoided through continuous world-space fields and an origin-point ownership rule for discrete objects (details in `TECHNICAL_ARCHITECTURE.md` Section 8.1).

**DECIDED — Speed graph (2026-11-15, user-requested; shown by every shipped scenario with a music-driven path, Synthwave Dimension and Voxel Dreamscape)** — Scenarios whose camera speed follows the music show a small non-interactive graph in the top-right corner (Audiosurf-style): the road height profile over the whole track (climbs rise, descents fall; already-played part dimmed), a dot at the current instant and a speed readout (km/h). The line is colored by the road slope: white when flat, shifting to green on climbs and to red on descents, fully saturated at the steepest slope. Scenarios with constant speed do not show it.

**DECIDED — Current segment lengths and retention windows**
- Synthwave Dimension: 80 m near segments / 500 m far segments (`src/scenarios/synthwave/logic.ts`).
- Voxel Dreamscape: 64 m near segments (8 ahead) / 256 m far segments (`src/scenarios/voxel/logic.ts`).
- The Solar Loom: 120 m near segments (8 ahead, 2 behind) plus 360 m `farField` LOD segments (7 ahead, 1 behind; `src/scenarios/solar-loom/logic.ts`).
- Further calibration for lower-end mobile devices remains **OPEN**.

## 8. Execution and performance constraints

### 8.1 Client-side processing

**DECIDED** — All product processing other than source acquisition/delivery must run on the user's device. A Sonora-owned auxiliary backend is permitted solely for acquiring, temporarily handling (memory or temporary disk), and delivering the source audio. The backend must not perform audio analysis, music intelligence, procedural generation, or 3D rendering.

The product imposes no commercial usage tiers or user accounts. However, to protect free-tier hosting and third-party API quotas from abuse, the acquisition backend enforces operational limits (`server/config.ts`): per-IP rate limits (3 jobs/min, 10/hr, 25/day), global jobs/hr (30), max file size (16 MB), max duration (10 min), and daily/monthly egress caps (40 MB/day, 600 MB/month). Locally cached tracks in IndexedDB bypass the backend entirely.

This does not imply unlimited performance. The implementation should be designed to work on devices with reasonable processing and 3D graphics capabilities.

### 8.2 Visual quality and efficiency

**DECIDED**
- The goal is to create visually attractive and expressive worlds without unnecessarily heavy techniques.
- Prefer efficient geometry, reusable resources, and restrained shader complexity where they preserve the intended visual quality.
- Avoid making expensive visual effects mandatory when a lighter alternative can deliver a comparable result.
- Performance and memory use are important design constraints, not reasons to reduce the experience to a basic audio visualizer.

**DECIDED — Performance target** — The target is 60 FPS at 1080p. Desktop and mobile devices are both in scope for the MVP.

Exact minimum hardware, minimum acceptable frame rate, and quality adaptation remain **OPEN** and should be established through profiling on representative devices, including mobile.

## 9. MVP scope summary

**DECIDED — MVP includes**
- A public YouTube video URL as the initial music input.
- Scenario selection on the same initial screen as URL entry.
- A loading/preparation screen after the user starts the experience.
- Backend-assisted audio acquisition and delivery, with decoding, analysis, music intelligence, procedural generation, and rendering on the client.
- Temporary in-memory processing without persistent storage of music-related data (except the local IndexedDB audio-byte cache, Section 6.7).
- Whole-track pre-analysis in a Web Worker producing 5 continuous 100 Hz reactive tracks (`energy`, `bass`, `mid`, `high`, `flux`) plus global track intensity scalars (`peakEnergyRms`, `spectralCentroidHz`); scenario-local rhythmic/section heuristics in Voxel Dreamscape and isolated beat tracking + thermal/macro-event analysis in The Solar Loom; shared rhythmic/structural analysis and optional real-time `AnalyserNode` refinement remain future work.
- Three shipped scenarios (Synthwave Dimension, Voxel Dreamscape, and The Solar Loom).
- Automatic playback and world progression once preparation is complete.
- No user-facing transport controls (pause, resume, seek, rewind, fast-forward, or playback-speed controls); a persistent bottom-left volume slider is provided.
- A continuously forward-moving first-person camera with horizontal look limited to ±65° and vertical look to +55° up and -30° down, independently.
- Secondary environmental entities are allowed, provided they do not become the protagonist or control the camera route.
- Deterministic world identity based on SHA-256 of the delivered audio file bytes, scenario identifier, scenario version, and generation version.
- Canonical PCM representation (44,100 Hz, stereo, Float32, little-endian, no volume normalization) as the input of analysis; it is not hashed.
- Preservation of leading and trailing silence (no trimming).
- Recalculation of audio identity on every execution, without catalog, history, or identity cache. Only the audio file itself is cached locally (Section 6.7).
- Acceptance of occasional identity differences caused by technical acquisition variations, and of minor analysis differences between browsers, devices, and sessions caused by decoding numerics.
- Mouse (desktop, with pointer lock: the cursor is hidden while looking, Esc releases it and a click on the scene locks it again) and touch-drag (mobile) look input with automatic slow recentering.
- A 60 FPS at 1080p target on desktop and mobile.
- Defined loading, error, and atypical-audio behavior (Section 2.4).
- Deterministic arbitrary-time state reconstruction.
- Procedural world generation using managed segments.
- Music analysis, music intelligence, procedural generation, and rendering on the client; a narrowly scoped acquisition/delivery backend is allowed.

**OPEN**
- Minimum acceptable performance floor and the exact supported browsers/devices (the 60 FPS at 1080p target and mobile inclusion are decided in Section 8.2).
- Exact scenario names and visual details beyond the approved concept-art direction.

## 10. Out of scope or not yet committed

The following are not approved requirements unless explicitly added later:
- Photorealistic rendering.
- User-facing controls for detailed musical mappings.
- Manual editing of procedural-generation parameters.
- User-facing transport controls (pause, seek, speed) in the MVP.
- Advanced acoustic fingerprinting or recognition of equivalent recordings across different encodings.
- Cataloging, history, or persistent storage of generated identities and analysis results (the local audio file cache of Section 6.7 is the only exception).
- Instrument identification, stem separation, or advanced semantic music understanding.
- Technology choices beyond those approved in `docs/TECH_STACK.md` (for example a specific audio-analysis library, which is not adopted).

## 11. Open product questions

1. What is the minimum acceptable frame rate floor and hardware capability (the 60 FPS at 1080p target is decided)?
2. When should shared rhythmic/structural timeline events be promoted from scenario-local heuristics into the shared `Timeline`?

## 12. Change policy

This document is the product-level reference for Sonora. Technical implementation approaches marked `RECOMMENDED` in the architecture documents are guidance, not product requirements; an implementation agent may propose a better approach when it identifies concrete problems or improvements, while preserving the approved product behavior. Changes to approved behavior should be intentional and reflected here. When a proposed technical solution changes the user-visible experience or a product requirement, update this document as well as the technical architecture.
