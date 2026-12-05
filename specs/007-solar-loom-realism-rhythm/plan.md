# Implementation Plan: The Solar Loom — Smooth Cratered Asteroids, Beat-Synced Tunnel Discs & Persistent Realistic Galaxies (v7)

**Branch**: `002-solar-loom-scenario` (feature directory: `specs/007-solar-loom-realism-rhythm`) | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/007-solar-loom-realism-rhythm/spec.md`

---

## Summary

Upgrade **The Solar Loom** (`src/scenarios/solar-loom/`, advancing `solarLoomLogic.version: 6 → 7`) to resolve four high-impact visual, musical-synchronization, and deep-space motion defects with **zero changes to shared Sonora infrastructure or sibling scenarios** (`Voxel Dreamscape`, `Synthwave Dimension`, `Experience`, `Timeline`, `SegmentManager`, `world.worker.ts`, `post.ts`, `noiseVolume.ts`, `path.ts`, `server/`, `package.json`) and **zero new third-party dependencies**:

1. **Continuous Bass-Beat-Synchronized Track-Encircling Tunnel Discs (`FR-001`–`FR-004`):** Add a strictly scenario-isolated bass/kick beat detector (`detectSolarLoomBassBeats()`) inside `src/scenarios/solar-loom/beats.ts` (zero imports from `voxel/`). Replace legacy fixed-meter `computePortalIntervals()` (`28/31 m`, `3–5` rings) with `computeTunnelRingPlacements()` in `geometry.ts`, bisecting continuous arc-length `d_ring` so each 3D chamfered mega-ring sweeps completely past the curved `16:9` viewing frustum at `beatTime + 0.095 s` across `60–240 km/h`, `62°–139°` FOV, and 3D banking/rolls (with `16.0 m` anti-crowding spacing, `52.0 m` max-gap / beatless even fallback, and `< 1e-6 m` near ↔ far parity). Retire fixed-`20 m` `G2b` secondary collar hoops in `ZONE_RINGS`, raise `RING_CAPACITY` (`96 → 192`) and `FAR_RING_CAPACITY` (`160 → 320`), keep tunnel discs steadily always-lit with calm distant glow (zero beat strobing), and preserve `>= 10` beat-vibrating floating off-track rings outside the tunnel shell.
2. **Smooth, Grain-Free Cratered Asteroid Surfaces (`FR-005`–`FR-007`):** Preserve `buildCraggyAsteroidGeometry()` (`320` tris), `buildFarAsteroidGeometry()` (`80` tris), `[1.8..32.0 m]` sizes, volcanic lava veins, and sunlit ice contrast while fixing all four root causes of graininess in `shaders.ts` and `scene.ts`: replace screen-space `dFdx`/`dFdy` `perturbCraterNormal` (`1/R` scale explosion + `2×2` quad blocks + 8-bit `nTex.r` differentiation) with exact `C¹`-smooth analytical object-space spherical crater gradients (`evalCratersAnalytical`) transformed via scale-normalized `varying mat3 vObjToWorldN`; enable verified WebGL 2 hardware 3D mipmaps on `noiseTex` (`generateMipmaps = true`, `LinearMipmapLinearFilter`); project micro-bump strictly tangent to `baseN` with distance & silhouette damping; replace the binary `dot(n, v) < 0` snap with continuous visible-hemisphere normal projection (`nv < 0.06`); gate specular/Fresnel highlights by geometric `geoSunGate = smoothstep(-0.10, 0.22, dot(baseN, l))`; and move any `facetN` evaluation strictly above `discard` statements across `ASTEROID_FRAG` and `FAR_ASTEROID_FRAG`.
3. **Astronomically Realistic Multi-Morphology Deep-Space Galaxies (`FR-008`–`FR-011`):** Switch `galaxyMats` in `scene.ts` from `ADDITIVE_PRESERVE_ALPHA` to `PREMULTIPLIED_PRESERVE_ALPHA` (preserving `dstAlpha = 0.0` for `SolarPost` god-rays), expand 3D viewing inclination from `18°–45°` to `25°–72°`, add deterministic `morphology: 0 | 1 | 2` (`grand-design`, `barred`, `flocculent`), and rewrite `GALAXY_FRAG` into a 5-layer ray-space astrophysical shader (smooth Population II bulge/central bar, multi-scale domain-warped spiral arms & spurs, genuine dark absorbing molecular dust lanes enhanced on the tilted foreground disk half, disk-anchored H-II star-forming knots eliminating floating outer pink blobs, and size-filtered shimmer-free stellar granulation).
4. **Persistent Speed-Modulated Counter-Camera Galaxy Journey (`FR-012`–`FR-014`):** Retire timed screen-edge fade-out (`offScreenS = Infinity`, `endS = Infinity`, `fadeOutS = 0`) in `analysis.ts`. Spawn galaxies far ahead (`zFar ∈ [14, 22]`, initial apparent radius `~1.5°–3.0°`, soft distant `fadeInS`) gliding over `~45–70 s` nominal duration driven by the stateless highway-speed-modulated clock `tau(t) = 0.72*t + 0.28*(distanceAt(t)/vCruise)` through grand lateral passage (`vz ≈ 0`) and indefinitely into `vz < 0` behind the viewer with `visibility === 1.0` forever. Maintain `3–4` staggered forward-visible galaxies from `t = 0` onward (preserving `>= 1.4*(rA+rB)+6°` pairwise separation, `>= 24°` star & `>= 28°` BH clearance). Expand `GALAXY_POOL_SIZE` (`8 → 16`) in `scene.ts` with zero-allocation actual-view selection inside `render(renderer, camera)` using live `camera.getWorldDirection()` (covering `±65°` horizontal / `+55°/-30°` vertical free-look, `139°` FOV, and `21:9`/`32:9` ultrawide screens).

---

## Technical Context

**Language/Version**: TypeScript `7.0.2` (strict mode, ESM; Node.js `>= 24` native type stripping for `tests/` and `server/`)  
**Primary Dependencies**: `three` `0.187.0` (`@types/three` `0.187.0`), `react` `19.3.1`, `vite` `8.3.8` — **zero new dependencies**  
**Storage**: N/A (ephemeral client-side WeakMap memoization only; existing IndexedDB audio-byte cache and `localStorage` volume untouched)  
**Testing**: Node built-in test runner (`npm test` → `node --test tests/*.test.ts`) + TypeScript typecheck (`npm run typecheck`) + production Vite bundle (`npm run build`)  
**Target Platform**: Modern desktop and mobile browsers supporting WebGL 2 + GLSL ES 3.00 + Web Audio API + Web Workers  
**Project Type**: Client-side interactive procedural 3D web application (React UI shell + independent Three.js renderer + 1 dedicated Web Worker + narrowly scoped Node acquisition backend)  
**Performance Goals**: Sustain `60 FPS` at `1080p` on everyday desktop and mobile GPUs (`0` new render passes, `+0.14 MiB` VRAM for 3D noise mip chain, `1` draw call each for near `192` and far `320` tunnel discs, `16` tiny 2-triangle galaxy planes = `32` tris total, `0` per-frame heap allocations in `update()`/`render()`)  
**Constraints**: Scenario version advance `6 → 7`; byte-derived deterministic seeding (`deriveSeed`/`rand`, zero `Math.random()`); stateless arbitrary-time `t` reconstruction independent of frame history or prior user look; strictly zero imports from or edits to sibling scenarios (`src/scenarios/voxel/*`, `src/scenarios/synthwave/*`); Worker-safe pure scenario modules isolated from Three.js/DOM; preserved asteroid meshes & `[1.8..32.0 m]` sizes; `>= 6.0 m` viewer clearance; `>= 50%` living-star visibility (`1.58` aspect); `<= 50 ms` tunnel beat-exit tolerance; `>= 1.4*(rA+rB)+6°` forward galaxy separation; zero external art assets; explicit GPU `.dispose()` cleanup  
**Scale/Scope**: Single-scenario upgrade confined to `src/scenarios/solar-loom/{beats,analysis,geometry,logic,shaders,scene}.ts`, `tests/solar-loom.test.ts`, and post-implementation sync of `docs/PRODUCT_SPEC.md` and `docs/TECHNICAL_ARCHITECTURE.md`

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-verified after Phase 1 design.*

| Principle / Constraint | Pre-Research Status | Post-Design Status | Verification Notes |
| --- | --- | --- | --- |
| **I. World-First Musical Experience** | PASS | PASS | Bass/kick rhythm physically sculpts the continuous tunnel disc corridor (`FR-001`–`FR-003`), highway speed subtly modulates persistent deep-space galaxy approach (`FR-013`), and smooth physical asteroid/galaxy craft eliminates distracting artifacts. Zero DSP/transport controls added; automatic camera with bounded look preserved. |
| **II. Strict Client-Side Processing & Acquisition Boundary** | PASS | PASS | `100%` client-side; zero changes to `server/` or audio acquisition pipeline. |
| **III. Deterministic World Identity & Stateless Reconstruction** | PASS | PASS | `solarLoomLogic.version` bumps `6 → 7`. `detectSolarLoomBassBeats()`, `computeTunnelRingPlacements()`, `buildGalaxyScheduleForPath()`, `galaxyJourneyClock()`, and `resolveGalaxyState()` are pure functions of `(timeline, path, worldSeed, t)` — zero `Math.random()`, zero frame-history dependence, and pool selection uses only instantaneous camera pose. |
| **IV. Modular Scenario & Renderer Isolation** | PASS | PASS | Zero cross-scenario imports or edits (`voxel/` and `synthwave/` `100%` untouched); zero shared engine changes (`Experience`, `Timeline`, `SegmentManager`, `world.worker.ts` untouched). Pure modules (`beats.ts`, `analysis.ts`, `geometry.ts`, `logic.ts`) remain DOM/Three-free; GPU code stays strictly inside `shaders.ts` and `scene.ts`. |
| **V. Ephemeral Music Data & Privacy Discipline** | PASS | PASS | Zero persistent storage added; bass beats and tunnel placements use ephemeral `WeakMap` caches only. |
| **VI. Lean Native Stack & Zero-Bloat Dependencies** | PASS | PASS | Uses exact verified `three@0.187.0` + WebGL 2 features (`Data3DTexture` `generateMipmaps = true` + `texStorage3D` + `_gl.generateMipmap(TEXTURE_3D)`, `PREMULTIPLIED_PRESERVE_ALPHA`, `InstancedMesh`, GLSL ES 3.00). Zero new npm dependencies; `post.ts` untouched. |
| **VII. Invariant-Driven Testing & Execution Discipline** | PASS | PASS | Pure Node tests verify version `7` determinism, `INV-15` tunnel beat-exit sync (`<= 50 ms`, `>= 16 m` spacing, `0` collar hoops, `< 1e-6 m` near/far parity, beatless fallback), updated `T012` analytical crater/mipmapped/premultiplied-galaxy shader contracts, updated `INV-12` persistent zero-despawn galaxies across free-look & `21:9` aspect, and zero regressions in `voxel`/`synthwave`. All `16` galaxy materials released in `dispose()`. |
| **Version-Verified Graphics & Performance Policy** | PASS | PASS | `Data3DTexture` 3D mipmaps verified directly in `node_modules/three/build/three.module.js` (`three@0.187.0` lines `11117`, `12096`, `12273`). Analytical craters avoid `dFdx` cost; single instanced draws for tunnel discs (`192`/`320`) and `16` galaxy quads protect `60 FPS @ 1080p`. |
| **Mandatory Gates & Non-Disclosure** | PASS | PASS | `npm run typecheck`, `npm test`, and `npm run build` mandated before completion; zero private local-reference names, paths, or external game references in any committed file. |

**Gate Verdict**: **ALL GATES PASS (Zero Violations)** — Complexity Tracking not required.

---

## Project Structure

### Documentation (this feature)

```text
specs/007-solar-loom-realism-rhythm/
├── plan.md                        # This file (/speckit-plan output)
├── research.md                    # Phase 0 verified Three.js 0.187 & algorithmic decisions
├── data-model.md                  # Phase 1 entity schemas, constants, lifecycle & invariants
├── quickstart.md                  # Phase 1 automated gates & live GPU inspection checklist
├── contracts/
│   └── scenario-interfaces.md     # Phase 1 pure module exports, shader uniforms & pool contracts
├── checklists/
│   └── requirements.md            # Spec quality checklist (16/16 passing)
└── tasks.md                       # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
src/
└── scenarios/
    └── solar-loom/
        ├── beats.ts               # MODIFY: add scenario-isolated detectSolarLoomBassBeats(timeline)
        │                          #         (WeakMap-memoized positive bass onset DP tracker + fallback to full beats)
        ├── analysis.ts            # MODIFY: expose bassBeats on SolarLoomAnalysis; rewrite galaxy scheduler
        │                          #         for distant emergence (zFar 14..22), speed-modulated stateless
        │                          #         galaxyJourneyClock(), 45..70 s approach, zero despawn/fade-out,
        │                          #         3 morphologies (0/1/2), 25°..72° tilt, 3–4 forward-visible staggered
        ├── geometry.ts            # MODIFY: add ringExitTime() 3D curved-frustum solver & WeakMap-memoized
        │                          #         computeTunnelRingPlacements() (bass-beat exit sync, >= 16 m spacing,
        │                          #         beatless fallback, bit-exact near/far parity); retire G2b collar hoops
        │                          #         in ZONE_RINGS; keep G3b floating rings (>= 10/span) clear of tunnel
        ├── logic.ts               # MODIFY: bump solarLoomLogic.version 6 -> 7
        ├── shaders.ts             # MODIFY: analytical C¹ object-space crater gradients (evalCratersAnalytical)
        │                          #         + scale-invariant vObjToWorldN + tangent bump + continuous dot(n,v)
        │                          #         clamp + geometric geoSunGate + facetN before discard in ASTEROID/FAR;
        │                          #         steady always-lit RING_FRAG; 5-layer premultiplied-alpha astrophysical
        │                          #         GALAXY_FRAG (3 morphologies, dust absorption, disk-gated H-II, grain)
        └── scene.ts               # MODIFY: enable hardware 3D mipmaps on noiseTex; RING_CAPACITY 96->192,
                                   #         FAR_RING_CAPACITY 160->320; GALAXY_POOL_SIZE 8->16 with
                                   #         PREMULTIPLIED_PRESERVE_ALPHA, uMorphology uniform & zero-allocation
                                   #         actual-view selection in render(renderer, camera) + update() fallback

tests/
└── solar-loom.test.ts             # MODIFY: update version 6 -> 7, T012 shader contracts & INV-12 persistent
                                   #         galaxy checks; add INV-15 tunnel bass-beat frustum-exit suite

docs/
├── PRODUCT_SPEC.md                # POST-IMPL SYNC: update The Solar Loom entry to version 7 (preserve DECIDED tags)
└── TECHNICAL_ARCHITECTURE.md      # POST-IMPL SYNC: document Solar Loom v7 tunnel solver, analytical craters,
                                   #                 multi-morphology galaxies & persistent counter-camera flow
```

**Unchanged / Strictly Out of Scope**:
- `src/scenarios/solar-loom/{path,post,noiseVolume}.ts` (reused untouched)
- `src/scenarios/voxel/*`, `src/scenarios/synthwave/*` (zero edits or cross-imports)
- `src/scenarios/types.ts`, `src/experience/*`, `src/world/*`, `src/audio/*`, `server/*`, `package.json`

**Structure Decision**: Confine all implementation changes strictly within the existing six modules of `src/scenarios/solar-loom/` (`beats.ts`, `analysis.ts`, `geometry.ts`, `logic.ts`, `shaders.ts`, `scene.ts`), keeping pure Worker/Node deterministic logic separated from Three.js/GLSL rendering, accompanied by invariant tests in `tests/solar-loom.test.ts` and synchronized official docs under `docs/`.

---

## Phased Implementation Strategy (Preview for `/speckit-tasks`)

1. **Phase 1 — Scenario Version & Isolated Bass-Beat Foundation (`logic.ts`, `beats.ts`, `analysis.ts`)**: Bump `version: 6 → 7`, implement `detectSolarLoomBassBeats()`, wire `bassBeats` into `SolarLoomAnalysis`.
2. **Phase 2 — US1: Beat-Synced Track-Encircling Tunnel Discs (`geometry.ts`, `shaders.ts`, `scene.ts`, `tests/solar-loom.test.ts`)**: Implement `ringExitTime()` + `computeTunnelRingPlacements()`, retire `G2b` collar hoops in `ZONE_RINGS`, adjust floating-ring tunnel shell clearance, enforce steady always-lit `RING_FRAG`, raise `RING_CAPACITY` / `FAR_RING_CAPACITY`, and add `INV-15` tests.
3. **Phase 3 — US2: Smooth Grain-Free Cratered Asteroids (`shaders.ts`, `scene.ts`, `tests/solar-loom.test.ts`)**: Enable `noiseTex` 3D mipmaps, replace Mikkelsen crater derivatives with analytical `evalCratersAnalytical()` + `vObjToWorldN`, add continuous normal clamping, geometric `geoSunGate`, and pre-`discard` `facetN` across `ASTEROID_FRAG` & `FAR_ASTEROID_FRAG`, and update `T012`.
4. **Phase 4 — US3 & US4: Realistic Multi-Morphology Persistent Galaxies (`analysis.ts`, `shaders.ts`, `scene.ts`, `tests/solar-loom.test.ts`)**: Implement `galaxyJourneyClock()`, distant zero-despawn scheduling (`zFar 14..22`, `45..70 s`, `25°..72°` tilt, 3 morphologies), rewrite `GALAXY_FRAG` under `PREMULTIPLIED_PRESERVE_ALPHA`, expand `GALAXY_POOL_SIZE` to `16` with actual-view `render()` selection, and update `INV-12` + `T012`.
5. **Phase 5 — Polish, Documentation Sync & Mandatory Gates (`docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`)**: Synchronize official documentation to `version: 7` preserving status tags, and execute `npm run typecheck`, `npm test`, and `npm run build`.
