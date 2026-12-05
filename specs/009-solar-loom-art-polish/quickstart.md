# Quickstart Validation Guide: The Solar Loom v9 Art-Direction Polish

**Feature**: `009-solar-loom-art-polish` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

This guide lists the runnable automated checks and live visual verification scenarios that prove all ten art-direction improvements (`P1–P10`, `FR-001..FR-021`, `SC-001..SC-008`) work end-to-end without regressing sibling scenarios or performance.

---

## Prerequisites

- Node.js `>= 24` (native TypeScript type stripping + `node:test`)
- Dependencies installed via `npm ci` / `npm install` (no new packages required)
- Local `yt-dlp` on `PATH` (for live YouTube playback verification via `npm run server` + `npm run dev`)

---

## 1. Mandatory Automated Verification Gates

Run all three mandatory quality gates from the repository root:

```powershell
npm run typecheck
npm test
npm run build
```

### Expected Outcomes
- `npm run typecheck`: exits `0` across both `tsconfig.json` and `tsconfig.server.json`.
- `npm test`: exits `0` with `100%` passing tests across all suites (`tests/solar-loom.test.ts`, `tests/voxel.test.ts`, `tests/world.test.ts`, `tests/seed.test.ts`, `tests/analyze.test.ts`, `tests/dynamics.test.ts`, and backend contract tests).
- `npm run build`: exits `0` and produces clean Vite production assets.

### Targeted Solar Loom Suite (Fast Iteration)

```powershell
node --test tests/solar-loom.test.ts
```

Verify that the suite proves all v9 invariants defined in [data-model.md](./data-model.md) and [contracts/solar-loom-v9-contracts.md](./contracts/solar-loom-v9-contracts.md):
- **Version & Permanent Identity (`FR-021`, `SC-008`)**: `solarLoomLogic.version === 9`, `stableSongSeed === true`, identical `Seed` across `v8`/`v9`/`v10`, unchanged `starDirectionAt` and exclusive production landmark selection, bit-exact determinism, and out-of-order arbitrary-time reconstruction (`t = 120 -> 15 -> 120`).
- **P1 Comet Visibility & Upper-Sky Framing (`FR-001`, `FR-002`, `SC-001`)**: `visibility > 0` throughout `(startS, endS)`, `>= 0.95` at `anchorTimeS`, upper-sky framing (`dot(camToComet, V) > 0`, `dot(camToComet, F) > 0`) across `[anchor - 8, anchor + 8]` including steep diving trajectories, `>= 240 m` clearance, `obliqueSin >= 0.70`, `curveDir ⊥ tailDir`.
- **P3 Extreme FOV, Star Compensation & Above-Deck Framing (`FR-005`, `FR-006`, `FR-007`, `SC-003`)**: `SOLAR_LOOM_FOV.max === 139`, climaxes surge `>= 131°`, `computeFovCompensatedStarRadiusRad()` expands monotonically with FOV (`28%–35%` screen height including corona at `130°–139°`) while `starRadiusRad * 2.34 <= 76°` (zero quad clipping), and `ndcY >= -0.05` across `100%` of non-corkscrew timestamps.
- **P4 & P10 Thermal Range & Asymmetric Cool-Down (`FR-010`, `FR-020`, `SC-004`, `SC-007`)**: `-14 LUFS` energetic tracks (`peakEnergyRms = 0.198`) reach `starHeat >= 0.85` at climaxes, quiet ambient tracks (`peakEnergyRms <= 0.14`) remain `< 0.62`, and post-climax thermal release cools gradually over `>= 3.5 s`.
- **P5 Climax-Aligned Zones, High-Energy Rings & Phrased Rolls (`FR-011`, `FR-012`, `FR-013`, `SC-005`)**: `100%` of primary post-intro climaxes (outside comet reserve) overlap active corridor spans, multi-peak tracks include `>= 1` energetic/hot Ring Stretch alongside Asteroid Stretches, and `0` `corkscrew-360` events exceed `2` consecutive revolutions (separated by `8–12 s` of `±35°–50°` banking on `>= 20 s` extended climaxes).
- **P6, P7, P8, P9, P10 Geometry & Shader Contracts (`FR-003`, `FR-004`, `FR-008`, `FR-009`, `FR-014..FR-020`, `SC-002`, `SC-006`, `SC-007`)**: `0` crystals in `[0, 20.0 s]` and silent tracks, `9` corridor materials binding `uIntroReveal`, `650–1,200 m` open-ended conduits with `>= 14°` star clearance and smooth end fade, smooth curved chamfered brackets (`buildBracketGeometry`), `tNebulaCube` bound on `RIBBON_FRAG` & `FAR_RIBBON_FRAG`, `NEBULA_BLUR_FRAG` in `post.ts`, directional asteroid `rimFire`, obsidian `TORUS_FRAG` equatorial line, edge-on `FAR_RING_FRAG` attenuation, and zero sibling-scenario imports.

---

## 2. Live Browser Visual & Performance Verification

Start the local acquisition backend and Vite dev server in two terminals:

```powershell
# Terminal 1
npm run server

# Terminal 2
npm run dev
```

Open the app in a desktop browser (`1920×1080` or `1280×720`), select **The Solar Loom**, and verify the following checkpoints on the reference track (*Automatica* — `https://www.youtube.com/watch?v=EasD4DCtJbs`) plus a quiet ambient track:

| Checkpoint | Timestamp / Condition | Expected Visual Outcome |
|------------|-----------------------|-------------------------|
| **Spotless Opening & Above-Deck Star** | `0–20 s` | Zero ice crystals, zero rings/asteroids/conduits; Living Star stays cleanly above the dark smoked-glass deck (`ndcY >= -0.05`); distant highway dissolves smoothly without a white spear. |
| **Smoked-Mirror Deck & Chamfered Brackets** | `0–236 s` (especially `35 s`, `120 s`, `232 s`) | Dark smoked-glass reflections match the real overhead nebula vault (zero blurry tie-dye blotches); grazing solar highlights remain rich and metallic; edge brackets read as sleek smoothly shaded curved fins; cool stardust reads as delicate pinpoint glints. |
| **Ring Stretches & Obsidian Floating Rings** | Ring Stretches (on-beat & distant approach) | Floating off-track rings stay glossy black obsidian in the center with crisp glowing rims and equatorial lines on beats; close mega-rings show crisp dark titanium vs. narrow luminous trim; distant approaching curve rings fade softly without a coiled-spring look. |
| **Visible Heroic Comet/Meteor** | Peak buildup window (`~90–120 s`, peak `~104 s`) | Comet fades in smoothly, sweeps prominently across the upper forward sky for `~16 s` around peak even during diving curves, with glowing rocky nucleus, coma, streaming tail, and spark wake; fades out gracefully. |
| **High-Contrast Climaxes, Crimson Star & Phrased Rolls** | Climax 1 (`~138 s`) & Climax 2 (`~186–222 s`) | Both climaxes stage active corridor stretches (with both hot Asteroid and energetic Ring representation across multi-peak tracks); FOV surges up to `~134°–136°` while the Living Star scales proportionally (`~28%–35%` height with corona, zero edge clipping); deep space stays velvet black outside the solar cone; boiling solar pores/filaments remain distinct; star reaches Crimson Red Giant; corkscrews execute in `1–2` spin bursts separated by `8–12 s` dramatic banking. |
| **Monumental Conduits, Smooth Clouds & Directional Asteroids** | Open buffers, nebula fly-throughs & asteroid stretches | Tall conduits fade seamlessly into deep space at both ends with zero flat cut caps and zero conduits crossing the solar disc; volumetric close nebula clouds appear soft and smooth with zero stippled/checkerboard grain or rigid oval outlines; asteroid rim glow tracks the Living Star direction; close volcanic rocks display fine continuous lava veins. |
| **Organic Cool-Down & 60 FPS Pacing** | `222–236 s` + full run diagnostics overlay | Thermal warmth cools smoothly over `~3.5–4.5 s` into the calm ending; `60 FPS` sustained at `1080p` with zero WebGL/console errors; returning to home screen disposes all GPU targets cleanly. |
| **Ambient Track Check** | Quiet ambient track (`peakEnergyRms <= 0.14`) | Stays faithfully within Cool Blue/Indigo and Golden regimes (never falsely overheats into Crimson Red Giant). |
