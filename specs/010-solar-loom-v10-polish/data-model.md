# Phase 1 Data Model & Invariants — The Solar Loom v10

**Feature**: `specs/010-solar-loom-v10-polish`  
**Date**: 2026-12-05

All entities below reside strictly inside `src/scenarios/solar-loom/`. No shared schemas (`src/scenarios/types.ts`, `src/audio/intelligence/timeline.ts`, `src/world/`) are modified.

---

## 1. Scenario Identity & Versioning (`src/scenarios/solar-loom/logic.ts`)

| Field | v9 Value | v10 Value | Invariant |
| :--- | :---: | :---: | :--- |
| `solarLoomLogic.id` | `'solar-loom'` | `'solar-loom'` | Unchanged |
| `solarLoomLogic.version` | `9` | `10` | Incremented because deterministic path, comet trajectory, and corridor pacing evolve |
| `solarLoomLogic.stableSongSeed` | `true` | `true` | ADR 0013 — same audio bytes yield bit-identical `Seed`, star bearing, and exclusive landmark across `v8 -> v9 -> v10` |

---

## 2. FOV-Compensated Living Star & Tiered Framing Constants (`src/scenarios/solar-loom/path.ts`)

| Constant / Export | v9 Value | v10 Value | Validation Rule |
| :--- | :---: | :---: | :--- |
| `SOLAR_LOOM_FOV` | `{ min: 62, neutral: 70, max: 139 }` | `{ min: 62, neutral: 70, max: 139 }` | Super-speed extreme FOV preserved (`FR-002`) |
| `STAR_FOV_REF_DEG` | `72.0` | `72.0` | Cruise reference FOV unchanged |
| `STAR_FOV_COMPENSATION` | `0.75` | `0.70` | Commanding climax scaling (Clarification Q3 Option B) |
| `STAR_MAX_RADIUS_DEG` | `26.0` | `22.5` | Upper apparent radius cap (`<= 23°`, `22.5° * 2.34 = 52.65° <= 76°` quad guard) |
| `SOLAR_LOOM_STAR_MIN_NDC_Y` | `-0.05` | `-0.05` | `>= 47.5%` height floor for all non-corkscrew timestamps with `\|roll\| <= 25°` (including pre-climax transitions) |
| `SOLAR_LOOM_STAR_BANK_MIN_NDC_Y` | *(new)* | `-0.12` | `>= 44.0%` bounded floor for steep pure banking peaks (`\|roll\| > 25°`, Clarification Q4 Option B) |
| `SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG` | *(new)* | `25.0` | Roll angle threshold separating level/moderate vs. steep pure bank framing tier |

### Framing State Transitions (`runLocalizedStarSafeguard`)

- **Level / Moderate Flight & Pre-Climax (`corkW = 0`, `|roll| <= 25°`)**: `ndcY >= -0.05` (`>= 47.5%` of balanced `1.58`-aspect reference frame).
- **Steep Pure Banking Peak (`corkW = 0`, `|roll| > 25°`, `±35°–50°`)**: smooth transition from `-0.05` to `-0.12` (`>= 44.0%` of balanced reference frame) preserving sweeping 3D curves without dipping beneath the deck.
- **Deliberate `360°` Corkscrew Roll (`corkW > 0`, tightly scoped `±0.35 s` to active corkscrew roll)**: floor relaxes smoothly to `-SOLAR_LOOM_STAR_NDC_LIMIT (-0.96)` while preserving `>= 50%` visibility (`|ndcX|, |ndcY| <= 0.96`).

---

## 3. Sweeping Comet/Meteor Fly-by State (`src/scenarios/solar-loom/analysis.ts`)

| Constant / Field | Specification (`v10`) | Validation Rule |
| :--- | :--- | :--- |
| `COMET_MIN_CLEARANCE_M` | `240.0` m | Highway/camera minimum distance preserved (`FR-007`) |
| `COMET_MIN_STAR_SEPARATION_DEG` | `18.0°` (`0.3142 rad`) | `acos(dot(normalize(cometPos - camPos), starDir)) >= 18.0°` across `100%` of active encounter timestamps |
| `latOff` sweep span | `sideSign * lerp(-340, +300, uSweep)` (`640 m` total cross-sky travel) | Comet visibly traverses across the forward sky (`>= 40°` net angular bearing sweep across active window) instead of hovering in one quadrant |
| `obliqueSin` | `>= 0.74` | Tail never collapses head-on along view ray |
| `visibility(t)` | `0` outside `(startS, endS)`; `>= 0.95` around `anchorTimeS`; strictly `> 0` throughout interior | Stateless, smooth fade-in/out |

---

## 4. Corridor Zone Choreography (`src/scenarios/solar-loom/analysis.ts`)

| Parameter | v9 Value | v10 Value | Validation Rule |
| :--- | :---: | :---: | :--- |
| Comet open-sky reserve (`normal tracks`) | `[anchor - 7.5 s, anchor + 7.5 s]` | `[anchor - 6.0 s, anchor + 8.0 s]` | Central peak open sky; next active stretch may overlap comet's final `~4–6 s` fade-out (Clarification Q1 Option A) |
| Standard stretch duration | `20–30 s` | `20–30 s` | Unchanged for non-extended stretches |
| Extended climax stretch ceiling | `30.0 s` | `36.0 s` (`extendedMaxDur`) | Covers sustained `> 30 s` final climaxes through their end (`FR-012`) |
| Max unintended post-intro open-sky gap | Unbounded (~33 s in v9) | `<= 22.0 s` | Stage 3 never drops a filler if resulting gap `> 22.0 s`; inserts compact `16–20 s` bridge or expands boundaries while preserving strict `rings <-> asteroids` alternation |

---

## 5. Megastructure Conduit Placement & Live Solar Clearance (`geometry.ts`, `shaders.ts`, `scene.ts`)

| Zone / Condition | v9 Behavior | v10 Behavior | Validation Rule |
| :--- | :--- | :--- | :--- |
| Active Comet window `[comet.startS, comet.endS]` | Permitted outside `[cometLo, cometHi]` | **0 conduits** (suppressed across full `[startS, endS]`) | Clarification Q1 Option A & `FR-004` |
| Dedicated Asteroid Stretch (`zone === asteroids`) | `>= 135 m` lateral, `0.45` retention | `>= 180 m` lateral (`ASTEROID_OPEN_SPIRE_MIN_LAT_DIST`), `0.32` retention | `FR-004`, `SC-002` |
| Regular non-comet Open-Sky Buffer (`zone === open`) | `>= 95 m` lateral, `0.45` retention | `>= 180 m` lateral (`ASTEROID_OPEN_SPIRE_MIN_LAT_DIST`), `0.28` retention | Clarification Q2 Option A & `FR-004` |
| Dedicated Ring Stretch (`zone === rings`) | `>= 105 m` lateral | Monumental primary concentration (`>= 105 m` lateral) | `FR-004` |
| Fragment solar-disc clearance (`SPIRE_FRAG`, `FAR_SPIRE_FRAG`) | Static `14°` horizontal check only | Static `14°` check **+** live `smoothstep(uStarRadiusRad * 1.05, uStarRadiusRad * 1.65, starAng)` opacity fade | `FR-003` — zero dark bars across Living Star disc from any 3D angle |

---

## 6. Thermal Color Palette & Shader Uniform Contracts (`shaders.ts`, `post.ts`, `scene.ts`)

### Thermal Palette Control Stops (`SOLAR_PALETTE_GLSL` & `evalStarColors`)

- `heat <= 0.16`: **Cool Blue/Indigo**
- `heat ~ 0.28`: **Luminous Aqua-Turquoise** (new chroma bridge — prevents gray-olive dead zone)
- `heat ~ 0.40`: **Bright Champagne-Amber** (new chroma bridge)
- `heat ∈ [0.54..0.62]`: **Golden Sun**
- `heat >= 0.88`: **Thermonuclear Red Giant** (`redHot = (1.00, 0.68, 0.18)`, `redCore = (0.98, 0.22, 0.02)`, `redPore = (0.22, 0.012, 0.004)`, `B < G` everywhere so ACES stays fiery orange-crimson)

### Updated Uniforms & Material Flags (`scene.ts`)

| Resource | Change in v10 | Ownership / Disposal |
| :--- | :--- | :--- |
| `this.uStarRadiusRad` | Shared uniform object bound on `starMat`, `spireMat`, `farSpireMat`; updated in `applyStarScale(fovDeg)` | Plain `{ value: number }`, zero GPU allocation |
| `this.farRingMat` | `transparent: true, blending: THREE.NormalBlending, depthTest: true, depthWrite: false` | Existing material disposed in `dispose()` |
| `this.bhMesh.scale` | `outerDiskRadiusM * 2.85` (was `* 2.15`) | Existing mesh disposed in `dispose()` |
| `this.postFrame.flareStrength` | Heat-responsive: `0.10` (silent) / `0.58 * (0.15 + 0.85 * smoothstep(0.25, 0.85, starHeat))` | Existing struct field, zero allocation |
| `buildCometTailGeometry()` | 3-shell geometry with 35% slimmer ion core (`baseR 5.8`, `curveY 18`) and curved outer dust tail (`baseR 22`, `curveY 115`) | Existing mesh disposed in `dispose()` |
