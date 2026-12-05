# Phase 1 Data Model: The Solar Loom v7

**Feature**: `specs/007-solar-loom-realism-rhythm/spec.md`  
**Scenario Version**: `6 → 7` (`solarLoomLogic.version = 7`)

---

## 1. Entities & Pure Data Structures (`src/scenarios/solar-loom/`)

### 1.1 `SolarLoomBeatGrid` & Bass-Beat Extension (`beats.ts`, `analysis.ts`)
- **Existing `SolarLoomBeatGrid`** (unchanged interface, reused for both full onset beats and bass-only beats):
  - `beats: Float64Array` — strictly increasing timestamps (seconds); empty on silent or beatless tracks.
  - `strengths: Float32Array` — normalized `[0..1]` per-beat intensity.
  - `bpm: number` — `[60..180]` or `0`.
  - `periodS: number` — `60 / bpm` or `0`.
  - `confidence: number` — `[0..1]` autocorrelation reliability.
- **New field on `SolarLoomAnalysis`**:
  - `bassBeats: SolarLoomBeatGrid` — produced by scenario-isolated `detectSolarLoomBassBeats(timeline)` using positive low-end rise (`max(0, bass[i] - bass[i - 1])`), automatically falling back to `beats` when bass confidence is below `SOLAR_LOOM_BEATS.minConfidence`.
- **Validation Rules**:
  - Strictly monotonic timestamps; zero beats during silence (`energy <= SILENCE_LEVEL`); WeakMap-memoized per `Timeline` (ephemeral, zero persistence).

---

### 1.2 `TunnelRingPlacement` (`geometry.ts`)
Replaces legacy fixed-meter `PortalInterval` placement inside `ZONE_RINGS` with continuous bass-beat frustum-exit tunnel discs.

| Field | Type | Description / Bounds |
| --- | --- | --- |
| `ringIndex` | `number` | Global deterministic ordinal `0, 1, 2, ...` across track |
| `spanIndex` | `number` | Index into `analysis.corridorZoneSpans` (`kind === 'rings'`) |
| `distanceM` | `number` | Continuous arc-length along `TrackPath` (`>= 0`, strictly increasing, gap `>= 16.0 m`) |
| `passTimeS` | `number` | `path.timeAt(distanceM)` (`< analysis.musicEndS - 2.0`) |
| `exitTimeS` | `number` | Exact 3D curved-frustum exit timestamp computed by `ringExitTime(path, distanceM)` |
| `beatTimeS` | `number \| null` | Target bass-beat timestamp (`null` for beatless/gap fill-in discs) |
| `inClimax` | `boolean` | Whether `climaxWeight(passTimeS) > 0.30` |

- **Constants**:
  - `MEGA_RING_INNER_RADIUS = 10.5` m (`>= 6.0 m` viewer clearance preserved)
  - `MEGA_RING_OUTER_RADIUS = 11.85` m (`10.5 + 1.35`)
  - `MEGA_RING_HALF_DEPTH = 0.80` m (`1.60 m` total axial depth)
  - `TUNNEL_REF_ASPECT = 16 / 9`
  - `TUNNEL_EXIT_LEAD_S = 0.095` s (`exitTimeS ≈ beatTimeS + 0.095 s`)
  - `TUNNEL_EXIT_TOLERANCE_S = 0.050` s (`<= 50 ms` SC-001 verification ceiling; bisection targets `< 4 ms`)
  - `TUNNEL_MIN_SPACING_M = 16.0` m (anti-crowding minimum physical spacing)
  - `TUNNEL_MAX_SPACING_M = 52.0` m (triggers even fill-in on quiet/beatless stretches)
  - `TUNNEL_FALLBACK_SPACING_M = 28.0` m (nominal spacing for fill-in / beatless spans)
- **Relationships**:
  - `emitMegaRingsForRange()` slices `computeTunnelRingPlacements(analysis, path, worldSeed)` for both `buildSolarLoomSegment()` (`near`) and `buildSolarLoomFarSegment()` (`farField`), guaranteeing `< 1e-6 m` near ↔ far matrix parity.
  - `G2b hardware` no longer emits `kind = 1` collar hoops inside `ZONE_RINGS` (emits curved deck-edge brackets `kind = 0` only).
  - `computeFloatingToriPlacements()` orbits `G3b` floating off-track rings outside the `11.85 m` tunnel shell (`baseClearance >= 25.0 m` in `ZONE_RINGS`), preserving `>= 10` floating rings per `ZONE_RINGS` span and `>= 12.0 m` track clearance at `1.18×` peak beat expansion.

---

### 1.3 `BackgroundGalaxySpec` & `GalaxyVisualState` (`analysis.ts`)
Upgraded from timed off-screen-exit decals to persistent multi-morphology deep-space objects gliding counter to the camera indefinitely.

| Field (Added / Changed) | Type | Description / Bounds |
| --- | --- | --- |
| `morphology` *(NEW)* | `0 \| 1 \| 2` | `0 = grand-design`, `1 = barred`, `2 = flocculent` (deterministic per galaxy) |
| `tiltRad` *(UPDATED)* | `number` | Oblique 3D viewing inclination in `[25°, 72°]` (`[0.436, 1.257] rad`) |
| `startS` | `number` | Emergence timestamp in seconds (negative for `t = 0` pre-staged opening galaxies) |
| `tauStart` *(NEW)* | `number` | Speed-modulated journey clock `galaxyJourneyClock(startS, path)` at emergence |
| `zFar` *(UPDATED)* | `number` | Distant initial depth in `[14.0, 22.0]` (emerges at `~1.5°–3.0°` apparent radius) |
| `zSpeed` *(NEW)* | `number` | `zFar / nominalApproachS` where `nominalApproachS ∈ [45, 70] s` |
| `offScreenS` *(UPDATED)* | `number` | `Infinity` (zero timed fade-out / zero despawn) |
| `endS` *(UPDATED)* | `number` | `Infinity` (persists indefinitely behind viewer) |
| `fadeInS` | `number` | Soft distant arrival ramp (`~3.5 s` while tiny at `1.5°–3.0°`) |
| `fadeOutS` | `number` | `0` (retired; never fades out) |
| `vx, vy` | `number` | Lateral virtual coordinates (`hypot(vx, vy) ∈ [2.6, 5.2]`) |
| `virtualRadius` | `number` | Scaled so distant radius `∈ [1.5°, 3.0°]` and lateral peak (`vz = 0`) `∈ [10.5°, 19.5°]` (`<= 22°`) |

#### State Transitions (Stateless Evaluation at Arbitrary Timestamp `t`)
```text
t < startS                  --> visible = false, visibility = 0
startS <= t < startS+fadeIn --> visible = true,  visibility = smoothstep(0, fadeInS, t - startS), vz > 0 (far ahead, ~1.5°–3.0°)
t >= startS + fadeIn        --> visible = true,  visibility = 1.0 ALWAYS (NEVER fades out):
                                 • vz > 0: approaching ahead, growing steadily (~3° -> ~12°)
                                 • vz ≈ 0: lateral passage (90° abeam), grand peak scale (~10.5°–19.5°)
                                 • vz < 0: receding indefinitely behind camera (120° -> 175° aft), shrinking naturally
```

- **Modulated Journey Clock**:
  - `galaxyJourneyClock(t, path)`: returns `t` for `t < 0`, else `0.72 * t + 0.28 * (path.distanceAt(t) / SOLAR_LOOM_SPEED.cruiseMs)`.
  - `vz(t) = spec.zFar - spec.zSpeed * (galaxyJourneyClock(t, path) - spec.tauStart)`.
- **Validation Rules**:
  - At every sampled `t ∈ [0, durationS]`:
    - Forward-visible count (`dot(dir, fwd) > 0` and inside `1.58` ref screen): `3 <= count <= 4` (with `>= 3` guaranteed even at `t = 0` and on `< 30 s` / silent tracks).
    - Every galaxy with `t >= startS + fadeInS`: `visibility === 1.0` (zero fade-out under any look angle, aspect ratio, or curve reversal).
    - Pairwise angular separation between all simultaneously forward-visible galaxies: `>= 1.4 × (rA + rB) + 6°`.
    - Angular clearance from Living Star (`>= 24°`) and active Black Hole (`>= 28°`) across entire forward+lateral passage.

---

### 1.4 Smooth Cratered Asteroid Surface Attributes (`shaders.ts`, `scene.ts`)
- **Geometry (`buildCraggyAsteroidGeometry`, `buildFarAsteroidGeometry`)**: `100%` unchanged (`320` tris near / `80` tris far, welded smooth normals, `[1.8..32.0 m]` sizes).
- **Vertex-to-Fragment Varying Extension (`ASTEROID_VERT` → `ASTEROID_FRAG`)**:
  - Adds `varying mat3 vObjToWorldN;` (`3 × vec3` slots; total `8` varyings, well under WebGL 2's `15` minimum).
  - Computed as unit-scale-normalized `mat3(modelMatrix) * normalMat * spinMat` (normalized by mean column length so object-space crater gradients produce identical physical wall slope across `1.8 m` and `32.0 m` rocks).
- **Texture Configuration (`scene.ts`)**:
  - `noiseTex.generateMipmaps = true`, `noiseTex.minFilter = THREE.LinearMipmapLinearFilter`.

---

## 2. Automated Verification Invariants (`tests/solar-loom.test.ts`)

| Invariant | Verification Target |
| --- | --- |
| **Updated Version & Determinism (`INV-01`, `INV-07`)** | `solarLoomLogic.version === 7`; identical outputs across repeat builds & out-of-order timestamp queries. |
| **Updated `T012` Shader Contracts** | Verifies `evalCratersAnalytical` (no `perturbCraterNormal` / no `dFdx(craterH)`), `vObjToWorldN`, continuous `dot(n, v)` clamping, geometric `geoSunGate`, `facetN` before `discard`, `PREMULTIPLIED_PRESERVE_ALPHA` + `uMorphology` + `diskEnv`-gated H-II knots in `GALAXY_FRAG`, `noiseTex.generateMipmaps = true`, steady `RING_FRAG` (no beat strobing). |
| **NEW `INV-15` (Tunnel Beat-Exit Sync)** | Synthetic `96`, `128`, `150` BPM kick tracks + dynamic curved track + silent/beatless track: verifies isolated `detectSolarLoomBassBeats()`, `|ringExitTime(path, d) - (beatTime + leadS)| <= 0.050 s` on eligible beats, `spacing >= 16.0 m`, `0` `G2b` collar hoops (`kind === 1`) in `ZONE_RINGS`, beatless fallback spacing, `< 1e-6 m` near ↔ far mega-ring parity, and `>= 10` floating rings preserved outside tunnel shell. |
| **Updated `INV-12` (Persistent No-Despawn Galaxies)** | Full-dynamic, short (`< 30 s`), silent, and 10-minute-length tracks: verifies `tiltRad ∈ [25°, 72°]`, all 3 morphologies (`0, 1, 2`), distant spawn initial apparent radius `~1.5°–3.0°`, `visibility === 1.0` forever after `fadeInS` (`0` fade-outs across `±65°` yaw / `+55°/-30°` pitch free-look and `21:9` aspect), continuous `3–4` forward-visible count, `>= 1.4*(rA+rB)+6°` pairwise separation, `>= 24°` star / `>= 28°` BH clearance, and speed-modulated monotonic `galaxyJourneyClock(t, path)`. |
| **Cross-Scenario Regression** | Full `npm test` runs `tests/voxel.test.ts`, `tests/synthwave.test.ts`, and all core suites with `0` regressions. |
