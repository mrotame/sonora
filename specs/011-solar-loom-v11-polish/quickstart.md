# Quickstart Validation Guide: The Solar Loom v11

**Feature**: `specs/011-solar-loom-v11-polish` | **Date**: 2026-12-08  
**References**: [data-model.md](data-model.md) | [solar-loom-v11-contract.md](contracts/solar-loom-v11-contract.md)

---

## 1. Prerequisites

- Node.js `>= 24` (native TypeScript type stripping) and `npm` with installed dependencies (`package-lock.json` unchanged).
- Optional for live local visual verification: `yt-dlp` on PATH (for local dev audio acquisition) and a WebGL 2-capable desktop browser at `1080p`.

---

## 2. Automated Verification Gates (Mandatory Before Completion)

Run all three verification commands from the repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```powershell
npm run typecheck
node --test tests/solar-loom.test.ts
npm test
npm run build
```

### Expected Automated Outcomes
- `npm run typecheck`: Exits `0` across both `tsconfig.json` and `tsconfig.server.json`.
- `node --test tests/solar-loom.test.ts`: `100%` pass, verifying all v11 pure-module and shader contracts in [solar-loom-v11-contract.md](contracts/solar-loom-v11-contract.md):
  - `solarLoomLogic.version === 11`, `stableSongSeed === true`, bit-exact ADR 0013 song-signature parity with `v8/v9/v10`.
  - Out-of-order timestamp reconstruction (`t = 120 -> 15 -> 75 -> 120`) produces bit-identical Comet, corridor, ring, and Black Hole states.
  - Comet/Meteor off-screen entry (`> 5%` outside `16:9` frame at live FOV), `<= 4.0°` angular step per `0.1 s`, `>= 18.0°` star clearance, and verified dual-branch exits (`> 2,000 m` deep-space retreat on calm/moderate tracks; opposite-side `>= 120 m` lateral pass to `< -600 m` behind camera on fast `>= 165 km/h` strong orange/crimson `>= 0.65` tracks).
  - Tunnel mega-ring beat alignment (`>= 90%` within `<= 35 ms`, zero `+95 ms` lag), steady `1×`/`2×` rhythmic cadence (`stddev <= 45 ms`) with `>= 16.0 m` clearance, and smooth beatless fallback.
  - Multi-climax parity (`>= 1` Ring climax & `>= 1` Asteroid climax with strict alternation), Comet drop open-sky gap `<= 16 s` past anchor, horizon-distance `introPhysicalStartS`, `canyonPillars` intro gate + `>= rxScale + 26 m` track clearance, Black Hole `>= 18°` asteroid clearance + zero corkscrew overlap across `anchor ± 5.5 s`, and olive-free thermal palette (`G <= max(R, B) + 0.035` across `[0, 1]`) + calm-ending cool-down (`<= 0.14`).
  - Zero cross-scenario imports (`voxel`, `synthwave`) and zero changes outside `src/scenarios/solar-loom/`.
- `npm test`: Full test suite passes with zero regressions in sibling scenarios or shared infrastructure.
- `npm run build`: Production TypeScript check and Vite bundle succeed cleanly.

---

## 3. Manual 1080p WebGL 2 Visual Verification Checklist

Start the local dev backend and frontend (`npm run dev:server` + `npm run dev` in separate terminals) and launch **The Solar Loom** on at least two contrasting tracks:
- **Track A (Energetic multi-climax rhythmic track with a calm ending)** — tests dual-climax Ring + Asteroid acts, fast orange/crimson Comet overtake (in `IS_DEV` both Comet and Black Hole spawn in separated windows), beat-locked tunnel rings at both calm (`70–95 km/h`) and climax (`180–230 km/h`) speeds, Black Hole staging, corkscrew framing, and calm-ending cool-down.
- **Track B (Calm / moderate melodic or ambient track)** — tests calm-passage forward deep-space Comet acceleration into far draw distance, cool-regime dome nebulae, translucent ice crystals, and steady slow/beatless ring pacing.

Verify at `1080p` (`60 FPS` sustained, zero WebGL/console errors):
1. **Comet/Meteor (`US1`)**: Enters rapidly from completely off-screen, arcs smoothly into center without jumping near the Living Star or freezing mid-screen, then visibly accelerates into distant deep space (Track B) or decelerates past the opposite side behind the camera (Track A).
2. **Tunnel Ring Beat Sync (`US2`)**: Consecutive track-encircling mega-rings whoosh past dead-on with the kick/beat across calm (`2×` steady cadence) and fast (`1×` cadence) stretches with zero late lag or irregular beat drops.
3. **Star Corona & Horizon Purity (`US3`)**: Zero dark conduit bars across the Living Star or its corona halo; distant conduits soften into nebula haze and fade cleanly; zero coiled-spring far ring stacks; zero floating rings silhouetting the star; zero stitch dots, curved floating hooks/sickles, or sharp straight spear tips on the far highway.
4. **Pacing & Transitions (`US4`)**: Post-intro structures after `t = 20.0 s` glide organically out of the far horizon; multi-climax Track A experiences both incandescent Ring and volcanic Asteroid climaxes; no `30+ s` empty Comet drop; corkscrew rolls keep the Living Star mostly clear of the deck; zero distant small asteroid speckles across the star during open/ring stretches.
5. **Material Craft (`US5`)**: Diagonal deck engraving fades cleanly with distance; sleek dark titanium-graphite aerodynamic edge fins replace lilac horns; smoked glass keeps deck circuitry crisp over mega-ring lower arcs; cool sky nebulae read as silky multi-scale astronomical veils (`65%–70%` dark void); zero blocky stair-step seams where close nebula clouds meet the glass track; cool ice crystals sparkle as elongated dark translucent prisms; close (`< 120 m`) volcanic asteroids display narrow crimson-rimmed, amber-white-cored tectonic fissures.
6. **Black Hole & Finale (`US6`)**: Black Hole peak sits cleanly framed in an uncluttered `>= 18°` asteroid-free pocket during banked flight (not mid-corkscrew); calm ending cools cleanly into serene deep-space blue with zero olive-green tint and a softly dissolving straight horizon.
