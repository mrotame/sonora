# Phase 1 Data Model: The Solar Loom (`solar-loom` v2 Overhaul)

**Feature**: `003-solar-loom-visual-overhaul` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

All generation structures below live in pure, Worker- and Node-safe TypeScript modules (`analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`, `noiseVolume.ts`) with zero Three.js or DOM imports. All segment arrays stay at nesting depth `<= 1` so `world.worker.ts`'s `transferablesOf()` automatically transfers every `ArrayBuffer` zero-copy to the main thread.

---

## 1. Deterministic Sub-Seed Paths (`version: 2`)

Derived exclusively via `deriveSeed(worldSeed, ...)` and stateless `rand(seed, index)` from `src/world/identity/seed.ts` (zero `Math.random()`):

| Sub-Seed Path | Scope | Purpose |
| :--- | :--- | :--- |
| `(worldSeed, 'star-orbit')` | Track-wide | Fixed deep-space celestial bearing of Living Star `G1` (`8°–14°` off `-Z`, upper hemisphere) |
| `(worldSeed, 'path-nodes')` | Track-wide | 12-direction 3D spline turning points |
| `(worldSeed, 'path-roll')` | Track-wide | Deterministic ±1 sign for climax `360°` corkscrews and short banks |
| `(worldSeed, 'macro-tie')` | Track-wide | ±0.03 tie-break and safe lateral/vertical placement offsets for top-2 macro-events |
| `(worldSeed, 'sky-dome')` | Scene attach | Nebula spatial salt, galactic rift axis, and 2 distant spiral-galaxy bearings |
| `(worldSeed, 'dust-field')` | Scene attach | Static `2,048` 3D crystal/stardust positions and facet seeds (`G7`) |
| `(worldSeed, 'warp-streaks')` | Scene attach | Static `200` peripheral radial climax streak angles/depths (`G7b`) |
| `(worldSeed, 'portal-phase')` | Segment-global | Spaced mega-ring portal count (`3–5`) and per-ring animation phase (`G3`) |
| `(segmentSeed, 'brackets')` | Per-segment | Structural edge bracket / fiery track collar placements (`G2b`) |
| `(segmentSeed, 'obsidian-tori')` | Per-segment | Asymmetric floating obsidian torus positions/scales/tilts (`G3b`) |
| `(segmentSeed, 'spires')` | Per-segment | Monumental vertical megastructure column/spire placements (`G3c`) |
| `(segmentSeed, 'canyon-pillars')` | Per-segment | 3D-parallax volumetric nebula canyon pillar planes (`G8b`) |
| `(segmentSeed, 'asteroids')` | Per-segment | Backlit craggy rock boulders (`G4a`) and outer faceted crystal shards (`G4b`) |

---

## 2. Whole-Track Pre-Analysis (`SolarLoomAnalysis` — `analysis.ts`)

Memoized per `(Timeline, worldSeed)` inside an ephemeral `WeakMap<Timeline, Map<string, SolarLoomAnalysis>>` (zero persistence).

```ts
export interface SolarLoomAnalysis {
  readonly rate: number;
  readonly durationS: number;
  readonly musicEndS: number;
  readonly isSilent: boolean;
  readonly isCalmEnding: boolean;

  // Global acoustic signature (from TimelineData + active frames)
  readonly peakEnergyRms: number;
  readonly spectralCentroidHz: number;
  readonly intensityCeiling: number;        // [0.18, 1.0] gated by peakEnergyRms + percussiveIndex
  readonly percussiveIndex: number;         // [0, 1]
  readonly macroEvents: readonly MacroEventPlacement[]; // 0 when silent, 2 otherwise

  // 100 Hz stateless precomputed curves (all zero-lag blur2 except causal fluxEnvelope)
  readonly section: Float32Array;           // M1 normalized section intensity [0, 1]
  readonly mood: Float32Array;              // M2 slow 12 s trend [0, 1]
  readonly valley: Float32Array;            // M3 sustained valleys [0, 1]
  readonly buildup: Float32Array;           // M4 anticipation ramps [0, 1]
  readonly starHeat: Float32Array;          // R5 continuous Blue [0..0.35] -> Gold [0.35..0.68] -> Crimson Red Giant [0.68..1.0]
  readonly fluxEnvelope: Float32Array;      // M9 stateless τ = 0.15 s causal decay over flux [0, 1]
  readonly climaxWeight: Float32Array;      // Smooth [0, 1] climax intensity envelope (drives plasma arcs, spine narrowing, warp streaks)
  readonly canyonWeight: Float32Array;      // Smooth [0, 1] golden/harmonic nebula canyon envelope
  readonly climaxSpans: readonly TimeSpan[];
  readonly rollEvents: readonly RollEvent[];
}
```

### Thermal Palette Calibration (`R5`, `M-35`)
* `intensityCeiling = clamp(smoothstep(0.05, 0.28, peakEnergyRms) * (0.82 + 0.18 * percussiveIndex), 0.18, 1.0)`.
* Spectral warmth nudge: `centroidWarmth = clamp((2200 - spectralCentroidHz) / 1400, -0.08, 0.08)` gently nudges warm bass-rich tracks slightly warmer and crystalline bright tracks slightly cooler without overriding musical arcs.
* `rawHeat[i] = clamp(0.55 * section[i] + 0.28 * mood[i] + 0.28 * climaxMask[i] - 0.30 * valley[i] + centroidWarmth, 0, 1) * intensityCeiling`.
* Smoothed with symmetric `blur2(rawHeat, 1.8, rate)`:
  * `0.00–0.32`: **Cool Blue/Indigo** (compact `6°–9°` blue-white star, midnight-indigo/violet nebula, etched micro-circuits, cyan rails — Refs 1, 3).
  * `0.32–0.68`: **Golden Sun + Emerald/Amber** (`16°–20°` convective gold star, emerald-teal & amber nebula, triangular glass-truss + golden threads, obsidian tori, conduit mega-rings — Refs 2, 6, 7).
  * `0.68–1.00`: **Crimson Red Giant / Climax Electric** (`26°–34°` crimson-scarlet boiling star with solar prominences, dark burgundy nebula, fiery rails + collar hoops / climax electric plasma mega-rings — Refs 4, 5).

---

## 3. Continuous Architectural Track Segment (`SolarLoomSegment` v2 — `geometry.ts`)

Owned strictly by arc-length origin `d ∈ [startDistance, startDistance + length)` (`length = 120 m`, `segmentsAhead = 7` = `840 m`, `segmentsBehind = 2` = `240 m`).

```ts
export interface SolarLoomSegment {
  readonly index: number;
  readonly startDistance: number;
  readonly length: number;

  /** G2 — Always-continuous 19-vertex multi-layered reflective glass track (never fades to 0). */
  readonly ribbon: {
    /** Stride 8: [px, py, pz, nx, ny, nz, u, v] per vertex (~931 verts/segment). */
    readonly vertices: Float32Array;
    /** Per-vertex climax spine factor [0..1] (0 = full 8.0 m deck, 1 = streamlined 4.4 m central spine). */
    readonly spineFactor: Float32Array;
    readonly indices: Uint16Array;
  };

  /** G2b — Spaced curved edge brackets (cool/gold) & fiery track collar hoops (high heat). */
  readonly hardware: {
    readonly matrices: Float32Array; // stride 16
    /** Stride 2: [kind (0=bracket, 1=collar), heatAtOrigin]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G3 — Spaced monumental portals of 3–5 heavy mega-rings (innerR = 10.5 m >= 6.0 m eye clearance). */
  readonly megaRings: {
    readonly matrices: Float32Array; // stride 16, centered strictly on camera eye trajectory
    /** Stride 2: [climaxPlasmaIntensity (0..1), seedPhase (0..1)]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G3b — Floating smooth glossy dark obsidian torus rings beside/above golden/cruise curves. */
  readonly obsidianTori: {
    readonly matrices: Float32Array; // stride 16, center >= 16 m + outerR from spline
    readonly meta: Float32Array;     // stride 2: [spinSpeed, seedPhase]
    readonly count: number;
  };

  /** G3c — Towering vertical dark megastructure conduits & distant monolith spires. */
  readonly spires: {
    readonly matrices: Float32Array; // stride 16, lateral offset 55..160 m from spline
    readonly meta: Float32Array;     // stride 2: [style (0=conduit column, 1=spire), seedPhase]
    readonly count: number;
  };

  /** G8b — 3D-parallax volumetric nebula canyon pillar layers flanking harmonic/canyon curves. */
  readonly canyonPillars: {
    readonly matrices: Float32Array; // stride 16, lateral offset 70..240 m from spline
    readonly meta: Float32Array;     // stride 4: [colorMix (emerald/violet/amber), density, seedPhase, flipSign]
    readonly count: number;
  };

  /** G4a — Backlit craggy rocky asteroids (diameter 1.8..50 m, surface >= 10.0 m clear of spline). */
  readonly asteroids: {
    readonly matrices: Float32Array; // stride 16
    readonly spin: Float32Array;     // stride 4: [axisX, axisY, axisZ, radPerSec]
    readonly count: number;
  };

  /** G4b — Sparkling faceted quartz/ice shards contrasting outer asteroid fringes. */
  readonly crystals: {
    readonly matrices: Float32Array; // stride 16
    readonly spin: Float32Array;     // stride 4: [axisX, axisY, axisZ, radPerSec]
    readonly count: number;
  };
}
```

### Strict Clearance & Portal Invariants
* **Riding Height (`SOLAR_LOOM_EYE_HEIGHT`)**: `2.0 m` above ribbon deck along local `+Up` (calibrated in `[1.8, 2.4 m]` for low imposing perspective over the `8.0 m` track; `eyeHeight` sits cleanly inside `config.eyeHeight`).
* **G3 Mega-Ring Portals**:
  * `PORTAL_PERIOD = 240 m` along arc-length; each portal places `3–5` mega-rings at `32 m` spacing (`28 m` in climax spans). Zero rings in silence or calm ending tail (`musicEndS - 6 s`).
  * Centered strictly on `pose.pos + eyeHeight * pose.up` with clear inner radius `MEGA_RING_INNER_RADIUS = 10.5 m` (strictly `>= 6.0 m` safety cylinder!).
* **G2b Track Hardware**: Curved brackets sit outside `|x| >= 4.05 m` at deck height (`>= 4.4 m` from eye); fiery collar hoops wrap around the track at radius `4.5 m` below/around deck or `>= 6.2 m` clear radius around eye so zero geometry enters the `6.0 m` safety cylinder!
  * **Wait — critical check against `FR-006` / `SC-003`!** Every enclosing structure (`G2b` collar hoops included!) MUST stay outside the `6.0 m` camera eye safety cylinder! So fiery collar hoops either:
    - Are **open underside/side C-clamps / outer rail arches** clearing the `6.0 m` eye sphere, OR
    - Have inner arch radius `>= 6.3 m` centered on the camera eye (`y_eye`) hugging closely to the outer edge of the `8.0 m` track (`x = ±4.2 m`, `y_deck = -2.0 m` → distance to eye = `sqrt(4.2² + 2.0²) = 4.65 m` — wait: if a hoop hugs the `8 m` track closely like Ref 4, let's check the exact distance!).
    - Look closely at `Ref 4 (615d2fbf)`: the track collar rings sit right at the deck edges (`r ≈ 4.5 m` from track center, arcing over the track at `~4.5 m` height, with `eyeHeight = 2.0 m` → top clearance above eye is `~2.5 m` — OR if track collar is a lower/under-deck structural rib + side brackets, or an arch of radius `6.4 m` centered at eye!).
    - To satisfy `SC-003` (`0` enclosing structures inside the `6.0 m` camera eye safety cylinder!) **100% strictly with zero exception**, we design `G2b` collar hoops as:
      - **Lower structural ribs & curved side arch-buttresses** spanning beneath and curving outside the outer guardrails (`y <= 0.4 m` on the deck side — i.e., part of the `G2` track chassis underfoot!) PLUS **sleek metallic over-track ring collars at radius `6.4 m` centered on the eye** (`>= 6.0 m` strictly verified in `tests/solar-loom.test.ts`!). That gives Ref 4's exact visual framing AND passes the `6.0 m` cylinder invariant with flying colors!
* **G3b Obsidian Tori**: `centerOffset >= 16.0 + outerRadius` (`>= 16 m` clear from spline, `>= 14 m` clear from camera eye).
* **G3c Vertical Megastructure Spires**: Lateral offset `55..160 m` from spline (`>= 50 m` clear from camera eye).
* **G4a Rocky Asteroids & G4b Crystal Shards**: Diameter `1.8..50 m` (power law `1.8 + pow(r, 2.6) * 48.2`), `centerOffset >= 10.0 + boundingRadius + 4.0` → nearest rock surface strictly `>= 10.0 m` from spline (`>= 8.0 m` from camera eye)!

---

## 4. Isolated Live Visual Parameters (`SolarLoomParams` v2 — `logic.ts`)

Every visual group keeps dedicated, non-leaking live micro-parameters in `interpret(features, seed)`:

| Group | Fields in `SolarLoomParams` | Isolated Feature Driver |
| :--- | :--- | :--- |
| **`G1` Living Star** | `starCoronaPulse`, `starProminenceWave` | `bass` (`±3%` corona elasticity), `mid` (prominence ripple) |
| **`G2` Continuous Track** | `ribbonFilamentWave`, `ribbonRailSpark` | `mid` (circuit/truss filament wave), `flux` (rail pulse) |
| **`G3` Mega-Ring Portals & Tori/Spires** | `ringPlasmaAccent` | `flux` (instant transient spark sharpness on ring linings) |
| **`G4` Backlit Asteroids & Crystals** | `asteroidRimBoost` | `energy` (subtle solar rim contrast) |
| **`G5` Relativistic Black Hole** | `blackHoleDiskEnergy` | `bass` (accretion spiral turbulence energy) |
| **`G6` Filamentous Ionic Comet** | `cometTailGlow` | `mid` (plasma tail ionization brightness) |
| **`G7` Foreground Crystals & Streaks** | `dustSparkle` | `high` (crystalline glint & facet twinkle) |
| **`G8` Cosmic Dome & Canyon Pillars** | `domeAmbientLift` | `energy` (bounded `[0, 0.10]` gentle nebula breath, never strobes) |

---

## 5. Precomputed 3D Noise Volume (`noiseVolume.ts`)

* Dimensions: `64 × 64 × 64` × `4` bytes (`RGBA`) = **`1,048,576` bytes (`1.0 MiB`)**.
* Pure integer-hash periodic Perlin & Worley builders (zero `Math.random()`, identical bytes across runs).
* Channel normalization: stretches each channel independently across `[1st, 99th]` percentile to `[0, 255]` so shaders enjoy full dynamic contrast without wasted byte range.
