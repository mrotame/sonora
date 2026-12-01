# Phase 1 Data Model: The Solar Loom (`solar-loom` v1)

**Feature**: `002-solar-loom-scenario` | **Date**: 2026-11-30 | **Plan**: [plan.md](plan.md)

---

## 1. Core Shared Types (Backward-Compatible Extensions)

Defined in `src/scenarios/types.ts` and `src/audio/intelligence/timeline.ts`:

```ts
/** Pure, Three.js-free 3D orbital frame along a scenario path at time t. */
export interface PathPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Unit forward tangent vector along travel direction. */
  readonly fx: number;
  readonly fy: number;
  readonly fz: number;
  /** Unit local up vector (Bishop Frame parallel transport + axial roll applied). */
  readonly ux: number;
  readonly uy: number;
  readonly uz: number;
  /** Applied axial roll angle in radians (continuous, 0 mod 2π when level). */
  readonly roll: number;
}

/** Optional read-only scene initialization context for global celestial/sky systems. */
export interface ScenarioSceneContext {
  readonly timeline: Timeline;
  readonly worldSeed: Seed;
  readonly path?: TrackPath;
}
```

* `TrackPath` adds optional `poseAt?(t: number): PathPose;`.
* `ScenarioScene` adds optional `attach?(ctx: ScenarioSceneContext): void;`.
* `TimelineData` adds optional `readonly peakEnergyRms?: number;` (the unnormalized 98th-percentile RMS energy `ref` already computed before per-track normalization in `analyzeTrack`; omitted safely in legacy synthetic tests with graceful fallback).

---

## 2. Scenario Pre-Analysis State (`WeakMap<Timeline>`)

Computed once per `(timeline, worldSeed)` in `src/scenarios/solar-loom/analysis.ts` and cached via `WeakMap<Timeline, Map<string, SolarLoomAnalysis>>` (keyed by hex/string worldSeed so distinct seeds never collide):

```ts
export type MacroEventKind = 'asteroid-belt' | 'kerr-black-hole' | 'ionic-comet' | 'nebula-rift';

export interface MacroEventPlacement {
  readonly kind: MacroEventKind;
  readonly score: number;
  /** Anchor track time (s) of peak framing. */
  readonly anchorTimeS: number;
  /** Active time window [startS, endS] for visibility/presence. */
  readonly startS: number;
  readonly endS: number;
  /** Deterministic lateral/vertical bearing parameters derived from worldSeed. */
  readonly azimuthOffsetRad: number;
  readonly elevationOffsetRad: number;
}

export interface RollEvent {
  readonly t0: number;
  readonly t1: number;
  /** Full 360° corkscrew if duration >= 8.0 s; symmetric bank otherwise. */
  readonly kind: 'corkscrew-360' | 'bank';
  /** +1 or -1 deterministic spin/bank direction. */
  readonly sign: 1 | -1;
  /** Integer revolutions (for corkscrew-360) or peak angle in rad (for bank). */
  readonly magnitude: number;
}

export interface SolarLoomAnalysis {
  readonly rate: number;
  readonly durationS: number;
  readonly musicEndS: number;
  readonly isSilent: boolean;
  readonly isCalmEnding: boolean;

  /** Global real-intensity & acoustic parameters (M10, M11). */
  readonly peakEnergyRms: number;       // >= 0 unnormalized 98th-percentile RMS (0 when silent)
  readonly intensityCeiling: number;    // [0..1] track-wide cap on starHeat (0 when silent)
  readonly percussiveIndex: number;     // [0..1]
  readonly macroEvents: readonly MacroEventPlacement[]; // length 0 (silent) or 2

  /** 100 Hz precomputed stateless curves (M1–M5, M9, R5). */
  readonly section: Float32Array;       // blur2(1.5 s) + meanCenteredNormalize [0..1]
  readonly mood: Float32Array;          // blur2(12.0 s) macro emotional drift [0..1]
  readonly valley: Float32Array;        // valleyAndBuildupCurves [0..1]
  readonly buildup: Float32Array;       // valleyAndBuildupCurves [0..1]
  readonly starHeat: Float32Array;      // blur2(1.8 s) continuous Blue (0) -> Gold (0.5) -> Vivid Red Giant (0.88..1) strictly <= intensityCeiling
  readonly fluxEnvelope: Float32Array;  // precomputed causal decay τ = 0.15 s over flux [0..1]
  /** 0 = pure Quantum Ribbon (G2), 1 = pure Induction Rings (G3), smooth 2.0 s crossfade. */
  readonly ringMode: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
  readonly rollEvents: readonly RollEvent[];
}
```

### Global Intensity & Classification Rules
* **Real Track Intensity Ceiling (`M10`) & Continuous `starHeat` Gradient (`R5`)**:
  * Unnormalized `peakEnergyRms = timeline.data.peakEnergyRms ?? (isSilent ? 0 : 0.22)` (fallback `0.22` when omitted in legacy synthetic tests).
  * Track ceiling: if `isSilent`, `intensityCeiling = 0`; otherwise `intensityCeiling = clamp(smoothstep(0.06, 0.34, peakEnergyRms) * (0.80 + 0.20 * percussiveIndex), 0.15, 1.0)` (thresholds `PROPOSED`, calibrated on reference track during Look-Dev).
  * Per-frame local heat is strictly bounded to `[0, 1]` **before** applying the track ceiling so `starHeat` can never leak above `intensityCeiling`:
    `localHeat[i] = clamp(0.55 * section[i] + 0.30 * mood[i] + 0.25 * climaxMask[i] - 0.30 * valley[i], 0, 1)`,
    `rawHeat[i] = localHeat[i] * intensityCeiling`, then smoothed with zero-lag `blur2(1.8 s)` → `starHeat[i] ∈ [0, intensityCeiling]`.
  * Continuous gradient palette from `starHeat(t)` (zero discrete switches; stops `PROPOSED` for Look-Dev calibration):
    * `0.00 → 0.35`: **Serene Luminous Blue** (`#4DA8FF` / `#9EE4FF` core & cool azure corona) — calm/silent/soft ambient tracks remain here and never turn red.
    * `0.35 → 0.65`: **Warm Ivory → Radiant Golden-Amber** (`#FFE7B3` → `#FFB338`) — medium-energy tracks glide smoothly into warm gold without forcing red.
    * `0.65 → 0.88` (full vivid crimson saturation across `0.88 → 1.00`): **Vivid, Blazing Crimson Red Giant** (`#FF4518` → `#FF1A1A` saturated crimson-scarlet core & fiery red-orange corona) — reached smoothly only during genuinely high-intensity climaxes.
* **Percussive Index (`M11`)**: `clamp(quantile(activeFlux, 0.90) / (quantile(activeEnergy, 0.50) + 0.15), 0, 1)`.
* **Macro-Event Scores (`R12`, silent → `[]`)**:
  1. `asteroid-belt`: `0.70 * percussiveIndex + 0.30 * meanActiveFlux + tieBreak(0)` (anchored near highest energy block in `[0.15, 0.55] * musicEndS`).
  2. `kerr-black-hole`: `0.60 * quantile(activeBass, 0.85) + 0.40 * meanActiveEnergy + tieBreak(1)` (anchored to longest/strongest `climaxSpan` or `0.68 * musicEndS`).
  3. `ionic-comet`: `0.65 * clamp(q95Energy - q15Energy, 0, 1) + 0.35 * maxBuildup + tieBreak(2)` (anchored to peak `buildup` transition).
  4. `nebula-rift`: `0.60 * (1 - percussiveIndex) + 0.40 * meanValley + tieBreak(3)` (spans `[0, musicEndS]` with peak intensity in valleys/cruises).
  * `tieBreak(k) = (rand(deriveSeed(worldSeed, 'macro-tie'), k) - 0.5) * 0.06`. Select top 2 descending.
* **Calm vs. Intense Ending (`M13`)**: Compare mean `section` in `[musicEndS - 10, musicEndS]` against track median (`0.5`): `isCalmEnding = tailMean < 0.42`.
* **Hybrid Mode Schedule (`R7`)**: Hysteresis threshold on `0.55 * section + 0.45 * percussiveIndex`: enter Rings (`1`) when `>= 0.58`, return to Ribbon (`0`) when `<= 0.42`, minimum dwell `12.0 s` per state, forced to Ribbon (`0`) in silence and during the final `6.0 s` before `musicEndS` + epilogue; smoothed with symmetric `blur2(1.0 s)` for a clean `~2.0 s` geometric overlap crossfade.

---

## 3. Isolated Visual Parameters (`SolarLoomParams`)

Ordered strictly `G1..G8` for symmetric isolation across `logic.ts` (`interpret`) and `scene.ts`:

```ts
export interface SolarLoomParams {
  // G1 — Living Star (micro outer corona & coronal loom arcs only; core size/color is baked in analysis)
  readonly starCoronaPulse: number;     // [0..1] subtle ±3% outer corona elasticity from M6 (bass)
  readonly starArcWave: number;         // [0..1] coronal loom arc ripple from M7 (mid)

  // G2 — Quantum Ribbon (micro warp filaments only)
  readonly ribbonFilamentWave: number;  // [0..1] harmonic warp filament flow from M7 (mid)
  readonly ribbonGuideSpark: number;    // [0..1] subtle live edge shimmer from M9 (flux)

  // G3 — Induction Rings (micro accent driver; stateless decay comes from baked analysis.fluxEnvelope(t))
  readonly ringMicroAccent: number;     // [0..1] instant transient sharpness from M9 (flux)

  // G4 — Crystalline Asteroid Belt (specular glint response)
  readonly asteroidRimBoost: number;    // [0..1] subtle rim contrast from M1/energy

  // G5 — Kerr Black Hole (relativistic accretion shimmer)
  readonly blackHoleDiskEnergy: number; // [0..1] subtle disk plasma turbulence boost from M6 (bass)

  // G6 — Ionic Comet (tail ionization glow)
  readonly cometTailGlow: number;       // [0..1] plasma tail brightness modulation from M7 (mid)

  // G7 — Foreground Dust & Ice Crystals
  readonly dustSparkle: number;         // [0..1] crystalline Fresnel twinkle from M8 (high)

  // G8 — 360° Cosmic Dome & Nebula Rift (micro-invariant; macro clarity/thermal baked in analysis)
  readonly domeAmbientLift: number;     // [0..0.12] gentle bounded ambient breath (never strobes)
}
```

> **Statelessness Guarantee**: `interpret(features, seed)` is a pure function of single-frame `Features` and `seed`. All Meso/Macro curves (`section`, `mood`, `valley`, `buildup`, `starHeat`, `climaxSpans`, `fluxEnvelope`, `ringMode`, `macroEvents`) are precomputed once on `Timeline` and sampled statelessly by `trackTime` inside `scene.update()` via `attach(ctx)`.

---

## 4. Segment Descriptor (`SolarLoomSegment`)

Produced in the Web Worker by `generateSegment(input)` (all typed arrays transferable at depth `<= 1` matching `world.worker.ts` `transferablesOf`):

```ts
export interface SolarLoomSegment {
  readonly index: number;
  readonly startDistance: number;
  readonly length: number;

  /** G2 — Quantum Ribbon continuous 5-facet extruded mesh (transferable). */
  readonly ribbon: {
    /** Stride 8: [px, py, pz, nx, ny, nz, u, v] per vertex (<= 4,200 verts/segment). */
    readonly vertices: Float32Array;
    /** Per-vertex Ribbon visibility alpha (1 - ringMode) for smooth 2.0 s crossfade. */
    readonly modeAlpha: Float32Array;
    /** Triangle indices. */
    readonly indices: Uint16Array;
  };

  /** G3 — Induction Ring transforms owned by d ∈ [startDistance, startDistance + length). */
  readonly rings: {
    /** Stride 16: column-major 4x4 world matrix per ring instance. */
    readonly matrices: Float32Array;
    /** Per-ring mode opacity (ringMode at ring distance) + seed phase (stride 2). */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G4 — Crystalline Asteroid transforms owned by d ∈ [startDistance, startDistance + length). */
  readonly asteroids: {
    /** Stride 16: column-major 4x4 world matrix (diameter 2.5..26 m, center offset >= 10 m + shardRadius so surface stays >= 10 m clear of spline). */
    readonly matrices: Float32Array;
    /** Stride 4: [spinAxisX, spinAxisY, spinAxisZ, spinSpeedRadS] for stateless GPU tumble. */
    readonly spin: Float32Array;
    readonly count: number;
  };
}
```

---

## 5. Named Sub-Seed Hierarchy (`src/world/identity/seed.ts`)

Every random decision uses `deriveSeed`, `createRng`, `rand`, or `rand2` — zero `Math.random()`:

| Sub-Seed Path | Purpose |
| :--- | :--- |
| `deriveSeed(worldSeed, 'macro-tie')` | Deterministic `±0.03` tie-breaker between close macro-event scores and orbital bearing offsets |
| `deriveSeed(worldSeed, 'path-nodes')` | Selection of left/right sign and harmonic variation among the 12 directional spline vectors |
| `deriveSeed(worldSeed, 'path-roll')` | Deterministic `+1 / -1` roll/bank handedness per `climaxSpan` |
| `deriveSeed(worldSeed, 'star-orbit')` | Fixed deep-space oblique star bearing within `[8°, 14°]` off `-Z` (never tracks camera; `path.ts` guarantees `>= 70%` of track duration stays within `<= 42°`) |
| `deriveSeed(worldSeed, 'sky-dome')` | 360° nebula domain-warp salt and procedural constellation starfield seed (`G8`) |
| `deriveSeed(worldSeed, 'dust-field')` | Static world-space coordinates and phase seeds for `2,048` crystals (`G7`) |
| `deriveSeed(worldSeed, 'segment', index)` | Passed by Worker as `input.seed`; used for per-segment ring phase and asteroid distribution |
| `deriveSeed(input.seed, 'asteroids')` | Individual asteroid shard radial angle, clearance offset (`>= 10 m`), scale, and spin axis |

---

## 6. Definitive Technical Music-to-World Matrix (`R1`–`R14`)

| Rule | Driver | Modulator | Target | Concrete Formula / Curve | Bounds (Neutral / Min / Max) | Silence Fallback |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`R1`** | `M1` (`section`) | `M3` (`valley`) | Camera `speed` | `v = exp(lerp(ln(16.67), ln(66.67), clamp(section - 0.25*valley, 0, 1)))` (`blur2 1.5 s`, zero-lag) | `33.33 / 16.67 / 66.67 m/s` (`120 / 60 / 240 km/h`) | `16.67 m/s` (`60 km/h`) |
| **`R2`** | `M1` | `M4` / `M5` | 3D Spline (`path.ts`) | 12 directional vectors sampled every `80–120 m` (`48–64 m` if `< 25 s`), $C^2$ smoothed; calm/valley/buildup → positive pitch (`+12°..+24°`), drop/climax → negative pitch (`-12°..-24°`); corridor clamp `yaw ∈ [-28°, +28°]`, `pitch ∈ [-24°, +24°]`; iterative angular filter enforcing `ω_turn <= 15°/s`, `α_turn <= 25°/s²`; visibility safeguard gently attenuates opposite-side curve amplitude only if fixed-star share (`acos(dot(F, starDir)) <= 42°`) drops below `70%` | Gentle arc / Straight level / Slingshot dive | Straight `-Z`, `y = 0`, `slope = 0` |
| **`R3`** | `M5` (`climaxSpans`) | `M1` | Axial `roll` | If `D = t1 - t0 >= 8.0 s`: `k = max(1, floor(D / 8.0))`, trapezoidal velocity profile (`1.5 s` smoothstep ramp in/out) spinning `sign * k * 2π` (`ω_roll <= 55.4°/s`, `α_roll <= 55.4°/s²`). If `D < 8.0 s`: symmetric raised-cosine bank `sign * A * 0.5 * (1 - cos(2π·u))` with amplitude capped by `A = min(lerp(35°, 55°, peakSection), 57°·D/π, 57°·D²/(2π²))` guaranteeing `ω_roll <= 60°/s` and `α_roll <= 60°/s²` across all `D >= 3.5 s` | `0° / -55° / k·360°` | `0°` |
| **`R4`** | `M1` | `M3` / `M5` | `fovAt(t)` | `clamp(70 - 8 * valley + 8 * buildup + 18 * climaxMask * section, 62, 88)`, smoothed with `blur2(1.2 s)` | `70° / 62° / 88°` | `70°` |
| **`R5`** | `M10` (`peakEnergyRms`) | `M1` / `M2` (`mood`) | `G1` + Global Light | Smooth `blur2(1.8 s)` emotional intensity curve `starHeat(t) ∈ [0, intensityCeiling]` (local heat clamped `[0, 1]` before ceiling): continuous color gradient **Luminous Blue** (`0.0–0.35`) → **Golden-Amber** (`0.35–0.65`) → **Vivid Crimson Red Giant** (`0.65–1.0`, full vivid crimson by `0.88`); calm/medium tracks stay below red; zero abrupt switches | Blue / Gold / Vivid Red Giant | `0.0` (Serene Blue) |
| **`R6`** | `M1` | `M6` (`bass`) | `G1` angular radius | Base baked `10.5° * (1 - 0.20*valley + 0.40*climaxMask*section)`; outer corona adds `±3% * sigmoidResponse(bass, 5.0)` (photosphere never flickers) | `10.5° / 8.4° / 14.7°` | `8.4°` |
| **`R7`** | `M11` | `M1` | `G2` / `G3` | Hysteresis `>= 0.58` Rings / `<= 0.42` Ribbon, `minDwell = 12 s`, `blur2(1.0 s)` overlap (`~2.0 s`), forced Ribbon in silence & last `6 s` | Ribbon ↔ Rings (`modeAlpha` / `ringMode`) | `0` (Ribbon only) |
| **`R8`** | `M9` (`fluxEnvelope`) | — | `G3` grooves + `G2` guides | Precomputed causal envelope `env[i] = max(flux[i], env[i-1] * exp(-dt / 0.15))` on `Timeline`; `glow = 0.10 + 0.90 * sigmoidResponse(env(t), 5.5)` (100% stateless!) | `0.15 / 0.10 / 1.0` HDR boost | `0.10` |
| **`R9`** | `M7` (`mid`) | `M1` | `G2` filaments + `G1` arcs | `0.10 + 0.75 * sigmoidResponse(mid, 4.0) * (0.5 + 0.5 * section)` | `0.25 / 0.10 / 0.85` | `0.10` |
| **`R10`** | `M8` (`high`) | — | `G7` dust | `0.12 + 0.88 * sigmoidResponse(high, 4.5)` Fresnel sparkle & size boost | `0.30 / 0.12 / 1.0` | `0.12` |
| **`R11`** | `M3` (`valley`) | `M12` (`slope`) | `G8` + `G1` corona | Starfield clarity `smoothstep(0, 1, valley)`; thermal saturation bias `clamp(-slope * 1.4, -0.25, +0.25)` (climb cools, dive warms) | `0.50 / 0.0 / 1.0` | `0.80` serene clarity |
| **`R12`** | `M11` | `M10` / `M6` | `G4/G5/G6/G8` | Deterministic top-2 score selection in `analysis.ts` | `2 / 0 / 2` active macro-events | `0` (base `G8` only) |
| **`R13`** | `M13` | — | All | Epilogue `u = smoothstep(0, 5, t - musicEndS)`: `speed → 10 m/s`, `roll → 0`, `slope → 0`, `fov → 70°`, `ringMode → 0`. Calm ending pre-levels `4 s` before `musicEndS`. | Level `36 km/h` | Level `36 km/h` |
| **`R14`** | `M14` (`trackTime`) | — | `G1/G4/G5/G6/G7/G8` | Pure linear functions of `trackTime` in shaders (convection, tumble, accretion spin, comet wind, dust drift, galactic rotation) | Continuous | Active in silence |
