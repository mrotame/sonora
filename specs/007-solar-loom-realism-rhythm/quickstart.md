# Phase 1 Quickstart & Verification Guide: The Solar Loom v7

**Feature**: `specs/007-solar-loom-realism-rhythm/spec.md`  
**References**: [data-model.md](./data-model.md) · [contracts/scenario-interfaces.md](./contracts/scenario-interfaces.md)

---

## 1. Prerequisites
- Node.js `>= 24` with dependencies installed (`npm ci` / existing `node_modules` with `three@0.187.0`).
- No new packages, environment variables, or backend changes required.

---

## 2. Mandatory Automated Verification Gates

Run all three Constitution gates from repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```powershell
# 1. Strict TypeScript check (client + worker + server)
npm run typecheck

# 2. Full automated invariant & regression suite (Solar Loom + Voxel + Synthwave + core)
npm test

# 3. Production Vite build
npm run build
```

### Expected Automated Outcomes
- `npm run typecheck`: `0` errors across `tsconfig.json` and `tsconfig.server.json`.
- `npm test`: `100%` pass across all test files, including:
  - `tests/solar-loom.test.ts`:
    - `solarLoomLogic.version === 7` and deterministic arbitrary-timestamp reconstruction (`INV-01`, `INV-07`).
    - `INV-15` (Tunnel Beat-Exit Sync): `detectSolarLoomBassBeats()` locks onto `96`/`128`/`150` BPM synthetic kick tracks; eligible tunnel discs exit the curved 3D viewing frame within `<= 50 ms` of `beatTime + 0.095 s`; adjacent spacing `>= 16.0 m`; beatless stretches fall back to even spacing; `0` secondary collar hoops in `ZONE_RINGS`; `< 1e-6 m` near ↔ far parity; `>= 10` floating off-track rings preserved outside the tunnel shell.
    - `T012` (Shader & Texture Contracts): analytical crater gradients (`evalCratersAnalytical`, zero `perturbCraterNormal`), `vObjToWorldN`, continuous normal clamping, geometric `geoSunGate`, `facetN` before `discard`, `noiseTex.generateMipmaps = true`, steady always-lit `RING_FRAG`, and `PREMULTIPLIED_PRESERVE_ALPHA` + `uMorphology` + `diskEnv`-gated H-II knots in `GALAXY_FRAG`.
    - `INV-12` (Persistent No-Despawn Galaxies): `tiltRad ∈ [25°, 72°]`, all 3 morphologies (`0, 1, 2`), distant emergence radius `~1.5°–3.0°`, `visibility === 1.0` forever after `fadeInS` (`0` fade-outs across free-look & `21:9`), `3–4` forward-visible staggered galaxies, `>= 1.4*(rA+rB)+6°` separation, `>= 24°` star & `>= 28°` BH clearance, and monotonic `galaxyJourneyClock(t, path)`.
  - `tests/voxel.test.ts` & `tests/synthwave.test.ts`: `100%` unchanged and passing (strict cross-scenario isolation).
- `npm run build`: clean bundle emitted to `dist/` with `0` errors.

---

## 3. Live GPU / Browser Visual Verification Checklist

Start the local dev server (`npm run dev`, plus `npm run server` if testing live URL acquisition) and run **The Solar Loom** on at least:
1. A steady-tempo rhythmic track (`~110–130 BPM`) with calm and climax sections.
2. A calm/ambient or cool-regime track (triggers glacial ice asteroids).
3. A short track (`< 30 s`) or fast track (`>= 150 BPM`).

Verify visually at `1080p` (and if available, ultrawide `21:9` window resize):
- [ ] **Smooth Cratered Asteroids (US2 / SC-002)**: Inspect small (`~2–4 m`), medium, and large (`~20–32 m`) basaltic, volcanic fire, and glacial ice asteroids at close fly-by, mid-range, and distant approach — confirm `0` blocky salt-and-pepper silhouette speckles, `0` white dot rings on shadowed ice craters, `0` mid-range texture shimmer, and preserved dark matte volcanic stone + sparse blazing lava veins.
- [ ] **Beat-Synced Tunnel Discs (US1 / SC-001)**: Inside Dedicated Ring Stretches across calm (`~65°` FOV) and climax (`~135°` FOV) passages, confirm the continuous corridor of chamfered tunnel discs sweeps past the screen borders right on the bass/kick beat with steady always-lit neon illumination (zero beat strobing), zero fixed-spacing secondary collar hoops clashing with the beat, seamless horizon-to-foreground continuity, and `>= 10` floating off-track rings pulsing/vibrating around the corridor.
- [ ] **Realistic Multi-Morphology Galaxies (US3 / SC-003)**: Confirm galaxies display distinct grand-design, barred, and flocculent morphologies spanning `25°–72°` oblique angles, genuinely dark absorbing dust lanes crossing golden bulges and background nebulae, `0` detached pink blobs floating outside the disk, and shimmer-free crispness on tiny distant newcomers.
- [ ] **Zero Mid-Screen Galaxy Disappearances (US4 / SC-004)**: Pan aggressively with mouse/touch look (`±65°` horizontal, `+55°/-30°` vertical) and resize to ultrawide `21:9` while tracking approaching galaxies from distant small arrival through lateral passage and behind the camera — confirm `0` fade-outs or sudden vanishes while `3–4` spaced galaxies continuously approach ahead.
- [ ] **Performance & Cleanup (US5 / SC-005)**: Monitor `#stats` overlay — confirm `60 FPS` pacing at `1080p`, bounded draw calls/triangles, and clean return to `HomeScreen` with zero WebGL console warnings/errors.
