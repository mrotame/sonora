# Quickstart & Validation Guide: The Solar Loom v4 Refinements

**Feature**: `004-solar-loom-visual-refinements`  
**Date**: 2026-12-02

Use this guide after implementation to verify every automated invariant (`SC-001`–`SC-007`), build gate, and live WebGL 2 visual check.

---

## 1. Prerequisites

- Node.js `>=24` installed (`node -v`).
- Dependencies already installed via `npm ci` / `npm install` (zero new packages added for v4).
- Modern desktop browser with WebGL 2 enabled for live GPU visual checks.

---

## 2. Mandatory Automated Verification Gates

Run all three mandatory quality gates from the repository root (Windows PowerShell):

```powershell
npm run typecheck
npm test
npm run build
```

**Expected results**:
- `npm run typecheck`: exits `0` across both `tsconfig.json` and `tsconfig.server.json`.
- `npm test`: exits `0` across all test files (including `tests/solar-loom.test.ts` v4 invariants and unchanged `tests/synthwave.test.ts`, `tests/voxel.test.ts`, and audio/timeline/backend suites).
- `npm run build`: exits `0`, producing clean Vite bundle without warnings or unresolved imports.

---

## 3. Automated Invariant Coverage Matrix (`tests/solar-loom.test.ts`)

Confirm the following pure-logic invariant tests pass inside `npm test`:

| Spec Criterion | Invariant Verified in Pure Node Tests |
| :--- | :--- |
| **SC-001** | `CELESTIAL_ROLL_COUPLING === 1` (`MAX_CELESTIAL_ROLL_RAD` removed); `syncCelestialCamera` locks `celestialCamera.quaternion` identically (`1:1`) to `camera.quaternion` across banked turns and `360°` corkscrews while keeping corkscrew minimum duration `>= 8.0 s` and comfort bounds (`ω_roll <= 60°/s`) unchanged. |
| **SC-002** | `evaluateCometFlyby()` maintains `camDistanceM >= 580 m` (target `600–950 m`) across 100% of the comet window, keeps `ionDir === -starDir` and `dot(ionDir, dustCurve) ≈ 0`, and returns bit-identical state for arbitrary out-of-order timestamps (`t = 90 → 12 → 90`). |
| **SC-003** | `kerr-black-hole` window duration stays within `14–26 s` (`<= 18%` of full-length tracks); `computeBlackHoleFlyby()` places the black hole on the flank opposite `starDir`, enforces `minTrackClearanceM >= 360 m` across the entire climax path span, stays `<= 1,850 m` at entry (zero far-plane clipping), and crosses behind/lateral by `endS`. |
| **SC-004** | Hot track regions (`starHeat >= 0.42` or `climaxWeight >= 0.42`) produce strictly `0` `G4b` ice crystals; calm/cool tracks (without `asteroid-belt`) and completely silent tracks (`Q3 = Option B`) reliably produce `crystals.count > 0` with `>= 10.0 m` surface clearance and `0` cross-segment duplicates. |
| **SC-005** | `analysis.galaxies` schedules `4–7` galaxies on full-length tracks (`2–3` on short `< 30 s` tracks, `2` on silent tracks), `<= 2` active concurrently (outside brief fade overlap), angular radius `5.5°–9.5°`, clearance `>= 28°` from star and `>= 32°` from BH approach bearing; `galaxySpinPhase` is strictly monotonically non-decreasing, accelerates with rhythmic flux/energy, and reconstructs identically out of order. |
| **SC-006** | Inside every mega-ring portal `[startD - 45 m, endD + 45 m]` breathing zone: `0` `G2b` collars, `0` `G3b` tori, `0` close `G3c` spires (`latDist < 105 m`), and `0` large/central `G4a` asteroids (`rCenter < 42 m || diameter > 18 m`). Intense segments enforce `climaxFocus` hero budgeting, climax portals use `3–4` rings spaced `31 m`, peak asteroid diameters stay `<= 32 m`, and calm/moderate segments remain unaffected. |
| **SC-007** | `solarLoomLogic.version === 4`; byte-identical reproducibility across repeated runs and arbitrary timestamp seeks; strict `G1..G8` parameter isolation in `interpret()`; zero regressions in Synthwave Dimension and Voxel Dreamscape tests. |

---

## 4. Live GPU Visual Verification Walkthrough

Start the local development stack to inspect real WebGL 2 rendering in the browser:

```powershell
npm run dev
```

*(If acquiring tracks via the local backend during manual testing, also start `npm run server` in a second session.)*

Verify across **3 contrasting audio profiles** (silent/calm ambient, dynamic rock/electronic with strong climaxes & corkscrews, and percussive/sub-bass heavy track):

1. **Corkscrew Rotation (`SC-001`)**: Watch a full `360°` corkscrew roll — verify the living star, crepuscular rays, nebulae, and galaxies spin continuously `360°` in exact `1:1` lockstep with the track with zero flickering or border snapping.
2. **Ionic Comet (`SC-002`)**: On a track triggering the comet, observe from straight ahead and while looking `±45°` sideways — verify textured sunlit/shadowed nucleus, parabolic bow-shock coma, straight cyan filamentous ion tail, curved translucent silver-violet dust tail with stars clearly visible behind it, subtle sparkling debris, zero flat plane seams, and clean mid-far distance well away from pillars/rings.
3. **3D Fly-By Black Hole (`SC-003`)**: On a track triggering the black hole, confirm it stays absent during calm valleys, emerges smoothly ahead on the side opposite the star during the climax buildup, grows naturally by 3D perspective with real parallax, passes cleanly behind foreground rings/track, gently softens solar corona during peak framing, sweeps off the lateral screen edge with lensing fading smoothly to zero, and disappears completely behind the viewer within `~14–26 s`.
4. **Cool-Exclusive Ice Crystals (`SC-004`)**: Confirm calm/cool stretches (and silent audio) display noticeably rich yet clean 3D faceted ice crystals and icy micro-flecks, while hot golden-crimson/red-giant peaks show **zero** 3D ice crystals and only warm golden-amber near-viewer stardust.
5. **Deep-Space Nebulae & Galaxies (`SC-005`)**: Pan around `360°` — verify `65%–80%` clean velvet-black starfield, restrained `20%–35%` fixed high-definition dark dust pillars with crisp thin star-lit ionization rims (zero mixing-liquid swirls) that recolor smoothly across blue/gold/crimson moods, and enlarged detailed spiral galaxies visibly rotating forward with musical beats while fading in and out across the track.
6. **Climax Clarity & Calm Preservation (`SC-006`)**: Compare calm/moderate stretches (familiar density) against peak climaxes — confirm mega-ring portals have clean breathing room with distinct dark titanium bevels and no boulders blocking the ring opening or competing wall of simultaneous pillars/tori/collars.
7. **Smoothness, Cleanup & Regression (`SC-007`)**: Monitor FPS readout (`#stats` in dev mode) targeting `60 FPS` at `1080p`, exit and re-enter experiences confirming zero WebGL errors or memory leaks, and run quick playback sanity checks in **Synthwave Dimension** and **Voxel Dreamscape**.
