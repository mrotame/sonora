# Quickstart Validation Guide: The Solar Loom v8 Cosmic Fixes

**Feature**: `008-solar-loom-cosmic-fixes` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

Use this guide after implementation to verify every functional requirement, invariant, and visual criterion end-to-end.

---

## Prerequisites

- Node.js `>= 24` and `npm` installed (`package.json` baseline, zero new dependencies).
- Clean workspace dependencies (`npm ci` if `node_modules` is missing).
- Optional local backend (`npm run server`) for live browser testing with real songs.

---

## 1. Automated Verification Gates (Mandatory)

Run all three mandatory quality gates from the repository root:

```powershell
npm run typecheck
npm test
npm run build
```

### Expected Outcomes
- **`npm run typecheck`**: Exits `0` across both `tsconfig.json` (frontend + Worker) and `tsconfig.server.json` (backend + Node tests).
- **`npm test`**: Exits `0` with all suites passing:
  - `tests/seed.test.ts`: confirms `createWorldSeed` unchanged, `createSongSignatureSeed` invariant to `scenarioVersion`/`generationVersion`, and `createScenarioSeed` honors `stableSongSeed`.
  - `tests/solar-loom.test.ts`: confirms `solarLoomLogic.version === 8`, `stableSongSeed === true`, stationary `P_gal` (`dP_gal/dt === 0`), highway/star/BH clearance, `3–4` forward-visible galaxies, `<= 10°` peak radius, observable 3D tilt shift during passage, slow spin `<= 1.5°/s`, strict `20.0 s` visually clear opening (`introClearS === 20.0`, `introRevealAt(t) === 0` for `t <= 20.0`, zero stretches/spires/landmarks before `introPhysicalStartS` / `introClearS`), production exclusivity (`1` landmark = Black Hole XOR Meteor, `~15%–20%` Meteor across diverse benchmark catalog), mandatory DEV dual-landmark mode (`2` non-overlapping landmarks), cross-version signature invariance, and shader `NaN`-safety static assertions (`clamp(dot(...), 0.0, 1.0)` & `finiteClamp` in `post.ts`).
  - `tests/voxel.test.ts` & `tests/world.test.ts`: 100% pass with zero regressions in sibling scenarios.
- **`npm run build`**: Exits `0` producing a clean production bundle (`dist/`).

---

## 2. Live Visual Validation (Development Mode vs. Production Build)

### A. Development Mode (`npm run dev` — Both Black Hole & Meteor/Comet Mandatory)
Start the dev server and open **The Solar Loom** on a normal-length song (`>= 60 s`) with varied dynamics:
1. **First 20 seconds (`0–20 s`)**:
   - Confirm the entire forward sky and horizon contain **zero** asteroids, **zero** tunnel rings, **zero** floating rings, **zero** vertical megastructure columns/conduits, and **zero** Black Hole or Meteor/Comet.
   - Only the reflective glass highway, Living Star, stars, gentle background atmosphere, and distant stationary 3D galaxies appear.
2. **Gentle emergence after `20 s` (`20–35 s`)**:
   - Confirm the first corridor stretch softly materializes far down the horizon right after `20 s` and is entered smoothly around `~30–35 s` with zero abrupt pop-in.
3. **Stationary Distant 3D Galaxies (throughout song, especially during steep curves & `360°` rolls)**:
   - Confirm galaxies never wander up, down, or sideways independently — they sit fixed in deep space and glide past strictly opposite your travel along the highway.
   - Confirm galaxies stay comfortably separated from the highway at medium-deep scale (`~11°–19°` peak diameter), show unmistakable 3D perspective change as you glide past (protruding 3D bulge, height-layered arms, dark mid-plane dust band occluding light behind it), and rotate glacially slowly (`~0.5°–1.2°/s`).
4. **Close-Up Cratered Asteroids (Basaltic, Volcanic Fire & Glacial Ice)**:
   - Observe close-up rotating glacial ice and basaltic/volcanic asteroids across full rotations and backlit/frontlit angles.
   - Confirm **zero** black pixel dots on crater rims or bowls, **zero** dark speckled rings on sunlit ice craters, and **zero** single-pixel reflection flicker or bloom flashes.
5. **Mandatory DEV Dual Landmarks**:
   - Confirm **both** the Relativistic Black Hole and the Dual-Mode Meteor/Comet appear during the song (cleanly separated in time and strictly after `20 s`).

### B. Production Build Preview (`npm run build` + `npx vite preview`)
Preview the production bundle on `4–6` distinct songs (e.g., calm ambient, steady electronic/rock, bass-heavy track, and dramatic orchestral/cinematic buildup):
1. Confirm every non-silent song receives strictly **one** landmark (**either** a Black Hole **or** a Meteor/Comet — never both).
2. Confirm most songs receive the Relativistic Black Hole, while only rare high-contrast dramatic buildup tracks trigger the Meteor/Comet.
3. Confirm frame pacing holds `60 FPS` at `1080p` and exiting cleanly disposes GPU/audio resources with zero console errors.
