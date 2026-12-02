# Phase 1 Quickstart & Visual Validation Guide: The Solar Loom v2 Overhaul

**Feature**: `003-solar-loom-visual-overhaul` | **Date**: 2026-12-01 | **Plan**: [plan.md](plan.md)

---

## 1. Mandatory Automated Verification Gates

Run from repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```bash
npm run typecheck
npm test
npm run build
```

All three commands must exit with code `0` and zero TypeScript or test errors.

---

## 2. Automated Invariant Coverage (`tests/solar-loom.test.ts` + `tests/analyze.test.ts`)

1. **Shared Audio Analysis Extensions (`tests/analyze.test.ts`)**:
   * `analyzeTrack` computes accurate `peakEnergyRms` across silent, soft, medium, and loud signals and realistic `spectralCentroidHz` across low-frequency vs. high-frequency synthetic tones without changing any existing normalized track values.
2. **Determinism, Version `2` & Order-Independence**:
   * `solarLoomLogic.version === 2`; identical bytes + seed yield bit-exact `TrackPath`, `SolarLoomAnalysis`, `interpret()`, and `SolarLoomSegment` v2 buffers; out-of-order segment generation yields identical output; `buildCosmicNoiseVolume()` is 100% deterministic.
3. **3D Orbital Riding, Vestibular Comfort & Fixed-Star Visibility**:
   * Across calm, percussive, hyper-compressed, short (`< 25 s`), and long dynamic tracks: `ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`, Bishop Frame `dot(up(t), up(t + 0.05)) > 0.98` across `>= 720°` rolls, `>= 70%` fixed-star visibility within `<= 42°`, and exact epilogue leveling (`roll → 0`, `slope → 0`, `speed → 36 km/h`, `FOV → 70°`).
4. **Always-Continuous Track & Strict `6.0 m` Safety Clearance**:
   * `G2` ribbon segment boundaries stitch seamlessly (`< 1e-5 m`) and remain 100% continuous (`ribbon` present on every segment, never hidden).
   * Every `G3` mega-ring (`innerR >= 10.5 m` in spaced portals of `3–5` rings), `G2b` hardware/collar, `G3b` obsidian torus, `G3c` vertical spire, `G4a` craggy boulder, `G4b` crystal shard, `G5` black hole, and `G6` comet respects strict clearance outside the `6.0 m` camera eye safety cylinder.
5. **Three-Regime Thermal Dramaturgy, Macro-Events & Isolation**:
   * Real-intensity gating keeps silent/soft tracks in Cool Blue → Gold while dynamic loud tracks traverse Cool Blue → Golden Sun → Crimson Red Giant; out-of-order timestamp evaluation (`t = 90 s → 12 s → 90 s`) yields zero divergence; group parameters remain strictly isolated per band; all existing Synthwave, Voxel, World, Dynamics, and Backend tests pass with zero regression.

---

## 3. Phased Real-Browser Visual Calibration Protocol (Live Screenshots at Each Phase)

With local dev server (`npm run dev` on `http://localhost:5173`) and backend (`npm run server` on `127.0.0.1:8787`) running, inspect real WebGL 2 screenshots (`1280×720` / `1920×1080`) after each major visual phase against the 7 references in `docs/briefs/`:

1. **Checkpoint 1 (Integration & Camera Wiring)**:
   * Verify camera stays 100% centered on the curving 3D track throughout playback (`0` off-track drift), `#stats` reports true cumulative draw calls & triangles (`<= 32` draws, `<= 80k` tris), and thermal regimes & macro-events actively run.
2. **Checkpoint 2 (Deep Velvet Cosmos, Convective Star & Occluded God-Rays)**:
   * Verify `45%–60%` clean near-black starry space (zero milky blue fog), multi-color dust-absorbing nebulae, legible boiling granulation + limb prominences inside/around the star (zero flat white clipping), and crepuscular rays cleanly occluded behind track/rings/asteroids (`0` rays painted over the track!).
3. **Checkpoint 3 (Continuous Reflective Track, Mega-Ring Portals, Obsidian Tori & Spires)**:
   * Verify track never vanishes, star & nebula reflections gleam on the glass deck, regime deck artistry (circuits / glass-truss / smoked glass) is shimmer-free, mega-rings appear in spaced clusters of `3–5` smooth heavy rings (zero 4-peg slinky!), climax plasma arcs crackle, and floating obsidian tori + vertical megastructure pillars frame epic scale.
4. **Checkpoint 4 (Nebula Canyon Pillars, Backlit Asteroids, Double-Arch Black Hole, Comet & Warp Streaks)**:
   * Verify 3D-parallax canyon pillars have dark cores + glowing emerald/violet/amber rims, asteroids are dark craggy backlit silhouettes with `0` cartoon cyan veins + bright ice shards, Black Hole shows complete upper + lower lensed halo arches, Comet shows bright core + turbulent cyan-to-violet tail, and climax speed streaks appear cleanly above `170 km/h`.
5. **Checkpoint 5 (Performance, Fallback, Backdrop & Docs)**:
   * Verify `60 FPS` pacing at `1080p`, `0` WebGL/console errors, graceful `UnsignedByteType` fallback, capture final `src/home/img/solar-loom.webp` backdrop for `HomeScreen`, and confirm `docs/PRODUCT_SPEC.md` & `docs/TECHNICAL_ARCHITECTURE.md` match the implementation.
