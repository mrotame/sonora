# Phase 1 Data Model & Invariants: The Solar Loom v11

**Feature**: `specs/011-solar-loom-v11-polish` | **Date**: 2026-12-08  
**Scenario Version**: `solarLoomLogic.version = 11` (`stableSongSeed: true`, ADR 0013)

---

## 1. Multi-Phase Comet Trajectory (`CometFlightSpec` & `CometFlybyState`)

Defined in `src/scenarios/solar-loom/analysis.ts` (pure, stateless, Worker- and Node-safe).

### Entity: `CometExitMode`
- `'deep-space'` — Default for calm, cool, or moderate passages (including moderate golden bridges): accelerates forward past `2,000 m` and dissolves smoothly into far draw distance.
- `'overtake'` — Committed strictly when the post-center window `[anchorTimeS, min(musicEndS, anchorTimeS + 5.0)]` simultaneously meets:
  - Strong orange/crimson thermal intensity (`windowPeakHeat >= COMET_OVERTAKE_MIN_HEAT = 0.65`)
  - Fast camera speed (`windowMeanSpeedKmh >= COMET_OVERTAKE_MIN_SPEED_KMH = 165.0`)

### Entity: `CometFlightSpec`
| Field | Type | Constraints / Invariants |
| :--- | :--- | :--- |
| `entrySide` | `-1 \| 1` | Deterministic from `cometEvent.azimuthOffsetRad >= 0 ? 1 : -1` |
| `exitMode` | `CometExitMode` | Frozen at track-analysis time (zero mid-flight oscillation / hysteresis-free) |
| `startS` | `number` | `>= introClearS + 1.0` |
| `centerStartS` | `number` | End of off-screen entry arc (`startS < centerStartS <= anchorTimeS`) |
| `exitStartS` | `number` | End of central presence (`centerStartS < exitStartS < endS`; central hold `3.5–5.5 s`, proportionally scaled on `< 50 s` tracks) |
| `endS` | `number` | `<= musicEndS` |
| `avoidDir` | `[number, number, number]` | Unit vector orthogonal to `starDir`, fixed for the entire encounter (eliminates repulsion flips & singularities) |
| `overtakeLatM` | `number` | `∈ [145, 175]` m (`>= 120 m`, `> 20×` mandatory `6.0 m` safety cylinder); applied on `-entrySide` when `exitMode === 'overtake'` |

### State Transitions (Pure Function of Timestamp `t`)
```text
t <= startS               -> inactive (visible = false, visibility = 0)
startS < t <= centerStartS -> Phase 1 (Off-Screen Entry): C² cubic/quintic sweep from strictly outside live max viewport (> 5% beyond 16:9 / 1.85 edge at live FOV) with visibility = 1.0
centerStartS < t <= exitStartS -> Phase 2 (Central Presence): continuous gentle diagonal/elevation drift in central forward sky (fwd ~460–540 m), never frozen
exitStartS < t < endS     -> Phase 3A (deep-space): C² acceleration to fwd > 2,400 m, distance fade smoothstep(2680, 1960, camDistanceM)
                          -> Phase 3B (overtake): C² deceleration past camera to fwd <= -720 m on -entrySide * overtakeLatM, behind-viewer fade only after fwd < -650 m
t >= endS                 -> inactive (visible = false, visibility = 0)
```

### Validation Invariants
- **Angular velocity smoothness**: Across `100%` of `0.1 s` steps in `(startS, endS)`, angular step `Δθ <= 4.0°` (`<= 0.0698 rad`).
- **Continuous star clearance**: `acos(dot(normalize(cometPos - camPos), starDir)) >= 18.0°` (`COMET_MIN_STAR_SEPARATION_DEG = 18.0`, target barrier `19.5°`, outer blend `28.0°`) at `100%` of active timestamps.
- **Off-screen entry**: At `t = startS + 0.01`, projected screen coordinate against `fovAt(t)` and `16:9` aspect exceeds `1.05` on horizontal or vertical NDC axis (`> 5%` outside frame).
- **Physical exits**:
  - `deep-space`: reaches `camDistanceM > 2,000 m` before `visibility` drops to `0`.
  - `overtake`: crosses to opposite lateral side (`sign(lat) === -entrySide`), maintains `>= 120 m` lateral clearance throughout camera pass-by, and travels `> 600 m` behind camera (`fwdOff < -600 m`) before deactivation.
- **Stateless reconstruction**: `evaluateCometFlyby(...)` depends solely on `(path, cometEvent, starDir, trackTime, cameraPos, optionalSpec)` — zero mutable frame history.

---

## 2. Beat-Locked Tunnel Ring Schedule (`TunnelRingPlacement`)

Defined in `src/scenarios/solar-loom/geometry.ts` and `src/scenarios/solar-loom/beats.ts`.

| Constant | v10 Value | v11 Value | Purpose |
| :--- | :---: | :---: | :--- |
| `TUNNEL_EXIT_LEAD_S` | `0.095` | `0.0` | Eliminates systematic `+95 ms` late lag |
| `TUNNEL_RING_SAMPLE_ANGLES` | `24` | `36` | Finer curved-frustum exit accuracy (`10°` steps) |
| `TUNNEL_MIN_SPACING_M` | `16.0` | `16.0` | Preserved physical anti-crowding floor |
| `TUNNEL_MAX_SPACING_M` | `52.0` | `56.0` | Triggers musical half-beat (`0.5×`) subdivision on slow-BPM fast spans |
| `TUNNEL_FALLBACK_SPACING_M` | `28.0` | `28.0` | Smooth architectural pacing when `confidence < 0.12` or beatless |
| `SOLAR_LOOM_BEATS.tightness` | `100` | `180` | Tighter steady-tempo DP lock in `beats.ts` |

### Subdivision Rule (`computeTunnelRingPlacements`)
- When `beats.length > 0 && confidence >= 0.12`:
  - Evaluate local beat physical spacing `Δd_beat` across coherent speed sub-spans inside each Ring Stretch.
  - Select smallest power-of-two musical stride `stride ∈ {1, 2, 4}` such that `Δd_beat * stride >= TUNNEL_MIN_SPACING_M` (`16.0 m`), locking strictly to `beatIdx % stride === phaseOffset` (consistent `1×` on cruise/fast stretches, consistent `2×` on slow `60–95 km/h` stretches — zero erratic beat dropping).
  - Solve each beat's ring arc-length `distanceM` via monotonic outward bracketing from `path.distanceAt(beatTimeS)` + `22`-iteration bisection on true mesh profile samples (`[10.5, -0.46]`, `[10.5, +0.46]`, `[10.72, +0.66]`, `[11.85, +0.80]`), strictly rejecting out-of-stretch beats instead of clamping them to boundaries.
  - When consecutive synced beats span `> 56.0 m`, insert an exact midpoint **half-beat (`0.5×`)** synced ring (`(beatA + beatB) * 0.5`).

---

## 3. Corridor Act Schedule & Post-Intro Horizon Gate (`CorridorZoneSpan`)

Defined in `src/scenarios/solar-loom/analysis.ts` and `src/scenarios/solar-loom/geometry.ts`.

| Constant / Rule | v10 Value | v11 Value |
| :--- | :--- | :--- |
| `introClearS` (`>= 50 s` tracks) | `20.0 s` | `20.0 s` (unchanged spotless calm opening) |
| `introPhysicalStartS` (`>= 50 s`) | Fixed `introClearS + 12.0` (`32 s`, `200–400 m` ahead) | Horizon-distance anchored `path.timeAt(path.distanceAt(introClearS) + 720 m)` clamped to `[introClearS + 14.0, min(musicEndS * 0.45, introClearS + 32.0)]` |
| `canyonPillars` intro gate | None (`ds >= 0`) | Strictly gated by `ts >= analysis.introPhysicalStartS` |
| Comet corridor open-sky reserve | `[anchor - 6.0, anchor + 8.0]` | `[anchor - 5.0, anchor + 4.5]` (scaled on `< 50 s`), trailing open gap capped `<= 14.0 s` past `anchor` |
| Comet conduit suppression | `[comet.startS, comet.endS]` | `[comet.startS, comet.endS]` (preserved: zero conduits during active Comet) |
| Multi-climax parity rule | Loose `meanHeat >= 0.48`, dead branch | Strict hot climax/peak parity (`overlapsClimaxSpan \|\| peakHeat >= 0.62`): `>= 1` Ring climax & `>= 1` Asteroid climax on `2+`-climax tracks, verified **after** gap closing, preserving strict alternation |

---

## 4. Compositional Clearance Envelopes & Horizon / Shader Parameters

### 4.1 Celestial & Landmark Clearances
| Focal Point | Occluder / Subject | v11 Clearance Envelope | Module(s) |
| :--- | :--- | :--- | :--- |
| **Living Star + Corona** | Conduits (`G3c`) | Placement `>= 20.0°` (3 observer samples); Fragment `smoothstep(1.85 * uStarRadiusRad, 2.85 * uStarRadiusRad, starAng)`; `depthWrite: false` | `geometry.ts`, `shaders.ts`, `scene.ts` |
| **Living Star Disc** | Floating Off-Track Rings (`G3b`) | Fragment `smoothstep(1.15 * uStarRadiusRad, 1.95 * uStarRadiusRad, starAng)`; `transparent: true, depthWrite: false` | `shaders.ts`, `scene.ts` |
| **Living Star Disc** | Far Upcoming Asteroids (`G4a`) | When `uAsteroidZoneBlend < 0.99` and `dist > 240 m`: suppress within `1.45 * uStarRadiusRad` | `shaders.ts`, `scene.ts` |
| **Living Star (Corkscrew)** | Track Deck (`G2`) | Tighter corkscrew orbit radius `cRad = min(0.46, rFrac * 0.56)` and safeguard floor `minAllowedY = -0.52` | `path.ts` |
| **Relativistic Black Hole** | Foreground Asteroids (`G4a`) | `BH_ASTEROID_CLEARANCE_DEG = 18.0°` during `anchor ± 6.0 s` (placement + shader `uBhDir`/`uBhClearStrength`); `fwdOff = 480–580 m`, `latDist = 290–360 m` (`~30°–38°` framed thirds); corkscrew bursts yield to banked-flight breathers across `anchor ± 5.5 s` | `analysis.ts`, `geometry.ts`, `shaders.ts`, `scene.ts` |

### 4.2 Horizon Dissolution & Ribbon / Material Uniforms
| System | Key v11 Parameters |
| :--- | :--- |
| **Conduits (`SPIRE_FRAG`, `FAR_SPIRE_FRAG`)** | Atmospheric nebula haze blend `smoothstep(550, 1220, dist)` sampling `tNebulaCube`; smooth fade-out `780–1,380 m`; `vSpireMeta` collar/specular bands carried into `FAR_SPIRE_FRAG` |
| **Tunnel Mega-Rings (`RING_FRAG`, `FAR_RING_FRAG`)** | Earlier handover `uRingHandover = [420, 520] m`; unified `profileVis = smoothstep(0.30, 0.76, faceAlign)` over `260–540 m`; full far dissolve `560–900 m` |
| **Glass Highway (`RIBBON_FRAG`, `FAR_RIBBON_FRAG`, `geometry.ts`)** | Baked vertex attribute `aTangent` (`vec3`); `FAR_RIBBON_SAMPLES = 32`; matched `railFade = pow(1 - smoothstep(260, 680, dist), 1.8)`; smooth complementary alpha cross-fade `[520, 640] m`; monotonic arc-length dissolve `520–1,080 m` straight / `380–760 m` curved; distance-attenuated grazing Fresnel/specular; Nyquist-faded `aaLine` + `detailKeep` (`95–310 m`) on all diagonal engraving; smoked-glass base `mix(0.68, 0.80, ...) + centerSmoke` |
| **Lateral Edge Fins (`scene.ts`, `shaders.ts`)** | Low-profile swept aerodynamic fins (`|x| = 4.04..4.34`, `y = 0.10..0.46`, aft sweep `halfZ = 0.62 -> 0.14`); dark brushed titanium-graphite sampling real `tNebulaCube` (zero lilac cast) |
| **Nebulae & Close Clouds (`geometry.ts`, `shaders.ts`, `post.ts`)** | `NEBULA_BAKE_FRAG` multi-scale `softFbm` (`0.78`) + soft wisps (`0.22`), `65%–70%` velvet-black void; `emitCanyonPillarsForRange` lateral clearance `latDist >= rxScale + 28.0`; `CANYON_PILLAR_FRAG` center depth + `22 m` soft depth feather; `NEBULA_BLUR_FRAG` & `FINAL_FRAG` bilateral depth-aware blur/upsample using existing `sceneTarget.depthTexture` |
| **Ice Crystals & Volcanic Asteroids (`scene.ts`, `geometry.ts`, `shaders.ts`)** | Hexagonal bipyramidal prism geometry (`3.4–4.6:1` elongation), `transparent: true, depthWrite: false`, deep translucent glacial sapphire + `tNebulaCube` refraction + sharp Fresnel (`pow(..., 3.8)`) & specular (`pow(..., 110)`); dual domain-warped ridge-crevice lava fissures (`< 120 m`) with separated crimson walls (`(1.85, 0.11, 0.015)`) & narrow incandescent amber-white cores (`(4.2, 2.35, 0.72)`) |
| **Olive-Free Thermal Bridge & Calm Ending (`analysis.ts`, `shaders.ts`, `scene.ts`)** | Cerulean-aqua (`B >= G`) → champagne-pearl (`R >= G`) stops guaranteeing `G <= max(R, B) + 0.035` across `100%` of `heat ∈ [0, 1]`; calm-ending `starHeat` cool-down ramp over `[musicEndS - 11.0, musicEndS - 1.5]` reaching `<= 0.14` |
