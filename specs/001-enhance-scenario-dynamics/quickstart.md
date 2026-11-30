# Quickstart Validation Guide: Enhance Scenario Musical Dynamics

**Branch**: `001-enhance-scenario-dynamics` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

This guide documents how to validate all 11 musical-dynamics enhancements end-to-end once implemented. For detailed data structures and module interfaces, see [data-model.md](./data-model.md) and [contracts/dynamics-api.md](./contracts/dynamics-api.md).

---

## 1. Prerequisites

- Node.js `>= 24` and `npm`
- Dependencies installed (`npm install`)
- Local backend extractor (`yt-dlp`) available on `PATH` for live browser verification with YouTube URLs

---

## 2. Automated Verification Gates (Mandatory)

Run all three mandatory quality gates from the repository root:

```powershell
npm run typecheck
npm test
npm run build
```

> **Note**: `npm test` executes `node --test tests/*.test.ts` (including multi-world voxel terrain probes) and may take ~1–2 minutes to complete.

### Expected Automated Outcomes
- `npm run typecheck` exits `0` across both `tsconfig.json` and `tsconfig.server.json`.
- `npm test` exits `0`, passing all existing invariant tests plus the new dynamics tests verifying:
  - **Determinism & arbitrary-time reconstruction (SC-001)**: Rebuilding `TrackPath`, `SynthwaveSegment`, and `VoxelSegment` produces identical `heightAt`, `slopeAt`, `fovAt`, `archways`, `valley`, `buildup`, and `netherSlope` regardless of evaluation order.
  - **S-curve slope & mean-centered normalization (SC-002)**: Compressed tracks (`0.75..0.95` energy) produce balanced climbs and descents; slopes saturate smoothly below `±maxSlope` / `[maxDescent, maxClimb]` with zero flat clipping plateaus; low-contrast non-silent tracks exhibit boosted elevation contrast; silent tracks stay 100% flat with zero climax archways.
  - **Synthwave Dynamic FOV (SC-003)**: `fovAt(t)` spans at least `18°` between slowest climbs and fastest descents, stays within `[60°, 86°]`, and settles smoothly to `70°` on calm endings and the epilogue.
  - **Climax Archway Placement (SC-004)**: Synthwave archways occur exclusively within top 15%–20% intensity spans with origin-point ownership (zero duplicates/gaps across seams); Voxel Nether archways occur exclusively within the top 20% of each Nether visit with `> 4` rows portal clearance and unobstructed seated sightlines.
  - **Valley & Buildup Signals (SC-005)**: Synthetic tracks with a breakdown valley and rising buildup produce distinct non-zero `valley` and `buildup` peaks, and `0` on silent tracks.
  - **Version Bumps (FR-013)**: `synthwaveLogic.version === 18` and `voxelLogic.version === 36`.
- `npm run build` exits `0` with no Vite bundling errors.

---

## 3. Manual Visual & GPU Verification

Start the local acquisition backend and Vite dev server in two separate terminals:

```powershell
# Terminal 1 (backend)
npm run server

# Terminal 2 (frontend)
npm run dev
```

Open the local URL printed by Vite in a WebGL 2 browser (desktop and/or mobile) and test three contrasting public YouTube tracks:
1. **High-dynamic-range track** (clear quiet breakdown/valley → rising buildup → loud chorus/drop).
2. **Heavily loudness-compressed track** (modern pop/EDM/metal staying consistently loud).
3. **Calm/ambient low-contrast track** (subtle energy variation without loud drops).

### Expected Visual Outcomes

#### Synthwave Dimension
- **Terrain & Pacing**: Smooth, organic hill crests and descents on all three tracks (no abrupt flat slope ceilings; subtle gentle hills on the ambient track; clear climbs and descents even on the compressed track).
- **Dynamic FOV & Slope Color Temperature**: FOV visibly widens on high-speed descents and narrows on climbs; road edges, mountain peak accents, and horizon glow shift cooler (blue-violet) on climbs and warmer (magenta-orange) on descents, returning smoothly to neutral on calm endings and the 5-second epilogue.
- **Climax Archways**: Luminous geometric archways frame the road overhead only during the track's biggest peaks (top 15%–20%), aligned cleanly to road elevation with crisp forward parallax and zero view obstruction.
- **Valleys & Buildups**: During quiet breakdowns, stars sharpen, the sun halo softens serenely, and embers drift more gently; during sustained buildups, the solar halo and horizon tension intensify into the drop.
- **Camera & Controls**: Straight-line forward travel, look limits (`±65°` horizontal, `+55°/-30°` vertical) with automatic slow recentering, and only the persistent volume slider are unchanged.

#### Voxel Dreamscape
- **Overworld & Nether Pacing**: Compressed tracks still transition naturally across open road, caves, and Nether; inside the Nether, minecart descents and climbs roll smoothly along S-curved grades with no flat plateaus, while the camera view remains level (`pathTilt = 0`).
- **Slope-Responsive Nether Haze**: Steep minecart drops warm the Nether fog and ambient light toward fiery lava-orange; flatter or climbing stretches deepen toward dark obsidian-crimson.
- **Nether Climax Archways**: Nether-brick archways with pulsing glowstone keystones span over the bridge exclusively during the top 20% most intense moments of each Nether visit, never colliding with obsidian portals or obstructing the seated minecart view.
- **Valleys & Buildups**: During Overworld valleys, drifting floating cubes rise higher and glow serenely well clear of the road; approaching cave mouths and Nether portals during buildups, floating cubes and portal panes visibly intensify ahead of the threshold.
- **Performance**: Smooth 60 FPS target at 1080p with zero console or WebGL shader errors and clean resource disposal on return to the initial screen.
