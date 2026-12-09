# Quickstart Validation Guide: The Solar Loom — Palette & High-Speed Spectrum

**Branch**: `016-solar-loom-palette-spectrum` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

## Prerequisites

- Node.js `>= 24` and installed npm dependencies (`npm ci` / `npm install` already completed).
- Workspace clean of unrelated edits; changes scoped to `src/scenarios/solar-loom/`, `tests/solar-loom.test.ts`, and `docs/`.

## Automated Verification Gates

Run all mandatory gates in sequence from the repository root:

1. **TypeScript Check**:
   ```powershell
   npm run typecheck
   ```
   Expected: exits `0` across both `tsconfig.json` and `tsconfig.server.json`.

2. **Unit & Invariant Tests**:
   ```powershell
   npm test
   ```
   Expected: all suites pass `100%`, including:
   - Hue-purity and luminance balance checks on `evalStarColors` and `SOLAR_PALETTE_GLSL` across `[0.00, 1.00]` with brief white crossover at `0.18` and active Golden Yellow over `[0.30, 0.56]`.
   - `starHeat` calibration checks confirming calm/silent/valley `<= 0.14` (Blue), medium-pace passages inside `[0.32, 0.56]` (Golden Yellow), intense builds in Solar Orange, climaxes `>= 0.88` (Red Giant Crimson), and `stableSongSeed` parity across `v8..v17`.
   - `SPECTRUM_STRIP_GLSL` and `SolarLoomScene` checks confirming `uTrackSpeedMs` binding, `24 → 12 → 6` octave merging, unbroken horizontal bars, and arbitrary-timestamp determinism.

3. **Production Build**:
   ```powershell
   npm run build
   ```
   Expected: Vite build completes cleanly with zero TypeScript or bundle errors.

## Visual & Motion Verification (Headless Browser / Live Preview)

Verify rendered output on representative tracks spanning calm openings, medium-speed grooves (`~110–130 km/h`), high-speed stretches (`~144 km/h` and `240 km/h`), and intense climaxes:

1. **Thermal Regimes**: Confirm calm passages appear Supernova Blue, medium-speed active sections render rich Golden Yellow (never white/gray), intense sections render Solar Orange, extreme climaxes burn Red Giant Crimson, and white appears only briefly during cool↔warm crossings.
2. **High-Speed Spectrum Continuity**: Sweep frames across `135–240 km/h` (specifically inspecting `~144 km/h` and peak `240 km/h` at `60 FPS` pacing) and verify center spectrum bars remain crisply separated and flow smoothly past the camera without freezing in place or crawling backwards.
