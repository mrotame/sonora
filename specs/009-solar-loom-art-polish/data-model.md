# Phase 1 Data Model: The Solar Loom v9 Art-Direction Polish

**Feature**: `009-solar-loom-art-polish` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

This document captures the deterministic data entities, fields, validation invariants, and stateless time-evaluation rules for **The Solar Loom** (`solarLoomLogic.version = 9`, `stableSongSeed = true`). All core logic entities are pure TypeScript (zero DOM/Three.js dependencies) and produce zero-copy transferable descriptors across the Web Worker boundary without breaking any shared Sonora interface.

---

## 1. Thermal Progression & Asymmetric Envelope (`SolarLoomAnalysis` in `analysis.ts`)

Extends the behavioral invariants of `SolarLoomAnalysis` without breaking its existing field schema:

| Field | Type | Meaning & v9 Rules |
|-------|------|--------------------|
| `peakEnergyRms` | `number` | Unnormalized track-level RMS peak from shared pre-analysis (fallback `0.22`). |
| `intensityCeiling` | `number` | Recalibrated `[0.18, 1.0]` thermal ceiling: `clamp(smoothstep(0.06, 0.20, peakEnergyRms) * (0.88 + 0.12 * percussiveIndex), 0.18, 1.0)`. Zero on silent tracks. |
| `starHeat` | `Float32Array` (100 Hz) | Precomputed stateless 3-regime thermal gradient (`Cool [0..0.32] -> Gold [0.32..0.68] -> Crimson Red Giant [0.68..1.0]`) smoothed with asymmetric exponential attack/release (`τ_rise = 0.95 s`, `τ_fall = 4.0 s`) + `0.35 s` `blur2`, strictly bounded `0 <= starHeat[i] <= intensityCeiling`. |

### Validation Invariants
- Silent tracks: `intensityCeiling === 0` and `starHeat[i] === 0` for all `i`.
- Quiet/ambient tracks (`peakEnergyRms <= 0.14`): `intensityCeiling < 0.62` (never enters Crimson Red Giant).
- Energetic streaming-loudness tracks (`peakEnergyRms >= 0.195`, e.g., `-14 LUFS`): `intensityCeiling >= 0.90` and major climax peaks reach `starHeat >= 0.85`.
- Asymmetric cool-down: after a sustained hot climax (`starHeat >= 0.75`) drops to calm (`rawHeat <= 0.12`), cooling halfway across the drop requires `>= 2.4 s` and reaching calm requires `>= 3.5 s`, while warm-up rises to `>= 75%` of peak within `<= 2.2 s`.
- Arbitrary-time reconstruction: `sampleCurve(analysis.starHeat, rate, t)` is strictly stateless and order-independent.

---

## 2. Visible Heroic Comet/Meteor State (`CometFlybyState` in `analysis.ts`)

| Field | Type | Meaning & v9 Rules |
|-------|------|--------------------|
| `visible` | `boolean` | `visibility > 0.01`. |
| `visibility` | `number` | `[0, 1]` envelope computed via `smoothstep(startS, startS + fadeInS, t) * smoothstep(endS, endS - fadeOutS, t)` with `fadeInS = min(3.5, span * 0.25)`, `fadeOutS = min(4.0, span * 0.28)`. |
| `wx, wy, wz` | `number` | World-space comet nucleus coordinates anchored in the pitch-aligned, roll-free local highway basis `(H, V, F)` at `poseFn(clampedT)`. |
| `tailDirX, tailDirY, tailDirZ` | `number` | Unit tail vector blending anti-solar direction (`-starDir`) and reverse sweep direction, orthogonalized against sightline to preserve `obliqueSin >= 0.74`. |
| `curveDirX, curveDirY, curveDirZ` | `number` | Unit tail-curvature vector strictly orthogonal to `tailDir` (`|dot| < 1e-5`). |
| `camDistanceM` | `number` | Euclidean distance from `cameraPos` to `(wx, wy, wz)`, strictly `>= COMET_MIN_CLEARANCE_M` (`240.0 m`). |
| `obliqueSin` | `number` | `||camToComet × tailDir||`, strictly `>= 0.70`. |

### Validation Invariants
- Strictly `visibility > 0` for all `t ∈ (startS, endS)` and `visibility >= 0.95` at `t = anchorTimeS`.
- Strictly `visibility === 0` for `t <= startS` and `t >= endS`.
- Throughout `[max(startS, anchorTimeS - 8), min(endS, anchorTimeS + 8)]`, the comet lies forward (`dot(camToComet, F) > 0.45`) and in the upper local hemisphere (`dot(camToComet, V) > 0.08`) even during steep downward dives (`pitch <= -30°`).

---

## 3. FOV-Compensated Living Star & Above-Deck Framing (`path.ts` & `scene.ts`)

### Star Scale Optical Model (Pure Function)
| Parameter / Constant | Value / Range | Meaning |
|----------------------|---------------|---------|
| `STAR_FOV_REF_DEG` | `72.0` | Cruise reference vertical FOV (degrees). |
| `STAR_FOV_COMPENSATION` | `0.75` | Balanced `75%` optical FOV compensation factor. |
| `STAR_MAX_RADIUS_DEG` | `26.0` | Safe upper angular disc radius cap (degrees) guaranteeing `26.0° × 2.34 = 60.84° << 76°` proxy quad clamp (`0` corona/prominence clipping). |
| `STAR_QUAD_MAX_HALF_ANGLE_DEG` | `76.0` | Proxy quad half-angle safety ceiling. |
| `SOLAR_LOOM_STAR_MIN_NDC_Y` | `-0.05` | Minimum vertical NDC of the Living Star outside `corkscrew-360` windows (`47.5%` from bottom edge of `1.58` reference viewing frame). |

### Formula
```text
fovRatio = max(1.0, tan(fovDeg / 2) / tan(STAR_FOV_REF_DEG / 2))
effScale = 1.0 + STAR_FOV_COMPENSATION * (fovRatio - 1.0)
starRadiusRad = min(STAR_MAX_RADIUS_DEG * DEG, atan(tan(baseRadiusRad) * effScale))
```

### Validation Invariants
- `SOLAR_LOOM_FOV` remains `{ min: 62, neutral: 70, max: 139 }` with climaxes surging smoothly to `>= 131°` and `< 138.9°`.
- At `fov = 130°–139°` during crimson climaxes, `starRadiusRad` grows proportionally so visible star + corona (`~1.55–1.65 × disc`) spans roughly `28%–35%` of screen height while `starRadiusRad * 2.34 <= STAR_QUAD_MAX_HALF_ANGLE_DEG * DEG` (zero clipping).
- Across `100%` of non-corkscrew timestamps (`t` outside `[ev.t0 - 1.5, ev.t1 + 1.5]` for every `corkscrew-360` event), `projectStarToReferenceNdc(pose, fovDeg, starDir, 1.58)` satisfies `dotForward > 0`, `|ndcX| <= 0.98`, and `ndcY >= -0.05` (with `ndcY <= 0.98`).
- Across `100%` of all timestamps (including `360°` corkscrews), `halfVisible === true` (`>= 50%` visible), `ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`.

---

## 4. Climax-Aligned Corridor Choreography & Phrased Roll Events (`analysis.ts`)

### `CorridorZoneSpan` (Schema Unchanged, v9 Scheduling Rules)
| Field | Type | Meaning |
|-------|------|---------|
| `kind` | `'rings' \| 'asteroids'` | Exclusive corridor type; strictly alternates across adjacent spans. |
| `t0, t1` | `number` | Span bounds strictly `>= introPhysicalStartS` and `<= musicEndS - outroPad`, outside `[cometLo, cometHi]`. |
| `bufferBeforeS, bufferAfterS` | `number` | Adjacent open-sky buffer durations (`>= 10.5 s` between adjacent spans on `>= 50 s` tracks; `>= 2.5 s` on `< 50 s` tracks). |
| `thermalRegime` | `'cool' \| 'warm' \| 'hot'` | Classified from mean `starHeat` inside `[t0, t1]`. |

### `RollEvent` (Schema Unchanged, v9 Cadence Constants)
| Constant | Value | Meaning |
|----------|-------|---------|
| `CORKSCREW_MIN_DURATION_S` | `8.0` | Minimum duration for a single `360°` revolution. |
| `CORKSCREW_MAX_REVOLUTIONS` | `2` | Maximum consecutive `360°` revolutions in any single `corkscrew-360` event (`1` nominal, `2` at extreme peaks). |
| `CORKSCREW_BREATHER_MIN_S` | `8.0` | Minimum banking breather gap between consecutive `corkscrew-360` bursts inside an extended climax. |
| `CORKSCREW_BREATHER_MAX_S` | `12.0` | Maximum banking breather gap between consecutive `corkscrew-360` bursts inside an extended climax. |

### Validation Invariants
- Every primary post-intro climax span (`>= 2.0 s` runway outside `[cometLo, cometHi]`) overlaps at least one active `CorridorZoneSpan` (`rings` or `asteroids`) rather than falling wholly inside `CORRIDOR_ZONE.open`.
- On any track with `>= 2` energetic/climax windows (`overlapsClimax || meanHeat >= 0.48`), parity selection guarantees both `>= 1` energetic/hot `'rings'` span and `>= 1` energetic/hot `'asteroids'` span.
- Every `corkscrew-360` event satisfies `1 <= ev.magnitude <= 2`, `ev.t1 - ev.t0 >= 8.0 * ev.magnitude`, and `|sin(poseAt(ev.t1).roll)| < 0.02`.
- When an extended climax (`>= 20 s`) produces `>= 2` `corkscrew-360` bursts, consecutive bursts are separated by `8.0–12.0 s` containing a dramatic `'bank'` event (`±35°–50°`, capped to `<= 57°/s`, `<= 57°/s²`).

---

## 5. Architectural & Opening-Clearance Segment Rules (`geometry.ts`)

No breaking changes to `SolarLoomSegment` or `SolarLoomFarSegment` transferable TypedArray layouts (depth `<= 1` preserved for zero-copy Worker transfer).

### Updated Pure Generation Rules
1. **Conduits (`G3c`, `emitSpiresForRange`)**:
   - Height range: `SPIRE_MIN_HEIGHT = 650.0 m`, `SPIRE_MAX_HEIGHT = 1200.0 m`.
   - Open-buffer (`CORRIDOR_ZONE.open`) sparsity: `0.45` retention with lateral offset `>= 95.0 m`.
   - Star angular clearance: candidate conduit sightline from `ds` and `max(0, ds - 100)` must maintain `>= 14°` horizontal angular clearance from `starDirectionAt(worldSeed)` (prefers opposite lateral side if blocked; skips if both sides intersect the solar cone).
   - Shared identically between near (`120 m`) and far (`360 m`) segments for bit-exact near↔far parity (`INV-03`).
2. **Ice Crystal Shards (`G4b`, `buildSolarLoomSegment`)**:
   - Silent tracks emit `0` crystals (`crystals.count === 0`).
   - Non-silent tracks skip every crystal slot with `ts < analysis.introPhysicalStartS`, guaranteeing `0` crystals across `[0, introClearS]` (`[0, 20.0 s]` on `>= 50 s` tracks).
3. **Scenario Identity (`logic.ts`)**:
   - `solarLoomLogic.version = 9`
   - `solarLoomLogic.stableSongSeed = true` (ADR 0013: `createScenarioSeed` produces bit-exact same `Seed` as `v8`, keeping `starDirectionAt(seed)` and exclusive production landmark choice in `selectMacroEvents()` unchanged).
