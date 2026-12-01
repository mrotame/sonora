// The Solar Loom: pure, Worker- and Node-safe procedural segment geometry generator (G2, G3, G4).
// Produces transferable TypedArrays for the 5-facet Quantum Ribbon (G2), eye-centered Induction
// Rings (G3), and safety-cleared Crystalline Asteroids (G4) with strict origin-point ownership
// d ∈ [startDistance, startDistance + length). Zero Three.js or DOM imports.
import type { SegmentInput } from '../types.ts';
import { smoothstep } from '../dynamics.ts';
import { deriveSeed, rand } from '../../world/identity/seed.ts';
import { analyzeSolarLoom, sampleCurve } from './analysis.ts';
import { createSolarLoomPath } from './path.ts';

export const SOLAR_LOOM_EYE_HEIGHT = 1.8;
export const RIBBON_SAMPLES = 48;
export const RING_SPACING = 24;
export const RING_INNER_RADIUS = 7.0;
export const ASTEROID_MIN_SURFACE_CLEARANCE = 10.0;
const ASTEROID_SLOT_SPACING = 6.0;

export interface SolarLoomSegment {
  readonly index: number;
  readonly startDistance: number;
  readonly length: number;

  /** G2 — Quantum Ribbon continuous 5-facet extruded mesh (transferable). */
  readonly ribbon: {
    /** Stride 8: [px, py, pz, nx, ny, nz, u, v] per vertex (<= 4,200 verts/segment). */
    readonly vertices: Float32Array;
    /** Per-vertex Ribbon visibility alpha (1 - ringMode) for smooth ~2.0 s crossfade. */
    readonly modeAlpha: Float32Array;
    /** Triangle indices. */
    readonly indices: Uint16Array;
  };

  /** G3 — Induction Ring transforms owned by d ∈ [startDistance, startDistance + length). */
  readonly rings: {
    /** Stride 16: column-major 4x4 world matrix per ring instance. */
    readonly matrices: Float32Array;
    /** Per-ring mode opacity (ringMode at ring distance) + seed phase (stride 2). */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G4 — Crystalline Asteroid transforms owned by d ∈ [startDistance, startDistance + length). */
  readonly asteroids: {
    /** Stride 16: column-major 4x4 world matrix (diameter 2.5..26 m, surface >= 10 m clear of spline). */
    readonly matrices: Float32Array;
    /** Stride 4: [spinAxisX, spinAxisY, spinAxisZ, spinSpeedRadS] for stateless GPU tumble. */
    readonly spin: Float32Array;
    readonly count: number;
  };
}

// 5-facet architectural cross-section (8.0 m wide x 0.24 m rails + lower structural keel):
// Each entry: [localX (right), localY (up), normX, normY, uCoord].
// Center recessed conductive glass spans x ∈ [-3.05, +3.05] at y = 0; chamfered titanium rails
// rise to y = 0.24 over |x| ∈ [3.2, 3.8] with outer bevels at |x| = 4.0; lower keel dips to -0.32.
const PROFILE: readonly (readonly [number, number, number, number, number])[] = [
  [-4.0, 0.10, -0.92, 0.39, -1.0],
  [-3.8, 0.24, -0.25, 0.97, -0.95],
  [-3.2, 0.24, 0.25, 0.97, -0.80],
  [-3.05, 0.0, 0.0, 1.0, -0.76],
  [0.0, 0.0, 0.0, 1.0, 0.0],
  [3.05, 0.0, 0.0, 1.0, 0.76],
  [3.2, 0.24, -0.25, 0.97, 0.80],
  [3.8, 0.24, 0.25, 0.97, 0.95],
  [4.0, 0.10, 0.92, 0.39, 1.0],
  [2.8, -0.14, 0.35, -0.94, 1.15],
  [0.0, -0.32, 0.0, -1.0, 1.25],
  [-2.8, -0.14, -0.35, -0.94, -1.15],
  [-4.0, 0.10, -0.92, -0.39, -1.25],
];

const PROFILE_VERTS = PROFILE.length;

function writeMatrix4(
  out: Float32Array,
  offset: number,
  rx: number, ry: number, rz: number,
  ux: number, uy: number, uz: number,
  bx: number, by: number, bz: number,
  tx: number, ty: number, tz: number,
): void {
  out[offset] = rx;
  out[offset + 1] = ry;
  out[offset + 2] = rz;
  out[offset + 3] = 0;
  out[offset + 4] = ux;
  out[offset + 5] = uy;
  out[offset + 6] = uz;
  out[offset + 7] = 0;
  out[offset + 8] = bx;
  out[offset + 9] = by;
  out[offset + 10] = bz;
  out[offset + 11] = 0;
  out[offset + 12] = tx;
  out[offset + 13] = ty;
  out[offset + 14] = tz;
  out[offset + 15] = 1;
}

/** Builds a deterministic SolarLoomSegment for arc-length interval [startDistance, startDistance + length). */
export function buildSolarLoomSegment(input: SegmentInput): SolarLoomSegment {
  const { index, startDistance, length, worldSeed, seed, timeline } = input;
  const path = input.path ?? createSolarLoomPath(timeline, worldSeed);
  const analysis = analyzeSolarLoom(timeline, worldSeed);
  const endDistance = startDistance + length;

  // 1. G2 — Quantum Ribbon continuous 5-facet extruded mesh.
  const ringsCount = RIBBON_SAMPLES + 1;
  const totalVerts = ringsCount * PROFILE_VERTS;
  const vertices = new Float32Array(totalVerts * 8);
  const modeAlpha = new Float32Array(totalVerts);
  const quadCount = RIBBON_SAMPLES * (PROFILE_VERTS - 1);
  const indices = new Uint16Array(quadCount * 6);

  for (let j = 0; j < ringsCount; j++) {
    const s = j === RIBBON_SAMPLES ? endDistance : startDistance + (j / RIBBON_SAMPLES) * length;
    const t = path.timeAt(s);
    const pose = path.poseAt!(t);
    const rMode = sampleCurve(analysis.ringMode, analysis.rate, t);
    const ribbonAlpha = Math.max(0, Math.min(1, 1 - rMode));

    // Orthonormal right axis R = F x U.
    let rx = pose.fy * pose.uz - pose.fz * pose.uy;
    let ry = pose.fz * pose.ux - pose.fx * pose.uz;
    let rz = pose.fx * pose.uy - pose.fy * pose.ux;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl;
    ry /= rl;
    rz /= rl;

    const vCoord = s / 8.0;
    const ringVertBase = j * PROFILE_VERTS;
    for (let p = 0; p < PROFILE_VERTS; p++) {
      const [lx, ly, lnx, lny, uCoord] = PROFILE[p]!;
      const vi = ringVertBase + p;
      const o = vi * 8;
      vertices[o] = pose.x + rx * lx + pose.ux * ly;
      vertices[o + 1] = pose.y + ry * lx + pose.uy * ly;
      vertices[o + 2] = pose.z + rz * lx + pose.uz * ly;

      let nx = rx * lnx + pose.ux * lny;
      let ny = ry * lnx + pose.uy * lny;
      let nz = rz * lnx + pose.uz * lny;
      const nl = Math.hypot(nx, ny, nz) || 1;
      vertices[o + 3] = nx / nl;
      vertices[o + 4] = ny / nl;
      vertices[o + 5] = nz / nl;
      vertices[o + 6] = uCoord;
      vertices[o + 7] = vCoord;
      modeAlpha[vi] = ribbonAlpha;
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
      // Front-facing outward winding (counter-clockwise when viewed from above/outside).
      indices[idxWrite++] = a;
      indices[idxWrite++] = b;
      indices[idxWrite++] = c;
      indices[idxWrite++] = b;
      indices[idxWrite++] = d;
      indices[idxWrite++] = c;
    }
  }

  // 2. G3 — Induction Rings (origin-point ownership: d_k ∈ [startDistance, endDistance), centered on camera eye).
  const ringSeed = deriveSeed(worldSeed, 'ring-phase');
  const firstK = Math.max(0, Math.ceil(startDistance / RING_SPACING));
  const ringList: { d: number; k: number; mode: number }[] = [];
  for (let k = firstK; ; k++) {
    const dk = k * RING_SPACING;
    if (dk >= endDistance) break;
    if (dk < startDistance) continue;
    const tk = path.timeAt(dk);
    const mode = sampleCurve(analysis.ringMode, analysis.rate, tk);
    if (mode > 0.02) {
      ringList.push({ d: dk, k, mode });
    }
  }

  const ringMatrices = new Float32Array(ringList.length * 16);
  const ringMeta = new Float32Array(ringList.length * 2);
  for (let i = 0; i < ringList.length; i++) {
    const item = ringList[i]!;
    const tk = path.timeAt(item.d);
    const pose = path.poseAt!(tk);
    let rx = pose.fy * pose.uz - pose.fz * pose.uy;
    let ry = pose.fz * pose.ux - pose.fx * pose.uz;
    let rz = pose.fx * pose.uy - pose.fy * pose.ux;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl;
    ry /= rl;
    rz /= rl;

    // Centered strictly on camera eye trajectory: pose.pos + eyeHeight * pose.up.
    const cx = pose.x + pose.ux * SOLAR_LOOM_EYE_HEIGHT;
    const cy = pose.y + pose.uy * SOLAR_LOOM_EYE_HEIGHT;
    const cz = pose.z + pose.uz * SOLAR_LOOM_EYE_HEIGHT;
    writeMatrix4(
      ringMatrices,
      i * 16,
      rx, ry, rz,
      pose.ux, pose.uy, pose.uz,
      -pose.fx, -pose.fy, -pose.fz,
      cx, cy, cz,
    );
    ringMeta[i * 2] = item.mode;
    ringMeta[i * 2 + 1] = rand(ringSeed, item.k);
  }

  // 3. G4 — Crystalline Obsidian & Ice Asteroid Belt (only when selected in macroEvents).
  const asteroidEvent = analysis.macroEvents.find((e) => e.kind === 'asteroid-belt');
  const astMatricesList: number[] = [];
  const astSpinList: number[] = [];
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
      let rx = pose.fy * pose.uz - pose.fz * pose.uy;
      let ry = pose.fz * pose.ux - pose.fx * pose.uz;
      let rz = pose.fx * pose.uy - pose.fy * pose.ux;
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl;
      ry /= rl;
      rz /= rl;

      // Up to 2 deterministic crystalline shards per slot depending on envelope density.
      const shardsInSlot = rand(astSeed, localOrdinal * 11) < density * 0.85 ? (rand(astSeed, localOrdinal * 11 + 1) < density * 0.55 ? 2 : 1) : 0;
      for (let m = 0; m < shardsInSlot; m++) {
        const hBase = (localOrdinal * 2 + m) * 16;
        const rScale = rand(astSeed, hBase);
        const rAngle = rand(astSeed, hBase + 1);
        const rDist = rand(astSeed, hBase + 2);
        const rRotA = rand(astSeed, hBase + 3) * Math.PI * 2;
        const rRotB = rand(astSeed, hBase + 4) * Math.PI * 2;
        const rAx = rand(astSeed, hBase + 5) * 2 - 1;
        const rAy = rand(astSeed, hBase + 6) * 2 - 1;
        const rAz = rand(astSeed, hBase + 7) * 2 - 1;
        const rSpd = 0.12 + rand(astSeed, hBase + 8) * 0.42;

        // Diameter 2.5..26 m -> bounding radius 1.25..13.0 m.
        const diameter = 2.5 + Math.pow(rScale, 1.8) * 23.5;
        const radius = diameter * 0.5;
        // Center offset >= 10.0 + radius guarantees nearest shard surface >= 10.0 m from spline (>= 8.2 m from eye).
        const rCenter = ASTEROID_MIN_SURFACE_CLEARANCE + radius + 4.0 + Math.pow(rDist, 1.2) * 68.0;
        const theta = rAngle * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const wx = pose.x + (rx * cosT + pose.ux * sinT) * rCenter;
        const wy = pose.y + (ry * cosT + pose.uy * sinT) * rCenter;
        const wz = pose.z + (rz * cosT + pose.uz * sinT) * rCenter;

        // Anisotropic crystal proportions bounded strictly within `radius` (max axis <= 1.0 * radius).
        const sx = radius * (0.65 + 0.35 * rand(astSeed, hBase + 9));
        const sy = radius * (0.72 + 0.28 * rand(astSeed, hBase + 10));
        const sz = radius * (0.55 + 0.45 * rand(astSeed, hBase + 11));

        // Deterministic orientation basis (Y then X rotation).
        const ca = Math.cos(rRotA), sa = Math.sin(rRotA);
        const cb = Math.cos(rRotB), sb = Math.sin(rRotB);
        const m00 = ca * sx, m01 = 0, m02 = -sa * sx;
        const m10 = sa * sb * sy, m11 = cb * sy, m12 = ca * sb * sy;
        const m20 = sa * cb * sz, m21 = -sb * sz, m22 = ca * cb * sz;

        astMatricesList.push(
          m00, m01, m02, 0,
          m10, m11, m12, 0,
          m20, m21, m22, 0,
          wx, wy, wz, 1,
        );

        const axLen = Math.hypot(rAx, rAy, rAz) || 1;
        astSpinList.push(rAx / axLen, rAy / axLen, rAz / axLen, rSpd);
      }
      localOrdinal++;
    }
  }

  return {
    index,
    startDistance,
    length,
    ribbon: {
      vertices,
      modeAlpha,
      indices,
    },
    rings: {
      matrices: ringMatrices,
      meta: ringMeta,
      count: ringList.length,
    },
    asteroids: {
      matrices: new Float32Array(astMatricesList),
      spin: new Float32Array(astSpinList),
      count: astMatricesList.length / 16,
    },
  };
}
