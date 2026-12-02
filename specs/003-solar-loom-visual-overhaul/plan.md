# Implementation Plan: The Solar Loom — Visual & Integration Overhaul (`solar-loom` v2)

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/003-solar-loom-visual-overhaul`) | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-solar-loom-visual-overhaul/spec.md`, grounded in the live browser visual audit against all 7 concept-art reference images in `docs/briefs/`.

---

## Summary

Deliver a complete integration and visual overhaul of **The Solar Loom** (`solar-loom`, incrementing deterministically from `version: 1` to `version: 2`) so the running WebGL 2 experience achieves authentic scenery, silhouette, lighting, material, and atmospheric fidelity to all 7 visual references in `docs/briefs/` while running smoothly at **60 FPS @ 1080p on modest desktop GPUs and modern mobile devices** (reducing sky shader cost by ~6× compared to alpha v1!).

The plan executes across five clean layers:
1. **Shared Infrastructure Wiring (`M-01`–`M-05`)**: Implement backward-compatible `TrackPath.poseAt?(t)` + local-frame look composition in `Experience.updateCamera()`, `ScenarioScene.attach?(ctx)`, `TimelineData.peakEnergyRms` + `spectralCentroidHz` in `analyze.ts` / `world.worker.ts`, truthful multi-pass `renderer.info` telemetry reset, and home-screen icon + real captured backdrop in `scenarioArt.tsx`.
2. **Precomputed 64³ Cosmic Noise Volume, Velvet Cosmos, Detailed Star & Real-Occlusion God-Rays (`M-06`–`M-15`, `M-34`–`M-35`)**: Replace 15× per-pixel 3D Simplex noise with a deterministic `64×64×64` RGBA `Data3DTexture` (`1.0 MiB`); establish `45%–60%` deep near-black starry space with complementary dust-absorbing nebulae; expose boiling convective solar granulation + 1-quad 360° limb prominences without white clipping; replace unoccluded radial stripes with 1/4-res 24-step alpha-occluded crepuscular sunbeams + 4-level selective bloom + subtle anamorphic flare.
3. **Always-Continuous Reflective Glass Track, Spaced Mega-Ring Portals, Obsidian Tori & Megastructure Spires (`M-16`–`M-25`, `M-36`–`M-37`)**: Keep the 19-vertex multi-layered reflective glass track 100% continuous (zero disappearing-track sections) with zero-pass analytical star+nebula reflections, regime-tailored `fwidth` artistry (micro-circuits / triangular glass-truss / smoked glass), spaced brackets/collars, spaced portals of `3–5` heavy smooth 48-segment dark-metallic mega-rings (zero 4-peg slinky!) igniting with climax plasma lightning arcs, floating glossy obsidian tori, and towering vertical megastructure columns/spires.
4. **3D Nebula Canyon Pillars, Backlit Asteroid Silhouettes, Double-Arch Black Hole, Filamentous Comet & Kinetic Starfield (`M-26`–`M-33`)**: Add 3D-parallax backlit nebula canyon cards; rebuild asteroids as craggy near-black backlit boulders (`0` cartoon cyan veins!) + sparkling faceted quartz/ice shards; upgrade the Black Hole to a 1-quad analytical double-arch relativistic lens with full upper & lower lensed halo arches; rebuild the Ionic Comet with incandescent rocky-ice core and turbulent cyan-to-violet multi-ribbon tail; add faceted crystal flecks and climax peripheral speed streaks (`> 170 km/h`).
5. **Verification, Modest-GPU Profiling & Docs Sync**: Update `tests/solar-loom.test.ts` and `tests/analyze.test.ts`, pass `npm run typecheck`, `npm test`, and `npm run build`, verify live WebGL 2 screenshots across all 5 checkpoints, capture `src/home/img/solar-loom.webp`, and synchronize `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`.

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (ES modules, strict mode), GLSL ES 3.00 shaders, Node.js `>=24`  
**Primary Dependencies**: Three.js `0.187.0` (`@types/three@^0.187.0`, direct Three.js — zero React Three Fiber, zero new npm dependencies), React `19.3.1` (home UI only), Vite `8.3.8`  
**Storage**: N/A (100% ephemeral in-memory execution; existing browser-local IndexedDB audio cache untouched)  
**Testing**: Native Node test runner (`npm test` → `node --test tests/*.test.ts`), `npm run typecheck`, `npm run build`, plus phased live WebGL 2 screenshot verification  
**Target Platform**: Everyday laptops, integrated/mid-range desktop GPUs, and modern mobile browsers with WebGL 2 (graceful fallback when `EXT_color_buffer_float` / `EXT_color_buffer_half_float` is absent)  
**Project Type**: Client-side procedural 3D web application (main thread Three.js renderer + 1 dedicated Web Worker for analysis and segment generation)  
**Performance Goals**: `60 FPS` at `1080p` on modest desktop & mobile hardware; `<= 32` cumulative draw calls/frame (`~24–29` peak); `<= 80,000` triangles (`~55k–70k` typical peak); `< 0.5 ms` 1/4-res occluded god-rays pass; ~6× lower sky ALU cost than alpha v1; zero per-frame JS allocations in `update()`/`render()`  
**Constraints**: 100% client-side; bit-exact determinism from SHA-256 of delivered audio bytes (`version: 2`); 100% stateless arbitrary-time reconstruction; pure Three.js-free/DOM-free Worker/Node modules (`noiseVolume.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`); zero cross-scenario imports; strict `6.0 m` unobstructed camera eye safety cylinder; zero regression on `synthwave` and `voxel-dreamscape`  
**Scale/Scope**: Full overhaul of `src/scenarios/solar-loom/` (8 modules), 4 minimal backward-compatible shared infrastructure hooks (`types.ts`, `experience.ts`, `timeline.ts`, `analyze.ts` + `world.worker.ts`), home-screen art (`scenarioArt.tsx` + `src/home/img/solar-loom.webp`), expanded invariant tests (`tests/solar-loom.test.ts`, `tests/analyze.test.ts`), and docs synchronization (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-verified post Phase 1 design.*

| Principle | Pre-Phase 0 | Post-Phase 1 | Compliance Verification |
| :--- | :---: | :---: | :--- |
| **I. World-First Musical Experience** | PASS | PASS | Pure procedural 3D cosmic architecture & optics shaped by music; stylized procedural efficiency over brute-force photorealism; zero user DSP/generation/transport controls (volume slider only); continuous forward orbital travel with bounded local free-look & recentering. |
| **II. Strict Client-Side Processing & Ephemeral Acquisition Boundary** | PASS | PASS | Audio analysis (`analyze.ts`), segment generation (dedicated Worker), `64³` noise volume, and WebGL 2 rendering execute 100% on-device. Zero backend changes. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | Byte-hash identity unchanged; silence never trimmed; all sub-seeds use named `deriveSeed` paths + stateless `rand` (zero `Math.random()`, including `noiseVolume.ts`); all animations, plasma arcs, reflections, and god-rays are pure stateless functions of `t` and `worldSeed`. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | `noiseVolume.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts` import zero Three.js/DOM; zero cross-scenario imports (scenario builds its own `noiseVolume.ts` rather than importing from `voxel/`); generic shared hooks (`poseAt?`, `attach?`, `peakEnergyRms`, `spectralCentroidHz`) stay scenario-agnostic. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistence of music catalogs, history, URLs, hashes, PCM, or `SolarLoomAnalysis` (RAM-only `WeakMap<Timeline>`). |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Zero new dependencies added. Verified Three.js `0.187.0` `Data3DTexture`, `InstancedMesh`, `LineSegments`, `WebGLRenderTarget`, WebGL 2, GLSL ES 3.00, and `node --test`. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Expanded invariant suite in `tests/solar-loom.test.ts` + `tests/analyze.test.ts`; single dedicated Worker; explicit GPU `dispose()` for all textures, buffers, materials, and targets; mandatory `typecheck`/`test`/`build` + live GPU screenshot gates. |
| **Versioning & Local Supplementary References** | PASS | PASS | Scenario version incremented `1 -> 2` per Constitution Versioning Policy; local references consulted internally with zero private-reference names or disclosures in any committed artifact. |

---

## Project Structure

### Documentation (this feature)

```text
specs/003-solar-loom-visual-overhaul/
├── spec.md                              # Feature specification (/speckit-specify)
├── checklists/
│   └── requirements.md                  # Spec quality validation checklist (16/16 pass)
├── plan.md                              # This file (/speckit-plan)
├── research.md                          # Phase 0 technical & modest-GPU optimization decisions
├── data-model.md                        # Phase 1 v2 data model, sub-seeds, clearances & thermal curves
├── contracts/
│   └── scenario-interfaces.md           # Phase 1 shared & internal module interface contracts
├── quickstart.md                        # Phase 1 verification gates & 5-checkpoint visual protocol
└── tasks.md                             # Phase 2 output (/speckit-tasks — generated next)
```

### Source Code (repository root)

```text
src/
├── audio/
│   ├── analysis/
│   │   └── analyze.ts                   # [EXTEND] Expose optional peakEnergyRms + spectralCentroidHz in existing FFT loop
│   └── intelligence/
│       └── timeline.ts                  # [EXTEND] Optional peakEnergyRms?: number and spectralCentroidHz?: number
├── experience/
│   └── controller/
│       └── experience.ts                # [EXTEND] poseAt?(t) + localLookQuat, scene.attach?(ctx), truthful multi-pass renderer.info reset
├── world/
│   └── generation/
│       └── world.worker.ts              # [EXTEND] Forward peakEnergyRms & spectralCentroidHz on TimelineData copy
├── home/
│   ├── scenarioArt.tsx                  # [EXTEND] Add 'solar-loom' minimalist SVG icon and captured backdrop
│   └── img/
│       └── solar-loom.webp              # [NEW] Real browser capture of overhauled The Solar Loom
├── scenarios/
│   ├── types.ts                         # [EXTEND] Add PathPose, TrackPath.poseAt?, ScenarioSceneContext, ScenarioScene.attach?
│   ├── logics.ts                        # [KEEP] solarLoomLogic registered (already wired)
│   ├── registry.ts                      # [KEEP] 'The Solar Loom' registered (already wired)
│   └── solar-loom/
│       ├── noiseVolume.ts               # [NEW] Pure deterministic 64³ RGBA periodic 3D noise volume builder (1.0 MiB)
│       ├── analysis.ts                  # [UPDATE] Calibrated 3-regime starHeat + spectralCentroidHz + climaxWeight/canyonWeight
│       ├── path.ts                      # [UPDATE] Legible sweeping S-curves 80–450 m ahead within strict vestibular caps
│       ├── geometry.ts                  # [UPDATE] Always-continuous 19-vert track, G2b hardware, spaced 3–5 mega-ring portals, G3b tori, G3c spires, G8b canyon pillars, G4a/G4b rocks+crystals
│       ├── logic.ts                     # [UPDATE] version: 2, SOLAR_LOOM_EYE_HEIGHT = 2.0, isolated G1–G8 v2 params
│       ├── shaders.ts                   # [UPDATE] Data3DTexture sky/star/prominence/nebula, analytical glass reflection + regime deck artistry, plasma mega-rings, backlit rocks, 1-quad double-arch BH, filamentous comet, faceted dust + warp streaks
│       ├── post.ts                      # [UPDATE] Alpha-occluded 1/4-res 24-step crepuscular shafts, 4-level selective bloom, subtle anamorphic flare, adaptive MSAA, Kerr lens + ACES + IGN
│       └── scene.ts                     # [UPDATE] Data3DTexture upload, all InstancedMesh pools + LineSegments streaks, prominence & BH billboards, zero-alloc update(), complete dispose()
tests/
├── analyze.test.ts                      # [EXTEND] Verify peakEnergyRms & spectralCentroidHz accuracy and zero drift on existing tracks
└── solar-loom.test.ts                   # [UPDATE] Expand invariants for v2 version, continuous track, 3–5 ring portals, G2b/G3b/G3c/G4a/G4b clearance, noiseVolume determinism
docs/
├── PRODUCT_SPEC.md                      # [UPDATE] Promote The Solar Loom (v2) as shipped 3rd scenario
└── TECHNICAL_ARCHITECTURE.md            # [UPDATE] Document optional poseAt?, attach?, peakEnergyRms/spectralCentroidHz, and multi-pass telemetry
```

**Structure Decision**: Preserves Sonora's single-project modular layout, keeping `src/scenarios/solar-loom/` cleanly split between 5 pure Worker/Node modules (`noiseVolume.ts`, `analysis.ts`, `path.ts`, `geometry.ts`, `logic.ts`) and 3 Three.js GPU modules (`shaders.ts`, `post.ts`, `scene.ts`), with strictly backward-compatible shared hooks.

---

## Modest-GPU Budget & 5-Phase Visual Checkpoint Strategy

### Quantitative Per-Frame Budget (`60 FPS @ 1080p` Desktop & Mobile)

| Stage / Group | Draw Calls | Triangles (Typical Peak) | Key GPU Optimization |
| :--- | :---: | :---: | :--- |
| **Celestial Pass** (`G8` sky, `G1` star + prominence quad, `G5` BH quad) | `3–4` | `~2,600` | `64³` `Data3DTexture` (~6× cheaper than 15× Simplex3D); `2`-tri prominence & `2`-tri double-arch BH |
| **Main World Pass — Track & Hardware** (`G2` active segments `<= 9`, `G2b` brackets/collars) | `<= 10` | `~18,000` | Zero-pass analytical star+nebula reflections; `1` `InstancedMesh` for hardware |
| **Main World Pass — Landmarks** (`G3` mega-rings, `G3b` tori, `G3c` spires, `G8b` canyon pillars) | `4` | `~22,000` | Spaced 3–5 ring portals (cuts overdraw vs 35-ring slinky); `48`-tri canyon pillar cards |
| **Main World Pass — Macro & Particles** (`G4a` rocks, `G4b` crystals, `G6` comet, `G7` dust, `G7b` streaks) | `3–5` | `~26,000` | Dual `InstancedMesh` pools; polygon SDF crystals in `Points`; `1` `LineSegments` draw |
| **Post-Processing (`SolarPost`)** (`1` 1/4-res alpha-occluded shafts + `7` 4-level bloom down/up + `1` final composite) | `9` | `9` | `1/4`-res 24-step alpha-read (`< 0.5 ms`); adaptive MSAA (`4×` desktop, `0×` mobile high-DPR); `HalfFloat` → `UnsignedByte` fallback |
| **Total Worst-Case Frame** | **`26–30 <= 32`** | **`~68k <= 80k`** | **~14–18 MiB VRAM; zero per-frame JS allocations** |

### 5-Phase Execution & Real-Browser Screenshot Checkpoints
1. **Phase 1 — Shared Infrastructure & Wiring**: Apply `types.ts`, `timeline.ts`, `analyze.ts`, `world.worker.ts`, `experience.ts`; pass `npm run typecheck` & existing tests; capture Checkpoint 1 screenshot verifying zero camera off-track drift and real cumulative `#stats`.
2. **Phase 2 — Cosmic Noise Volume, Deep Cosmos, Convective Star & Occluded God-Rays**: Add `noiseVolume.ts`; overhaul `G8`, `G1` + prominence quad, and `SolarPost` (24-step alpha-occluded shafts + 4-level bloom + anamorphic flare); capture Checkpoint 2 screenshots verifying black space, legible star granulation, and occluded sunbeams.
3. **Phase 3 — Continuous Reflective Track, Spaced Mega-Ring Portals, Obsidian Tori & Spires**: Overhaul `geometry.ts`, `path.ts`, `logic.ts` (v2), `G2`/`G2b`/`G3`/`G3b`/`G3c` meshes & shaders; capture Checkpoint 3 screenshots verifying continuous mirror track, regime deck artistry, spaced 3–5 mega-ring portals with climax plasma arcs, obsidian tori, and vertical spires.
4. **Phase 4 — Canyon Pillars, Backlit Asteroids, Double-Arch Black Hole, Filamentous Comet & Kinetic Starfield**: Overhaul `G8b`, `G4a`/`G4b`, `G5`, `G6`, `G7`/`G7b`, and calibrated 3-regime `analysis.ts`; capture Checkpoint 4 screenshots across all 4 portfolio keyframes & macro-events compared against all 7 `docs/briefs/` references.
5. **Phase 5 — Invariant Tests, Fallback, Home Backdrop & Docs Sync**: Update `tests/solar-loom.test.ts` & `tests/analyze.test.ts`, pass `npm run typecheck`, `npm test`, `npm run build`, verify `UnsignedByteType` fallback & 60 FPS telemetry, capture `src/home/img/solar-loom.webp` + wire `scenarioArt.tsx`, and synchronize `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`.

---

## Complexity Tracking

No Constitution violations exist. The minimal backward-compatible shared infrastructure hooks are summarized below for clarity:

| Extension | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| `TrackPath.poseAt?(t)` + local look in `Experience` | Keeps the camera continuously riding the 3D curving/banking/rolling spline (`FR-001`) with intuitive local free-look while leaving Synthwave & Voxel untouched. | Current straight-line `(0, y, -d)` camera leaves the 3D curving track within seconds (`shot_02`–`shot_06`). |
| `ScenarioScene.attach?(ctx)` | Supplies whole-track immutable pre-analysis & path context to global celestial bodies (`G1`, `G5`, `G6`, `G8`) purely by time `t` (`FR-002`). | Without `attach()`, `this.analysis` stayed `null` permanently, freezing `starHeat = 0` and disabling Black Hole/Comet/Rift. |
| `TimelineData.peakEnergyRms` & `spectralCentroidHz` | Enables honest real-loudness intensity gating and tonal warmth across Blue → Gold → Red Giant (`FR-003`, `FR-012`) with zero extra FFT pass. | Per-track P98 normalization erases real loudness differences, forcing quiet tracks into climax heat or locking tracks flat. |
| Multi-pass `renderer.info` reset in `Experience.draw()` | Reports truthful total frame draw calls & triangles for multi-pass pipelines (`FR-004`). | Three.js auto-reset clears counters before every pass, reporting `1 draws | 0k tris` during profiling. |
