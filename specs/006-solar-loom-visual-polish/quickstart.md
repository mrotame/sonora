# Phase 1 Quickstart & Verification Guide: The Solar Loom v6

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Contracts**: [scenario-interfaces.md](./contracts/scenario-interfaces.md)

This guide defines the mandatory automated verification gates and live WebGL 2 GPU visual validation steps that prove all eight v6 improvements work end-to-end with zero regressions.

---

## 1. Prerequisites

- Node.js `>= 24` (`node -v`)
- Dependencies installed via `npm ci` or `npm install` (lockfile: `package-lock.json`, zero new dependencies added)
- Chromium/Firefox/Edge with WebGL 2 enabled (for live GPU visual checks)

---

## 2. Automated Verification Gates (Mandatory Before Completion)

Run all three mandatory quality gates from the repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```powershell
npm run typecheck
npm test
npm run build
```

### Expected Automated Outcomes
1. **`npm run typecheck`**: Exits `0` across both `tsconfig.json` (client + Worker + scenarios) and `tsconfig.server.json` (Node server + tests), with zero TypeScript errors.
2. **`npm test`**: Exits `0` across all test files in `tests/*.test.ts` (including `tests/solar-loom.test.ts`, `tests/voxel.test.ts`, `tests/synthwave.test.ts`, and core pipeline/server tests):
   - **Existing invariants preserved:** `INV-01`–`INV-08` (updated for `version: 6` and relaxed turning comfort bounds `<= 20°/s`, `<= 35°/s²`; zero regression on `Voxel Dreamscape` and `Synthwave Dimension`).
   - **New v6 invariants passing (`tests/solar-loom.test.ts`):**
     - `INV-09`: Free off-center orbital climbs (`pitch > 28°`), deep dives (`pitch < -28°`), wide left/right sweeps (`|yaw| > 42°`), calm non-silent off-center freedom, distinct paths across contrasting acoustic profiles, `100%` `>= 50%` living-star visibility (`projectStarToReferenceNdc`), and `100%` compliance with `ω_turn <= 20°/s`, `α_turn <= 35°/s²`, `ω_roll <= 60°/s`, `α_roll <= 60°/s²`.
     - `INV-10`: Scenario-isolated beat detection in `src/scenarios/solar-loom/beats.ts` accurately detects synthetic `90 / 120 / 140 BPM` grids, pulses cleanly (`> 0.75` peak, `< 0.35` trough), degrades smoothly on beatless ambient tracks, returns `0` on silent tracks, reconstructs identically out of order, and contains zero imports from sibling scenarios.
     - `INV-11`: Every `rings` span in `corridorZoneSpans` (cool, warm, hot/climax, slow, and `< 30 s` short tracks) emits `>= 10` floating off-track rings (`obsidianTori`), `0` inside `asteroids` or silent tracks, zero cross-seam duplicates, non-overlapping spacing, `>= 10.0 m` track clearance at peak `+18%` beat expansion (`>> 6.0 m` eye safety cylinder), while preserving existing `3–5` mega-ring portals.
     - `INV-12`: Across `100%` of timestamps on full, short, and silent tracks, `3–4` spiral galaxies remain visible on screen in staggered distant-to-near progression (`<= 8` active pool slots), `100%` of concurrent pairs satisfy `angularSeparationRad >= 1.4 * (rA + rB) + 6°` (plus `>= 24°` star & `>= 28°` BH clearance), and `0` galaxies fade out while `isGalaxyInsideScreen(..., 1.90)` is `true`.
     - `INV-13`: `solarLoomLogic.version === 6`, byte-identical determinism across repeated runs, and zero divergence under out-of-order arbitrary-time evaluation.
3. **`npm run build`**: Exits `0` with clean Vite production bundle and zero warnings/errors introduced by scenario changes.

---

## 3. Scenario Isolation Sanity Check

Confirm zero modifications outside `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and synchronized docs:

```powershell
git status --short
```

Verify that `src/scenarios/voxel/`, `src/scenarios/synthwave/`, `src/scenarios/types.ts`, `src/scenarios/solar-loom/post.ts`, `src/experience/`, `src/world/`, `src/audio/`, `server/`, and `package.json` show zero unintended edits.

---

## 4. Live WebGL 2 GPU Visual Validation Checklist

Start the local dev server (`npm run dev` alongside `npm run server` if testing live YouTube URLs) and test **The Solar Loom** with at least three contrasting tracks (a rhythmic percussive track, a calm/cool melodic track, and an intense high-energy track):

| Check | Visual Acceptance Signal | Spec Ref |
| --- | --- | --- |
| **1. Free Orbital Highway** | Route climbs steeply, dives deeply, and sweeps far left/right without pulling back toward the solar center (including during calm verses), while `>= 50%` of the fixed living star stays visible on screen even during `360°` rolls. | `US1`, `FR-012`–`FR-014` |
| **2. Abundant Beat-Synced Floating Rings** | Every dedicated ring stretch displays `>= 10` smaller floating rings off the highway (separate from the track-encircling portals); on each musical beat, all visible floating rings glow noticeably brighter and pulse outward with a crisp resonant rim vibration, settling cleanly between beats. | `US2`, `FR-008`–`FR-011` |
| **3. Sunlit Shadowed Ice Asteroids** | In cool asteroid stretches (close, mid, and far), ice asteroids reflect bright starlight on sunlit facets while back faces fall into dark cool shadow with crisp faceted volume and zero glowing outline/aura. | `US3`, `FR-005`, `FR-007` |
| **4. Dark Matte Fire Asteroids** | In hot asteroid stretches (close, mid, and far), fire asteroids show visibly darker, low-reflectivity volcanic stone carved by fewer, sparser, intensely luminous molten lava veins, with unchanged rock shapes and sizes. | `US3`, `FR-006`, `FR-007` |
| **5. Spaced, Balanced, Off-Screen-Exit Galaxies** | Always `3–4` spiral galaxies visible in staggered small/distant to large/closer depth with wide sky separation (never bunched together); smaller galaxies stay crisp and legible without whiteout blur; zero galaxies fade out or vanish while still visible on screen (even during sweeping turns and peak climax FOV). | `US4`, `FR-001`–`FR-004` |
| **6. Smoothness & Zero Regression** | Smooth `60 FPS` target at `1080p`, zero WebGL shader/console errors, clean exit disposal back to HomeScreen, and unchanged playback in `Voxel Dreamscape` and `Synthwave Dimension`. | `US5`, `FR-015`, `FR-016` |
