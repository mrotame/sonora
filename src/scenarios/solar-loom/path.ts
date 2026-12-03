// The Solar Loom: pure, Worker- and Node-safe 3D orbital spline generator (R1–R4, R13).
// Implements 12-direction C² orbital flight, twist-free parallel transport (Bishop Frame),
// vestibular angular comfort clamps (ω_turn <= 15°/s, α_turn <= 25°/s², ω_roll <= 60°/s, α_roll <= 60°/s²),
// fixed deep-space Star bearing (>= 70% visibility within <= 42°), and SpeedGraph elevation alignment.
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
  max: 118,
} as const;

const PATH_RATE_HZ = 50;
const EPILOGUE_S = 5.0;
const EXTRA_TAIL_S = 30.0;
const DEG = Math.PI / 180;
const MAX_YAW_RAD = 28 * DEG;
const MAX_PITCH_RAD = 24 * DEG;
const STAR_VIS_COS = Math.cos(42 * DEG);
const STAR_MIN_VIS_SHARE = 0.70;
const MAX_TURN_OMEGA = 14.2 * DEG; // safety margin below 15°/s
const MAX_TURN_ALPHA = 23.0 * DEG; // safety margin below 25°/s²
const CORKSCREW_RAMP_S = 1.5;

// 12 discretized directional vectors [yawDeg, pitchDeg]:
// 0..3: Horizontal (straight, left, right, wide compensating arc)
// 4..7: Ascending (center, left, right, high orbital ramp)
// 8..11: Descending (center, left, right, slingshot dive)
const HORIZONTAL_DIRS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-22, 0],
  [22, 0],
  [26, 0],
];
const ASCENDING_DIRS: readonly (readonly [number, number])[] = [
  [0, 14],
  [-16, 15],
  [16, 15],
  [10, 22],
];
const DESCENDING_DIRS: readonly (readonly [number, number])[] = [
  [0, -15],
  [-18, -16],
  [18, -16],
  [22, -23],
];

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

function measureTurnLimits(
  yaw: Float64Array,
  pitch: Float64Array,
  dt: number,
): { maxOmega: number; maxAlpha: number } {
  const n = yaw.length;
  if (n < 3) return { maxOmega: 0, maxAlpha: 0 };
  let maxOmega = 0;
  let maxAlpha = 0;
  let prevOmega = 0;
  let prevFx = 0;
  let prevFy = 0;
  let prevFz = -1;
  [prevFx, prevFy, prevFz] = forwardFromAngles(yaw[0]!, pitch[0]!);
  for (let i = 1; i < n; i++) {
    const [fx, fy, fz] = forwardFromAngles(yaw[i]!, pitch[i]!);
    const dot = clamp(prevFx * fx + prevFy * fy + prevFz * fz, -1, 1);
    const omega = Math.acos(dot) / dt;
    if (omega > maxOmega) maxOmega = omega;
    if (i > 1) {
      const alpha = Math.abs(omega - prevOmega) / dt;
      if (alpha > maxAlpha) maxAlpha = alpha;
    }
    prevOmega = omega;
    prevFx = fx;
    prevFy = fy;
    prevFz = fz;
  }
  return { maxOmega, maxAlpha };
}

function measureStarVisibility(
  yaw: Float64Array,
  pitch: Float64Array,
  starDir: readonly [number, number, number],
  endIdx: number,
): number {
  const limit = Math.max(1, Math.min(yaw.length - 1, endIdx));
  let visible = 0;
  for (let i = 0; i <= limit; i++) {
    const [fx, fy, fz] = forwardFromAngles(yaw[i]!, pitch[i]!);
    const d = fx * starDir[0] + fy * starDir[1] + fz * starDir[2];
    if (d >= STAR_VIS_COS) visible++;
  }
  return visible / (limit + 1);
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

  // 2. 12-direction bounded 3D orbital angles yaw(t), pitch(t) (R2 + R13).
  let yaw: Float64Array = new Float64Array(n);
  let pitch: Float64Array = new Float64Array(n);
  if (!analysis.isSilent) {
    const nodeSeed = deriveSeed(worldSeed, 'path-nodes');
    const musicDist = dist[Math.min(n - 1, Math.round(musicEndS * PATH_RATE_HZ))]!;
    // Shorter node spacing yields clearly visible sweeping S-curves 80..450 m ahead within strict vestibular caps.
    const stepDist = analysis.durationS < 25 ? 48 : 78;
    const nodeCount = Math.max(3, Math.ceil(musicDist / stepDist) + 2);
    const nodeYaw = new Float64Array(nodeCount);
    const nodePitch = new Float64Array(nodeCount);
    let lateralBias = 0;

    for (let k = 0; k < nodeCount; k++) {
      const dk = k * stepDist;
      const tk = timeAtRaw(dk);
      if (tk >= musicEndS) {
        nodeYaw[k] = 0;
        nodePitch[k] = 0;
        continue;
      }
      const sec = sampleCurve(analysis.section, analysis.rate, tk);
      const val = sampleCurve(analysis.valley, analysis.rate, tk);
      const bui = sampleCurve(analysis.buildup, analysis.rate, tk);
      const inClimax = analysis.climaxSpans.some((s) => tk >= s.t0 && tk <= s.t1);
      const r0 = rand(nodeSeed, k * 3);
      const r1 = rand(nodeSeed, k * 3 + 1);
      const r2 = rand(nodeSeed, k * 3 + 2);
      const compSign = lateralBias > 0.12 ? -1 : lateralBias < -0.12 ? 1 : r2 < 0.5 ? -1 : 1;

      let chosen: readonly [number, number];
      if (inClimax || sec > 0.62) {
        // Descending 4 (gravity-slingshot dive: negative pitch = red on SpeedGraph).
        const idx = inClimax && r0 > 0.40 ? 3 : Math.min(2, Math.floor(r0 * 3));
        const base = DESCENDING_DIRS[idx]!;
        chosen = [idx === 3 ? compSign * base[0] : base[0], base[1]];
      } else if (val > 0.25 || bui > 0.25 || sec < 0.45) {
        // Ascending 4 (calm / valley / buildup climb: positive pitch = green on SpeedGraph).
        // Keep early intro/deep valleys straighter so mirrored horizon shots read cleanly (Ref 3).
        if (val > 0.68 && r0 < 0.55) {
          chosen = [0, 8];
        } else {
          const idx = bui > 0.30 && r0 > 0.35 ? 3 : Math.min(2, Math.floor(r0 * 3));
          const base = ASCENDING_DIRS[idx]!;
          chosen = [idx === 3 ? compSign * base[0] : base[0], base[1]];
        }
      } else {
        // Horizontal 4 (flowing S-curve orbital cruise).
        const idx = Math.abs(lateralBias) > 0.18 ? 3 : Math.min(2, Math.floor(r0 * 3));
        const base = HORIZONTAL_DIRS[idx]!;
        chosen = [idx === 3 ? compSign * base[0] : base[0], base[1]];
      }

      // Scale angle intensity smoothly by how far section departs from neutral, preserving graceful sweeping arcs.
      const energyMod = 0.72 + 0.28 * clamp(Math.abs(sec - 0.5) * 2 + bui * 0.4 + (inClimax ? 0.4 : 0), 0, 1);
      const yRad = clamp(chosen[0] * DEG * energyMod * (0.88 + 0.24 * r1), -MAX_YAW_RAD, MAX_YAW_RAD);
      const pRad = clamp(chosen[1] * DEG * energyMod, -MAX_PITCH_RAD, MAX_PITCH_RAD);
      nodeYaw[k] = yRad;
      nodePitch[k] = pRad;
      lateralBias = clamp(lateralBias * 0.62 + yRad, -1, 1);
    }

    // Evaluate Catmull-Rom spline along arc-length distance onto the 50 Hz time grid.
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

    // C² smoothing pass + calm ending / epilogue leveling.
    yaw = blur2(yaw, 1.4, PATH_RATE_HZ);
    pitch = blur2(pitch, 1.4, PATH_RATE_HZ);

    const applyEnvelopeAndClamp = (yArr: Float64Array, pArr: Float64Array): void => {
      for (let i = 0; i < n; i++) {
        const t = i * dt;
        let damp = 1 - smoothstep(0, EPILOGUE_S, t - musicEndS);
        if (analysis.isCalmEnding) {
          damp *= 1 - smoothstep(Math.max(0, musicEndS - 4.0), musicEndS, t);
        }
        yArr[i] = clamp(yArr[i]! * damp, -MAX_YAW_RAD, MAX_YAW_RAD);
        pArr[i] = clamp(pArr[i]! * damp, -MAX_PITCH_RAD, MAX_PITCH_RAD);
      }
    };
    applyEnvelopeAndClamp(yaw, pitch);

    // Enforce vestibular angular comfort limits iteratively (ω_turn <= 15°/s, α_turn <= 25°/s²).
    for (let iter = 0; iter < 12; iter++) {
      const { maxOmega, maxAlpha } = measureTurnLimits(yaw, pitch, dt);
      if (maxOmega <= MAX_TURN_OMEGA && maxAlpha <= MAX_TURN_ALPHA) break;
      yaw = blur2(yaw, 0.45, PATH_RATE_HZ);
      pitch = blur2(pitch, 0.45, PATH_RATE_HZ);
      const over = Math.max(maxOmega / MAX_TURN_OMEGA, Math.sqrt(maxAlpha / MAX_TURN_ALPHA));
      if (iter >= 4 && over > 1) {
        const scale = 1 / over;
        for (let i = 0; i < n; i++) {
          yaw[i] = yaw[i]! * scale;
          pitch[i] = pitch[i]! * scale;
        }
      }
      applyEnvelopeAndClamp(yaw, pitch);
    }

    // Fixed-star visibility safeguard (>= 70% of track duration within <= 42° of fixed starDir).
    const musicFrames = Math.min(n - 1, Math.max(1, Math.round(musicEndS * PATH_RATE_HZ)));
    for (let iter = 0; iter < 8; iter++) {
      const share = measureStarVisibility(yaw, pitch, starDir, musicFrames);
      if (share >= STAR_MIN_VIS_SHARE + 0.02) break;
      // Gently pull opposite-side excursions closer to forward corridor center without moving the star.
      for (let i = 0; i < n; i++) {
        const [fx, fy, fz] = forwardFromAngles(yaw[i]!, pitch[i]!);
        const d = fx * starDir[0] + fy * starDir[1] + fz * starDir[2];
        if (d < STAR_VIS_COS) {
          yaw[i] = yaw[i]! * 0.78;
          pitch[i] = pitch[i]! * 0.78;
        }
      }
      yaw = blur2(yaw, 0.35, PATH_RATE_HZ);
      pitch = blur2(pitch, 0.35, PATH_RATE_HZ);
      applyEnvelopeAndClamp(yaw, pitch);
    }

    // Re-verify vestibular limits after any visibility adjustment.
    for (let iter = 0; iter < 8; iter++) {
      const { maxOmega, maxAlpha } = measureTurnLimits(yaw, pitch, dt);
      if (maxOmega <= MAX_TURN_OMEGA && maxAlpha <= MAX_TURN_ALPHA) break;
      yaw = blur2(yaw, 0.35, PATH_RATE_HZ);
      pitch = blur2(pitch, 0.35, PATH_RATE_HZ);
      applyEnvelopeAndClamp(yaw, pitch);
    }
  }

  // 3. Integrate 3D position P(t), unit tangents F(t), and parallel-transport Bishop Frame U_base(t).
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  const pz = new Float64Array(n);
  const fx = new Float64Array(n);
  const fy = new Float64Array(n);
  const fz = new Float64Array(n);
  const ux = new Float64Array(n);
  const uy = new Float64Array(n);
  const uz = new Float64Array(n);
  const rollArr = new Float64Array(n);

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

  // Compute axial roll(t) = cumulative corkscrew/bank events + subtle smooth buildup bank (R3 + R13).
  // Cumulative offset for finished 360° rolls stays continuous in radians (0 mod 2π) while U stays level.
  if (!analysis.isSilent) {
    // Gentle background banking from yaw rate during buildups, strictly masked to 0 during roll events and epilogue.
    const rawBgBank = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const t = i * dt;
      const inEvent = analysis.rollEvents.some((ev) => t >= ev.t0 - 1.5 && t <= ev.t1 + 1.5);
      if (inEvent || t >= musicEndS) continue;
      const yawRate = (yaw[i + 1]! - yaw[i - 1]!) / (2 * dt);
      const bui = sampleCurve(analysis.buildup, analysis.rate, t);
      const calmDamp = analysis.isCalmEnding ? 1 - smoothstep(Math.max(0, musicEndS - 4.0), musicEndS, t) : 1;
      const endDamp = 1 - smoothstep(Math.max(0, musicEndS - 2.0), musicEndS, t);
      rawBgBank[i] = clamp(-yawRate * 1.15 * (0.45 + 0.55 * bui), -24 * DEG, 24 * DEG) * calmDamp * endDamp;
    }
    const bgBank = blur2(rawBgBank, 0.7, PATH_RATE_HZ);

    for (let i = 0; i < n; i++) {
      const t = i * dt;
      let totalRoll = 0;
      let activeEventMask = 0;
      for (const ev of analysis.rollEvents) {
        if (t >= ev.t0 && t <= ev.t1) activeEventMask = 1;
        totalRoll += evaluateRollEvent(ev, t);
      }
      const epiU = smoothstep(0, EPILOGUE_S, t - musicEndS);
      const bg = bgBank[i]! * (1 - activeEventMask) * (1 - epiU);
      // After musicEndS, unwind any residual fractional angle mod 2π smoothly to exact 0 mod 2π.
      let r = totalRoll + bg;
      if (epiU > 0) {
        const nearestTurn = Math.round(r / (Math.PI * 2)) * Math.PI * 2;
        r = lerp(r, nearestTurn, epiU);
      }
      rollArr[i] = r;
    }
  }

  // Parallel transport Bishop Frame U_base, with gentle zero-twist holonomy correction toward world +Y
  // so long 3D loops never leave the epilogue horizon tilted, then apply rollArr[i] around F.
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
      // Axis = prevF x curF
      const ax = pfy * fzi - pfz * fyi;
      const ay = pfz * fxi - pfx * fzi;
      const az = pfx * fyi - pfy * fxi;
      const sinA = Math.hypot(ax, ay, az);
      const cosA = clamp(pfx * fxi + pfy * fyi + pfz * fzi, -1, 1);
      if (sinA > 1e-9) {
        const kax = ax / sinA;
        const kay = ay / sinA;
        const kaz = az / sinA;
        // Rodrigues rotation of (bx, by, bz) around (kax, kay, kaz) by angle A.
        const kDotB = kax * bx + kay * by + kaz * bz;
        const cx = kay * bz - kaz * by;
        const cy = kaz * bx - kax * bz;
        const cz = kax * by - kay * bx;
        const omc = 1 - cosA;
        bx = bx * cosA + cx * sinA + kax * kDotB * omc;
        by = by * cosA + cy * sinA + kay * kDotB * omc;
        bz = bz * cosA + cz * sinA + kaz * kDotB * omc;
      }
      // Re-orthogonalize against F_i.
      const df = bx * fxi + by * fyi + bz * fzi;
      bx -= df * fxi;
      by -= df * fyi;
      bz -= df * fzi;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl;
      by /= bl;
      bz /= bl;

      // Gentle holonomy drift correction toward projected world +Y (<= 1.5°/s normal, faster in epilogue)
      // so parallel transport stays twist-free and settles strictly level in the epilogue.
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

    // Apply axial roll around F_i: U = B * cos(roll) + (F x B) * sin(roll).
    const r = rollArr[i]!;
    const cr = Math.cos(r);
    const sr = Math.sin(r);
    const rx = fyi * bz - fzi * by;
    const ry = fzi * bx - fxi * bz;
    const rz = fxi * by - fyi * bx;
    let uxv = bx * cr + rx * sr;
    let uyv = by * cr + ry * sr;
    let uzv = bz * cr + rz * sr;
    const ul = Math.hypot(uxv, uyv, uzv) || 1;
    ux[i] = uxv / ul;
    uy[i] = uyv / ul;
    uz[i] = uzv / ul;
  }

  // 4. Dynamic vertical FOV table (R4 + R13): continuous multi-factor wave responding smoothly to
  //    log-speed, continuous pitch descent/climb, musical intensity, and short-term energy micro-waves.
  //    Uses an asymptotic tanh transfer (no hard plateau clamping, no binary climax step) + asymmetric
  //    wave smoothing + zero-lag C² blur, strictly bounded inside [SOLAR_LOOM_FOV.min, SOLAR_LOOM_FOV.max].
  const fovTable = new Float64Array(n);
  if (analysis.isSilent) {
    fovTable.fill(SOLAR_LOOM_FOV.neutral);
  } else {
    const rawEnergy50 = new Float64Array(n);
    const energyTrack = timeline.data.tracks.energy;
    for (let i = 0; i < n; i++) {
      rawEnergy50[i] = sampleCurve(energyTrack, analysis.rate, i * dt);
    }
    const shortEnergy = blur2(rawEnergy50, 0.55, PATH_RATE_HZ);

    const fovCenter = 0.5 * (SOLAR_LOOM_FOV.min + SOLAR_LOOM_FOV.max); // 90°
    const fovHalfSpan = 0.5 * (SOLAR_LOOM_FOV.max - SOLAR_LOOM_FOV.min); // 28°
    const waveTarget = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i * dt;
      const uSpeed = clamp(
        (Math.log(Math.max(speed[i]!, SOLAR_LOOM_SPEED.minMs)) - lnMin) / Math.max(1e-6, lnMax - lnMin),
        0,
        1,
      );
      const dive = clamp(-pitch[i]! / (20 * DEG), 0, 1.15);
      const climb = clamp(pitch[i]! / (20 * DEG), 0, 1.0);
      const uDive = dive - 0.30 * climb;
      const sec = sampleCurve(analysis.section, analysis.rate, t);
      const val = sampleCurve(analysis.valley, analysis.rate, t);
      const bui = sampleCurve(analysis.buildup, analysis.rate, t);
      const climaxW = sampleCurve(analysis.climaxWeight, analysis.rate, t);
      const eWave = clamp(shortEnergy[i]!, 0, 1);

      const drive =
        0.52 * uSpeed +
        0.26 * uDive +
        0.18 * sec +
        0.12 * bui +
        0.16 * climaxW +
        0.10 * eWave -
        0.18 * val;
      // C∞ smooth asymptotic wave: ~64°–70° in calm valleys, ~80°–94° cruise/buildup, ~104°–115° fast dives/climax.
      const baseFov = fovCenter + fovHalfSpan * Math.tanh(1.95 * drive - 1.12);
      const calmU = analysis.isCalmEnding ? smoothstep(Math.max(0, musicEndS - 4.0), musicEndS, t) : 0;
      waveTarget[i] = lerp(baseFov, SOLAR_LOOM_FOV.neutral, calmU);
    }

    // Asymmetric wave envelope (opens smoothly on acceleration/dive, recedes gracefully like a wave).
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

    // Smooth epilogue return to neutral finished ahead of the C² blur radius so t = musicEndS + EPILOGUE_S lands cleanly on neutral.
    for (let i = 0; i < n; i++) {
      const t = i * dt;
      const epiU = smoothstep(0, Math.max(0.5, EPILOGUE_S - 0.85), t - musicEndS);
      waved[i] = lerp(waved[i]!, SOLAR_LOOM_FOV.neutral, epiU);
    }

    const smoothedFov = blur2(waved, 0.40, PATH_RATE_HZ);
    for (let i = 0; i < n; i++) {
      fovTable[i] = clamp(smoothedFov[i]!, SOLAR_LOOM_FOV.min, SOLAR_LOOM_FOV.max);
    }
  }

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
