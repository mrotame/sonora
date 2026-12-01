# Feature Specification: The Solar Loom — Procedural 3D Orbital Scenario

**Feature Branch**: `002-solar-loom-scenario`  
**Created**: 2026-11-30  
**Status**: Draft  
**Input**: User description: "Gere a spec em uma nova branch conforme o document solar_loom_scenario-brief-v2.md e conforme o solar-loom.md em briefs"  
**Source Brief**: `docs/briefs/solar-loom.md` (V3 definitive consolidation incorporating the V2 orbital concept and approved product decisions)

> **Scope Completeness Note:** User Stories below are ordered by priority to support incremental verification milestones, but completing this feature requires delivering **all User Stories (`US1`–`US4`) together** with full visual polish, automated invariant verification, home-screen integration, and documentation updates. A minimal or stubbed partial scenario does not satisfy this specification.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Full 3D Orbital Flight, Star Anchor & Deterministic Core (Priority: P1)

A user selects **The Solar Loom** on the Sonora home screen, submits a music track, and is carried along an uninterrupted, open-space 3D orbital journey facing a living star fixed in deep space. Unlike flat or tunnel-bound experiences, the path weaves smoothly across all three spatial dimensions in 12 directional transitions, climbs during calmer stretches, dives in exhilarating high-speed arcs during peaks, and executes smooth 360-degree axial corkscrew rolls during sustained climaxes — keeping the fixed star visible ahead for at least 70% of the track while allowing dramatic wide curves and obeying strict vestibular comfort limits. When the user looks around freely using mouse or touch within the wide viewing envelope (`±65°` horizontal, `+55°` up, `-30°` down), the view rotates naturally relative to the craft's tilted orientation and glides back to center once released. Replaying the same audio file always reproduces the exact same orbital route, star evolution, and visual choreography.

**Why this priority**: The 3D orbital trajectory, roll-stable orientation, local-space free look, fixed celestial star anchor, and bit-exact determinism form the foundational structural signature of The Solar Loom and require backward-compatible extensions to Sonora's shared path and viewing experience.

**Independent Test**: Can be validated by running synthetic and real music tracks through the scenario and verifying that the orbital path stays smooth within angular comfort limits, the fixed star remains within the forward viewing envelope for at least `70%` of the track, local-space free-look remains intuitive during steep banks and 360° rolls, existing scenarios remain unaffected, and re-evaluating the same audio produces identical trajectories and visual states at any timestamp.

**Acceptance Scenarios**:

1. **Given** a music track with dynamic energy variation, **When** the user experiences The Solar Loom from start to finish, **Then** the camera glides smoothly along a 3D orbital curve with velocity between `60 km/h` and `240 km/h`, keeping turn rate at or below `15°/s`, turn acceleration at or below `25°/s²`, roll rate at or below `60°/s`, and roll acceleration at or below `60°/s²`, with zero abrupt flips or visual snapping.
2. **Given** any track from start through epilogue (including steep dives, wide curves, and 360° axial rolls), **When** the user looks straight ahead, **Then** the living star (`G1`) stays anchored at its fixed deep-space bearing (never chasing the camera), remains within `<= 42°` of the forward travel axis for at least `70%` of the track duration, and the `6.0 m` safety cylinder around the camera remains completely free of surrounding/enclosing geometry (`G3`–`G6`, with the `G2` riding deck smoothly `1.8 m` underfoot).
3. **Given** the craft is banked or executing a 360° roll, **When** the user drags/moves the pointer left, right, up, or down, **Then** the camera rotates cleanly along the user's current local left/right and up/down viewing axes within `±65°` horizontal, `+55°` up, and `-30°` down, smoothly recentering after input stops.
4. **Given** the same delivered audio bytes are processed twice or evaluated at arbitrary timestamps out of order, **When** comparing the world state at identical track times, **Then** the trajectory position, orientation, star heat/color state, track mode, and visual intensity match identically with zero drift from playback history.
5. **Given** the user views the speed and elevation profile indicator during playback, **When** the track enters calmer ascents versus high-energy dives, **Then** the profile indicator displays progress, speed, climbs (green), and descents (red) with the exact same conventions as Sonora's existing scenarios without modifying its behavior.

---

### User Story 2 - Musical Dramaturgy, Hybrid Track & Smooth Emotional Star Evolution (Priority: P2)

As the music unfolds across silence, quiet valleys, rising buildups, explosive climaxes, and the final epilogue, the entire cosmos breathes in concert with the composition rather than flickering like an equalizer. The living star glides along a **continuous, lag-free emotional color and scale gradient** driven by smoothed musical intensity and capped by the track's real acoustic energy: serene **Luminous Blue** in silence and the quietest valleys, warming gradually through **Radiant Golden-Amber** during medium cruise and buildups, and surging into a **Vivid, Blazing Crimson Red Giant** only during genuinely high-intensity climaxes — tinting all illumination, corona, nebula, and track emissives coherently. Calm or medium-intensity tracks stay naturally within Blue → Golden-Amber without being forced into red. The orbital path seamlessly alternates between a translucent conductive-glass Quantum Ribbon (`G2`) woven with luminous magnetic warp threads during melodic/calm stretches and monumental dark-titanium Induction Rings (`G3`) firing crisp transient pulses during energetic/percussive passages. Calm and intense endings conclude gracefully into a 5-second epilogue fade-out.

**Why this priority**: Musical dramaturgy across all 5 mandatory states, isolated multi-scale visual responses, and the cohesive "Solar Loom" hybrid track aesthetic turn the 3D flight into an expressive audiovisual world instead of a generic space coaster.

**Independent Test**: Can be validated across distinct test profiles (silent/flat, quiet valley, rapid crescendo, sustained climax, hyper-compressed, calm ending, intense ending, and soft-ambient vs. medium vs. high-energy tracks) confirming continuous Blue → Golden-Amber → Vivid Red Giant star gradient with real-intensity ceiling, smooth hybrid track alternation with hysteresis, stateless transient flashes, and clean epilogue leveling.

**Acceptance Scenarios**:

1. **Given** three tracks with distinct overall acoustic intensity ceilings (soft/ambient calm, medium-energy melodic, and high-energy dynamic), **When** each track plays through valleys, cruises, and peaks in The Solar Loom, **Then** the living star glides smoothly without abrupt jumps along the emotional gradient — staying cool **Luminous Blue** in calm/ambient stretches, warming through **Golden-Amber** on medium peaks, and expanding into a **Vivid Crimson Red Giant** only during genuinely high-intensity climaxes, unifying global lighting, corona, nebula, and track emissives.
2. **Given** a high-energy track transitions from a sustained quiet valley into a rapid buildup and then a top-intensity climax lasting at least `8.0 s`, **When** the user rides through these sections, **Then** the valley climbs gently at `65–80 km/h` with narrowed `62°` field of view, compact cool **Blue** star (`16.8°` apparent diameter), and crisp deep starfield; the buildup transitions smoothly through **Golden-Amber** and introduces banking; and the climax plunges up to `240 km/h` with `88°` field of view, expanded **Vivid Red Giant** star (`29.4°` apparent diameter), and a complete `360°` axial roll that finishes level before the climax ends.
3. **Given** a sustained melodic section followed by a high-energy percussive section, **When** the track mode switches between Quantum Ribbon (`G2`) and Induction Rings (`G3`), **Then** each mode persists for at least `12 s` (preventing rapid oscillation) and blends smoothly over a `2.0 s` overlap zone while transient flashes illuminate only small inner ring grooves and warp threads rather than strobing the star or sky.
4. **Given** a track that ends quietly versus one that ends at peak intensity, **When** playback reaches the final 10 seconds and enters the 5-second epilogue after the music ends, **Then** a calm ending levels smoothly before music end, while an intense ending sustains momentum until music end and smoothly unwinds roll to `0°`, flattens slope, decelerates to `36 km/h`, and restores `70°` field of view during the fade-out.

---

### User Story 3 - Acoustic Macro-Events & Full 360° × 360° Cosmic Depth (Priority: P3)

To make different songs feel like genuinely distinct cosmic expeditions, each non-silent track deterministically selects exactly **2 exclusive astrophysical macro-events** based on its acoustic signature — choosing among a Crystalline Obsidian/Ice Asteroid Belt (`G4`), a relativistic Kerr Black Hole with Doppler accretion disk and gravitational lensing (`G5`), an oblique Ionic Plasma Comet (`G6`), and a heightened Dense Nebula Rift (`G8`). Across all 4 depth planes and every octant of the 360° × 360° celestial dome, the viewer sees layered depth: foreground 3D-parallax ice crystal dust (`G7`), curving midground orbital structures, monumental distant bodies, and a seamless spherical nebula and starfield with zero empty black voids and zero sudden geometry pop-in.

**Why this priority**: Macro-event acoustic selection and full 360° spherical richness deliver high replayability across genres and eliminate visual emptiness when looking freely in any direction during 360° rolls.

**Independent Test**: Can be validated by testing tracks with varied acoustic profiles (percussive, sub-bass heavy, high dynamic range, and melodic/ambient) and verifying deterministic selection of 2 distinct macro-events per track, strict clearance outside the camera safety zone, zero empty void across all viewing angles, real 3D parallax of foreground dust, and smooth distal fade-in of track segments with no pop-in.

**Acceptance Scenarios**:

1. **Given** four contrasting music genres (percussive electronic, heavy sub-bass cinematic, high-dynamic-range orchestral, and soft ambient), **When** each is experienced in The Solar Loom, **Then** each track deterministically activates its top 2 matching macro-events from `{G4, G5, G6, G8-rift}` positioned at musically meaningful moments without cluttering the frame with all four simultaneously.
2. **Given** the Kerr Black Hole (`G5`) is active during a climax, **When** it lies within the forward view, **Then** its tilted accretion disk shows brighter approaching glow and warmer receding glow while subtly bending nearby background light; when behind or outside the viewport, gravitational distortion smoothly fades to zero with zero screen-edge artifacts.
3. **Given** the user looks fully sideways (`±65°`), upward (`+55°`), or downward (`-30°`) at any roll orientation, **When** inspecting every corner of the viewport, **Then** all eight spatial octants display layered stars, cosmic nebula filaments, and illuminated orbital depth with zero seam lines, zero clipped sky, and zero sudden appearance of distant track segments.
4. **Given** the craft flies and rolls through foreground dust (`G7`), **When** observing nearby particles, **Then** each crystal moves through 3D world space with true forward and rotational parallax, perspective-accurate sizing, and smooth opacity fade near the lens (`< 3.5 m`) and outer volume edge (`> 32 m`), never looking like a flat 2D overlay.

---

### User Story 4 - Cinematic Lighting Polish, Home-Screen Integration & Project Alignment (Priority: P4)

The user discovers **The Solar Loom** alongside Sonora's other scenarios on the home screen — complete with a minimalist solar-ring-and-ribbon icon and representative orbital backdrop — and experiences cinematic high-dynamic-range contrast (incandescent star core, dark matte titanium silhouettes, smooth volumetric corona scattering, subtle bloom, and band-free dark space gradients) running smoothly at 60 FPS @ 1080p on desktop and mobile devices, including automatic graceful fallback on less capable graphics hardware. Product and technical documentation are updated to reflect The Solar Loom as Sonora's official third scenario and record the backward-compatible shared capabilities.

**Why this priority**: Completes the end-to-end user entry point, ensures portfolio-grade visual fidelity at target frame rates across desktop and mobile hardware, and keeps Sonora's documentation truthful and synchronized.

**Independent Test**: Can be validated by launching the home screen to select The Solar Loom, inspecting visual quality across the 4 portfolio keyframes and all 5 musical states in a real browser, verifying smooth performance and zero graphics errors (including fallback behavior), and reviewing updated product/architecture documentation.

**Acceptance Scenarios**:

1. **Given** the user opens Sonora's home screen, **When** browsing available scenarios, **Then** **The Solar Loom** appears selectable with its distinct solar-disc-and-orbital-ribbon icon and representative backdrop artwork, replacing the provisional third-scenario placeholder.
2. **Given** playback runs on desktop or mobile at 1080p, **When** rendering bright solar peaks against deep cosmic shadow, **Then** dark titanium silhouettes remain crisp, solar highlights compress smoothly without harsh clipping or gradient banding, and frame pacing targets 60 FPS with automatic fallback on hardware with lower color-precision support.
3. **Given** the feature is complete, **When** reviewing Sonora's existing scenarios and project documentation, **Then** Synthwave Dimension and Voxel Dreamscape pass all existing validations unchanged, and project product/architecture records accurately document The Solar Loom and the new optional shared capabilities.

---

### Edge Cases

* **Complete silence or near-silent flat track**: The scenario stays calm and artifact-free at `60 km/h` along a level straight trajectory (`roll = 0°`, `FOV = 70°`) on a steady Quantum Ribbon (`G2`), with a compact serene **Luminous Blue Star** (`starHeat = 0.0`, `16.8°`), zero intrusive macro-events, and only serene continuous ambient motion (`G1` slow convection, `G7` gentle drift, `G8` ultra-slow galactic rotation). Noise is never amplified into erratic curves or flashes.
* **Calm or medium-intensity track**: Because star heat is capped by the track's real acoustic energy (`peakEnergyRms`), genuinely calm or medium-intensity tracks glide naturally between **Luminous Blue** and **Golden-Amber** without being artificially forced into Vivid Red Giant.
* **Hyper-compressed ("loudness war") track**: Mean-centered dynamic normalization prevents the star from locking permanently in climax expansion and preserves perceptible contrast in speed, climbs/dives, and visual tension.
* **Very short track (`< 25 s`)**: Directional turning-point spacing tightens smoothly (down to `48–64 m`) while still respecting all angular comfort caps; climax spans shorter than `8.0 s` perform a graceful symmetric bank (`±35°–55°`) instead of an incomplete or rushed `360°` roll.
* **Ambient / beatless track**: Low percussive index favors the continuous Quantum Ribbon (`G2`) and Dense Nebula Rift (`G8`), driving motion from sustained energy, spectral warmth, and harmonic flow without artificial rhythmic flashing.
* **Long leading or trailing silence**: Audio is never trimmed; leading silence rides smoothly in the serene baseline state until music begins, and the 5-second epilogue begins precisely at the end of audible music while preserving exact file identity.
* **Climax shorter than full roll duration (`< 8.0 s`) or ending immediately before `musicEndS`**: Full `360°` corkscrew rolls are only triggered when the climax span is at least `8.0 s` and always complete cleanly to `0° mod 360°`; epilogue leveling always takes precedence once music ends.
* **Black hole behind or at the edge of the viewport**: Gravitational lensing cleanly disables when the black hole is behind the camera and attenuates smoothly near screen edges so zero center-screen distortion artifacts occur.
* **Hardware without high-precision color buffers**: High-dynamic-range lighting degrades gracefully to standard precision without crashing, stalling, or showing black screens.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Identity, Inviolable Rules & Anti-Cliché Boundaries
* **FR-001**: System MUST provide **The Solar Loom** (`solar-loom`, version `1`) as a selectable procedural 3D visual scenario executed 100% client-side with zero user controls for audio processing, procedural generation, or playback transport (preserving only Sonora's global volume control).
* **FR-002**: The scenario MUST present a 100% open 360° × 360° orbital cosmos with zero enclosed tunnels, caves, opaque ducts, or ceiling traps, visually distinct from Synthwave Dimension (2D horizon highway) and Voxel Dreamscape (block terrain and enclosed tunnel transitions).
* **FR-003**: The scenario MUST reject literal spectrum-bar equalizers, generic "warp-drive" streaked tunnels, nightclub strobing on large surfaces (star core or cosmic sky), flat camera-locked 2D particle overlays, and unstylized generic space rocks disconnected from the precision vector-astrophysical aesthetic.

#### 3D Orbital Motion, Camera Safety & Shared Compatibility
* **FR-004**: System MUST extend Sonora's shared path and camera experience in a strictly backward-compatible manner so scenarios that opt into full 3D orbital orientation can provide 3D position, forward direction, up direction, and axial roll at any track time, while existing scenarios operate identically without modification.
* **FR-005**: The orbital trajectory MUST advance continuously along a bounded 3D corridor driven by 12 discretized directional vectors (4 horizontal, 4 ascending, 4 descending) with smooth curvature continuity (`C²`) and twist-free parallel-transport orientation (eliminating orientation flips at vertical inflections).
* **FR-006**: The trajectory MUST enforce strict vestibular comfort limits across every track: horizontal/vertical turn rate `<= 15°/s`, turn angular acceleration `<= 25°/s²`, axial roll rate `<= 60°/s`, and roll angular acceleration `<= 60°/s²`.
* **FR-007**: The trajectory corridor MUST constrain tangent deviation to `±28°` horizontal and `±24°` vertical relative to the forward travel axis, with the living star (`G1`) anchored at a fixed deterministic oblique bearing (`8°–14°` off `-Z`, never chasing the camera) and remaining within `<= 42°` of the camera's forward travel axis for at least **`70%`** of the track duration (deterministically enforced by attenuating opposite-side curve amplitude if raw visibility falls below `70%`).
* **FR-008**: Free-look user input (`±65°` horizontal, `+55°` up, `-30°` down, with smooth idle recentering) MUST rotate relative to the craft's current local orientation so pointer and touch gestures remain intuitive at any bank or `360°` roll angle; no secondary entity may hijack camera routing.
* **FR-009**: Linear speed MUST respond smoothly to normalized musical intensity within `60 km/h` (calm/valley minimum), `120 km/h` (cruise), `240 km/h` (climax maximum), and `36 km/h` (5-second epilogue deceleration); vertical field of view MUST vary smoothly and stay strictly clamped within `62°` (valleys), `70°` (neutral/epilogue), `70°–78°` (buildup), and `88°` (climax).
* **FR-010**: Elevation profile MUST align with Sonora's unchanged speed/elevation indicator: calmer sections, valleys, and buildups favor ascents (green / slower), while drops and climaxes favor accelerated gravity-slingshot dives (red / faster).
* **FR-011**: Every surrounding/enclosing solid world structure (`G3`, `G4`, `G5`, `G6`) MUST maintain a strictly unobstructed `6.0 m` radius safety cylinder around the camera eye trajectory at all times (`G3` centered on the camera eye trajectory `pose.pos + eyeHeight * pose.up` with `7.0 m` inner clear radius, `G4` minimum clearance `10.0 m` from spline centerline / `>= 8.2 m` from camera, `G6` `>= 300 m`, `G5` `>= 900 m`); the `G2` Quantum Ribbon riding deck sits `1.8 m` directly beneath the camera (`-eyeHeight * up`) with zero lateral or overhead encroachment.

#### Determinism, Real Intensity & Stateless Reconstruction
* **FR-012**: System MUST derive world identity exclusively from the deterministic fingerprint of the exact delivered audio bytes (never URL, never trimmed silence) combined with scenario ID and version, producing bit-identical worlds on repeated runs with zero non-deterministic randomness.
* **FR-013**: System MUST extend whole-track audio analysis in a strictly backward-compatible manner to expose the track's unnormalized reference peak RMS energy (`peakEnergyRms`, `M10`) already computed before per-track normalization, so The Solar Loom scales its maximum star-heat ceiling faithfully to the track's real acoustic intensity without altering existing normalized tracks or forcing calm/medium songs into red.
* **FR-014**: Every visual property — including smoothed large-surface lighting, star size, track mode transitions, transient ring flashes (`M9`), and foreground particles (`G7`) — MUST be reconstructible purely from track time, whole-track pre-analysis, and world seed with zero dependency on frame history or frame rate.

#### Photography Direction, 4 Depth Planes & 4 Portfolio Keyframes
* **FR-015**: Visual composition MUST anchor the eye on the curving orbital track converging toward the living star (`G1`, `16.8°–29.4°` apparent diameter) with a disciplined three-tier luminance hierarchy: dark matte titanium/obsidian silhouettes (`G2` body, `G3` shell, `G4`), mid-tone volumetric nebula and glass Fresnel reflections (`G8`, `G2`), and focused high-dynamic-range peaks (`G1` photosphere, warp filaments, ring grooves, `G5` Doppler accretion rim).
* **FR-016**: The scene MUST populate all **4 depth planes** continuously across the full `±65° / +55° / -30°` local viewing envelope and 360° × 360° dome:
  * *Plane 1 (0–40 m)*: Hybrid track (`G2`/`G3`) and world-space 3D parallax crystal dust (`G7`).
  * *Plane 2 (40–400 m)*: Curving track cadence, magnetic warp filaments, and near macro-event elements (`G4`, oblique `G6`).
  * *Plane 3 (400–2,400 m)*: Distant track fade-out (`560–820 m`, zero pop-in) and monumental macro-event structures (`G5`, `G6` tail).
  * *Plane 4 (Infinite celestial backdrop)*: Unclipped living star (`G1`) and seamless 360° spherical nebula and multi-layer starfield (`G8`).
* **FR-017**: The visual direction MUST realize the **4 Portfolio Keyframes** with clear emotional and visual contrast:
  1. *Valley / Respite*: Ascending translucent ribbon (`G2`), compact serene **Luminous Blue** star (`16.8°`), narrowed `62°` view, crisp deep stars.
  2. *Cruise*: Smooth 3D curves, balanced cool-to-golden starlight transition, clean Fresnel glass/titanium reflections, active nebula diagonals.
  3. *Buildup*: Preparatory climb with `15°–30°` banking, ribbon transitioning into induction rings, warming **Golden-Amber** corona and extending coronal loom arcs.
  4. *Climax*: `240 km/h` slingshot dive with `360°` corkscrew roll (`88°` view), expanded **Vivid Crimson Red Giant** star (`29.4°`, on high-intensity tracks) with volumetric scattering, pulsing ring grooves, and peak macro-event framing.

#### Visual Groups (`G1`–`G8`), Musical Signals (`M1`–`M15`) & Rules (`R1`–`R14`)
* **FR-018**: System MUST implement **8 isolated visual groups (`G1`–`G8`)** with composite geometric silhouettes and rich non-flat surface shading (never bare untextured boxes or flat panels):
  * `G1` — Living Star (convective photosphere, limb darkening, coronal loom arcs, volumetric scattering).
  * `G2` — Hybrid Track: Quantum Ribbon (`8.0 m` wide × `0.24 m` thick 5-facet profile with recessed conductive glass, chamfered titanium side rails, lower structural keel, and crisp, shimmer-free warp-thread grid).
  * `G3` — Hybrid Track: Magnetic Induction Rings (`14.0 m` clear inner diameter, `16.4 m` outer diameter, `1.2 m` composite ring with chamfered octagonal/toroidal titanium shell, 4 radial field fins, and glowing inner induction groove).
  * `G4` — Macro-Event: Crystalline Obsidian & Ice Asteroid Belt (faceted dark obsidian/ice shards `2.5–26 m` in sharp rim-lit silhouette outside `10.0 m` clearance).
  * `G5` — Macro-Event: Kerr Black Hole (event-horizon shadow, tilted swirling relativistic Doppler accretion disk, and viewport-safe conditional gravitational lensing).
  * `G6` — Macro-Event: Ionic Comet (`60 m` faceted core with `1,800 m` twin translucent plasma and dust tails oriented away from the star, `>= 300 m` clearance).
  * `G7` — Foreground Star Dust & Ice Crystals (world-space wrapping 3D volume around the camera with perspective-accurate sizing and near/far opacity fades).
  * `G8` — Seamless 360° Cosmic Dome & Dense Nebula Rift (pole-seamless spherical multi-layer nebula filaments and 3-tier starfield).
* **FR-019**: System MUST consume musical signals `M1`–`M14` and explicitly ignore `M15` (strict metronomic beat-grid tracking) so ambient, orchestral, and rhythmic tracks all flow organically:
  * `M1` normalized section intensity; `M2` long-term emotional mood (`~12 s`); `M3` sustained valley curve; `M4` buildup anticipation curve; `M5` exclusive climax spans (top 15–20%); `M6` bass (`20–150 Hz`); `M7` mid (`150–2000 Hz`); `M8` high (`2000–12000 Hz`); `M9` precomputed stateless transient flux decay envelope (`0.15 s`); `M10` unnormalized track peak RMS intensity (`peakEnergyRms`); `M11` global percussive index; `M12` structural path slope/curvature; `M13` calm vs. intense ending profile & 5 s epilogue; `M14` continuous playback clock for autonomous ambient life.
* **FR-020**: System MUST enforce the complete **14-rule Music-to-World Matrix (`R1`–`R14`)** across 4 temporal scales (Macro, Meso, Micro, and Independent ambient life), ensuring distinct groups react to distinct drivers/scales and respecting conflict precedence (`Vestibular/Star-Visibility > Epilogue > Climax > Baseline`) and stable visual anchors (star photosphere core, distant starfield, and solid titanium shells never flicker in high frequency):
  * `R1` (`M1`/`M3` → speed `60–240 km/h`, symmetric lag-free smoothing);
  * `R2` (`M1`/`M4`/`M5` → 12-direction 3D trajectory with climbs in calm/buildup, dives in climax, and `>= 70%` fixed-star forward visibility);
  * `R3` (`M5`/`M1` → full `360°` roll on spans `>= 8.0 s`; symmetric bank up to `±35°–55°` on shorter spans with amplitude capped so `ω_roll <= 60°/s` and `α_roll <= 60°/s²`);
  * `R4` (`M1`/`M3`/`M5` → FOV strictly clamped to `62°–88°`);
  * `R5` (`M10`/`M1`/`M2` → continuous zero-lag emotional star gradient `starHeat(t) ∈ [0, intensityCeiling]` capped strictly by real track intensity `peakEnergyRms`: serene **Luminous Blue** `[0.0–0.35]` → **Golden-Amber** `[0.35–0.65]` → **Vivid Crimson Red Giant** `[0.65–1.0]` saturating in vivid crimson by `0.88`, never switching abruptly and never forcing red on calm/medium tracks);
  * `R6` (`M1`/`M6` → baked star angular radius `8.4°–14.7°` + subtle `±3%` outer corona pulse only);
  * `R7` (`M11`/`M1` → hybrid Quantum Ribbon ↔ Induction Rings alternation with `>= 12 s` hysteresis and `2.0 s` smooth overlap);
  * `R8` (`M9` → stateless transient emission flashes on `G3` inner grooves and `G2` guides);
  * `R9` (`M7`/`M1` → harmonic ripple on `G2` warp threads and `G1` coronal arcs);
  * `R10` (`M8` → crystalline Fresnel sparkle on `G7` foreground dust);
  * `R11` (`M3`/`M12` → deep sky clarity in valleys and subtle cool-climb vs. warm-dive color bias);
  * `R12` (`M11`/`M10`/`M6` → deterministic acoustic selection of 2 macro-events per non-silent track from `{G4, G5, G6, G8-rift}`);
  * `R13` (`M13` → calm vs. intense ending handling + 5 s epilogue leveling to `36 km/h`, `roll = 0°`, `slope = 0`, `FOV = 70°`);
  * `R14` (`M14` → continuous autonomous motion of plasma convection, galactic drift, accretion swirl, asteroid tumble, comet wind, and crystal drift even in silence).

#### Verification, Home Screen & Documentation
* **FR-021**: Delivery MUST include an automated invariant verification suite covering: bit-exact determinism, segment generation order-independence, seamless segment boundary continuity, travel-distance/time inversion, vestibular angular limits, guaranteed forward star visibility, `6.0 m` camera safety clearance, stateless arbitrary-time reconstruction, silence/flat-track stability, dynamic contrast on compressed tracks, macro-event selection determinism, isolated parameter responsiveness across groups, and zero regression on existing scenarios.
* **FR-022**: Delivery MUST integrate The Solar Loom into Sonora's home screen scenario selector with its custom minimalist icon and representative backdrop artwork, and MUST update Sonora's product and technical documentation to replace the provisional third scenario with The Solar Loom and document the backward-compatible shared capabilities.

---

### Key Entities

* **Orbital Pose**: The continuous 3D camera/track frame at any instant `t`, comprising 3D spatial position, forward tangent direction, parallel-transport up vector, axial roll angle, elevation, slope, linear speed, and vertical field of view.
* **Stellar Intensity Profile**: The track-wide real intensity ceiling (`intensityCeiling ∈ [0, 1]`, derived from unnormalized `peakEnergyRms` and `percussiveIndex`) plus the smooth zero-lag `starHeat(t) ∈ [0, 1]` curve driving the continuous **Luminous Blue → Golden-Amber → Vivid Crimson Red Giant** palette across the star photosphere, corona, nebula, and track emissives.
* **Hybrid Track Segment**: A fixed-length (`120 m`) procedural slice along the 3D orbital arc containing seamlessly joined Quantum Ribbon geometry (`G2`), Induction Ring placements (`G3`), and local Crystalline Asteroid placements (`G4`, when active), owned strictly by origin distance to prevent duplication or gaps at boundaries.
* **Macro-Event Allocation**: The deterministic pair of astrophysical landmarks selected for a given music track (`2` from `{G4, G5, G6, G8-rift}`) along with their musical anchor times, safe clearance offsets, and intensity windows.
* **Visual State Snapshot**: The pure, stateless set of resolved parameters across groups `G1`–`G8` evaluated at any arbitrary track time `t` from the whole-track analysis and world seed.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

* **SC-001 (Vestibular Comfort)**: Across a diverse verification suite of at least 5 contrasting track archetypes (calm, percussive, hyper-compressed, very short, and long dynamic tracks), 100% of sampled trajectory frames remain within `<= 15°/s` turn rate, `<= 25°/s²` turn acceleration, `<= 60°/s` roll rate, and `<= 60°/s²` roll acceleration, with zero orientation flips (`up` continuity `> 0.98` per `0.05 s` step).
* **SC-002 (Fixed Star Anchor Visibility)**: Across every tested track from `t = 0` through the end of the 5-second epilogue, the living star (`G1`) stays strictly fixed at its deterministic celestial bearing (zero artificial tracking) and remains within `<= 42°` of the camera's forward travel direction for at least **`70%`** of the track duration with zero abrupt clipping or popping.
* **SC-003 (Clearance & Boundary Integrity)**: 0 geometric intersections from surrounding/enclosing structures (`G3`, `G4`, `G5`, `G6`) occur within the `6.0 m` camera eye safety cylinder across all seeds and tracks (excluding the `G2` riding deck positioned `1.8 m` directly beneath the camera); 0 duplicate landmarks or visible seams occur across segment boundaries; and 100% of completed `>= 8.0 s` climax rolls finish level (`0° mod 360°` within `0.1°`) and settle to `0°` in the epilogue.
* **SC-004 (Determinism & Statelessness)**: Repeated generation from identical audio bytes produces 100% identical paths, star heat curves, macro-events, and visual states; evaluating timestamps out of order yields `0` divergence from sequential playback.
* **SC-005 (Musical Expressiveness & Replayability)**: Distinct track intensity profiles smoothly span the **Luminous Blue** (calm/silent), **Golden-Amber** (medium), and **Vivid Crimson Red Giant** (high-intensity climax) star gradient without abrupt jumps and without forcing red on soft/medium tracks; contrasting tracks deterministically trigger at least 3 distinct pairs of macro-events; hyper-compressed tracks maintain measurable dynamic variation between valleys and climaxes; silent tracks exhibit `0` erratic curves or flashes.
* **SC-006 (Visual Fidelity & Performance)**: The finished experience renders all 4 portfolio keyframes and all 5 musical states smoothly targeting `60 FPS` at `1080p` on desktop and mobile with zero visual glitches or runtime errors, seamless 360° × 360° sky coverage across all free-look angles, and verified graceful fallback on standard-precision graphics hardware.
* **SC-007 (Zero Regression)**: 100% of existing automated checks for Sonora's prior scenarios (Synthwave Dimension and Voxel Dreamscape), audio pipeline, and speed/elevation profile indicator continue passing without behavioral regression.

---

## Assumptions

* **Shared Infrastructure Scope (`DECIDED`)**: Backward-compatible additions for optional 3D orbital pose + local-space free look, optional scalar `TimelineData.peakEnergyRms`, and optional scene context attachment are approved as part of this feature and will be documented in Sonora's technical architecture.
* **Speed/Elevation Indicator (`DECIDED`)**: The existing speed/elevation profile display remains unchanged; The Solar Loom aligns its elevation semantics with it (calms/buildups climb in green, climaxes dive in red).
* **Fixed Star Visibility & Emotional Gradient Direction (`DECIDED`)**: The living star (`G1`) remains fixed in deep space (`>= 70%` of track duration within `<= 42°` of forward travel) rather than chasing the camera; star color evolves smoothly along an emotional **Luminous Blue (calm) → Golden-Amber (medium) → Vivid Crimson Red Giant (intense climax)** gradient capped by real track intensity so calm/medium tracks do not force red.
* **Star Intensity Ceiling & Gradient Stops (`PROPOSED`)**: Initial real-RMS intensity ceiling bounds (`0.06..0.34` RMS), smoothing radius (`blur2(1.8 s)`), and gradient stops (`0.35` Blue→Gold, `0.65` Gold→Vivid Red Giant saturating by `0.88`) are starting defaults to be calibrated against the project's reference calibration track during Look-Dev.
* **Roll & Mode-Switch Timing (`PROPOSED`)**: Minimum `8.0 s` climax duration for a full `360°` axial roll and minimum `12 s` mode-persistence hysteresis (with `2.0 s` overlap) between Quantum Ribbon and Induction Rings are baseline defaults tunable during visual review.
* **Gravitational Lensing & Volumetric Intensity (`PROPOSED`)**: Visual detail scaling for volumetric corona scattering and gravitational lensing intensity on desktop versus mobile devices will be calibrated during visual review to protect the `60 FPS @ 1080p` experience.
* **Home-Screen Backdrop (`PROPOSED`)**: A clean documented visual placeholder may be used initially on the home screen until final real-browser captures of The Solar Loom are taken during look-development.
