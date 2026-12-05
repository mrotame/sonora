# Quickstart Validation Guide — The Solar Loom v10 Cinema Polish

**Feature**: `specs/010-solar-loom-v10-polish`  
**Contracts**: [solar-loom-v10-contract.md](contracts/solar-loom-v10-contract.md) | **Data Model**: [data-model.md](data-model.md)

---

## 1. Prerequisites

- Node.js `>= 24` with npm (`package-lock.json` pinned dependencies; zero new packages required).
- Local `yt-dlp` on `PATH` (for live local dev playback of YouTube tracks).
- Desktop WebGL 2 GPU browser (Chrome/Edge) at `1080p` (`1920×1080`) for final visual & `60 FPS` verification.

---

## 2. Automated Verification Gates (Pure Node + TypeScript + Build)

Run from repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```powershell
# 1. Fast targeted Solar Loom v10 invariant & contract suite (~45-55 s)
node --test tests/solar-loom.test.ts

# 2. Strict TypeScript check across client and server tsconfigs
npm run typecheck

# 3. Full automated repository test suite (all 10 suites, verifying 0 regressions in Voxel/Synthwave)
npm test

# 4. Production bundle build (includes typecheck + Vite build)
npm run build
```

### Expected Automated Outcomes
- `solarLoomLogic.version === 10` and `stableSongSeed === true` with bit-exact cross-version `Seed` parity (`v8 === v9 === v10`).
- Living Star FOV compensation bounded at `STAR_MAX_RADIUS_DEG = 22.5°` (`0.70` compensation), zero quad clipping (`<= 76°`), tiered non-corkscrew framing (`ndcY >= -0.05` when `|roll| <= 25°` including pre-climax transitions; `ndcY >= -0.12` at steep pure bank peaks `|roll| > 25°`).
- Comet/Meteor sweeps `>= 35°` across the forward sky, stays `>= 18°` from the Living Star center and `>= 240 m` from the highway, keeps `visibility >= 0.95` at anchor, and builds slimmed ion core + curved outer dust tail geometry.
- Megastructure conduits emit `0` instances across active Comet windows `[startS, endS]`, maintain `>= 180 m` lateral clearance in both Asteroid Stretches and non-comet open-sky buffers, and bind live `uStarRadiusRad` solar-disc clearing in `SPIRE_FRAG`/`FAR_SPIRE_FRAG`.
- Corridor choreography narrows Comet reserve to `[anchor - 6 s, anchor + 8 s]`, keeps `0` unintended non-comet post-intro gaps `> 22 s`, preserves strict `rings <-> asteroids` alternation with energetic variety, and extends `> 30 s` climaxes up to `36 s`.
- Thermal palette preserves high chroma across `heat ∈ [0.25..0.42]` (no gray-olive dead zone) and satisfies `R > G > B` at `heat = 1.0` (no salmon-pink ACES shift).
- All 10 test suites (`npm test`), `npm run typecheck`, and `npm run build` exit `0` with `git diff` strictly isolated to `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and official `docs/`.

---

## 3. Live `1080p` GPU Visual & `60 FPS` Verification Checklist

Start the local backend and frontend in separate terminals:

```powershell
npm run server
npm run dev
```

Open the app in a WebGL 2 browser, select **The Solar Loom**, and play an energetic multi-climax track (such as *Automatica* — Nigel Stanford) plus a quiet ambient track:

1. **Opening (`0–20 s`, `SC-006`, `SC-009`)**: Spotless opening (zero ice crystals/conduits/rings); zero dotted side-curve rail stitching on distant highway; subtle horizontal solar streak (no pinwheel spokes); cohesive galactic nebula band (`65%–70%` dark vacuum); dark-graphite-matched curved side fins.
2. **Cool Asteroid Stretch (`~32–58 s`, `SC-002`, `SC-009`)**: Large backlit cool asteroids show subtle crater relief and razor-thin solar-facing eclipse rim (no `100%` flat black cutouts, no `360°` halo); zero conduits cutting the star; Asteroid conduits pushed far back (`>= 180 m`).
3. **Mid-Range Transition & Cool Ring Stretch (`~64–95 s`, `SC-003`, `SC-005`, `SC-006`)**: Vibrant aqua-turquoise → champagne-amber progression (zero gray-olive dead zone); zero rainbow bands inside cool mega-rings; zero coiled-spring distant rings along curves.
4. **Comet/Meteor Showcase & Post-Drop Entry (`~90–120 s`, `SC-002`, `SC-004`, `SC-007`)**: Comet visibly sweeps diagonally across the sky `>= 18°` clear of the star with slender turbulent core, curved outer dust tail, clean Ice → warm white-gold → Fire color (no violet-pink), vivid spark wake, zero conduits during the entire comet window, and prompt corridor entry right after `anchor + 8 s`.
5. **Climax 1 & Mid-Track Pacing (`~128–186 s`, `SC-001`, `SC-007`, `SC-008`)**: No `> 22 s` empty open-sky voids; pre-climax level flight (`~186 s`) keeps Living Star strictly above the deck (`>= 47.5%`).
6. **Climax 2 (`~187–222 s`, `SC-001`, `SC-003`, `SC-008`)**: Thermonuclear Red Giant glows incandescent orange-gold to deep crimson-maroon (zero salmon-pink), commanding `22.5°` presence with clean single outer edge; seamless `360°` organic mega-ring plasma (zero 9-o'clock seam, zero zigzags, zero flat white blocks) covering the climax through `~222 s`; Black Hole (in DEV mode or BH production track) shows zero quad clipping at `133°–139°` FOV corners and one clean front equatorial crossing; pure `±50°` banks stay `>= 44%` star height.
7. **Calm Ending & Exit (`~222–238 s`, `SC-005`, `SC-006`, `SC-009`)**: Smooth chroma-rich cool-down (no sterile silver-gray); distant highway melts cleanly without a white spear; elongated axial solar sheen preserves deck circuit legibility; sustained `60 FPS` @ `1080p` (~45 avg draw calls) and zero console/WebGL errors on exit.
