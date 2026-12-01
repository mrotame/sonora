# Phase 1 Quickstart & Validation Guide: The Solar Loom (`solar-loom` v1)

**Feature**: `002-solar-loom-scenario` | **Date**: 2026-11-30 | **Plan**: [plan.md](plan.md)

---

## 1. Automated Verification Gates (Mandatory)

Run from repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```bash
npm run typecheck
npm test
npm run build
```

All three commands must exit with code `0` and zero warnings/errors.

---

## 2. Automated Invariant Test Suite (`tests/solar-loom.test.ts`)

Covers all 6 mandatory Sonora invariant blocks plus The Solar Loom's 3D/spectral requirements (referencing [data-model.md](data-model.md) and [contracts/scenario-interfaces.md](contracts/scenario-interfaces.md)):

1. **Determinism & Seed Isolation**: Identical audio + `worldSeed` produces bit-exact `TrackPath`, `SolarLoomAnalysis`, `interpret()`, and `generateSegment()` outputs; distinct `worldSeed`s diverge; segment generation order (`[0, 5, 2]` vs `[2, 0, 5]`) yields identical descriptors.
2. **Segment Boundaries & Origin Ownership**: Adjacent `G2` ribbon end/start vertex rings match within `< 1e-5 m`; `G3` ring distances have zero duplicates and zero gaps across segment boundaries; `G4` asteroids respect `[startDistance, startDistance + length)`.
3. **3D Path, Vestibular Comfort, Star Frustum & Clearance**:
   * `timeAt(distanceAt(t)) ≈ t` (`< 1e-2 s`), monotonic `distanceAt`.
   * Across 5+ synthetic track profiles (calm, percussive, hyper-compressed, short `< 25 s`, long dynamic): `ω_turn <= 15°/s`, `α_turn <= 25°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`.
   * Bishop Frame continuity `dot(up(t), up(t + 0.05)) > 0.98` across `>= 720°` accumulated rolls; completed `>= 8 s` climax rolls close at `0° mod 360°`; epilogue settles `roll → 0`, `slope → 0`, `speed → 36 km/h`, `fov → 70°`.
   * Fixed star visibility share: `acos(dot(forward(t), starDir)) <= 42°` holds for `>= 70%` of track duration with zero artificial star movement.
   * Zero surrounding/enclosing geometry (`G3` centered on camera eye with `7.0 m` inner radius, `G4` clearance `>= 10.0 m` from spline / `>= 8.2 m` from camera) invades the `6.0 m` camera eye safety cylinder (excluding the `G2` riding deck `1.8 m` underfoot).
4. **Silence, Flat & Hyper-Compressed Tracks**: Silent/near-silent tracks stay level at `60 km/h`, `roll = 0`, `FOV = 70°`, `climaxSpans = []`, `macroEvents = []`, serene Blue star (`starHeat = 0`); hyper-compressed tracks maintain measurable speed/elevation/climax contrast.
5. **Emotional Star Gradient, Statelessness & Macro-Events**:
   * `analyzeTrack` produces accurate `peakEnergyRms` for silent, soft, medium, and loud synthetic signals; `starHeat` glides smoothly across Blue → Golden-Amber → Vivid Crimson Red Giant while keeping soft/medium tracks capped below red.
   * Out-of-order evaluation (`t = 90 s → 12 s → 90 s`) returns identical `poseAt`, `starHeat`, `fluxEnvelope`, `ringMode`, and `interpret` values.
   * Contrasting acoustic profiles deterministically select 2 distinct macro-events each (producing `>= 3` distinct pairs across 4 profiles).
6. **Group Isolation & Zero Regression**: Changing individual features (`bass`, `mid`, `high`, `flux`) perturbs only their designated `G*` fields in `SolarLoomParams`; existing `tests/voxel.test.ts`, `tests/world.test.ts`, `tests/analyze.test.ts`, and `tests/dynamics.test.ts` pass 100% unchanged.

---

## 3. Real-Browser Look-Dev & Calibration Protocol (`very_high` 2-Milestone Flow)

Start local dev server (`npm run dev` + `npm run server` if testing live YouTube URLs, or local audio fixture):

### Milestone 1 — Base Scene Verification (before HDR post-processing)
1. Select **The Solar Loom** on the home screen (verify SVG icon + placeholder backdrop).
2. Confirm **0 console errors and 0 WebGL/GLSL shader compilation errors**.
3. Verify smooth 3D curving flight, `360°` roll stability, intuitive local-space free look (`±65° / +55° / -30°`) while rolled, `SpeedGraph` green=climb / red=descent alignment, and fixed Star (`G1`) visible `>= 70%` of the track.
4. Verify `G2` Ribbon ↔ `G3` Rings (eye-centered) overlap transition, `G4`/`G5`/`G6` (depth-tested)/`G8` visibility, and `G7` world-space parallax (no 2D overlay look).

### Milestone 2 — HDR Pipeline (`SolarPost`) & Portfolio Polish
1. Enable `SolarPost` and verify **0 GL/console errors** and zero gradient banding in dark space.
2. Inspect all **4 Portfolio Keyframes** (Valley, Cruise, Buildup, Climax) and all **5 Musical States** (including calm vs. intense ending + 5 s epilogue fade-out) and calibrate the continuous Blue → Golden-Amber → Vivid Crimson Red Giant `starHeat` gradient on the project's reference track.
3. Inspect `onStats` telemetry at `1080p`: verify `drawCalls <= 32`, `fps ~ 60` (`frameMs <= 16.6 ms`), and zero memory growth during long playback (`removeSegment` / `dispose` cleanup).
4. Verify graceful fallback when simulating missing `EXT_color_buffer_float` (`UnsignedByteType`).
5. Capture representative `.webp` backdrop screenshot(s) (`src/home/img/solar-loom.webp`) and wire into `src/home/scenarioArt.tsx`.

---

## 4. S-Tier Finish Checklist (Adapted to The Solar Loom)

- [ ] **Unique Anti-Cliché Signature**: Full 3D orbital corridor + Bishop Frame 360° roll + Hybrid Ribbon/Rings + fixed deep-space living Star (`>= 70%` forward visibility) gliding across Blue → Gold → Vivid Red Giant (zero tunnels, zero Synthwave/Voxel structural cloning).
- [ ] **Composite Geometry & Rich Surface Shading (`G1`–`G8`)**: 5-facet conductive-glass ribbon with `fwidth` warp grid, composite chamfered titanium induction rings, faceted obsidian/ice shards, convective star photosphere, Doppler Kerr disk, twin-tail comet, 3D wrap crystal dust, pole-seamless 360° nebula dome.
- [ ] **4 Depth Planes + Wide Local Look (`±65° / +55° / -30°`)**: Zero empty black voids across all 8 octants; smooth distal track fade (`560–820 m`) with zero pop-in.
- [ ] **4 Temporal Scales & Isolated Groups**: Macro (`M2/M10/M11/M13`), Meso (`M1/M3/M4/M5/M12`), Micro (`M6/M7/M8/M9`), Independent (`M14`); zero large-surface flickering; 100% stateless smoothing (`blur2` + precomputed `fluxEnvelope`).
- [ ] **5 Mandatory Musical States + Atypical Audio**: Silence, valley, buildup, exclusive climax, calm/intense ending + 5 s epilogue; compressed, short, beatless, and long-silence resilience.
- [ ] **GPU Budget, Fallback & Resource Hygiene**: `<= 32` draw calls, `InstancedMesh` pools, zero per-frame allocations, `HalfFloatType` → `UnsignedByteType` fallback, full `dispose()`.
- [ ] **Home Screen & Documentation Sync**: `src/home/scenarioArt.tsx` updated; `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md` updated cleanly preserving `DECIDED`/`PROPOSED`/`OPEN`; zero private-reference disclosures.
- [ ] **Justified Waivers**: None.
