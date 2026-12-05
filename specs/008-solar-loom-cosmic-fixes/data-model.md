# Phase 1 Data Model: The Solar Loom v8 Cosmic Fixes

**Feature**: `008-solar-loom-cosmic-fixes` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

This document defines the pure, DOM-free TypeScript data structures and invariants introduced or updated across `src/world/identity/seed.ts`, `src/scenarios/types.ts`, and `src/scenarios/solar-loom/`.

---

## 1. Shared Seed & Scenario Identity Model (`src/world/identity/seed.ts`, `src/scenarios/types.ts`)

### `ScenarioSeedOptions`
- `readonly stableSongSeed?: boolean` — When `true`, derives the scenario seed via `createSongSignatureSeed(audioIdentity, scenarioId)` (version-independent); when `false` or omitted, delegates to `createWorldSeed(id, generationVersion)` (exact existing behavior).
- `readonly generationVersion?: number` — Optional override passed through to `createWorldSeed` when `stableSongSeed` is not enabled.

### `ScenarioLogic<Params, Segment>` Extension (`src/scenarios/types.ts`)
- `readonly stableSongSeed?: boolean` — Opt-in scenario metadata flag.
  - `solarLoomLogic`: `version: 8`, `stableSongSeed: true`.
  - `voxelLogic`, `synthwaveLogic`: omitted (`undefined` / `false`), preserving 100% existing behavior.

### Validation Rules
- `createWorldSeed(id, generationVersion)` MUST remain bit-for-bit identical to v1 (`world|${audioIdentity}|${scenarioId}|${scenarioVersion}|${generationVersion}`).
- `createSongSignatureSeed(audioIdentity, scenarioId)` MUST hash `song-signature|${audioIdentity}|${scenarioId}` using `cyrb128`, producing a 128-bit `Seed` strictly invariant to `scenarioVersion` and `generationVersion`.
- Different `audioIdentity` or different `scenarioId` MUST yield distinct `Seed`s.

---

## 2. Stationary 3D Deep-Space Galaxy Model (`src/scenarios/solar-loom/analysis.ts`)

### `BackgroundGalaxySpec` (replaces v7 moving-axis anchor fields)
| Field | Type | Constraints / Meaning |
|-------|------|-----------------------|
| `index` | `number` | Non-negative sequential schedule index (`0..N-1`). |
| `passTimeS` | `number` | Target highway passage timestamp `tPass` along the orbital path (staggered across `[20 s .. durationS + 160 s]`). |
| `worldX`, `worldY`, `worldZ` | `number` | **Immovable 3D world-space position `P_gal`** (`dP_gal/dt === 0`), anchored laterally off `path.poseAt(passTimeS)` at `[3,200 .. 6,200] m`. |
| `physicalRadiusM` | `number` | Fixed 3D physical radius in meters (`lateralDistM * tan(peakRadiusRad)`), calibrated so closest-pass apparent radius is `[5.5°, 9.2°]` (`11°–18.4°` diameter). |
| `diskUx`, `diskUy`, `diskUz` | `number` | Unit 3D disk local tangent X axis in world space (fixed, orthogonal to `diskV` & `diskN`). |
| `diskVx`, `diskVy`, `diskVz` | `number` | Unit 3D disk local tangent Y axis in world space (`diskN × diskU`). |
| `diskNx`, `diskNy`, `diskNz` | `number` | Fixed 3D unit disk normal in world space, chosen so viewing inclination stays oblique (`|dot(diskN, viewDir)| ∈ [0.31, 0.90]`, i.e., `~25°–72°`) across approach and closest passage. |
| `armCount` | `number` | Discrete spiral arm count (`2`, `3`, or `4`). |
| `paletteVariant` | `number` | Continuous palette variant in `[0, 1)`. |
| `seedPhase` | `number` | Deterministic phase offset in `[0, 1)` for 3D noise and bar angle. |
| `spinDirection` | `1 \| -1` | CW/CCW galactic rotation sign. |
| `spinScale` | `number` | Per-galaxy size-coupled rotation multiplier in `[0.75, 1.15]` (larger galaxies rotate slightly slower; peak angular speed `<= 1.35°/s`). |
| `morphology` | `0 \| 1 \| 2` | `0` = grand-design spiral, `1` = barred spiral, `2` = flocculent spiral. |

### `ResolvedGalaxyState` (pure stateless evaluation at arbitrary timestamp `t`)
| Field | Type | Constraints / Meaning |
|-------|------|-----------------------|
| `visible` | `boolean` | `true` whenever `distM > 50`, `apparentRadiusRad >= 0.012`, and `dot(dir, camFwd) > -0.55` (never despawns while in forward or peripheral free-look view). |
| `dirX`, `dirY`, `dirZ` | `number` | Unit world-space sightline from camera `C(t)` to fixed `P_gal`: `normalize(P_gal - C(t))`. |
| `relCamX`, `relCamY`, `relCamZ` | `number` | Camera position relative to galaxy center in dimensionless physical-radius units: `(C(t) - P_gal) / physicalRadiusM` (passed directly as `uGalCamRel` to `GALAXY_FRAG`). |
| `distM` | `number` | Exact 3D Euclidean distance `|P_gal - C(t)|` in meters. |
| `apparentRadiusRad` | `number` | Exact perspective angular radius `clamp(atan(physicalRadiusM / distM), 0.012, 0.175)` rad (`<= 10.0°` peak radius). |
| `visibility` | `number` | Smooth distant-emergence opacity in `[0, 1]` (`smoothstep(0.012, 0.026, apparentRadiusRad)` — fades in only while tiny far ahead; NEVER fades out mid-screen!). |
| `apparentTiltRad` | `number` | True instantaneous 3D viewing inclination `acos(clamp(|dot(diskN, dir)|, 0, 1))` (verifiable in tests to shift naturally as the viewer glides past). |

### Validation Rules
- `P_gal` is constant for all `t` (`resolveGalaxyState` never mutates or moves `P_gal`).
- Minimum clearance from entire sampled highway polyline `[0 .. durationS + 5]`: `>= 2,600 m`.
- Minimum angular clearance from `starDir`: `>= 24°` (`>= 0.4189 rad`).
- Minimum angular clearance from active Black Hole anchor direction: `>= 28°` (`>= 0.4887 rad`).
- Minimum angular separation between simultaneously forward-visible galaxies: `>= 18°`.
- Forward visibility count across `[0 .. musicEndS]`: `3` to `4` staggered galaxies visible ahead (`dot(dir, camFwd) > 0.15`).
- `galaxySpinPhase` derivative `d(spinPhase)/dt` MUST stay within `[0.006, 0.022] rad/s` (`0.34°–1.26°/s`) for every frame of every track, with zero high-frequency beat spikes.

---

## 3. Calm Opening & Corridor Schedule Model (`src/scenarios/solar-loom/analysis.ts`, `geometry.ts`)

### `SolarLoomAnalysis` Additions
| Field | Type | Constraints / Meaning |
|-------|------|-----------------------|
| `introClearS` | `number` | Duration of visually clear forward horizon: `20.0 s` for `musicEndS >= 50 s`; `min(14.0, musicEndS * 0.30)` for `musicEndS < 50 s`; `durationS + 10` on silent tracks. |
| `introPhysicalStartS` | `number` | Earliest track timestamp where corridor stretches (`CorridorZoneSpan`) and vertical spires/conduits may physically start: `min(musicEndS * 0.45, max(28.0, min(34.0, introClearS + 12.0)))` for `musicEndS >= 50 s`; `min(musicEndS * 0.45, introClearS + 6.0)` for `musicEndS < 50 s`. |
| `nebulaRift` | `MacroEventPlacement \| null` | Optional secondary atmospheric sky-depth accent on calm/harmonic non-silent tracks (`0.60 * (1 - percussiveIndex) + 0.40 * meanValley >= 0.52`), decoupled from `macroEvents` landmark competition. |
| `devBothLandmarks` | `boolean` | Indicates whether analysis was evaluated in development dual-landmark mode (`true`) or production exclusive-landmark mode (`false`). |

### `AnalyzeSolarLoomOptions`
- `readonly devBothLandmarks?: boolean` — Defaults to Vite `import.meta.env.DEV === true` (which is `false` in production builds and Node unit tests, `true` in `vite` dev server). Allows unit tests to explicitly verify both production exclusivity and development dual-landmark mode.

### Validation Rules
- Every `CorridorZoneSpan` (`'rings'` or `'asteroids'`) MUST satisfy `span.t0 >= analysis.introPhysicalStartS`.
- Every vertical megastructure spire/conduit in `emitSpiresForRange` MUST satisfy `ts >= analysis.introPhysicalStartS`.
- Every landmark in `analysis.macroEvents` (`'kerr-black-hole'` or `'ionic-comet'`) MUST satisfy `event.startS >= analysis.introClearS + 1.0` (on `>= 50 s` tracks, `startS >= 21.0 s`).
- Corridor render reveal scalar `introRevealAt(trackTime, introClearS) = smoothstep(introClearS, introClearS + 2.5, trackTime)` is `0.0` for all `trackTime <= introClearS` and `1.0` for all `trackTime >= introClearS + 2.5`.

---

## 4. Exclusive Production Landmark & DEV Dual-Landmark Model (`src/scenarios/solar-loom/analysis.ts`)

### `MacroEventKind`
- Primary signature landmarks inside `analysis.macroEvents`: `'kerr-black-hole' | 'ionic-comet'`.
- Secondary atmospheric sky backdrop in `analysis.nebulaRift`: `'nebula-rift'`.
- `'asteroid-belt'` is no longer selected inside `macroEvents` (asteroid fields live exclusively in `corridorZones`).

### Pure Musical Selection State Machine (`selectMacroEvents`)
1. **Silent track (`isSilent === true`)**: `macroEvents = []`, `nebulaRift = null`.
2. **Quantized acoustic metrics** (quantized to `0.02` steps, zero `worldSeed` tie-breaking):
   - `dynRangeQ = quantize02(clamp(q95Energy - q15Energy, 0, 1))`
   - `maxBuildupQ = quantize02(maxBuildupPostIntro)`
   - `q85BassQ = quantize02(q85Bass)`
   - `brightnessBiasQ = quantize02(clamp((meanActiveHigh - q85Bass + 0.40) / 0.80, 0, 1))`
   - `meteorIndex = 0.50 * dynRangeQ + 0.35 * maxBuildupQ + 0.15 * brightnessBiasQ`
   - `prefersMeteor = dynRangeQ >= 0.42 && maxBuildupQ >= 0.48 && meteorIndex >= 0.62`
3. **Production mode (`devBothLandmarks === false`)**:
   - Returns `[cometEvent]` if `prefersMeteor`, else `[blackHoleEvent]`.
   - Invariant: `macroEvents.length === 1` (`Black Hole XOR Meteor/Comet`).
4. **Development mode (`devBothLandmarks === true`)**:
   - Returns `[blackHoleEvent, cometEvent]` (both present on every non-silent track).
   - Overlap separation invariant: if `blackHoleEvent` and `cometEvent` overlap or their anchors are closer than `24 s` (scaled on tracks `< 60 s`), deterministically separate their post-intro windows inside `[introClearS + 1.0, musicEndS]` with zero simultaneous overlap.

---

## 5. Flicker-Free Cratered Asteroid & Post-Processing Surface Model (`shaders.ts`, `post.ts`)

### Shader Safety & Anti-Aliasing Invariants
- **Bounded dot products**: Every `ndotv`, `ndotvIce`, `ndotl`, `ndoth` feeding `pow(...)` or `1.0 - ndotv` MUST use `clamp(dot(...), 0.0, 1.0)` and `pow(max(1.0 - ndotv, 0.0), exp)`.
- **Safe half-vector normalization**: `vec3 safeNormalize(vec3 x, vec3 fb)` MUST guard `dot(x, x) > 1e-6` before `normalize(x)` (preventing `normalize(l + v) = NaN` when backlit `v ≈ -l`).
- **Analytical crater footprint AA**: `pxChord = clamp((dist * 0.0018) / max(vApproxDiam * 0.5, 0.5), 0.0, 0.35)` smoothly damps sub-pixel crater gradients (`aaFade = 1.0 / (1.0 + (pxChord / (rad * 0.18))²)`) and compresses peak crater slope (`tangCraterW / (1.0 + length(tangCraterW) * 0.65)`), paired with distance-broadened specular exponents and unwarped `nFine` sampling.
- **Smooth LOD transition**: Crater gradient weight fades smoothly over `dist ∈ [180..340 m]` so `dist = 379.9` and `dist = 380.1` match continuously with zero branch pop.
- **Portable `NaN`-safe bloom prefilter (`post.ts`)**: `finiteClamp(c, 20.0)` maps `NaN` and negative values strictly to `0.0` and caps `+Inf` / high HDR values at `20.0`.
