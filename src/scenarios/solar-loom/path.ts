// The Solar Loom v6: pure, Worker- and Node-safe 3D orbital spline generator.
// Implements unbiased song-signature-driven star-relative FOV-envelope orbital flight across intense
// and calm non-silent passages, twist-free parallel transport (Bishop Frame), localized turning comfort
// limits (ω_turn <= 20°/s, α_turn <= 35°/s², ω_roll <= 60°/s, α_roll <= 60°/s²), exact 1.58-aspect
// >= 50% fixed deep-space Star framing, amplified climax wave FOV, and SpeedGraph alignment.
// Zero Three.js or DOM imports.
import type { Timeline } from '../../audio/intelligence/timeline.ts';
import type { PathPose, TrackPath } from '../types.ts';
import { blur2, smoothstep } from '../dynamics.ts';
import { deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';
import { analyzeSolarLoom, sampleCurve, type RollEvent, type SolarLoomAnalysis } from './analysis.ts';

export const SOLAR_LOOM_SPEED = {
  minMs: 60 / 3.6,
  cruiseMs: 120 / 3.6,
  maxMs: 240 / 3.6,
  epilogueMs: 36 / 3.6,
} as const;

export const SOLAR_LOOM_FOV = {
  min: 62,
  neutral: 70,
  max: 139,
} as const;

export const SOLAR_LOOM_STAR_REF_ASPECT = 1.58;
export const SOLAR_LOOM_STAR_NDC_LIMIT = 0.96;
export const SOLAR_LOOM_STAR_MIN_NDC_Y = -0.05;
export const SOLAR_LOOM_STAR_BANK_MIN_NDC_Y = -0.12;
export const SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG = 25.0;
export const STAR_FOV_REF_DEG = 72.0;
export const STAR_FOV_COMPENSATION = 0.70;
export const STAR_MAX_RADIUS_DEG = 22.5;
export const STAR_QUAD_MAX_HALF_ANGLE_DEG = 76.0;

const PATH_RATE_HZ = 50;
const EPILOGUE_S = 5.0;
const EXTRA_TAIL_S = 30.0;
const DEG = Math.PI / 180;
export const MAX_YAW_RAD = 80 * DEG;
export const MAX_PITCH_RAD = 72 * DEG;
export const MAX_TURN_RATE_DEG_S = 20;
export const MAX_TURN_ACCEL_DEG_S2 = 35;
const MAX_TURN_OMEGA = 19.0 * DEG; // safety margin below 20°/s
const MAX_TURN_ALPHA = 31.0 * DEG; // safety margin below 35°/s²
const CORKSCREW_RAMP_S = 1.5;

function smootherstep(edge0: number, edge1: number, x: number): number {
  const u = clamp((x - edge0) / Math.max(1e-9, edge1 - edge0), 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

export interface StarReferenceProjection {
  readonly dotForward: number;
  readonly ndcX: number;
  readonly ndcY: number;
  readonly halfVisible: boolean;
}

/**
 * Projects the fixed deep-space Star direction into the camera's rolled reference NDC plane.
 * At least 50% of a centered circular solar disk remains visible whenever dotForward > 0 and |ndcX|, |ndcY| <= 1.0.
 */
export function projectStarToReferenceNdc(
  pose: Pick<PathPose, 'fx' | 'fy' | 'fz' | 'ux' | 'uy' | 'uz'>,
  fovDeg: number,
  starDir: readonly [number, number, number],
  aspect = SOLAR_LOOM_STAR_REF_ASPECT,
): StarReferenceProjection {
  const fx = pose.fx;
  const fy = pose.fy;
  const fz = pose.fz;
  const ux = pose.ux;
  const uy = pose.uy;
  const uz = pose.uz;
  let rx = fy * uz - fz * uy;
  let ry = fz * ux - fx * uz;
  let rz = fx * uy - fy * ux;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  ry /= rLen;
  rz /= rLen;

  const sx = starDir[0];
  const sy = starDir[1];
  const sz = starDir[2];
  const dotForward = sx * fx + sy * fy + sz * fz;
  if (dotForward <= 1e-6) {
    return {
      dotForward,
      ndcX: (sx * rx + sy * ry + sz * rz) >= 0 ? 1e6 : -1e6,
      ndcY: (sx * ux + sy * uy + sz * uz) >= 0 ? 1e6 : -1e6,
      halfVisible: false,
    };
  }
  const tanHalfV = Math.max(1e-5, Math.tan(fovDeg * 0.5 * DEG));
  const ndcX = (sx * rx + sy * ry + sz * rz) / (dotForward * tanHalfV * aspect);
  const ndcY = (sx * ux + sy * uy + sz * uz) / (dotForward * tanHalfV);
  return {
    dotForward,
    ndcX,
    ndcY,
    halfVisible: dotForward > 0 && Math.abs(ndcX) <= 1.0 && Math.abs(ndcY) <= 1.0,
  };
}

/** Builds right-handed orthonormal sky basis [right, up] around the fixed deep-space star bearing. */
function starTangentBasis(starDir: readonly [number, number, number]): {
  rx: number;
  ry: number;
  rz: number;
  ux: number;
  uy: number;
  uz: number;
} {
  const sx = starDir[0];
  const sy = starDir[1];
  const sz = starDir[2];
  // right = normalize(starDir x (0, 1, 0)) = (-sz, 0, sx)
  let rx = -sz;
  let ry = 0;
  let rz = sx;
  const rLen = Math.hypot(rx, ry, rz);
  if (rLen > 1e-5) {
    rx /= rLen;
    rz /= rLen;
  } else {
    rx = 1;
    ry = 0;
    rz = 0;
  }
  // up = normalize(right x starDir) -> (0, +1, 0) when starDir = (0, 0, -1)
  const ux = ry * sz - rz * sy;
  const uy = rz * sx - rx * sz;
  const uz = rx * sy - ry * sx;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  return { rx, ry, rz, ux: ux / uLen, uy: uy / uLen, uz: uz / uLen };
}

/**
 * Dilates a binary frame mask across +-halfWinFrames with raised-cosine falloff so smoothing
 * operates strictly around violating transitions without flattening unrelated climbs, dives, or sweeps.
 */
function buildLocalizedMask(flags: Uint8Array, halfWinFrames: number): Float64Array {
  const n = flags.length;
  const mask = new Float64Array(n);
  let any = false;
  for (let i = 0; i < n; i++) {
    if (flags[i] === 0) continue;
    any = true;
    const lo = Math.max(0, i - halfWinFrames);
    const hi = Math.min(n - 1, i + halfWinFrames);
    for (let j = lo; j <= hi; j++) {
      const u = Math.abs(j - i) / Math.max(1, halfWinFrames);
      const w = 0.5 * (1 + Math.cos(Math.PI * u));
      if (w > mask[j]!) mask[j] = w;
    }
  }
  return any ? mask : mask;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

/**
 * Pure stateless FOV-compensated angular radius (radians) for the Living Star (v9).
 * Scales smoothly with wide FOV (up to 139°) using balanced ~75% optical compensation relative to 72° cruise,
 * strictly bounded below STAR_MAX_RADIUS_DEG so starRadiusRad * 2.34 never clips the proxy quad.
 */
export function computeFovCompensatedStarRadiusRad(
  starHeat: number,
  valley: number,
  climaxW: number,
  section: number,
  fovDeg: number,
  isSilent: boolean,
): number {
  const heat = clamp(starHeat, 0, 1);
  const val = clamp(valley, 0, 1);
  const cw = clamp(climaxW, 0, 1);
  const sec = clamp(section, 0, 1);
  const heatRadiusDeg = 4.2 + 3.4 * smoothstep(0.16, 0.52, heat) + 2.8 * smoothstep(0.60, 0.92, heat);
  const climaxScale = 1 + 0.08 * cw;
  const baseRadiusDeg = isSilent
    ? 4.0
    : clamp(heatRadiusDeg * climaxScale * (1 - 0.16 * val + 0.10 * cw * sec), 3.6, 12.2);
  const baseRadiusRad = baseRadiusDeg * DEG;
  const clampedFov = clamp(fovDeg, 20, 165);
  const fovRatio = Math.max(1.0, Math.tan(clampedFov * 0.5 * DEG) / Math.tan(STAR_FOV_REF_DEG * 0.5 * DEG));
  const effScale = 1.0 + STAR_FOV_COMPENSATION * (fovRatio - 1.0);
  const compensatedRad = Math.atan(Math.tan(baseRadiusRad) * effScale);
  return Math.min(STAR_MAX_RADIUS_DEG * DEG, compensatedRad);
}

/**
 * Deterministic fixed deep-space Star direction (unit vector within 8°–14° off -Z).
 * Strictly anchored in celestial space — never tracks or chases the camera.
 */
export function starDirectionAt(worldSeed: Seed): readonly [number, number, number] {
  const s = deriveSeed(worldSeed, 'star-orbit');
  const offAxis = (8 + rand(s, 0) * 6) * DEG;
  // Upper celestial hemisphere azimuth (20°..160°) so the living star stays framed cleanly above the ribbon deck.
  const phi = (20 + rand(s, 1) * 140) * DEG;
  const sinA = Math.sin(offAxis);
  const sx = sinA * Math.cos(phi);
  const sy = sinA * Math.sin(phi);
  const sz = -Math.cos(offAxis);
  const len = Math.hypot(sx, sy, sz);
  return [sx / len, sy / len, sz / len];
}

function forwardFromAngles(yaw: number, pitch: number): [number, number, number] {
  const cp = Math.cos(pitch);
  return [cp * Math.sin(yaw), Math.sin(pitch), -cp * Math.cos(yaw)];
}

/** Exact closed-form integral of the C² smoothstep-ramped trapezoidal roll velocity profile. */
function evaluateRollEvent(ev: RollEvent, t: number): number {
  if (t <= ev.t0) return 0;
  const dur = ev.t1 - ev.t0;
  if (dur <= 1e-6) return 0;
  if (t >= ev.t1) {
    return ev.kind === 'corkscrew-360' ? ev.sign * ev.magnitude * Math.PI * 2 : 0;
  }
  const tau = t - ev.t0;
  if (ev.kind === 'corkscrew-360') {
    const tr = Math.min(CORKSCREW_RAMP_S, dur * 0.45);
    const totalArea = dur - tr;
    const totalAngle = ev.sign * ev.magnitude * Math.PI * 2;
    const vPeak = totalAngle / totalArea;
    let integral: number;
    if (tau < tr) {
      const s = tau / tr;
      integral = tr * (s * s * s - 0.5 * s * s * s * s);
    } else if (tau <= dur - tr) {
      integral = 0.5 * tr + (tau - tr);
    } else {
      const s = (dur - tau) / tr;
      integral = totalArea - tr * (s * s * s - 0.5 * s * s * s * s);
    }
    return vPeak * integral;
  }
  const u = tau / dur;
  return ev.sign * ev.magnitude * 0.5 * (1 - Math.cos(2 * Math.PI * u));
}

function computeRollTable(
  analysis: SolarLoomAnalysis,
  yaw: Float64Array,
  n: number,
  dt: number,
  musicEndS: number,
): Float64Array {
  const rollArr = new Float64Array(n);
  if (analysis.isSilent) return rollArr;

  const rawBgBank = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    const t = i * dt;
    // Margin (2.2 s) strictly exceeds blur2 kernel support (2 * 0.90 = 1.8 s) so bgBank is exactly 0 across roll events with zero step jump.
    const inEvent = analysis.rollEvents.some((ev) => t >= ev.t0 - 2.2 && t <= ev.t1 + 2.2);
    if (inEvent || t >= musicEndS) continue;
    const yawRate = (yaw[i + 1]! - yaw[i - 1]!) / (2 * dt);
    const bui = sampleCurve(analysis.buildup, analysis.rate, t);
    const endDamp = 1 - smootherstep(Math.max(0, musicEndS - 2.5), musicEndS, t);
    rawBgBank[i] = clamp(-yawRate * 0.80 * (0.45 + 0.55 * bui), -20 * DEG, 20 * DEG) * endDamp;
  }
  const bgBank = blur2(rawBgBank, 0.90, PATH_RATE_HZ);

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    let totalRoll = 0;
    for (const ev of analysis.rollEvents) {
      totalRoll += evaluateRollEvent(ev, t);
    }
    const epiU = smootherstep(0, EPILOGUE_S, t - musicEndS);
    const bg = bgBank[i]! * (1 - epiU);
    let r = totalRoll + bg;
    if (epiU > 0) {
      const nearestTurn = Math.round(r / (Math.PI * 2)) * Math.PI * 2;
      r = lerp(r, nearestTurn, epiU);
    }
    rollArr[i] = r;
  }
  return rollArr;
}

function computeBishopFrame(
  fx: Float64Array,
  fy: Float64Array,
  fz: Float64Array,
  rollArr: Float64Array,
  n: number,
  dt: number,
  musicEndS: number,
): { ux: Float64Array; uy: Float64Array; uz: Float64Array } {
  const ux = new Float64Array(n);
  const uy = new Float64Array(n);
  const uz = new Float64Array(n);

  let bx = 0;
  let by = 1;
  let bz = 0;
  {
    const d0 = by * fy[0]!;
    bx = -d0 * fx[0]!;
    by = 1 - d0 * fy[0]!;
    bz = -d0 * fz[0]!;
    const l0 = Math.hypot(bx, by, bz) || 1;
    bx /= l0;
    by /= l0;
    bz /= l0;
  }

  for (let i = 0; i < n; i++) {
    const fxi = fx[i]!;
    const fyi = fy[i]!;
    const fzi = fz[i]!;
    if (i > 0) {
      const pfx = fx[i - 1]!;
      const pfy = fy[i - 1]!;
      const pfz = fz[i - 1]!;
      const ax = pfy * fzi - pfz * fyi;
      const ay = pfz * fxi - pfx * fzi;
      const az = pfx * fyi - pfy * fxi;
      const sinA = Math.hypot(ax, ay, az);
      const cosA = clamp(pfx * fxi + pfy * fyi + pfz * fzi, -1, 1);
      if (sinA > 1e-9) {
        const kax = ax / sinA;
        const kay = ay / sinA;
        const kaz = az / sinA;
        const kDotB = kax * bx + kay * by + kaz * bz;
        const cx = kay * bz - kaz * by;
        const cy = kaz * bx - kax * bz;
        const cz = kax * by - kay * bx;
        const omc = 1 - cosA;
        bx = bx * cosA + cx * sinA + kax * kDotB * omc;
        by = by * cosA + cy * sinA + kay * kDotB * omc;
        bz = bz * cosA + cz * sinA + kaz * kDotB * omc;
      }
      const df = bx * fxi + by * fyi + bz * fzi;
      bx -= df * fxi;
      by -= df * fyi;
      bz -= df * fzi;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;

      const wyDotF = fyi;
      let wx = -wyDotF * fxi;
      let wy = 1 - wyDotF * fyi;
      let wz = -wyDotF * fzi;
      const wl = Math.hypot(wx, wy, wz) || 1;
      wx /= wl;
      wy /= wl;
      wz /= wl;
      const epiU = smoothstep(0, EPILOGUE_S, i * dt - musicEndS);
      const pull = epiU > 0 ? lerp(0.03, 0.25, epiU) : 0.015;
      bx = lerp(bx, wx, pull);
      by = lerp(by, wy, pull);
      bz = lerp(bz, wz, pull);
      const df2 = bx * fxi + by * fyi + bz * fzi;
      bx -= df2 * fxi;
      by -= df2 * fyi;
      bz -= df2 * fzi;
      const bl2 = Math.hypot(bx, by, bz) || 1;
      bx /= bl2;
      by /= bl2;
      bz /= bl2;
    }

    const r = rollArr[i]!;
    const cr = Math.cos(r);
    const sr = Math.sin(r);
    const rx = fyi * bz - fzi * by;
    const ry = fzi * bx - fxi * bz;
    const rz = fxi * by - fyi * bx;
    const uxv = bx * cr + rx * sr;
    const uyv = by * cr + ry * sr;
    const uzv = bz * cr + rz * sr;
    const ul = Math.hypot(uxv, uyv, uzv) || 1;
    ux[i] = uxv / ul;
    uy[i] = uyv / ul;
    uz[i] = uzv / ul;
  }

  return { ux, uy, uz };
}

function computeFovTable(
  analysis: SolarLoomAnalysis,
  timeline: Timeline,
  speed: Float64Array,
  pitch: Float64Array,
  n: number,
  dt: number,
  musicEndS: number,
  lnMin: number,
  lnMax: number,
): Float64Array {
  const fovTable = new Float64Array(n);
  if (analysis.isSilent) {
    fovTable.fill(SOLAR_LOOM_FOV.neutral);
    return fovTable;
  }

  const rawEnergy50 = new Float64Array(n);
  const energyTrack = timeline.data.tracks.energy;
  for (let i = 0; i < n; i++) {
    rawEnergy50[i] = sampleCurve(energyTrack, analysis.rate, i * dt);
  }
  const shortEnergy = blur2(rawEnergy50, 0.55, PATH_RATE_HZ);

  const fovCenter = 0.5 * (SOLAR_LOOM_FOV.min + SOLAR_LOOM_FOV.max); // 100.5°
  const fovHalfSpan = 0.5 * (SOLAR_LOOM_FOV.max - SOLAR_LOOM_FOV.min); // 38.5°
  const waveTarget = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const uSpeed = clamp(
      (Math.log(Math.max(speed[i]!, SOLAR_LOOM_SPEED.minMs)) - lnMin) / Math.max(1e-6, lnMax - lnMin),
      0,
      1,
    );
    const dive = clamp(-pitch[i]! / (36 * DEG), 0, 1.15);
    const climb = clamp(pitch[i]! / (36 * DEG), 0, 1.0);
    const sec = sampleCurve(analysis.section, analysis.rate, t);
    const val = sampleCurve(analysis.valley, analysis.rate, t);
    const bui = sampleCurve(analysis.buildup, analysis.rate, t);
    const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, t);
    const eWave = clamp(shortEnergy[i]!, 0, 1);
    const uDive = clamp(dive - 0.30 * climb, -0.35, 1.0) * smoothstep(0.30, 0.55, sec);

    const drive =
      0.50 * uSpeed +
      0.16 * uDive +
      0.24 * sec +
      0.08 * bui +
      0.36 * climaxW +
      0.10 * eWave -
      0.29 * val;
    const baseFov = fovCenter + fovHalfSpan * Math.tanh(2.05 * drive - 1.08);
    const calmU = analysis.isCalmEnding ? smoothstep(Math.max(0, musicEndS - 4.0), musicEndS, t) : 0;
    waveTarget[i] = lerp(baseFov, SOLAR_LOOM_FOV.neutral, calmU);
  }

  const alphaOpen = 1 - Math.exp(-dt / 0.40);
  const alphaClose = 1 - Math.exp(-dt / 0.85);
  const waved = new Float64Array(n);
  waved[0] = waveTarget[0]!;
  for (let i = 1; i < n; i++) {
    const prev = waved[i - 1]!;
    const target = waveTarget[i]!;
    const alpha = target >= prev ? alphaOpen : alphaClose;
    waved[i] = prev + (target - prev) * alpha;
  }

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const epiU = smoothstep(0, Math.max(0.5, EPILOGUE_S - 0.85), t - musicEndS);
    waved[i] = lerp(waved[i]!, SOLAR_LOOM_FOV.neutral, epiU);
  }

  const smoothedFov = blur2(waved, 0.40, PATH_RATE_HZ);
  for (let i = 0; i < n; i++) {
    fovTable[i] = clamp(smoothedFov[i]!, SOLAR_LOOM_FOV.min, SOLAR_LOOM_FOV.max);
  }
  return fovTable;
}

/** Builds the deterministic 3D orbital TrackPath for The Solar Loom. */
export function createSolarLoomPath(timeline: Timeline, worldSeed: Seed): TrackPath {
  const analysis: SolarLoomAnalysis = analyzeSolarLoom(timeline, worldSeed);
  const starDir = starDirectionAt(worldSeed);
  const dt = 1 / PATH_RATE_HZ;
  const musicEndS = analysis.musicEndS;
  const totalEndS = Math.max(analysis.durationS, musicEndS) + EPILOGUE_S + EXTRA_TAIL_S;
  const n = Math.max(2, Math.ceil(totalEndS * PATH_RATE_HZ) + 1);

  // 1. Speed table (R1 + R13) & monotonic arc-length distance table.
  const rawSpeed = new Float64Array(n);
  const lnMin = Math.log(SOLAR_LOOM_SPEED.minMs);
  const lnMax = Math.log(SOLAR_LOOM_SPEED.maxMs);
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const epiU = smoothstep(0, EPILOGUE_S, t - musicEndS);
    if (analysis.isSilent) {
      rawSpeed[i] = lerp(SOLAR_LOOM_SPEED.minMs, SOLAR_LOOM_SPEED.epilogueMs, epiU);
    } else {
      const sec = sampleCurve(analysis.section, analysis.rate, t);
      const val = sampleCurve(analysis.valley, analysis.rate, t);
      const drive = clamp(sec - 0.25 * val, 0, 1);
      let vMusic = Math.exp(lerp(lnMin, lnMax, drive));
      if (analysis.isCalmEnding) {
        const calmU = smoothstep(Math.max(0, musicEndS - 4.0), musicEndS, t);
        vMusic = lerp(vMusic, SOLAR_LOOM_SPEED.minMs * 1.15, calmU * 0.5);
      }
      rawSpeed[i] = lerp(vMusic, SOLAR_LOOM_SPEED.epilogueMs, epiU);
    }
  }
  const speed = analysis.isSilent ? rawSpeed : blur2(rawSpeed, 0.35, PATH_RATE_HZ);
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const epiU = smoothstep(0, EPILOGUE_S, t - musicEndS);
    if (epiU >= 0.999) {
      speed[i] = SOLAR_LOOM_SPEED.epilogueMs;
    } else if (t <= musicEndS) {
      speed[i] = clamp(speed[i]!, SOLAR_LOOM_SPEED.minMs, SOLAR_LOOM_SPEED.maxMs);
    } else {
      speed[i] = clamp(speed[i]!, SOLAR_LOOM_SPEED.epilogueMs, SOLAR_LOOM_SPEED.maxMs);
    }
  }

  const dist = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    dist[i] = dist[i - 1]! + 0.5 * (speed[i - 1]! + speed[i]!) * dt;
  }

  const timeAtRaw = (d: number): number => {
    if (d <= 0) return d / Math.max(1e-6, speed[0]!);
    const maxD = dist[n - 1]!;
    if (d >= maxD) return (n - 1) * dt + (d - maxD) / SOLAR_LOOM_SPEED.epilogueMs;
    let lo = 0;
    let hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (dist[mid]! <= d) lo = mid;
      else hi = mid;
    }
    const span = dist[hi]! - dist[lo]!;
    const frac = span > 1e-12 ? (d - dist[lo]!) / span : 0;
    return (lo + frac) * dt;
  };

  // 2. Unbiased song-signature-driven star-relative FOV-envelope flight + localized comfort & star safeguard.
  let yaw: Float64Array = new Float64Array(n);
  let pitch: Float64Array = new Float64Array(n);
  let rollArr: Float64Array = new Float64Array(n);
  let fovTable: Float64Array = new Float64Array(n);

  if (!analysis.isSilent) {
    // Preliminary FOV envelope computed first so macro-nodes freely use the full available viewing space.
    fovTable = computeFovTable(analysis, timeline, speed, pitch, n, dt, musicEndS, lnMin, lnMax);

    const nodeSeed = deriveSeed(worldSeed, 'path-nodes-v6');
    const starBasis = starTangentBasis(starDir);
    const musicDist = dist[Math.min(n - 1, Math.round(musicEndS * PATH_RATE_HZ))]!;

    // Song-signature-modulated stride: percussive tracks carve livelier changes, melodic tracks glide wider.
    const strideJitter = rand(nodeSeed, 17);
    const stepDist =
      analysis.durationS < 25
        ? 78 + (1 - analysis.percussiveIndex) * 14 + strideJitter * 8
        : 118 + (1 - analysis.percussiveIndex) * 28 + strideJitter * 14;
    const nodeCount = Math.max(3, Math.ceil(musicDist / stepDist) + 2);
    const nodeYaw = new Float64Array(nodeCount);
    const nodePitch = new Float64Array(nodeCount);

    // Song-level kinetic personality derived from acoustic signature + deterministic seed.
    const centroidBias = clamp((analysis.spectralCentroidHz - 1600) / 1400, -1, 1);
    const baseAngleSeed = rand(nodeSeed, 31) * Math.PI * 2;
    let sectorAngle = baseAngleSeed;
    let holdRemaining = 1 + (rand(nodeSeed, 43) < 0.5 ? 1 : 0);

    const bassTrack = timeline.data.tracks.bass;
    const midTrack = timeline.data.tracks.mid;
    const highTrack = timeline.data.tracks.high;
    const fluxTrack = timeline.data.tracks.flux;

    for (let k = 0; k < nodeCount; k++) {
      const dk = k * stepDist;
      const tk = timeAtRaw(dk);
      if (tk >= musicEndS) {
        nodeYaw[k] = 0;
        nodePitch[k] = 0;
        continue;
      }

      const sec = sampleCurve(analysis.section, analysis.rate, tk);
      const moodVal = sampleCurve(analysis.mood, analysis.rate, tk);
      const val = sampleCurve(analysis.valley, analysis.rate, tk);
      const bui = sampleCurve(analysis.buildup, analysis.rate, tk);
      const bVal = sampleCurve(bassTrack, analysis.rate, tk);
      const mVal = sampleCurve(midTrack, analysis.rate, tk);
      const hVal = sampleCurve(highTrack, analysis.rate, tk);
      const flVal = sampleCurve(fluxTrack, analysis.rate, tk);
      const inClimax = analysis.climaxSpans.some((s) => tk >= s.t0 && tk <= s.t1);
      const inCorkscrew = analysis.rollEvents.some(
        (ev) => ev.kind === 'corkscrew-360' && tk >= ev.t0 - 1.5 && tk <= ev.t1 + 1.5,
      );

      const r0 = rand(nodeSeed, k * 7 + 101);
      const r1 = rand(nodeSeed, k * 7 + 102);
      const r2 = rand(nodeSeed, k * 7 + 103);
      const r3 = rand(nodeSeed, k * 7 + 104);

      const isCalmPassage = val > 0.30 || analysis.intensityCeiling < 0.35 || sec < 0.36;

      if (holdRemaining <= 0) {
        // Free multi-directional sector jump driven by song signature + local acoustic contrast (no forced sign flip!).
        const acousticMix = (mVal - bVal) * 0.95 + (hVal - flVal) * 0.65 + (sec - moodVal) * 1.15 + centroidBias * 0.45;
        const jumpSign = r0 + acousticMix * 0.22 >= 0.5 ? 1 : -1;
        const minJump = isCalmPassage ? 58 * DEG : 72 * DEG;
        const maxJump = isCalmPassage ? 132 * DEG : 168 * DEG;
        const jumpMag = minJump + r1 * (maxJump - minJump);
        sectorAngle += jumpSign * jumpMag;
        holdRemaining = isCalmPassage
          ? 2 + (r2 < 0.45 ? 1 : 0)
          : inClimax || analysis.percussiveIndex > 0.55
            ? 1 + (r2 < 0.40 ? 1 : 0)
            : 1 + (r2 < 0.65 ? 1 : 0);
      } else {
        // Organic slow drift inside the currently held off-center sector (keeps lingering off-center without recentering).
        sectorAngle += (r0 - 0.5) * (isCalmPassage ? 24 * DEG : 34 * DEG);
      }
      holdRemaining--;

      // Sample exact available FOV envelope at tk so the highway freely uses the full permitted viewing space.
      const fovIdx = clamp(Math.round(tk * PATH_RATE_HZ), 0, n - 1);
      const fovDeg = fovTable[fovIdx]!;
      const tanHalfV = Math.tan(fovDeg * 0.5 * DEG);

      // Push trajectories genuinely into the off-center annulus (0.58..0.92 dynamic, 0.52..0.82 calm non-silent).
      const energyBoost = clamp(0.45 * sec + 0.30 * bui + 0.25 * flVal + (inClimax ? 0.25 : 0), 0, 1);
      const rFrac = isCalmPassage
        ? 0.54 + 0.28 * r3
        : 0.66 + 0.24 * clamp(0.45 * energyBoost + 0.55 * r3, 0, 1);

      const cosA = Math.cos(sectorAngle);
      const sinA = Math.sin(sectorAngle);

      let aTan: number;
      let bTan: number;
      if (inCorkscrew) {
        // Inside 360° corkscrew rolls, target inside the inscribed circle (radius <= 0.84 * tanHalfV)
        // so the star remains >= 50% visible across all 360° of camera roll without snap-back.
        const cRad = Math.min(0.84, rFrac * 0.92);
        aTan = cosA * cRad * tanHalfV;
        bTan = sinA * cRad * tanHalfV;
      } else {
        // Outside corkscrews, use the full 1.58-aspect reference box laterally & in dives while keeping
        // non-corkscrew vertical offset ny <= +0.02 so the Living Star stays framed above the glass highway deck.
        const edgeScale = 1 / Math.max(Math.abs(cosA), Math.abs(sinA), 0.72);
        let nx = clamp(cosA * rFrac * Math.min(1.18, edgeScale), -0.89, 0.89);
        const nyRaw = clamp(sinA * rFrac * Math.min(1.18, edgeScale), -0.89, 0.89);
        const ny = nyRaw > 0.02 ? clamp(-nyRaw * 0.58, -0.89, 0.02) : nyRaw;
        if (Math.hypot(nx, ny) < 0.55) {
          const latSign = cosA >= 0 ? 1 : -1;
          nx = clamp(latSign * Math.max(Math.abs(nx), 0.62 * rFrac), -0.89, 0.89);
        }
        aTan = nx * tanHalfV * SOLAR_LOOM_STAR_REF_ASPECT;
        bTan = ny * tanHalfV;
      }

      let tx = starDir[0] + starBasis.rx * aTan + starBasis.ux * bTan;
      let ty = starDir[1] + starBasis.ry * aTan + starBasis.uy * bTan;
      let tz = starDir[2] + starBasis.rz * aTan + starBasis.uz * bTan;
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;

      // Guard against polar singularity while preserving full wide climbs, dives, and lateral sweeps.
      const rawYaw = Math.atan2(tx, -tz);
      const rawPitch = Math.asin(clamp(ty, -1, 1));
      nodeYaw[k] = clamp(rawYaw, -MAX_YAW_RAD, MAX_YAW_RAD);
      nodePitch[k] = clamp(rawPitch, -MAX_PITCH_RAD, MAX_PITCH_RAD);
    }

    for (let i = 0; i < n; i++) {
      const pos = dist[i]! / stepDist;
      const k1 = clamp(Math.floor(pos), 0, nodeCount - 1);
      const k0 = Math.max(0, k1 - 1);
      const k2 = Math.min(nodeCount - 1, k1 + 1);
      const k3 = Math.min(nodeCount - 1, k1 + 2);
      const u = clamp(pos - k1, 0, 1);
      yaw[i] = catmullRom(nodeYaw[k0]!, nodeYaw[k1]!, nodeYaw[k2]!, nodeYaw[k3]!, u);
      pitch[i] = catmullRom(nodePitch[k0]!, nodePitch[k1]!, nodePitch[k2]!, nodePitch[k3]!, u);
    }

    // Crisp C² baseline smoothing (0.75 s) preserves bold climbs, dives, and off-center holds.
    yaw = blur2(yaw, 0.75, PATH_RATE_HZ);
    pitch = blur2(pitch, 0.75, PATH_RATE_HZ);

    // Only settle straight/level during the 5 s post-music epilogue (C² quintic ramp avoids any α_turn jump at musicEndS).
    const applyEpilogueAndClamp = (yArr: Float64Array, pArr: Float64Array): void => {
      for (let i = 0; i < n; i++) {
        const t = i * dt;
        const damp = 1 - smootherstep(0, EPILOGUE_S, t - musicEndS);
        yArr[i] = clamp(yArr[i]! * damp, -MAX_YAW_RAD, MAX_YAW_RAD);
        pArr[i] = clamp(pArr[i]! * damp, -MAX_PITCH_RAD, MAX_PITCH_RAD);
      }
    };
    applyEpilogueAndClamp(yaw, pitch);

    const violFlags = new Uint8Array(n);
    const enforceLocalTurnLimits = (iters: number, baseBlurS: number): void => {
      for (let iter = 0; iter < iters; iter++) {
        violFlags.fill(0);
        let maxOmega = 0;
        let maxAlpha = 0;
        let prevOmega = 0;
        let [prevFx, prevFy, prevFz] = forwardFromAngles(yaw[0]!, pitch[0]!);
        for (let i = 1; i < n; i++) {
          const [fx, fy, fz] = forwardFromAngles(yaw[i]!, pitch[i]!);
          const dot = clamp(prevFx * fx + prevFy * fy + prevFz * fz, -1, 1);
          const omega = Math.acos(dot) / dt;
          if (omega > maxOmega) maxOmega = omega;
          if (omega > MAX_TURN_OMEGA * 0.94) {
            violFlags[i] = 1;
            violFlags[i - 1] = 1;
          }
          if (i > 1) {
            const alpha = Math.abs(omega - prevOmega) / dt;
            if (alpha > maxAlpha) maxAlpha = alpha;
            if (alpha > MAX_TURN_ALPHA * 0.94) {
              violFlags[i] = 1;
              violFlags[i - 1] = 1;
              if (i >= 2) violFlags[i - 2] = 1;
            }
          }
          prevOmega = omega;
          prevFx = fx;
          prevFy = fy;
          prevFz = fz;
        }
        if (maxOmega <= MAX_TURN_OMEGA && maxAlpha <= MAX_TURN_ALPHA) break;

        const halfWin = Math.round((0.60 + iter * 0.04) * PATH_RATE_HZ);
        const mask = buildLocalizedMask(violFlags, halfWin);
        const blurS = Math.min(1.2, baseBlurS + iter * 0.05);
        const bYaw = blur2(yaw, blurS, PATH_RATE_HZ);
        const bPitch = blur2(pitch, blurS, PATH_RATE_HZ);
        for (let i = 0; i < n; i++) {
          const w = mask[i]!;
          if (w > 1e-4) {
            yaw[i] = lerp(yaw[i]!, bYaw[i]!, w);
            pitch[i] = lerp(pitch[i]!, bPitch[i]!, w);
          }
        }
        applyEpilogueAndClamp(yaw, pitch);
      }
    };

    enforceLocalTurnLimits(28, 0.36);

    // Compute roll table before exact localized >= 50% star-frustum projection safeguard.
    rollArr = computeRollTable(analysis, yaw, n, dt, musicEndS);

    const tmpFx = new Float64Array(n);
    const tmpFy = new Float64Array(n);
    const tmpFz = new Float64Array(n);
    const adjFlags = new Uint8Array(n);

    // Tightened corkscrew mask (FR-016): 1 inside [ev.t0, ev.t1], ramping cleanly to 0 outside ±0.35 s so pre-climax flight stays >= -0.05.
    const CORK_MASK_RAMP_S = 0.35;
    const TWO_PI = Math.PI * 2;
    const corkMask = new Float64Array(n);
    for (const ev of analysis.rollEvents) {
      if (ev.kind !== 'corkscrew-360') continue;
      const fLo = clamp(Math.floor((ev.t0 - CORK_MASK_RAMP_S) * PATH_RATE_HZ), 0, n - 1);
      const fHi = clamp(Math.ceil((ev.t1 + CORK_MASK_RAMP_S) * PATH_RATE_HZ), 0, n - 1);
      for (let i = fLo; i <= fHi; i++) {
        const t = i * dt;
        const w = smoothstep(ev.t0 - CORK_MASK_RAMP_S, ev.t0, t) * smoothstep(ev.t1 + CORK_MASK_RAMP_S, ev.t1, t);
        if (w > corkMask[i]!) corkMask[i] = w;
      }
    }

    const runLocalizedStarSafeguard = (maxPasses: number): void => {
      for (let pass = 0; pass < maxPasses; pass++) {
        for (let i = 0; i < n; i++) {
          const [tx, ty, tz] = forwardFromAngles(yaw[i]!, pitch[i]!);
          tmpFx[i] = tx;
          tmpFy[i] = ty;
          tmpFz[i] = tz;
        }
        const { ux: bux, uy: buy, uz: buz } = computeBishopFrame(tmpFx, tmpFy, tmpFz, rollArr, n, dt, musicEndS);

        adjFlags.fill(0);
        let anyAdjusted = false;
        const targetLimit = pass < 4 ? 0.94 : 0.91;

        for (let i = 0; i < n; i++) {
          const fxi = tmpFx[i]!;
          const fyi = tmpFy[i]!;
          const fzi = tmpFz[i]!;
          const uxi = bux[i]!;
          const uyi = buy[i]!;
          const uzi = buz[i]!;
          const fovDeg = fovTable[i]!;
          const proj = projectStarToReferenceNdc(
            { fx: fxi, fy: fyi, fz: fzi, ux: uxi, uy: uyi, uz: uzi },
            fovDeg,
            starDir,
            SOLAR_LOOM_STAR_REF_ASPECT,
          );
          const corkW = corkMask[i]!;
          const wrappedRollRad = Math.abs(rollArr[i]! - Math.round(rollArr[i]! / TWO_PI) * TWO_PI);
          const bankW = smoothstep(SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG * DEG, 38.0 * DEG, wrappedRollRad);
          const nonCorkMinY = lerp(SOLAR_LOOM_STAR_MIN_NDC_Y, SOLAR_LOOM_STAR_BANK_MIN_NDC_Y, bankW);
          const minAllowedY = lerp(nonCorkMinY, -SOLAR_LOOM_STAR_NDC_LIMIT, corkW);
          const targetMinY = lerp(nonCorkMinY + (pass < 4 ? 0.03 : 0.045), -targetLimit, corkW);
          const violates =
            proj.dotForward <= 0 ||
            Math.abs(proj.ndcX) > SOLAR_LOOM_STAR_NDC_LIMIT ||
            proj.ndcY > SOLAR_LOOM_STAR_NDC_LIMIT ||
            proj.ndcY < minAllowedY;
          if (violates) {
            anyAdjusted = true;
            adjFlags[i] = 1;
            // Bisection along great-circle arc from F toward starDir strictly at violating frames.
            let lo = 0;
            let hi = 1;
            for (let b = 0; b < 12; b++) {
              const mid = 0.5 * (lo + hi);
              let mx = lerp(fxi, starDir[0], mid);
              let my = lerp(fyi, starDir[1], mid);
              let mz = lerp(fzi, starDir[2], mid);
              const ml = Math.hypot(mx, my, mz) || 1;
              mx /= ml;
              my /= ml;
              mz /= ml;

              const dFU = uxi * mx + uyi * my + uzi * mz;
              let mux = uxi - dFU * mx;
              let muy = uyi - dFU * my;
              let muz = uzi - dFU * mz;
              const mul = Math.hypot(mux, muy, muz) || 1;
              mux /= mul;
              muy /= mul;
              muz /= mul;

              const pMid = projectStarToReferenceNdc(
                { fx: mx, fy: my, fz: mz, ux: mux, uy: muy, uz: muz },
                fovDeg,
                starDir,
                SOLAR_LOOM_STAR_REF_ASPECT,
              );
              if (
                pMid.dotForward > 0 &&
                Math.abs(pMid.ndcX) <= targetLimit &&
                pMid.ndcY <= targetLimit &&
                pMid.ndcY >= targetMinY
              ) {
                hi = mid;
              } else {
                lo = mid;
              }
            }
            let bx = lerp(fxi, starDir[0], hi);
            let by = lerp(fyi, starDir[1], hi);
            let bz = lerp(fzi, starDir[2], hi);
            const bl = Math.hypot(bx, by, bz) || 1;
            bx /= bl;
            by /= bl;
            bz /= bl;
            yaw[i] = clamp(Math.atan2(bx, -bz), -MAX_YAW_RAD, MAX_YAW_RAD);
            pitch[i] = clamp(Math.asin(clamp(by, -1, 1)), -MAX_PITCH_RAD, MAX_PITCH_RAD);
          }
        }

        if (!anyAdjusted) break;
        const adjMask = buildLocalizedMask(adjFlags, Math.round(0.45 * PATH_RATE_HZ));
        const smoothS = pass < 4 ? 0.28 : 0.20;
        const bYaw = blur2(yaw, smoothS, PATH_RATE_HZ);
        const bPitch = blur2(pitch, smoothS, PATH_RATE_HZ);
        for (let i = 0; i < n; i++) {
          const w = adjMask[i]!;
          if (w > 1e-4) {
            yaw[i] = lerp(yaw[i]!, bYaw[i]!, w);
            pitch[i] = lerp(pitch[i]!, bPitch[i]!, w);
          }
        }
        applyEpilogueAndClamp(yaw, pitch);
        enforceLocalTurnLimits(28, 0.32);
        rollArr = computeRollTable(analysis, yaw, n, dt, musicEndS);
      }
    };

    runLocalizedStarSafeguard(12);

    // Refresh FOV table once with final pitch(t), then re-verify exact >= 50% & above-deck star framing locally.
    fovTable = computeFovTable(analysis, timeline, speed, pitch, n, dt, musicEndS, lnMin, lnMax);
    runLocalizedStarSafeguard(8);
  } else {
    fovTable.fill(SOLAR_LOOM_FOV.neutral);
  }

  // 3. Integrate 3D position P(t), unit tangents F(t), and parallel-transport Bishop Frame U(t).
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  const pz = new Float64Array(n);
  const fx = new Float64Array(n);
  const fy = new Float64Array(n);
  const fz = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const [tx, ty, tz] = forwardFromAngles(yaw[i]!, pitch[i]!);
    fx[i] = tx;
    fy[i] = ty;
    fz[i] = tz;
    if (i > 0) {
      const ds = dist[i]! - dist[i - 1]!;
      let mx = 0.5 * (fx[i - 1]! + tx);
      let my = 0.5 * (fy[i - 1]! + ty);
      let mz = 0.5 * (fz[i - 1]! + tz);
      const mLen = Math.hypot(mx, my, mz) || 1;
      mx /= mLen;
      my /= mLen;
      mz /= mLen;
      px[i] = px[i - 1]! + mx * ds;
      py[i] = py[i - 1]! + my * ds;
      pz[i] = pz[i - 1]! + mz * ds;
    }
  }

  const { ux, uy, uz } = computeBishopFrame(fx, fy, fz, rollArr, n, dt, musicEndS);

  const lastT = (n - 1) * dt;
  const lastRoll = Math.round(rollArr[n - 1]! / (Math.PI * 2)) * Math.PI * 2;

  const sampleIndex = (t: number): { i: number; j: number; f: number } => {
    const pos = clamp(t * PATH_RATE_HZ, 0, n - 1);
    const i = Math.floor(pos);
    const j = Math.min(i + 1, n - 1);
    return { i, j, f: pos - i };
  };

  return {
    distanceAt(t: number): number {
      if (t <= 0) return t * speed[0]!;
      if (t >= lastT) return dist[n - 1]! + (t - lastT) * SOLAR_LOOM_SPEED.epilogueMs;
      const { i, j, f } = sampleIndex(t);
      return lerp(dist[i]!, dist[j]!, f);
    },

    timeAt(d: number): number {
      return timeAtRaw(d);
    },

    heightAt(t: number): number {
      if (t <= 0) return py[0]! + fy[0]! * (t * speed[0]!);
      if (t >= lastT) return py[n - 1]!;
      const { i, j, f } = sampleIndex(t);
      return lerp(py[i]!, py[j]!, f);
    },

    slopeAt(t: number): number {
      if (t >= lastT) return 0;
      const { i, j, f } = sampleIndex(t);
      const p = lerp(pitch[i]!, pitch[j]!, f);
      return Math.tan(p);
    },

    fovAt(t: number): number {
      if (t >= lastT) return SOLAR_LOOM_FOV.neutral;
      const { i, j, f } = sampleIndex(t);
      return clamp(lerp(fovTable[i]!, fovTable[j]!, f), SOLAR_LOOM_FOV.min, SOLAR_LOOM_FOV.max);
    },

    poseAt(t: number): PathPose {
      if (t < 0) {
        const ds = t * speed[0]!;
        return {
          x: px[0]! + fx[0]! * ds,
          y: py[0]! + fy[0]! * ds,
          z: pz[0]! + fz[0]! * ds,
          fx: fx[0]!,
          fy: fy[0]!,
          fz: fz[0]!,
          ux: ux[0]!,
          uy: uy[0]!,
          uz: uz[0]!,
          roll: rollArr[0]!,
        };
      }
      if (t >= lastT) {
        const ds = (t - lastT) * SOLAR_LOOM_SPEED.epilogueMs;
        return {
          x: px[n - 1]! + fx[n - 1]! * ds,
          y: py[n - 1]! + fy[n - 1]! * ds,
          z: pz[n - 1]! + fz[n - 1]! * ds,
          fx: fx[n - 1]!,
          fy: fy[n - 1]!,
          fz: fz[n - 1]!,
          ux: ux[n - 1]!,
          uy: uy[n - 1]!,
          uz: uz[n - 1]!,
          roll: lastRoll,
        };
      }
      const { i, j, f } = sampleIndex(t);
      let fxi = lerp(fx[i]!, fx[j]!, f);
      let fyi = lerp(fy[i]!, fy[j]!, f);
      let fzi = lerp(fz[i]!, fz[j]!, f);
      const fl = Math.hypot(fxi, fyi, fzi) || 1;
      fxi /= fl;
      fyi /= fl;
      fzi /= fl;

      let uxi = lerp(ux[i]!, ux[j]!, f);
      let uyi = lerp(uy[i]!, uy[j]!, f);
      let uzi = lerp(uz[i]!, uz[j]!, f);
      // Guarantee strict orthogonality dot(F, U) = 0 after interpolation.
      const dotFU = uxi * fxi + uyi * fyi + uzi * fzi;
      uxi -= dotFU * fxi;
      uyi -= dotFU * fyi;
      uzi -= dotFU * fzi;
      const ul = Math.hypot(uxi, uyi, uzi) || 1;
      uxi /= ul;
      uyi /= ul;
      uzi /= ul;

      return {
        x: lerp(px[i]!, px[j]!, f),
        y: lerp(py[i]!, py[j]!, f),
        z: lerp(pz[i]!, pz[j]!, f),
        fx: fxi,
        fy: fyi,
        fz: fzi,
        ux: uxi,
        uy: uyi,
        uz: uzi,
        roll: lerp(rollArr[i]!, rollArr[j]!, f),
      };
    },
  };
}
