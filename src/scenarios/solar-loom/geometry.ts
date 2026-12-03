// The Solar Loom v3: pure, Worker- and Node-safe procedural segment geometry generator.
// Produces zero-copy transferable TypedArrays (depth <= 1) for:
//   G2  — Always-continuous 19-vertex multi-layered reflective glass track (never fades to 0)
//   G2b — Spaced curved edge brackets & eye-cleared volumetric track collar rings
//   G3  — Spaced monumental portals of 3–5 heavy mega-rings (innerR = 10.5 m >= 6.0 m eye clearance)
//   G3b — Asymmetric floating smooth glossy dark obsidian torus rings
//   G3c — Towering vertical dark megastructure conduits & distant monolith spires
//   G8b — 3D volumetric raymarched close-nebula cloud ellipsoids flanking & veiling the corridor
//   G4a — Backlit craggy rocky asteroids (power-law 1.8..50 m, surface >= 10.0 m clear)
//   G4b — Contrasting sparkling faceted quartz/ice shards
// Zero Three.js or DOM imports; strict origin-point ownership d ∈ [startDistance, startDistance + length).
import type { SegmentInput } from '../types.ts';
import { smoothstep } from '../dynamics.ts';
import { deriveSeed, rand } from '../../world/identity/seed.ts';
import { analyzeSolarLoom, CLIMAX_FOCUS, sampleClimaxFocus, sampleCurve } from './analysis.ts';
import { createSolarLoomPath } from './path.ts';

export const SOLAR_LOOM_EYE_HEIGHT = 2.0;
export const RIBBON_SAMPLES = 48;
export const PORTAL_PERIOD = 310;
export const PORTAL_RING_SPACING = 28;
export const PORTAL_CLIMAX_RING_SPACING = 31;
export const PORTAL_EXCLUSION_MARGIN = 45.0;
export const MEGA_RING_INNER_RADIUS = 10.5;
export const COLLAR_INNER_RADIUS = 6.5;
export const ASTEROID_MAX_DIAMETER = 32.0;
export const ASTEROID_MIN_SURFACE_CLEARANCE = 10.0;
export const CRYSTAL_SLOT_SPACING = 13.0;
export const CRYSTAL_HEAT_CUTOFF = 0.42;
export const CRYSTAL_CLIMAX_CUTOFF = 0.42;
export const CRYSTAL_SILENT_COLD_WEIGHT = 0.65;

const HARDWARE_SPACING = 20;
const TORUS_SLOT_SPACING = 56;
const SPIRE_SLOT_SPACING = 84;
const PILLAR_SLOT_SPACING = 115;
const ASTEROID_SLOT_SPACING = 12.5;

interface PortalInterval {
  readonly portalIndex: number;
  readonly startD: number;
  readonly endD: number;
  readonly inClimax: boolean;
  readonly ringCount: number;
  readonly ringSpacingM: number;
}

export interface SolarLoomSegment {
  readonly index: number;
  readonly startDistance: number;
  readonly length: number;

  /** G2 — Always-continuous 19-vertex multi-layered reflective glass track. */
  readonly ribbon: {
    /** Stride 8: [px, py, pz, nx, ny, nz, u, v] per vertex (~931 verts/segment). */
    readonly vertices: Float32Array;
    /** Per-vertex climax spine narrowing factor [0..1] (0 = full 8.3 m deck, 1 = sleek central spine). */
    readonly spineFactor: Float32Array;
    readonly indices: Uint16Array;
  };

  /** G2b — Spaced curved edge brackets (kind=0) & eye-cleared fiery collar hoops (kind=1). */
  readonly hardware: {
    readonly matrices: Float32Array;
    /** Stride 2: [kind (0=bracket, 1=collar), heatAtOrigin]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G3 — Spaced monumental portals of 3–5 heavy mega-rings centered on camera eye. */
  readonly megaRings: {
    readonly matrices: Float32Array;
    /** Stride 2: [climaxPlasmaIntensity (0..1), seedPhase (0..1)]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G3b — Floating smooth glossy dark obsidian torus rings beside/above golden/cruise curves. */
  readonly obsidianTori: {
    readonly matrices: Float32Array;
    /** Stride 2: [spinSpeed, seedPhase]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G3c — Towering vertical dark megastructure conduits (style=0) & monolith spires (style=1). */
  readonly spires: {
    readonly matrices: Float32Array;
    /** Stride 2: [style (0=conduit, 1=spire), seedPhase]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G8b — 3D volumetric close-nebula ellipsoid clouds flanking harmonic/golden curves (orthogonal scaled basis). */
  readonly canyonPillars: {
    readonly matrices: Float32Array;
    /** Stride 4: [colorMix (0=emerald, 0.5=violet, 1=amber), density, seedPhase, flipSign]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G4a — Backlit craggy rocky asteroids (diameter 1.8..50 m, surface >= 10 m clear of spline). */
  readonly asteroids: {
    readonly matrices: Float32Array;
    /** Stride 4: [axisX, axisY, axisZ, spinSpeedRadS]. */
    readonly spin: Float32Array;
    readonly count: number;
  };

  /** G4b — Contrasting sparkling faceted quartz/ice shards along asteroid belt outer fringes. */
  readonly crystals: {
    readonly matrices: Float32Array;
    /** Stride 4: [axisX, axisY, axisZ, spinSpeedRadS]. */
    readonly spin: Float32Array;
    readonly count: number;
  };
}

// 19-vertex architectural cross-section: [localX (right), localY (up), normX, normY, uCoord].
//   |u| <= 0.72: recessed translucent reflective glass deck (|x| <= 2.90)
//   |u| ∈ [0.74, 0.84]: elevated glowing dual neon/molten inner rails (|x| ∈ [2.95, 3.35], y = 0.22)
//   |u| ∈ [0.86, 1.00]: taller brushed dark-metallic outer guardrails (|x| ∈ [3.45, 4.05], y = 0.36)
//   |u| = 1.04: outer trim lip (|x| = 4.15, y = 0.22)
//   |u| >= 1.12: chamfered lower structural keel (y down to -0.38)
const PROFILE: readonly (readonly [number, number, number, number, number])[] = [
  [-4.15, 0.20, -0.96, 0.28, -1.04],
  [-4.02, 0.36, -0.45, 0.89, -0.98],
  [-3.52, 0.36, 0.20, 0.98, -0.87],
  [-3.38, 0.22, 0.40, 0.92, -0.84],
  [-3.02, 0.22, -0.15, 0.99, -0.75],
  [-2.90, 0.0, 0.0, 1.0, -0.72],
  [-1.45, 0.0, 0.0, 1.0, -0.36],
  [0.0, 0.0, 0.0, 1.0, 0.0],
  [1.45, 0.0, 0.0, 1.0, 0.36],
  [2.90, 0.0, 0.0, 1.0, 0.72],
  [3.02, 0.22, 0.15, 0.99, 0.75],
  [3.38, 0.22, -0.40, 0.92, 0.84],
  [3.52, 0.36, -0.20, 0.98, 0.87],
  [4.02, 0.36, 0.45, 0.89, 0.98],
  [4.15, 0.20, 0.96, 0.28, 1.04],
  [3.35, -0.16, 0.42, -0.91, 1.16],
  [0.0, -0.38, 0.0, -1.0, 1.26],
  [-3.35, -0.16, -0.42, -0.91, -1.16],
  [-4.15, 0.20, -0.96, -0.28, -1.26],
];

const PROFILE_VERTS = PROFILE.length;

function pushBasisMatrix(
  out: number[],
  rx: number, ry: number, rz: number,
  ux: number, uy: number, uz: number,
  bx: number, by: number, bz: number,
  tx: number, ty: number, tz: number,
): void {
  out.push(
    rx, ry, rz, 0,
    ux, uy, uz, 0,
    bx, by, bz, 0,
    tx, ty, tz, 1,
  );
}

function rightAxis(fx: number, fy: number, fz: number, ux: number, uy: number, uz: number): [number, number, number] {
  const rx = fy * uz - fz * uy;
  const ry = fz * ux - fx * uz;
  const rz = fx * uy - fy * ux;
  const rl = Math.hypot(rx, ry, rz) || 1;
  return [rx / rl, ry / rl, rz / rl];
}

function pushRotatedScaleMatrix(
  out: number[],
  rRotA: number,
  rRotB: number,
  sx: number,
  sy: number,
  sz: number,
  wx: number,
  wy: number,
  wz: number,
): void {
  const ca = Math.cos(rRotA);
  const sa = Math.sin(rRotA);
  const cb = Math.cos(rRotB);
  const sb = Math.sin(rRotB);
  out.push(
    ca * sx, 0, -sa * sx, 0,
    sa * sb * sy, cb * sy, ca * sb * sy, 0,
    sa * cb * sz, -sb * sz, ca * cb * sz, 0,
    wx, wy, wz, 1,
  );
}

/** Builds a deterministic SolarLoomSegment v2 for arc-length interval [startDistance, startDistance + length). */
export function buildSolarLoomSegment(input: SegmentInput): SolarLoomSegment {
  const { index, startDistance, length, worldSeed, seed, timeline } = input;
  const path = input.path ?? createSolarLoomPath(timeline, worldSeed);
  const analysis = analyzeSolarLoom(timeline, worldSeed);
  const endDistance = startDistance + length;

  // -------------------------------------------------------------------------
  // 1. G2 — Always-Continuous 19-Vertex Reflective Glass Track
  // -------------------------------------------------------------------------
  const ringsCount = RIBBON_SAMPLES + 1;
  const totalVerts = ringsCount * PROFILE_VERTS;
  const vertices = new Float32Array(totalVerts * 8);
  const spineFactor = new Float32Array(totalVerts);
  const quadCount = RIBBON_SAMPLES * (PROFILE_VERTS - 1);
  const indices = new Uint16Array(quadCount * 6);

  for (let j = 0; j < ringsCount; j++) {
    const s = j === RIBBON_SAMPLES ? endDistance : startDistance + (j / RIBBON_SAMPLES) * length;
    const t = path.timeAt(s);
    const pose = path.poseAt!(t);
    const climaxW = analysis.isSilent ? 0 : sampleCurve(analysis.climaxWeight, analysis.rate, t);
    const spine = smoothstep(0.45, 0.95, climaxW);
    const widthScale = 1.0 - 0.34 * spine; // Full 8.3 m cruise -> sleek 5.5 m accelerator spine at peak climax

    const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
    const vCoord = s / 8.0;
    const ringVertBase = j * PROFILE_VERTS;
    for (let p = 0; p < PROFILE_VERTS; p++) {
      const [rawLx, ly, lnx, lny, uCoord] = PROFILE[p]!;
      const lx = rawLx * widthScale;
      const vi = ringVertBase + p;
      const o = vi * 8;
      vertices[o] = pose.x + rx * lx + pose.ux * ly;
      vertices[o + 1] = pose.y + ry * lx + pose.uy * ly;
      vertices[o + 2] = pose.z + rz * lx + pose.uz * ly;

      const nx = rx * lnx + pose.ux * lny;
      const ny = ry * lnx + pose.uy * lny;
      const nz = rz * lnx + pose.uz * lny;
      const nl = Math.hypot(nx, ny, nz) || 1;
      vertices[o + 3] = nx / nl;
      vertices[o + 4] = ny / nl;
      vertices[o + 5] = nz / nl;
      vertices[o + 6] = uCoord;
      vertices[o + 7] = vCoord;
      spineFactor[vi] = spine;
    }
  }

  let idxWrite = 0;
  for (let j = 0; j < RIBBON_SAMPLES; j++) {
    const r0 = j * PROFILE_VERTS;
    const r1 = (j + 1) * PROFILE_VERTS;
    for (let p = 0; p < PROFILE_VERTS - 1; p++) {
      const a = r0 + p;
      const b = r0 + p + 1;
      const c = r1 + p;
      const d = r1 + p + 1;
      indices[idxWrite++] = a;
      indices[idxWrite++] = b;
      indices[idxWrite++] = c;
      indices[idxWrite++] = b;
      indices[idxWrite++] = d;
      indices[idxWrite++] = c;
    }
  }

  // Pre-compute deterministic PortalIntervals overlapping [startDistance - 45, endDistance + 45]
  // so every group (G2b, G3, G3b, G3c, G4a) enforces identical ±45 m portal breathing zones across seams.
  const portalSeed = deriveSeed(worldSeed, 'portal-phase');
  const portalIntervals: PortalInterval[] = [];
  if (!analysis.isSilent) {
    const firstPortal = Math.max(
      0,
      Math.floor((startDistance - PORTAL_PERIOD - PORTAL_EXCLUSION_MARGIN) / PORTAL_PERIOD),
    );
    const lastPortal = Math.floor((endDistance + PORTAL_EXCLUSION_MARGIN) / PORTAL_PERIOD);
    for (let pIdx = firstPortal; pIdx <= lastPortal; pIdx++) {
      const portalStartD = 140 + pIdx * PORTAL_PERIOD;
      const portalStartT = path.timeAt(portalStartD);
      if (portalStartT >= analysis.musicEndS - 6.0) continue;

      const sec = sampleCurve(analysis.section, analysis.rate, portalStartT);
      const heat = sampleCurve(analysis.starHeat, analysis.rate, portalStartT);
      const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, portalStartT);
      const val = sampleCurve(analysis.valley, analysis.rate, portalStartT);

      if (val > 0.60 && climaxW < 0.15) continue;
      if (sec < 0.30 && heat < 0.28 && climaxW < 0.15) continue;

      const inClimax = climaxW > 0.30;
      const ringCount = inClimax
        ? 3 + (rand(portalSeed, pIdx * 7) < 0.55 ? 1 : 0) // 3..4 rings in climax
        : 3 + Math.floor(rand(portalSeed, pIdx * 7) * 3); // 3..5 rings in moderate
      const ringSpacingM = inClimax ? PORTAL_CLIMAX_RING_SPACING : PORTAL_RING_SPACING;
      const portalEndD = portalStartD + (ringCount - 1) * ringSpacingM;
      portalIntervals.push({
        portalIndex: pIdx,
        startD: portalStartD,
        endD: portalEndD,
        inClimax,
        ringCount,
        ringSpacingM,
      });
    }
  }
  const isInPortalExclusion = (d: number): boolean => {
    for (let i = 0; i < portalIntervals.length; i++) {
      const p = portalIntervals[i]!;
      if (d >= p.startD - PORTAL_EXCLUSION_MARGIN && d <= p.endD + PORTAL_EXCLUSION_MARGIN) {
        return true;
      }
    }
    return false;
  };

  // -------------------------------------------------------------------------
  // 2. G2b — Spaced Curved Structural Edge Brackets & Eye-Cleared Collar Hoops
  // -------------------------------------------------------------------------
  const hwMatrices: number[] = [];
  const hwMeta: number[] = [];
  if (!analysis.isSilent) {
    const firstH = Math.max(0, Math.ceil(startDistance / HARDWARE_SPACING));
    for (let k = firstH; ; k++) {
      const dk = k * HARDWARE_SPACING;
      if (dk >= endDistance) break;
      if (dk < startDistance) continue;
      const tk = path.timeAt(dk);
      if (tk >= analysis.musicEndS - 2.0) continue;
      const heat = sampleCurve(analysis.starHeat, analysis.rate, tk);
      const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, tk);
      const focus = sampleClimaxFocus(analysis, tk);
      const pose = path.poseAt!(tk);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);

      // High-heat crimson/red-giant passages: sleek metallic over-track collar hoops centered on camera eye
      // (inner radius COLLAR_INNER_RADIUS = 6.5 m >= 6.0 m safety cylinder!), excluded inside ±45 m portal zones
      // and during portalsSingularity climax focus so collars never compete with mega-rings.
      if (heat >= 0.58 && climaxW < 0.75 && !isInPortalExclusion(dk) && focus !== CLIMAX_FOCUS.portalsSingularity) {
        const cx = pose.x + pose.ux * SOLAR_LOOM_EYE_HEIGHT;
        const cy = pose.y + pose.uy * SOLAR_LOOM_EYE_HEIGHT;
        const cz = pose.z + pose.uz * SOLAR_LOOM_EYE_HEIGHT;
        pushBasisMatrix(
          hwMatrices,
          rx, ry, rz,
          pose.ux, pose.uy, pose.uz,
          -pose.fx, -pose.fy, -pose.fz,
          cx, cy, cz,
        );
        hwMeta.push(1.0, heat);
      } else {
        // Cool & golden stretches: paired curved structural edge brackets outside |x| >= 4.05 m (deck height).
        const widthScale = 1.0 - 0.34 * smoothstep(0.45, 0.95, climaxW);
        pushBasisMatrix(
          hwMatrices,
          rx * widthScale, ry * widthScale, rz * widthScale,
          pose.ux, pose.uy, pose.uz,
          -pose.fx, -pose.fy, -pose.fz,
          pose.x, pose.y, pose.z,
        );
        hwMeta.push(0.0, heat);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. G3 — Spaced Monumental Portals of 3–5 Heavy Mega-Rings (3–4 at 31 m in climax)
  // -------------------------------------------------------------------------
  const ringMatrices: number[] = [];
  const ringMeta: number[] = [];
  for (let p = 0; p < portalIntervals.length; p++) {
    const portal = portalIntervals[p]!;
    for (let r = 0; r < portal.ringCount; r++) {
      const dk = portal.startD + r * portal.ringSpacingM;
      if (dk < startDistance || dk >= endDistance) continue;
      const tk = path.timeAt(dk);
      if (tk >= analysis.musicEndS - 4.0) continue;

      const pose = path.poseAt!(tk);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
      const cx = pose.x + pose.ux * SOLAR_LOOM_EYE_HEIGHT;
      const cy = pose.y + pose.uy * SOLAR_LOOM_EYE_HEIGHT;
      const cz = pose.z + pose.uz * SOLAR_LOOM_EYE_HEIGHT;

      pushBasisMatrix(
        ringMatrices,
        rx, ry, rz,
        pose.ux, pose.uy, pose.uz,
        -pose.fx, -pose.fy, -pose.fz,
        cx, cy, cz,
      );
      const localClimax = sampleCurve(analysis.climaxWeight, analysis.rate, tk);
      ringMeta.push(localClimax, rand(portalSeed, portal.portalIndex * 19 + r));
    }
  }

  // -------------------------------------------------------------------------
  // 4. G3b — Floating Smooth Glossy Dark Obsidian Tori (Ref 2)
  // -------------------------------------------------------------------------
  const toriMatrices: number[] = [];
  const toriMeta: number[] = [];
  if (!analysis.isSilent) {
    const toriSeed = deriveSeed(seed, 'obsidian-tori');
    const firstT = Math.max(1, Math.ceil(startDistance / TORUS_SLOT_SPACING));
    let ord = 0;
    for (let slot = firstT; ; slot++) {
      const ds = slot * TORUS_SLOT_SPACING;
      if (ds >= endDistance) break;
      if (ds < startDistance) continue;
      const ts = path.timeAt(ds);
      if (ts >= analysis.musicEndS - 5.0) continue;
      if (isInPortalExclusion(ds) || sampleClimaxFocus(analysis, ts) !== CLIMAX_FOCUS.none) {
        ord++;
        continue;
      }

      const heat = sampleCurve(analysis.starHeat, analysis.rate, ts);
      const val = sampleCurve(analysis.valley, analysis.rate, ts);
      // Prominent during golden/solar cruise stretches (heat 0.22..0.76), absent in silent/deep blue.
      const density = smoothstep(0.20, 0.36, heat) * (1 - 0.65 * smoothstep(0.72, 0.90, heat)) * (1 - 0.5 * val);
      if (rand(toriSeed, ord * 11) > density * 0.85) {
        ord++;
        continue;
      }

      const pose = path.poseAt!(ts);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
      const side = (slot & 1) === 0 ? 1 : -1;
      const majorR = 4.2 + rand(toriSeed, ord * 11 + 1) * 5.8; // 4.2..10.0 m
      const outerR = majorR * 1.28;
      // Strict clearance: surface >= 16 m from spline centerline (>= 14 m from camera eye).
      const latDist = 16.0 + outerR + rand(toriSeed, ord * 11 + 2) * 32.0;
      const vertOff = (rand(toriSeed, ord * 11 + 3) * 2 - 0.65) * 18.0;

      const wx = pose.x + rx * (side * latDist) + pose.ux * vertOff;
      const wy = pose.y + ry * (side * latDist) + pose.uy * vertOff;
      const wz = pose.z + rz * (side * latDist) + pose.uz * vertOff;

      const rotA = (rand(toriSeed, ord * 11 + 4) - 0.5) * 1.1;
      const rotB = (rand(toriSeed, ord * 11 + 5) - 0.5) * 0.9;
      pushRotatedScaleMatrix(toriMatrices, rotA, rotB, majorR, majorR, majorR, wx, wy, wz);
      toriMeta.push(0.08 + rand(toriSeed, ord * 11 + 6) * 0.16, rand(toriSeed, ord * 11 + 7));
      ord++;
    }
  }

  // -------------------------------------------------------------------------
  // 5. G3c — Towering Vertical Dark Megastructure Conduits & Monolith Spires (Refs 6, 7)
  // -------------------------------------------------------------------------
  const spireMatrices: number[] = [];
  const spireMeta: number[] = [];
  if (!analysis.isSilent) {
    const spireSeed = deriveSeed(seed, 'spires');
    const firstS = Math.max(1, Math.ceil(startDistance / SPIRE_SLOT_SPACING));
    let ord = 0;
    for (let slot = firstS; ; slot++) {
      const ds = slot * SPIRE_SLOT_SPACING;
      if (ds >= endDistance) break;
      if (ds < startDistance) continue;
      const ts = path.timeAt(ds);
      if (ts >= analysis.musicEndS - 4.0) continue;

      const heat = sampleCurve(analysis.starHeat, analysis.rate, ts);
      const canyon = sampleCurve(analysis.canyonWeight, analysis.rate, ts);
      const climax = sampleCurve(analysis.climaxWeight, analysis.rate, ts);
      const presence = Math.max(smoothstep(0.24, 0.50, heat) * 0.85, canyon * 0.90, climax * 0.75);
      if (rand(spireSeed, ord * 13) > presence) {
        ord++;
        continue;
      }

      const pose = path.poseAt!(ts);
      // Spires stand nearly vertical in world-Y, so offset them strictly in the horizontal XZ plane
      // perpendicular to the horizontal tangent — immune to track roll — and verify curve clearance.
      let hx = -pose.fz;
      let hz = pose.fx;
      const hLen = Math.hypot(hx, hz);
      if (hLen > 1e-4) {
        hx /= hLen;
        hz /= hLen;
      } else {
        hx = 1;
        hz = 0;
      }

      const style = rand(spireSeed, ord * 13 + 4) < 0.55 ? 0.0 : 1.0; // 0 = cylindrical conduit, 1 = monolith spire
      const radius = 5.5 + rand(spireSeed, ord * 13 + 5) * 8.5;
      const height = 180.0 + rand(spireSeed, ord * 13 + 6) * 200.0;
      const latDist = 60.0 + rand(spireSeed, ord * 13 + 2) * 100.0; // 60..160 m lateral clearance
      const vertShift = (rand(spireSeed, ord * 13 + 3) - 0.5) * 80.0;
      const prefSide = rand(spireSeed, ord * 13 + 1) < 0.5 ? -1 : 1;

      const spireFocus = sampleClimaxFocus(analysis, ts);
      if (isInPortalExclusion(ds) && latDist < 105.0) {
        ord++;
        continue;
      }
      if (
        (spireFocus === CLIMAX_FOCUS.portalsSingularity || spireFocus === CLIMAX_FOCUS.asteroidBelt) &&
        (latDist < 130.0 || rand(spireSeed, ord * 13 + 9) < 0.60)
      ) {
        ord++;
        continue;
      }

      const minClearance = 48.0 + radius;
      let chosenSide = 0;
      let wx = 0;
      let wy = pose.y + vertShift;
      let wz = 0;

      for (const trySide of [prefSide, -prefSide]) {
        const cx = pose.x + hx * (trySide * latDist);
        const cz = pose.z + hz * (trySide * latDist);
        let clear = true;
        const scanStart = Math.max(0, ds - 220);
        const scanEnd = Math.min(path.distanceAt(timeline.durationS), ds + 220);
        for (let sd = scanStart; sd <= scanEnd; sd += 14) {
          const sp = path.poseAt!(path.timeAt(sd));
          if (Math.hypot(cx - sp.x, cz - sp.z) < minClearance) {
            clear = false;
            break;
          }
        }
        if (clear) {
          chosenSide = trySide;
          wx = cx;
          wz = cz;
          break;
        }
      }
      if (chosenSide === 0) {
        ord++;
        continue;
      }
      const tilt = (rand(spireSeed, ord * 13 + 7) - 0.5) * 0.14;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      // Mostly vertical world-Y monumental pillar with slight architectural lean.
      spireMatrices.push(
        ct * radius, st * radius, 0, 0,
        -st * height, ct * height, 0, 0,
        0, 0, radius, 0,
        wx, wy, wz, 1,
      );
      spireMeta.push(style, rand(spireSeed, ord * 13 + 8));
      ord++;
    }
  }

  // -------------------------------------------------------------------------
  // 6. G8b — 3D Volumetric Close-Nebula Cloud Ellipsoids (Closed 3D Volumes)
  //    Instance matrix columns are strictly orthogonal [rx*e0, ry*e1, rz*e2, pos]
  //    so the 1/2-res volumetric raymarch shader inverts local ray space analytically.
  // -------------------------------------------------------------------------
  const pillarMatrices: number[] = [];
  const pillarMeta: number[] = [];
  if (!analysis.isSilent) {
    const pillarSeed = deriveSeed(seed, 'canyon-pillars');
    const firstP = Math.max(0, Math.ceil(startDistance / PILLAR_SLOT_SPACING));
    let ord = 0;
    for (let slot = firstP; ; slot++) {
      const ds = slot * PILLAR_SLOT_SPACING;
      if (ds >= endDistance) break;
      if (ds < startDistance) continue;
      const ts = path.timeAt(ds);
      const cw = sampleCurve(analysis.canyonWeight, analysis.rate, ts);
      const pillarFocus = sampleClimaxFocus(analysis, ts);
      if (cw <= 0.25 || pillarFocus === CLIMAX_FOCUS.portalsSingularity || pillarFocus === CLIMAX_FOCUS.asteroidBelt) {
        ord++;
        continue;
      }

      const pose = path.poseAt!(ts);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
      // Pair left & right flanking 3D volumetric mist banks for immersive cosmic corridor depth.
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const h = (ord * 2 + sideIdx) * 11;
        if (rand(pillarSeed, h) > cw * 0.96) continue;
        const side = sideIdx === 0 ? -1 : 1;
        // Center 58..162 m off-axis; large 3D semi-axes allow outer wispy mist to veil spires/track gently.
        const latDist = 58.0 + rand(pillarSeed, h + 1) * 104.0;
        const vertOff = (rand(pillarSeed, h + 2) - 0.5) * 96.0;
        const wx = pose.x + rx * (side * latDist) + pose.ux * vertOff;
        const wy = pose.y + ry * (side * latDist) + pose.uy * vertOff;
        const wz = pose.z + rz * (side * latDist) + pose.uz * vertOff;

        // True 3D ellipsoid semi-axes (half-extents in meters for BoxGeometry(2,2,2) local [-1, 1]^3).
        const rxScale = 64.0 + rand(pillarSeed, h + 3) * 52.0;   // 128..232 m full width
        const ryScale = 95.0 + rand(pillarSeed, h + 4) * 85.0;   // 190..360 m full height
        const rzScale = 72.0 + rand(pillarSeed, h + 9) * 62.0;   // 144..268 m full axial depth

        // Strictly orthogonal local frame rotated around track-up by organic yawOff.
        const yawOff = (rand(pillarSeed, h + 5) - 0.5) * 0.70;
        const cy = Math.cos(yawOff);
        const sy = Math.sin(yawOff);
        const e0x = rx * cy - pose.fx * sy;
        const e0y = ry * cy - pose.fy * sy;
        const e0z = rz * cy - pose.fz * sy;
        const e2x = -pose.fx * cy - rx * sy;
        const e2y = -pose.fy * cy - ry * sy;
        const e2z = -pose.fz * cy - rz * sy;

        pushBasisMatrix(
          pillarMatrices,
          e0x * rxScale, e0y * rxScale, e0z * rxScale,
          pose.ux * ryScale, pose.uy * ryScale, pose.uz * ryScale,
          e2x * rzScale, e2y * rzScale, e2z * rzScale,
          wx, wy, wz,
        );
        // colorMix: 0 = emerald-teal, 0.5 = violet-magenta, 1.0 = golden-amber
        const colorMix = rand(pillarSeed, h + 6);
        pillarMeta.push(colorMix, cw * (0.68 + 0.32 * rand(pillarSeed, h + 7)), rand(pillarSeed, h + 8), side);
      }
      ord++;
    }
  }

  // -------------------------------------------------------------------------
  // 7. G4a Backlit Craggy Rocky Asteroids & G4b Sparkling Faceted Quartz/Ice Shards (Ref 4)
  // -------------------------------------------------------------------------
  const asteroidEvent = analysis.macroEvents.find((e) => e.kind === 'asteroid-belt');
  const astMatrices: number[] = [];
  const astSpin: number[] = [];
  const crysMatrices: number[] = [];
  const crysSpin: number[] = [];

  if (asteroidEvent && !analysis.isSilent) {
    const astSeed = deriveSeed(seed, 'asteroids');
    const firstSlot = Math.max(0, Math.ceil(startDistance / ASTEROID_SLOT_SPACING));
    let localOrdinal = 0;
    for (let slot = firstSlot; ; slot++) {
      const ds = slot * ASTEROID_SLOT_SPACING;
      if (ds >= endDistance) break;
      if (ds < startDistance) continue;
      const ts = path.timeAt(ds);
      if (ts < asteroidEvent.startS || ts > asteroidEvent.endS) continue;

      const fadeIn = smoothstep(asteroidEvent.startS, asteroidEvent.startS + 6.0, ts);
      const fadeOut = smoothstep(asteroidEvent.endS, asteroidEvent.endS - 6.0, ts);
      const density = fadeIn * fadeOut;
      if (density <= 0.05) continue;

      const pose = path.poseAt!(ts);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
      const inPortalZone = isInPortalExclusion(ds);
      const astFocus = sampleClimaxFocus(analysis, ts);

      // G4a: 1–2 dark craggy rocky boulders per slot with restrained scale hierarchy (1.8..32 m).
      const rocksInSlot =
        rand(astSeed, localOrdinal * 17) < density * 0.82
          ? rand(astSeed, localOrdinal * 17 + 1) < density * 0.48
            ? 2
            : 1
          : 0;
      for (let m = 0; m < rocksInSlot; m++) {
        const hBase = (localOrdinal * 3 + m) * 16;
        const rScale = rand(astSeed, hBase);
        const rAngle = rand(astSeed, hBase + 1);
        const rDist = rand(astSeed, hBase + 2);
        const rRotA = rand(astSeed, hBase + 3) * Math.PI * 2;
        const rRotB = rand(astSeed, hBase + 4) * Math.PI * 2;
        const rAx = rand(astSeed, hBase + 5) * 2 - 1;
        const rAy = rand(astSeed, hBase + 6) * 2 - 1;
        const rAz = rand(astSeed, hBase + 7) * 2 - 1;
        const rSpd = 0.08 + rand(astSeed, hBase + 8) * 0.34;

        // Power-law diameter 1.8..32 m -> substantial boulders without oversized giant blocks.
        const diameter = 1.8 + Math.pow(rScale, 2.8) * (ASTEROID_MAX_DIAMETER - 1.8);
        const radius = diameter * 0.5;
        // Surface strictly >= 10.0 m from spline (>= 8.0 m from camera eye).
        const rCenter = ASTEROID_MIN_SURFACE_CLEARANCE + radius + 4.0 + Math.pow(rDist, 1.25) * 85.0;
        if (inPortalZone && (rCenter < 42.0 || diameter > 18.0)) continue;
        if (
          astFocus !== CLIMAX_FOCUS.none &&
          astFocus !== CLIMAX_FOCUS.asteroidBelt &&
          (rCenter < 42.0 || diameter > 16.0 || rand(astSeed, hBase + 14) > 0.45)
        ) {
          continue;
        }
        const theta = rAngle * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const wx = pose.x + (rx * cosT + pose.ux * sinT) * rCenter;
        const wy = pose.y + (ry * cosT + pose.uy * sinT) * rCenter;
        const wz = pose.z + (rz * cosT + pose.uz * sinT) * rCenter;

        // Craggy asymmetric proportions strictly bounded inside `radius` (<= 1.0 * radius).
        const sx = radius * (0.62 + 0.38 * rand(astSeed, hBase + 9));
        const sy = radius * (0.58 + 0.42 * rand(astSeed, hBase + 10));
        const sz = radius * (0.55 + 0.45 * rand(astSeed, hBase + 11));
        pushRotatedScaleMatrix(astMatrices, rRotA, rRotB, sx, sy, sz, wx, wy, wz);

        const axLen = Math.hypot(rAx, rAy, rAz) || 1;
        astSpin.push(rAx / axLen, rAy / axLen, rAz / axLen, rSpd);
      }

      localOrdinal++;
    }
  }

  // -------------------------------------------------------------------------
  // 8. G4b — Thermally Coherent Cool-Exclusive Ice Crystals (Active in Cool & Silent)
  // -------------------------------------------------------------------------
  const crysSeed = deriveSeed(seed, 'ice-crystals');
  const firstC = Math.max(0, Math.ceil(startDistance / CRYSTAL_SLOT_SPACING));
  let crysOrdinal = 0;
  for (let slot = firstC; ; slot++) {
    const ds = slot * CRYSTAL_SLOT_SPACING;
    if (ds >= endDistance) break;
    if (ds < startDistance) continue;
    const ts = path.timeAt(ds);
    if (!analysis.isSilent && ts >= analysis.musicEndS - 2.0) continue;

    let coldWeight: number;
    if (analysis.isSilent) {
      coldWeight = CRYSTAL_SILENT_COLD_WEIGHT;
    } else {
      const heat = sampleCurve(analysis.starHeat, analysis.rate, ts);
      const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, ts);
      if (heat >= CRYSTAL_HEAT_CUTOFF || climaxW >= CRYSTAL_CLIMAX_CUTOFF) {
        crysOrdinal++;
        continue;
      }
      const val = sampleCurve(analysis.valley, analysis.rate, ts);
      coldWeight =
        (1 - smoothstep(0.26, CRYSTAL_HEAT_CUTOFF, heat)) *
        (1 - smoothstep(0.15, CRYSTAL_CLIMAX_CUTOFF, climaxW)) *
        (0.85 + 0.30 * val);
    }

    const pose = path.poseAt!(ts);
    const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
    const shardsInSlot =
      rand(crysSeed, crysOrdinal * 17) < Math.min(0.92, coldWeight * 0.85)
        ? rand(crysSeed, crysOrdinal * 17 + 1) < Math.min(0.55, coldWeight * 0.42)
          ? 2
          : 1
        : 0;

    for (let m = 0; m < shardsInSlot; m++) {
      const hBase = (crysOrdinal * 2 + m) * 16;
      const rScale = rand(crysSeed, hBase);
      const rAngle = rand(crysSeed, hBase + 1);
      const rDist = rand(crysSeed, hBase + 2);
      const rRotA = rand(crysSeed, hBase + 3) * Math.PI * 2;
      const rRotB = rand(crysSeed, hBase + 4) * Math.PI * 2;
      const rAx = rand(crysSeed, hBase + 5) * 2 - 1;
      const rAy = rand(crysSeed, hBase + 6) * 2 - 1;
      const rAz = rand(crysSeed, hBase + 7) * 2 - 1;
      const rSpd = 0.20 + rand(crysSeed, hBase + 8) * 0.55;

      const diameter = 1.4 + Math.pow(rScale, 1.8) * 5.6; // 1.4..7.0 m
      const radius = diameter * 0.5;
      const rCenter = ASTEROID_MIN_SURFACE_CLEARANCE + radius + 12.0 + Math.pow(rDist, 1.1) * 78.0;
      const side = rand(crysSeed, hBase + 12) < 0.5 ? 0 : Math.PI;
      const theta = side + (rAngle - 0.5) * 1.4;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const wx = pose.x + (rx * cosT + pose.ux * sinT) * rCenter;
      const wy = pose.y + (ry * cosT + pose.uy * sinT) * rCenter;
      const wz = pose.z + (rz * cosT + pose.uz * sinT) * rCenter;

      const sx = radius * (0.45 + 0.35 * rand(crysSeed, hBase + 9));
      const sy = radius * (0.75 + 0.25 * rand(crysSeed, hBase + 10));
      const sz = radius * (0.45 + 0.35 * rand(crysSeed, hBase + 11));
      pushRotatedScaleMatrix(crysMatrices, rRotA, rRotB, sx, sy, sz, wx, wy, wz);

      const axLen = Math.hypot(rAx, rAy, rAz) || 1;
      crysSpin.push(rAx / axLen, rAy / axLen, rAz / axLen, rSpd);
    }

    crysOrdinal++;
  }

  return {
    index,
    startDistance,
    length,
    ribbon: {
      vertices,
      spineFactor,
      indices,
    },
    hardware: {
      matrices: new Float32Array(hwMatrices),
      meta: new Float32Array(hwMeta),
      count: hwMatrices.length / 16,
    },
    megaRings: {
      matrices: new Float32Array(ringMatrices),
      meta: new Float32Array(ringMeta),
      count: ringMatrices.length / 16,
    },
    obsidianTori: {
      matrices: new Float32Array(toriMatrices),
      meta: new Float32Array(toriMeta),
      count: toriMatrices.length / 16,
    },
    spires: {
      matrices: new Float32Array(spireMatrices),
      meta: new Float32Array(spireMeta),
      count: spireMatrices.length / 16,
    },
    canyonPillars: {
      matrices: new Float32Array(pillarMatrices),
      meta: new Float32Array(pillarMeta),
      count: pillarMatrices.length / 16,
    },
    asteroids: {
      matrices: new Float32Array(astMatrices),
      spin: new Float32Array(astSpin),
      count: astMatrices.length / 16,
    },
    crystals: {
      matrices: new Float32Array(crysMatrices),
      spin: new Float32Array(crysSpin),
      count: crysMatrices.length / 16,
    },
  };
}
