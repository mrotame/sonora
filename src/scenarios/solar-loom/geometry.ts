// The Solar Loom v6: pure, Worker- and Node-safe procedural segment geometry generator.
// Produces zero-copy transferable TypedArrays (depth <= 1) for both near (120 m) and farField (360 m) layers:
//   G2  — Always-continuous 19-vertex (near) / 7-vertex (far) reflective glass track
//   G2b — Spaced curved edge brackets & eye-cleared volumetric track collar rings (collars in ZONE_RINGS only)
//   G3  — Spaced monumental portals of 3–5 heavy mega-rings (anchored strictly inside ZONE_RINGS)
//   G3b — Abundant (>= 10 per ring stretch) floating off-track beat-synced obsidian torus rings (ZONE_RINGS only)
//   G8b — 3D volumetric raymarched close-nebula cloud ellipsoids flanking & veiling the corridor
//   G4a — High-density thermally-varied craggy asteroids (1.8..32 m, >= 10 m clear, strictly in ZONE_ASTEROIDS)
//   G4b — Contrasting sparkling faceted quartz/ice shards
// Zero Three.js or DOM imports; global-slot deterministic seeding guarantees bit-exact near <-> far parity.
import type { SegmentInput, TrackPath } from '../types.ts';
import { smoothstep } from '../dynamics.ts';
import { deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';
import { SOLAR_LOOM_BEATS } from './beats.ts';
import {
  analyzeSolarLoom,
  BH_ASTEROID_CLEARANCE_DEG,
  BH_PEAK_CLEARANCE_WINDOW_S,
  CLIMAX_FOCUS,
  computeBlackHoleFlyby,
  CORRIDOR_ZONE,
  sampleClimaxFocus,
  sampleCorridorZone,
  sampleCurve,
  type SolarLoomAnalysis,
} from './analysis.ts';
import { createSolarLoomPath, starDirectionAt } from './path.ts';

export const SOLAR_LOOM_EYE_HEIGHT = 2.0;
export const RIBBON_SAMPLES = 48;
export const FAR_SEGMENT_LENGTH = 360;
export const FAR_RIBBON_SAMPLES = 48;
export const FAR_ASTEROID_MIN_DIAMETER = 7.5;
export const PORTAL_PERIOD = 310;
export const PORTAL_RING_SPACING = 28;
export const PORTAL_CLIMAX_RING_SPACING = 31;
export const PORTAL_EXCLUSION_MARGIN = 45.0;
export const MEGA_RING_INNER_RADIUS = 10.5;
export const MEGA_RING_OUTER_RADIUS = 11.85;
export const MEGA_RING_HALF_DEPTH = 0.80;
export const TUNNEL_REF_ASPECT = 16 / 9;
export const TUNNEL_EXIT_LEAD_S = 0.0;
export const TUNNEL_MIN_SPACING_M = 16.0;
export const TUNNEL_MAX_SPACING_M = 56.0;
export const TUNNEL_FALLBACK_SPACING_M = 28.0;
export const COLLAR_INNER_RADIUS = 6.5;
export const ASTEROID_MAX_DIAMETER = 32.0;
export const ASTEROID_MIN_SURFACE_CLEARANCE = 10.0;
export const ASTEROID_SLOT_SPACING = 6.0;
export const CRYSTAL_SLOT_SPACING = 13.0;
export const CRYSTAL_HEAT_CUTOFF = 0.42;
export const CRYSTAL_CLIMAX_CUTOFF = 0.42;
export const CRYSTAL_SILENT_COLD_WEIGHT = 0.65;
export const MIN_FLOATING_TORI_PER_RING_SPAN = 10;
export const FLOATING_TORUS_PEAK_EXPANSION = 1.18;

const HARDWARE_SPACING = 20;
const PILLAR_SLOT_SPACING = 115;

export interface TunnelRingPlacement {
  readonly ringIndex: number;
  readonly spanIndex: number;
  readonly distanceM: number;
  readonly passTimeS: number;
  readonly exitTimeS: number;
  readonly beatTimeS: number | null;
  readonly inClimax: boolean;
}

export interface FloatingTorusPlacement {
  readonly spanIndex: number;
  readonly ordinal: number;
  readonly originDistance: number;
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  readonly majorR: number;
  readonly rotA: number;
  readonly rotB: number;
  readonly spinSpeed: number;
  readonly seedPhase: number;
}

export interface PortalInterval {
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
    /** Per-vertex baked unit forward spline tangent [tx, ty, tz] (eliminates noisy dFdx/dFdy tangent artifacts). */
    readonly tangents: Float32Array;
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

  /** G8b — 3D volumetric close-nebula ellipsoid clouds flanking harmonic/golden curves (orthogonal scaled basis). */
  readonly canyonPillars: {
    readonly matrices: Float32Array;
    /** Stride 4: [colorMix (0=emerald, 0.5=violet, 1=amber), density, seedPhase, flipSign]. */
    readonly meta: Float32Array;
    readonly count: number;
  };

  /** G4a — Backlit craggy rocky asteroids (diameter 1.8..32 m, surface >= 10 m clear of spline). */
  readonly asteroids: {
    readonly matrices: Float32Array;
    /** Stride 4: [axisX, axisY, axisZ, spinSpeedRadS]. */
    readonly spin: Float32Array;
    /** Stride 4: [seedOff, variantRoll, mineralTint, crackFreq]. */
    readonly meta: Float32Array;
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

/** Lightweight far-field segment descriptor (depth <= 1 TypedArrays for zero-copy Worker transfer). */
export interface SolarLoomFarSegment {
  readonly index: number;
  readonly startDistance: number;
  readonly length: number;

  readonly ribbon: {
    readonly vertices: Float32Array;
    readonly tangents: Float32Array;
    readonly spineFactor: Float32Array;
    readonly indices: Uint16Array;
  };

  readonly megaRings: {
    readonly matrices: Float32Array;
    readonly meta: Float32Array;
    readonly count: number;
  };

  readonly asteroids: {
    readonly matrices: Float32Array;
    readonly spin: Float32Array;
    readonly meta: Float32Array;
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

const FAR_PROFILE_INDICES: readonly number[] = [0, 2, 5, 7, 9, 12, 14];
const NEAR_PROFILE_INDICES: readonly number[] = PROFILE.map((_, idx) => idx);

function buildRibbonData(
  startDistance: number,
  length: number,
  samples: number,
  profileIndices: readonly number[],
  path: TrackPath,
  analysis: SolarLoomAnalysis,
): { vertices: Float32Array; tangents: Float32Array; spineFactor: Float32Array; indices: Uint16Array } {
  const endDistance = startDistance + length;
  const pCount = profileIndices.length;
  const ringsCount = samples + 1;
  const totalVerts = ringsCount * pCount;
  const vertices = new Float32Array(totalVerts * 8);
  const tangents = new Float32Array(totalVerts * 3);
  const spineFactor = new Float32Array(totalVerts);
  const quadCount = samples * (pCount - 1);
  const indices = new Uint16Array(quadCount * 6);

  for (let j = 0; j < ringsCount; j++) {
    const s = j === samples ? endDistance : startDistance + (j / samples) * length;
    const t = path.timeAt(s);
    const pose = path.poseAt!(t);
    const climaxW = analysis.isSilent ? 0 : sampleCurve(analysis.climaxWeight, analysis.rate, t);
    const spine = smoothstep(0.45, 0.95, climaxW);
    const widthScale = 1.0 - 0.34 * spine;

    const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
    const fLen = Math.hypot(pose.fx, pose.fy, pose.fz) || 1;
    const tfx = pose.fx / fLen;
    const tfy = pose.fy / fLen;
    const tfz = pose.fz / fLen;
    const vCoord = s / 8.0;
    const ringVertBase = j * pCount;
    for (let p = 0; p < pCount; p++) {
      const [rawLx, ly, lnx, lny, uCoord] = PROFILE[profileIndices[p]!]!;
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

      const to = vi * 3;
      tangents[to] = tfx;
      tangents[to + 1] = tfy;
      tangents[to + 2] = tfz;
      spineFactor[vi] = spine;
    }
  }

  let idxWrite = 0;
  for (let j = 0; j < samples; j++) {
    const r0 = j * pCount;
    const r1 = (j + 1) * pCount;
    for (let p = 0; p < pCount - 1; p++) {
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

  return { vertices, tangents, spineFactor, indices };
}

const DEG_RAD = Math.PI / 180;
const TUNNEL_RING_SAMPLE_ANGLES = 36;
const tunnelCache = new WeakMap<TrackPath, Map<string, readonly TunnelRingPlacement[]>>();

function isRingVisibleInFrustumAt(
  path: TrackPath,
  ringDistanceM: number,
  viewTimeS: number,
): boolean {
  const passT = path.timeAt(ringDistanceM);
  const rPose = path.poseAt!(passT);
  const [rrx, rry, rrz] = rightAxis(rPose.fx, rPose.fy, rPose.fz, rPose.ux, rPose.uy, rPose.uz);
  const cx = rPose.x + rPose.ux * SOLAR_LOOM_EYE_HEIGHT;
  const cy = rPose.y + rPose.uy * SOLAR_LOOM_EYE_HEIGHT;
  const cz = rPose.z + rPose.uz * SOLAR_LOOM_EYE_HEIGHT;

  const cPose = path.poseAt!(viewTimeS);
  const [crx, cry, crz] = rightAxis(cPose.fx, cPose.fy, cPose.fz, cPose.ux, cPose.uy, cPose.uz);
  const ex = cPose.x + cPose.ux * SOLAR_LOOM_EYE_HEIGHT;
  const ey = cPose.y + cPose.uy * SOLAR_LOOM_EYE_HEIGHT;
  const ez = cPose.z + cPose.uz * SOLAR_LOOM_EYE_HEIGHT;

  const fovDeg = path.fovAt ? path.fovAt(viewTimeS) : 78;
  const tanV = Math.tan(Math.max(20, Math.min(165, fovDeg)) * 0.5 * DEG_RAD);
  const tanH = tanV * TUNNEL_REF_ASPECT;
  const nearPlane = 0.5;

  const profileSamples: readonly (readonly [number, number])[] = [
    [MEGA_RING_INNER_RADIUS, -0.46],
    [MEGA_RING_INNER_RADIUS, 0.46],
    [MEGA_RING_INNER_RADIUS + 0.22, 0.66],
    [MEGA_RING_OUTER_RADIUS, MEGA_RING_HALF_DEPTH],
  ];

  for (let ai = 0; ai < TUNNEL_RING_SAMPLE_ANGLES; ai++) {
    const theta = (ai / TUNNEL_RING_SAMPLE_ANGLES) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const dirX = rrx * ct + rPose.ux * st;
    const dirY = rry * ct + rPose.uy * st;
    const dirZ = rrz * ct + rPose.uz * st;

    for (let pi = 0; pi < profileSamples.length; pi++) {
      const [rad, zOff] = profileSamples[pi]!;
      const px = cx + dirX * rad - rPose.fx * zOff - ex;
      const py = cy + dirY * rad - rPose.fy * zOff - ey;
      const pz = cz + dirZ * rad - rPose.fz * zOff - ez;

      const vz = px * cPose.fx + py * cPose.fy + pz * cPose.fz;
      if (vz < nearPlane) continue;
      const vx = px * crx + py * cry + pz * crz;
      const vy = px * cPose.ux + py * cPose.uy + pz * cPose.uz;
      if (Math.abs(vx) <= vz * tanH && Math.abs(vy) <= vz * tanV) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Computes the exact timestamp when a 3D chamfered track-encircling mega-ring at arc-length
 * `ringDistanceM` completely exits the curved 16:9 viewing frustum along `path`.
 */
export function ringExitTime(path: TrackPath, ringDistanceM: number): number {
  const passT = path.timeAt(ringDistanceM);
  let hi = passT + 0.25;
  let lo = Math.max(0, passT - 2.4);
  if (!isRingVisibleInFrustumAt(path, ringDistanceM, lo)) {
    for (let step = 0; step < 16; step++) {
      const cand = lo + ((passT - lo) * (step + 1)) / 17;
      if (isRingVisibleInFrustumAt(path, ringDistanceM, cand)) {
        lo = cand;
        break;
      }
    }
  }
  if (!isRingVisibleInFrustumAt(path, ringDistanceM, lo)) {
    return passT;
  }
  for (let iter = 0; iter < 22; iter++) {
    const mid = 0.5 * (lo + hi);
    if (isRingVisibleInFrustumAt(path, ringDistanceM, mid)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Deterministic WeakMap-memoized continuous bass-beat tunnel disc placements across all ZONE_RINGS spans (v11 FR-004).
 * Uses clean musical subdivision locking (1x / 2x / 4x beats + 0.5x half-beat gap fills), 0.0 s exit lead,
 * monotonic 22-iter frustum-exit solving (<= 35 ms accuracy), >= 16.0 m clearance, and even ~28 m beatless fallback.
 */
export function computeTunnelRingPlacements(
  analysis: SolarLoomAnalysis,
  path: TrackPath,
  worldSeed: Seed,
): readonly TunnelRingPlacement[] {
  const cacheKey = `${worldSeed[0]}.${worldSeed[1]}.${worldSeed[2]}.${worldSeed[3]}:${analysis.musicEndS.toFixed(3)}:${analysis.bassBeats.beats.length}`;
  let byKey = tunnelCache.get(path);
  const cached = byKey?.get(cacheKey);
  if (cached) return cached;

  if (analysis.isSilent || analysis.corridorZoneSpans.length === 0) {
    return [];
  }

  const maxMusicDist = path.distanceAt(Math.max(0, analysis.musicEndS - 2.0));
  const useBeats =
    analysis.bassBeats.beats.length > 0 &&
    analysis.bassBeats.confidence >= SOLAR_LOOM_BEATS.minConfidence;
  const beats = analysis.bassBeats.beats;
  const beatPeriodS = analysis.bassBeats.periodS > 0 ? analysis.bassBeats.periodS : 0.5;

  const solveDistanceForExitTime = (
    targetExitS: number,
    dMin: number,
    dMax: number,
  ): number | null => {
    if (dMax <= dMin + 1e-3) return null;
    const tAtMin = ringExitTime(path, dMin);
    const tAtMax = ringExitTime(path, dMax);
    if (targetExitS < tAtMin - 0.015 || targetExitS > tAtMax + 0.015) {
      return null;
    }
    const camD = path.distanceAt(Math.max(0, targetExitS));
    let lo = Math.max(dMin, Math.min(dMax, camD - 2.0));
    while (lo > dMin && isRingVisibleInFrustumAt(path, lo, targetExitS)) {
      lo = Math.max(dMin, lo - 12.0);
    }
    if (isRingVisibleInFrustumAt(path, lo, targetExitS)) {
      return Math.abs(tAtMin - targetExitS) <= 0.015 ? dMin : null;
    }

    let hi = Math.max(lo + 0.5, Math.min(dMax, camD + 16.0));
    while (hi < dMax && !isRingVisibleInFrustumAt(path, hi, targetExitS)) {
      hi = Math.min(dMax, hi + 18.0);
    }
    if (!isRingVisibleInFrustumAt(path, hi, targetExitS)) {
      return Math.abs(tAtMax - targetExitS) <= 0.015 ? dMax : null;
    }

    for (let iter = 0; iter < 22; iter++) {
      const mid = 0.5 * (lo + hi);
      if (isRingVisibleInFrustumAt(path, mid, targetExitS)) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return 0.5 * (lo + hi);
  };

  const placements: TunnelRingPlacement[] = [];
  let globalIndex = 0;

  for (let sIdx = 0; sIdx < analysis.corridorZoneSpans.length; sIdx++) {
    const span = analysis.corridorZoneSpans[sIdx]!;
    if (span.kind !== 'rings') continue;

    const d0 = path.distanceAt(span.t0);
    const d1 = Math.min(path.distanceAt(span.t1), maxMusicDist);
    const spanLenM = d1 - d0;
    if (spanLenM < 20) continue;

    const inset = Math.min(8.0, spanLenM * 0.08);
    const usableStart = d0 + inset;
    const usableEnd = Math.max(usableStart, d1 - inset);
    if (usableEnd - usableStart < 6.0) continue;

    interface CandidateRing {
      distanceM: number;
      passTimeS: number;
      exitTimeS: number;
      beatTimeS: number | null;
    }
    const spanRings: CandidateRing[] = [];

    if (useBeats) {
      const tExitMin = ringExitTime(path, usableStart);
      const tExitMax = ringExitTime(path, usableEnd);

      // Gather all candidate beats inside this Ring Stretch and measure single-beat physical spacing.
      const spanBeatIdx: number[] = [];
      const spanBeatDist: number[] = [];
      for (let bi = 0; bi < beats.length; bi++) {
        const bt = beats[bi]!;
        const targetExitS = bt + TUNNEL_EXIT_LEAD_S;
        if (targetExitS < tExitMin - 0.015 || targetExitS > tExitMax + 0.015) continue;
        spanBeatIdx.push(bi);
        spanBeatDist.push(path.distanceAt(Math.max(0, targetExitS)));
      }

      if (spanBeatIdx.length > 0) {
        // Choose consistent musical subdivision stride (1x / 2x / 4x) per coherent speed window
        // so slow stretches lock cleanly onto every 2nd (or 4th) beat instead of dropping beats irregularly.
        const nCand = spanBeatIdx.length;
        const beatStepM = new Float64Array(nCand);
        for (let k = 0; k < nCand; k++) {
          const prevD = k > 0 ? spanBeatDist[k]! - spanBeatDist[k - 1]! : nCand > 1 ? spanBeatDist[1]! - spanBeatDist[0]! : TUNNEL_FALLBACK_SPACING_M;
          const nextD = k + 1 < nCand ? spanBeatDist[k + 1]! - spanBeatDist[k]! : prevD;
          beatStepM[k] = Math.min(prevD, nextD);
        }

        // Choose a single stable musical subdivision stride (1x / 2x / 4x) per Ring Stretch from its
        // minimum single-beat spacing so no beat inside the stretch triggers an irregular skip.
        const sortedSteps = Float64Array.from(beatStepM).sort();
        const minStep = sortedSteps[Math.min(1, sortedSteps.length - 1)] ?? TUNNEL_FALLBACK_SPACING_M;
        const baseStride: 1 | 2 | 4 =
          minStep >= TUNNEL_MIN_SPACING_M + 1.5
            ? 1
            : minStep * 2 >= TUNNEL_MIN_SPACING_M + 1.5
              ? 2
              : 4;

        const firstPhase2 = spanBeatIdx[0]! & 1;
        const firstPhase4 = spanBeatIdx[0]! & 3;
        for (let k = 0; k < nCand; k++) {
          const bi = spanBeatIdx[k]!;
          if (baseStride === 2 && (bi & 1) !== firstPhase2) continue;
          if (baseStride === 4 && (bi & 3) !== firstPhase4) continue;

          const beatTimeS = beats[bi]!;
          const targetExitS = beatTimeS + TUNNEL_EXIT_LEAD_S;
          const solvedD = solveDistanceForExitTime(targetExitS, usableStart, usableEnd);
          if (solvedD === null) continue;
          const passTimeS = path.timeAt(solvedD);
          if (sampleCorridorZone(analysis, passTimeS) !== CORRIDOR_ZONE.rings) continue;

          const prev = spanRings.length > 0 ? spanRings[spanRings.length - 1]! : null;
          if (prev && solvedD - prev.distanceM < TUNNEL_MIN_SPACING_M) {
            continue;
          }
          const exitTimeS = ringExitTime(path, solvedD);
          if (Math.abs(exitTimeS - targetExitS) > 0.035) continue;
          spanRings.push({ distanceM: solvedD, passTimeS, exitTimeS, beatTimeS });
        }
      }
    }

    // Fill any quiet/beatless stretches (> TUNNEL_MAX_SPACING_M) evenly around ~28 m while respecting >= 16.0 m clearance;
    // between two synced beats on fast slow-BPM spans, insert exact midpoint half-beat (0.5x) rings first.
    const filled: CandidateRing[] = [];
    const pushFillBetween = (startD: number, endD: number, inclusiveEnd: boolean) => {
      const spanGap = endD - startD;
      const maxSteps = Math.floor(spanGap / TUNNEL_MIN_SPACING_M);
      if (maxSteps < (inclusiveEnd ? 1 : 2)) return;
      const segments = Math.max(inclusiveEnd ? 1 : 2, Math.round(spanGap / TUNNEL_FALLBACK_SPACING_M));
      const stepCount = Math.min(maxSteps, segments);
      const step = spanGap / stepCount;
      const limit = inclusiveEnd ? stepCount : stepCount - 1;
      for (let k = 1; k <= limit; k++) {
        const d = startD + step * k;
        const passT = path.timeAt(d);
        if (sampleCorridorZone(analysis, passT) !== CORRIDOR_ZONE.rings) continue;
        filled.push({
          distanceM: d,
          passTimeS: passT,
          exitTimeS: ringExitTime(path, d),
          beatTimeS: null,
        });
      }
    };

    const fillBetweenBeats = (cur: CandidateRing, next: CandidateRing): void => {
      const gapM = next.distanceM - cur.distanceM;
      if (gapM <= TUNNEL_MAX_SPACING_M) return;
      if (
        cur.beatTimeS !== null &&
        next.beatTimeS !== null &&
        next.beatTimeS - cur.beatTimeS <= beatPeriodS * 2.35 &&
        gapM >= TUNNEL_MIN_SPACING_M * 2.0
      ) {
        const midBeatT = 0.5 * (cur.beatTimeS + next.beatTimeS);
        const solvedMid = solveDistanceForExitTime(
          midBeatT + TUNNEL_EXIT_LEAD_S,
          cur.distanceM + TUNNEL_MIN_SPACING_M,
          next.distanceM - TUNNEL_MIN_SPACING_M,
        );
        if (
          solvedMid !== null &&
          solvedMid - cur.distanceM >= TUNNEL_MIN_SPACING_M &&
          next.distanceM - solvedMid >= TUNNEL_MIN_SPACING_M
        ) {
          const passT = path.timeAt(solvedMid);
          if (sampleCorridorZone(analysis, passT) === CORRIDOR_ZONE.rings) {
            const exitT = ringExitTime(path, solvedMid);
            if (Math.abs(exitT - (midBeatT + TUNNEL_EXIT_LEAD_S)) <= 0.035) {
              filled.push({
                distanceM: solvedMid,
                passTimeS: passT,
                exitTimeS: exitT,
                beatTimeS: midBeatT,
              });
              return;
            }
          }
        }
      }
      pushFillBetween(cur.distanceM, next.distanceM, false);
    };

    if (spanRings.length === 0) {
      const dFirst = usableStart;
      const passFirst = path.timeAt(dFirst);
      if (sampleCorridorZone(analysis, passFirst) === CORRIDOR_ZONE.rings) {
        filled.push({
          distanceM: dFirst,
          passTimeS: passFirst,
          exitTimeS: ringExitTime(path, dFirst),
          beatTimeS: null,
        });
        pushFillBetween(dFirst, usableEnd, true);
      }
    } else {
      const firstBeat = spanRings[0]!;
      if (firstBeat.distanceM - usableStart > TUNNEL_MAX_SPACING_M) {
        const dAnchor = usableStart;
        const passAnchor = path.timeAt(dAnchor);
        if (sampleCorridorZone(analysis, passAnchor) === CORRIDOR_ZONE.rings) {
          filled.push({
            distanceM: dAnchor,
            passTimeS: passAnchor,
            exitTimeS: ringExitTime(path, dAnchor),
            beatTimeS: null,
          });
          pushFillBetween(dAnchor, firstBeat.distanceM, false);
        }
      }
      for (let i = 0; i < spanRings.length; i++) {
        const cur = spanRings[i]!;
        filled.push(cur);
        const next = i + 1 < spanRings.length ? spanRings[i + 1]! : null;
        if (next && next.distanceM - cur.distanceM > TUNNEL_MAX_SPACING_M) {
          fillBetweenBeats(cur, next);
        }
      }
      const lastBeat = spanRings[spanRings.length - 1]!;
      if (usableEnd - lastBeat.distanceM > TUNNEL_MAX_SPACING_M) {
        pushFillBetween(lastBeat.distanceM, usableEnd, true);
      }
    }

    for (let i = 0; i < filled.length; i++) {
      const c = filled[i]!;
      const localClimax = sampleCurve(analysis.climaxWeight, analysis.rate, c.passTimeS);
      placements.push({
        ringIndex: globalIndex++,
        spanIndex: sIdx,
        distanceM: c.distanceM,
        passTimeS: c.passTimeS,
        exitTimeS: c.exitTimeS,
        beatTimeS: c.beatTimeS,
        inClimax: localClimax > 0.30,
      });
    }
  }

  if (!byKey) {
    byKey = new Map();
    tunnelCache.set(path, byKey);
  }
  byKey.set(cacheKey, placements);
  return placements;
}

/**
 * Computes deterministic PortalIntervals anchored strictly inside ZONE_RINGS spans.
 * Retained as a compatibility helper for external inspections; G3 tunnel discs use computeTunnelRingPlacements().
 */
export function computePortalIntervals(
  analysis: SolarLoomAnalysis,
  path: TrackPath,
  worldSeed: Seed,
): readonly PortalInterval[] {
  if (analysis.isSilent || analysis.corridorZoneSpans.length === 0) return [];

  const portalSeed = deriveSeed(worldSeed, 'portal-phase');
  const intervals: PortalInterval[] = [];
  let portalIndex = 0;

  for (let sIdx = 0; sIdx < analysis.corridorZoneSpans.length; sIdx++) {
    const span = analysis.corridorZoneSpans[sIdx]!;
    if (span.kind !== 'rings') continue;

    const d0 = path.distanceAt(span.t0);
    const d1 = path.distanceAt(span.t1);
    const spanLenM = d1 - d0;
    if (spanLenM < 32) continue;

    const inset = Math.min(14.0, spanLenM * 0.12);
    const usableStart = d0 + inset;
    const usableEnd = d1 - inset;
    const usableLen = usableEnd - usableStart;

    const midT = 0.5 * (span.t0 + span.t1);
    const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, midT);
    const inClimax = climaxW > 0.30;
    const ringSpacingM = inClimax ? PORTAL_CLIMAX_RING_SPACING : PORTAL_RING_SPACING;

    const maxRingsPossible = Math.floor(usableLen / ringSpacingM) + 1;
    if (maxRingsPossible < 2) continue;

    // Place 1 portal per ~220 m of usable ZONE_RINGS arc-length (clamped to [1, 5])
    // so doubled 20–30 s ring stretches maintain steady portal pacing without overlap.
    const portalCount = Math.max(1, Math.min(5, Math.floor(usableLen / 220)));
    const subStride = usableLen / portalCount;
    const subLen = portalCount > 1 ? subStride * 0.84 : usableLen;

    for (let k = 0; k < portalCount; k++) {
      const desiredRings = inClimax
        ? 3 + (rand(portalSeed, portalIndex * 7) < 0.55 ? 1 : 0)
        : 3 + Math.floor(rand(portalSeed, portalIndex * 7) * 3);
      const subMaxRings = Math.floor(subLen / ringSpacingM) + 1;
      const ringCount = Math.max(2, Math.min(desiredRings, subMaxRings));
      const portalLen = (ringCount - 1) * ringSpacingM;

      let portalStartD: number;
      if (portalCount > 1) {
        const subStart = usableStart + k * subStride + (k > 0 ? subStride * 0.08 : 0);
        const slack = Math.max(0, subLen - portalLen);
        portalStartD = subStart + slack * (0.25 + 0.5 * rand(portalSeed, portalIndex * 7 + 1));
      } else {
        const slack = Math.max(0, usableLen - portalLen);
        portalStartD = usableStart + slack * 0.5;
      }
      const portalEndD = portalStartD + portalLen;
      if (portalEndD > usableEnd + 1e-3) continue;

      intervals.push({
        portalIndex,
        startD: portalStartD,
        endD: portalEndD,
        inClimax,
        ringCount,
        ringSpacingM,
      });
      portalIndex++;
    }
  }

  return intervals;
}

function emitMegaRingsForRange(
  startDistance: number,
  endDistance: number,
  tunnelRings: readonly TunnelRingPlacement[],
  portalSeed: Seed,
  path: TrackPath,
  analysis: SolarLoomAnalysis,
): { matrices: Float32Array; meta: Float32Array; count: number } {
  const ringMatrices: number[] = [];
  const ringMeta: number[] = [];
  if (analysis.isSilent) {
    return { matrices: new Float32Array(0), meta: new Float32Array(0), count: 0 };
  }

  for (let i = 0; i < tunnelRings.length; i++) {
    const tr = tunnelRings[i]!;
    if (tr.distanceM < startDistance || tr.distanceM >= endDistance) continue;
    const pose = path.poseAt!(tr.passTimeS);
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
    const localClimax = sampleCurve(analysis.climaxWeight, analysis.rate, tr.passTimeS);
    ringMeta.push(localClimax, rand(portalSeed, tr.ringIndex * 19 + 7));
  }

  return {
    matrices: new Float32Array(ringMatrices),
    meta: new Float32Array(ringMeta),
    count: ringMatrices.length / 16,
  };
}

/**
 * Computes span-owned deterministic placements for smaller floating off-track obsidian rings (G3b).
 * Guarantees >= 10 (12–16 nominal) non-overlapping floating rings inside every ZONE_RINGS span
 * across cool, warm, hot/climax, slow, and short tracks, strictly clear of portals and track
 * even at peak 1.18x beat radial expansion + rim vibration, with 0 rings in ZONE_ASTEROIDS or silence.
 */
export function computeFloatingToriPlacements(
  analysis: SolarLoomAnalysis,
  path: TrackPath,
  worldSeed: Seed,
  _tunnelOrPortals?: readonly TunnelRingPlacement[] | readonly PortalInterval[],
): readonly FloatingTorusPlacement[] {
  if (analysis.isSilent || analysis.corridorZoneSpans.length === 0) return [];

  const toriSeed = deriveSeed(worldSeed, 'obsidian-tori-v6');
  const maxMusicDist = path.distanceAt(Math.max(0, analysis.musicEndS - 0.6));
  const placements: FloatingTorusPlacement[] = [];

  for (let sIdx = 0; sIdx < analysis.corridorZoneSpans.length; sIdx++) {
    const span = analysis.corridorZoneSpans[sIdx]!;
    if (span.kind !== 'rings') continue;

    const d0 = path.distanceAt(span.t0);
    const d1 = Math.min(path.distanceAt(span.t1), maxMusicDist);
    const spanLen = d1 - d0;
    if (spanLen < 10) continue;

    const inset = Math.min(5.0, spanLen * 0.05);
    const usableStart = d0 + inset;
    const usableEnd = Math.max(usableStart + 2.0, d1 - inset);
    const usableLen = usableEnd - usableStart;

    const spanDurS = Math.max(1.0, span.t1 - span.t0);
    const durScale = Math.max(1.0, spanDurS / 12.5);
    const baseCount = MIN_FLOATING_TORI_PER_RING_SPAN + 2 + Math.floor(rand(toriSeed, sIdx * 31) * 5); // 12..16 per ~12.5 s
    const targetCount = Math.max(MIN_FLOATING_TORI_PER_RING_SPAN, Math.round(baseCount * durScale));
    const spanRings: FloatingTorusPlacement[] = [];

    for (let ord = 0; ord < targetCount; ord++) {
      const hBase = (sIdx * 64 + ord) * 23;
      const frac = (ord + 0.16 + 0.68 * rand(toriSeed, hBase)) / targetCount;
      const originDistance = usableStart + frac * usableLen;
      const ts = path.timeAt(originDistance);
      if (sampleCorridorZone(analysis, ts) !== CORRIDOR_ZONE.rings) continue;

      const pose = path.poseAt!(ts);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);

      // Keep floating off-track tori cleanly outside the continuous ZONE_RINGS mega-ring tunnel envelope.
      const majorR = 3.6 + rand(toriSeed, hBase + 1) * 4.2; // [3.6..7.8 m]
      const outerR = majorR * 1.28;
      const peakOuterR = outerR * FLOATING_TORUS_PEAK_EXPANSION;
      const baseClearance = 25.0;

      let chosenWx = 0;
      let chosenWy = 0;
      let chosenWz = 0;
      let accepted = false;

      for (let attempt = 0; attempt < 28; attempt++) {
        const ah = hBase + attempt * 11;
        // Alternate sides while allowing rich upper, lateral, and lower-flank framing around the highway.
        const sideSign = ((ord + attempt) & 1) === 0 ? 1 : -1;
        const azSpread = (rand(toriSeed, ah + 2) * 125 - 35) * (Math.PI / 180); // -35° (lower flank) .. +90° (upper)
        const cosA = Math.cos(azSpread) * sideSign;
        const sinA = Math.sin(azSpread);
        const radialBoost = attempt >= 10 ? (attempt - 9) * 3.5 : 0;
        const rCenter = baseClearance + peakOuterR + rand(toriSeed, ah + 3) * 32.0 + radialBoost;

        const wx = pose.x + (rx * cosA + pose.ux * sinA) * rCenter;
        const wy = pose.y + (ry * cosA + pose.uy * sinA) * rCenter;
        const wz = pose.z + (rz * cosA + pose.uz * sinA) * rCenter;

        // 1. Check curved spline clearance over +-36 m to guarantee >= 12.0 m clear even at peak 1.18x expansion.
        let clearOfTrack = true;
        const scanLo = Math.max(0, originDistance - 36);
        const scanHi = Math.min(maxMusicDist, originDistance + 36);
        for (let sd = scanLo; sd <= scanHi; sd += 4.0) {
          const sp = path.poseAt!(path.timeAt(sd));
          const dTrack = Math.hypot(wx - sp.x, wy - sp.y, wz - sp.z);
          if (dTrack - peakOuterR < 12.0) {
            clearOfTrack = false;
            break;
          }
        }
        if (!clearOfTrack) continue;

        // 2. Check non-overlapping spacing against previously placed floating rings in this span.
        let clearOfPeers = true;
        for (let j = 0; j < spanRings.length; j++) {
          const prev = spanRings[j]!;
          const prevOuter = prev.majorR * 1.28;
          const minPeerDist = (outerR + prevOuter) * 1.35 + 4.0;
          if (Math.hypot(wx - prev.wx, wy - prev.wy, wz - prev.wz) < minPeerDist) {
            clearOfPeers = false;
            break;
          }
        }
        if (!clearOfPeers) continue;

        chosenWx = wx;
        chosenWy = wy;
        chosenWz = wz;
        accepted = true;
        break;
      }

      if (!accepted) {
        // Deterministic outer-sky fallback so slow/short stretches never drop below >= 10 rings.
        const sideSign = (ord & 1) === 0 ? 1 : -1;
        const rCenter = 48.0 + peakOuterR + (ord % 5) * 9.0;
        const elev = ((ord % 3) - 0.5) * 24.0;
        chosenWx = pose.x + rx * (sideSign * rCenter) + pose.ux * elev;
        chosenWy = pose.y + ry * (sideSign * rCenter) + pose.uy * elev;
        chosenWz = pose.z + rz * (sideSign * rCenter) + pose.uz * elev;
      }

      const rotA = (rand(toriSeed, hBase + 4) - 0.5) * 1.25;
      const rotB = (rand(toriSeed, hBase + 5) - 0.5) * 1.05;
      const item: FloatingTorusPlacement = {
        spanIndex: sIdx,
        ordinal: spanRings.length,
        originDistance,
        wx: chosenWx,
        wy: chosenWy,
        wz: chosenWz,
        majorR,
        rotA,
        rotB,
        spinSpeed: 0.08 + rand(toriSeed, hBase + 6) * 0.16,
        seedPhase: rand(toriSeed, hBase + 7),
      };
      spanRings.push(item);
      placements.push(item);
    }
  }

  return placements;
}

function emitAsteroidsForRange(
  startDistance: number,
  endDistance: number,
  worldSeed: Seed,
  path: TrackPath,
  analysis: SolarLoomAnalysis,
  minDiameter: number,
): { matrices: Float32Array; spin: Float32Array; meta: Float32Array; count: number } {
  const astMatrices: number[] = [];
  const astSpin: number[] = [];
  const astMeta: number[] = [];
  if (analysis.isSilent) {
    return {
      matrices: new Float32Array(0),
      spin: new Float32Array(0),
      meta: new Float32Array(0),
      count: 0,
    };
  }

  const astSeed = deriveSeed(worldSeed, 'asteroids');
  const asteroidEvent = analysis.macroEvents.find((e) => e.kind === 'asteroid-belt');
  const bhEvent = analysis.macroEvents.find((e) => e.kind === 'kerr-black-hole');
  const bhFlyby = bhEvent ? computeBlackHoleFlyby(path, bhEvent, starDirectionAt(worldSeed), worldSeed) : null;
  const bhCheckLoS = bhEvent ? Math.max(0, bhEvent.anchorTimeS - BH_PEAK_CLEARANCE_WINDOW_S) : 1;
  const bhCheckHiS = bhEvent ? bhEvent.anchorTimeS + BH_PEAK_CLEARANCE_WINDOW_S : -1;
  const bhClearCos = Math.cos((BH_ASTEROID_CLEARANCE_DEG + 0.5) * (Math.PI / 180));
  const bhObsPoses: { ex: number; ey: number; ez: number; bdx: number; bdy: number; bdz: number; distBh: number; tObs: number }[] = [];
  if (bhEvent && bhFlyby && path.poseAt) {
    for (let tObs = bhCheckLoS; tObs <= bhCheckHiS + 1e-6; tObs += 2.0) {
      const op = path.poseAt(tObs);
      const ex = op.x + op.ux * SOLAR_LOOM_EYE_HEIGHT;
      const ey = op.y + op.uy * SOLAR_LOOM_EYE_HEIGHT;
      const ez = op.z + op.uz * SOLAR_LOOM_EYE_HEIGHT;
      const bx = bhFlyby.wx - ex;
      const by = bhFlyby.wy - ey;
      const bz = bhFlyby.wz - ez;
      const bLen = Math.hypot(bx, by, bz);
      if (bLen > 1e-3) {
        bhObsPoses.push({ ex, ey, ez, bdx: bx / bLen, bdy: by / bLen, bdz: bz / bLen, distBh: bLen, tObs });
      }
    }
  }
  const firstSlot = Math.max(0, Math.ceil(startDistance / ASTEROID_SLOT_SPACING));
  const maxTrackDist = path.distanceAt(analysis.durationS);

  for (let slot = firstSlot; ; slot++) {
    const ds = slot * ASTEROID_SLOT_SPACING;
    if (ds >= endDistance) break;
    if (ds < startDistance) continue;
    const ts = path.timeAt(ds);
    if (sampleCorridorZone(analysis, ts) !== CORRIDOR_ZONE.asteroids) continue;

    const pose = path.poseAt!(ts);
    const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
    const beltActive = asteroidEvent !== undefined && ts >= asteroidEvent.startS && ts <= asteroidEvent.endS;

    // 2..4 rocks per 6.0 m slot (~3x v4 density), preserving exact [1.8..32.0 m] size & shape bounds.
    const rCount0 = rand(astSeed, slot * 17);
    const rCount1 = rand(astSeed, slot * 17 + 1);
    const rocksInSlot = beltActive
      ? (rCount0 < 0.72 ? (rCount1 < 0.55 ? 4 : 3) : 2)
      : (rCount0 < 0.58 ? 3 : 2);

    for (let m = 0; m < rocksInSlot; m++) {
      const hBase = (slot * 4 + m) * 20;
      const rScale = rand(astSeed, hBase);
      const rAngle = rand(astSeed, hBase + 1);
      const rHemi = rand(astSeed, hBase + 12);
      const rDist = rand(astSeed, hBase + 2);
      const rLayer = rand(astSeed, hBase + 13);
      const rRotA = rand(astSeed, hBase + 3) * Math.PI * 2;
      const rRotB = rand(astSeed, hBase + 4) * Math.PI * 2;
      const rAx = rand(astSeed, hBase + 5) * 2 - 1;
      const rAy = rand(astSeed, hBase + 6) * 2 - 1;
      const rAz = rand(astSeed, hBase + 7) * 2 - 1;
      const rSpd = 0.08 + rand(astSeed, hBase + 8) * 0.34;

      // Preserved v4 power-law diameter [1.8..32.0 m] and asymmetric sx/sy/sz bounds.
      const diameter = 1.8 + Math.pow(rScale, 2.8) * (ASTEROID_MAX_DIAMETER - 1.8);
      const radius = diameter * 0.5;
      const sx = radius * (0.62 + 0.38 * rand(astSeed, hBase + 9));
      const sy = radius * (0.58 + 0.42 * rand(astSeed, hBase + 10));
      const sz = radius * (0.55 + 0.45 * rand(astSeed, hBase + 11));

      // Per-instance procedural mineral/lava/ice metadata.
      const seedOff = rand(astSeed, hBase + 14);
      const variantRoll = rand(astSeed, hBase + 15);
      const mineralTint = rand(astSeed, hBase + 16);
      const crackFreq = 0.22 + rand(astSeed, hBase + 17) * 0.26;

      if (diameter < minDiameter) continue;

      // Spacious cosmic belt preserving full density & [1.8..32.0 m] sizes:
      // ~12% closer fly-by accents (22..46 m surface), ~53% wide midground (50..128 m), ~35% deep outer belt (118..236 m).
      const layerOffset =
        rLayer < 0.12
          ? 12.0 + rDist * 24.0
          : rLayer < 0.65
            ? 40.0 + Math.pow(rDist, 1.1) * 78.0
            : 108.0 + Math.pow(rDist, 1.15) * 118.0;
      const rCenter = ASTEROID_MIN_SURFACE_CLEARANCE + radius + layerOffset;

      // ~68% upper/lateral forward hemisphere, ~32% lower hemisphere.
      const theta =
        rHemi < 0.68
          ? (-18 + rAngle * 216) * (Math.PI / 180)
          : (198 + rAngle * 144) * (Math.PI / 180);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let wx = pose.x + (rx * cosT + pose.ux * sinT) * rCenter;
      let wy = pose.y + (ry * cosT + pose.uy * sinT) * rCenter;
      let wz = pose.z + (rz * cosT + pose.uz * sinT) * rCenter;

      // Guard against wide rocks placed on the inside of sharp free curves encroaching on adjacent track arc.
      // Scan uses global arc-length [ds - 120, ds + 120] independent of segment bounds for bit-exact near <-> far parity.
      const minAllowedCurveDist = ASTEROID_MIN_SURFACE_CLEARANCE + radius + 8.0;
      const scanLo = Math.max(0, ds - 120);
      const scanHi = Math.min(maxTrackDist, ds + 120);
      const isClearOfCurve = (px: number, py: number, pz: number): boolean => {
        for (let sd = scanLo; sd <= scanHi; sd += 12.0) {
          const sp = path.poseAt!(path.timeAt(sd));
          if (Math.hypot(px - sp.x, py - sp.y, pz - sp.z) < minAllowedCurveDist) return false;
        }
        return true;
      };
      if (!isClearOfCurve(wx, wy, wz)) {
        // Mirror onto outer side of the bend first; if still near a double S-bend, step radially outward.
        const ox = pose.x - (rx * cosT + pose.ux * sinT) * rCenter;
        const oy = pose.y - (ry * cosT + pose.uy * sinT) * rCenter;
        const oz = pose.z - (rz * cosT + pose.uz * sinT) * rCenter;
        if (isClearOfCurve(ox, oy, oz)) {
          wx = ox;
          wy = oy;
          wz = oz;
        } else {
          const pushed = rCenter + 38.0;
          wx = pose.x - (rx * cosT + pose.ux * sinT) * pushed;
          wy = pose.y - (ry * cosT + pose.uy * sinT) * pushed;
          wz = pose.z - (rz * cosT + pose.uz * sinT) * pushed;
        }
      }

      // FR-010 (v11): Enforce >= 18.0° foreground asteroid clearance around the Black Hole across
      // [bh.anchorTimeS - 6.0, bh.anchorTimeS + 6.0] with bit-exact near <-> far parity.
      if (bhFlyby && bhObsPoses.length > 0 && ts >= bhCheckLoS - 1.0 && ts <= bhCheckHiS + 18.0) {
        let blocksBh = false;
        if (ts >= bhCheckLoS && ts <= bhCheckHiS) {
          const ex = pose.x + pose.ux * SOLAR_LOOM_EYE_HEIGHT;
          const ey = pose.y + pose.uy * SOLAR_LOOM_EYE_HEIGHT;
          const ez = pose.z + pose.uz * SOLAR_LOOM_EYE_HEIGHT;
          const bx = bhFlyby.wx - ex;
          const by = bhFlyby.wy - ey;
          const bz = bhFlyby.wz - ez;
          const bLen = Math.hypot(bx, by, bz);
          const ax = wx - ex;
          const ay = wy - ey;
          const az = wz - ez;
          const aLen = Math.hypot(ax, ay, az);
          if (bLen > 1e-3 && aLen > 1e-3 && aLen < bLen + radius) {
            const cosA = (ax * bx + ay * by + az * bz) / (aLen * bLen);
            if (cosA > bhClearCos) blocksBh = true;
          }
        }
        if (!blocksBh) {
          for (let bi = 0; bi < bhObsPoses.length; bi++) {
            const obs = bhObsPoses[bi]!;
            if (ts < obs.tObs - 0.5) continue;
            const ax = wx - obs.ex;
            const ay = wy - obs.ey;
            const az = wz - obs.ez;
            const aLen = Math.hypot(ax, ay, az);
            if (aLen > 1e-3 && aLen < obs.distBh + radius) {
              const cosA = (ax * obs.bdx + ay * obs.bdy + az * obs.bdz) / aLen;
              if (cosA > bhClearCos) {
                blocksBh = true;
                break;
              }
            }
          }
        }
        if (blocksBh) continue;
      }

      pushRotatedScaleMatrix(astMatrices, rRotA, rRotB, sx, sy, sz, wx, wy, wz);
      const axLen = Math.hypot(rAx, rAy, rAz) || 1;
      astSpin.push(rAx / axLen, rAy / axLen, rAz / axLen, rSpd);
      astMeta.push(seedOff, variantRoll, mineralTint, crackFreq);
    }
  }

  return {
    matrices: new Float32Array(astMatrices),
    spin: new Float32Array(astSpin),
    meta: new Float32Array(astMeta),
    count: astMatrices.length / 16,
  };
}

/** Builds a deterministic SolarLoomFarSegment (360 m) with bit-exact near <-> far placement parity. */
export function buildSolarLoomFarSegment(input: SegmentInput): SolarLoomFarSegment {
  const { index, startDistance, length, worldSeed, timeline } = input;
  const path = input.path ?? createSolarLoomPath(timeline, worldSeed);
  const analysis = analyzeSolarLoom(timeline, worldSeed);
  const endDistance = startDistance + length;

  const ribbon = buildRibbonData(startDistance, length, FAR_RIBBON_SAMPLES, FAR_PROFILE_INDICES, path, analysis);
  const tunnelRings = computeTunnelRingPlacements(analysis, path, worldSeed);
  const portalSeed = deriveSeed(worldSeed, 'portal-phase');

  const megaRings = emitMegaRingsForRange(startDistance, endDistance, tunnelRings, portalSeed, path, analysis);
  const asteroids = emitAsteroidsForRange(
    startDistance,
    endDistance,
    worldSeed,
    path,
    analysis,
    FAR_ASTEROID_MIN_DIAMETER,
  );

  return {
    index,
    startDistance,
    length,
    ribbon,
    megaRings,
    asteroids,
  };
}

/** Builds a deterministic SolarLoomSegment v5 for arc-length interval [startDistance, startDistance + length). */
export function buildSolarLoomSegment(input: SegmentInput): SolarLoomSegment {
  const { index, startDistance, length, worldSeed, seed, timeline } = input;
  const path = input.path ?? createSolarLoomPath(timeline, worldSeed);
  const analysis = analyzeSolarLoom(timeline, worldSeed);
  const endDistance = startDistance + length;

  // 1. G2 — Always-Continuous 19-Vertex Reflective Glass Track
  const ribbon = buildRibbonData(startDistance, length, RIBBON_SAMPLES, NEAR_PROFILE_INDICES, path, analysis);

  // Pre-compute continuous bass-beat tunnel disc placements strictly inside ZONE_RINGS spans.
  const portalSeed = deriveSeed(worldSeed, 'portal-phase');
  const tunnelRings = computeTunnelRingPlacements(analysis, path, worldSeed);

  // 2. G2b — Spaced Curved Structural Edge Brackets (G2b collar hoops retired inside ZONE_RINGS)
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
      const pose = path.poseAt!(tk);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);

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

  // 3. G3 — Continuous Bass-Beat Frustum-Exit Tunnel Discs (shared global placement generator)
  const megaRings = emitMegaRingsForRange(startDistance, endDistance, tunnelRings, portalSeed, path, analysis);

  // 4. G3b — Abundant (>= 10 per ring stretch) Floating Off-Track Beat-Synced Obsidian Tori (ZONE_RINGS only)
  const toriMatrices: number[] = [];
  const toriMeta: number[] = [];
  if (!analysis.isSilent) {
    const allTori = computeFloatingToriPlacements(analysis, path, worldSeed, tunnelRings);
    for (let i = 0; i < allTori.length; i++) {
      const p = allTori[i]!;
      if (p.originDistance < startDistance || p.originDistance >= endDistance) continue;
      pushRotatedScaleMatrix(toriMatrices, p.rotA, p.rotB, p.majorR, p.majorR, p.majorR, p.wx, p.wy, p.wz);
      toriMeta.push(p.spinSpeed, p.seedPhase);
    }
  }

  // 5. G8b — 3D Volumetric Close-Nebula Cloud Ellipsoids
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
      if (ts < analysis.introPhysicalStartS || ts >= analysis.musicEndS - 2.0) {
        ord++;
        continue;
      }
      const cw = sampleCurve(analysis.canyonWeight, analysis.rate, ts);
      const pillarFocus = sampleClimaxFocus(analysis, ts);
      if (cw <= 0.25 || pillarFocus === CLIMAX_FOCUS.portalsSingularity || pillarFocus === CLIMAX_FOCUS.asteroidBelt) {
        ord++;
        continue;
      }

      const pose = path.poseAt!(ts);
      const [rx, ry, rz] = rightAxis(pose.fx, pose.fy, pose.fz, pose.ux, pose.uy, pose.uz);
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const h = (ord * 2 + sideIdx) * 11;
        // 40% fewer near-track nebula clouds (60% retention), preserving exact cloud sizes & placement.
        if (rand(pillarSeed, h) > cw * 0.96 * 0.60) continue;
        const side = sideIdx === 0 ? -1 : 1;
        const rxScale = 60.0 + rand(pillarSeed, h + 3) * 32.0;
        const ryScale = 86.0 + rand(pillarSeed, h + 4) * 74.0;
        const rzScale = 64.0 + rand(pillarSeed, h + 9) * 56.0;
        // FR-009 (v11): Enforce lateral track clearance latDist >= rxScale + 28.0 so volumetric clouds never slice across the glass deck.
        const latDist = Math.max(58.0 + rand(pillarSeed, h + 1) * 104.0, rxScale + 28.0);
        const vertOff = (rand(pillarSeed, h + 2) - 0.5) * 96.0;
        const wx = pose.x + rx * (side * latDist) + pose.ux * vertOff;
        const wy = pose.y + ry * (side * latDist) + pose.uy * vertOff;
        const wz = pose.z + rz * (side * latDist) + pose.uz * vertOff;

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
        const colorMix = rand(pillarSeed, h + 6);
        pillarMeta.push(colorMix, cw * (0.68 + 0.32 * rand(pillarSeed, h + 7)), rand(pillarSeed, h + 8), side);
      }
      ord++;
    }
  }

  // 7. G4a — High-Density Thermally-Varied Asteroids (shared global-slot generator, strictly in ZONE_ASTEROIDS)
  const asteroids = emitAsteroidsForRange(startDistance, endDistance, worldSeed, path, analysis, 0);

  // 8. G4b — Thermally Coherent Cool-Exclusive Ice Crystals (v9 FR-017: 0 on silent tracks & strictly >= introPhysicalStartS)
  const crysMatrices: number[] = [];
  const crysSpin: number[] = [];
  if (!analysis.isSilent) {
    const crysSeed = deriveSeed(seed, 'ice-crystals');
    const firstC = Math.max(0, Math.ceil(startDistance / CRYSTAL_SLOT_SPACING));
    let crysOrdinal = 0;
    for (let slot = firstC; ; slot++) {
      const ds = slot * CRYSTAL_SLOT_SPACING;
      if (ds >= endDistance) break;
      if (ds < startDistance) continue;
      const ts = path.timeAt(ds);
      if (ts < analysis.introPhysicalStartS || ts >= analysis.musicEndS - 2.0) {
        crysOrdinal++;
        continue;
      }

      const heat = sampleCurve(analysis.starHeat, analysis.rate, ts);
      const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, ts);
      if (heat >= CRYSTAL_HEAT_CUTOFF || climaxW >= CRYSTAL_CLIMAX_CUTOFF) {
        crysOrdinal++;
        continue;
      }
      const val = sampleCurve(analysis.valley, analysis.rate, ts);
      const coldWeight =
        (1 - smoothstep(0.26, CRYSTAL_HEAT_CUTOFF, heat)) *
        (1 - smoothstep(0.15, CRYSTAL_CLIMAX_CUTOFF, climaxW)) *
        (0.85 + 0.30 * val);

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

        const diameter = 1.4 + Math.pow(rScale, 1.8) * 5.6;
        const radius = diameter * 0.5;
        const rCenter = ASTEROID_MIN_SURFACE_CLEARANCE + radius + 12.0 + Math.pow(rDist, 1.1) * 78.0;
        const side = rand(crysSeed, hBase + 12) < 0.5 ? 0 : Math.PI;
        const theta = side + (rAngle - 0.5) * 1.4;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const wx = pose.x + (rx * cosT + pose.ux * sinT) * rCenter;
        const wy = pose.y + (ry * cosT + pose.uy * sinT) * rCenter;
        const wz = pose.z + (rz * cosT + pose.uz * sinT) * rCenter;

        // FR-009 (v11): Elongated prismatic crystal proportions (sy / sx in [3.4, 4.6]) strictly inside bounding radius.
        const sy = radius * (0.84 + 0.14 * rand(crysSeed, hBase + 10));
        const elong = 3.4 + 1.2 * rand(crysSeed, hBase + 9);
        const sx = sy / elong;
        const sz = sx * (0.88 + 0.24 * rand(crysSeed, hBase + 11));
        pushRotatedScaleMatrix(crysMatrices, rRotA, rRotB, sx, sy, sz, wx, wy, wz);

        const axLen = Math.hypot(rAx, rAy, rAz) || 1;
        crysSpin.push(rAx / axLen, rAy / axLen, rAz / axLen, rSpd);
      }

      crysOrdinal++;
    }
  }

  return {
    index,
    startDistance,
    length,
    ribbon,
    hardware: {
      matrices: new Float32Array(hwMatrices),
      meta: new Float32Array(hwMeta),
      count: hwMatrices.length / 16,
    },
    megaRings,
    obsidianTori: {
      matrices: new Float32Array(toriMatrices),
      meta: new Float32Array(toriMeta),
      count: toriMatrices.length / 16,
    },
    canyonPillars: {
      matrices: new Float32Array(pillarMatrices),
      meta: new Float32Array(pillarMeta),
      count: pillarMatrices.length / 16,
    },
    asteroids,
    crystals: {
      matrices: new Float32Array(crysMatrices),
      spin: new Float32Array(crysSpin),
      count: crysMatrices.length / 16,
    },
  };
}
