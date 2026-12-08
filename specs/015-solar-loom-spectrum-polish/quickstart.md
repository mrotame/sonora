# Quickstart Validation Guide: The Solar Loom v15 Spectrum Polish

**Feature**: `015-solar-loom-spectrum-polish`

## 1. Automated Verification Gates (Mandatory)

Run from repository root:

```powershell
npm run typecheck
npm test
npm run build
```

All three commands must exit with code `0` (`tsc --noEmit` for both `tsconfig.json` and `tsconfig.server.json`, `node --test tests/*.test.ts` covering `tests/analyze.test.ts`, `tests/solar-loom.test.ts`, and sibling scenario suites with zero failures/skips, plus `vite build`).

## 2. Deterministic & Visual Property Checks (`tests/analyze.test.ts` & `tests/solar-loom.test.ts`)

Verify automated tests cover:
1. `solarLoomLogic.version === 15` and `stableSongSeed` parity across `v8..v15`.
2. Calm-passage vs. climax dynamic ratio on synthetic and real-envelope profiles (calm intro bands visibly active while climax headroom remains higher; silent intervals strictly `0`).
3. Arbitrary-timestamp `sampleSpectrumAt(analysis, t, out)` bit-exact reconstruction.
4. `SPECTRUM_STRIP_GLSL` invariants: zero `fract(uNorm * 8.0)` longitudinal segmentation, zero baseline stub offset at `effAmp = 0`, single exact `uRibbonHandover` cutoff in `RIBBON_FRAG` / `FAR_RIBBON_FRAG`, and preserved sky starfield / ending Living Star invariants.

## 3. Headless GPU Frame-by-Frame Verification

Capture `1 s` intervals across the reference audio (`EasD4DCtJbs.m4a`) via the review harness and regenerate full-song contact sheets:

```powershell
node .preview/solar-loom-review/capture.mjs frames_v15_1s 0 243 1
```

Inspect representative frames across all regimes:
- **Intro & Calm Moments (`t = 6s, 18s, 36s, 168s`)**: Mirrored horizontal bars visibly extend cleanly into the central smoked-glass lane with balanced midrange/treble activity and zero ghost ticks along the white spine.
- **Climax Drops (`t = 114s, 144s, 186s, 216s`)**: Bars expand to full lane width as clean solid glowing horizontal bars (no internal vertical grid lines) with crisp dark smoked-glass gaps between adjacent bars.
- **Mid-Range Curves & Handover (`t = 108s, 161s, 165s, 195s`)**: Smooth unbroken ribbon transition into the horizon dissolve with zero speckled moiré or `580 m` seam.
- **Performance & Console**: Zero WebGL shader warnings, zero runtime exceptions, steady `>= 60 FPS` at `1080p`.
