# Validation Quickstart: The Solar Loom Contour & Occlusion Fixes (`013`)

**Feature**: `specs/013-solar-loom-contour-fixes` | **Date**: 2026-12-08  
**Spec**: [spec.md](spec.md) | **Contracts**: [contracts/solar-loom-v13-contract.md](contracts/solar-loom-v13-contract.md)

---

## 1. Automated Verification Gates

Run all mandatory gates from the repository root (`c:\Users\Otame\Documents\dev\Sonora`):

```powershell
npm run typecheck
npm test
npm run build
```

All three commands must exit with status `0` and zero skipped or relaxed assertions. For fast iteration during implementation on scenario contracts:

```powershell
node --test tests/solar-loom.test.ts
```

---

## 2. Live GPU & Visual Verification (`https://www.youtube.com/watch?v=EasD4DCtJbs`)

### Prerequisites
- Local backend & frontend running (`npm run server` + `npm run dev` on Vite port), OR headless browser CDP against live `solar-loom` playback (real GPU WebGL 2 — e.g., ANGLE D3D11, avoiding SwiftShader fallback biases).

### Validation Runs
1. **Standard Display (`1x` DPR, `1920×1080` or `1896×954`, `4x` MSAA)**:
   - Launch `The Solar Loom` with `https://www.youtube.com/watch?v=EasD4DCtJbs`.
   - Capture frames and inspect zoomed nearest-neighbor crops across `t=12s..85s`:
     - **`t=12s` / `t=38s` (Distant Curved Track & Horizon Tip)**: verify dual neon rails stay separated and continuous (`0` beaded dot breakup, `0` horizontal cross-section band smear, `0` dark smoky smudges at curve tips).
     - **`t=38s` (Asteroids Over Sun Corona & Horizon)**: verify smooth asteroid perimeters without `1–2` px bright stair-step teeth and smooth solar-shaft silhouette edges without coarse `4×4`-pixel blocky haloes.
     - **`t=54s` (Asteroids Over Galaxy / Dark Space)**: verify both bright backlit rims and low-contrast dark-on-dark asteroid silhouettes render smoothly.
     - **`t=72s` / `t=85s` (Conduits, Floating Torus Rings & Tunnel Mega-Rings)**: verify continuous curved `1–3` px torus arcs (`0` beaded dot breakup), clean conduit silhouettes (`0` bright pixel spikes or striped `collar` noise), and strict front-to-back depth occlusion (`0` behind-spire torus over-draw and `0` zebra interior blending).
2. **HiDPI Display Coverage (`DPR = 1.5` at `1280×720` / `1920×1080` viewport)**:
   - Repeat capture at `deviceScaleFactor = 1.5` (`<= 2.8M` pixel budget retains `4×` MSAA) and confirm identical contour smoothness, zero `60 FPS` regression, and zero stipple pixel holes.
3. **Stateless Determinism Check**:
   - Jump directly to `t=38s`, `t=54s`, and `t=85s` out of order; verify pixel-identical visual state without frame-history ghosting.
