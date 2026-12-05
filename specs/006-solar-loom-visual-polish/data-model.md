# Phase 1 Data Model: The Solar Loom v6

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md) | **Date**: 2026-12-03

All data structures below are pure, immutable (after creation), Worker- and Node-safe, and strictly isolated inside `src/scenarios/solar-loom/`. Zero persistent storage is introduced; per-`Timeline` analysis results remain WeakMap-memoized in ephemeral memory.

---

## 1. `SolarLoomBeatGrid` & `FloatingRingBeatState` (`src/scenarios/solar-loom/beats.ts` — NEW)

Scenario-isolated beat-tracking representation derived solely from the shared `Timeline`'s 100 Hz `flux`, `bass`, and `energy` tracks.

### `SolarLoomBeatGrid`
| Field | Type | Constraints / Invariants |
| --- | --- | --- |
| `beats` | `Float64Array` | Strictly increasing beat timestamps (seconds), `beats[i] > beats[i - 1]`; empty (`length === 0`) on silent or beatless tracks; zero entries in frames where `energy <= SILENCE_LEVEL`. |
| `strengths` | `Float32Array` | Normalized per-beat onset intensity `[0..1]`, `strengths.length === beats.length`. |
| `bpm` | `number` | Estimated global tempo in `[60..180]`, or `0` when silent / no reliable pulse detected. |
| `periodS` | `number` | Nominal inter-beat period `60 / bpm` (seconds), or `0` when `bpm === 0`. |
| `confidence` | `number` | Normalized autocorrelation rhythmic reliability `[0..1]`; `< 0.12` triggers smooth beatless ambient fallback. |

### `FloatingRingBeatState` (Stateless Per-Timestamp Evaluation)
| Field | Type | Constraints / Invariants |
| --- | --- | --- |
| `pulse` | `number` | `[0..1]`: crisp `18 ms` attack + exponential decay (`tau = clamp(period * 0.36, 0.09, 0.32)`) on active beats; smoothly crossfades (`0.45 s`) to organic low-frequency swell (`<= 0.42`) when beatless (`gap > 1.6 s` or `confidence < 0.12`); strictly `0` on silent tracks. |
| `ageS` | `number` | `>= 0`: seconds elapsed since latest beat `tPrev <= trackTime` (drives standing-wave rim vibration phase in `TORUS_VERT`), or continuous `trackTime` scaled cleanly during organic fallback; strictly `0` on silent tracks. |
| `usingFallback` | `boolean` | `true` when operating in beatless ambient fallback mode; `false` when locked to detected beats or silent. |

**Validation & Statelessness Rules:**
- Calling `evaluateFloatingRingBeat(grid, t, fallbackDrive, isSilent)` in any arbitrary order (`t = 90 → 12 → 90`) returns bit-identical values.
- `SolarLoomAnalysis` embeds `readonly beats: SolarLoomBeatGrid` (computed once per `Timeline` via `WeakMap` memoization inside `src/scenarios/solar-loom/beats.ts`).

---

## 2. `BackgroundGalaxySpec` & `ResolvedGalaxyState` (`src/scenarios/solar-loom/analysis.ts` — UPDATED)

Represents each background spiral galaxy in the chronological staggered sky roster (`FR-001`–`FR-004`).

### `BackgroundGalaxySpec` (v6 Extensions)
| Field | Type | Role / Invariants |
| --- | --- | --- |
| `id` | `number` | Unique monotonic integer ID (`0, 1, 2, ...`). |
| `lane` | `0 \| 1 \| 2 \| 3` | Depth/size lane assignment for tier diversity. |
| `cycle` | `number` | Generation ordinal within the roster. |
| `quadrant` | `0 \| 1 \| 2 \| 3` | Assigned sky quadrant (`0=UL, 1=UR, 2=ML, 3=MR`). |
| `tier` | `'small' \| 'small-plus' \| 'medium' \| 'large'` | Guarantees continuous scale diversity (`>= 1` medium `+30%`, `>= 1` large `+60%` active across the journey). |
| `startS` | `number` | Birth timestamp (seconds); negative for pre-staged `t = 0` staggered initial galaxies so `3–4` are already visible at `t = 0`. |
| `offScreenS` | `number` | **NEW (v6)**: Exact deterministic timestamp (seconds) after which `isGalaxyInsideScreen(..., exitAspect = 1.90)` remains `false` continuously along the actual `path.poseAt(t)` and `path.fovAt(t)`. |
| `endS` | `number` | Strictly `>= offScreenS + fadeOutS`, guaranteeing fade-out begins ONLY after the galaxy has completely exited the viewing frame (`FR-004`). |
| `fadeInS` | `number` | Smooth emergence fade duration (`1.6–2.8 s`). |
| `fadeOutS` | `number` | Post-exit retirement fade (`~0.8 s`, occurring strictly off-screen). |
| `anchorFwd{X,Y,Z}`, `anchorRight{X,Y,Z}`, `anchorUp{X,Y,Z}` | `number` | Orthonormal fixed celestial anchor frame for the galaxy's trajectory. |
| `vx`, `vy` | `number` | Fixed lateral/vertical celestial offsets in anchor space. |
| `zFar` | `number` | Starting virtual depth (`3.4..4.3` — genuinely distant & smaller at birth). |
| `zExit` | `number` | Terminal virtual depth (`<= 0.0`, down to `-0.8` so the galaxy glides completely past screen edges even at `139°` climax FOV). |
| `virtualRadius` | `number` | Virtual physical disk radius determining `apparentRadiusRad(t) = min(28°, atan2(virtualRadius, dist3D(t)))`. |
| `cruiseRadiusRad` | `number` | Reference mid-journey angular radius (`>= 7.5°` small, `>= 9.75°` medium, `>= 12.0°` large). |
| `tiltRad` | `number` | 3D oblique inclination strictly in `[18°, 45°]`. |
| `orientationRad`, `armCount`, `spinDirection`, `paletteVariant`, `seedPhase` | `number` / `2 \| 3` / `-1 \| 1` | Seeded visual identity (preserved from v5). |

### `ResolvedGalaxyState` (Stateless Per-Timestamp Evaluation)
| Field | Type | Constraints / Invariants |
| --- | --- | --- |
| `spec` | `BackgroundGalaxySpec` | Reference to the underlying deterministic galaxy spec. |
| `visible` | `boolean` | `visibility > 0.005`; strictly `true` throughout on-screen approach after initial emergence. |
| `visibility` | `number` | `[0..1]`; equals `fadeIn * fadeOut` where `fadeOut === 1.0` for every timestamp `t <= spec.offScreenS` (`0` on-screen fade-outs). |
| `progress` | `number` | Normalized progression `[0..1]` along `[spec.startS, spec.endS]`. |
| `dirX`, `dirY`, `dirZ` | `number` | Unit-length celestial sky direction vector (`Math.hypot(dirX, dirY, dirZ) === 1`). |
| `apparentRadiusRad` | `number` | Apparent angular radius in radians, `min(28°, atan2(virtualRadius, dist3D))`; drives `uGalRadiusRad` size-scaled luminance in `GALAXY_FRAG`. |

### State Transitions (Galaxy Lifecycle)
```text
[Not Yet Born: t < startS]
    │  visible = false, visibility = 0
    ▼
[Emerging Distant: startS <= t < startS + fadeInS]
    │  far away (small apparentRadiusRad, subdued luminance via sizeFactor)
    │  fadeIn ramps 0 -> 1; strictly separated >= 1.4*(rA+rB)+6° from all active peers
    ▼
[Active On-Screen Approach: startS + fadeInS <= t < offScreenS]
    │  visibility === 1.0 (NEVER fades out while any part is inside viewing frame!)
    │  smoothly approaches from distant/small -> closer/large toward outer edges
    │  luminance scales smoothly upward with apparentRadiusRad
    ▼
[Off-Screen Exit & Retirement: offScreenS <= t <= endS]
    │  100% outside exit viewing frame (aspect 1.90 + full 1.15x apparentRadiusRad margin)
    │  fadeOut ramps 1 -> 0 strictly off-screen; pool slot released for next distant galaxy
    ▼
[Retired: t > endS]
```

**Global Roster Invariants (`INV-12`):**
1. At every timestamp `t ∈ [0, durationS]`, every pair of simultaneously active galaxies `(A, B)` satisfies:
   $$\theta(\hat{d}_A(t), \hat{d}_B(t)) \ge 1.4 \cdot (r_A(t) + r_B(t)) + 6^\circ$$
   in addition to `>= 24°` from the living star and `>= 28°` from any active black hole approach direction.
2. At every timestamp `t ∈ [0, durationS]`, `3 <= onScreenCount <= 4` (and total active including off-screen tail `<= GALAXY_POOL_SIZE = 8`).
3. At every timestamp where `isGalaxyInsideScreen(dir, r, pose, fov, 1.90)` is `true`, `fadeOut === 1.0` (`0` premature on-screen fade-outs).

---

## 3. `FloatingTorusPlacement` & `SolarLoomSegment.obsidianTori` (`src/scenarios/solar-loom/geometry.ts` — UPDATED)

Span-owned deterministic placements for the smaller floating off-track rings (`FR-008`, `FR-009`, `FR-010`).

### `FloatingTorusPlacement` (Internal Pure Planning Struct)
| Field | Type | Constraints / Invariants |
| --- | --- | --- |
| `spanIndex` | `number` | Index into `analysis.corridorZoneSpans` where `span.kind === 'rings'`. |
| `ordinal` | `number` | Ring index inside the span (`0 .. count - 1`, where `count >= 10`, nominally `12..16`). |
| `originDistance` | `number` | Arc-length coordinate along `TrackPath` strictly inside `[d0, d1]` of the `rings` span; used for segment origin-point ownership (`originDistance ∈ [startDistance, endDistance)`). |
| `wx`, `wy`, `wz` | `number` | World-space center coordinate offset off the highway (`rCenter >= 22.0 + outerR`, pushed to `>= 26.0 + outerR` near mega-ring portals). |
| `majorR` | `number` | Major radius in `[3.6..7.8 m]` (`outerR = majorR * 1.28`). |
| `rotA`, `rotB` | `number` | Seeded 3D tilt orientation angles. |
| `spinSpeed` | `number` | Slow ambient rotation speed (`0.08..0.24 rad/s`). |
| `seedPhase` | `number` | `[0..1]` per-instance phase offset for standing-wave rim harmonics and ambient spin. |

### `SolarLoomSegment.obsidianTori` (Unchanged Depth-1 Transferable Layout!)
| Field | Type | Stride / Notes |
| --- | --- | --- |
| `matrices` | `Float32Array` | Stride `16` (`count × 16`): column-major world transform matrices. |
| `meta` | `Float32Array` | Stride `2` (`count × 2`): `[spinSpeed, seedPhase]`. |
| `count` | `number` | Instance count in this `120 m` near segment (`0` on silent tracks and strictly `0` in `ZONE_ASTEROIDS`). |

**Placement Validation Rules (`INV-11`):**
- Every `span` in `analysis.corridorZoneSpans` with `span.kind === 'rings'` emits `>= 10` floating off-track rings (`12–16` nominal; `>= 10` guaranteed even on slow `60 km/h`, cool, hot/climax, or `< 30 s` tracks).
- Pairwise center distance between floating rings in the same span `>= 1.35 * (outerR_A + outerR_B) + 4.0 m`.
- Minimum surface clearance from the orbital highway spline at peak `FLOATING_TORUS_PEAK_EXPANSION = 1.18` (`+18%` combined bound: `+12%` radial expansion + `<= +5.9%` rim vibration) `>= 10.0 m` (`>= 8.0 m` from camera eye, strictly honoring `>= 6.0 m` safety cylinder).
- `SolarLoomSegment.megaRings` (track-encircling portals) keeps its exact v5 structure and `3–5` rings per portal untouched.
- Transferable buffer depth remains `<= 1` (`Float32Array` / `Uint16Array` only).

---

## 4. Free Solar-Bounded Orbital Route Tables (`src/scenarios/solar-loom/path.ts` — UPDATED)

Internal 50 Hz deterministic tables backing `TrackPath` (`distanceAt`, `timeAt`, `heightAt`, `slopeAt`, `fovAt`, `poseAt`).

| Table / Constant | Type / Value | v6 Update & Invariant |
| --- | --- | --- |
| `MAX_YAW_RAD` | `80 * DEG` | Lifted from `58°` so high-FOV sweeps use the full reference frame (`<= 80°` prevents gimbal singularity). |
| `MAX_PITCH_RAD` | `72 * DEG` | Lifted from `36°` so high-FOV climbs & dives reach steep vertical angles (`<= 72°` prevents polar singularity). |
| `MAX_TURN_RATE_DEG_S` | `20` | Approved maximum turning rate (`20°/s`, `FR-014`). |
| `MAX_TURN_ACCEL_DEG_S2` | `35` | Approved maximum turning acceleration (`35°/s²`, `FR-014`). |
| `MAX_TURN_OMEGA` | `19.0 * DEG` | Internal safety margin under `MAX_TURN_RATE_DEG_S` (`FR-014`). |
| `MAX_TURN_ALPHA` | `32.5 * DEG` | Internal safety margin under `MAX_TURN_ACCEL_DEG_S2` (`FR-014`). |
| `SOLAR_LOOM_STAR_REF_ASPECT` | `1.58` | Preserved balanced `16:10` / `3:2` reference viewing ratio (`FR-013`). |
| `SOLAR_LOOM_STAR_NDC_LIMIT` | `0.96` | Safeguard ceiling ensuring `>= 50%` living star visibility (`|ndcX|, |ndcY| <= 0.98`, `halfVisible === true` on `100%` of timestamps). |
| `SOLAR_LOOM_FOV` | `{ min: 62, neutral: 70, max: 139 }` | Preserved wide dynamic wave FOV range. |
| Roll bounds | `ω_roll <= 60°/s`, `α_roll <= 60°/s²` | Preserved across banked turns and `360°` corkscrews. |

### `StarReferenceProjection` (Framing Safeguard Projection)
| Field | Type | Constraints / Invariants |
| --- | --- | --- |
| `dotForward` | `number` | Strictly `> 0` across `100%` of timestamps (living star always in front of viewer). |
| `ndcX` | `number` | Horizontal reference NDC (`1.58` aspect); `|ndcX| <= 0.98` across `100%` of timestamps. |
| `ndcY` | `number` | Vertical reference NDC; `|ndcY| <= 0.98` across `100%` of timestamps. |
| `halfVisible` | `boolean` | `dotForward > 0 && |ndcX| <= 1.0 && |ndcY| <= 1.0`; strictly `true` across `100%` of timestamps (`FR-013`). |

---

## 5. Asteroid Surface Metadata & Uniform Contracts (`src/scenarios/solar-loom/geometry.ts`, `shaders.ts` — PRESERVED GEOMETRY, UPDATED SHADING)

- `SolarLoomSegment.asteroids` (`matrices`, `spin`, `meta: [seedOff, variantRoll, mineralTint, crackFreq]`, `count`) and `SolarLoomFarSegment.asteroids` keep their **exact** v5 TypedArray schemas, `[1.8..32.0 m]` diameters, `ASTEROID_SLOT_SPACING = 6.0`, and `buildCraggyAsteroidGeometry()` geometry untouched (`FR-007`).
- Shading updates live purely inside `ASTEROID_FRAG` (both `< 380 m` and `>= 380 m` LOD branches) and `FAR_ASTEROID_FRAG` (`FR-005`, `FR-006`).
- `solarLoomLogic.version` advances `5 → 6` (`FR-015`).
