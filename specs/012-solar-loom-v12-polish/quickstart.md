# Quickstart Validation Guide: The Solar Loom v12

**Feature**: `specs/012-solar-loom-v12-polish` | **Date**: 2026-12-08  
**References**: [data-model.md](data-model.md) | [solar-loom-v12-contract.md](contracts/solar-loom-v12-contract.md)

---

## 1. Prerequisites

- Node.js `>= 24` (native TypeScript type stripping) and `npm` with existing `package-lock.json` dependencies (zero new packages).
- Optional for live local visual verification: `yt-dlp` on PATH and a WebGL 2 browser (desktop `1080p` standard DPR + simulated/native HiDPI `DPR >= 1.5`).

---

## 2. Automated Verification Gates (Mandatory Before Completion)

Run all verification commands from the repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```powershell
npm run typecheck
node --test tests/solar-loom.test.ts
npm test
npm run build
```

### Expected Automated Outcomes
- `npm run typecheck`: Exits `0` across both `tsconfig.json` and `tsconfig.server.json`.
- `node --test tests/solar-loom.test.ts`: `100%` pass, validating all contracts in [solar-loom-v12-contract.md](contracts/solar-loom-v12-contract.md):
  - `solarLoomLogic.version === 12`, `stableSongSeed === true`, bit-exact ADR 0013 song-signature seed parity across `v8..v12`.
  - Zero Comet exports/meshes/macros in `analysis.ts`, `logic.ts`, `shaders.ts`, `scene.ts`; Black Hole strictly retained on ~80–85% subset and `[]` on ~15–20% former-comet subset across both prod and dev; uninterrupted alternating corridor acts with zero comet reserves.
  - Out-of-order timestamp reconstruction (`t = 120 -> 15 -> 75 -> 120`) yields bit-identical pace, speed, FOV, thermal heat, corridor zones, ring placements, and Black Hole states.
  - Pure Blue → Yellow → Red palette verification across `heat ∈ [0, 1]` (`B >= G >= R` for `heat <= 0.26`, neutral white crossover, `R >= G >= B` for `heat >= 0.28`, true golden yellow at `~0.50`, crimson `R > G > B` at `1.00`, zero `cViolet` in close clouds), plus adaptive thermal range across quiet/moderate-mastered/loud tracks and `~1.5–2.0 s` mid-song cooling.
  - Musical-pace speed & FOV invariants: driving `>= 110 BPM` main-body speed averages within/above `~135–195 km/h` and FOV `~95°–122°`; slow `<= 80 BPM` tracks glide in `~80–125 km/h` and `~70°–92°` during verses while surging strongly (`~175–225 km/h`, `~115°–135°`) at climaxes; quiet high-BPM openings/valleys stay calm; beat-locked tunnel rings maintain `<= 35 ms` accuracy; comfort & `>= 50%` Living Star framing hold `100%`.
  - Distant AA shader/post structural invariants: `FXAA_FRAG` + `ldrTarget` wired in `post.ts`, HiDPI MSAA enabled (`DPR > 1.25`), zero `ign` pixel-hole `discard` in world/far materials, `fwidth` rail AA in `RIBBON_FRAG` / `FAR_RIBBON_FRAG`.
- `npm test`: Full test suite passes with zero regressions in `Voxel Dreamscape`, `Synthwave Dimension`, or shared infrastructure.
- `npm run build`: Production TypeScript check and Vite bundle succeed cleanly.

---

## 3. Manual WebGL 2 Visual Verification Checklist (Standard & HiDPI)

Start backend and frontend dev servers (`npm run server` + `npm run dev` in separate terminals) and test **The Solar Loom** on:
- **Track A (Fast driving `>= 128 BPM` multi-climax track with a quiet intro or breakdown and calm ending)**
- **Track B (Slow downtempo `<= 80 BPM` track with an energetic climax, or beatless ambient track)**
- **Track C (Dynamic-buildup track from the former Comet ~15–20% subset)**

Verify at `1080p` (`60 FPS` sustained, both `1×` DPR and `1.5×/2×` HiDPI scaling, zero WebGL/console errors):
1. **Comet Removal (`US4`)**: Confirm zero Comet/Meteor sightings on any track (including Track C in local DEV); confirm Track A/B still showcase the Relativistic Black Hole on its subset while Track C runs seamlessly with alternating Ring & Asteroid stretches and zero empty comet drops.
2. **Distant Anti-Aliasing (`US3`)**: Inspect far curved glass highway edges and glowing rails, distant mega-rings, floating obsidian rings, distant conduits, and distant asteroids — confirm smooth contours with zero severe jagged stair-stepping, zero crawling rail flicker, and zero stippled pixel-hole patterns while keeping foreground circuits and stars razor sharp.
3. **Blue → Yellow → Red Star & World Harmony (`US2`)**: Watch the Living Star, cast sunlight, track rails, ring accents, close nebula clouds, and glass highway reflections transition smoothly from **Blue** (calm openings/valleys) through luminous **White-Gold → Golden Yellow** (moderate active sections) to **Orange → Crimson Red** (climaxes) and cool cleanly back toward Yellow/Blue during mid-song breakdowns and calm endings — zero purple/violet, pink/salmon, emerald-green, or olive-green casts on foreground elements.
4. **Musical Pace Speed & FOV (`US1`)**: Confirm fast-tempo Track A feels brisk and expansive (`~135–195 km/h`, `~95°–122°`) from active verses onward (not sluggish until the final climax), pulls back smoothly in quiet openings/valleys, surges cleanly at climaxes (`<= 240 km/h`, `<= 139°`), stays tightly beat-locked through tunnel mega-rings, and contrasts noticeably against slow-tempo Track B's calmer verse cruise (`~80–125 km/h`, `~70°–92°`) and strong climax surge.
