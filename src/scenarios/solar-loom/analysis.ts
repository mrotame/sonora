// The Solar Loom v6: pure, Worker- and Node-safe whole-track pre-analysis memoized in WeakMap<Timeline>.
// Computes musical signals, scenario-isolated beat grid (beats.ts), calibrated 3-regime starHeat gradient,
// stateless flux decay envelope, smooth climax and nebula-canyon envelopes, climax roll events,
// deterministic top-2 macro-event selection, exclusive corridor zones, and spaced screen-aware galaxies.
// Zero Three.js or DOM imports.
import { SILENCE_LEVEL, SPECTRUM_BAND_COUNT, type Timeline } from '../../audio/intelligence/timeline.ts';
import {
  blur2,
  meanCenteredNormalize,
  quantile,
  selectClimaxSpans,
  sigmoidResponse,
  smoothstep,
  type TimeSpan,
} from '../dynamics.ts';
import { deriveSeed, rand, type Seed } from '../../world/identity/seed.ts';
import type { PathPose, TrackPath } from '../types.ts';
import {
  detectSolarLoomBassBeats,
  detectSolarLoomBeats,
  SOLAR_LOOM_BEATS,
  type SolarLoomBeatGrid,
} from './beats.ts';

export type MacroEventKind = 'asteroid-belt' | 'kerr-black-hole' | 'nebula-rift';

export const CORRIDOR_ZONE = {
  open: 0,
  rings: 1,
  asteroids: 2,
} as const;

export type CorridorZoneCode = (typeof CORRIDOR_ZONE)[keyof typeof CORRIDOR_ZONE];

export interface CorridorZoneSpan {
  readonly kind: 'rings' | 'asteroids';
  readonly t0: number;
  readonly t1: number;
  readonly bufferBeforeS: number;
  readonly bufferAfterS: number;
  readonly thermalRegime: 'cool' | 'warm' | 'hot';
}

export const CLIMAX_FOCUS = {
  none: 0,
  portalsSingularity: 1,
  asteroidBelt: 2,
  canyonSpires: 3,
} as const;

export type ClimaxFocusCode = (typeof CLIMAX_FOCUS)[keyof typeof CLIMAX_FOCUS];

export interface MacroEventPlacement {
  readonly kind: MacroEventKind;
  readonly score: number;
  /** Anchor track time (s) of peak framing. */
  readonly anchorTimeS: number;
  /** Active time window [startS, endS] for visibility/presence. */
  readonly startS: number;
  readonly endS: number;
  /** Deterministic lateral/vertical bearing parameters derived from worldSeed. */
  readonly azimuthOffsetRad: number;
  readonly elevationOffsetRad: number;
}

export interface RollEvent {
  readonly t0: number;
  readonly t1: number;
  /** Full 360° corkscrew if duration >= 8.0 s; symmetric bank otherwise. */
  readonly kind: 'corkscrew-360' | 'bank';
  /** +1 or -1 deterministic spin/bank direction. */
  readonly sign: 1 | -1;
  /** Integer revolutions (for corkscrew-360) or peak angle in rad (for bank). */
  readonly magnitude: number;
}

export type GalaxyMorphology = 0 | 1 | 2;

export interface BackgroundGalaxySpec {
  readonly index: number;
  readonly passTimeS: number;
  /** Immovable 3D world-space coordinate P_gal (dP_gal/dt === 0). */
  readonly worldX: number;
  readonly worldY: number;
  readonly worldZ: number;
  readonly physicalRadiusM: number;
  /** Fixed 3D world-space unit tangent X axis of the galaxy disk plane. */
  readonly diskUx: number;
  readonly diskUy: number;
  readonly diskUz: number;
  /** Fixed 3D world-space unit tangent Y axis of the galaxy disk plane (diskN x diskU). */
  readonly diskVx: number;
  readonly diskVy: number;
  readonly diskVz: number;
  /** Fixed 3D world-space unit normal of the galaxy disk plane. */
  readonly diskNx: number;
  readonly diskNy: number;
  readonly diskNz: number;
  readonly armCount: 2 | 3 | 4;
  readonly paletteVariant: number;
  readonly seedPhase: number;
  readonly spinDirection: -1 | 1;
  readonly spinScale: number;
  readonly morphology: GalaxyMorphology;
}

export interface ResolvedGalaxyState {
  readonly spec: BackgroundGalaxySpec;
  readonly visible: boolean;
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
  readonly relCamX: number;
  readonly relCamY: number;
  readonly relCamZ: number;
  readonly distM: number;
  readonly apparentRadiusRad: number;
  readonly visibility: number;
  readonly apparentTiltRad: number;
}

export interface SolarLoomAnalysis {
  readonly rate: number;
  readonly durationS: number;
  readonly musicEndS: number;
  readonly isSilent: boolean;
  readonly isCalmEnding: boolean;
  /** Duration (s) of the visually clear calm opening horizon (20.0 s on >= 50 s tracks). */
  readonly introClearS: number;
  /** Earliest track timestamp (s) where physical corridor zones and vertical spires may start. */
  readonly introPhysicalStartS: number;

  /** Global real-intensity & acoustic signature (M10, M11). */
  readonly peakEnergyRms: number;
  readonly spectralCentroidHz: number;
  readonly intensityCeiling: number;
  readonly percussiveIndex: number;
  readonly macroEvents: readonly MacroEventPlacement[];
  /** Optional decoupled atmospheric nebula-rift backdrop on calm/harmonic tracks (never displaces primary landmark). */
  readonly nebulaRift: MacroEventPlacement | null;

  /** 100 Hz precomputed stateless curves (M1–M5, M9, R5). */
  readonly section: Float32Array;
  readonly mood: Float32Array;
  readonly valley: Float32Array;
  readonly buildup: Float32Array;
  /** Deterministic 100 Hz hybrid musical-pace envelope [0, 1] driving travel speed & FOV (v12). */
  readonly musicalPace: Float32Array;
  /** Continuous 4-regime thermal gradient: Blue [0..0.13] -> brief White (0.18) -> Golden Yellow [0.24..0.56] -> Orange [0.68..0.80] -> Red [0.88..1.0]. */
  readonly starHeat: Float32Array;
  readonly fluxEnvelope: Float32Array;
  /** Smooth [0, 1] climax intensity envelope (drives ring plasma lightning, central spine streamlining, shutter boost). */
  readonly climaxWeight: Float32Array;
  /** Smooth [0, 1] golden/harmonic nebula canyon pillar density envelope. */
  readonly canyonWeight: Float32Array;
  /** Per-frame climax hero focus budget (0 = none/calm/moderate, 1 = portals/BH, 2 = asteroids, 3 = canyon/spires). */
  readonly climaxFocus: Uint8Array;
  /** 100 Hz exclusive corridor-zone timeline: open (0), rings (1), or asteroids (2). */
  readonly corridorZone: Uint8Array;
  /** Ordered, non-overlapping alternating ring/asteroid acts separated by open-space buffers. */
  readonly corridorZoneSpans: readonly CorridorZoneSpan[];
  /** Scenario-isolated deterministic whole-track beat grid (beats.ts). */
  readonly beats: SolarLoomBeatGrid;
  /** Scenario-isolated low-end/kick beat grid driving G3 track-encircling tunnel discs (beats.ts). */
  readonly bassBeats: SolarLoomBeatGrid;
  /** Deterministic staggered background spiral galaxies with inter-galaxy & star/BH angular clearance. */
  readonly galaxies: readonly BackgroundGalaxySpec[];
  /** Monotonic pre-integrated cumulative galaxy spin angle (radians) at 100 Hz driven by musical rhythm. */
  readonly galaxySpinPhase: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
  readonly rollEvents: readonly RollEvent[];
  /** Multi-band spectrum count (16) and causal attack/decay-smoothed 100 Hz envelope [frame * 16 + b]. */
  readonly spectrumBands: number;
  readonly spectrumEnvelope: Float32Array;
  /** Smooth, silence-gated, ending-damped 100 Hz solar corona & prominence envelopes in [0, 1]. */
  readonly starCoronaEnvelope: Float32Array;
  readonly starProminenceEnvelope: Float32Array;
}

export const BH_PHYSICAL_SHADOW_R = 32.0;

export interface BlackHoleFlybySpec {
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  readonly shadowRadiusM: number;
  readonly outerDiskRadiusM: number;
  readonly flankSide: -1 | 1;
  readonly minTrackClearanceM: number;
  readonly approachDirX: number;
  readonly approachDirY: number;
  readonly approachDirZ: number;
}

const DEFAULT_FALLBACK_PEAK_RMS = 0.22;
const DEFAULT_FALLBACK_CENTROID_HZ = 1600;
const FLUX_DECAY_TAU_S = 0.15;
export const CORKSCREW_MIN_DURATION_S = 8.0;
export const CORKSCREW_MAX_REVOLUTIONS = 2;
export const CORKSCREW_BREATHER_MIN_S = 8.0;
export const CORKSCREW_BREATHER_MAX_S = 12.0;
export const STAR_HEAT_RISE_TAU_S = 0.95;
export const STAR_HEAT_FALL_TAU_S = 1.65;
export const SOLAR_LOOM_SPECTRUM_BANDS = SPECTRUM_BAND_COUNT;
const SPECTRUM_ATTACK_TAU_S = 0.025;
const SPECTRUM_DECAY_TAU_S = 0.145;
/** Minimum angular foreground asteroid clearance (°) around the Black Hole during peak framing (FR-010 v11). */
export const BH_ASTEROID_CLEARANCE_DEG = 18.0;
/** Half-width (s) around bhEvent.anchorTimeS enforcing the uncluttered Black Hole asteroid pocket (FR-010 v11). */
export const BH_PEAK_CLEARANCE_WINDOW_S = 6.0;
const MIN_CLIMAX_SPAN_S = 3.5;
const CALM_ENDING_WINDOW_S = 10.0;
const CALM_ENDING_THRESHOLD = 0.42;
const DEG = Math.PI / 180;

const cache = new WeakMap<Timeline, Map<string, SolarLoomAnalysis>>();

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function seedKey(seed: Seed): string {
  return `${seed[0]}.${seed[1]}.${seed[2]}.${seed[3]}`;
}

function computeStarDirection(worldSeed: Seed): [number, number, number] {
  const s = deriveSeed(worldSeed, 'star-orbit');
  const offAxis = (8 + rand(s, 0) * 6) * DEG;
  const phi = (20 + rand(s, 1) * 140) * DEG;
  const sinA = Math.sin(offAxis);
  const sx = sinA * Math.cos(phi);
  const sy = sinA * Math.sin(phi);
  const sz = -Math.cos(offAxis);
  const len = Math.hypot(sx, sy, sz) || 1;
  return [sx / len, sy / len, sz / len];
}

export const GALAXY_SEPARATION_FACTOR = 1.4;
export const GALAXY_SEPARATION_MARGIN_DEG = 6.0;
export const GALAXY_TILT_MIN_DEG = 25;
export const GALAXY_TILT_MAX_DEG = 72;
export const GALAXY_MIN_TRACK_CLEARANCE_M = 2600;
export const GALAXY_LATERAL_MIN_M = 3200;
export const GALAXY_LATERAL_MAX_M = 6200;
export const GALAXY_PEAK_RADIUS_MIN_DEG = 5.5;
export const GALAXY_PEAK_RADIUS_MAX_DEG = 9.2;
export const GALAXY_SPIN_OMEGA_MIN = 0.008;
export const GALAXY_SPIN_OMEGA_MAX = 0.022;
export const INTRO_VISIBLE_QUIET_S = 20.0;
export const INTRO_REVEAL_FADE_S = 2.5;

/**
 * Pure stateless corridor reveal scalar in [0, 1] for the calm musical opening.
 * Strictly 0.0 for all trackTimeS <= introClearS, smoothly dissolving distant corridor
 * geometry in over [introClearS, introClearS + INTRO_REVEAL_FADE_S].
 */
export function introRevealAt(trackTimeS: number, introClearS: number): number {
  if (trackTimeS <= introClearS) return 0;
  if (trackTimeS >= introClearS + INTRO_REVEAL_FADE_S) return 1;
  return smoothstep(introClearS, introClearS + INTRO_REVEAL_FADE_S, trackTimeS);
}
const GALAXY_SEPARATION_MARGIN_RAD = GALAXY_SEPARATION_MARGIN_DEG * DEG;
const GALAXY_MIN_PAIR_SEP_RAD = 18.0 * DEG;
const GALAXY_VIS_START_RAD = 0.026; // ~1.49° distant emergence floor
const GALAXY_VIS_FULL_RAD = 0.038;  // ~2.18° full visibility (1.0 forever through closest pass & exit)
const GALAXY_MAX_RADIUS_RAD = 0.175;
const GALAXY_CRUISE_SPEED_MS = 120 / 3.6;

/** Exact angular separation (radians) between two unit sky-direction vectors. */
export function angularSeparationRad(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  return Math.acos(clamp(ax * bx + ay * by + az * bz, -1, 1));
}

/**
 * Exact 3D spherical-frustum visibility test against a rolled camera pose and aspect ratio.
 * Returns true if any portion of the galaxy's disk (expanded by radiusMarginScale) lies inside
 * the viewing frame; radiusMarginScale < 0 tests whether the galaxy center lies cleanly inside.
 */
export function isGalaxyInsideScreen(
  dirX: number,
  dirY: number,
  dirZ: number,
  apparentRadiusRad: number,
  pose: Pick<PathPose, 'fx' | 'fy' | 'fz' | 'ux' | 'uy' | 'uz'>,
  fovDeg: number,
  aspect: number,
  radiusMarginScale = 1.15,
): boolean {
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

  const dotF = dirX * fx + dirY * fy + dirZ * fz;
  const dotR = dirX * rx + dirY * ry + dirZ * rz;
  const dotU = dirX * ux + dirY * uy + dirZ * uz;

  const halfV = clamp(fovDeg, 20, 170) * 0.5 * DEG;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  const sinH = Math.sin(halfH);
  const cosH = Math.cos(halfH);
  const sinV = Math.sin(halfV);
  const cosV = Math.cos(halfV);

  const marginRad = clamp(apparentRadiusRad * radiusMarginScale, -Math.PI * 0.45, Math.PI * 0.48);
  const sinR = Math.sin(marginRad);

  if (radiusMarginScale <= 0 && dotF <= 1e-4) return false;
  return (
    Math.abs(dotR) * cosH - dotF * sinH <= sinR &&
    Math.abs(dotU) * cosV - dotF * sinV <= sinR
  );
}

function defaultPoseAt(t: number): PathPose {
  return {
    x: 0,
    y: 0,
    z: -GALAXY_CRUISE_SPEED_MS * t,
    fx: 0,
    fy: 0,
    fz: -1,
    ux: 0,
    uy: 1,
    uz: 0,
    roll: 0,
  };
}

/**
 * Pure stateless evaluator for an immovable 3D deep-space BackgroundGalaxySpec at arbitrary trackTimeS.
 * P_gal never moves (dP_gal/dt === 0); apparent bearing, scale, and 3D viewing tilt emerge strictly from camera motion.
 */
export function resolveGalaxyState(
  galaxy: BackgroundGalaxySpec,
  trackTimeS: number,
  path?: TrackPath,
): ResolvedGalaxyState {
  const pose = path?.poseAt ? path.poseAt(trackTimeS) : defaultPoseAt(trackTimeS);
  const dx = galaxy.worldX - pose.x;
  const dy = galaxy.worldY - pose.y;
  const dz = galaxy.worldZ - pose.z;
  const distM = Math.max(1e-3, Math.hypot(dx, dy, dz));
  const invDist = 1 / distM;
  const dirX = dx * invDist;
  const dirY = dy * invDist;
  const dirZ = dz * invDist;

  const invPhysR = 1 / Math.max(1e-3, galaxy.physicalRadiusM);
  const relCamX = -dx * invPhysR;
  const relCamY = -dy * invPhysR;
  const relCamZ = -dz * invPhysR;

  const rawRadiusRad = Math.atan(galaxy.physicalRadiusM * invDist);
  const apparentRadiusRad = clamp(rawRadiusRad, GALAXY_VIS_START_RAD, GALAXY_MAX_RADIUS_RAD);
  const dotFwd = dirX * pose.fx + dirY * pose.fy + dirZ * pose.fz;
  const visible = distM > 50 && rawRadiusRad >= GALAXY_VIS_START_RAD && dotFwd > -0.55;
  const visibility = visible ? smoothstep(GALAXY_VIS_START_RAD, GALAXY_VIS_FULL_RAD, rawRadiusRad) : 0;

  const absDotN = clamp(
    Math.abs(galaxy.diskNx * dirX + galaxy.diskNy * dirY + galaxy.diskNz * dirZ),
    0,
    1,
  );
  const apparentTiltRad = Math.acos(absDotN);

  return {
    spec: galaxy,
    visible,
    dirX,
    dirY,
    dirZ,
    relCamX,
    relCamY,
    relCamZ,
    distM,
    apparentRadiusRad,
    visibility,
    apparentTiltRad,
  };
}

/**
 * Builds the deterministic stationary 3D deep-space galaxy schedule flanking an orbital highway path:
 * - Every galaxy sits at an immovable 3D world-space coordinate P_gal (dP_gal/dt === 0), >= 2,600 m clear
 *   of the entire sampled highway polyline, at medium-deep lateral clearance [3,200..6,200] m;
 * - Peak apparent angular radius stays strictly in [5.5°..9.2°] (<= 10.0°), with fixed edge-on-safe
 *   3D orthonormal disk frames (diskU, diskV, diskN) yielding genuine 3D perspective shift during passage;
 * - Maintains 3–4 forward-visible staggered galaxies across full, short, silent, and 10-minute tracks,
 *   with >= 24° Star clearance, >= 28° Black Hole clearance, and >= 18° / 1.4*(rA+rB)+6° pairwise separation.
 */
export function buildGalaxyScheduleForPath(
  path: TrackPath | undefined,
  analysis: Pick<SolarLoomAnalysis, 'durationS' | 'musicEndS' | 'isSilent' | 'macroEvents'>,
  worldSeed: Seed,
): readonly BackgroundGalaxySpec[] {
  const bhEvent = analysis.macroEvents.find((e) => e.kind === 'kerr-black-hole');
  const star = computeStarDirection(worldSeed);
  let bhDir: readonly [number, number, number] | null = null;
  let bhFlyby: BlackHoleFlybySpec | null = null;
  if (bhEvent) {
    if (path?.poseAt) {
      bhFlyby = computeBlackHoleFlyby(path, bhEvent, star, worldSeed);
      bhDir = [bhFlyby.approachDirX, bhFlyby.approachDirY, bhFlyby.approachDirZ];
    } else {
      const bhOppSide = star[0] >= 0 ? -1 : 1;
      const bhApproxLen = Math.hypot(bhOppSide * 0.62, 0.16, -0.77);
      bhDir = [(bhOppSide * 0.62) / bhApproxLen, 0.16 / bhApproxLen, -0.77 / bhApproxLen];
    }
  }
  return buildStationaryGalaxySchedule(
    worldSeed,
    analysis.durationS,
    analysis.musicEndS,
    bhDir,
    bhEvent ?? null,
    bhFlyby,
    path,
  );
}

function buildStationaryGalaxySchedule(
  worldSeed: Seed,
  durationS: number,
  musicEndS: number,
  bhDir: readonly [number, number, number] | null,
  bhEvent: MacroEventPlacement | null,
  bhFlyby: BlackHoleFlybySpec | null,
  path?: TrackPath,
): BackgroundGalaxySpec[] {
  const gSeed = deriveSeed(worldSeed, 'bg-galaxies-v8');
  const star = computeStarDirection(worldSeed);
  const starCosLimit = Math.cos(24.2 * DEG);
  const bhCosLimit = Math.cos(28.2 * DEG);

  const totalSpan = Math.max(durationS, 12);
  const sampleStepS = totalSpan > 240 ? 2.0 : 1.0;
  const polyEndS = totalSpan + 5;
  const polyLen = Math.ceil(polyEndS / sampleStepS) + 1;

  const px = new Float64Array(polyLen);
  const py = new Float64Array(polyLen);
  const pz = new Float64Array(polyLen);
  const fx = new Float64Array(polyLen);
  const fy = new Float64Array(polyLen);
  const fz = new Float64Array(polyLen);

  for (let i = 0; i < polyLen; i++) {
    const t = Math.min(polyEndS, i * sampleStepS);
    const p = path?.poseAt ? path.poseAt(t) : defaultPoseAt(t);
    px[i] = p.x;
    py[i] = p.y;
    pz[i] = p.z;
    fx[i] = p.fx;
    fy[i] = p.fy;
    fz[i] = p.fz;
  }

  const endPose = path?.poseAt ? path.poseAt(totalSpan) : defaultPoseAt(totalSpan);
  const activeEndIdx = Math.min(polyLen - 1, Math.ceil(totalSpan / sampleStepS));
  const musicEndIdx = Math.min(activeEndIdx, Math.ceil(Math.max(1, musicEndS) / sampleStepS));

  // Anchor pose at any tPass (uses true path pose within track, smooth cruise extrapolation beyond track end).
  const anchorPoseAt = (tPass: number): { x: number; y: number; z: number; fx: number; fy: number; fz: number } => {
    if (tPass <= totalSpan) {
      const p = path?.poseAt ? path.poseAt(Math.max(0, tPass)) : defaultPoseAt(Math.max(0, tPass));
      return { x: p.x, y: p.y, z: p.z, fx: p.fx, fy: p.fy, fz: p.fz };
    }
    const extraD = (tPass - totalSpan) * GALAXY_CRUISE_SPEED_MS;
    return {
      x: endPose.x + endPose.fx * extraD,
      y: endPose.y + endPose.fy * extraD,
      z: endPose.z + endPose.fz * extraD,
      fx: endPose.fx,
      fy: endPose.fy,
      fz: endPose.fz,
    };
  };

  // Roll-free horizontal/vertical cross-section basis around forward tangent F.
  const crossBasis = (fvx: number, fvy: number, fvz: number) => {
    let hx = -fvz;
    let hy = 0;
    let hz = fvx;
    let hLen = Math.hypot(hx, hz);
    if (hLen < 1e-4) {
      hx = 1;
      hy = 0;
      hz = 0;
      hLen = 1;
    } else {
      hx /= hLen;
      hz /= hLen;
    }
    // V = normalize(H x F) -> roughly world +Y when F ≈ (0, 0, -1).
    let vx = hy * fvz - hz * fvy;
    let vy = hz * fvx - hx * fvz;
    let vz = hx * fvy - hy * fvx;
    const vLen = Math.hypot(vx, vy, vz) || 1;
    vx /= vLen;
    vy /= vLen;
    vz /= vLen;
    return { hx, hy, hz, vx, vy, vz };
  };

  interface AcceptedTrajectory {
    readonly spec: BackgroundGalaxySpec;
    readonly activeMask: Uint8Array;
    readonly fwdMask: Uint8Array;
    readonly dx: Float64Array;
    readonly dy: Float64Array;
    readonly dz: Float64Array;
    readonly rad: Float64Array;
  }

  const accepted: AcceptedTrajectory[] = [];
  const forwardCounts = new Int32Array(activeEndIdx + 1);
  const scratchActive = new Uint8Array(activeEndIdx + 1);
  const scratchFwd = new Uint8Array(activeEndIdx + 1);
  const scratchDx = new Float64Array(activeEndIdx + 1);
  const scratchDy = new Float64Array(activeEndIdx + 1);
  const scratchDz = new Float64Array(activeEndIdx + 1);
  const scratchRad = new Float64Array(activeEndIdx + 1);

  // Choose an edge-on-safe fixed 3D orthonormal disk frame (U, V, N) across the galaxy's visible approach & passage.
  const buildDiskFrame = (
    wx: number,
    wy: number,
    wz: number,
    passTimeS: number,
    salt: number,
  ): { ux: number; uy: number; uz: number; vx: number; vy: number; vz: number; nx: number; ny: number; nz: number } => {
    const tClose = clamp(passTimeS, 0, totalSpan);
    const tEarly = Math.max(0, tClose - 45);
    const pClose = path?.poseAt ? path.poseAt(tClose) : defaultPoseAt(tClose);
    const pEarly = path?.poseAt ? path.poseAt(tEarly) : defaultPoseAt(tEarly);

    let vpx = wx - pClose.x;
    let vpy = wy - pClose.y;
    let vpz = wz - pClose.z;
    const vpL = Math.hypot(vpx, vpy, vpz) || 1;
    vpx /= vpL; vpy /= vpL; vpz /= vpL;

    let vmx = wx - pEarly.x;
    let vmy = wy - pEarly.y;
    let vmz = wz - pEarly.z;
    const vmL = Math.hypot(vmx, vmy, vmz) || 1;
    vmx /= vmL; vmy /= vmL; vmz /= vmL;

    // Bisector M of approach and closest-passage sightlines.
    let mx = vpx + vmx;
    let my = vpy + vmy;
    let mz = vpz + vmz;
    let mLen = Math.hypot(mx, my, mz);
    if (mLen < 1e-4) {
      mx = vpx; my = vpy; mz = vpz;
      mLen = 1;
    } else {
      mx /= mLen; my /= mLen; mz /= mLen;
    }

    // Sweep plane normal B = normalize(V_mid x V_pass).
    let bx = vmy * vpz - vmz * vpy;
    let by = vmz * vpx - vmx * vpz;
    let bz = vmx * vpy - vmy * vpx;
    let bLen = Math.hypot(bx, by, bz);
    if (bLen < 1e-4) {
      const refY = Math.abs(my) < 0.85 ? 1 : 0;
      const refX = refY === 0 ? 1 : 0;
      bx = my * 0 - mz * refY;
      by = mz * refX - mx * 0;
      bz = mx * refY - my * refX;
      bLen = Math.hypot(bx, by, bz) || 1;
    }
    bx /= bLen; by /= bLen; bz /= bLen;

    // Third orthonormal vector W = normalize(M x B) lying inside the sweep plane.
    let wvx = my * bz - mz * by;
    let wvy = mz * bx - mx * bz;
    let wvz = mx * by - my * bx;
    const wvL = Math.hypot(wvx, wvy, wvz) || 1;
    wvx /= wvL; wvy /= wvL; wvz /= wvL;

    // Candidate oblique normal: strong M + B components, modest W so |dot(N, V)| stays inside [0.33, 0.89] (~27°..71° tilt)
    // while rotating visibly by ~10°..35° as V sweeps from V_mid to V_pass!
    let bestNx = mx * 0.62 + bx * 0.65 + wvx * 0.44;
    let bestNy = my * 0.62 + by * 0.65 + wvy * 0.44;
    let bestNz = mz * 0.62 + bz * 0.65 + wvz * 0.44;
    let bestLen = Math.hypot(bestNx, bestNy, bestNz) || 1;
    bestNx /= bestLen; bestNy /= bestLen; bestNz /= bestLen;

    const cMTarget = 0.46 + rand(gSeed, salt + 1) * 0.28; // [0.46..0.74]
    const sinM = Math.sqrt(Math.max(0.05, 1 - cMTarget * cMTarget));
    const signB = rand(gSeed, salt + 2) < 0.5 ? -1 : 1;
    const signW = rand(gSeed, salt + 3) < 0.5 ? -1 : 1;
    const wMixChoices = [0.55, 0.42, 0.30, 0.18, 0.0];

    for (const wFrac of wMixChoices) {
      const bFrac = Math.sqrt(Math.max(0, 1 - wFrac * wFrac));
      let nx = cMTarget * mx + sinM * (signB * bFrac * bx + signW * wFrac * wvx);
      let ny = cMTarget * my + sinM * (signB * bFrac * by + signW * wFrac * wvy);
      let nz = cMTarget * mz + sinM * (signB * bFrac * bz + signW * wFrac * wvz);
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      let minAbsDot = 1;
      let maxAbsDot = 0;
      for (let ti = 0; ti <= activeEndIdx; ti += 2) {
        if (!scratchActive[ti]) continue;
        const d = Math.abs(nx * scratchDx[ti]! + ny * scratchDy[ti]! + nz * scratchDz[ti]!);
        if (d < minAbsDot) minAbsDot = d;
        if (d > maxAbsDot) maxAbsDot = d;
      }
      bestNx = nx; bestNy = ny; bestNz = nz;
      if (minAbsDot >= 0.31 && maxAbsDot <= 0.91) break;
    }

    // Build orthonormal (diskU, diskV, diskN) with deterministic in-plane roll rotation.
    const refY = Math.abs(bestNy) < 0.85 ? 1 : 0;
    const refX = refY === 0 ? 1 : 0;
    let u0x = bestNy * 0 - bestNz * refY;
    let u0y = bestNz * refX - bestNx * 0;
    let u0z = bestNx * refY - bestNy * refX;
    const u0L = Math.hypot(u0x, u0y, u0z) || 1;
    u0x /= u0L; u0y /= u0L; u0z /= u0L;

    let v0x = bestNy * u0z - bestNz * u0y;
    let v0y = bestNz * u0x - bestNx * u0z;
    let v0z = bestNx * u0y - bestNy * u0x;
    const v0L = Math.hypot(v0x, v0y, v0z) || 1;
    v0x /= v0L; v0y /= v0L; v0z /= v0L;

    const rollAng = rand(gSeed, salt + 4) * Math.PI * 2;
    const cr = Math.cos(rollAng);
    const sr = Math.sin(rollAng);
    const ux = u0x * cr + v0x * sr;
    const uy = u0y * cr + v0y * sr;
    const uz = u0z * cr + v0z * sr;
    const vx = -u0x * sr + v0x * cr;
    const vy = -u0y * sr + v0y * cr;
    const vz = -u0z * sr + v0z * cr;
    return { ux, uy, uz, vx, vy, vz, nx: bestNx, ny: bestNy, nz: bestNz };
  };

  // Score a candidate stationary 3D point without committing; returns null if invalid, else coverage score + cached arrays.
  const evaluatePoint = (
    wx: number,
    wy: number,
    wz: number,
    lateralDistM: number,
    peakDeg: number,
    mustBeForwardAtIdx: number,
    maxForwardOverlap: number,
  ): { score: number; physicalRadiusM: number } | null => {
    const peakRad = clamp(peakDeg, GALAXY_PEAK_RADIUS_MIN_DEG, GALAXY_PEAK_RADIUS_MAX_DEG) * DEG;

    // 0. O(1) fast pre-reject at mustBeForwardAtIdx before scanning the full polyline.
    if (mustBeForwardAtIdx >= 0) {
      const mdx = wx - px[mustBeForwardAtIdx]!;
      const mdy = wy - py[mustBeForwardAtIdx]!;
      const mdz = wz - pz[mustBeForwardAtIdx]!;
      const mDist = Math.max(1e-3, Math.hypot(mdx, mdy, mdz));
      const mDotF = (mdx * fx[mustBeForwardAtIdx]! + mdy * fy[mustBeForwardAtIdx]! + mdz * fz[mustBeForwardAtIdx]!) / mDist;
      if (mDotF <= 0.15) return null;
      const upperPhysR = lateralDistM * Math.tan(peakRad);
      if (Math.atan(upperPhysR / mDist) < GALAXY_VIS_START_RAD) return null;
      const mDirX = mdx / mDist;
      const mDirY = mdy / mDist;
      const mDirZ = mdz / mDist;
      if (mDirX * star[0] + mDirY * star[1] + mDirZ * star[2] > starCosLimit) return null;
      if (bhDir && mDirX * bhDir[0] + mDirY * bhDir[1] + mDirZ * bhDir[2] > bhCosLimit) return null;
    }

    // 1. Check strict >= 2,600 m clearance from the ENTIRE sampled highway polyline.
    let minTrackDist = Infinity;
    for (let i = 0; i < polyLen; i++) {
      const d = Math.hypot(wx - px[i]!, wy - py[i]!, wz - pz[i]!);
      if (d < GALAXY_MIN_TRACK_CLEARANCE_M) return null;
      if (d < minTrackDist) minTrackDist = d;
    }

    const physicalRadiusM = Math.min(lateralDistM, minTrackDist) * Math.tan(peakRad);

    // 2. Evaluate visibility & direction across the active track [0 .. totalSpan].
    let anyActive = false;
    let score = 0;
    for (let ti = 0; ti <= activeEndIdx; ti++) {
      const dx = wx - px[ti]!;
      const dy = wy - py[ti]!;
      const dz = wz - pz[ti]!;
      const dist = Math.max(1e-3, Math.hypot(dx, dy, dz));
      const invD = 1 / dist;
      const dirX = dx * invD;
      const dirY = dy * invD;
      const dirZ = dz * invD;
      const rawRad = Math.atan(physicalRadiusM * invD);
      const dotF = dirX * fx[ti]! + dirY * fy[ti]! + dirZ * fz[ti]!;
      const isAct = dist > 50 && rawRad >= GALAXY_VIS_START_RAD && dotF > -0.55;
      const isFwd = isAct && dotF > 0.15;

      scratchActive[ti] = isAct ? 1 : 0;
      scratchFwd[ti] = isFwd ? 1 : 0;
      scratchDx[ti] = dirX;
      scratchDy[ti] = dirY;
      scratchDz[ti] = dirZ;
      scratchRad[ti] = clamp(rawRad, GALAXY_VIS_START_RAD, GALAXY_MAX_RADIUS_RAD);

      if (isAct) {
        anyActive = true;
        if (dirX * star[0] + dirY * star[1] + dirZ * star[2] > starCosLimit) return null;
        if (bhDir && dirX * bhDir[0] + dirY * bhDir[1] + dirZ * bhDir[2] > bhCosLimit) return null;
        if (bhFlyby && bhEvent) {
          const tS = ti * sampleStepS;
          if (tS >= bhEvent.startS - 2 && tS <= bhEvent.endS + 2) {
            const bdx = bhFlyby.wx - px[ti]!;
            const bdy = bhFlyby.wy - py[ti]!;
            const bdz = bhFlyby.wz - pz[ti]!;
            const bLen = Math.hypot(bdx, bdy, bdz) || 1;
            const dotBh = (dirX * bdx + dirY * bdy + dirZ * bdz) / bLen;
            if (dotBh > bhCosLimit) return null;
          }
        }
      }
      if (isFwd) {
        const curC = forwardCounts[ti]!;
        if (curC >= maxForwardOverlap) return null;
        if (ti <= musicEndIdx) {
          score += curC < 3 ? 4 : curC === 3 ? 1 : 0;
        }
      }
    }

    if (!anyActive) return null;
    if (mustBeForwardAtIdx >= 0 && !scratchFwd[mustBeForwardAtIdx]) return null;

    // 3. Pairwise angular separation >= max(18°, 1.4*(rA+rB)+6°) against every accepted galaxy.
    for (let p = 0; p < accepted.length; p++) {
      const peer = accepted[p]!;
      for (let ti = 0; ti <= activeEndIdx; ti++) {
        if (!scratchActive[ti] || !peer.activeMask[ti]) continue;
        const minSep = Math.max(
          GALAXY_MIN_PAIR_SEP_RAD,
          GALAXY_SEPARATION_FACTOR * (scratchRad[ti]! + peer.rad[ti]!) + GALAXY_SEPARATION_MARGIN_RAD,
        );
        const dot =
          scratchDx[ti]! * peer.dx[ti]! +
          scratchDy[ti]! * peer.dy[ti]! +
          scratchDz[ti]! * peer.dz[ti]!;
        if (dot > Math.cos(minSep)) return null;
      }
    }

    return { score, physicalRadiusM };
  };

  const commitPoint = (
    passTimeS: number,
    wx: number,
    wy: number,
    wz: number,
    lateralDistM: number,
    peakDeg: number,
    salt: number,
    mustBeForwardAtIdx: number,
    maxForwardOverlap: number,
  ): BackgroundGalaxySpec | null => {
    const evalRes = evaluatePoint(wx, wy, wz, lateralDistM, peakDeg, mustBeForwardAtIdx, maxForwardOverlap);
    if (!evalRes) return null;

    const frame = buildDiskFrame(wx, wy, wz, passTimeS, salt + 100);
    const index = accepted.length;
    const armRoll = rand(gSeed, salt + 10);
    const armCount: 2 | 3 | 4 = armRoll < 0.55 ? 2 : armRoll < 0.85 ? 3 : 4;
    const spinDirection: -1 | 1 = rand(gSeed, salt + 11) < 0.5 ? -1 : 1;
    // Size-coupled spinScale ∈ [0.75, 1.15]: larger physical galaxies rotate slightly slower.
    const sizeNorm = clamp((evalRes.physicalRadiusM - 300) / 650, 0, 1);
    const spinScale = 1.15 - 0.40 * sizeNorm;
    const spec: BackgroundGalaxySpec = {
      index,
      passTimeS,
      worldX: wx,
      worldY: wy,
      worldZ: wz,
      physicalRadiusM: evalRes.physicalRadiusM,
      diskUx: frame.ux,
      diskUy: frame.uy,
      diskUz: frame.uz,
      diskVx: frame.vx,
      diskVy: frame.vy,
      diskVz: frame.vz,
      diskNx: frame.nx,
      diskNy: frame.ny,
      diskNz: frame.nz,
      armCount,
      paletteVariant: rand(gSeed, salt + 12),
      seedPhase: rand(gSeed, salt + 13),
      spinDirection,
      spinScale,
      morphology: (index % 3) as GalaxyMorphology,
    };

    const traj: AcceptedTrajectory = {
      spec,
      activeMask: scratchActive.slice(),
      fwdMask: scratchFwd.slice(),
      dx: scratchDx.slice(),
      dy: scratchDy.slice(),
      dz: scratchDz.slice(),
      rad: scratchRad.slice(),
    };
    accepted.push(traj);
    for (let ti = 0; ti <= activeEndIdx; ti++) {
      if (traj.fwdMask[ti]) forwardCounts[ti] = forwardCounts[ti]! + 1;
    }
    return spec;
  };

  // Full 360° azimuth sectors around the highway cross-section (0=UL, 1=UR, 2=LL, 3=LR).
  const sectorAnglesDeg: readonly (readonly [number, number])[] = [
    [95, 175],   // upper-left
    [5, 85],     // upper-right
    [185, 265],  // lower-left (widely clear of upper-hemisphere Star & BH)
    [275, 355],  // lower-right (widely clear of upper-hemisphere Star & BH)
  ];

  const trySpawnAtPassTime = (
    passTimeS: number,
    sectorOrder: readonly (0 | 1 | 2 | 3)[],
    peakMinDeg: number,
    peakMaxDeg: number,
    latMinM: number,
    latMaxM: number,
    saltOrd: number,
    mustBeForwardAtIdx: number,
    maxForwardOverlap: number,
  ): BackgroundGalaxySpec | null => {
    const anc = anchorPoseAt(passTimeS);
    const basis = crossBasis(anc.fx, anc.fy, anc.fz);
    const hBase = saltOrd * 193;

    // Pick the valid candidate with maximum forward coverage of under-populated (< 3) timestamps.
    let bestScore = -1;
    let best: { wx: number; wy: number; wz: number; latDist: number; peakDeg: number; salt: number } | null = null;

    for (let si = 0; si < sectorOrder.length; si++) {
      const sec = sectorOrder[si]!;
      const [aLo, aHi] = sectorAnglesDeg[sec]!;
      for (let attempt = 0; attempt < 24; attempt++) {
        const ah = hBase + si * 53 + attempt * 17;
        const azDeg = aLo + rand(gSeed, ah) * (aHi - aLo);
        const azRad = azDeg * DEG;
        const latDist = latMinM + rand(gSeed, ah + 1) * (latMaxM - latMinM);
        const cosA = Math.cos(azRad);
        const sinA = Math.sin(azRad);
        const wx = anc.x + (basis.hx * cosA + basis.vx * sinA) * latDist;
        const wy = anc.y + (basis.hy * cosA + basis.vy * sinA) * latDist;
        const wz = anc.z + (basis.hz * cosA + basis.vz * sinA) * latDist;
        const peakDeg = peakMinDeg + rand(gSeed, ah + 2) * (peakMaxDeg - peakMinDeg);

        const ev = evaluatePoint(wx, wy, wz, latDist, peakDeg, mustBeForwardAtIdx, maxForwardOverlap);
        if (ev && ev.score > bestScore) {
          bestScore = ev.score;
          best = { wx, wy, wz, latDist, peakDeg, salt: ah + 3 };
        }
      }
      // Once the preferred sector achieves high coverage (>= 80% of musicEndIdx), commit without scanning other sectors.
      if (best && bestScore >= musicEndIdx * 3) break;
    }

    if (!best) return null;
    return commitPoint(
      passTimeS,
      best.wx,
      best.wy,
      best.wz,
      best.latDist,
      best.peakDeg,
      best.salt,
      mustBeForwardAtIdx,
      maxForwardOverlap,
    );
  };

  // Permute initial 4 sectors deterministically per world seed.
  const secPerm: (0 | 1 | 2 | 3)[] = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rand(gSeed, 7 + i) * (i + 1));
    const tmp = secPerm[i]!;
    secPerm[i] = secPerm[j]!;
    secPerm[j] = tmp;
  }

  let saltOrd = 0;
  const isShort = totalSpan < 50;

  // Stage 1: Seed 4 staggered deep-space galaxies visible ahead at t = 0:
  // - On normal tracks (50–240 s): G0 passes closely early (~45 s) for dramatic 3D tilt parallax while
  //   G1 (near-end close approach), G2 (mid-deep), and G3 (distant) stay forward-visible -> strictly 3–4 ahead!
  // - On long tracks (> 240 s): G0/G1/G2 pass sequentially along the song while Stage 2 replenishes distant galaxies.
  const initialSlots: readonly { passS: number; latLo: number; latHi: number; pkLo: number; pkHi: number; sec: 0 | 1 | 2 | 3 }[] =
    isShort
      ? [
          { passS: Math.max(24, totalSpan + 24), latLo: 3200, latHi: 3900, pkLo: 7.4, pkHi: 9.0, sec: secPerm[0]! },
          { passS: totalSpan + 85, latLo: 3600, latHi: 4600, pkLo: 6.6, pkHi: 8.2, sec: secPerm[1]! },
          { passS: totalSpan + 170, latLo: 4200, latHi: 5400, pkLo: 6.0, pkHi: 7.6, sec: secPerm[2]! },
          { passS: totalSpan + 290, latLo: 4600, latHi: 6000, pkLo: 5.5, pkHi: 7.0, sec: secPerm[3]! },
        ]
      : totalSpan >= 240
        ? [
            { passS: Math.round(totalSpan * 0.22), latLo: 3200, latHi: 3800, pkLo: 7.5, pkHi: 9.0, sec: secPerm[0]! },
            { passS: totalSpan + 65, latLo: 3400, latHi: 4200, pkLo: 7.2, pkHi: 8.6, sec: secPerm[1]! },
            { passS: totalSpan + 175, latLo: 4000, latHi: 5000, pkLo: 6.4, pkHi: 7.8, sec: secPerm[2]! },
            { passS: totalSpan + 295, latLo: 4600, latHi: 6000, pkLo: 5.8, pkHi: 7.2, sec: secPerm[3]! },
          ]
        : [
            { passS: Math.min(48, totalSpan * 0.42), latLo: 3200, latHi: 3800, pkLo: 7.5, pkHi: 9.1, sec: secPerm[0]! },
            { passS: totalSpan + 95, latLo: 3500, latHi: 4400, pkLo: 6.8, pkHi: 8.4, sec: secPerm[1]! },
            { passS: totalSpan + 185, latLo: 4100, latHi: 5300, pkLo: 6.2, pkHi: 7.6, sec: secPerm[2]! },
            { passS: totalSpan + 310, latLo: 4600, latHi: 6100, pkLo: 5.6, pkHi: 7.0, sec: secPerm[3]! },
          ];

  for (const cfg of initialSlots) {
    const order: (0 | 1 | 2 | 3)[] = [cfg.sec, ...secPerm.filter((s) => s !== cfg.sec)];
    const reqIdx = totalSpan >= 240 && cfg.passS > totalSpan ? musicEndIdx : 0;
    let placed = trySpawnAtPassTime(cfg.passS, order, cfg.pkLo, cfg.pkHi, cfg.latLo, cfg.latHi, saltOrd++, reqIdx, 4);
    if (!placed) {
      placed = trySpawnAtPassTime(cfg.passS + 45, order, 5.5, 8.8, GALAXY_LATERAL_MIN_M, GALAXY_LATERAL_MAX_M, saltOrd++, reqIdx, 4);
    }
    if (!placed) {
      trySpawnAtPassTime(cfg.passS + 110, order, 5.5, 9.0, GALAXY_LATERAL_MIN_M, GALAXY_LATERAL_MAX_M, saltOrd++, reqIdx, 5);
    }
  }

  // Stage 2: Chronological replenishment guaranteeing >= 3 (3–4 nominal) forward-visible stationary galaxies
  // across the entire song without ever despawning or fading out passed galaxies.
  const maxAllowedOverlap = 6;
  for (let ti = 0; ti <= musicEndIdx; ti++) {
    let safety = 0;
    while (forwardCounts[ti]! < 3 && safety < 4) {
      safety++;
      const tCur = ti * sampleStepS;
      const sectorStart = (accepted.length + safety) % 4;
      const order: (0 | 1 | 2 | 3)[] = [
        secPerm[sectorStart]!,
        secPerm[(sectorStart + 1) % 4]!,
        secPerm[(sectorStart + 2) % 4]!,
        secPerm[(sectorStart + 3) % 4]!,
      ];
      // Try staggered offsets (including close-passing and distant-emerging) so long 10-minute tracks
      // always find wide Star/BH-clear pockets in the 3D cross-section without overcrowding earlier ticks.
      const candidateOffsets = totalSpan >= 240 ? [120, 220, 360, 540, 760, 80] : [140, 240, 360, 95];
      let spawned: BackgroundGalaxySpec | null = null;
      for (let maxOv = 4; maxOv <= maxAllowedOverlap; maxOv++) {
        for (const offS of candidateOffsets) {
          const pkLo = offS >= 450 ? 5.5 : 5.8;
          const pkHi = offS >= 450 ? 6.8 : 8.6;
          spawned = trySpawnAtPassTime(
            tCur + offS,
            order,
            pkLo,
            pkHi,
            GALAXY_LATERAL_MIN_M,
            GALAXY_LATERAL_MAX_M,
            saltOrd++,
            ti,
            maxOv,
          );
          if (spawned) break;
        }
        if (spawned) break;
      }
      if (!spawned) {
        // Fallback: anchor ahead along the current live pose F(tCur) so steep curves & long-track tails still frame >= 3 galaxies.
        const basisCur = crossBasis(fx[ti]!, fy[ti]!, fz[ti]!);
        const hBase = saltOrd++ * 193;
        for (const pkDeg of [5.5, 6.4, 7.6, 8.8]) {
          for (const fwdDist of [2200, 3200, 4400, 6200, 8600, 11500, 15000]) {
            for (const latDist of [3200, 3900, 4800, 5800]) {
              for (let si = 0; si < 4 && !spawned; si++) {
                const [aLo, aHi] = sectorAnglesDeg[order[si]!]!;
                for (let k = 0; k < 16 && !spawned; k++) {
                  const azRad = (aLo + ((k + 0.5) / 16) * (aHi - aLo)) * DEG;
                  const wx = px[ti]! + fx[ti]! * fwdDist + (basisCur.hx * Math.cos(azRad) + basisCur.vx * Math.sin(azRad)) * latDist;
                  const wy = py[ti]! + fy[ti]! * fwdDist + (basisCur.hy * Math.cos(azRad) + basisCur.vy * Math.sin(azRad)) * latDist;
                  const wz = pz[ti]! + fz[ti]! * fwdDist + (basisCur.hz * Math.cos(azRad) + basisCur.vz * Math.sin(azRad)) * latDist;
                  spawned = commitPoint(
                    tCur + fwdDist / GALAXY_CRUISE_SPEED_MS,
                    wx,
                    wy,
                    wz,
                    latDist,
                    pkDeg + rand(gSeed, hBase + si * 13 + k) * 0.4,
                    hBase + si * 29 + k * 7,
                    ti,
                    maxAllowedOverlap,
                  );
                }
              }
              if (spawned) break;
            }
            if (spawned) break;
          }
          if (spawned) break;
        }
      }
      if (!spawned) break;
    }
  }

  return accepted.map((a) => a.spec);
}

/** Stateless linear interpolation into a 100 Hz precomputed curve at arbitrary track time t. */
export function sampleCurve(curve: Float32Array, rate: number, t: number): number {
  const n = curve.length;
  if (n === 0) return 0;
  const pos = clamp(t * rate, 0, n - 1);
  const i = Math.floor(pos);
  const j = Math.min(i + 1, n - 1);
  const f = pos - i;
  return curve[i]! * (1 - f) + curve[j]! * f;
}

/** Stateless linear interpolation of the 16-band spectrum envelope at arbitrary track time t. */
export function sampleSpectrumAt(
  analysis: Pick<SolarLoomAnalysis, 'rate' | 'spectrumBands' | 'spectrumEnvelope'>,
  timeS: number,
  out: Float32Array,
): Float32Array {
  const bands = analysis.spectrumBands;
  const env = analysis.spectrumEnvelope;
  if (bands <= 0 || env.length === 0) {
    out.fill(0);
    return out;
  }
  const n = Math.floor(env.length / bands);
  if (n <= 0) {
    out.fill(0);
    return out;
  }
  const pos = clamp(timeS * analysis.rate, 0, n - 1);
  const i = Math.floor(pos);
  const j = Math.min(i + 1, n - 1);
  const f = pos - i;
  const oneMinusF = 1 - f;
  const iOff = i * bands;
  const jOff = j * bands;
  const count = Math.min(bands, out.length);
  for (let b = 0; b < count; b++) {
    out[b] = env[iOff + b]! * oneMinusF + env[jOff + b]! * f;
  }
  for (let b = count; b < out.length; b++) out[b] = 0;
  return out;
}

function buildSpectrumEnvelope(
  timeline: Timeline,
  n: number,
  rate: number,
  musicEndS: number,
  isSilent: boolean,
): Float32Array {
  const bands = SOLAR_LOOM_SPECTRUM_BANDS;
  const out = new Float32Array(n * bands);
  if (isSilent || n <= 0) return out;

  const { energy, bass, mid, high, flux } = timeline.data.tracks;
  const spec = timeline.data.spectrum;
  const useDirectSpec = Boolean(spec && spec.bands === bands && spec.rate === rate && spec.data.length >= n * bands);
  const useEvalSpec = Boolean(spec && !useDirectSpec && spec.bands > 0 && spec.data.length > 0);
  const evalScratch = useEvalSpec ? new Float32Array(bands) : null;

  // Fallback synthesis weights when TimelineData.spectrum is absent (synthetic test timelines).
  const wBass = new Float64Array(bands);
  const wMid = new Float64Array(bands);
  const wHigh = new Float64Array(bands);
  const wSum = new Float64Array(bands);
  const uBand = new Float64Array(bands);
  for (let b = 0; b < bands; b++) {
    const u = b / Math.max(1, bands - 1);
    uBand[b] = u;
    const wb = Math.exp(-Math.pow(u / 0.28, 2));
    const wm = Math.exp(-Math.pow((u - 0.50) / 0.26, 2));
    const wh = Math.exp(-Math.pow((1 - u) / 0.28, 2));
    wBass[b] = wb;
    wMid[b] = wm;
    wHigh[b] = wh;
    wSum[b] = Math.max(1e-6, wb + wm + wh);
  }

  // Pass 1: Extract raw per-band values into `out` and per-frame spectral peaks for slow local-context normalization.
  const rawPeak = new Float64Array(n);
  let activeCount = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const e = energy[i]!;
    const fOff = i * bands;
    if (useEvalSpec && evalScratch) {
      timeline.evaluateSpectrum(t, evalScratch);
    }

    let framePeak = 0;
    for (let b = 0; b < bands; b++) {
      let raw: number;
      if (useDirectSpec) {
        raw = spec!.data[fOff + b]!;
      } else if (evalScratch) {
        raw = evalScratch[b]!;
      } else {
        const baseMix = (wBass[b]! * bass[i]! + wMid[b]! * mid[i]! + wHigh[b]! * high[i]!) / wSum[b]!;
        raw = baseMix * (0.72 + 0.28 * e) + 0.14 * flux[i]! * (0.3 + 0.7 * uBand[b]!);
      }
      const clamped = clamp(raw, 0, 1);
      out[fOff + b] = clamped;
      if (clamped > framePeak) framePeak = clamped;
    }
    rawPeak[i] = framePeak;
    if (e > SILENCE_LEVEL) activeCount++;
  }

  const localCtx = blur2(rawPeak, 7.0, rate);
  let globalRef = 0;
  if (activeCount > 0) {
    const activePeaks = new Float64Array(activeCount);
    for (let i = 0, w = 0; i < n; i++) {
      if (energy[i]! > SILENCE_LEVEL) activePeaks[w++] = rawPeak[i]!;
    }
    globalRef = quantile(activePeaks, 0.92);
  }

  // Pass 2: Bounded adaptive local-context gain + perceptual log compression + causal attack/decay ballistics.
  const alphaAttack = 1 - Math.exp(-1 / (SPECTRUM_ATTACK_TAU_S * rate));
  const alphaDecay = 1 - Math.exp(-1 / (SPECTRUM_DECAY_TAU_S * rate));
  const env = new Float64Array(bands);
  const endTaperLo = Math.max(0, musicEndS - 0.8);
  const endTaperHi = musicEndS + 1.2;
  const logDenom = Math.log1p(3.5);

  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const e = energy[i]!;
    const silenceGate = smoothstep(SILENCE_LEVEL * 0.6, SILENCE_LEVEL * 4.5, e);
    const endTaper = 1 - smoothstep(endTaperLo, endTaperHi, t);
    const gate = silenceGate * endTaper;
    const contextGain = globalRef > 1e-6
      ? clamp((0.52 * globalRef) / Math.max(localCtx[i]!, 0.08 * globalRef), 1.0, 1.65)
      : 1.0;
    const fOff = i * bands;

    for (let b = 0; b < bands; b++) {
      const boosted = clamp(out[fOff + b]! * contextGain, 0, 1);
      const perceptual = Math.log1p(3.5 * boosted) / logDenom;
      const target = perceptual * gate;
      const alpha = target >= env[b]! ? alphaAttack : alphaDecay;
      const next = env[b]! + (target - env[b]!) * alpha;
      env[b] = next;
      out[fOff + b] = clamp(next, 0, 1);
    }
  }
  return out;
}

function buildSmoothSolarLoomArcs(
  detail: Float64Array,
  energy: ArrayLike<number>,
  rate: number,
  musicEndS: number,
): { valley: Float32Array; buildup: Float32Array } {
  const n = detail.length;
  const valley = new Float32Array(n);
  const buildup = new Float32Array(n);
  if (n < 2 || rate <= 0) return { valley, buildup };

  const context = blur2(detail, 7.0, rate);
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i]! + detail[i]!;
  const leadWin = Math.max(1, Math.round(0.6 * rate));
  const trailWin = Math.max(1, Math.round(3.5 * rate));

  const endLo = Math.max(0, musicEndS - 1.5);
  const endHi = musicEndS + 1.0;
  const rawValley = new Float64Array(n);
  const rawBuildup = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const e = energy[i] ?? 0;
    const silenceGate = smoothstep(SILENCE_LEVEL * 0.6, SILENCE_LEVEL * 4.5, e);
    const endTaper = 1 - smoothstep(endLo, endHi, i / rate);
    const gate = silenceGate * endTaper;
    if (gate <= 0) continue;

    const d = detail[i]!;
    const drop = context[i]! - d;
    rawValley[i] = smoothstep(0.08, 0.28, drop) * smoothstep(0.65, 0.2, d) * gate;

    const leadHi = Math.min(n - 1, i + leadWin);
    const leadMean = (prefix[leadHi + 1]! - prefix[i]!) / (leadHi - i + 1);
    const trailLo = Math.max(0, i - trailWin);
    const trailMean = (prefix[i + 1]! - prefix[trailLo]!) / (i - trailLo + 1);
    const rise = leadMean - trailMean;
    rawBuildup[i] = smoothstep(0.08, 0.28, rise) * smoothstep(0.2, 0.65, d) * gate;
  }

  const smoothValley = blur2(rawValley, 0.25, rate);
  const smoothBuildup = blur2(rawBuildup, 0.25, rate);
  for (let i = 0; i < n; i++) {
    valley[i] = clamp(smoothValley[i]!, 0, 1);
    buildup[i] = clamp(smoothBuildup[i]!, 0, 1);
  }
  return { valley, buildup };
}

/** Stateless nearest-frame lookup into the deterministic climax hero-focus budget at track time t. */
export function sampleClimaxFocus(analysis: SolarLoomAnalysis, timeS: number): ClimaxFocusCode {
  const curve = analysis.climaxFocus;
  const n = curve.length;
  if (n === 0) return CLIMAX_FOCUS.none;
  const idx = clamp(Math.round(timeS * analysis.rate), 0, n - 1);
  return curve[idx]! as ClimaxFocusCode;
}

/** Stateless nearest-frame lookup into the deterministic exclusive corridor-zone timeline at track time t. */
export function sampleCorridorZone(analysis: SolarLoomAnalysis, timeS: number): CorridorZoneCode {
  const curve = analysis.corridorZone;
  const n = curve.length;
  if (n === 0) return CORRIDOR_ZONE.open;
  const idx = clamp(Math.round(timeS * analysis.rate), 0, n - 1);
  return curve[idx]! as CorridorZoneCode;
}

/** Computes or retrieves memoized whole-track pre-analysis for The Solar Loom v12. */
export function analyzeSolarLoom(
  timeline: Timeline,
  worldSeed: Seed,
): SolarLoomAnalysis {
  let bySeed = cache.get(timeline);
  const key = seedKey(worldSeed);
  const existing = bySeed?.get(key);
  if (existing) return existing;

  const rate = timeline.data.rate;
  const durationS = timeline.durationS;
  const musicEndS = timeline.musicEndS;
  const energy = timeline.data.tracks.energy;
  const bass = timeline.data.tracks.bass;
  const high = timeline.data.tracks.high;
  const flux = timeline.data.tracks.flux;
  const n = energy.length;

  const rawIntensity = new Float64Array(n);
  const rawEnergy = new Float64Array(n);
  let maxEnergy = 0;
  let activeCount = 0;
  for (let i = 0; i < n; i++) {
    const e = energy[i]!;
    const fl = flux[i]!;
    rawEnergy[i] = e;
    rawIntensity[i] = 0.65 * e + 0.35 * fl;
    if (e > maxEnergy) maxEnergy = e;
    if (e > SILENCE_LEVEL) activeCount++;
  }

  const providedPeakRms = timeline.data.peakEnergyRms;
  const spectralCentroidHz = timeline.data.spectralCentroidHz ?? DEFAULT_FALLBACK_CENTROID_HZ;
  const sectionBlurred = blur2(rawIntensity, 1.5, rate);
  const sectionNormResult = meanCenteredNormalize(sectionBlurred, energy, SILENCE_LEVEL, { minSpread: 0.025 });
  const isSilent =
    n < 2 ||
    maxEnergy <= SILENCE_LEVEL ||
    activeCount < 2 ||
    sectionNormResult.isSilent ||
    (providedPeakRms !== undefined && providedPeakRms <= 1e-9);

  if (isSilent) {
    const galaxySpinPhase = new Float32Array(n);
    for (let i = 1; i < n; i++) {
      galaxySpinPhase[i] = galaxySpinPhase[i - 1]! + GALAXY_SPIN_OMEGA_MIN / rate;
    }
    const empty: SolarLoomAnalysis = {
      rate,
      durationS,
      musicEndS,
      isSilent: true,
      isCalmEnding: true,
      introClearS: durationS + 10,
      introPhysicalStartS: durationS + 10,
      peakEnergyRms: 0,
      spectralCentroidHz,
      intensityCeiling: 0,
      percussiveIndex: 0,
      macroEvents: [],
      nebulaRift: null,
      section: new Float32Array(n),
      mood: new Float32Array(n),
      valley: new Float32Array(n),
      buildup: new Float32Array(n),
      musicalPace: new Float32Array(n),
      starHeat: new Float32Array(n),
      fluxEnvelope: new Float32Array(n),
      climaxWeight: new Float32Array(n),
      canyonWeight: new Float32Array(n),
      climaxFocus: new Uint8Array(n),
      corridorZone: new Uint8Array(n),
      corridorZoneSpans: [],
      beats: detectSolarLoomBeats(timeline),
      bassBeats: detectSolarLoomBassBeats(timeline),
      galaxies: buildStationaryGalaxySchedule(worldSeed, durationS, musicEndS, null, null, null),
      galaxySpinPhase,
      climaxSpans: [],
      rollEvents: [],
      spectrumBands: SOLAR_LOOM_SPECTRUM_BANDS,
      spectrumEnvelope: new Float32Array(n * SOLAR_LOOM_SPECTRUM_BANDS),
      starCoronaEnvelope: new Float32Array(n),
      starProminenceEnvelope: new Float32Array(n),
    };
    if (!bySeed) {
      bySeed = new Map();
      cache.set(timeline, bySeed);
    }
    bySeed.set(key, empty);
    return empty;
  }

  // Active-frame arrays for acoustic descriptors (M11, R12).
  const activeEnergy = new Float64Array(activeCount);
  const activeFlux = new Float64Array(activeCount);
  const activeBass = new Float64Array(activeCount);
  let sumActiveEnergy = 0;
  let sumActiveFlux = 0;
  let sumActiveHigh = 0;
  for (let i = 0, w = 0; i < n; i++) {
    if (energy[i]! > SILENCE_LEVEL) {
      const e = energy[i]!;
      const fl = flux[i]!;
      activeEnergy[w] = e;
      activeFlux[w] = fl;
      activeBass[w] = bass[i]!;
      sumActiveEnergy += e;
      sumActiveFlux += fl;
      sumActiveHigh += high[i]!;
      w++;
    }
  }
  const meanActiveEnergy = sumActiveEnergy / activeCount;
  const meanActiveFlux = sumActiveFlux / activeCount;
  const meanActiveHigh = sumActiveHigh / activeCount;
  const percussiveIndex = clamp(
    quantile(activeFlux, 0.90) / (quantile(activeEnergy, 0.50) + 0.15),
    0,
    1,
  );

  // M1 (section), M2 (mood), M3 (valley), M4 (buildup) with smooth silence & ending gating.
  const sectionNorm64 = sectionNormResult.normalized;
  const moodBlurred = blur2(rawEnergy, 12.0, rate);
  const moodNorm64 = meanCenteredNormalize(moodBlurred, energy, SILENCE_LEVEL, { minSpread: 0.025 }).normalized;
  const { valley, buildup } = buildSmoothSolarLoomArcs(sectionNorm64, energy, rate, musicEndS);

  // M13: Calm vs. intense ending (mean section in final 10 s before musicEndS < 0.42; scaled on <25 s tracks).
  const musicEndFrame = Math.min(n - 1, Math.max(0, Math.round(musicEndS * rate)));
  const calmWindowS = musicEndS < 25 ? Math.min(4.0, musicEndS * 0.25) : CALM_ENDING_WINDOW_S;
  const tailStartFrame = Math.max(0, Math.floor((musicEndS - calmWindowS) * rate));
  let tailSum = 0;
  let tailCount = 0;
  for (let i = tailStartFrame; i <= musicEndFrame; i++) {
    tailSum += sectionNorm64[i]!;
    tailCount++;
  }
  const tailMean = tailCount > 0 ? tailSum / tailCount : 0.5;
  const isCalmEnding = tailMean < CALM_ENDING_THRESHOLD;

  // M5: Exclusive climax spans (top 18%, excluding calm ending tail).
  const climaxEndFrame = isCalmEnding && musicEndS > calmWindowS + 4.0 ? tailStartFrame : musicEndFrame;
  const climaxSpans = selectClimaxSpans(sectionNorm64, energy, SILENCE_LEVEL, rate, {
    share: 0.18,
    minSpanS: MIN_CLIMAX_SPAN_S,
    minGapS: 2.0,
    startFrame: 0,
    endFrame: climaxEndFrame,
  });

  // Smooth climax envelope for plasma lightning, central spine streamlining, and shutter motion-blur boost.
  const climaxMask = new Float64Array(n);
  for (const span of climaxSpans) {
    const i0 = clamp(Math.floor(span.t0 * rate), 0, n - 1);
    const i1 = clamp(Math.ceil(span.t1 * rate), 0, n - 1);
    for (let i = i0; i <= i1; i++) climaxMask[i] = 1;
  }
  const climaxBlurred = blur2(climaxMask, 1.2, rate);
  const climaxWeight = new Float32Array(n);
  const climaxTaperLo = Math.max(0, musicEndS - 0.5);
  const climaxTaperHi = musicEndS + 1.5;
  for (let i = 0; i < n; i++) {
    const endTaper = 1 - smoothstep(climaxTaperLo, climaxTaperHi, i / rate);
    climaxWeight[i] = clamp(climaxBlurred[i]! * endTaper, 0, 1);
  }

  // Detect scenario-isolated beat grids ahead of roll scheduling so corkscrew bursts & breathers align to phrasing.
  const beats = detectSolarLoomBeats(timeline);
  const bassBeats = detectSolarLoomBassBeats(timeline);

  // v12 (FR-006): Hybrid deterministic 100 Hz musicalPace combining global tempo (BPM * confidence),
  // high-passed transient + rhythmic onset cadence (centered 2.0 s window), track-relative active energy gate,
  // and musical structure (so beatless flat-flux tracks don't inflate cadence).
  const tempoRaw =
    beats.bpm > 0
      ? 0.86 * smoothstep(65, 125, beats.bpm) + 0.14 * smoothstep(120, 175, beats.bpm)
      : 0;
  const tempoConf = beats.bpm > 0 ? smoothstep(0.08, 0.28, beats.confidence) : 0;
  const fluxMean = blur2(Float64Array.from(flux), 0.25, rate);
  const rawOnset = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (i >= musicEndFrame) continue;
    const bRise = i > 0 ? Math.max(0, bass[i]! - bass[i - 1]!) : 0;
    const hRise = i > 0 ? Math.max(0, high[i]! - high[i - 1]!) : 0;
    const fluxTransient = Math.max(0, flux[i]! - fluxMean[i]!);
    rawOnset[i] = fluxTransient * 2.2 + 1.2 * bRise + 0.6 * hRise + 0.18 * flux[i]!;
  }
  const localOnset = blur2(rawOnset, 1.0, rate);
  const q90ActiveEnergy = Math.max(quantile(activeEnergy, 0.90), 0.08);
  const maxPaceCeiling =
    beats.bpm > 0 && beats.confidence >= 0.25 ? 0.94 + 0.06 * tempoRaw : 0.98;
  const rawPace = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (i >= musicEndFrame) continue;
    const sec = clamp(sectionNorm64[i]!, 0, 1);
    const val = clamp(valley[i]!, 0, 1);
    const bui = clamp(buildup[i]!, 0, 1);
    const cw = clamp(climaxWeight[i]!, 0, 1);
    const cadence = smoothstep(0.025, 0.26, localOnset[i]!);
    const rawEnergyNorm = energy[i]! / q90ActiveEnergy;
    const activityGate = smoothstep(0.08, 0.30, 0.72 * rawEnergyNorm + 0.28 * sec) * (1 - 0.75 * val);
    const tempoWeight =
      cadence * 0.65 * (1 - tempoConf) +
      Math.max(tempoRaw, 0.45 * cadence + 0.55 * tempoRaw) * tempoConf;
    const activeBasePace = clamp(0.54 * tempoWeight + 0.34 * sec + 0.14 * cadence, 0, 1);
    const surgedPace = clamp(activeBasePace + 0.36 * cw + 0.12 * bui, 0, maxPaceCeiling);
    rawPace[i] = surgedPace * activityGate;
  }
  const paceBlurred = blur2(rawPace, 0.55, rate);
  const musicalPace = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    musicalPace[i] = i >= musicEndFrame ? 0 : clamp(paceBlurred[i]!, 0, 1);
  }
  const useBeatSnap = beats.beats.length > 0 && beats.confidence >= SOLAR_LOOM_BEATS.minConfidence;
  const snapToBeat = (targetT: number, minT: number, maxT: number): number => {
    if (!useBeatSnap || maxT < minT) return clamp(targetT, minT, maxT);
    let bestT = clamp(targetT, minT, maxT);
    let bestErr = 0.6;
    for (let i = 0; i < beats.beats.length; i++) {
      const bt = beats.beats[i]!;
      if (bt < minT || bt > maxT) continue;
      const err = Math.abs(bt - targetT);
      if (err < bestErr) {
        bestErr = err;
        bestT = bt;
      }
    }
    return bestT;
  };

  // R3 (v9): Phrased corkscrew-360 cadence (1–2 rev bursts separated by 8–12 s dramatic ±35°–50° banking breathers).
  const rollSeed = deriveSeed(worldSeed, 'path-roll');
  const rollEvents: RollEvent[] = [];
  const pushCappedBank = (b0: number, b1: number, sign: 1 | -1, peakSection: number, minDeg: number, maxDeg: number) => {
    const bDur = b1 - b0;
    if (bDur < 1.5) return;
    const desiredDeg = minDeg + (maxDeg - minDeg) * clamp(peakSection, 0, 1);
    const maxDegVel = (57 * bDur) / Math.PI;
    const maxDegAcc = (57 * bDur * bDur) / (2 * Math.PI * Math.PI);
    const peakRad = Math.min(desiredDeg, maxDegVel, maxDegAcc) * DEG;
    rollEvents.push({ t0: b0, t1: b1, kind: 'bank', sign, magnitude: peakRad });
  };

  for (let idx = 0; idx < climaxSpans.length; idx++) {
    const span = climaxSpans[idx]!;
    const t0 = Math.max(0, span.t0);
    const t1 = Math.min(span.t1, musicEndS);
    const dur = t1 - t0;
    if (dur < MIN_CLIMAX_SPAN_S) continue;

    const f0 = clamp(Math.floor(t0 * rate), 0, n - 1);
    const f1 = clamp(Math.ceil(t1 * rate), 0, n - 1);
    let peakSection = 0;
    for (let i = f0; i <= f1; i++) {
      if (sectionNorm64[i]! > peakSection) peakSection = sectionNorm64[i]!;
    }

    let curSign: 1 | -1 = rand(rollSeed, idx) < 0.5 ? 1 : -1;
    if (dur < CORKSCREW_MIN_DURATION_S) {
      pushCappedBank(t0, t1, curSign, peakSection, 35, 55);
    } else if (dur <= 18.5) {
      const revolutions = dur >= 16.0 && peakSection >= 0.90 ? CORKSCREW_MAX_REVOLUTIONS : 1;
      rollEvents.push({ t0, t1, kind: 'corkscrew-360', sign: curSign, magnitude: revolutions });
    } else {
      // Extended climax (> 18.5 s): break into 1–2 rev bursts interleaved with 8–12 s dramatic ±35°–50° banking breathers.
      let cur = t0;
      let burstIdx = 0;
      const bankPad = 0.25;
      while (cur + CORKSCREW_MIN_DURATION_S <= t1 + 1e-4) {
        const rem = t1 - cur;
        const allowDouble =
          burstIdx === 0 &&
          peakSection >= 0.95 &&
          rem >= 2 * CORKSCREW_MIN_DURATION_S + CORKSCREW_BREATHER_MIN_S + CORKSCREW_MIN_DURATION_S;
        const revs = allowDouble ? CORKSCREW_MAX_REVOLUTIONS : 1;
        const minBurstDur = CORKSCREW_MIN_DURATION_S * revs;
        const nomBurstDur = revs === 2 ? 16.5 : 9.0;

        let burstEnd: number;
        if (rem - minBurstDur < CORKSCREW_BREATHER_MIN_S + CORKSCREW_MIN_DURATION_S) {
          // Cannot fit a full breather + another corkscrew after this burst.
          if (rem <= 18.5 && rem >= minBurstDur) {
            // If remaining after nominal burst leaves a nice 4+ s tail, cap burst and finish with a dramatic bank.
            const maxFinishBurst = revs === 2 ? 17.5 : 10.5;
            if (rem > maxFinishBurst + 4.0) {
              burstEnd = snapToBeat(cur + nomBurstDur, cur + minBurstDur, Math.min(t1 - 4.0, cur + maxFinishBurst));
            } else {
              burstEnd = t1;
            }
          } else {
            burstEnd = snapToBeat(cur + nomBurstDur, cur + minBurstDur, cur + Math.min(10.5, rem - 4.0));
          }
        } else {
          const maxAllowedEnd = t1 - (CORKSCREW_BREATHER_MIN_S + CORKSCREW_MIN_DURATION_S);
          burstEnd = snapToBeat(
            cur + nomBurstDur,
            cur + minBurstDur,
            Math.min(maxAllowedEnd, cur + (revs === 2 ? 17.5 : 10.5)),
          );
        }

        rollEvents.push({
          t0: cur,
          t1: burstEnd,
          kind: 'corkscrew-360',
          sign: curSign,
          magnitude: revs,
        });
        curSign = curSign === 1 ? -1 : 1;
        burstIdx++;

        const afterRem = t1 - burstEnd;
        if (afterRem < 2.5) break;

        if (afterRem >= CORKSCREW_BREATHER_MIN_S + CORKSCREW_MIN_DURATION_S) {
          const idealBreather = clamp(afterRem - 9.0, CORKSCREW_BREATHER_MIN_S, CORKSCREW_BREATHER_MAX_S);
          const maxNextStart = t1 - CORKSCREW_MIN_DURATION_S;
          const nextStart = snapToBeat(
            burstEnd + idealBreather,
            burstEnd + CORKSCREW_BREATHER_MIN_S,
            Math.min(maxNextStart, burstEnd + CORKSCREW_BREATHER_MAX_S),
          );
          pushCappedBank(burstEnd + bankPad, nextStart - bankPad, curSign, peakSection, 35, 50);
          cur = nextStart;
        } else {
          const bankEnd = Math.min(t1, burstEnd + CORKSCREW_BREATHER_MAX_S);
          pushCappedBank(burstEnd + bankPad, bankEnd, curSign, peakSection, 35, 50);
          break;
        }
      }
    }
  }

  // v12 (FR-005): Contrast-aware loudness normalization: normal/loud tracks (>= 0.20 RMS) and dynamic
  // contrasting tracks at quieter mastering levels (peakEnergyRms >= 0.11 with activeSpread >= 0.32)
  // reach Crimson climax ceilings [0.88, 1.0], while flat ambient tracks (<= 0.14 RMS) remain < 0.62.
  const peakEnergyRms = providedPeakRms ?? DEFAULT_FALLBACK_PEAK_RMS;
  const loudnessCeiling = smoothstep(0.06, 0.20, peakEnergyRms) * (0.88 + 0.12 * percussiveIndex);
  const contrastSupport = smoothstep(0.05, 0.11, peakEnergyRms);
  const contrastFactor = smoothstep(0.14, 0.32, sectionNormResult.activeSpread);
  const contrastCeiling = contrastSupport * contrastFactor * (0.90 + 0.10 * percussiveIndex);
  const intensityCeiling = clamp(
    Math.max(loudnessCeiling, contrastCeiling),
    0.18,
    1.0,
  );
  const centroidWarmth = clamp((2200 - spectralCentroidHz) / 1400, -0.08, 0.08);
  const rawHeat = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const sec = sectionNorm64[i]!;
    const warmSupport = smoothstep(0.14, 0.35, sec);
    const mediumPaceBoost =
      0.13 *
      smoothstep(0.38, 0.52, musicalPace[i]!) *
      smoothstep(0.06, 0.14, sec) *
      (1 - smoothstep(0.22, 0.42, sec)) *
      (1 - valley[i]!);
    const localHeat = clamp(
      0.48 * sec +
        0.14 * moodNorm64[i]! +
        0.22 * musicalPace[i]! +
        0.26 * climaxMask[i]! -
        0.36 * valley[i]! +
        (0.02 + centroidWarmth) * warmSupport +
        mediumPaceBoost,
      0,
      1,
    );
    rawHeat[i] = localHeat * intensityCeiling;
  }
  // Precomputed stateless 100 Hz asymmetric exponential attack/release (v12 FR-005):
  // responsive energetic warm-up (τ_rise = 0.95 s) paired with balanced cooling (τ_fall = 1.65 s) + 0.35 s blur2.
  const alphaRise = 1 - Math.exp(-1 / (STAR_HEAT_RISE_TAU_S * rate));
  const alphaFall = 1 - Math.exp(-1 / (STAR_HEAT_FALL_TAU_S * rate));
  const emaHeat = new Float64Array(n);
  emaHeat[0] = rawHeat[0]!;
  for (let i = 1; i < n; i++) {
    const prev = emaHeat[i - 1]!;
    const target = rawHeat[i]!;
    const alpha = target >= prev ? alphaRise : alphaFall;
    emaHeat[i] = prev + (target - prev) * alpha;
  }
  const smoothedHeat = blur2(emaHeat, 0.35, rate);
  const starHeat = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    starHeat[i] = clamp(smoothedHeat[i]!, 0, intensityCeiling);
  }
  // FR-010 (v11/v14): Stateless calm-ending cool-down ramp so calm-ending tracks return smoothly to Cool Blue
  // (starHeat <= 0.14) cleanly by musicEndS - 1.5 s (scaled gracefully for shorter tracks >= 6 s) through the epilogue.
  if (isCalmEnding && musicEndS >= 6) {
    const coolSpan = musicEndS >= 18 ? 9.5 : Math.max(2.0, musicEndS * 0.38);
    const coolEndS = Math.max(2.5, musicEndS - (musicEndS >= 18 ? 1.5 : 0.8));
    const coolStartS = Math.max(0, coolEndS - coolSpan);
    const fCool0 = clamp(Math.floor(coolStartS * rate), 0, n - 1);
    for (let i = fCool0; i < n; i++) {
      const t = i / rate;
      const w = smoothstep(coolStartS, coolEndS, t);
      const targetCool = Math.min(starHeat[i]!, 0.08);
      starHeat[i] = starHeat[i]! * (1 - w) + targetCool * w;
    }
  }

  // Smooth, silence-gated, ending-damped solar corona & prominence envelopes settling cleanly to 0 by musicEndS + 2.5 s.
  const mid = timeline.data.tracks.mid;
  const rawCorona = new Float64Array(n);
  const rawProminence = new Float64Array(n);
  const solarEndLo = Math.max(0, musicEndS - 1.5);
  const coronaEndHi = musicEndS + 1.5;
  const promEndHi = musicEndS + 1.35;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const silenceGate = smoothstep(SILENCE_LEVEL * 0.6, SILENCE_LEVEL * 4.5, energy[i]!);
    const dampC = 1 - smoothstep(solarEndLo, coronaEndHi, t);
    const dampP = 1 - smoothstep(solarEndLo, promEndHi, t);
    rawCorona[i] = sigmoidResponse(bass[i]!, 4.2) * silenceGate * dampC;
    rawProminence[i] = (0.12 + 0.78 * sigmoidResponse(mid[i]!, 3.8)) * (0.55 + 0.45 * sectionNorm64[i]!) * silenceGate * dampP;
  }
  const coronaBlurred = blur2(rawCorona, 0.45, rate);
  const promBlurred = blur2(rawProminence, 0.55, rate);
  const starCoronaEnvelope = new Float32Array(n);
  const starProminenceEnvelope = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    starCoronaEnvelope[i] = clamp(coronaBlurred[i]!, 0, 1);
    starProminenceEnvelope[i] = clamp(promBlurred[i]!, 0, 1);
  }

  // M9 / R8: Precomputed stateless causal decay envelope over flux (τ = 0.15 s).
  const fluxEnvelope = new Float32Array(n);
  const decay = Math.exp(-1 / (FLUX_DECAY_TAU_S * rate));
  let envVal = 0;
  for (let i = 0; i < n; i++) {
    envVal = Math.max(flux[i]!, envVal * decay);
    fluxEnvelope[i] = clamp(envVal, 0, 1);
  }

  // Copy section and mood into Float32Arrays.
  const section = new Float32Array(n);
  const mood = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    section[i] = clamp(sectionNorm64[i]!, 0, 1);
    mood[i] = clamp(moodNorm64[i]!, 0, 1);
  }

  const introClearS =
    musicEndS >= 50 ? INTRO_VISIBLE_QUIET_S : Math.min(14.0, musicEndS * 0.30);
  // FR-008 (v11/v12): Anchor introPhysicalStartS by horizon lead (+720 m ahead of introClearS) using unified musicalPace speed.
  let introPhysicalStartS: number;
  if (musicEndS >= 50) {
    const lnMinMs = Math.log(60 / 3.6);
    const lnMaxMs = Math.log(240 / 3.6);
    const fStart = clamp(Math.round(introClearS * rate), 0, n - 1);
    const maxPhysCap = Math.min(musicEndS * 0.45, introClearS + 40.0);
    const minPhysFloor = Math.min(maxPhysCap, introClearS + 10.8);
    const fMax = clamp(Math.ceil(maxPhysCap * rate), fStart, n - 1);
    let accDist = 0;
    let tHorizon = maxPhysCap;
    for (let i = fStart; i < fMax; i++) {
      const vMs = Math.exp(lnMinMs + (lnMaxMs - lnMinMs) * musicalPace[i]!);
      accDist += vMs / rate;
      if (accDist >= 720.0) {
        tHorizon = (i + 1) / rate;
        break;
      }
    }
    introPhysicalStartS = clamp(tHorizon, minPhysFloor, maxPhysCap);
  } else {
    introPhysicalStartS = Math.min(musicEndS * 0.45, introClearS + 6.0);
  }

  // Pure quantized musical landmark selection (Relativistic Black Hole on non-comet subset vs empty macroEvents, plus optional nebulaRift backdrop).
  const { macroEvents, nebulaRift } = selectMacroEvents({
    worldSeed,
    rate,
    musicEndS,
    introClearS,
    percussiveIndex,
    meanActiveEnergy,
    meanActiveFlux,
    meanActiveHigh,
    activeEnergy,
    activeBass,
    section,
    valley,
    buildup,
    climaxSpans,
  });

  // Smooth nebula canyon density curve: strongest in golden/harmonic stretches and amplified when nebulaRift is active.
  const hasRift = nebulaRift !== null;
  const rawCanyon = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (i >= musicEndFrame) continue;
    const h = starHeat[i]!;
    const goldenBand = smoothstep(0.20, 0.34, h) * (1 - 0.55 * smoothstep(0.62, 0.84, h));
    const baseGain = hasRift ? 0.55 + 0.45 * goldenBand : 0.65 * goldenBand * (1 - 0.5 * climaxWeight[i]!);
    rawCanyon[i] = clamp(baseGain * (1 - 0.35 * valley[i]!), 0, 1);
  }
  const canyonBlurred = blur2(rawCanyon, 1.5, rate);
  const canyonWeight = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    canyonWeight[i] = clamp(canyonBlurred[i]!, 0, 1);
  }

  // Climax-only hero budgeting: calm/moderate passages stay CLIMAX_FOCUS.none; intense stretches
  // highlight at most two complementary hero groups rather than stacking every element at once.
  const climaxFocus = new Uint8Array(n);
  const bhEvent = macroEvents.find((e) => e.kind === 'kerr-black-hole');
  const astEvent = macroEvents.find((e) => e.kind === 'asteroid-belt');

  // FR-010 (v11): Coordinate rollEvents around Black Hole peak framing so zero corkscrew-360 burst overlaps
  // [bhEvent.anchorTimeS - 5.5, bhEvent.anchorTimeS + 5.5], replacing overlaps with dramatic ±35°–50° bank breathers.
  if (bhEvent) {
    const bhClearLo = Math.max(0, bhEvent.anchorTimeS - 5.5);
    const bhClearHi = Math.min(musicEndS, bhEvent.anchorTimeS + 5.5);
    const coordinated: RollEvent[] = [];
    const padS = 0.25;
    const emitCappedBankInto = (
      dst: RollEvent[],
      b0: number,
      b1: number,
      sign: 1 | -1,
      minDeg: number,
      maxDeg: number,
    ): void => {
      const bDur = b1 - b0;
      if (bDur < 1.5) return;
      const f0 = clamp(Math.floor(b0 * rate), 0, n - 1);
      const f1 = clamp(Math.ceil(b1 * rate), f0, n - 1);
      let pk = 0;
      for (let i = f0; i <= f1; i++) {
        if (sectionNorm64[i]! > pk) pk = sectionNorm64[i]!;
      }
      const desiredDeg = minDeg + (maxDeg - minDeg) * clamp(pk, 0, 1);
      const maxDegVel = (57 * bDur) / Math.PI;
      const maxDegAcc = (57 * bDur * bDur) / (2 * Math.PI * Math.PI);
      const peakRad = Math.min(desiredDeg, maxDegVel, maxDegAcc) * DEG;
      dst.push({ t0: b0, t1: b1, kind: 'bank', sign, magnitude: peakRad });
    };

    for (let i = 0; i < rollEvents.length; i++) {
      const ev = rollEvents[i]!;
      if (ev.kind !== 'corkscrew-360' || ev.t1 <= bhClearLo || ev.t0 >= bhClearHi) {
        coordinated.push(ev);
        continue;
      }
      // Left non-overlapping slice before bhClearLo
      const leftEnd = bhClearLo - padS;
      if (leftEnd - ev.t0 >= CORKSCREW_MIN_DURATION_S) {
        const revs = Math.min(ev.magnitude, Math.max(1, Math.floor((leftEnd - ev.t0) / CORKSCREW_MIN_DURATION_S)));
        coordinated.push({ t0: ev.t0, t1: leftEnd, kind: 'corkscrew-360', sign: ev.sign, magnitude: revs });
      } else if (leftEnd - ev.t0 >= 2.0) {
        emitCappedBankInto(coordinated, ev.t0, leftEnd, ev.sign, 35, 48);
      }

      // Dramatic ±35°–50° banking breather across the overlapping Black Hole peak window
      const midStart = Math.max(ev.t0, bhClearLo);
      const midEnd = Math.min(ev.t1, bhClearHi);
      emitCappedBankInto(coordinated, midStart, midEnd, ev.sign, 35, 50);

      // Right non-overlapping slice after bhClearHi
      const rightStart = bhClearHi + padS;
      if (ev.t1 - rightStart >= CORKSCREW_MIN_DURATION_S) {
        const revs = Math.min(ev.magnitude, Math.max(1, Math.floor((ev.t1 - rightStart) / CORKSCREW_MIN_DURATION_S)));
        const nextSign: 1 | -1 = ev.sign === 1 ? -1 : 1;
        coordinated.push({ t0: rightStart, t1: ev.t1, kind: 'corkscrew-360', sign: nextSign, magnitude: revs });
      } else if (ev.t1 - rightStart >= 2.0) {
        const nextSign: 1 | -1 = ev.sign === 1 ? -1 : 1;
        emitCappedBankInto(coordinated, rightStart, ev.t1, nextSign, 35, 48);
      }
    }
    coordinated.sort((a, b) => a.t0 - b.t0);
    rollEvents.length = 0;
    for (let i = 0; i < coordinated.length; i++) rollEvents.push(coordinated[i]!);
  }
  const astCoreLo = astEvent ? astEvent.startS + 0.15 * (astEvent.endS - astEvent.startS) : 1;
  const astCoreHi = astEvent ? astEvent.endS - 0.15 * (astEvent.endS - astEvent.startS) : -1;
  const focusSeed = deriveSeed(worldSeed, 'climax-focus');
  let spanOrdinal = 0;
  let inIntenseSpan = false;
  let spanFallbackFocus: ClimaxFocusCode = CLIMAX_FOCUS.portalsSingularity;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const isIntense = i < musicEndFrame && (starHeat[i]! > 0.62 || climaxWeight[i]! > 0.30);
    if (!isIntense) {
      inIntenseSpan = false;
      climaxFocus[i] = CLIMAX_FOCUS.none;
      continue;
    }
    if (!inIntenseSpan) {
      inIntenseSpan = true;
      const parity = ((spanOrdinal + (rand(focusSeed, spanOrdinal) < 0.5 ? 0 : 1)) & 1) === 0;
      spanFallbackFocus = parity ? CLIMAX_FOCUS.portalsSingularity : CLIMAX_FOCUS.canyonSpires;
      spanOrdinal++;
    }
    if (bhEvent && t >= bhEvent.startS && t <= bhEvent.endS) {
      climaxFocus[i] = CLIMAX_FOCUS.portalsSingularity;
    } else if (astEvent && t >= astCoreLo && t <= astCoreHi) {
      climaxFocus[i] = CLIMAX_FOCUS.asteroidBelt;
    } else {
      climaxFocus[i] = spanFallbackFocus;
    }
  }

  const { corridorZone, corridorZoneSpans } = buildCorridorZones({
    worldSeed,
    n,
    rate,
    musicEndS,
    introPhysicalStartS,
    starHeat,
    climaxSpans,
    macroEvents,
  });

  const bhApproxDir: readonly [number, number, number] | null = bhEvent
    ? (() => {
        const star = computeStarDirection(worldSeed);
        const bhOppSide = star[0] >= 0 ? -1 : 1;
        const bhApproxLen = Math.hypot(bhOppSide * 0.56, 0.25, -0.79);
        return [(bhOppSide * 0.56) / bhApproxLen, 0.25 / bhApproxLen, -0.79 / bhApproxLen] as const;
      })()
    : null;
  const galaxies = buildStationaryGalaxySchedule(worldSeed, durationS, musicEndS, bhApproxDir, bhEvent ?? null, null);
  const galaxySpinPhase = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    // Slow astronomical spin (~0.46°–1.15°/s, ~20x slower than v7), driven solely by smooth mood (zero beat surges).
    const smoothMood = clamp(mood[i]!, 0, 1);
    const omega = GALAXY_SPIN_OMEGA_MIN + 0.012 * smoothMood;
    galaxySpinPhase[i] = galaxySpinPhase[i - 1]! + omega / rate;
  }

  const spectrumEnvelope = buildSpectrumEnvelope(timeline, n, rate, musicEndS, false);

  const result: SolarLoomAnalysis = {
    rate,
    durationS,
    musicEndS,
    isSilent: false,
    isCalmEnding,
    introClearS,
    introPhysicalStartS,
    peakEnergyRms,
    spectralCentroidHz,
    intensityCeiling,
    percussiveIndex,
    macroEvents,
    nebulaRift,
    section,
    mood,
    valley,
    buildup,
    musicalPace,
    starHeat,
    fluxEnvelope,
    climaxWeight,
    canyonWeight,
    climaxFocus,
    corridorZone,
    corridorZoneSpans,
    beats,
    bassBeats,
    galaxies,
    galaxySpinPhase,
    climaxSpans,
    rollEvents,
    spectrumBands: SOLAR_LOOM_SPECTRUM_BANDS,
    spectrumEnvelope,
    starCoronaEnvelope,
    starProminenceEnvelope,
  };
  if (!bySeed) {
    bySeed = new Map();
    cache.set(timeline, bySeed);
  }
  bySeed.set(key, result);
  return result;
}

interface MacroInput {
  readonly worldSeed: Seed;
  readonly rate: number;
  readonly musicEndS: number;
  readonly introClearS: number;
  readonly percussiveIndex: number;
  readonly meanActiveEnergy: number;
  readonly meanActiveFlux: number;
  readonly meanActiveHigh: number;
  readonly activeEnergy: Float64Array;
  readonly activeBass: Float64Array;
  readonly section: Float32Array;
  readonly valley: Float32Array;
  readonly buildup: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
}

function quantize02(x: number): number {
  return Math.round(clamp(x, 0, 1) * 50) / 50;
}

function selectMacroEvents(m: MacroInput): {
  macroEvents: MacroEventPlacement[];
  nebulaRift: MacroEventPlacement | null;
} {
  // Seed used ONLY for cosmetic spatial azimuth/elevation bearing offsets, NEVER for landmark choice.
  const bearingSeed = deriveSeed(m.worldSeed, 'macro-tie');
  const sideSign = (k: number): -1 | 1 => (rand(bearingSeed, 10 + k) < 0.5 ? -1 : 1);

  const n = m.section.length;
  const musicFrames = Math.max(1, Math.min(n, Math.round(m.musicEndS * m.rate)));
  const postIntroMinStart = Math.min(Math.max(0, m.musicEndS - 4.0), m.introClearS + 1.0);
  const postIntroFrame = clamp(Math.floor(postIntroMinStart * m.rate), 0, musicFrames - 1);

  let maxBuildupPostIntro = 0;
  let sumValley = 0;
  for (let i = 0; i < musicFrames; i++) {
    sumValley += m.valley[i]!;
    if (i >= postIntroFrame) {
      const b = m.buildup[i]!;
      if (b > maxBuildupPostIntro) {
        maxBuildupPostIntro = b;
      }
    }
  }
  const meanValley = sumValley / musicFrames;

  // Quantized (0.02-step) pure musical descriptors for permanent song-signature landmark choice.
  const q85Bass = quantile(m.activeBass, 0.85);
  const q85BassQ = quantize02(q85Bass);
  const dynRangeQ = quantize02(clamp(quantile(m.activeEnergy, 0.95) - quantile(m.activeEnergy, 0.15), 0, 1));
  const maxBuildupQ = quantize02(maxBuildupPostIntro);
  const brightnessBiasQ = quantize02(clamp((m.meanActiveHigh - q85Bass + 0.40) / 0.80, 0, 1));
  const meteorIndex = 0.50 * dynRangeQ + 0.35 * maxBuildupQ + 0.15 * brightnessBiasQ;
  const prefersMeteor = dynRangeQ >= 0.42 && maxBuildupQ >= 0.48 && meteorIndex >= 0.62;

  // Independent atmospheric nebula-rift backdrop on calm/harmonic tracks (decoupled from macroEvents).
  const riftScore = 0.55 * (1 - m.percussiveIndex) + 0.25 * meanValley + 0.20 * (1 - m.meanActiveEnergy);
  const nebulaRift: MacroEventPlacement | null =
    riftScore >= 0.52
      ? {
          kind: 'nebula-rift',
          score: riftScore,
          anchorTimeS: m.musicEndS * 0.5,
          startS: 0,
          endS: m.musicEndS + 5,
          azimuthOffsetRad: rand(bearingSeed, 23) * 360 * DEG,
          elevationOffsetRad: (rand(bearingSeed, 33) * 40 - 20) * DEG,
        }
      : null;

  // Relativistic Black Hole window: concise 14–26 s fly-by strictly starting >= postIntroMinStart.
  const availDur = Math.max(4.0, m.musicEndS - postIntroMinStart);
  const bhTotalSpan =
    m.musicEndS >= 85
      ? clamp(Math.min(26, 0.18 * m.musicEndS), 14, 26)
      : Math.min(Math.max(8, 0.24 * m.musicEndS), Math.max(6, availDur * 0.65));
  let bhAnchorS = Math.max(postIntroMinStart + 0.50 * bhTotalSpan, m.musicEndS * 0.66);
  let bhBestSpan = -1;
  for (const span of m.climaxSpans) {
    const mid = 0.5 * (span.t0 + span.t1);
    const len = span.t1 - span.t0;
    if (mid - 0.50 * bhTotalSpan >= postIntroMinStart - 1e-4 && len > bhBestSpan) {
      bhBestSpan = len;
      bhAnchorS = mid;
    }
  }
  if (bhBestSpan < 0) {
    for (const span of m.climaxSpans) {
      const len = span.t1 - span.t0;
      if (len > bhBestSpan) {
        bhBestSpan = len;
        bhAnchorS = Math.max(postIntroMinStart + 0.50 * bhTotalSpan, 0.5 * (span.t0 + span.t1));
      }
    }
  }
  let bhStartS = Math.max(postIntroMinStart, bhAnchorS - 0.50 * bhTotalSpan);
  let bhEndS = Math.min(m.musicEndS + 3, bhStartS + bhTotalSpan);
  if (bhEndS - bhStartS < Math.min(6, availDur)) {
    bhStartS = Math.max(postIntroMinStart, bhEndS - Math.min(bhTotalSpan, availDur));
  }
  bhAnchorS = clamp(bhStartS + 0.50 * (bhEndS - bhStartS), bhStartS + 0.5, Math.max(bhStartS + 0.5, bhEndS - 0.5));

  const bhScore = 0.60 * q85BassQ + 0.40 * quantize02(m.meanActiveEnergy);
  const bhAz = sideSign(1) * (20 + rand(bearingSeed, 21) * 12) * DEG;
  const bhEl = (6 + rand(bearingSeed, 31) * 10) * DEG * sideSign(11);

  if (prefersMeteor) {
    return {
      macroEvents: [],
      nebulaRift,
    };
  }
  return {
    macroEvents: [
      {
        kind: 'kerr-black-hole',
        score: bhScore,
        anchorTimeS: bhAnchorS,
        startS: bhStartS,
        endS: bhEndS,
        azimuthOffsetRad: bhAz,
        elevationOffsetRad: bhEl,
      },
    ],
    nebulaRift,
  };
}

/**
 * Computes the fixed 3D orbital fly-by placement for the Relativistic Black Hole (SC-003):
 * laterally opposite the Living Star, inside [580, 920] m at climax anchor, <= 1,850 m at entry,
 * >= 360 m clearance from the track corridor, and physically passed behind/lateral by endS.
 */
export function computeBlackHoleFlyby(
  path: TrackPath,
  bhEvent: MacroEventPlacement,
  starDir: readonly [number, number, number],
  worldSeed: Seed,
): BlackHoleFlybySpec {
  const poseFn = path.poseAt;
  const anchorPose = poseFn
    ? poseFn(bhEvent.anchorTimeS)
    : { x: 0, y: 0, z: -2000, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0, roll: 0 };
  const exitPose = poseFn ? poseFn(bhEvent.endS) : anchorPose;

  // Horizontal right axis at anchor (roll-immune lateral placement).
  let hx = -anchorPose.fz;
  let hz = anchorPose.fx;
  const hLen = Math.hypot(hx, hz);
  if (hLen > 1e-4) {
    hx /= hLen;
    hz /= hLen;
  } else {
    hx = 1;
    hz = 0;
  }

  const starDotH = starDir[0] * hx + starDir[2] * hz;
  const flankSide: -1 | 1 = starDotH >= 0 ? -1 : 1;
  const bhSeed = deriveSeed(worldSeed, 'bh-flyby');
  // FR-010 (v11): Balanced 30°–38° rule-of-thirds compositional framing at anchorTimeS
  // while preserving >= 380 m track clearance, [580, 920] m anchor distance, >= 28° star clearance, and physical pass-by exit.
  let latDist = 355 + rand(bhSeed, 0) * 35; // 355..390 m lateral offset
  const elev = 145 + rand(bhSeed, 1) * 45;  // 145..190 m above horizon
  let fwdOff = 480 + rand(bhSeed, 2) * 80;  // 480..560 m ahead at climax anchor (~36°–39° off-axis)

  let wx = anchorPose.x + hx * (flankSide * latDist) + anchorPose.fx * fwdOff;
  let wy = anchorPose.y + elev + anchorPose.fy * fwdOff;
  let wz = anchorPose.z + hz * (flankSide * latDist) + anchorPose.fz * fwdOff;

  // Ensure physical pass-by exit (dot(toBh, exitFwd) <= 0.22), >= 380 m track clearance, >= 28° star clearance, and anchorDist >= 580 m.
  for (let iter = 0; iter < 8; iter++) {
    const toExitX = wx - exitPose.x;
    const toExitY = wy - exitPose.y;
    const toExitZ = wz - exitPose.z;
    const exitDist = Math.max(1e-4, Math.hypot(toExitX, toExitY, toExitZ));
    const exitDot = (toExitX * exitPose.fx + toExitY * exitPose.fy + toExitZ * exitPose.fz) / exitDist;
    if (exitDot > 0.22) {
      fwdOff -= (exitDot - 0.12) * exitDist * 0.7;
    }

    let minClear = Infinity;
    if (poseFn) {
      const scanLo = Math.max(0, bhEvent.startS - 2);
      const scanHi = bhEvent.endS + 2;
      for (let t = scanLo; t <= scanHi; t += 0.5) {
        const p = poseFn(t);
        const d = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
        if (d < minClear) minClear = d;
      }
    }
    if (minClear < 380) {
      latDist += 390 - minClear;
    }

    const toAncX = wx - anchorPose.x;
    const toAncY = wy - anchorPose.y;
    const toAncZ = wz - anchorPose.z;
    const ancDist = Math.max(1e-4, Math.hypot(toAncX, toAncY, toAncZ));
    const starCos = (toAncX * starDir[0] + toAncY * starDir[1] + toAncZ * starDir[2]) / ancDist;
    const starSepDeg = Math.acos(clamp(starCos, -1, 1)) / DEG;
    if (starSepDeg < 28.5) {
      latDist += 45;
    }
    if (ancDist < 590) {
      latDist += Math.min(80, 595 - ancDist);
    }

    wx = anchorPose.x + hx * (flankSide * latDist) + anchorPose.fx * fwdOff;
    wy = anchorPose.y + elev + anchorPose.fy * fwdOff;
    wz = anchorPose.z + hz * (flankSide * latDist) + anchorPose.fz * fwdOff;
    if (exitDot <= 0.22 && minClear >= 380 && starSepDeg >= 28.5 && ancDist >= 585) break;
  }

  let minTrackClearanceM = Infinity;
  if (poseFn) {
    const scanLo = Math.max(0, bhEvent.startS - 2);
    const scanHi = bhEvent.endS + 2;
    for (let t = scanLo; t <= scanHi; t += 0.25) {
      const p = poseFn(t);
      const d = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
      if (d < minTrackClearanceM) minTrackClearanceM = d;
    }
  } else {
    minTrackClearanceM = latDist;
  }

  const appPose = poseFn ? poseFn(Math.max(0, bhEvent.anchorTimeS - 8)) : anchorPose;
  const ax = wx - appPose.x;
  const ay = wy - appPose.y;
  const az = wz - appPose.z;
  const aLen = Math.max(1e-5, Math.hypot(ax, ay, az));

  return {
    wx,
    wy,
    wz,
    shadowRadiusM: BH_PHYSICAL_SHADOW_R,
    outerDiskRadiusM: BH_PHYSICAL_SHADOW_R * 3.75,
    flankSide,
    minTrackClearanceM,
    approachDirX: ax / aLen,
    approachDirY: ay / aLen,
    approachDirZ: az / aLen,
  };
}

interface CorridorZoneInput {
  readonly worldSeed: Seed;
  readonly n: number;
  readonly rate: number;
  readonly musicEndS: number;
  readonly introPhysicalStartS: number;
  readonly starHeat: Float32Array;
  readonly climaxSpans: readonly TimeSpan[];
  readonly macroEvents: readonly MacroEventPlacement[];
}

function buildCorridorZones(input: CorridorZoneInput): {
  corridorZone: Uint8Array;
  corridorZoneSpans: CorridorZoneSpan[];
} {
  const { worldSeed, n, rate, musicEndS, introPhysicalStartS, starHeat, climaxSpans, macroEvents } = input;
  const corridorZone = new Uint8Array(n);
  if (n < 2 || musicEndS < 6) {
    return { corridorZone, corridorZoneSpans: [] };
  }

  const isShort = musicEndS < 50;
  const introPad = introPhysicalStartS;
  const outroPad = isShort ? Math.min(1.8, musicEndS * 0.12) : 3.5;
  const limitEnd = Math.max(introPad, musicEndS - outroPad);
  const usableSpan = Math.max(0, limitEnd - introPad);
  const isCompactMedium = !isShort && usableSpan < 64.0;
  const minDur = isShort ? Math.min(6.0, musicEndS * 0.30) : isCompactMedium ? Math.min(18.0, Math.max(11.0, (usableSpan - 10.6) * 0.45)) : 20.0;
  const maxDur = isShort ? 10.0 : isCompactMedium ? Math.min(24.0, minDur + 5.0) : 30.0;
  const extendedMaxDur = isShort ? 10.0 : isCompactMedium ? Math.min(26.0, minDur + 6.0) : 36.0;
  const maxOpenGapS = isShort ? 10.0 : 22.0;
  const targetDur = isShort ? 8.0 : isCompactMedium ? Math.min(20.0, (usableSpan - 10.8) * 0.49) : 25.0;
  const bufferS = isShort ? 3.5 : isCompactMedium ? 10.6 : 12.5;
  const minValidFragment = isShort ? 4.0 : 11.0;

  const zoneSeed = deriveSeed(worldSeed, 'corridor-zones');
  const astEvent = macroEvents.find((e) => e.kind === 'asteroid-belt');

  const minBuf = isShort ? 2.5 : 10.5;
  const maxBuf = isShort ? 5.0 : 14.5;

  const meanHeatFor = (t0: number, t1: number): number => {
    const f0 = clamp(Math.floor(t0 * rate), 0, n - 1);
    const f1 = clamp(Math.ceil(t1 * rate), f0, n - 1);
    let sum = 0;
    let count = 0;
    for (let i = f0; i <= f1; i++) {
      sum += starHeat[i]!;
      count++;
    }
    return count > 0 ? sum / count : 0.5;
  };

  const peakHeatFor = (t0: number, t1: number): number => {
    const f0 = clamp(Math.floor(t0 * rate), 0, n - 1);
    const f1 = clamp(Math.ceil(t1 * rate), f0, n - 1);
    let best = 0;
    for (let i = f0; i <= f1; i++) {
      if (starHeat[i]! > best) best = starHeat[i]!;
    }
    return best;
  };

  const peakHeatTimeIn = (t0: number, t1: number): number => {
    const f0 = clamp(Math.floor(t0 * rate), 0, n - 1);
    const f1 = clamp(Math.ceil(t1 * rate), f0, n - 1);
    let bestI = f0;
    let bestH = -1;
    for (let i = f0; i <= f1; i++) {
      if (starHeat[i]! > bestH) {
        bestH = starHeat[i]!;
        bestI = i;
      }
    }
    return bestI / rate;
  };

  // Continuous uninterrupted post-intro interval across [introPad, limitEnd].
  const allowedIntervals: { lo: number; hi: number }[] = [];
  if (limitEnd - introPad >= minValidFragment) {
    allowedIntervals.push({ lo: introPad, hi: limitEnd });
  }

  // Two-stage climax-anchored + gap-filled scheduler (v9 FR-011 / v12 US4):
  // Stage 1 anchors active stretches onto every post-intro climax with >= 2.0 s runway.
  // Stage 2 deterministically fills free gaps around anchors with alternating stretches separated by open-sky buffers.
  const cleanWindows: { t0: number; t1: number; anchored: boolean }[] = [];
  let blockIdx = 0;

  const fillGap = (
    gLo: number,
    gHi: number,
    out: { t0: number; t1: number; anchored: boolean }[],
  ): void => {
    if (gHi - gLo < minValidFragment) return;
    let cursor = gLo;
    while (cursor + minDur <= gHi) {
      const jitter = (rand(zoneSeed, blockIdx * 2) - 0.5) * (isShort ? 1.5 : isCompactMedium ? 2.0 : 6.0);
      const end = Math.min(gHi, cursor + clamp(targetDur + jitter, minDur, maxDur));
      if (end - cursor >= minValidFragment) {
        out.push({ t0: cursor, t1: end, anchored: false });
      }
      const gapJitter = isShort || isCompactMedium ? 0 : (rand(zoneSeed, blockIdx * 2 + 1) - 0.5) * 3.0;
      cursor = end + clamp(bufferS + gapJitter, minBuf, maxBuf);
      blockIdx++;
    }
    // If a bounded gap fits one valid stretch cleanly (< minDur but >= minValidFragment), include it.
    if (cursor === gLo && gHi - gLo >= minValidFragment) {
      out.push({ t0: gLo, t1: Math.min(gHi, gLo + maxDur), anchored: false });
      blockIdx++;
    }
  };

  for (const seg of allowedIntervals) {
    // Collect primary climax candidates inside this allowed interval.
    const cands: { c0: number; c1: number }[] = [];
    for (const cs of climaxSpans) {
      const c0 = Math.max(cs.t0, seg.lo);
      const c1 = Math.min(cs.t1, seg.hi);
      if (c1 - c0 >= 2.0) {
        cands.push({ c0, c1 });
      }
    }
    cands.sort((a, b) => a.c0 - b.c0);

    const anchors: { t0: number; t1: number; anchored: boolean }[] = [];
    for (let ci = 0; ci < cands.length; ci++) {
      const cand = cands[ci]!;
      const prev = anchors.length > 0 ? anchors[anchors.length - 1]! : null;
      const nextCand = ci + 1 < cands.length ? cands[ci + 1]! : null;

      // Already covered by previous anchor?
      if (prev && Math.min(prev.t1, cand.c1) - Math.max(prev.t0, cand.c0) >= 2.0) {
        continue;
      }

      // If previous anchor is closer than minBuf, try extending prev to cover this climax if <= extendedMaxDur.
      if (prev && cand.c0 < prev.t1 + minBuf) {
        const canExtendTo = Math.min(seg.hi, prev.t0 + extendedMaxDur);
        if (canExtendTo >= cand.c0 + 2.0) {
          prev.t1 = Math.min(canExtendTo, Math.max(prev.t1, cand.c1));
          continue;
        }
      }

      const hardLo = prev ? prev.t1 + minBuf : seg.lo;
      if (hardLo + minValidFragment > seg.hi) continue;
      const hardHi =
        nextCand && nextCand.c0 > cand.c1
          ? Math.min(seg.hi, Math.max(cand.c1, nextCand.c0 - minBuf))
          : seg.hi;
      const effHi = hardHi - hardLo >= minValidFragment ? hardHi : seg.hi;

      const cDur = cand.c1 - cand.c0;
      // FR-012 (v10): Extended climaxes (> 24 s) may stretch up to extendedMaxDur (36 s) to cover full climax resolution.
      const spanMaxDur = cDur > 24.0 ? extendedMaxDur : maxDur;
      const desiredDur = clamp(Math.max(targetDur, cDur + 4.0), minDur, spanMaxDur);
      const clampedDur = Math.min(desiredDur, effHi - hardLo);
      if (clampedDur < minValidFragment) continue;

      const focusT = cDur > spanMaxDur ? peakHeatTimeIn(cand.c0, cand.c1) : 0.5 * (cand.c0 + cand.c1);
      let w0 = focusT - 0.5 * clampedDur;
      let w1 = w0 + clampedDur;
      if (w0 < hardLo) {
        w0 = hardLo;
        w1 = Math.min(effHi, w0 + clampedDur);
      }
      if (w1 > effHi) {
        w1 = effHi;
        w0 = Math.max(hardLo, w1 - clampedDur);
      }
      // Ensure actual overlap with the candidate climax if feasible.
      if (w1 < cand.c0 + 2.0 && hardLo <= cand.c0 + 2.0 - minValidFragment) {
        w1 = Math.min(seg.hi, Math.max(cand.c0 + 2.5, hardLo + minValidFragment));
        w0 = Math.max(hardLo, w1 - clampedDur);
      }
      if (w1 - w0 >= minValidFragment) {
        anchors.push({ t0: w0, t1: w1, anchored: true });
      }
    }

    // Stage 2: Fill gaps before, between, and after anchors while preserving >= minBuf open-sky buffers.
    const segWindows: { t0: number; t1: number; anchored: boolean }[] = [];
    if (anchors.length === 0) {
      fillGap(seg.lo, seg.hi, segWindows);
    } else {
      fillGap(seg.lo, anchors[0]!.t0 - minBuf, segWindows);
      for (let ai = 0; ai < anchors.length; ai++) {
        segWindows.push(anchors[ai]!);
        const curA = anchors[ai]!;
        const nextA = ai + 1 < anchors.length ? anchors[ai + 1]! : null;
        if (nextA) {
          fillGap(curA.t1 + minBuf, nextA.t0 - minBuf, segWindows);
        } else {
          fillGap(curA.t1 + minBuf, seg.hi, segWindows);
        }
      }
    }
    cleanWindows.push(...segWindows);
  }
  cleanWindows.sort((a, b) => a.t0 - b.t0);

  // If the calm opening left < 2 spans while ample post-intro runway exists,
  // deterministically repack alternating windows strictly >= introPad.
  const canRepackShort = isShort && cleanWindows.length < 2 && usableSpan >= 9.6;
  const canRepackFull = !isShort && cleanWindows.length < 2 && usableSpan >= 33.0;
  if (canRepackShort || canRepackFull) {
    const repacked: { t0: number; t1: number; anchored: boolean }[] = [];
    const repackGap = isShort ? 1.4 : 10.8;
    let cur = introPad;
    while (cur + minValidFragment <= limitEnd) {
      const rem = limitEnd - cur;
      const winDur = isShort
        ? rem >= minValidFragment * 2 + repackGap
          ? Math.min(5.8, Math.max(minValidFragment, (rem - repackGap) * 0.49))
          : Math.min(5.8, rem)
        : rem >= minValidFragment * 2 + repackGap
          ? Math.min(24.0, Math.max(minValidFragment, (rem - repackGap) * 0.48))
          : Math.min(24.0, rem);
      const end = Math.min(limitEnd, cur + winDur);
      if (end - cur >= minValidFragment) {
        repacked.push({ t0: cur, t1: end, anchored: false });
        cur = end + repackGap;
      } else {
        cur = limitEnd + 1;
      }
    }
    if (repacked.length > cleanWindows.length) {
      cleanWindows.length = 0;
      cleanWindows.push(...repacked);
    }
  }

  // Stage 2b: Close any post-intro gaps > maxOpenGapS (22 s) while preserving >= minBuf.
  const closeExcessGaps = (): void => {
    if (isShort || cleanWindows.length < 2) return;
    for (let pass = 0; pass < 12; pass++) {
      let changed = false;
      for (let i = 0; i < cleanWindows.length - 1; i++) {
        const prev = cleanWindows[i]!;
        const next = cleanWindows[i + 1]!;
        const gap = next.t0 - prev.t1;
        if (gap <= maxOpenGapS + 1e-4) continue;
        // If wide enough for two >= minBuf buffers + a compact 14–20 s bridge stretch, insert one cleanly.
        if (gap >= 2 * minBuf + minValidFragment) {
          const bridgeDur = clamp(gap - 2 * bufferS, Math.max(minValidFragment, 14.0), 20.0);
          const center = 0.5 * (prev.t1 + next.t0);
          const b0 = clamp(center - 0.5 * bridgeDur, prev.t1 + minBuf, next.t0 - minBuf - minValidFragment);
          const b1 = Math.min(next.t0 - minBuf, b0 + bridgeDur);
          if (b1 - b0 >= minValidFragment) {
            cleanWindows.splice(i + 1, 0, { t0: b0, t1: b1, anchored: false });
            changed = true;
            break;
          }
        }
        // Otherwise gently expand adjacent non-comet bounds toward each other (up to maxDur, then extendedMaxDur) keeping >= minBuf.
        const need = gap - (maxOpenGapS - 0.25);
        const capPrev = prev.anchored ? extendedMaxDur : maxDur;
        const capNext = next.anchored ? extendedMaxDur : maxDur;
        const availPrev = Math.max(0, capPrev - (prev.t1 - prev.t0));
        const availNext = Math.max(0, capNext - (next.t1 - next.t0));
        const addPrev = Math.min(availPrev, need * 0.5);
        const addNext = Math.min(availNext, need - addPrev);
        const remAfter = need - addPrev - addNext;
        const extraPrev = remAfter > 0 ? Math.min(availPrev - addPrev, remAfter) : 0;
        const totalAddPrev = addPrev + extraPrev;
        const totalAddNext = addNext;
        if (totalAddPrev + totalAddNext > 1e-3 && gap - (totalAddPrev + totalAddNext) >= minBuf) {
          prev.t1 += totalAddPrev;
          next.t0 -= totalAddNext;
          changed = true;
        }
        // If gap still > maxOpenGapS because both unanchored spans hit maxDur (30 s), permit up to extendedMaxDur (36 s).
        const remGap = next.t0 - prev.t1;
        if (remGap > maxOpenGapS + 1e-4) {
          const need2 = remGap - (maxOpenGapS - 0.25);
          const availPrev2 = Math.max(0, extendedMaxDur - (prev.t1 - prev.t0));
          const availNext2 = Math.max(0, extendedMaxDur - (next.t1 - next.t0));
          const addP2 = Math.min(availPrev2, need2 * 0.5);
          const addN2 = Math.min(availNext2, need2 - addP2);
          if (addP2 + addN2 > 1e-3 && remGap - (addP2 + addN2) >= minBuf) {
            prev.t1 += addP2;
            next.t0 -= addN2;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
  };
  closeExcessGaps();

  // Stage 3 (v11 FR-007): True hot climax/peak parity scoring verified after gap sealing,
  // ensuring 2+ hot-climax tracks experience >= 1 Ring climax and >= 1 Asteroid climax with strict alternation.
  const isHotClimaxWindow = (w: { t0: number; t1: number }): boolean => {
    const overlapsClimax = climaxSpans.some(
      (cs) => Math.min(w.t1, cs.t1) - Math.max(w.t0, cs.t0) >= 1.5,
    );
    return overlapsClimax || peakHeatFor(w.t0, w.t1) >= 0.62;
  };

  const evaluateParity = (windows: readonly { t0: number; t1: number }[], startKind: 'rings' | 'asteroids') => {
    let hotRings = 0;
    let hotAsteroids = 0;
    for (let i = 0; i < windows.length; i++) {
      const kind = (i & 1) === 0 ? startKind : startKind === 'rings' ? 'asteroids' : 'rings';
      if (isHotClimaxWindow(windows[i]!)) {
        if (kind === 'rings') hotRings++;
        else hotAsteroids++;
      }
    }
    return { energeticRings: hotRings, energeticAsteroids: hotAsteroids, hasBoth: hotRings >= 1 && hotAsteroids >= 1 };
  };

  for (let parityPass = 0; parityPass < 2; parityPass++) {
    const totalHot = cleanWindows.filter(isHotClimaxWindow).length;
    if (totalHot < 2 || cleanWindows.length < 2) break;
    const pR = evaluateParity(cleanWindows, 'rings');
    const pA = evaluateParity(cleanWindows, 'asteroids');
    if (pR.hasBoth || pA.hasBoth) break;

    // All hot climax windows share identical index parity -> flip parity cleanly without > 22 s gaps.
    let firstE = -1;
    let lastE = -1;
    for (let i = 0; i < cleanWindows.length; i++) {
      if (isHotClimaxWindow(cleanWindows[i]!)) {
        if (firstE < 0) firstE = i;
        lastE = i;
      }
    }

    let dropIdx = -1;
    let dropNeedsExpand = false;
    let lowestHeat = Infinity;
    for (let i = firstE + 1; i < lastE; i++) {
      const w = cleanWindows[i]!;
      if (w.anchored || isHotClimaxWindow(w)) continue;
      const prevW = cleanWindows[i - 1]!;
      const nextW = cleanWindows[i + 1]!;
      const resultingGap = nextW.t0 - prevW.t1;
      const availExpand =
        Math.max(0, extendedMaxDur - (prevW.t1 - prevW.t0)) +
        Math.max(0, extendedMaxDur - (nextW.t1 - nextW.t0));
      if (!isShort && resultingGap > maxOpenGapS + availExpand) {
        continue;
      }
      const h = meanHeatFor(w.t0, w.t1);
      if (h < lowestHeat) {
        lowestHeat = h;
        dropIdx = i;
        dropNeedsExpand = !isShort && resultingGap > maxOpenGapS;
      }
    }
    if (dropIdx >= 0 && !dropNeedsExpand) {
      cleanWindows.splice(dropIdx, 1);
    } else {
      // Option B: Insert a compact intermediate stretch in the widest free gap between firstE and lastE.
      let bestInsertIdx = -1;
      let bestLo = 0;
      let bestHi = 0;
      let bestSpan = 0;
      for (let i = firstE; i < lastE; i++) {
        const gLo = cleanWindows[i]!.t1 + minBuf;
        const gHi = cleanWindows[i + 1]!.t0 - minBuf;
        const avail = gHi - gLo;
        if (avail >= minValidFragment && avail > bestSpan) {
          bestSpan = avail;
          bestInsertIdx = i + 1;
          bestLo = gLo;
          bestHi = gHi;
        }
      }
      if (bestInsertIdx >= 0) {
        const bridgeDur = clamp(bestSpan, minValidFragment, isShort ? 8.0 : 20.0);
        const center = 0.5 * (bestLo + bestHi);
        const b0 = clamp(center - 0.5 * bridgeDur, bestLo, bestHi - minValidFragment);
        const b1 = Math.min(bestHi, b0 + bridgeDur);
        cleanWindows.splice(bestInsertIdx, 0, { t0: b0, t1: b1, anchored: false });
      } else if (!isShort) {
        let parityFixed = false;
        const minTwoSpan = 3 * minBuf + 2 * minValidFragment;
        for (let i = firstE + 1; i < lastE; i++) {
          const w = cleanWindows[i]!;
          if (w.anchored || isHotClimaxWindow(w)) continue;
          const prevW = cleanWindows[i - 1]!;
          const nextW = cleanWindows[i + 1]!;
          const spanRaw = nextW.t0 - prevW.t1;
          let prevMinEnd = prevW.t0 + minValidFragment;
          for (const cs of climaxSpans) {
            if (Math.min(prevW.t1, cs.t1) - Math.max(prevW.t0, cs.t0) >= 1.5) {
              prevMinEnd = Math.max(prevMinEnd, Math.max(prevW.t0, cs.t0) + 2.0);
            }
          }
          let nextMaxStart = nextW.t1 - minValidFragment;
          for (const cs of climaxSpans) {
            if (Math.min(nextW.t1, cs.t1) - Math.max(nextW.t0, cs.t0) >= 1.5) {
              nextMaxStart = Math.min(nextMaxStart, Math.min(nextW.t1, cs.t1) - 2.0);
            }
          }
          const trimPrevMax = Math.min(12.0, Math.max(0, prevW.t1 - prevMinEnd));
          const trimNextMax = Math.min(12.0, Math.max(0, nextMaxStart - nextW.t0));
          if (spanRaw + trimPrevMax + trimNextMax >= minTwoSpan) {
            const needTrim = Math.max(0, minTwoSpan - spanRaw);
            const tPrev = Math.min(trimPrevMax, needTrim * 0.5);
            const tNext = Math.min(trimNextMax, needTrim - tPrev);
            const extraPrev = Math.min(trimPrevMax - tPrev, Math.max(0, needTrim - tPrev - tNext));
            prevW.t1 -= tPrev + extraPrev;
            nextW.t0 += tNext;
            const availS = nextW.t0 - prevW.t1;
            const eachDur = Math.min(20.0, (availS - 3 * minBuf) * 0.5);
            const eachBuf = (availS - 2 * eachDur) / 3;
            const a0 = prevW.t1 + eachBuf;
            const a1 = a0 + eachDur;
            const b0 = a1 + eachBuf;
            const b1 = b0 + eachDur;
            cleanWindows.splice(
              i,
              1,
              { t0: a0, t1: a1, anchored: false },
              { t0: b0, t1: b1, anchored: false },
            );
            parityFixed = true;
            break;
          }
        }
        if (!parityFixed && dropIdx >= 0) {
          const prevW = cleanWindows[dropIdx - 1]!;
          const nextW = cleanWindows[dropIdx + 1]!;
          cleanWindows.splice(dropIdx, 1);
          const rawGap = nextW.t0 - prevW.t1;
          if (rawGap > maxOpenGapS - 0.25) {
            const need = rawGap - (maxOpenGapS - 0.25);
            const availP = Math.max(0, extendedMaxDur - (prevW.t1 - prevW.t0));
            const availN = Math.max(0, extendedMaxDur - (nextW.t1 - nextW.t0));
            const addP = Math.min(availP, need * 0.5);
            const addN = Math.min(availN, need - addP);
            const extraP = Math.min(availP - addP, Math.max(0, need - addP - addN));
            const extraN = Math.min(availN - addN, Math.max(0, need - addP - addN - extraP));
            prevW.t1 += addP + extraP;
            nextW.t0 -= addN + extraN;
          }
          parityFixed = true;
        }
        // Option E: Split any wide span (>= 2 * minValidFragment + minBuf, including >= 32 s spans) between firstE..lastE.
        if (!parityFixed) {
          for (let i = firstE; i <= lastE; i++) {
            const w = cleanWindows[i]!;
            const dur = w.t1 - w.t0;
            if ((!w.anchored && dur >= 2 * minValidFragment + minBuf) || dur >= 32.5) {
              const half = 0.5 * (dur - minBuf);
              if (half >= minValidFragment) {
                cleanWindows.splice(
                  i,
                  1,
                  { t0: w.t0, t1: w.t0 + half, anchored: w.anchored },
                  { t0: w.t1 - half, t1: w.t1, anchored: w.anchored },
                );
                break;
              }
            }
          }
        }
      }
    }
    closeExcessGaps();
  }

  let nextKind: 'rings' | 'asteroids' = rand(zoneSeed, 999) < 0.5 ? 'rings' : 'asteroids';
  if (cleanWindows.length > 0) {
    const pRings = evaluateParity(cleanWindows, 'rings');
    const pAst = evaluateParity(cleanWindows, 'asteroids');
    if (pRings.hasBoth && !pAst.hasBoth) {
      nextKind = 'rings';
    } else if (pAst.hasBoth && !pRings.hasBoth) {
      nextKind = 'asteroids';
    } else {
      const first = cleanWindows[0]!;
      const firstHeat = meanHeatFor(first.t0, first.t1);
      if (firstHeat <= 0.40) {
        nextKind = 'asteroids';
      } else if (astEvent && first.t0 <= astEvent.anchorTimeS && astEvent.anchorTimeS <= first.t1) {
        nextKind = 'asteroids';
      }
    }
  }

  const corridorZoneSpans: CorridorZoneSpan[] = [];
  for (let i = 0; i < cleanWindows.length; i++) {
    const w = cleanWindows[i]!;
    const kind = nextKind;
    nextKind = kind === 'rings' ? 'asteroids' : 'rings';

    const meanH = meanHeatFor(w.t0, w.t1);
    const thermalRegime: 'cool' | 'warm' | 'hot' =
      meanH >= 0.56 ? 'hot' : meanH <= 0.40 ? 'cool' : 'warm';

    const prevEnd = i > 0 ? cleanWindows[i - 1]!.t1 : 0;
    const nextStart = i + 1 < cleanWindows.length ? cleanWindows[i + 1]!.t0 : musicEndS;
    const bufferBeforeS = Math.max(0, w.t0 - prevEnd);
    const bufferAfterS = Math.max(0, nextStart - w.t1);

    corridorZoneSpans.push({
      kind,
      t0: w.t0,
      t1: w.t1,
      bufferBeforeS,
      bufferAfterS,
      thermalRegime,
    });

    const code = kind === 'rings' ? CORRIDOR_ZONE.rings : CORRIDOR_ZONE.asteroids;
    const f0 = clamp(Math.floor(w.t0 * rate), 0, n - 1);
    const f1 = clamp(Math.ceil(w.t1 * rate), 0, n - 1);
    for (let f = f0; f <= f1; f++) {
      corridorZone[f] = code;
    }
  }

  return { corridorZone, corridorZoneSpans };
}
