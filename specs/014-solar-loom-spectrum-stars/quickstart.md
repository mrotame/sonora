# Quickstart Validation Guide: The Solar Loom v14

**Branch**: `014-solar-loom-spectrum-stars` | **Spec**: [spec.md](./spec.md) | **Data Model**: [data-model.md](./data-model.md) | **Contracts**: [contracts/](./contracts/)

## 1. Prerequisites

- Node.js `>= 24` (native TypeScript type stripping + `node --test`).
- Installed npm dependencies (`npm ci` if fresh clone).
- For optional live browser GPU visual inspection: local dev servers (`npm run dev` + backend acquisition server) and a WebGL 2-capable browser.

## 2. Automated Verification Gates

Run the three mandatory repository gates from the workspace root after implementation:

```powershell
npm run typecheck
npm test
npm run build
```

**Expected outcomes**:
- `npm run typecheck`: passes cleanly across both `tsconfig.json` and `tsconfig.server.json`.
- `npm test`: `100%` of unit tests pass across `tests/*.test.ts`, including:
  - **Multi-band spectrum (`tests/analyze.test.ts`)**: `analyzeTrack` separates isolated `80 Hz` bass, `800 Hz` midrange, and `5,000 Hz` treble tones into corresponding logarithmic bands, keeps silent tracks at `0`, preserves bit-exact parity of the 5 baseline tracks (`energy`, `bass`, `mid`, `high`, `flux`), and maintains deterministic `Timeline.evaluateSpectrum(t, out)`.
  - **Highway & spectrum analyzer (`tests/solar-loom.test.ts`)**: `solarLoomLogic.version === 14` with `stableSongSeed: true` parity across `v8..v14`; `RIBBON_FRAG` and `FAR_RIBBON_FRAG` share `SPECTRUM_STRIP_GLSL` / `uSpectrum[16]`, remove legacy `circuitPattern` / `trussDiag` / `redLines`, and preserve side LED rails and reflections; `sampleSpectrumAt` reproduces identical band vectors regardless of evaluation order.
  - **Starfield & cosmic dust (`tests/solar-loom.test.ts`)**: `SKY_DOME_FRAG` evaluates `fwidth(gDir)` before branching, applies energy-conserving pixel-footprint filtering across all star layers, and uses slow per-star phase modulation; `DUST_VERT` / `DUST_FRAG` use slow drift frequencies without audio-transient strobing.
  - **Ending Living Star stability (`tests/solar-loom.test.ts`)**: smooth continuity (no step jumps in `starHeat`, `valley`, `buildup`, `climaxWeight`, `starCoronaEnvelope`, `starProminenceEnvelope`, or `computeFovCompensatedStarRadiusRad`) across final `15 s` and `5 s` epilogue for calm fade-out, intense climax, abrupt cut, and trailing-silence tracks; hue-purity and balanced white-crossover luminance verified across `heat ∈ [0, 1]`.
  - **Sibling isolation (`tests/world.test.ts`, `tests/voxel.test.ts`)**: zero regressions in `Synthwave Dimension` and `Voxel Dreamscape`.
- `npm run build`: completes `typecheck` + `vite build` cleanly with zero errors.

## 3. Live Visual & GPU Inspection Scenarios

Start the local app (`npm run dev` + backend) and launch **The Solar Loom** on tracks covering:
1. **Dynamic multi-band track** (distinct bass drops, midrange vocals/synths, hi-hats/percussion, and transitions across Blue → White → Gold → Orange → Crimson):
   - Verify the outer smoked-glass deck has zero irregular circuit/truss lines while both side LED rails and reflections remain intact (`SC-001`).
   - Verify the crisp luminous white center spine and symmetric mirrored segmented neon bars (`bass → mid → treble → mid → bass`) extend continuously from foreground to far horizon dissolve and match the active thermal palette (`SC-001`, `SC-002`).
2. **Wide FOV sweeps (`62°–139°`), banked turns, and `360°` corkscrew rolls**:
   - Confirm zero rapid pixel-popping ("chuvisco") in distant background stars and no fast strobing in cosmic dust particles, while background stars pulse gently and slowly (`SC-003`).
3. **Track endings (calm fade-out, high-energy abrupt ending, trailing silence)**:
   - Observe the final `15 s` of music through the `5 s` fade-to-black epilogue and confirm zero sudden Living Star radius snaps, corona/sunbeam jitters, or white-crossover bloom flashes (`SC-004`).
   - Confirm steady `60 FPS` at `1080p` (`SC-005`).
