# Phase 1 Quickstart & Validation Guide: The Solar Loom v5

**Feature**: `005-solar-loom-visual-fixes`  
**Date**: 2026-12-02  
**Spec**: [spec.md](./spec.md) | **Contracts**: [contracts/scenario-interfaces.md](./contracts/scenario-interfaces.md)

Use this guide after implementing the v5 changes to verify every automated invariant gate, build check, and live visual validation scenario end-to-end.

---

## 1. Prerequisites

- Node.js `>= 24` and `npm` installed (`package-lock.json` unchanged — zero new packages to install).
- Working directory: repository root (`Sonora/`).

---

## 2. Automated Verification Gates (Mandatory)

Run all three mandatory quality gates from the repository root:

```powershell
npm run typecheck
npm test
npm run build
```

### Expected Outcomes
1. **`npm run typecheck`** (`tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.server.json`):
   - Exits with code `0` and zero TypeScript diagnostics across frontend, Worker, pure scenario modules, server, and tests.
2. **`npm test`** (`node --test tests/*.test.ts`):
   - All existing suites (`synthwave`, `voxel`, `audio`, `identity`, `segments`, `server`, etc.) pass with `0` regressions.
   - All Solar Loom v5 invariant contracts (`INV-01` through `INV-08` in [contracts/scenario-interfaces.md](./contracts/scenario-interfaces.md)) pass with `0` failures:
     - `solarLoomLogic.version === 5` and `solarLoomLogic.farField` configured.
     - `100%` of timestamps satisfy `>= 50%` living-star visibility inside the `1.58` reference viewing frame and strict vestibular bounds.
     - Dynamic peak climax vertical FOV reaches `~134°–136°` (`< 139°` ceiling) while calm valleys stay `62°–72°`.
     - `100%` mutual exclusion across `10–15 s` alternating `ZONE_RINGS` / `ZONE_ASTEROIDS` acts (`0` asteroids in ring zones; `0` rings or close-range spires `< 135 m` in asteroid zones; `0` ring portals during peak meteor visibility).
     - Bit-exact world-matrix parity (`< 1e-6 m`) between `far` segments and overlapping `near` segments + seamless `< 1e-5 m` far ribbon joins.
     - `3–4` simultaneously visible galaxies at `100%` of timestamps (`t = 0..durationS`), all `18°–45°` oblique tilt, `>= 7.5°` minimum cruising radius, `>= 1` medium (`+30%`) and `>= 1` large (`+60%`).
     - Oblique cross-sky meteor trajectory (`obliqueSin >= 0.70`, clearance `>= 240 m`) with selective top-2 eligibility preserved.
     - Bit-identical reproducibility and out-of-order arbitrary-time reconstruction (`t = 120 → 15 → 120`).
3. **`npm run build`** (`npm run typecheck && vite build`):
   - Production bundle compiles cleanly with zero errors.

---

## 3. Live Visual & GPU Inspection Scenarios

Start the local dev server (and local acquisition backend if testing live YouTube URLs):

```powershell
npm run dev
```

*(Optionally run `npm run server` in a second shell if acquiring fresh uncached YouTube URLs.)*

Validate the following live inspection scenarios in a WebGL 2 browser (desktop `1080p` widescreen + throttled/mobile viewport check, confirming `60 FPS` pacing and zero WebGL/console errors):

### Scenario A — Dynamic High-Contrast Track (Calm Intro/Valleys + Blazing Climax)
1. **Track Curves & Solar Framing (`SC-001`)**: Confirm the highway holds wide, multi-second turns left, right, upward, downward, and diagonally without snapping back to the solar center, while at least `50%` of the living star remains on screen (even during `360°` corkscrew rolls) and the star stays physically anchored against the stars.
2. **Climax FOV Surge (`SC-002`)**: Confirm calm valleys feel natural (`~65°–70°`) and intense climaxes visibly open wide (`~134°–136°`) with smooth wave-like breathing and clean object proportions.
3. **Extended Horizon & Progressive Detail (`SC-003`)**: Look far down the highway into upcoming ring chapters and asteroid stretches — confirm distant low-detail silhouettes emerge early (`~2 km` ahead), dissolve smoothly into full near-range fidelity across mid-range with **zero solid-black silhouette flashes** and **zero sudden close-range pop-in**.
4. **Exclusive Alternating Zones & Enriched Lava/Ice Asteroids (`SC-004`, `SC-005`)**:
   - Confirm `~10–15 s` Dedicated Ring Stretches display mega-ring portals, collar hoops, and floating obsidian rings with **zero** rocky asteroids.
   - Confirm `~10–15 s` Dedicated Asteroid Stretches have **zero** rings of any kind, only distant outer-periphery spires (zero close flanking pillars), and dense, varied rocks preserving the exact prior craggy shape and size distribution.
   - In hot/intense asteroid blocks, verify `~40%–50%` of stones show dark volcanic plates split by glowing crimson-orange-yellow molten lava veins (activating subtle HDR bloom).
   - In cool/calm asteroid blocks, verify `~40%–50%` of stones show frosted, cratered blue-white glacial ice surfaces (zero lava).
5. **Continuous 3–4 Varied-Scale 3D Galaxies (`SC-007`)**: At any moment from second `0` onward, count `3–4` spiral galaxies across the sky, verify zero paper-thin/edge-on silhouettes (even in viewport corners during high-FOV climaxes), confirm visible medium (`+30%`) and large (`+60%`) galaxies alongside base galaxies, and watch approaching galaxies glide smoothly off screen edges as fresh small ones emerge in the distance.

### Scenario B — Dual-Mode Meteor Tracks (Cool/Calm + Hot/Intense Selected Passes)
1. **Ice Meteor Mode (`SC-006`)**: On a track selecting the meteor during a calm/cool stretch, verify an oblique cross-sky trajectory clear of ring portals, a radiant frosted-ice rocky core (zero dark polka-dot spots), glowing head halo, unmistakable flowing white-and-electric-blue multi-layered 3D tail, and streaming icy sparks — occluding naturally behind foreground track geometry.
2. **Blazing Fireball Mode (`SC-006`)**: On a track selecting the meteor during a hot/intense stretch (or transitioning into heat mid-flight), verify the core and multi-layered tail glow as an incandescent white-yellow-to-orange-and-crimson fireball with glowing ember wake and smooth 3D volume across turns and rolls.

### Scenario C — Regression & Hygiene Check (`SC-008`)
1. Launch `Synthwave Dimension` and `Voxel Dreamscape` briefly to confirm zero behavioral or visual regression.
2. Confirm clean exit back to the home screen with zero WebGL warnings or leaked GPU buffers/textures (verify `renderer.info.memory` resets cleanly on repeated launches in dev diagnostics).
