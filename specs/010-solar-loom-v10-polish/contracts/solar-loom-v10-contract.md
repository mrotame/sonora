# Interface & Invariant Contracts — The Solar Loom v10

**Feature**: `specs/010-solar-loom-v10-polish`  
**Scope**: Strictly internal to `src/scenarios/solar-loom/` and verified by `tests/solar-loom.test.ts`. No shared public APIs (`src/scenarios/types.ts`, `shared/contract.ts`, `server/`, sibling scenarios) are altered.

---

## 1. Pure Logic & Path Contracts (Worker- and Node-Safe)

### 1.1 `src/scenarios/solar-loom/logic.ts`
- `solarLoomLogic.version === 10`
- `solarLoomLogic.stableSongSeed === true`
- Cross-version identity invariant (ADR 0013): `createScenarioSeed({ audioIdentity, scenarioId: 'solar-loom', scenarioVersion: 10 }, { stableSongSeed: true })` MUST equal `v8` and `v9` bit-for-bit.

### 1.2 `src/scenarios/solar-loom/path.ts`
- Exported constants:
  - `SOLAR_LOOM_FOV = { min: 62, neutral: 70, max: 139 }`
  - `STAR_FOV_REF_DEG = 72.0`
  - `STAR_FOV_COMPENSATION = 0.70`
  - `STAR_MAX_RADIUS_DEG = 22.5`
  - `SOLAR_LOOM_STAR_MIN_NDC_Y = -0.05`
  - `SOLAR_LOOM_STAR_BANK_MIN_NDC_Y = -0.12`
  - `SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG = 25.0`
- `computeFovCompensatedStarRadiusRad(starHeat, valley, climaxW, section, fovDeg, isSilent)`:
  - Monotonic non-decreasing with `fovDeg` across `[62°, 139°]`.
  - Strictly bounded `<= STAR_MAX_RADIUS_DEG * (Math.PI / 180)` (`<= 22.5°`).
  - `starRadiusRad * 2.34 <= STAR_QUAD_MAX_HALF_ANGLE_DEG * (Math.PI / 180)` (`52.65° <= 76°`) at all inputs.
- Non-corkscrew Living Star framing invariant across `100%` of sampled timestamps outside `corkscrew-360` windows:
  - Whenever `|roll| <= 25°` (including calm openings and immediate pre-climax transitions): `proj.ndcY >= -0.05` (`>= 47.5%` from bottom of `1.58`-aspect reference frame).
  - Whenever `|roll| > 25°` (steep pure banking turns `±35°–50°`): `proj.ndcY >= -0.12` (`>= 44.0%` from bottom of `1.58`-aspect reference frame).
  - Across `100%` of all timestamps (including `360°` corkscrews): `proj.dotForward > 0 && Math.abs(proj.ndcX) <= 1.0 && Math.abs(proj.ndcY) <= 1.0` (`>= 50%` visibility) and turning comfort limits (`ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`) hold.

### 1.3 `src/scenarios/solar-loom/analysis.ts`
- Exported constant: `COMET_MIN_STAR_SEPARATION_DEG = 18.0`.
- `evaluateCometFlyby(path, cometEvent, starDir, trackTime, cameraPos)`:
  - `visibility === 0` for `trackTime <= startS` or `trackTime >= endS`; `visibility >= 0.95` at `anchorTimeS`; `visibility > 0` for all interior timestamps.
  - `camDistanceM >= 240.0` (`COMET_MIN_CLEARANCE_M`) and `obliqueSin >= 0.74`.
  - Angular separation `acos(dot(normalize(cometPos - camPos), normalize(starDir))) >= 18.0°` at `100%` of active timestamps.
  - Cross-sky lateral angular sweep across `[startS + 2, endS - 2]` spans `>= 35°` (confirming true celestial traversal, not static hovering).
- `buildCorridorZones(...)`:
  - Preserves strict `rings <-> asteroids` alternation and spotless `20.0 s` calm opening (`introPhysicalStartS`).
  - Comet open-sky reserve strictly covers `[anchor - 6.0 s, anchor + 8.0 s]` (scaled on `< 50 s` tracks); next active stretch may begin immediately after `+8.0 s`.
  - On normal-length multi-climax tracks (`>= 50 s`): `0` unintended non-comet post-intro open-sky gaps exceed `22.0 s`; anchored stretches on `> 30 s` climaxes extend up to `36.0 s`; multi-peak energetic tracks include at least one energetic Ring stretch and one energetic Asteroid stretch.

### 1.4 `src/scenarios/solar-loom/geometry.ts`
- Exported constant: `ASTEROID_OPEN_SPIRE_MIN_LAT_DIST = 180.0`.
- `emitSpiresForRange(...)`:
  - Emits `0` conduits for timestamps inside any active `ionic-comet` `[startS, endS]` window.
  - Emits conduits at lateral distance `>= 180.0 m` in both `CORRIDOR_ZONE.asteroids` and `CORRIDOR_ZONE.open`.
  - Maintains bit-exact near/far placement parity (`buildNearSegment` vs. `buildFarSegment`).

---

## 2. Shader, Post-Processing & Scene Contracts (`shaders.ts`, `post.ts`, `scene.ts`)

### 2.1 Color & Palette Contract (`SOLAR_PALETTE_GLSL`, `evalStarColors`)
- Export `evalStarColors` (or pure palette helper) for automated verification:
  - At `heat ∈ [0.25..0.42]`, HSV saturation of `outAccent` MUST stay `>= 0.45` and `outCore` MUST stay `>= 0.28` (zero gray-olive dead zone).
  - At `heat = 1.0` (Crimson Red Giant), `redCore` and `redHot` MUST satisfy `R > G > B` (strictly zero blue-over-green salmon/pink bias under ACES).

### 2.2 Shader Source & Material Contracts (GLSL ES 3.00, NaN-Safe)
- `STAR_UNIFIED_FRAG`: ACES-safe thermonuclear Red Giant palette, deepened limb darkening (`center > limb`), single smooth chromosphere transition at `rNorm = 1.0`.
- `SPIRE_FRAG` & `FAR_SPIRE_FRAG`: bind `uStarRadiusRad` uniform and apply `smoothstep(uStarRadiusRad * 1.05, uStarRadiusRad * 1.65, starAng)` opacity fade.
- `RING_FRAG`: zero `noise1D(ang * 8.5)` seam; periodic `cos(ang), sin(ang)` sampling in `tNoise`; shoulder roll-off `/(1.0 + 0.55 * ...)` on peak plasma/reflection sum; reduced `envNeb` weight on `innerBarrel`.
- `COMET_TAIL_FRAG` / `COMET_CORE_FRAG` / `COMET_HALO_FRAG` / `COMET_DEBRIS_FRAG`: 3-stop warm white-gold Ice→Fire bridge; moderated turbulent core; brighter spark wake. `buildCometTailGeometry()` exported for structural test verifying `~35%` narrower ion core and curved outer dust tail separation.
- `FAR_RING_FRAG` & `farRingMat`: `transparent: true`, `depthWrite: false`, continuous `alpha = profileVis * farAlpha`, profile attenuation starting at `380 m`, full dissolve by `1,350 m`.
- `FAR_RIBBON_FRAG` & `RIBBON_FRAG`: `dFdx/dFdy` tangent computed strictly BEFORE any `discard`; earlier far rail fade (`480–1,200 m`) and side-view-accelerated horizon dissolve (`950–1,650 m`); tightened longitudinally anisotropic `sunReflBroad` (`pow(..., 44.0)`).
- `SHAFT_FRAG` (`post.ts`) & `flareStrength` (`scene.ts`): low-frequency 3-prime-harmonic organic corona (no `sin(ang * 11.0) * cos(ang * 6.0)` pinwheel); heat-increasing `flareStrength`.
- `NEBULA_BAKE_FRAG` & `CANYON_PILLAR_FRAG`: softer filament threshold (`0.44..0.90`), lifted galactic gas band (`0.22`), cool-regime pink attenuation (`heat < 0.45`).
- `BH_QUAD_FRAG` & `bhMesh`: quad scale `outerDiskRadiusM * 2.85`, smooth outer radial fade to `0` by `r = 3.55`, tightened single front crossing `smoothstep(0.08, -0.16, pr.y)`.
- `ASTEROID_FRAG` & `HARDWARE_FRAG`: eclipse-edge backlit diffraction rim (`pow(1.0 - ndotv, 5.2) * pow(clamp(dot(-v, l), 0.0, 1.0), 2.5) * 0.42`) + `0.012 * craterAo` ambient nebula fill; `~35%` softer front specular and darker brushed-graphite shell albedo on side fins.
- Complete GPU disposal preserved in `SolarLoomScene.dispose()` and `SolarPost.dispose()` with zero new external dependencies.
