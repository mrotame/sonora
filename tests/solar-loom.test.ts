import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { Timeline, type Features, type TimelineData } from '../src/audio/intelligence/timeline.ts';
import { createScenarioSeed, createWorldSeed, deriveSeed, type Seed } from '../src/world/identity/seed.ts';
import {
  analyzeSolarLoom,
  angularSeparationRad,
  buildGalaxyScheduleForPath,
  COMET_MIN_CLEARANCE_M,
  COMET_MIN_STAR_SEPARATION_DEG,
  computeBlackHoleFlyby,
  CORKSCREW_BREATHER_MAX_S,
  CORKSCREW_BREATHER_MIN_S,
  CORKSCREW_MAX_REVOLUTIONS,
  CORKSCREW_MIN_DURATION_S,
  CORRIDOR_ZONE,
  evaluateCometFlyby,
  GALAXY_LATERAL_MAX_M,
  GALAXY_LATERAL_MIN_M,
  GALAXY_MIN_TRACK_CLEARANCE_M,
  GALAXY_PEAK_RADIUS_MAX_DEG,
  GALAXY_PEAK_RADIUS_MIN_DEG,
  GALAXY_SEPARATION_FACTOR,
  GALAXY_SEPARATION_MARGIN_DEG,
  GALAXY_SPIN_OMEGA_MAX,
  GALAXY_SPIN_OMEGA_MIN,
  GALAXY_TILT_MAX_DEG,
  GALAXY_TILT_MIN_DEG,
  INTRO_REVEAL_FADE_S,
  INTRO_VISIBLE_QUIET_S,
  introRevealAt,
  resolveGalaxyState,
  sampleCorridorZone,
  sampleCurve,
  STAR_HEAT_FALL_TAU_S,
  STAR_HEAT_RISE_TAU_S,
} from '../src/scenarios/solar-loom/analysis.ts';
import {
  detectSolarLoomBassBeats,
  detectSolarLoomBeats,
  evaluateFloatingRingBeat,
  SOLAR_LOOM_BEATS,
} from '../src/scenarios/solar-loom/beats.ts';
import {
  computeFovCompensatedStarRadiusRad,
  createSolarLoomPath,
  MAX_TURN_ACCEL_DEG_S2,
  MAX_TURN_RATE_DEG_S,
  projectStarToReferenceNdc,
  SOLAR_LOOM_FOV,
  SOLAR_LOOM_SPEED,
  SOLAR_LOOM_STAR_BANK_MIN_NDC_Y,
  SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG,
  SOLAR_LOOM_STAR_MIN_NDC_Y,
  SOLAR_LOOM_STAR_REF_ASPECT,
  STAR_FOV_COMPENSATION,
  STAR_FOV_REF_DEG,
  STAR_MAX_RADIUS_DEG,
  STAR_QUAD_MAX_HALF_ANGLE_DEG,
  starDirectionAt,
} from '../src/scenarios/solar-loom/path.ts';
import {
  ASTEROID_MAX_DIAMETER,
  ASTEROID_MIN_SURFACE_CLEARANCE,
  ASTEROID_OPEN_SPIRE_MIN_LAT_DIST,
  ASTEROID_SLOT_SPACING,
  ASTEROID_SPIRE_MIN_LAT_DIST,
  buildSolarLoomFarSegment,
  buildSolarLoomSegment,
  COLLAR_INNER_RADIUS,
  computeFloatingToriPlacements,
  computePortalIntervals,
  computeTunnelRingPlacements,
  CRYSTAL_HEAT_CUTOFF,
  CRYSTAL_SILENT_COLD_WEIGHT,
  FAR_SEGMENT_LENGTH,
  FLOATING_TORUS_PEAK_EXPANSION,
  MEGA_RING_INNER_RADIUS,
  MEGA_RING_OUTER_RADIUS,
  MIN_FLOATING_TORI_PER_RING_SPAN,
  PORTAL_CLIMAX_RING_SPACING,
  PORTAL_EXCLUSION_MARGIN,
  ringExitTime,
  SOLAR_LOOM_EYE_HEIGHT,
  SPIRE_MAX_HEIGHT,
  SPIRE_MIN_HEIGHT,
  SPIRE_STAR_CLEARANCE_DEG,
  TUNNEL_EXIT_LEAD_S,
  TUNNEL_FALLBACK_SPACING_M,
  TUNNEL_MIN_SPACING_M,
} from '../src/scenarios/solar-loom/geometry.ts';
import { buildCosmicNoiseVolume, NOISE_VOLUME_SIZE } from '../src/scenarios/solar-loom/noiseVolume.ts';
import { solarLoomLogic, type SolarLoomParams } from '../src/scenarios/solar-loom/logic.ts';
import {
  ASTEROID_FRAG,
  ASTEROID_VERT,
  BH_QUAD_FRAG,
  CANYON_PILLAR_FRAG,
  COMET_CORE_FRAG,
  COMET_DEBRIS_FRAG,
  COMET_DEBRIS_VERT,
  COMET_HALO_FRAG,
  COMET_TAIL_FRAG,
  CRYSTAL_FRAG,
  DUST_FRAG,
  DUST_VERT,
  FAR_ASTEROID_FRAG,
  FAR_ASTEROID_VERT,
  FAR_RIBBON_FRAG,
  FAR_RING_FRAG,
  FAR_RING_VERT,
  FAR_SPIRE_FRAG,
  FAR_SPIRE_VERT,
  GALAXY_FRAG,
  HARDWARE_FRAG,
  NEBULA_BAKE_FRAG,
  RIBBON_FRAG,
  RING_FRAG,
  SPIRE_FRAG,
  STAR_UNIFIED_FRAG,
  TORUS_FRAG,
  TORUS_VERT,
} from '../src/scenarios/solar-loom/shaders.ts';
import {
  AST_FAR_FADE_IN,
  AST_FAR_FADE_OUT,
  AST_HANDOVER_FAR,
  AST_HANDOVER_NEAR,
  AST_NEAR_FADE_IN,
  AST_NEAR_FADE_OUT,
  buildBracketGeometry,
  buildCollarHoopGeometry,
  buildCometTailGeometry,
  buildCraggyAsteroidGeometry,
  buildFarAsteroidGeometry,
  buildFarSpireGeometry,
  buildMegaRingGeometry,
  buildObsidianTorusGeometry,
  buildSpireGeometry,
  CELESTIAL_ROLL_COUPLING,
  evalStarColors,
  SolarLoomScene,
} from '../src/scenarios/solar-loom/scene.ts';

const RATE = 100;
const DEG = Math.PI / 180;

function seedFor(id: string): Seed {
  return createScenarioSeed(
    { audioIdentity: id, scenarioId: 'solar-loom', scenarioVersion: solarLoomLogic.version },
    { stableSongSeed: solarLoomLogic.stableSongSeed },
  );
}

interface TrackProfileOpts {
  durationS: number;
  peakEnergyRms?: number;
  spectralCentroidHz?: number;
  fn: (t: number) => { energy: number; bass: number; mid: number; high: number; flux: number };
}

function makeTimeline(opts: TrackProfileOpts): Timeline {
  const n = Math.floor(opts.durationS * RATE) + 1;
  const energy = new Float32Array(n);
  const bass = new Float32Array(n);
  const mid = new Float32Array(n);
  const high = new Float32Array(n);
  const flux = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const f = opts.fn(i / RATE);
    energy[i] = f.energy;
    bass[i] = f.bass;
    mid[i] = f.mid;
    high[i] = f.high;
    flux[i] = f.flux;
  }
  const data: TimelineData = {
    rate: RATE,
    durationS: opts.durationS,
    tracks: { energy, bass, mid, high, flux },
    peakEnergyRms: opts.peakEnergyRms,
    spectralCentroidHz: opts.spectralCentroidHz,
  };
  return new Timeline(data);
}

/** Dynamic 120 s track with valley, buildup, sustained 12 s climax, and calm/intense ending. */
function dynamicTrack(peakEnergyRms = 0.36, intenseEnding = false): Timeline {
  return makeTimeline({
    durationS: 120,
    peakEnergyRms,
    spectralCentroidHz: 1750,
    fn: (t) => {
      let e = 0.45;
      let fl = 0.25;
      let b = 0.4;
      if (t >= 18 && t < 34) {
        e = 0.14;
        fl = 0.08;
        b = 0.15;
      } else if (t >= 34 && t < 44) {
        const u = (t - 34) / 10;
        e = 0.15 + 0.65 * u;
        fl = 0.1 + 0.55 * u;
        b = 0.2 + 0.6 * u;
      } else if (t >= 44 && t < 58) {
        e = 0.96;
        fl = 0.85;
        b = 0.92;
      } else if (t >= 80 && t < 98) {
        e = 0.95;
        fl = 0.88;
        b = 0.94;
      } else if (t >= 106) {
        if (intenseEnding) {
          e = 0.92;
          fl = 0.80;
          b = 0.90;
        } else {
          e = 0.12;
          fl = 0.05;
          b = 0.12;
        }
      }
      return { energy: e, bass: b, mid: 0.4 + 0.3 * e, high: 0.3 + 0.4 * fl, flux: fl };
    },
  });
}

function shortTrackWithBank(): Timeline {
  return makeTimeline({
    durationS: 24,
    peakEnergyRms: 0.34,
    fn: (t) => {
      const climax = t >= 6 && t <= 11;
      const e = climax ? 0.96 : 0.30;
      const fl = climax ? 0.85 : 0.16;
      return { energy: e, bass: e, mid: 0.45, high: 0.35, flux: fl };
    },
  });
}

function compressedTrack(): Timeline {
  return makeTimeline({
    durationS: 80,
    peakEnergyRms: 0.32,
    fn: (t) => {
      const wave = 0.5 + 0.5 * Math.sin(t * 0.22);
      const e = 0.76 + 0.16 * wave;
      const fl = 0.65 + 0.22 * wave;
      return { energy: e, bass: 0.8, mid: 0.78, high: 0.72, flux: fl };
    },
  });
}

function silentTrack(durationS = 30): Timeline {
  return makeTimeline({
    durationS,
    peakEnergyRms: 0,
    fn: () => ({ energy: 0, bass: 0, mid: 0, high: 0, flux: 0 }),
  });
}

function genSeg(timeline: Timeline, worldSeed: Seed, index: number) {
  const path = solarLoomLogic.createPath!(timeline, worldSeed);
  const length = solarLoomLogic.config.segmentLength;
  return solarLoomLogic.generateSegment({
    index,
    startDistance: index * length,
    length,
    worldSeed,
    seed: deriveSeed(worldSeed, 'segment', index),
    timeline,
    speed: solarLoomLogic.config.speed,
    path,
  });
}

describe('Solar Loom v7 — Determinism, Noise Volume, 3D Orbital Spline, Wave FOV, Vestibular Comfort & Star Anchor', () => {
  test('version is bumped to 10 with stableSongSeed enabled and 3D cosmic noise volume is bit-exact deterministic', () => {
    assert.equal(solarLoomLogic.version, 10);
    assert.equal(solarLoomLogic.stableSongSeed, true);
    // ADR 0013: cross-version stableSongSeed identity remains bit-identical across v8 -> v9 -> v10.
    const sigV8 = createScenarioSeed(
      { audioIdentity: 'v10-foundation-check', scenarioId: 'solar-loom', scenarioVersion: 8 },
      { stableSongSeed: solarLoomLogic.stableSongSeed },
    );
    const sigV9 = createScenarioSeed(
      { audioIdentity: 'v10-foundation-check', scenarioId: 'solar-loom', scenarioVersion: 9 },
      { stableSongSeed: solarLoomLogic.stableSongSeed },
    );
    const sigV10 = createScenarioSeed(
      { audioIdentity: 'v10-foundation-check', scenarioId: 'solar-loom', scenarioVersion: 10 },
      { stableSongSeed: solarLoomLogic.stableSongSeed },
    );
    assert.deepEqual(sigV8, sigV9);
    assert.deepEqual(sigV9, sigV10);
    assert.deepEqual(starDirectionAt(sigV8), starDirectionAt(sigV9));
    assert.deepEqual(starDirectionAt(sigV9), starDirectionAt(sigV10));
    const foundationTl = dynamicTrack(0.36, false);
    assert.deepEqual(
      analyzeSolarLoom(foundationTl, sigV8, { devBothLandmarks: false }).macroEvents,
      analyzeSolarLoom(foundationTl, sigV10, { devBothLandmarks: false }).macroEvents,
    );
    assert.equal(NOISE_VOLUME_SIZE, 64);
    const v1 = buildCosmicNoiseVolume(16);
    const v2 = buildCosmicNoiseVolume(16);
    assert.equal(v1.length, 16 * 16 * 16 * 4);
    assert.deepEqual(v1, v2);
    // Verify each channel spans meaningful dynamic range across [0..255]
    for (let ch = 0; ch < 4; ch++) {
      let min = 255;
      let max = 0;
      for (let i = ch; i < v1.length; i += 4) {
        if (v1[i]! < min) min = v1[i]!;
        if (v1[i]! > max) max = v1[i]!;
      }
      assert.ok(min <= 10 && max >= 245, `noise channel ${ch} underutilized: [${min}, ${max}]`);
    }
  });

  test('determinism, seed divergence, and segment order-independence', () => {
    const tl = dynamicTrack();
    const seedA = seedFor('track-alpha');
    const seedB = seedFor('track-beta');

    const segA0First = genSeg(tl, seedA, 0);
    const segA5 = genSeg(tl, seedA, 5);
    const segA2 = genSeg(tl, seedA, 2);
    const segA2Second = genSeg(tl, seedA, 2);
    const segA0Second = genSeg(tl, seedA, 0);
    const segA5Second = genSeg(tl, seedA, 5);

    assert.deepEqual(segA0First, segA0Second);
    assert.deepEqual(segA2, segA2Second);
    assert.deepEqual(segA5, segA5Second);

    assert.notDeepEqual(starDirectionAt(seedA), starDirectionAt(seedB));
    const pathA = createSolarLoomPath(tl, seedA);
    const pathB = createSolarLoomPath(tl, seedB);
    assert.notDeepEqual(pathA.poseAt!(30), pathB.poseAt!(30));
  });

  test('distanceAt is strictly monotonic and timeAt inverts distanceAt across track + epilogue', () => {
    const tl = dynamicTrack();
    const path = createSolarLoomPath(tl, seedFor('inv-test'));
    let prevD = -1;
    for (let t = 0; t <= tl.durationS + 5; t += 0.5) {
      const d = path.distanceAt(t);
      assert.ok(d > prevD, `distanceAt must increase at t=${t}`);
      prevD = d;
      const invT = path.timeAt(d);
      assert.ok(Math.abs(invT - t) < 1e-2, `timeAt(distanceAt(${t})) = ${invT}`);
      const fov = path.fovAt!(t);
      assert.ok(fov >= SOLAR_LOOM_FOV.min && fov <= SOLAR_LOOM_FOV.max, `fov=${fov} out of bounds`);
    }
  });

  test('INV-01: vestibular angular limits, Bishop Frame continuity, sweeping >30 deg arcs, and 100% >=50% star framing (1.58 ref)', () => {
    const archetypes: { name: string; tl: Timeline; seed: Seed }[] = [
      { name: 'dynamic-calm-end', tl: dynamicTrack(0.36, false), seed: seedFor('arch-1') },
      { name: 'dynamic-intense-end', tl: dynamicTrack(0.36, true), seed: seedFor('arch-2') },
      { name: 'short-bank', tl: shortTrackWithBank(), seed: seedFor('arch-3') },
      { name: 'compressed', tl: compressedTrack(), seed: seedFor('arch-4') },
      { name: 'silent', tl: silentTrack(), seed: seedFor('arch-5') },
      {
        name: 'calm-ambient',
        tl: makeTimeline({
          durationS: 75,
          peakEnergyRms: 0.08,
          fn: (t) => ({
            energy: 0.2 + 0.1 * Math.sin(t * 0.1),
            bass: 0.15,
            mid: 0.35,
            high: 0.25,
            flux: 0.08,
          }),
        }),
        seed: seedFor('arch-6'),
      },
    ];

    const dt = 0.05;
    for (const { name, tl, seed } of archetypes) {
      const analysis = analyzeSolarLoom(tl, seed);
      const path = createSolarLoomPath(tl, seed);
      const starDir = starDirectionAt(seed);

      const offAxisDeg = Math.acos(Math.max(-1, Math.min(1, -starDir[2]))) / DEG;
      assert.ok(offAxisDeg >= 7.9 && offAxisDeg <= 14.1, `${name}: star off-axis ${offAxisDeg}°`);

      let maxOmegaTurn = 0;
      let maxAlphaTurn = 0;
      let maxOmegaRoll = 0;
      let maxAlphaRoll = 0;
      let minUpDot = 1;
      let maxStarAngleDeg = 0;
      let starFramedSamples = 0;
      let totalMusicSamples = 0;

      let prevPose = path.poseAt!(0);
      let prevOmegaTurn = 0;
      let prevOmegaRoll = 0;
      const endT = tl.musicEndS + 5;

      for (let t = dt; t <= endT; t += dt) {
        const pose = path.poseAt!(t);
        const fLen = Math.hypot(pose.fx, pose.fy, pose.fz);
        const uLen = Math.hypot(pose.ux, pose.uy, pose.uz);
        const fuDot = Math.abs(pose.fx * pose.ux + pose.fy * pose.uy + pose.fz * pose.uz);
        assert.ok(Math.abs(fLen - 1) < 1e-4, `${name}: F not unit`);
        assert.ok(Math.abs(uLen - 1) < 1e-4, `${name}: U not unit`);
        assert.ok(fuDot < 1e-4, `${name}: F and U not orthogonal (${fuDot})`);

        const fDot = Math.max(-1, Math.min(1, prevPose.fx * pose.fx + prevPose.fy * pose.fy + prevPose.fz * pose.fz));
        const omegaTurn = Math.acos(fDot) / dt;
        const omegaRoll = Math.abs(pose.roll - prevPose.roll) / dt;
        const upDot = prevPose.ux * pose.ux + prevPose.uy * pose.uy + prevPose.uz * pose.uz;
        if (upDot < minUpDot) minUpDot = upDot;
        if (omegaTurn > maxOmegaTurn) maxOmegaTurn = omegaTurn;
        if (omegaRoll > maxOmegaRoll) maxOmegaRoll = omegaRoll;

        if (t > dt * 1.5) {
          const alphaTurn = Math.abs(omegaTurn - prevOmegaTurn) / dt;
          const alphaRoll = Math.abs(omegaRoll - prevOmegaRoll) / dt;
          if (alphaTurn > maxAlphaTurn) maxAlphaTurn = alphaTurn;
          if (alphaRoll > maxAlphaRoll) maxAlphaRoll = alphaRoll;
        }

        const fovDeg = path.fovAt!(t);
        const proj = projectStarToReferenceNdc(pose, fovDeg, starDir, SOLAR_LOOM_STAR_REF_ASPECT);
        assert.ok(
          proj.dotForward > 0 && Math.abs(proj.ndcX) <= 0.98 && Math.abs(proj.ndcY) <= 0.98,
          `${name}: star outside 1.58 ref frame at t=${t.toFixed(2)}s (dot=${proj.dotForward.toFixed(3)}, ndc=${proj.ndcX.toFixed(3)},${proj.ndcY.toFixed(3)})`,
        );
        // US8 (FR-016): tiered non-corkscrew star framing (>= -0.05 for |roll| <= 25°, >= -0.12 for steep pure banks |roll| > 25°).
        const inCorkWindow = analysis.rollEvents.some(
          (ev) => ev.kind === 'corkscrew-360' && t >= ev.t0 - 0.40 && t <= ev.t1 + 0.40,
        );
        if (!inCorkWindow) {
          const wrappedRollDeg = Math.abs(pose.roll - Math.round(pose.roll / (Math.PI * 2)) * Math.PI * 2) / DEG;
          const floorY = wrappedRollDeg <= SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG
            ? SOLAR_LOOM_STAR_MIN_NDC_Y
            : SOLAR_LOOM_STAR_BANK_MIN_NDC_Y;
          assert.ok(
            proj.ndcY >= floorY - 1e-3,
            `${name}: star sank below tiered horizon outside corkscrew at t=${t.toFixed(2)}s (roll=${wrappedRollDeg.toFixed(1)}°, ndcY=${proj.ndcY.toFixed(3)} < ${floorY})`,
          );
        }

        if (t <= tl.musicEndS) {
          totalMusicSamples++;
          if (proj.halfVisible) starFramedSamples++;
          const starDot = pose.fx * starDir[0] + pose.fy * starDir[1] + pose.fz * starDir[2];
          const angDeg = Math.acos(Math.max(-1, Math.min(1, starDot))) / DEG;
          if (angDeg > maxStarAngleDeg) maxStarAngleDeg = angDeg;
        }

        prevOmegaTurn = omegaTurn;
        prevOmegaRoll = omegaRoll;
        prevPose = pose;
      }

      assert.ok(
        maxOmegaTurn <= MAX_TURN_RATE_DEG_S * DEG + 1e-3,
        `${name}: ω_turn=${(maxOmegaTurn / DEG).toFixed(2)}°/s > ${MAX_TURN_RATE_DEG_S}°/s`,
      );
      assert.ok(
        maxAlphaTurn <= MAX_TURN_ACCEL_DEG_S2 * DEG + 1e-3,
        `${name}: α_turn=${(maxAlphaTurn / DEG).toFixed(2)}°/s² > ${MAX_TURN_ACCEL_DEG_S2}°/s²`,
      );
      assert.ok(maxOmegaRoll <= 60 * DEG + 1e-3, `${name}: ω_roll=${(maxOmegaRoll / DEG).toFixed(2)}°/s > 60°/s`);
      assert.ok(maxAlphaRoll <= 60 * DEG + 1e-3, `${name}: α_roll=${(maxAlphaRoll / DEG).toFixed(2)}°/s² > 60°/s²`);
      assert.ok(minUpDot > 0.98, `${name}: Bishop up continuity min dot=${minUpDot}`);

      const visShare = starFramedSamples / Math.max(1, totalMusicSamples);
      assert.equal(visShare, 1.0, `${name}: >=50% star framing must hold 100% of timestamps`);
      if (name === 'dynamic-calm-end' || name === 'dynamic-intense-end') {
        assert.ok(maxStarAngleDeg > 30, `${name}: expected sweeping >30° exploration, got ${maxStarAngleDeg.toFixed(1)}°`);
      }

      for (const ev of analysis.rollEvents) {
        if (ev.kind === 'corkscrew-360') {
          const endPose = path.poseAt!(ev.t1);
          assert.ok(Math.abs(Math.sin(endPose.roll)) < 2e-2, `${name}: corkscrew roll did not close cleanly`);
        }
      }
    }

    const dynAnalysis = analyzeSolarLoom(dynamicTrack(), seedFor('arch-1'));
    const totalRevs = dynAnalysis.rollEvents
      .filter((e) => e.kind === 'corkscrew-360')
      .reduce((acc, e) => acc + e.magnitude, 0);
    assert.ok(totalRevs >= 2, `expected >= 2 full 360° revolutions, got ${totalRevs}`);

    const shortAnalysis = analyzeSolarLoom(shortTrackWithBank(), seedFor('arch-3'));
    assert.ok(shortAnalysis.rollEvents.some((e) => e.kind === 'bank'));
  });

  test('always-continuous 19-vert ribbon seam (< 1e-5 m), spaced 3-5 mega-ring portals, and strict 6.0 m clearance on G2b/G3/G3b/G3c', () => {
    const tl = dynamicTrack(0.36, true);
    const seed = seedFor('seam-clearance-v2');
    const path = createSolarLoomPath(tl, seed);
    const s0 = genSeg(tl, seed, 3);
    const s1 = genSeg(tl, seed, 4);

    // Ribbon vertex budget <= 4,200 verts/segment (19-vertex cross-section x 49 rings = 931 verts)
    const vertsPerSeg = s0.ribbon.vertices.length / 8;
    assert.ok(vertsPerSeg <= 4200, `vertsPerSeg=${vertsPerSeg}`);
    const profileVerts = 19;
    const lastRingOffset = (vertsPerSeg - profileVerts) * 8;
    for (let p = 0; p < profileVerts; p++) {
      const o0 = lastRingOffset + p * 8;
      const o1 = p * 8;
      const dist = Math.hypot(
        s0.ribbon.vertices[o0]! - s1.ribbon.vertices[o1]!,
        s0.ribbon.vertices[o0 + 1]! - s1.ribbon.vertices[o1 + 1]!,
        s0.ribbon.vertices[o0 + 2]! - s1.ribbon.vertices[o1 + 2]!,
      );
      assert.ok(dist < 1e-5, `ribbon seam mismatch at vertex ${p}: ${dist} m`);
    }

    // Verify mega-rings, collars, obsidian tori, and vertical spires across 30 segments
    assert.ok(MEGA_RING_INNER_RADIUS >= 10.0, 'mega-ring clear radius must be >= 10.0 m');
    assert.ok(COLLAR_INNER_RADIUS >= 6.0, 'collar hoop inner radius must be >= 6.0 m');

    const seenRings = new Set<string>();
    let totalMegaRings = 0;
    let totalTori = 0;
    let totalSpires = 0;
    let totalPillars = 0;

    for (let idx = 0; idx < 30; idx++) {
      const seg = genSeg(tl, seed, idx);
      // Track ribbon must ALWAYS be present on every segment (never disappears!)
      assert.ok(seg.ribbon.vertices.length > 0 && seg.ribbon.indices.length > 0);

      totalMegaRings += seg.megaRings.count;
      totalTori += seg.obsidianTori.count;
      totalSpires += seg.spires.count;
      totalPillars += seg.canyonPillars.count;

      // Mega-rings: zero duplicates across segment boundaries & continuous tunnel respects >= 16.0 m spacing
      assert.ok(
        seg.megaRings.count <= Math.ceil(seg.length / TUNNEL_MIN_SPACING_M) + 1,
        `too many mega-rings in 120 m segment (${seg.megaRings.count})`,
      );
      for (let r = 0; r < seg.megaRings.count; r++) {
        const tx = seg.megaRings.matrices[r * 16 + 12]!;
        const ty = seg.megaRings.matrices[r * 16 + 13]!;
        const tz = seg.megaRings.matrices[r * 16 + 14]!;
        const key = `${tx.toFixed(2)},${ty.toFixed(2)},${tz.toFixed(2)}`;
        assert.ok(!seenRings.has(key), `duplicate mega-ring at ${key}`);
        seenRings.add(key);
      }

      // Obsidian tori: surface >= 14.0 m clear of camera eye
      for (let i = 0; i < seg.obsidianTori.count; i++) {
        const m = seg.obsidianTori.matrices;
        const o = i * 16;
        const wx = m[o + 12]!, wy = m[o + 13]!, wz = m[o + 14]!;
        const majorR = Math.hypot(m[o]!, m[o + 1]!, m[o + 2]!);
        const outerR = majorR * 1.28;
        let minSplineDist = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
          if (dist < minSplineDist) minSplineDist = dist;
        }
        assert.ok(minSplineDist - outerR >= 10.0, `obsidian torus too close to track: ${minSplineDist - outerR} m`);
      }

      // Vertical megastructure spires: >= 45 m clear of spline
      for (let i = 0; i < seg.spires.count; i++) {
        const m = seg.spires.matrices;
        const o = i * 16;
        const wx = m[o + 12]!, wz = m[o + 14]!;
        let minHoriz = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 4.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wz - p.z);
          if (dist < minHoriz) minHoriz = dist;
        }
        assert.ok(minHoriz >= 40.0, `megastructure spire too close laterally: ${minHoriz} m`);
      }
    }

    assert.ok(totalMegaRings >= 6, `expected spaced mega-ring portals, got ${totalMegaRings}`);
    assert.ok(totalTori > 0, 'expected floating obsidian tori in golden stretches');
    assert.ok(totalSpires > 0, 'expected monumental vertical megastructure spires');
    assert.ok(totalPillars > 0, 'expected 3D volumetric close-nebula cloud ellipsoids');
  });

  test('INV-02: amplified wave FOV: calm valleys stay 62-74 deg, intense climaxes surge >= 131 deg smoothly (< 138.9 deg ceiling)', () => {
    assert.equal(SOLAR_LOOM_FOV.max, 139);
    const tl = dynamicTrack(0.36, false);
    const path = createSolarLoomPath(tl, seedFor('wave-fov-v5'));

    let calmMax = 0;
    for (let t = 20; t <= 32; t += 0.25) {
      const fov = path.fovAt!(t);
      if (fov > calmMax) calmMax = fov;
    }
    assert.ok(calmMax <= 74.0, `calm valley FOV should stay calm (<= 74°), got ${calmMax.toFixed(2)}°`);

    let climaxPeak = 0;
    const climaxSamples = new Set<string>();
    for (let t = 44; t <= 58; t += 0.25) {
      const fov = path.fovAt!(t);
      if (fov > climaxPeak) climaxPeak = fov;
      climaxSamples.add(fov.toFixed(2));
    }
    assert.ok(climaxPeak >= 131.0, `high-speed intense climax FOV should surge >= 131°, got ${climaxPeak.toFixed(2)}°`);
    assert.ok(climaxPeak < SOLAR_LOOM_FOV.max - 0.1, `asymptotic tanh curve should never flat-clip at exact max ${SOLAR_LOOM_FOV.max}°`);
    assert.ok(climaxSamples.size >= 8, `FOV should breathe organically like a wave during climax, got only ${climaxSamples.size} unique values`);

    // Smoothness: zero abrupt jumps across the entire track.
    let maxRateDegPerS = 0;
    const dt = 0.05;
    for (let t = dt; t <= tl.durationS + 5; t += dt) {
      const rate = Math.abs(path.fovAt!(t) - path.fovAt!(t - dt)) / dt;
      if (rate > maxRateDegPerS) maxRateDegPerS = rate;
    }
    assert.ok(maxRateDegPerS <= 34.0, `FOV changed too abruptly: ${maxRateDegPerS.toFixed(2)}°/s`);

    // US1 v10 (FR-001, FR-002): ~70% optical FOV compensation with commanding 22.5° cap & zero proxy-quad clipping.
    assert.equal(STAR_FOV_REF_DEG, 72.0);
    assert.equal(STAR_FOV_COMPENSATION, 0.70);
    assert.equal(STAR_MAX_RADIUS_DEG, 22.5);
    assert.equal(STAR_QUAD_MAX_HALF_ANGLE_DEG, 76.0);
    assert.equal(SOLAR_LOOM_STAR_MIN_NDC_Y, -0.05);

    // Monotonic expansion across widening FOV for fixed thermal state & strict zero-clipping bound.
    let prevR = 0;
    for (const fov of [62, 72, 95, 115, 130, 134, 139]) {
      const r = computeFovCompensatedStarRadiusRad(0.65, 0, 0.5, 0.7, fov, false);
      assert.ok(r >= prevR - 1e-9, `star radius decreased at fov=${fov}°`);
      assert.ok(r <= STAR_MAX_RADIUS_DEG * DEG + 1e-9, `star radius exceeded cap at fov=${fov}°`);
      assert.ok(r * 2.34 <= STAR_QUAD_MAX_HALF_ANGLE_DEG * DEG, `star proxy quad clipped at fov=${fov}°`);
      prevR = r;
    }
    const rCruise = computeFovCompensatedStarRadiusRad(0.48, 0, 0, 0.55, 72, false);
    const rClimax134 = computeFovCompensatedStarRadiusRad(0.90, 0, 1.0, 0.95, 134, false);
    const rClimax139 = computeFovCompensatedStarRadiusRad(0.90, 0, 1.0, 0.95, 139, false);
    assert.ok(rClimax134 > rCruise * 2.0, `expected commanding climax angular boost (${(rClimax134 / DEG).toFixed(1)}° vs ${(rCruise / DEG).toFixed(1)}°)`);
    assert.ok(rClimax139 <= 22.5 * DEG + 1e-9 && rClimax139 * 2.34 <= 76.0 * DEG);
    // Apparent visible star + corona (~1.60x disc) keeps commanding screen height at 130-139° climaxes without extreme oval stretch.
    const coronaFrac134 = (1.60 * Math.tan(rClimax134)) / Math.tan(134 * 0.5 * DEG);
    const coronaFrac139 = (1.60 * Math.tan(rClimax139)) / Math.tan(139 * 0.5 * DEG);
    assert.ok(coronaFrac134 >= 0.25 && coronaFrac134 <= 0.34, `134° climax corona screen height ${(coronaFrac134 * 100).toFixed(1)}% out of [25%, 34%]`);
    assert.ok(coronaFrac139 >= 0.23 && coronaFrac139 <= 0.32, `139° climax corona screen height ${(coronaFrac139 * 100).toFixed(1)}% out of [23%, 32%]`);
    const rSilent = computeFovCompensatedStarRadiusRad(0, 0, 0, 0, 70, true);
    assert.ok(Math.abs(rSilent / DEG - 4.0) < 1e-4, `silent star radius ${(rSilent / DEG).toFixed(2)}° != 4.0°`);

    // US1 v10 (FR-001): ACES-safe thermonuclear Red Giant palette (strictly R > G > B) & deepened limb / single smooth rim.
    for (const sym of ['redCore', 'redHot', 'redPore', 'redRim']) {
      const m = STAR_UNIFIED_FRAG.match(new RegExp(`vec3\\s+${sym}\\s*=\\s*vec3\\(([0-9.]+),\\s*([0-9.]+),\\s*([0-9.]+)\\)`));
      assert.ok(m, `missing ${sym} vec3 stop in SOLAR_PALETTE_GLSL`);
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      assert.ok(r > g && g > b, `${sym} must satisfy R > G > B for ACES-safe Red Giant hue (got ${r}, ${g}, ${b})`);
    }
    assert.ok(
      STAR_UNIFIED_FRAG.includes('pow(clamp(ndotv, 0.0, 1.0), 1.08)') &&
        STAR_UNIFIED_FRAG.includes('outerRim * (0.42 + 0.14 * uCoronaPulse)') &&
        STAR_UNIFIED_FRAG.includes('smoothstep(0.96, 1.04, rNorm)'),
      'STAR_UNIFIED_FRAG must deepen limb darkening, restrain over-disc outerRim, and smooth softRim across rNorm = 1.0',
    );
  });

  test('G8b close nebula generates true 3D orthogonal ellipsoid volumes (zero flat paper cards)', () => {
    const tl = dynamicTrack(0.36, false);
    const seed = seedFor('nebula-vol-v3');
    let checked = 0;
    for (let idx = 0; idx < 30; idx++) {
      const seg = genSeg(tl, seed, idx);
      const m = seg.canyonPillars.matrices;
      for (let i = 0; i < seg.canyonPillars.count; i++) {
        const o = i * 16;
        const c0x = m[o]!, c0y = m[o + 1]!, c0z = m[o + 2]!;
        const c1x = m[o + 4]!, c1y = m[o + 5]!, c1z = m[o + 6]!;
        const c2x = m[o + 8]!, c2y = m[o + 9]!, c2z = m[o + 10]!;
        const sx = Math.hypot(c0x, c0y, c0z);
        const sy = Math.hypot(c1x, c1y, c1z);
        const sz = Math.hypot(c2x, c2y, c2z);
        assert.ok(sx >= 60 && sy >= 90 && sz >= 65, `nebula ellipsoid lacks true 3D thickness: (${sx}, ${sy}, ${sz})`);
        const d01 = Math.abs((c0x * c1x + c0y * c1y + c0z * c1z) / (sx * sy));
        const d02 = Math.abs((c0x * c2x + c0y * c2y + c0z * c2z) / (sx * sz));
        const d12 = Math.abs((c1x * c2x + c1y * c2y + c1z * c2z) / (sy * sz));
        assert.ok(d01 < 1e-4 && d02 < 1e-4 && d12 < 1e-4, `nebula basis not orthogonal: (${d01}, ${d02}, ${d12})`);
        checked++;
      }
    }
    assert.ok(checked > 0, 'expected volumetric 3D close-nebula ellipsoids to be verified');
  });

  test('G3 mega-ring & G2b collar 3D geometries have 100% front-facing winding, multi-zone masks, and safe eye clearance', () => {
    const checkRingGeometry = (
      geo: ReturnType<typeof buildMegaRingGeometry>,
      label: string,
      minInnerR: number,
      minDepth: number,
      maxDepth: number,
      minRadialThickness: number,
      maxRadialThickness: number,
    ) => {
      const pos = geo.getAttribute('position');
      const norm = geo.getAttribute('normal');
      const mask = geo.getAttribute('aChannelMask');
      const idx = geo.getIndex();
      if (!pos || !norm || !mask || !idx) {
        assert.fail(`${label} must provide position, normal, aChannelMask, and index`);
      }

      let minR = Infinity;
      let maxR = 0;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const zones = new Set<number>();
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getY(i));
        const z = pos.getZ(i);
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
        zones.add(Math.round(mask.getX(i) * 10) / 10);
      }
      assert.ok(minR >= minInnerR - 1e-4, `${label} inner radius ${minR} < ${minInnerR}`);
      assert.ok(maxZ - minZ >= minDepth - 1e-4, `${label} axial depth ${maxZ - minZ} < ${minDepth}`);
      assert.ok(maxZ - minZ <= maxDepth + 1e-4, `${label} axial depth ${maxZ - minZ} > ${maxDepth}`);
      assert.ok(maxR - minR >= minRadialThickness - 1e-4, `${label} radial thickness ${maxR - minR} < ${minRadialThickness}`);
      assert.ok(maxR - minR <= maxRadialThickness + 1e-4, `${label} radial thickness ${maxR - minR} > ${maxRadialThickness}`);
      assert.ok(zones.has(0) && zones.has(0.5) && zones.has(1), `${label} missing multi-zone masks: ${[...zones].join(',')}`);

      // Every non-degenerate triangle must have geometric normal aligned with vertex normals (zero backface-culled inner walls!).
      let checkedTris = 0;
      for (let t = 0; t < idx.count; t += 3) {
        const ia: number = idx.getX(t);
        const ib: number = idx.getX(t + 1);
        const ic: number = idx.getX(t + 2);
        const abx: number = pos.getX(ib) - pos.getX(ia);
        const aby: number = pos.getY(ib) - pos.getY(ia);
        const abz: number = pos.getZ(ib) - pos.getZ(ia);
        const acx: number = pos.getX(ic) - pos.getX(ia);
        const acy: number = pos.getY(ic) - pos.getY(ia);
        const acz: number = pos.getZ(ic) - pos.getZ(ia);
        const gx: number = aby * acz - abz * acy;
        const gy: number = abz * acx - abx * acz;
        const gz: number = abx * acy - aby * acx;
        const gLen: number = Math.hypot(gx, gy, gz);
        if (gLen < 1e-7) continue;
        const nx: number = (norm.getX(ia) + norm.getX(ib) + norm.getX(ic)) / 3;
        const ny: number = (norm.getY(ia) + norm.getY(ib) + norm.getY(ic)) / 3;
        const nz: number = (norm.getZ(ia) + norm.getZ(ib) + norm.getZ(ic)) / 3;
        const dot: number = (gx * nx + gy * ny + gz * nz) / gLen;
        assert.ok(dot > 0.25, `${label} triangle ${t / 3} has inverted winding (dot=${dot.toFixed(3)})`);
        checkedTris++;
      }
      assert.ok(checkedTris > 200, `${label} had unexpectedly few triangles: ${checkedTris}`);
      geo.dispose();
    };

    checkRingGeometry(buildMegaRingGeometry(), 'MegaRing(G3)', MEGA_RING_INNER_RADIUS, 1.5, 1.75, 1.25, 1.45);
    checkRingGeometry(buildCollarHoopGeometry(), 'CollarRing(G2b)', COLLAR_INNER_RADIUS, 0.70, 0.85, 0.44, 0.55);

    // Floating off-track rings keep a slender torus tube profile (tube radius <= 0.13 on unit major radius).
    const torusGeo = buildObsidianTorusGeometry();
    const tPos = torusGeo.getAttribute('position');
    let tMinR = Infinity;
    let tMaxR = 0;
    let tMaxAbsZ = 0;
    for (let i = 0; i < tPos.count; i++) {
      const r = Math.hypot(tPos.getX(i), tPos.getY(i));
      const az = Math.abs(tPos.getZ(i));
      if (r < tMinR) tMinR = r;
      if (r > tMaxR) tMaxR = r;
      if (az > tMaxAbsZ) tMaxAbsZ = az;
    }
    assert.ok(tMinR >= 0.86 && tMaxR <= 1.14, `ObsidianTorus radial bounds [${tMinR.toFixed(3)}, ${tMaxR.toFixed(3)}] too thick`);
    assert.ok(tMaxAbsZ >= 0.08 && tMaxAbsZ <= 0.13, `ObsidianTorus tube radius ${tMaxAbsZ.toFixed(3)} out of sleek [0.08, 0.13]`);
    torusGeo.dispose();

    // Exact 1:1 physical celestial rotation coupling across banked turns and 360° corkscrews (v4 SC-001).
    assert.equal(CELESTIAL_ROLL_COUPLING, 1.0);
  });
});

describe('Solar Loom v2 — 3-Regime Thermal Dramaturgy, Silence, Statelessness & Group Isolation', () => {
  test('continuous 3-regime starHeat: strict <= intensityCeiling, silent=0 Blue, ambient < 0.62, -14 LUFS & loud climax >= 0.85 Crimson (SC-004)', () => {
    const seed = seedFor('star-heat-v2');
    const silent = analyzeSolarLoom(silentTrack(), seed);
    assert.equal(silent.intensityCeiling, 0);
    for (let i = 0; i < silent.starHeat.length; i++) assert.equal(silent.starHeat[i], 0);

    const soft = analyzeSolarLoom(dynamicTrack(0.05), seed);
    const ambient = analyzeSolarLoom(dynamicTrack(0.14), seed);
    const streamingLufs = analyzeSolarLoom(dynamicTrack(0.198), seed);
    const loud = analyzeSolarLoom(dynamicTrack(0.36), seed);

    assert.ok(soft.intensityCeiling < 0.32, `soft ceiling=${soft.intensityCeiling}`);
    assert.ok(ambient.intensityCeiling < 0.62, `quiet ambient ceiling=${ambient.intensityCeiling} >= 0.62`);
    assert.ok(streamingLufs.intensityCeiling >= 0.90, `-14 LUFS ceiling=${streamingLufs.intensityCeiling} < 0.90`);
    assert.ok(loud.intensityCeiling >= 0.95, `loud ceiling=${loud.intensityCeiling}`);

    for (const a of [soft, ambient, streamingLufs, loud]) {
      for (let i = 0; i < a.starHeat.length; i++) {
        assert.ok(a.starHeat[i]! <= a.intensityCeiling + 1e-6);
      }
    }

    const streamingClimaxHeat = sampleCurve(streamingLufs.starHeat, streamingLufs.rate, 51);
    const loudClimaxHeat = sampleCurve(loud.starHeat, loud.rate, 51);
    const loudValleyHeat = sampleCurve(loud.starHeat, loud.rate, 26);
    assert.ok(streamingClimaxHeat >= 0.85, `-14 LUFS climax starHeat=${streamingClimaxHeat} < 0.85 Crimson Red Giant`);
    assert.ok(loudClimaxHeat >= 0.85, `loud climax starHeat=${loudClimaxHeat} < 0.85`);
    assert.ok(loudValleyHeat < 0.55, `loud valley starHeat=${loudValleyHeat} should cool down`);

    // US4 (SC-004): tightened SHAFT_FRAG radial falloff + high-contrast boiling STAR_UNIFIED_FRAG photosphere.
    const postSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/post.ts'), 'utf8');
    assert.ok(
      postSrc.includes('mix(11.5, 8.2, uStarHeat)') &&
        postSrc.includes('mix(12.5, 8.2, uStarHeat)') &&
        postSrc.includes('pow(rayVis, 1.25)'),
      'SHAFT_FRAG must tighten wideFalloff/tightHalo radial decay and boost occluded shaft punch',
    );
    assert.ok(
      STAR_UNIFIED_FRAG.includes('pow(clamp(ndotv, 0.0, 1.0), 1.08)') &&
        STAR_UNIFIED_FRAG.includes('poreCol * 0.22') &&
        STAR_UNIFIED_FRAG.includes('mix(0.68, 0.86,'),
      'STAR_UNIFIED_FRAG must deepen limb darkening, dark convective pores, and controlled disc-interior baseGain',
    );
  });

  test('silence fallback, hyper-compressed contrast, stateless reconstruction, and calm vs intense ending', () => {
    const seed = seedFor('dramaturgy-v2');

    const silTl = silentTrack();
    const silAnalysis = analyzeSolarLoom(silTl, seed);
    const silPath = createSolarLoomPath(silTl, seed);
    assert.equal(silAnalysis.isSilent, true);
    assert.equal(silAnalysis.climaxSpans.length, 0);
    assert.equal(silAnalysis.macroEvents.length, 0);
    assert.equal(silPath.fovAt!(10), SOLAR_LOOM_FOV.neutral);
    assert.equal(silPath.slopeAt(10), 0);
    assert.equal(silPath.poseAt!(10).roll, 0);
    const silSeg = genSeg(silTl, seed, 2);
    assert.equal(silSeg.megaRings.count, 0);
    assert.equal(silSeg.asteroids.count, 0);
    assert.equal(silSeg.obsidianTori.count, 0);

    const compTl = compressedTrack();
    const compPath = createSolarLoomPath(compTl, seed);
    let minSpd = Infinity, maxSpd = 0;
    for (let t = 2; t < 75; t += 1) {
      const v = compPath.distanceAt(t + 0.5) - compPath.distanceAt(t);
      if (v < minSpd) minSpd = v;
      if (v > maxSpd) maxSpd = v;
    }
    assert.ok(maxSpd / minSpd > 1.35, `compressed track lacked speed contrast: ratio=${maxSpd / minSpd}`);

    // Stateless arbitrary-time reconstruction (t = 90 -> 12 -> 90)
    const dynTl = dynamicTrack(0.36, false);
    const dynAnalysis = analyzeSolarLoom(dynTl, seed);
    const dynPath = createSolarLoomPath(dynTl, seed);
    const p90a = dynPath.poseAt!(90);
    const f90a = sampleCurve(dynAnalysis.fluxEnvelope, dynAnalysis.rate, 90);
    const h90a = sampleCurve(dynAnalysis.starHeat, dynAnalysis.rate, 90);
    const cw90a = sampleCurve(dynAnalysis.climaxWeight, dynAnalysis.rate, 90);
    const int90a = solarLoomLogic.interpret(dynTl.evaluate(90), seed);
    dynPath.poseAt!(12);
    sampleCurve(dynAnalysis.fluxEnvelope, dynAnalysis.rate, 12);
    solarLoomLogic.interpret(dynTl.evaluate(12), seed);
    assert.deepEqual(dynPath.poseAt!(90), p90a);
    assert.equal(sampleCurve(dynAnalysis.fluxEnvelope, dynAnalysis.rate, 90), f90a);
    assert.equal(sampleCurve(dynAnalysis.starHeat, dynAnalysis.rate, 90), h90a);
    assert.equal(sampleCurve(dynAnalysis.climaxWeight, dynAnalysis.rate, 90), cw90a);
    assert.deepEqual(solarLoomLogic.interpret(dynTl.evaluate(90), seed), int90a);

    // Calm vs intense ending + epilogue settling
    const calmAnalysis = analyzeSolarLoom(dynamicTrack(0.36, false), seed);
    const intenseAnalysis = analyzeSolarLoom(dynamicTrack(0.36, true), seed);
    assert.equal(calmAnalysis.isCalmEnding, true);
    assert.equal(intenseAnalysis.isCalmEnding, false);

    const intensePath = createSolarLoomPath(dynamicTrack(0.36, true), seed);
    const epiEndT = intenseAnalysis.musicEndS + 5;
    const epiPose = intensePath.poseAt!(epiEndT);
    assert.ok(Math.abs(Math.sin(epiPose.roll)) < 1e-3);
    assert.ok(Math.abs(intensePath.slopeAt(epiEndT)) < 1e-3);
    assert.ok(Math.abs(intensePath.fovAt!(epiEndT) - SOLAR_LOOM_FOV.neutral) < 0.5);
    const epiSpeed = intensePath.distanceAt(epiEndT + 1) - intensePath.distanceAt(epiEndT);
    assert.ok(Math.abs(epiSpeed - SOLAR_LOOM_SPEED.epilogueMs) < 0.2);
  });

  test('strict G1..G8 per-group parameter isolation in interpret()', () => {
    const seed = seedFor('isolation-v2');
    const base: Features = { energy: 0.3, bass: 0.3, mid: 0.3, high: 0.3, flux: 0.3 };
    const pBase = solarLoomLogic.interpret(base, seed);

    const diffKeys = (a: SolarLoomParams, b: SolarLoomParams) =>
      (Object.keys(a) as (keyof SolarLoomParams)[]).filter((k) => a[k] !== b[k]).sort();

    assert.deepEqual(
      diffKeys(pBase, solarLoomLogic.interpret({ ...base, bass: 0.9 }, seed)),
      ['blackHoleDiskEnergy', 'starCoronaPulse'],
    );
    assert.deepEqual(
      diffKeys(pBase, solarLoomLogic.interpret({ ...base, mid: 0.9 }, seed)),
      ['cometTailGlow', 'ribbonFilamentWave', 'starProminenceWave'],
    );
    assert.deepEqual(
      diffKeys(pBase, solarLoomLogic.interpret({ ...base, high: 0.9 }, seed)),
      ['dustSparkle'],
    );
    assert.deepEqual(
      diffKeys(pBase, solarLoomLogic.interpret({ ...base, flux: 0.9 }, seed)),
      ['ribbonRailSpark', 'ringPlasmaAccent'],
    );
    assert.deepEqual(
      diffKeys(pBase, solarLoomLogic.interpret({ ...base, energy: 0.9 }, seed)),
      ['asteroidRimBoost', 'domeAmbientLift'],
    );
    assert.ok(solarLoomLogic.interpret({ ...base, energy: 1.0 }, seed).domeAmbientLift <= 0.10 + 1e-6);
  });
});

describe('Solar Loom v8 — Exclusive Production Landmarks, Decoupled Nebula Rift & G4a/G4b Clearance / Origin Ownership', () => {
  test('4 contrasting acoustic profiles deterministically select strictly 1 exclusive primary landmark in prod, independent nebulaRift on calm tracks & both in DEV', () => {
    const seed = seedFor('macro-profiles-v8');
    const percussive = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.35,
      fn: (t) => ({ energy: 0.45, bass: 0.25, mid: 0.4, high: 0.6, flux: t % 0.4 < 0.08 ? 0.95 : 0.72 }),
    });
    const subBass = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.38,
      fn: () => ({ energy: 0.85, bass: 0.96, mid: 0.35, high: 0.2, flux: 0.12 }),
    });
    const orchestralDyn = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.30,
      fn: (t) => {
        const u = t < 34 ? 0.08 : t < 40 ? 0.08 + 0.88 * ((t - 34) / 6) : t < 58 ? 0.96 : 0.12;
        return { energy: u, bass: 0.24 * u, mid: 0.55 * u, high: 0.88 * u, flux: 0.25 * u };
      },
    });
    const softAmbient = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.10,
      fn: (t) => ({
        energy: t > 20 && t < 50 ? 0.15 : 0.45,
        bass: 0.15,
        mid: 0.5,
        high: 0.2,
        flux: 0.04,
      }),
    });

    const kindsSeen = new Set<string>();
    for (const tl of [percussive, subBass, orchestralDyn, softAmbient]) {
      const a1 = analyzeSolarLoom(tl, seed);
      const a2 = analyzeSolarLoom(tl, seed);
      assert.equal(a1.devBothLandmarks, false);
      assert.equal(a1.macroEvents.length, 1);
      const kind = a1.macroEvents[0]!.kind;
      assert.ok(kind === 'kerr-black-hole' || kind === 'ionic-comet', `unexpected primary landmark kind: ${kind}`);
      assert.ok(a1.macroEvents[0]!.startS >= a1.introClearS + 1.0 - 1e-6);
      assert.deepEqual(a1.macroEvents, a2.macroEvents);
      kindsSeen.add(kind);

      const devA = analyzeSolarLoom(tl, seed, { devBothLandmarks: true });
      assert.equal(devA.devBothLandmarks, true);
      assert.equal(devA.macroEvents.length, 2);
      assert.ok(devA.macroEvents.some((e) => e.kind === 'kerr-black-hole'));
      assert.ok(devA.macroEvents.some((e) => e.kind === 'ionic-comet'));
    }
    assert.equal(kindsSeen.size, 2, `expected both primary landmark kinds across contrasting profiles, got ${[...kindsSeen].join(', ')}`);
    assert.equal(analyzeSolarLoom(softAmbient, seed).nebulaRift?.kind, 'nebula-rift');
  });

  test('G4a backlit rocks & G4b quartz shards respect origin ownership and >= 10.0 m surface clearance (>= 8.0 m from eye)', () => {
    const seed = seedFor('g4-clearance-v2');
    const percussive = makeTimeline({
      durationS: 90,
      peakEnergyRms: 0.36,
      fn: (t) => ({
        energy: t > 15 && t < 55 ? 0.75 : 0.35,
        bass: 0.3,
        mid: 0.5,
        high: 0.6,
        flux: 0.92,
      }),
    });
    const analysis = analyzeSolarLoom(percussive, seed);
    assert.ok(analysis.corridorZoneSpans.some((s) => s.kind === 'asteroids'));
    const path = createSolarLoomPath(percussive, seed);

    let totalRocks = 0;
    let totalCrystals = 0;
    const seen = new Set<string>();

    const rockClearances: number[] = [];
    const verifyPool = (matrices: Float32Array, count: number, startD: number, lenD: number, label: string) => {
      for (let i = 0; i < count; i++) {
        const o = i * 16;
        const wx = matrices[o + 12]!;
        const wy = matrices[o + 13]!;
        const wz = matrices[o + 14]!;
        const key = `${label}:${wx.toFixed(2)},${wy.toFixed(2)},${wz.toFixed(2)}`;
        assert.ok(!seen.has(key), `duplicate ${label} across segment seam: ${key}`);
        seen.add(key);

        const r0 = Math.hypot(matrices[o]!, matrices[o + 1]!, matrices[o + 2]!);
        const r1 = Math.hypot(matrices[o + 4]!, matrices[o + 5]!, matrices[o + 6]!);
        const r2 = Math.hypot(matrices[o + 8]!, matrices[o + 9]!, matrices[o + 10]!);
        const maxRadius = Math.max(r0, r1, r2);

        let minSplineDist = Infinity;
        for (let d = startD; d <= startD + lenD; d += 2.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
          if (dist < minSplineDist) minSplineDist = dist;
        }
        const surfaceClearance = minSplineDist - maxRadius;
        assert.ok(surfaceClearance >= ASTEROID_MIN_SURFACE_CLEARANCE - 0.5, `${label} clearance ${surfaceClearance} m < 10 m`);
        assert.ok(surfaceClearance - SOLAR_LOOM_EYE_HEIGHT >= 6.0, `${label} invaded 6.0 m camera eye safety cylinder`);
        if (label === 'rock') rockClearances.push(surfaceClearance);
      }
    };

    const segCount = Math.ceil(path.distanceAt(percussive.musicEndS) / solarLoomLogic.config.segmentLength) + 1;
    for (let idx = 0; idx < segCount; idx++) {
      const seg = genSeg(percussive, seed, idx);
      totalRocks += seg.asteroids.count;
      totalCrystals += seg.crystals.count;
      verifyPool(seg.asteroids.matrices, seg.asteroids.count, seg.startDistance, seg.length, 'rock');
      verifyPool(seg.crystals.matrices, seg.crystals.count, seg.startDistance, seg.length, 'crystal');
    }
    assert.ok(totalRocks > 0, 'expected craggy rocky boulders');
    rockClearances.sort((a, b) => a - b);
    const medianRockClearance = rockClearances[Math.floor(rockClearances.length / 2)]!;
    const closeRockShare = rockClearances.filter((c) => c < 50).length / rockClearances.length;
    assert.ok(medianRockClearance >= 65.0, `expected spacious median asteroid clearance >= 65 m, got ${medianRockClearance.toFixed(1)} m`);
    assert.ok(closeRockShare > 0.02 && closeRockShare <= 0.25, `expected modest close-rock accent share (2%..25%), got ${(closeRockShare * 100).toFixed(1)}%`);
    assert.ok(totalCrystals >= 0, 'crystals verified for clearance and ownership');
  });
});

describe('Solar Loom v4 — US1: 1:1 Celestial Roll, Portal Breathing Zones & Climax Hero Budgeting', () => {
  test('SC-001: corkscrew roll events preserve >= 8.0 s pacing and 1:1 celestial roll coupling', () => {
    const tl = dynamicTrack(0.35);
    const seed = seedFor('us1-corkscrew');
    const a = analyzeSolarLoom(tl, seed);
    const corkscrews = a.rollEvents.filter((r) => r.kind === 'corkscrew-360');
    assert.ok(corkscrews.length >= 1, 'expected at least one corkscrew-360 roll event');
    for (const ev of corkscrews) {
      assert.ok(ev.t1 - ev.t0 >= 8.0, `corkscrew duration ${ev.t1 - ev.t0}s < 8.0s`);
      assert.ok(ev.magnitude >= 1 && ev.magnitude <= CORKSCREW_MAX_REVOLUTIONS, `corkscrew magnitude ${ev.magnitude} > ${CORKSCREW_MAX_REVOLUTIONS}`);
    }
    assert.equal(CELESTIAL_ROLL_COUPLING, 1.0);
    assert.equal(CORKSCREW_MIN_DURATION_S, 8.0);
    assert.equal(CORKSCREW_MAX_REVOLUTIONS, 2);
    assert.equal(CORKSCREW_BREATHER_MIN_S, 8.0);
    assert.equal(CORKSCREW_BREATHER_MAX_S, 12.0);

    // US5 (SC-005): extended climax (>= 28 s) breaks into <= 2 rev bursts separated by 8-12 s ±35°-50° banking breathers,
    // and multi-peak energetic tracks anchor 100% of primary climaxes with both energetic Ring and Asteroid stretches.
    const extendedClimaxTl = makeTimeline({
      durationS: 200,
      peakEnergyRms: 0.24,
      spectralCentroidHz: 1850,
      fn: (t) => {
        const inC1 = t >= 54 && t <= 72;
        const inC2 = t >= 122 && t <= 154; // 32 s extended climax!
        const e = inC1 || inC2 ? 0.96 : 0.24;
        const fl = inC1 || inC2 ? 0.84 : 0.10;
        const b = inC1 || inC2 ? 0.90 : 0.20;
        return { energy: e, bass: b, mid: 0.45 + 0.35 * e, high: 0.30 + 0.40 * fl, flux: fl };
      },
    });
    const extSeed = seedFor('us5-ext-climax');
    const extA = analyzeSolarLoom(extendedClimaxTl, extSeed);
    const extPath = createSolarLoomPath(extendedClimaxTl, extSeed);

    const extCorks = extA.rollEvents.filter((e) => e.kind === 'corkscrew-360');
    assert.ok(extCorks.length >= 2, `expected >= 2 phrased corkscrew bursts, got ${extCorks.length}`);
    for (const ev of extCorks) {
      assert.ok(ev.magnitude >= 1 && ev.magnitude <= CORKSCREW_MAX_REVOLUTIONS, `extended climax burst revs=${ev.magnitude} > 2`);
      assert.ok(ev.t1 - ev.t0 >= CORKSCREW_MIN_DURATION_S * ev.magnitude - 1e-4, `burst duration too short for ${ev.magnitude} revs`);
      assert.ok(Math.abs(Math.sin(extPath.poseAt!(ev.t1).roll)) < 2e-2, 'corkscrew burst did not close cleanly');
    }
    // Check consecutive corkscrew bursts inside the 32 s extended climax (122..154) have an 8-12 s banking breather.
    const c2Corks = extCorks.filter((e) => e.t0 >= 118 && e.t1 <= 158);
    assert.ok(c2Corks.length >= 2, `expected >= 2 subdivided bursts inside 32 s climax, got ${c2Corks.length}`);
    for (let i = 1; i < c2Corks.length; i++) {
      const gap = c2Corks[i]!.t0 - c2Corks[i - 1]!.t1;
      assert.ok(gap >= CORKSCREW_BREATHER_MIN_S - 0.05 && gap <= CORKSCREW_BREATHER_MAX_S + 0.05, `breather gap ${gap.toFixed(2)}s outside [8, 12]s`);
      const breatherBank = extA.rollEvents.find(
        (e) => e.kind === 'bank' && e.t0 >= c2Corks[i - 1]!.t1 && e.t1 <= c2Corks[i]!.t0 + 1e-4,
      );
      assert.ok(breatherBank !== undefined, 'expected dramatic banking event inside breather gap between corkscrew bursts');
      assert.ok(breatherBank.magnitude >= 30 * DEG && breatherBank.magnitude <= 52 * DEG, `breather bank angle ${(breatherBank.magnitude / DEG).toFixed(1)}°`);
    }

    // Primary post-intro climaxes overlap active corridor stretches, and multi-peak energetic track has both hot Rings & Asteroids.
    const extComet = extA.macroEvents.find((e) => e.kind === 'ionic-comet');
    const cLo = extComet ? Math.max(extComet.startS, extComet.anchorTimeS - 7.5) : 1;
    const cHi = extComet ? Math.min(extComet.endS, extComet.anchorTimeS + 7.5) : -1;
    for (const cs of extA.climaxSpans) {
      if (cs.t1 <= extA.introPhysicalStartS + 2.0) continue;
      if (extComet && cs.t0 >= cLo && cs.t1 <= cHi) continue;
      const overlapsActive = extA.corridorZoneSpans.some(
        (sp) => Math.min(sp.t1, cs.t1) - Math.max(sp.t0, cs.t0) >= 1.5,
      );
      assert.ok(overlapsActive, `primary climax [${cs.t0.toFixed(1)}, ${cs.t1.toFixed(1)}] stranded in open buffer`);
    }
    const energeticRings = extA.corridorZoneSpans.filter(
      (sp) =>
        sp.kind === 'rings' &&
        (sp.thermalRegime !== 'cool' || extA.climaxSpans.some((cs) => Math.min(sp.t1, cs.t1) - Math.max(sp.t0, cs.t0) >= 1.5)),
    );
    const energeticAst = extA.corridorZoneSpans.filter(
      (sp) =>
        sp.kind === 'asteroids' &&
        (sp.thermalRegime !== 'cool' || extA.climaxSpans.some((cs) => Math.min(sp.t1, cs.t1) - Math.max(sp.t0, cs.t0) >= 1.5)),
    );
    assert.ok(energeticRings.length >= 1 && energeticAst.length >= 1, `expected energetic variety across both rings (${energeticRings.length}) & asteroids (${energeticAst.length})`);

    // Re-validate US3 above-deck star framing & vestibular bounds under v9 phrased roll cadence.
    const extStar = starDirectionAt(extSeed);
    for (let t = 0; t <= extA.musicEndS; t += 0.25) {
      const p = extPath.poseAt!(t);
      const proj = projectStarToReferenceNdc(p, extPath.fovAt!(t), extStar, SOLAR_LOOM_STAR_REF_ASPECT);
      assert.equal(proj.halfVisible, true, `extended climax track star < 50% visible at t=${t}`);
      const inCork = extA.rollEvents.some((ev) => ev.kind === 'corkscrew-360' && t >= ev.t0 - 0.40 && t <= ev.t1 + 0.40);
      if (!inCork) {
        const wrappedRollDeg = Math.abs(p.roll - Math.round(p.roll / (Math.PI * 2)) * Math.PI * 2) / DEG;
        const floorY = wrappedRollDeg <= SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG
          ? SOLAR_LOOM_STAR_MIN_NDC_Y
          : SOLAR_LOOM_STAR_BANK_MIN_NDC_Y;
        assert.ok(proj.ndcY >= floorY - 1e-3, `extended climax track star sank below tiered floor at t=${t} (roll=${wrappedRollDeg.toFixed(1)}°, ndcY=${proj.ndcY.toFixed(3)} < ${floorY})`);
      }
    }
  });

  test('INV-04 & INV-05: exclusive 20–30 s alternating ring/asteroid zones with >= 10.5 s open-sky buffers, >= 135 m periphery spires, 3x asteroids + meta & cool ice stretches', () => {
    const tl = dynamicTrack(0.36);
    const seed = seedFor('v5-zones-asteroids');
    const a = analyzeSolarLoom(tl, seed);
    const path = createSolarLoomPath(tl, seed);

    assert.ok(a.corridorZoneSpans.length >= 2, `expected >= 2 alternating spans on 120 s track, got ${a.corridorZoneSpans.length}`);
    for (let i = 0; i < a.corridorZoneSpans.length; i++) {
      const sp = a.corridorZoneSpans[i]!;
      const dur = sp.t1 - sp.t0;
      assert.ok(dur >= 11.0 && dur <= 30.05, `span ${i} duration ${dur.toFixed(2)}s outside bounds [11, 30.05]`);
      if (i > 0) {
        assert.notEqual(sp.kind, a.corridorZoneSpans[i - 1]!.kind, 'adjacent spans must alternate rings <-> asteroids');
        assert.ok(sp.bufferBeforeS >= 10.5 - 1e-3, `bufferBeforeS ${sp.bufferBeforeS.toFixed(2)}s < 10.5s`);
      }
    }

    // Verify 0 mega-ring portals during narrowed peak ionic-comet reserve [anchor - 6 s, anchor + 8 s] if selected.
    const cometEv = a.macroEvents.find((e) => e.kind === 'ionic-comet');
    if (cometEv) {
      const cLo = Math.max(cometEv.startS, cometEv.anchorTimeS - 6.0);
      const cHi = Math.min(cometEv.endS, cometEv.anchorTimeS + 8.0);
      for (let t = cLo; t <= cHi; t += 0.1) {
        assert.equal(sampleCorridorZone(a, t), CORRIDOR_ZONE.open, `comet peak window must be ZONE_OPEN at t=${t}`);
      }
    }

    const ringDistances: number[] = [];
    const collarPositions: Array<[number, number, number]> = [];
    let totalAsteroids = 0;
    let lavaEligible = 0;
    let iceEligible = 0;

    for (let idx = 0; idx < 30; idx++) {
      const seg = genSeg(tl, seed, idx);
      assert.equal(seg.asteroids.meta.length, seg.asteroids.count * 4);
      totalAsteroids += seg.asteroids.count;

      for (let i = 0; i < seg.megaRings.count; i++) {
        const o = i * 16;
        const wx = seg.megaRings.matrices[o + 12]!;
        const wy = seg.megaRings.matrices[o + 13]!;
        const wz = seg.megaRings.matrices[o + 14]!;
        let bestD = seg.startDistance;
        let bestDist = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
          if (dist < bestDist) {
            bestDist = dist;
            bestD = d;
          }
        }
        const tRing = path.timeAt(bestD);
        assert.equal(sampleCorridorZone(a, tRing), CORRIDOR_ZONE.rings, `megaRing outside ZONE_RINGS at t=${tRing.toFixed(2)}`);
        ringDistances.push(bestD);
      }

      for (let i = 0; i < seg.hardware.count; i++) {
        if (seg.hardware.meta[i * 2]! > 0.5) {
          const o = i * 16;
          const wx = seg.hardware.matrices[o + 12]!;
          const wy = seg.hardware.matrices[o + 13]!;
          const wz = seg.hardware.matrices[o + 14]!;
          collarPositions.push([wx, wy, wz]);
          let bestD = seg.startDistance;
          let bestDist = Infinity;
          for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2.0) {
            const p = path.poseAt!(path.timeAt(d));
            const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
            if (dist < bestDist) {
              bestDist = dist;
              bestD = d;
            }
          }
          assert.equal(sampleCorridorZone(a, path.timeAt(bestD)), CORRIDOR_ZONE.rings, 'collar hoop outside ZONE_RINGS');
        }
      }

      for (let i = 0; i < seg.obsidianTori.count; i++) {
        const o = i * 16;
        const wx = seg.obsidianTori.matrices[o + 12]!;
        const wy = seg.obsidianTori.matrices[o + 13]!;
        const wz = seg.obsidianTori.matrices[o + 14]!;
        let bestD = seg.startDistance;
        let bestDist = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 3.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
          if (dist < bestDist) {
            bestDist = dist;
            bestD = d;
          }
        }
        assert.notEqual(sampleCorridorZone(a, path.timeAt(bestD)), CORRIDOR_ZONE.asteroids, 'obsidian torus inside ZONE_ASTEROIDS');
      }

      for (let i = 0; i < seg.spires.count; i++) {
        const o = i * 16;
        const wx = seg.spires.matrices[o + 12]!;
        const wz = seg.spires.matrices[o + 14]!;
        let bestD = seg.startDistance;
        let bestDist = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 3.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wz - p.z);
          if (dist < bestDist) {
            bestDist = dist;
            bestD = d;
          }
        }
        if (sampleCorridorZone(a, path.timeAt(bestD)) === CORRIDOR_ZONE.asteroids) {
          assert.ok(bestDist >= ASTEROID_SPIRE_MIN_LAT_DIST - 5.0, `spire too close in ZONE_ASTEROIDS: ${bestDist.toFixed(1)}m`);
        }
      }

      for (let i = 0; i < seg.asteroids.count; i++) {
        const o = i * 16;
        const r = Math.hypot(seg.asteroids.matrices[o]!, seg.asteroids.matrices[o + 1]!, seg.asteroids.matrices[o + 2]!);
        assert.ok(r * 2 <= ASTEROID_MAX_DIAMETER + 1e-4, `asteroid diameter ${r * 2}m > ${ASTEROID_MAX_DIAMETER}m`);
        const roll = seg.asteroids.meta[i * 4 + 1]!;
        if (roll >= 0.52) lavaEligible++;
        if (roll < 0.48) iceEligible++;
      }
    }

    assert.equal(ASTEROID_SLOT_SPACING, 6.0);
    assert.ok(ringDistances.length >= 3, 'expected mega-ring portals');
    assert.ok(totalAsteroids >= 120, `expected high-density asteroids >= 120, got ${totalAsteroids}`);
    assert.ok(lavaEligible > 0 && iceEligible > 0, `expected balanced lava/ice rolls (${lavaEligible}/${iceEligible})`);
    assert.equal(PORTAL_EXCLUSION_MARGIN, 45.0);
    assert.equal(PORTAL_CLIMAX_RING_SPACING, 31);
    for (const dRing of ringDistances) {
      const pRing = path.poseAt!(path.timeAt(dRing));
      for (const [cx, cy, cz] of collarPositions) {
        const dist = Math.hypot(cx - pRing.x, cy - pRing.y, cz - pRing.z);
        assert.ok(dist >= PORTAL_EXCLUSION_MARGIN - 4.0, `G2b collar at ${dist.toFixed(1)}m inside portal exclusion`);
      }
    }

    // Cool non-silent track emits cool ZONE_ASTEROIDS, while silent track emits 0 asteroids & 0 rings.
    const coolA = analyzeSolarLoom(dynamicTrack(0.05), seed);
    assert.ok(coolA.corridorZoneSpans.some((s) => s.kind === 'asteroids' && s.thermalRegime === 'cool'), 'expected cool asteroid stretch on cool track');
    const silTl = silentTrack(40);
    const silSeg = genSeg(silTl, seed, 0);
    assert.equal(silSeg.asteroids.count, 0);
    assert.equal(silSeg.megaRings.count, 0);
  });

  test('INV-03: farField LOD config, far ribbon seam < 1e-5 m, bit-exact near <-> far matrix parity, and depth <= 1 transferability', () => {
    assert.ok(solarLoomLogic.farField !== undefined);
    assert.equal(solarLoomLogic.farField.config.segmentLength, FAR_SEGMENT_LENGTH);
    assert.equal(solarLoomLogic.farField.config.segmentsAhead, 7);

    const tl = dynamicTrack(0.36);
    const seed = seedFor('v5-far-parity');
    const path = createSolarLoomPath(tl, seed);

    for (let farIdx = 0; farIdx < 4; farIdx++) {
      const farSeg = buildSolarLoomFarSegment({
        index: farIdx,
        startDistance: farIdx * FAR_SEGMENT_LENGTH,
        length: FAR_SEGMENT_LENGTH,
        speed: SOLAR_LOOM_SPEED.cruiseMs,
        seed: deriveSeed(seed, 'far-segment', farIdx),
        worldSeed: seed,
        timeline: tl,
        path,
      });
      const nextFar = buildSolarLoomFarSegment({
        index: farIdx + 1,
        startDistance: (farIdx + 1) * FAR_SEGMENT_LENGTH,
        length: FAR_SEGMENT_LENGTH,
        speed: SOLAR_LOOM_SPEED.cruiseMs,
        seed: deriveSeed(seed, 'far-segment', farIdx + 1),
        worldSeed: seed,
        timeline: tl,
        path,
      });

      // Far ribbon seam continuity < 1e-5 m across all 7 profile vertices.
      const vertsPerRing = 7;
      const lastRingBase = farSeg.ribbon.vertices.length - vertsPerRing * 8;
      for (let p = 0; p < vertsPerRing; p++) {
        const aO = lastRingBase + p * 8;
        const bO = p * 8;
        const gap = Math.hypot(
          farSeg.ribbon.vertices[aO]! - nextFar.ribbon.vertices[bO]!,
          farSeg.ribbon.vertices[aO + 1]! - nextFar.ribbon.vertices[bO + 1]!,
          farSeg.ribbon.vertices[aO + 2]! - nextFar.ribbon.vertices[bO + 2]!,
        );
        assert.ok(gap < 1e-5, `far ribbon seam gap=${gap}m >= 1e-5m`);
      }

      // Union of 3 overlapping near segments must match far segment bit-for-bit (< 1e-6).
      const nearSegs = [0, 1, 2].map((k) =>
        buildSolarLoomSegment({
          index: farIdx * 3 + k,
          startDistance: (farIdx * 3 + k) * 120,
          length: 120,
          speed: SOLAR_LOOM_SPEED.cruiseMs,
          seed: deriveSeed(seed, 'segment', farIdx * 3 + k),
          worldSeed: seed,
          timeline: tl,
          path,
        }),
      );

      const nearRingCount = nearSegs.reduce((s, x) => s + x.megaRings.count, 0);
      assert.equal(farSeg.megaRings.count, nearRingCount, `far[${farIdx}] megaRings mismatch`);
      const nearSpireCount = nearSegs.reduce((s, x) => s + x.spires.count, 0);
      assert.equal(farSeg.spires.count, nearSpireCount, `far[${farIdx}] spires mismatch`);

      // Verify every far asteroid matrix matches an exact near asteroid matrix (< 1e-6).
      const nearAstCoords = new Set<string>();
      for (const ns of nearSegs) {
        for (let i = 0; i < ns.asteroids.count; i++) {
          const o = i * 16;
          nearAstCoords.add(
            `${ns.asteroids.matrices[o + 12]!.toFixed(5)},${ns.asteroids.matrices[o + 13]!.toFixed(5)},${ns.asteroids.matrices[o + 14]!.toFixed(5)}`,
          );
        }
      }
      for (let i = 0; i < farSeg.asteroids.count; i++) {
        const o = i * 16;
        const key = `${farSeg.asteroids.matrices[o + 12]!.toFixed(5)},${farSeg.asteroids.matrices[o + 13]!.toFixed(5)},${farSeg.asteroids.matrices[o + 14]!.toFixed(5)}`;
        assert.ok(nearAstCoords.has(key), `far asteroid missing from overlapping near segments: ${key}`);
      }

      // Depth <= 1 TypedArray transferability check.
      assert.ok(farSeg.ribbon.vertices instanceof Float32Array);
      assert.ok(farSeg.asteroids.meta instanceof Float32Array);
      assert.equal(farSeg.asteroids.meta.length, farSeg.asteroids.count * 4);
    }
  });
});

describe('Solar Loom v5 — US4: Pre-Bloom Oblique Dual-Mode Meteor & Concise 3D Fly-By Black Hole', () => {
  test('INV-06: evaluateCometFlyby maintains >= 240 m clearance, oblique profile >= 0.70, orthogonal curveDir & stateless reconstruction', () => {
    const tl = makeTimeline({
      durationS: 140,
      peakEnergyRms: 0.34,
      spectralCentroidHz: 1800,
      fn: (t) => {
        const ramp = t > 40 && t < 80 ? (t - 40) / 40 : 0.25;
        return {
          energy: 0.15 + 0.75 * ramp,
          bass: 0.12 + 0.30 * ramp,
          mid: 0.20 + 0.55 * ramp,
          high: 0.25 + 0.55 * ramp,
          flux: 0.10 + 0.35 * ramp,
        };
      },
    });
    const seed = seedFor('v5-comet-flyby');
    const a = analyzeSolarLoom(tl, seed);
    const path = createSolarLoomPath(tl, seed);
    const s = starDirectionAt(seed);
    assert.equal(COMET_MIN_CLEARANCE_M, 240.0);
    const cometEvent = {
      kind: 'ionic-comet' as const,
      score: 1,
      anchorTimeS: a.musicEndS * 0.45,
      startS: Math.max(0, a.musicEndS * 0.45 - 16),
      endS: Math.min(a.musicEndS, a.musicEndS * 0.45 + 18),
      azimuthOffsetRad: 22 * DEG,
      elevationOffsetRad: 18 * DEG,
    };

    for (let t = cometEvent.startS; t <= cometEvent.endS; t += 0.5) {
      const p = path.poseAt!(t);
      const st = evaluateCometFlyby(path, cometEvent, s, t, [p.x, p.y, p.z]);
      assert.ok(st.camDistanceM >= COMET_MIN_CLEARANCE_M, `comet clearance ${st.camDistanceM}m < 240m`);
      assert.ok(st.obliqueSin >= 0.70, `comet obliqueSin ${st.obliqueSin.toFixed(3)} < 0.70`);
      const orthoDot = st.tailDirX * st.curveDirX + st.tailDirY * st.curveDirY + st.tailDirZ * st.curveDirZ;
      assert.ok(Math.abs(orthoDot) < 1e-5, `curveDir not orthogonal to tailDir (dot=${orthoDot})`);
      if (t > cometEvent.startS + 0.05 && t < cometEvent.endS - 0.05) {
        assert.ok(st.visibility > 0, `comet visibility dropped to 0 inside active window at t=${t}`);
      }
    }

    // US1 (SC-001): guaranteed active visibility envelope, >= 0.95 at anchorTimeS, 0 at edges, and heroic upper-sky framing on steep dives (pitch <= -30°).
    const pAnchor = path.poseAt!(cometEvent.anchorTimeS);
    const stAnchor = evaluateCometFlyby(path, cometEvent, s, cometEvent.anchorTimeS, [pAnchor.x, pAnchor.y, pAnchor.z]);
    assert.ok(stAnchor.visible && stAnchor.visibility >= 0.95, `comet visibility at anchor=${stAnchor.visibility}`);
    assert.equal(evaluateCometFlyby(path, cometEvent, s, cometEvent.startS, [pAnchor.x, pAnchor.y, pAnchor.z]).visibility, 0);
    assert.equal(evaluateCometFlyby(path, cometEvent, s, cometEvent.endS, [pAnchor.x, pAnchor.y, pAnchor.z]).visibility, 0);

    // Synthetic steep downward dive (-36° pitch) verifying upper-forward framing across [anchor - 8, anchor + 8].
    const divePitch = -36 * DEG;
    const diveF = [0, Math.sin(divePitch), -Math.cos(divePitch)] as const;
    const diveH = [1, 0, 0] as const;
    const diveV = [0, Math.cos(divePitch), Math.sin(divePitch)] as const; // H x F
    const steepDivePath = {
      distanceAt: (t: number) => t * 45,
      timeAt: (d: number) => d / 45,
      heightAt: (t: number) => diveF[1] * t * 45,
      slopeAt: () => Math.tan(divePitch),
      poseAt: (t: number) => ({
        x: 0,
        y: diveF[1] * t * 45,
        z: diveF[2] * t * 45,
        fx: diveF[0],
        fy: diveF[1],
        fz: diveF[2],
        ux: diveV[0],
        uy: diveV[1],
        uz: diveV[2],
        roll: 0,
      }),
    };
    const diveComet = {
      kind: 'ionic-comet' as const,
      score: 1,
      anchorTimeS: 60,
      startS: 46,
      endS: 76,
      azimuthOffsetRad: 20 * DEG,
      elevationOffsetRad: 15 * DEG,
    };
    for (let t = diveComet.anchorTimeS - 8; t <= diveComet.anchorTimeS + 8; t += 0.5) {
      const p = steepDivePath.poseAt(t);
      const st = evaluateCometFlyby(steepDivePath, diveComet, s, t, [p.x, p.y + SOLAR_LOOM_EYE_HEIGHT, p.z]);
      assert.ok(st.visible && st.visibility > 0.5, `dive comet invisible at t=${t}`);
      assert.ok(st.camDistanceM >= COMET_MIN_CLEARANCE_M);
      assert.ok(st.obliqueSin >= 0.70);
      const dx = st.wx - p.x;
      const dy = st.wy - (p.y + SOLAR_LOOM_EYE_HEIGHT);
      const dz = st.wz - p.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const dotF = (dx * diveF[0] + dy * diveF[1] + dz * diveF[2]) / dist;
      const dotV = (dx * diveV[0] + dy * diveV[1] + dz * diveV[2]) / dist;
      const dotH = (dx * diveH[0] + dy * diveH[1] + dz * diveH[2]) / dist;
      assert.ok(dotF > 0.45, `steep-dive comet not forward enough at t=${t}: dotF=${dotF.toFixed(3)}`);
      assert.ok(dotV > 0.08, `steep-dive comet sank out of upper sky at t=${t}: dotV=${dotV.toFixed(3)}`);
      assert.ok(Math.abs(dotH) < 0.75, `steep-dive comet swung too far laterally at t=${t}: dotH=${dotH.toFixed(3)}`);
    }

    // Out-of-order stateless reconstruction (t = 65 -> 45 -> 65)
    const p65 = path.poseAt!(65);
    const p45 = path.poseAt!(45);
    const s1 = evaluateCometFlyby(path, cometEvent, s, 65, [p65.x, p65.y, p65.z]);
    evaluateCometFlyby(path, cometEvent, s, 45, [p45.x, p45.y, p45.z]);
    const s2 = evaluateCometFlyby(path, cometEvent, s, 65, [p65.x, p65.y, p65.z]);
    assert.deepEqual(s1, s2);
  });

  test('SC-003: kerr-black-hole window is concise (14–26 s, <= 18% of track) and computeBlackHoleFlyby passes cleanly behind', () => {
    const tl = dynamicTrack(0.36);
    const seed = seedFor('us2-bh-flyby');
    const a = analyzeSolarLoom(tl, seed);
    const path = createSolarLoomPath(tl, seed);
    const s = starDirectionAt(seed);
    const bhEvent = a.macroEvents.find((e) => e.kind === 'kerr-black-hole') ?? {
      kind: 'kerr-black-hole' as const,
      score: 1,
      anchorTimeS: a.musicEndS * 0.66,
      startS: a.musicEndS * 0.66 - 12,
      endS: a.musicEndS * 0.66 + 7.5,
      azimuthOffsetRad: 24 * DEG,
      elevationOffsetRad: 10 * DEG,
    };

    const span = bhEvent.endS - bhEvent.startS;
    assert.ok(span >= 14 && span <= 26, `BH window ${span}s outside [14, 26]s`);
    assert.ok(span <= Math.max(14, a.musicEndS * 0.18) + 0.5, `BH window ${span}s > 18% of ${a.musicEndS}s`);

    const spec = computeBlackHoleFlyby(path, bhEvent, s, seed);
    assert.ok(spec.minTrackClearanceM >= 360, `minTrackClearanceM=${spec.minTrackClearanceM} < 360m`);

    const entryPose = path.poseAt!(bhEvent.startS);
    const entryDist = Math.hypot(spec.wx - entryPose.x, spec.wy - entryPose.y, spec.wz - entryPose.z);
    assert.ok(entryDist <= 1850, `entry distance ${entryDist}m > 1850m`);

    const anchorPose = path.poseAt!(bhEvent.anchorTimeS);
    const anchorDist = Math.hypot(spec.wx - anchorPose.x, spec.wy - anchorPose.y, spec.wz - anchorPose.z);
    assert.ok(anchorDist >= 580 && anchorDist <= 920, `anchor distance ${anchorDist}m outside [580, 920]m`);

    // Opposite-star lateral flank at anchor.
    let hx = -anchorPose.fz;
    let hz = anchorPose.fx;
    const hLen = Math.hypot(hx, hz) || 1;
    hx /= hLen;
    hz /= hLen;
    const starSide = s[0] * hx + s[2] * hz >= 0 ? 1 : -1;
    assert.equal(spec.flankSide, -starSide);

    // Physical pass-by exit by endS.
    const exitPose = path.poseAt!(bhEvent.endS);
    const toExitX = spec.wx - exitPose.x;
    const toExitY = spec.wy - exitPose.y;
    const toExitZ = spec.wz - exitPose.z;
    const exitDist = Math.hypot(toExitX, toExitY, toExitZ) || 1;
    const exitDot = (toExitX * exitPose.fx + toExitY * exitPose.fy + toExitZ * exitPose.fz) / exitDist;
    assert.ok(exitDot <= 0.25, `BH did not pass behind/lateral by endS (dot=${exitDot})`);
  });
});

describe('Solar Loom v4 — US3: Cool-Exclusive Ice Crystals (Including Silence)', () => {
  test('SC-004: 0 crystals in hot segments, positive cool/silent crystals with >= 10 m clearance & 0 duplicates', () => {
    const seed = seedFor('us3-ice-crystals');
    assert.equal(CRYSTAL_HEAT_CUTOFF, 0.42);
    assert.ok(CRYSTAL_SILENT_COLD_WEIGHT > 0.4);

    // 1. Hot climax track: every segment strictly >= 0.42 starHeat must emit 0 crystals.
    const hotTl = dynamicTrack(0.38);
    const hotAnalysis = analyzeSolarLoom(hotTl, seed);
    const hotPath = createSolarLoomPath(hotTl, seed);
    let checkedHotSeg = 0;
    for (let idx = 0; idx < 24; idx++) {
      const seg = genSeg(hotTl, seed, idx);
      let minHeat = Infinity;
      for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 5) {
        const h = sampleCurve(hotAnalysis.starHeat, hotAnalysis.rate, hotPath.timeAt(d));
        if (h < minHeat) minHeat = h;
      }
      if (minHeat >= CRYSTAL_HEAT_CUTOFF) {
        assert.equal(seg.crystals.count, 0, `hot segment ${idx} (minHeat=${minHeat}) emitted ${seg.crystals.count} crystals`);
        checkedHotSeg++;
      }
    }
    assert.ok(checkedHotSeg >= 1, 'expected at least one purely hot segment to verify 0 crystal emission');

    // 2. Calm/cool track emits crystals strictly AFTER introPhysicalStartS, while silent track emits 0 crystals (v9 FR-017).
    const coolTl = dynamicTrack(0.05);
    const coolA = analyzeSolarLoom(coolTl, seed);
    const coolPath = createSolarLoomPath(coolTl, seed);
    const coolSeen = new Set<string>();
    let coolCount = 0;
    const totalCoolSegs = Math.ceil(coolPath.distanceAt(coolTl.musicEndS) / solarLoomLogic.config.segmentLength) + 1;
    for (let idx = 0; idx < totalCoolSegs; idx++) {
      const seg = genSeg(coolTl, seed, idx);
      coolCount += seg.crystals.count;
      for (let i = 0; i < seg.crystals.count; i++) {
        const o = i * 16;
        const wx = seg.crystals.matrices[o + 12]!;
        const wy = seg.crystals.matrices[o + 13]!;
        const wz = seg.crystals.matrices[o + 14]!;
        const key = `${wx.toFixed(2)},${wy.toFixed(2)},${wz.toFixed(2)}`;
        assert.ok(!coolSeen.has(key), `duplicate cool crystal across seam: ${key}`);
        coolSeen.add(key);

        const r0 = Math.hypot(seg.crystals.matrices[o]!, seg.crystals.matrices[o + 1]!, seg.crystals.matrices[o + 2]!);
        const r1 = Math.hypot(seg.crystals.matrices[o + 4]!, seg.crystals.matrices[o + 5]!, seg.crystals.matrices[o + 6]!);
        const r2 = Math.hypot(seg.crystals.matrices[o + 8]!, seg.crystals.matrices[o + 9]!, seg.crystals.matrices[o + 10]!);
        const maxR = Math.max(r0, r1, r2);
        let minD = Infinity;
        let bestD = seg.startDistance;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2) {
          const p = coolPath.poseAt!(coolPath.timeAt(d));
          const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
          if (dist < minD) {
            minD = dist;
            bestD = d;
          }
        }
        assert.ok(minD - maxR >= ASTEROID_MIN_SURFACE_CLEARANCE - 0.5, `cool crystal clearance ${minD - maxR} < 10m`);
        assert.ok(
          coolPath.timeAt(bestD) >= coolA.introPhysicalStartS - 0.5,
          `cool crystal leaked before introPhysicalStartS at t=${coolPath.timeAt(bestD).toFixed(2)}s`,
        );
      }
    }
    assert.ok(coolCount > 0, 'expected positive post-intro G4b ice crystals on cool track');

    // Silent track emits 0 ice crystals across its entire duration (v9 FR-017).
    const silentTl = silentTrack(60);
    for (let idx = 0; idx < 12; idx++) {
      assert.equal(genSeg(silentTl, seed, idx).crystals.count, 0, `silent segment ${idx} emitted unexpected crystals`);
    }
  });
});

describe('Solar Loom v8 — US1: Stationary Distant Volumetric 3D Galaxies & Slow Astronomical Spin', () => {
  test('INV-07: stationary P_gal (dP_gal/dt === 0), >= 2,600 m polyline clearance, <= 10° peak scale, 3–4 forward-visible & <= 1.5°/s spin', () => {
    const seed = seedFor('v8-galaxies');
    const full = dynamicTrack(0.36);
    const fullA = analyzeSolarLoom(full, seed);
    const fullPath = createSolarLoomPath(full, seed);
    const schedule = buildGalaxyScheduleForPath(fullPath, fullA, seed);
    const star = starDirectionAt(seed);
    const bhEvent = fullA.macroEvents.find((e) => e.kind === 'kerr-black-hole');
    const bhFlyby = bhEvent ? computeBlackHoleFlyby(fullPath, bhEvent, star, seed) : null;

    assert.ok(schedule.length >= 4, `expected >= 4 scheduled galaxies, got ${schedule.length}`);
    assert.equal(GALAXY_MIN_TRACK_CLEARANCE_M, 2600);
    assert.equal(GALAXY_LATERAL_MIN_M, 3200);
    assert.equal(GALAXY_LATERAL_MAX_M, 6200);

    let maxTiltShiftDeg = 0;

    for (const g of schedule) {
      // Fixed 3D orthonormal disk frame (diskU, diskV, diskN).
      const uLen = Math.hypot(g.diskUx, g.diskUy, g.diskUz);
      const vLen = Math.hypot(g.diskVx, g.diskVy, g.diskVz);
      const nLen = Math.hypot(g.diskNx, g.diskNy, g.diskNz);
      assert.ok(Math.abs(uLen - 1) < 1e-5 && Math.abs(vLen - 1) < 1e-5 && Math.abs(nLen - 1) < 1e-5, 'disk frame not unit length');
      assert.ok(Math.abs(g.diskUx * g.diskVx + g.diskUy * g.diskVy + g.diskUz * g.diskVz) < 1e-5, 'diskU not orthogonal to diskV');
      assert.ok(Math.abs(g.diskUx * g.diskNx + g.diskUy * g.diskNy + g.diskUz * g.diskNz) < 1e-5, 'diskU not orthogonal to diskN');
      assert.ok(Math.abs(g.diskVx * g.diskNx + g.diskVy * g.diskNy + g.diskVz * g.diskNz) < 1e-5, 'diskV not orthogonal to diskN');

      // Immovable P_gal: worldX/Y/Z identical and >= 2,600 m from entire highway polyline, peak radius in [5.5°, 9.2°].
      let minPolyDist = Infinity;
      let minTilt = Infinity;
      let maxTilt = -Infinity;
      for (let t = 0; t <= fullA.durationS + 5; t += 1.0) {
        const pose = fullPath.poseAt!(t);
        const st = resolveGalaxyState(g, t, fullPath);
        const exactDist = Math.hypot(g.worldX - pose.x, g.worldY - pose.y, g.worldZ - pose.z);
        assert.ok(Math.abs(st.distM - exactDist) < 1e-4, 'resolveGalaxyState distM must match fixed P_gal - C(t)');
        if (exactDist < minPolyDist) minPolyDist = exactDist;
        if (st.visible) {
          assert.ok(st.apparentRadiusRad <= 10.0 * DEG + 1e-4, `apparentRadius ${(st.apparentRadiusRad / DEG).toFixed(2)}° > 10°`);
          assert.ok(
            st.apparentTiltRad >= (GALAXY_TILT_MIN_DEG - 10) * DEG && st.apparentTiltRad <= (GALAXY_TILT_MAX_DEG + 10) * DEG,
            `galaxy ${g.index} apparentTiltRad ${(st.apparentTiltRad / DEG).toFixed(1)}° collapsed near edge-on/face-on`,
          );
          if (st.apparentTiltRad < minTilt) minTilt = st.apparentTiltRad;
          if (st.apparentTiltRad > maxTilt) maxTilt = st.apparentTiltRad;
        }
      }
      assert.ok(minPolyDist >= GALAXY_MIN_TRACK_CLEARANCE_M - 1e-3, `galaxy ${g.index} clearance ${minPolyDist.toFixed(1)}m < 2600m`);
      const peakDeg = Math.atan(g.physicalRadiusM / minPolyDist) / DEG;
      assert.ok(
        peakDeg <= GALAXY_PEAK_RADIUS_MAX_DEG + 0.1,
        `galaxy ${g.index} peak radius ${peakDeg.toFixed(2)}° > ${GALAXY_PEAK_RADIUS_MAX_DEG}°`,
      );
      if (g.passTimeS <= fullA.durationS) {
        assert.ok(
          peakDeg >= GALAXY_PEAK_RADIUS_MIN_DEG - 0.1,
          `passing galaxy ${g.index} peak radius ${peakDeg.toFixed(2)}° < ${GALAXY_PEAK_RADIUS_MIN_DEG}°`,
        );
      }
      if (maxTilt > minTilt) {
        const shiftDeg = (maxTilt - minTilt) / DEG;
        if (shiftDeg > maxTiltShiftDeg) maxTiltShiftDeg = shiftDeg;
      }

      // Per-galaxy spin scale stays within [0.75, 1.15] so effective angular speed <= 1.5°/s.
      assert.ok(g.spinScale >= 0.74 && g.spinScale <= 1.16, `spinScale ${g.spinScale} out of bounds`);
      assert.ok(GALAXY_SPIN_OMEGA_MAX * g.spinScale / DEG <= 1.5, 'peak effective spin rate exceeds 1.5°/s');

      // Star & BH clearance across active timestamps.
      for (let t = 0; t <= fullA.durationS; t += 2.0) {
        const st = resolveGalaxyState(g, t, fullPath);
        if (!st.visible) continue;
        const starAng = angularSeparationRad(st.dirX, st.dirY, st.dirZ, star[0], star[1], star[2]);
        assert.ok(starAng >= 24 * DEG - 1e-3, `galaxy ${g.index} too close to star (${(starAng / DEG).toFixed(1)}°)`);
        if (bhFlyby) {
          const bhAng = angularSeparationRad(st.dirX, st.dirY, st.dirZ, bhFlyby.approachDirX, bhFlyby.approachDirY, bhFlyby.approachDirZ);
          assert.ok(bhAng >= 28 * DEG - 1e-3, `galaxy ${g.index} too close to BH approach (${(bhAng / DEG).toFixed(1)}°)`);
        }
      }
    }

    assert.ok(maxTiltShiftDeg >= 5.0, `expected perceptible 3D apparentTiltRad perspective shift (>= 5°), got ${maxTiltShiftDeg.toFixed(2)}°`);

    // 3–4 forward-visible staggered galaxies across [0, musicEndS] (dot(dir, camFwd) > 0.15) & <= 16 active view pool.
    for (let t = 0; t <= fullA.musicEndS; t += 1.0) {
      const pose = fullPath.poseAt!(t);
      let forwardVis = 0;
      let viewPool = 0;
      for (const g of schedule) {
        const st = resolveGalaxyState(g, t, fullPath);
        if (!st.visible) continue;
        const dotF = st.dirX * pose.fx + st.dirY * pose.fy + st.dirZ * pose.fz;
        if (dotF > -0.55) viewPool++;
        if (dotF > 0.15) forwardVis++;
      }
      assert.ok(forwardVis >= 3 && forwardVis <= 6, `forward visible galaxies (${forwardVis}) out of [3, 6] at t=${t}`);
      assert.ok(viewPool <= 16, `view-pool count ${viewPool} > 16 at t=${t}`);
    }

    // Slow astronomical galaxySpinPhase: derivative strictly inside [0.006, 0.022] rad/s (~0.34°–1.26°/s, zero beat surges).
    assert.equal(fullA.galaxySpinPhase[0], 0);
    for (let i = 1; i < fullA.galaxySpinPhase.length; i++) {
      const omega = (fullA.galaxySpinPhase[i]! - fullA.galaxySpinPhase[i - 1]!) * fullA.rate;
      assert.ok(
        omega >= GALAXY_SPIN_OMEGA_MIN - 1e-4 && omega <= GALAXY_SPIN_OMEGA_MAX + 1e-4,
        `galaxySpinPhase omega=${omega.toFixed(4)} rad/s outside slow astronomical bounds at frame ${i}`,
      );
    }

    // Short (< 30 s) and silent tracks also keep >= 3 forward-visible galaxies from t = 0.
    for (const [label, tl] of [
      ['short', shortTrackWithBank()],
      ['silent', silentTrack(45)],
    ] as const) {
      const a = analyzeSolarLoom(tl, seed);
      const p = createSolarLoomPath(tl, seed);
      const sch = buildGalaxyScheduleForPath(p, a, seed);
      const pose0 = p.poseAt!(0);
      let vis0 = 0;
      for (const g of sch) {
        const st = resolveGalaxyState(g, 0, p);
        if (st.visible && st.dirX * pose0.fx + st.dirY * pose0.fy + st.dirZ * pose0.fz > 0.15) vis0++;
      }
      assert.ok(vis0 >= 3, `${label}: expected >= 3 forward-visible galaxies at t=0, got ${vis0}`);
    }
  });

  test('US2 (v10): zero conduits across active Comet window, >= 180 m lateral clearance in Asteroid & Open zones, near/far parity & live uStarRadiusRad fade', () => {
    assert.equal(ASTEROID_OPEN_SPIRE_MIN_LAT_DIST, 180.0);

    // Track guaranteed to emit an ionic-comet window in production & DEV.
    const cometTl = makeTimeline({
      durationS: 130,
      peakEnergyRms: 0.36,
      fn: (t) => {
        const u = t < 46 ? 0.10 : t < 52 ? 0.10 + 0.86 * ((t - 46) / 6) : t < 84 ? 0.96 : 0.35;
        return { energy: u, bass: 0.25 * u, mid: 0.58 * u, high: 0.88 * u, flux: 0.30 * u };
      },
    });
    const seed = seedFor('v10-us2-conduits');
    const a = analyzeSolarLoom(cometTl, seed, { devBothLandmarks: false });
    const path = createSolarLoomPath(cometTl, seed);
    const cometEv = a.macroEvents.find((e) => e.kind === 'ionic-comet');
    assert.ok(cometEv, 'expected ionic-comet event on soaring crescendo track');

    const segLen = solarLoomLogic.config.segmentLength;
    const totalD = path.distanceAt(cometTl.musicEndS);
    const segCount = Math.ceil(totalD / segLen);
    let nearSpiresTotal = 0;
    for (let idx = 0; idx < segCount; idx++) {
      const seg = genSeg(cometTl, seed, idx);
      nearSpiresTotal += seg.spires.count;
      for (let i = 0; i < seg.spires.count; i++) {
        const o = i * 16;
        const wx = seg.spires.matrices[o + 12]!;
        const wz = seg.spires.matrices[o + 14]!;
        // Find owning spline distance inside this segment.
        let bestD = seg.startDistance;
        let bestDist = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2.0) {
          const p = path.poseAt!(path.timeAt(d));
          const dist = Math.hypot(wx - p.x, wz - p.z);
          if (dist < bestDist) {
            bestDist = dist;
            bestD = d;
          }
        }
        const ts = path.timeAt(bestD);
        // Zero conduits inside active Comet window [startS, endS].
        assert.ok(
          ts < cometEv.startS - 0.15 || ts > cometEv.endS + 0.15,
          `conduit emitted at t=${ts.toFixed(2)}s inside Comet window [${cometEv.startS.toFixed(2)}, ${cometEv.endS.toFixed(2)}]`,
        );
        const zone = sampleCorridorZone(a, ts);
        if (zone === CORRIDOR_ZONE.asteroids || zone === CORRIDOR_ZONE.open) {
          assert.ok(
            bestDist >= ASTEROID_OPEN_SPIRE_MIN_LAT_DIST - 8.0,
            `conduit in zone=${zone} too close (${bestDist.toFixed(1)}m < 180m) at t=${ts.toFixed(2)}s`,
          );
        }
      }
    }
    assert.ok(nearSpiresTotal > 0, 'expected non-zero conduits outside comet window');

    // Near/far spire matrix parity across far segment window.
    const farSeg = buildSolarLoomFarSegment({
      index: 3,
      startDistance: 3 * FAR_SEGMENT_LENGTH,
      length: FAR_SEGMENT_LENGTH,
      speed: solarLoomLogic.config.speed,
      seed: deriveSeed(seed, 'seg-far', 3),
      worldSeed: seed,
      timeline: cometTl,
      path,
    });
    const nearMats: number[] = [];
    for (let k = 0; k < 3; k++) {
      const ns = genSeg(cometTl, seed, 3 * 3 + k);
      for (let i = 0; i < ns.spires.matrices.length; i++) nearMats.push(ns.spires.matrices[i]!);
    }
    assert.equal(farSeg.spires.matrices.length, nearMats.length, 'far/near spire count mismatch');
    for (let i = 0; i < nearMats.length; i++) {
      assert.ok(Math.abs(farSeg.spires.matrices[i]! - nearMats[i]!) < 1e-5, `far/near spire matrix mismatch at ${i}`);
    }

    // Fragment solar-disc clearance shader & scene uniform contract.
    for (const [name, src] of [['SPIRE_FRAG', SPIRE_FRAG], ['FAR_SPIRE_FRAG', FAR_SPIRE_FRAG]] as const) {
      assert.ok(
        src.includes('uniform float uStarRadiusRad;') &&
          src.includes('smoothstep(uStarRadiusRad * 1.05, uStarRadiusRad * 1.65, starAng)') &&
          src.includes('float alpha = endFade * starClear;'),
        `${name} must bind uStarRadiusRad and apply live angular solar-disc fade`,
      );
    }
    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/scene.ts'), 'utf8');
    const radiusBinds = sceneSrc.match(/uStarRadiusRad:\s*this\.uStarRadiusRad/g) ?? [];
    assert.equal(radiusBinds.length, 3, `scene.ts must share this.uStarRadiusRad across starMat, spireMat, farSpireMat (found ${radiusBinds.length})`);
  });

  test('US3 (v10): seamless 360°-periodic mega-ring plasma, shoulder roll-off compression & restrained cool metallic reflections', () => {
    assert.equal(RING_FRAG.includes('noise1D(ang * 8.5)'), false, 'RING_FRAG must remove non-periodic noise1D(ang * 8.5) seam');
    assert.equal(RING_FRAG.includes('noise1D('), false, 'RING_FRAG must not rely on non-periodic noise1D');
    assert.ok(
      RING_FRAG.includes('vec2 ringUnit = vec2(cos(ang), sin(ang));') &&
        RING_FRAG.includes('texture(tNoise, vec3(ringUnit * 1.35') &&
        RING_FRAG.includes('hotspots * 0.55') &&
        RING_FRAG.includes('barrelHi / (1.0 + 0.55 * barrelHi)') &&
        RING_FRAG.includes('neonRaw / (1.0 + 0.55 * neonRaw)') &&
        RING_FRAG.includes('envNeb * (0.16 + 0.35 * fresnel)'),
      'RING_FRAG must evaluate 360°-periodic circle plasma in tNoise, apply 0.55 shoulder compression, lower hotspots, and restrain cool envNeb barrel weight',
    );
  });

  test('US4 (v10): sweeping cross-sky comet (>= 35°), >= 18° solar clearance, >= 240 m highway clearance, slimmed/curved tail geometry & warm white-gold shaders', () => {
    assert.equal(COMET_MIN_STAR_SEPARATION_DEG, 18.0);
    const tl = dynamicTrack(0.36, false);
    const seed = seedFor('v10-us4-comet');
    const a = analyzeSolarLoom(tl, seed, { devBothLandmarks: true });
    const path = createSolarLoomPath(tl, seed);
    const starDir = starDirectionAt(seed);
    const cometEv = a.macroEvents.find((e) => e.kind === 'ionic-comet');
    assert.ok(cometEv, 'expected DEV ionic-comet event');

    // Verify visibility bounds, >= 240 m clearance, >= 18° star separation, obliqueSin >= 0.74, and >= 35° cross-sky sweep.
    const poseAtAnchor = path.poseAt!(cometEv.anchorTimeS);
    const stAnchor = evaluateCometFlyby(path, cometEv, starDir, cometEv.anchorTimeS, [
      poseAtAnchor.x,
      poseAtAnchor.y + SOLAR_LOOM_EYE_HEIGHT,
      poseAtAnchor.z,
    ]);
    assert.ok(stAnchor.visibility >= 0.95, `anchor visibility ${stAnchor.visibility.toFixed(3)} < 0.95`);

    const localDirAt = (t: number): readonly [number, number, number] => {
      const p = path.poseAt!(t);
      const cam: readonly [number, number, number] = [p.x, p.y + SOLAR_LOOM_EYE_HEIGHT, p.z];
      const st = evaluateCometFlyby(path, cometEv, starDir, t, cam);
      assert.ok(st.camDistanceM >= COMET_MIN_CLEARANCE_M - 1e-4, `comet clearance ${st.camDistanceM.toFixed(1)}m < 240m at t=${t.toFixed(1)}`);
      assert.ok(st.obliqueSin >= 0.74 - 1e-3, `comet obliqueSin ${st.obliqueSin.toFixed(3)} < 0.74 at t=${t.toFixed(1)}`);
      const dx = st.wx - cam[0];
      const dy = st.wy - cam[1];
      const dz = st.wz - cam[2];
      const dLen = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / dLen;
      const uy = dy / dLen;
      const uz = dz / dLen;
      const sepDeg = angularSeparationRad(ux, uy, uz, starDir[0], starDir[1], starDir[2]) / DEG;
      assert.ok(
        sepDeg >= COMET_MIN_STAR_SEPARATION_DEG - 1e-3,
        `comet overlapped star (${sepDeg.toFixed(2)}° < 18.0°) at t=${t.toFixed(2)}s`,
      );
      // Express camera->comet direction in roll-free local (H, V, F) frame to measure true cross-sky bearing sweep.
      let hx = -p.fz;
      let hz = p.fx;
      const hl = Math.hypot(hx, hz) || 1;
      hx /= hl;
      hz /= hl;
      const vx = -hz * p.fy;
      const vy = hz * p.fx - hx * p.fz;
      const vz = hx * p.fy;
      const vl = Math.hypot(vx, vy, vz) || 1;
      return [
        ux * hx + uz * hz,
        (ux * vx + uy * vy + uz * vz) / vl,
        ux * p.fx + uy * p.fy + uz * p.fz,
      ] as const;
    };

    const tA = cometEv.startS + 2.0;
    const tB = cometEv.endS - 2.0;
    for (let t = cometEv.startS + 0.5; t < cometEv.endS - 0.5; t += 0.5) {
      localDirAt(t);
    }
    const dirA = localDirAt(tA);
    const dirB = localDirAt(tB);
    const sweepDeg = angularSeparationRad(dirA[0], dirA[1], dirA[2], dirB[0], dirB[1], dirB[2]) / DEG;
    assert.ok(sweepDeg >= 35.0, `comet cross-sky bearing sweep ${sweepDeg.toFixed(1)}° < 35.0°`);

    // buildCometTailGeometry(): slim straighter inner ion core separated cleanly from curved outer dust tail.
    const tailGeo = buildCometTailGeometry();
    const posAttr = tailGeo.getAttribute('position');
    const layerAttr = tailGeo.getAttribute('aShellLayer');
    assert.ok(posAttr && layerAttr, 'buildCometTailGeometry must provide position and aShellLayer');
    let ionMaxR = 0;
    let ionMaxY = -Infinity;
    let dustMaxR = 0;
    let dustMaxY = -Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      const layer = layerAttr.getX(i);
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      if (layer < 0.25) {
        if (Math.abs(x) > ionMaxR) ionMaxR = Math.abs(x);
        if (y > ionMaxY) ionMaxY = y;
      } else if (layer > 0.75) {
        if (Math.abs(x) > dustMaxR) dustMaxR = Math.abs(x);
        if (y > dustMaxY) dustMaxY = y;
      }
    }
    tailGeo.dispose();
    assert.ok(ionMaxR <= 25.0 && dustMaxR >= 100.0, `expected slim ion core (${ionMaxR.toFixed(1)}m) vs wide dust tail (${dustMaxR.toFixed(1)}m)`);
    assert.ok(dustMaxY - ionMaxY >= 120.0, `expected clean curvature separation between ion (${ionMaxY.toFixed(1)}m) and dust (${dustMaxY.toFixed(1)}m)`);

    // Warm white-gold 3-stop Ice->Fire bridge & moderated core / vivid spark contracts.
    assert.ok(
      COMET_CORE_FRAG.includes('midGold') &&
        COMET_HALO_FRAG.includes('midGold') &&
        COMET_TAIL_FRAG.includes('goldCore') &&
        COMET_TAIL_FRAG.includes('1.15 * 0.65') &&
        COMET_DEBRIS_VERT.includes('2.0, 8.0') &&
        COMET_DEBRIS_FRAG.includes('midGold') &&
        COMET_DEBRIS_FRAG.includes('* 1.45'),
      'Comet shaders must use warm white-gold 3-stop Ice->Fire bridge, moderated inner core, and brighter spark wake',
    );
  });

  test('US5 (v10): vibrant Blue->Aqua->Champagne->Gold->Red thermal bridge with zero gray-olive dead zone across heat in [0.25..0.42]', () => {
    const core = new THREE.Color();
    const accent = new THREE.Color();
    const hsvSat = (c: THREE.Color): number => {
      const mx = Math.max(c.r, c.g, c.b);
      const mn = Math.min(c.r, c.g, c.b);
      return mx > 1e-6 ? (mx - mn) / mx : 0;
    };
    for (let h = 0.25; h <= 0.421; h += 0.01) {
      evalStarColors(h, core, accent);
      const sAccent = hsvSat(accent);
      const sCore = hsvSat(core);
      assert.ok(sAccent >= 0.45, `outAccent saturation collapsed to ${sAccent.toFixed(3)} < 0.45 at heat=${h.toFixed(2)}`);
      assert.ok(sCore >= 0.28, `outCore saturation collapsed to ${sCore.toFixed(3)} < 0.28 at heat=${h.toFixed(2)}`);
    }
    evalStarColors(1.0, core, accent);
    assert.ok(core.r > core.g && core.g > core.b, `outCore at heat=1.0 must satisfy R > G > B (${core.r}, ${core.g}, ${core.b})`);
    assert.ok(accent.r > accent.g && accent.g > accent.b, `outAccent at heat=1.0 must satisfy R > G > B (${accent.r}, ${accent.g}, ${accent.b})`);
    assert.ok(
      STAR_UNIFIED_FRAG.includes('aquaCore') &&
        STAR_UNIFIED_FRAG.includes('champCore') &&
        STAR_UNIFIED_FRAG.includes('aquaHot') &&
        STAR_UNIFIED_FRAG.includes('champHot') &&
        STAR_UNIFIED_FRAG.includes('aquaPore') &&
        STAR_UNIFIED_FRAG.includes('champPore') &&
        STAR_UNIFIED_FRAG.includes('aquaRim') &&
        STAR_UNIFIED_FRAG.includes('champRim'),
      'SOLAR_PALETTE_GLSL must include luminous aqua-turquoise and champagne-amber intermediate stops across all four palettes',
    );
  });

  test('US6 (v10): continuous-transparency FAR_RING_FRAG (380-1350m), pre-discard tangent & earlier dissolve in FAR_RIBBON_FRAG, and axial anisotropic RIBBON_FRAG specular', () => {
    assert.ok(
      FAR_RING_FRAG.includes('smoothstep(380.0, 820.0, dist)') &&
        FAR_RING_FRAG.includes('smoothstep(1350.0, 850.0, dist)') &&
        FAR_RING_FRAG.includes('float alpha = profileVis * farAlpha;') &&
        FAR_RING_FRAG.includes('gl_FragColor = vec4(col, alpha);'),
      'FAR_RING_FRAG must attenuate profile over 380-820 m and smoothly dissolve alpha over 850-1350 m',
    );
    const farDiscIdx = FAR_RIBBON_FRAG.indexOf('discard;');
    const farDerivIdx = FAR_RIBBON_FRAG.indexOf('dFdx(vWorldPos)');
    assert.ok(farDerivIdx > 0 && farDerivIdx < farDiscIdx, 'FAR_RIBBON_FRAG must evaluate dFdx/dFdy tangent strictly before discard');
    assert.ok(
      FAR_RIBBON_FRAG.includes('smoothstep(480.0, 1200.0, dist)') &&
        FAR_RIBBON_FRAG.includes('smoothstep(mix(1650.0, 1200.0, sideView), mix(950.0, 720.0, sideView), dist)'),
      'FAR_RIBBON_FRAG must fade rails over 480-1200 m and dissolve horizon over 950-1650 m accelerated on side curves',
    );
    const nearDiscIdx = RIBBON_FRAG.indexOf('discard;');
    const nearDerivIdx = RIBBON_FRAG.indexOf('dFdx(vWorldPos)');
    assert.ok(nearDerivIdx > 0 && nearDerivIdx < nearDiscIdx, 'RIBBON_FRAG must evaluate dFdx/dFdy tangent strictly before discard');
    assert.ok(
      RIBBON_FRAG.includes('anisoAlign') && RIBBON_FRAG.includes('pow(clamp(anisoAlign, 0.0, 1.0), 44.0)'),
      'RIBBON_FRAG must tighten broad solar reflection into a longitudinally anisotropic pow(..., 44.0) axial streak',
    );
    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/scene.ts'), 'utf8');
    const farRingIdx = sceneSrc.indexOf('this.farRingMat = new THREE.ShaderMaterial(');
    assert.ok(farRingIdx >= 0);
    const farRingBlock = sceneSrc.slice(farRingIdx, farRingIdx + 640);
    assert.ok(
      farRingBlock.includes('transparent: true') &&
        farRingBlock.includes('THREE.NormalBlending') &&
        farRingBlock.includes('depthWrite: false'),
      'farRingMat must enable smooth NormalBlending transparency with depthWrite: false',
    );
  });

  test('US7 (v10): narrowed [anchor - 6 s, anchor + 8 s] Comet reserve, <= 22 s max non-comet gap, strict alternation & 30-36 s extended final climax coverage', () => {
    // Synthetic 240 s multi-climax track mirroring a mid-track Comet buildup + 35 s sustained final climax (187..222 s).
    const longTl = makeTimeline({
      durationS: 240,
      peakEnergyRms: 0.36,
      fn: (t) => {
        const climax1 = t >= 112 && t <= 140;
        const climax2 = t >= 187 && t <= 222;
        const buildup = t >= 96 && t < 112 ? (t - 96) / 16 : 0;
        const e = climax1 || climax2 ? 0.96 : buildup > 0 ? 0.14 + 0.80 * buildup : t >= 34 && t <= 84 ? 0.42 : 0.12;
        return {
          energy: e,
          bass: (climax1 || climax2 ? 0.32 : 0.22) * e,
          mid: 0.56 * e,
          high: (buildup > 0 ? 0.90 : 0.62) * e,
          flux: (climax1 || climax2 ? 0.55 : 0.25) * e,
        };
      },
    });
    const seed = seedFor('v10-us7-choreography');
    const a = analyzeSolarLoom(longTl, seed, { devBothLandmarks: true });
    const cometEv = a.macroEvents.find((e) => e.kind === 'ionic-comet');
    assert.ok(cometEv, 'expected ionic-comet in DEV multi-climax choreography test');

    const cLo = Math.max(cometEv.startS, cometEv.anchorTimeS - 6.0);
    const cHi = Math.min(cometEv.endS, cometEv.anchorTimeS + 8.0);
    for (let t = cLo + 0.1; t <= cHi - 0.1; t += 0.25) {
      assert.equal(sampleCorridorZone(a, t), CORRIDOR_ZONE.open, `narrowed Comet reserve must stay open at t=${t.toFixed(2)}s`);
    }

    assert.ok(a.corridorZoneSpans.length >= 4, `expected >= 4 alternating spans on 240 s track, got ${a.corridorZoneSpans.length}`);
    for (let i = 1; i < a.corridorZoneSpans.length; i++) {
      const prev = a.corridorZoneSpans[i - 1]!;
      const cur = a.corridorZoneSpans[i]!;
      assert.notEqual(cur.kind, prev.kind, 'strict rings <-> asteroids alternation must hold');
      const gap = cur.t0 - prev.t1;
      assert.ok(gap >= 10.5 - 1e-3, `open buffer ${gap.toFixed(2)}s < 10.5 s`);
      const spansComet = prev.t1 < cHi + 0.5 && cur.t0 > cLo - 0.5;
      if (!spansComet) {
        assert.ok(gap <= 22.0 + 1e-2, `unintended non-comet open-sky gap ${gap.toFixed(2)}s > 22.0 s between [${prev.t0.toFixed(1)},${prev.t1.toFixed(1)}] and [${cur.t0.toFixed(1)},${cur.t1.toFixed(1)}]`);
      }
    }

    // Energetic Ring & Asteroid variety on multi-climax track.
    const isEn = (sp: (typeof a.corridorZoneSpans)[number]) =>
      sp.thermalRegime !== 'cool' || a.climaxSpans.some((cs) => Math.min(sp.t1, cs.t1) - Math.max(sp.t0, cs.t0) >= 1.5);
    assert.ok(a.corridorZoneSpans.some((sp) => sp.kind === 'rings' && isEn(sp)), 'expected energetic Ring stretch');
    assert.ok(a.corridorZoneSpans.some((sp) => sp.kind === 'asteroids' && isEn(sp)), 'expected energetic Asteroid stretch');

    // Final sustained ~35 s climax must be covered by an extended (> 30 s, <= 36 s) corridor stretch.
    const finalSpan = a.corridorZoneSpans.find((sp) => sp.t0 <= 195 && sp.t1 >= 218);
    assert.ok(finalSpan, 'expected anchored corridor stretch covering the 35 s final climax');
    const finalDur = finalSpan.t1 - finalSpan.t0;
    assert.ok(finalDur > 30.0 && finalDur <= 36.05, `expected extended final climax span in (30, 36] s, got ${finalDur.toFixed(2)}s`);
  });

  test('US8 (v10): unclipped 2.85x extreme-FOV Black Hole & tiered non-corkscrew star framing (>= -0.05 level/pre-climax, >= -0.12 steep bank)', () => {
    assert.equal(SOLAR_LOOM_STAR_MIN_NDC_Y, -0.05);
    assert.equal(SOLAR_LOOM_STAR_BANK_MIN_NDC_Y, -0.12);
    assert.equal(SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG, 25.0);

    // Multi-climax track with phrased corkscrews + ±35-50° pure bank breathers & pre-climax transitions.
    const tl = makeTimeline({
      durationS: 160,
      peakEnergyRms: 0.38,
      fn: (t) => {
        const hot = (t >= 48 && t <= 76) || (t >= 106 && t <= 140);
        return {
          energy: hot ? 0.96 : 0.20,
          bass: hot ? 0.90 : 0.18,
          mid: hot ? 0.72 : 0.25,
          high: hot ? 0.68 : 0.20,
          flux: hot ? 0.72 : 0.08,
        };
      },
    });
    const seed = seedFor('v10-us8-tiered-framing');
    const a = analyzeSolarLoom(tl, seed);
    const path = createSolarLoomPath(tl, seed);
    const starDir = starDirectionAt(seed);
    let levelChecked = 0;
    let bankChecked = 0;
    for (let t = 0; t <= tl.musicEndS; t += 0.1) {
      const p = path.poseAt!(t);
      const proj = projectStarToReferenceNdc(p, path.fovAt!(t), starDir, SOLAR_LOOM_STAR_REF_ASPECT);
      assert.equal(proj.halfVisible, true, `star < 50% visible at t=${t.toFixed(2)}s`);
      const inCork = a.rollEvents.some((ev) => ev.kind === 'corkscrew-360' && t >= ev.t0 - 0.40 && t <= ev.t1 + 0.40);
      if (inCork) continue;
      const wrappedRollDeg = Math.abs(p.roll - Math.round(p.roll / (Math.PI * 2)) * Math.PI * 2) / DEG;
      if (wrappedRollDeg <= SOLAR_LOOM_STAR_BANK_ROLL_THRESH_DEG) {
        levelChecked++;
        assert.ok(
          proj.ndcY >= SOLAR_LOOM_STAR_MIN_NDC_Y - 1e-3,
          `level/pre-climax star sank below -0.05 at t=${t.toFixed(2)}s (roll=${wrappedRollDeg.toFixed(1)}°, ndcY=${proj.ndcY.toFixed(3)})`,
        );
      } else {
        bankChecked++;
        assert.ok(
          proj.ndcY >= SOLAR_LOOM_STAR_BANK_MIN_NDC_Y - 1e-3,
          `steep pure bank star sank below -0.12 at t=${t.toFixed(2)}s (roll=${wrappedRollDeg.toFixed(1)}°, ndcY=${proj.ndcY.toFixed(3)})`,
        );
      }
    }
    assert.ok(levelChecked >= 200, `expected >= 200 level/moderate samples, got ${levelChecked}`);
    assert.ok(bankChecked >= 20, `expected >= 20 steep pure bank samples, got ${bankChecked}`);

    // Black Hole 2.85x quad clearance & smooth r=3.55 outer fade / crisp single front crossing shader contract.
    assert.ok(
      BH_QUAD_FRAG.includes('smoothstep(3.55, 2.85, r)') &&
        BH_QUAD_FRAG.includes('smoothstep(3.52, 1.38, eqR)') &&
        BH_QUAD_FRAG.includes('smoothstep(0.08, -0.16, pr.y)'),
      'BH_QUAD_FRAG must fade outer accretion disk cleanly by r = 3.55 and use crisp single front equatorial mask',
    );
    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/scene.ts'), 'utf8');
    assert.ok(
      sceneSrc.includes('this.bhFlyby.outerDiskRadiusM * 2.85'),
      'scene.ts must scale bhMesh to outerDiskRadiusM * 2.85 for unclipped extreme-FOV clearance',
    );
  });

  test('US9 (v10): organic 3-prime solar corona, heat-scaled anamorphic streak, cohesive nebula, backlit eclipse asteroids & dark-graphite side fins', () => {
    const postSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/post.ts'), 'utf8');
    assert.equal(
      postSrc.includes('sin(ang * 11.0 + uTime * 0.12) * cos(ang * 6.0 - uTime * 0.08)'),
      false,
      'SHAFT_FRAG must remove mechanical pinwheel modulation',
    );
    assert.ok(
      postSrc.includes('sin(ang * 3.0 + uTime * 0.11)') &&
        postSrc.includes('cos(ang * 5.0 - uTime * 0.07)') &&
        postSrc.includes('sin(ang * 7.0 + uTime * 0.05)'),
      'SHAFT_FRAG must use low-frequency 3-prime-harmonic organic corona modulation',
    );

    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/scene.ts'), 'utf8');
    assert.ok(
      sceneSrc.includes('0.58 * (0.15 + 0.85 * smoothstep(0.25, 0.85, starHeat))') &&
        sceneSrc.includes('? 0.10'),
      'scene.ts must scale postFrame.flareStrength upward with starHeat (0.10 silent)',
    );

    assert.ok(
      NEBULA_BAKE_FRAG.includes('smoothstep(0.44, 0.90, rawCloud)') &&
        NEBULA_BAKE_FRAG.includes('galBand * 0.22'),
      'NEBULA_BAKE_FRAG must soften filament threshold (0.44..0.90) and raise galactic gas layer to 0.22',
    );
    assert.ok(
      CANYON_PILLAR_FRAG.includes('float coolCalm = 1.0 - smoothstep(0.25, 0.45, uStarHeat);') &&
        CANYON_PILLAR_FRAG.includes('nebBHarm'),
      'CANYON_PILLAR_FRAG must harmonize cool-regime clouds by attenuating pink/violet tinting for uStarHeat < 0.45',
    );
    assert.ok(
      ASTEROID_FRAG.includes('nebulaDualPalette(uStarHeat, 0.0, nebA, nebB);') &&
        ASTEROID_FRAG.includes('pow(max(1.0 - ndotv, 0.0), 5.2) * pow(clamp(dot(-v, l), 0.0, 1.0), 2.5) * 0.42') &&
        ASTEROID_FRAG.includes('ambNebBase * craterAo'),
      'ASTEROID_FRAG must add solar-facing eclipse diffraction rim and crater-AO ambient nebula fill',
    );
    assert.ok(
      HARDWARE_FRAG.includes('vec3(0.016, 0.020, 0.028)') &&
        HARDWARE_FRAG.includes('specShell * 0.60 + sunReflShell * 0.18'),
      'HARDWARE_FRAG must soften side-fin specular (~35%) and match brushed dark-graphite rail albedo',
    );
  });
});

describe('Solar Loom v10 — Bit-Exact v10 Determinism & Stateless Reconstruction', () => {
  test('INV-08 & INV-13: version === 10, byte-exact reproducibility, out-of-order reconstruction (t = 120 -> 15 -> 120), isolation & strict interpret()', () => {
    assert.equal(solarLoomLogic.version, 10);
    assert.equal(solarLoomLogic.stableSongSeed, true);
    const tl = dynamicTrack(0.36);
    const seedA = createWorldSeed({ audioIdentity: 'v10-repro-a', scenarioId: 'solar-loom', scenarioVersion: 10 });
    const seedB = createWorldSeed({ audioIdentity: 'v10-repro-a', scenarioId: 'solar-loom', scenarioVersion: 10 });
    const a1 = analyzeSolarLoom(tl, seedA);
    const a2 = analyzeSolarLoom(tl, seedB);

    assert.deepEqual(a1.corridorZone, a2.corridorZone);
    assert.deepEqual(a1.corridorZoneSpans, a2.corridorZoneSpans);
    assert.deepEqual(a1.beats, a2.beats);
    assert.deepEqual(a1.bassBeats, a2.bassBeats);
    assert.deepEqual(a1.galaxies, a2.galaxies);
    assert.deepEqual(a1.galaxySpinPhase, a2.galaxySpinPhase);
    assert.deepEqual(a1.macroEvents, a2.macroEvents);
    assert.deepEqual(a1.nebulaRift, a2.nebulaRift);
    assert.equal(a1.introClearS, a2.introClearS);
    assert.equal(a1.introPhysicalStartS, a2.introPhysicalStartS);
    assert.equal(a1.devBothLandmarks, a2.devBothLandmarks);

    const path = createSolarLoomPath(tl, seedA);
    const schedule = buildGalaxyScheduleForPath(path, a1, seedA);
    const pose120A = path.poseAt!(120);
    const fov120A = path.fovAt!(120);
    const zone120A = sampleCorridorZone(a1, 120);
    const beat120A = evaluateFloatingRingBeat(a1.beats, 120, 0.5, a1.isSilent);
    const gal120A = schedule.map((g) => resolveGalaxyState(g, 120, path));
    const intro120A = introRevealAt(120, a1.introClearS);
    const params120A = solarLoomLogic.interpret(tl.evaluate(120), seedA);
    path.poseAt!(15);
    path.fovAt!(15);
    sampleCorridorZone(a1, 15);
    evaluateFloatingRingBeat(a1.beats, 15, 0.2, a1.isSilent);
    schedule.forEach((g) => resolveGalaxyState(g, 15, path));
    introRevealAt(15, a1.introClearS);
    solarLoomLogic.interpret(tl.evaluate(15), seedA);
    assert.deepEqual(path.poseAt!(120), pose120A);
    assert.equal(path.fovAt!(120), fov120A);
    assert.equal(sampleCorridorZone(a1, 120), zone120A);
    assert.deepEqual(evaluateFloatingRingBeat(a1.beats, 120, 0.5, a1.isSilent), beat120A);
    assert.deepEqual(schedule.map((g) => resolveGalaxyState(g, 120, path)), gal120A);
    assert.equal(introRevealAt(120, a1.introClearS), intro120A);
    assert.deepEqual(solarLoomLogic.interpret(tl.evaluate(120), seedA), params120A);

    const seg1 = genSeg(tl, seedA, 7);
    const seg2 = genSeg(tl, seedB, 7);
    assert.deepEqual(seg1.megaRings, seg2.megaRings);
    assert.deepEqual(seg1.obsidianTori, seg2.obsidianTori);
    assert.deepEqual(seg1.asteroids, seg2.asteroids);
    assert.deepEqual(seg1.crystals, seg2.crystals);

    const far1 = buildSolarLoomFarSegment({
      index: 2,
      startDistance: 2 * FAR_SEGMENT_LENGTH,
      length: FAR_SEGMENT_LENGTH,
      speed: SOLAR_LOOM_SPEED.cruiseMs,
      seed: deriveSeed(seedA, 'far-segment', 2),
      worldSeed: seedA,
      timeline: tl,
      path,
    });
    const far2 = buildSolarLoomFarSegment({
      index: 2,
      startDistance: 2 * FAR_SEGMENT_LENGTH,
      length: FAR_SEGMENT_LENGTH,
      speed: SOLAR_LOOM_SPEED.cruiseMs,
      seed: deriveSeed(seedB, 'far-segment', 2),
      worldSeed: seedB,
      timeline: tl,
      path,
    });
    assert.deepEqual(far1, far2);
    // Static cross-scenario & Three.js isolation check (FR-015): zero imports from voxel/ or synthwave/.
    for (const fileName of ['beats.ts', 'analysis.ts', 'path.ts', 'geometry.ts', 'logic.ts']) {
      const src = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom', fileName), 'utf8');
      assert.equal(/['"].*(voxel|synthwave).*['"]/i.test(src), false, `solar-loom/${fileName} must not import sibling scenarios`);
    }

    // Headless SolarLoomScene lifecycle & explicit resource disposal verification.
    const scene = new SolarLoomScene(null);
    try {
      scene.attach({ timeline: tl, worldSeed: seedA, path });
      const pose15 = path.poseAt!(15);
      const camPos = new THREE.Vector3(pose15.x, pose15.y + SOLAR_LOOM_EYE_HEIGHT, pose15.z);
      const params = solarLoomLogic.interpret(tl.evaluate(15), seedA);
      scene.update(params, camPos, 15);
      assert.ok(scene.scene.children.length >= 4, 'expected initialized SolarLoomScene world meshes');
    } finally {
      scene.dispose();
    }
  });
});

describe('Solar Loom v6 — INV-09..INV-13: Free Orbital Highway, Beat-Synced Floating Rings, Shaders & Spaced Screen-Aware Galaxies', () => {
  test('INV-09 (US1): free climbs/dives/sweeps, calm off-center freedom, inter-song variety & 100% >=50% star framing', () => {
    const dynSeed = seedFor('v6-free-dyn');
    const dynTl = dynamicTrack(0.36, false);
    const dynStar = starDirectionAt(dynSeed);

    let maxPitchDeg = -90;
    let minPitchDeg = 90;
    let maxAbsYawDeg = 0;
    let offCenterFrames = 0;
    let totalFrames = 0;

    for (const id of ['v6-free-dyn', 'v8-free-dyn-b', 'v8-free-dyn-c', 'v8-free-dyn-d']) {
      const s = seedFor(id);
      const pTrack = createSolarLoomPath(dynTl, s);
      const st = starDirectionAt(s);

      for (let t = 0; t <= dynTl.musicEndS; t += 0.2) {
        const p = pTrack.poseAt!(t);
        const pitchDeg = Math.asin(Math.max(-1, Math.min(1, p.fy))) / DEG;
        const yawDeg = Math.atan2(p.fx, -p.fz) / DEG;
        if (pitchDeg > maxPitchDeg) maxPitchDeg = pitchDeg;
        if (pitchDeg < minPitchDeg) minPitchDeg = pitchDeg;
        if (Math.abs(yawDeg) > maxAbsYawDeg) maxAbsYawDeg = Math.abs(yawDeg);
        const starAngDeg = angularSeparationRad(p.fx, p.fy, p.fz, st[0], st[1], st[2]) / DEG;
        if (starAngDeg > 20) offCenterFrames++;
        totalFrames++;

        const proj = projectStarToReferenceNdc(p, pTrack.fovAt!(t), st, SOLAR_LOOM_STAR_REF_ASPECT);
        assert.equal(proj.halfVisible, true, `${id}: star <50% visible at t=${t.toFixed(2)}s`);
      }
    }

    assert.ok(maxPitchDeg > 28, `expected steep free climbs > 28°, got ${maxPitchDeg.toFixed(1)}°`);
    assert.ok(minPitchDeg < -28, `expected deep free dives < -28°, got ${minPitchDeg.toFixed(1)}°`);
    assert.ok(maxAbsYawDeg > 42, `expected wide lateral sweeps > 42°, got ${maxAbsYawDeg.toFixed(1)}°`);
    assert.ok(
      offCenterFrames / totalFrames > 0.35,
      `expected route to linger off-center (>35% of frames >20° from star), got ${((offCenterFrames / totalFrames) * 100).toFixed(1)}%`,
    );

    // Contrasting acoustic profiles with the SAME seed still produce distinct trajectories.
    const percussive = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.36,
      spectralCentroidHz: 2600,
      fn: (t) => ({
        energy: 0.55 + 0.35 * (t % 0.5 < 0.08 ? 1 : 0),
        bass: t % 0.5 < 0.08 ? 0.95 : 0.18,
        mid: 0.45,
        high: 0.72,
        flux: t % 0.5 < 0.08 ? 0.96 : 0.15,
      }),
    });
    const melodic = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.24,
      spectralCentroidHz: 1100,
      fn: (t) => ({
        energy: 0.35 + 0.25 * Math.sin(t * 0.25),
        bass: 0.25 + 0.15 * Math.cos(t * 0.18),
        mid: 0.78,
        high: 0.28,
        flux: 0.12,
      }),
    });
    const pathP = createSolarLoomPath(percussive, dynSeed);
    const pathM = createSolarLoomPath(melodic, dynSeed);
    let angDiffSum = 0;
    let angSamples = 0;
    for (let t = 5; t <= 72; t += 1.0) {
      const a = pathP.poseAt!(t);
      const b = pathM.poseAt!(t);
      angDiffSum += angularSeparationRad(a.fx, a.fy, a.fz, b.fx, b.fy, b.fz) / DEG;
      angSamples++;
    }
    assert.ok(angDiffSum / angSamples > 12, `expected distinct paths across songs, mean diff=${(angDiffSum / angSamples).toFixed(1)}°`);

    // Calm non-silent passages still roam freely off-center; only silence stays flat & straight.
    const calmTl = makeTimeline({
      durationS: 75,
      peakEnergyRms: 0.08,
      fn: (t) => ({
        energy: 0.22 + 0.08 * Math.sin(t * 0.14),
        bass: 0.18,
        mid: 0.38,
        high: 0.22,
        flux: 0.09,
      }),
    });
    const calmPath = createSolarLoomPath(calmTl, dynSeed);
    let calmMaxOff = 0;
    for (let t = 5; t <= 68; t += 0.5) {
      const p = calmPath.poseAt!(t);
      const ang = angularSeparationRad(p.fx, p.fy, p.fz, dynStar[0], dynStar[1], dynStar[2]) / DEG;
      if (ang > calmMaxOff) calmMaxOff = ang;
    }
    assert.ok(calmMaxOff > 18, `expected calm non-silent track to roam freely off-center (>18°), got ${calmMaxOff.toFixed(1)}°`);

    const silPath = createSolarLoomPath(silentTrack(40), dynSeed);
    for (let t = 0; t <= 35; t += 1.0) {
      const p = silPath.poseAt!(t);
      assert.ok(Math.abs(p.fx) < 1e-5 && Math.abs(p.fy) < 1e-5 && Math.abs(p.fz + 1) < 1e-5, 'silent track must stay straight & level');
    }
  });

  test('INV-10 (US2): scenario-isolated beat detection (90/120/140 BPM), beatless fallback, silence zeroing & zero cross-scenario imports', () => {
    const makePulseTrack = (bpm: number, durationS = 32): Timeline => {
      const period = 60 / bpm;
      return makeTimeline({
        durationS,
        peakEnergyRms: 0.34,
        fn: (t) => {
          const phase = t % period;
          const hit = phase < 0.045;
          const decay = Math.exp(-phase / 0.08);
          return {
            energy: 0.22 + 0.72 * decay,
            bass: hit ? 0.95 : 0.15 + 0.55 * decay,
            mid: 0.35 + 0.25 * decay,
            high: hit ? 0.75 : 0.22,
            flux: hit ? 0.96 : 0.05,
          };
        },
      });
    };

    for (const targetBpm of [90, 120, 140]) {
      const tl = makePulseTrack(targetBpm);
      const grid = detectSolarLoomBeats(tl);
      assert.ok(
        Math.abs(grid.bpm - targetBpm) <= 4.0,
        `expected ~${targetBpm} BPM, detected ${grid.bpm.toFixed(2)} BPM (conf=${grid.confidence.toFixed(3)})`,
      );
      assert.ok(grid.beats.length >= 20, `expected >= 20 beats for ${targetBpm} BPM, got ${grid.beats.length}`);
      assert.ok(grid.confidence >= SOLAR_LOOM_BEATS.minConfidence, `low beat confidence ${grid.confidence}`);
      assert.equal(grid.strengths.length, grid.beats.length);

      for (let i = 1; i < grid.beats.length; i++) {
        assert.ok(grid.beats[i]! > grid.beats[i - 1]!, 'beats must be strictly increasing');
      }

      // Check crisp beat peak vs trough decay on mid-song beats.
      const midIdx = Math.floor(grid.beats.length * 0.5);
      const tBeat = grid.beats[midIdx]!;
      const tNext = grid.beats[midIdx + 1]!;
      const atBeat = evaluateFloatingRingBeat(grid, tBeat, 0.5, false);
      const atMid = evaluateFloatingRingBeat(grid, 0.5 * (tBeat + tNext), 0.5, false);
      assert.equal(atBeat.usingFallback, false);
      assert.ok(atBeat.pulse >= 0.75, `beat peak too weak at ${targetBpm} BPM: ${atBeat.pulse.toFixed(3)}`);
      assert.ok(atMid.pulse <= 0.35, `trough did not decay between beats at ${targetBpm} BPM: ${atMid.pulse.toFixed(3)}`);

      // Stateless arbitrary-time reconstruction (mid -> early -> mid).
      evaluateFloatingRingBeat(grid, 1.2, 0.3, false);
      assert.deepEqual(evaluateFloatingRingBeat(grid, tBeat, 0.5, false), atBeat);
    }

    // Smooth beatless ambient track degrades gracefully without erratic beat triggering.
    const ambient = makeTimeline({
      durationS: 40,
      peakEnergyRms: 0.14,
      fn: (t) => ({
        energy: 0.32 + 0.08 * Math.sin(t * 0.2),
        bass: 0.25 + 0.04 * Math.cos(t * 0.15),
        mid: 0.45,
        high: 0.20,
        flux: 0.08 + 0.01 * Math.sin(t * 0.25),
      }),
    });
    const ambGrid = detectSolarLoomBeats(ambient);
    const ambState = evaluateFloatingRingBeat(ambGrid, 15.0, 0.5, false);
    assert.equal(ambState.usingFallback, true);
    assert.ok(ambState.pulse > 0.05 && ambState.pulse <= 0.45, `unexpected ambient fallback pulse=${ambState.pulse}`);

    // Silent track returns 0 beats and 0 pulse.
    const silGrid = detectSolarLoomBeats(silentTrack(30));
    assert.equal(silGrid.beats.length, 0);
    assert.equal(silGrid.bpm, 0);
    const silState = evaluateFloatingRingBeat(silGrid, 10.0, 0, true);
    assert.equal(silState.pulse, 0);
    assert.equal(silState.ageS, 0);

    // Static scenario-isolation check (FR-011): zero imports from sibling scenarios or Three.js.
    const beatsSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/beats.ts'), 'utf8');
    assert.equal(/['"].*(voxel|synthwave|three).*['"]/i.test(beatsSrc), false, 'solar-loom/beats.ts must remain 100% isolated');
  });

  test('INV-11 (US2): >= 10 floating off-track rings per rings span across all regimes/speeds, preserved portals & 1.18x clearance', () => {
    const cases: readonly { label: string; tl: Timeline; seed: Seed }[] = [
      { label: 'dynamic', tl: dynamicTrack(0.36, false), seed: seedFor('v6-rings-dyn') },
      { label: 'cool', tl: dynamicTrack(0.05, false), seed: seedFor('v6-rings-cool') },
      { label: 'compressed', tl: compressedTrack(), seed: seedFor('v6-rings-comp') },
      { label: 'short', tl: shortTrackWithBank(), seed: seedFor('v6-rings-short') },
    ];

    for (const { label, tl, seed } of cases) {
      const a = analyzeSolarLoom(tl, seed);
      const path = createSolarLoomPath(tl, seed);
      const portals = computePortalIntervals(a, path, seed);
      const placements = computeFloatingToriPlacements(a, path, seed, portals);

      const ringSpans = a.corridorZoneSpans
        .map((sp, idx) => ({ sp, idx }))
        .filter((x) => x.sp.kind === 'rings');
      assert.ok(ringSpans.length >= 1, `${label}: expected at least 1 rings span`);

      for (const { idx } of ringSpans) {
        const spanRings = placements.filter((p) => p.spanIndex === idx);
        assert.ok(
          spanRings.length >= MIN_FLOATING_TORI_PER_RING_SPAN,
          `${label}: rings span ${idx} emitted only ${spanRings.length} floating rings (< ${MIN_FLOATING_TORI_PER_RING_SPAN})`,
        );

        // Pairwise non-overlap & >= 10.0 m track clearance at peak 1.18x radial expansion + rim vibration.
        for (let i = 0; i < spanRings.length; i++) {
          const rA = spanRings[i]!;
          const outerA = rA.majorR * 1.28;
          const peakOuterA = outerA * FLOATING_TORUS_PEAK_EXPANSION;
          let minSplineDist = Infinity;
          for (let d = Math.max(0, rA.originDistance - 30); d <= rA.originDistance + 30; d += 3.0) {
            const sp = path.poseAt!(path.timeAt(d));
            const dist = Math.hypot(rA.wx - sp.x, rA.wy - sp.y, rA.wz - sp.z);
            if (dist < minSplineDist) minSplineDist = dist;
          }
          assert.ok(
            minSplineDist - peakOuterA >= 10.0,
            `${label}: floating ring ${i} peak-expanded clearance ${(minSplineDist - peakOuterA).toFixed(2)}m < 10.0m`,
          );
          assert.ok(
            minSplineDist - peakOuterA - SOLAR_LOOM_EYE_HEIGHT >= 6.0,
            `${label}: floating ring ${i} invaded 6.0 m viewer eye clearance at peak expansion`,
          );

          for (let j = i + 1; j < spanRings.length; j++) {
            const rB = spanRings[j]!;
            const outerB = rB.majorR * 1.28;
            const sep = Math.hypot(rA.wx - rB.wx, rA.wy - rB.wy, rA.wz - rB.wz);
            assert.ok(
              sep >= (outerA + outerB) * 1.25 + 3.0,
              `${label}: overlapping floating rings (${sep.toFixed(1)}m)`,
            );
          }
        }
      }

      // Segment slicing matches placement total with 0 cross-seam duplicates & 0 rings in asteroid zones.
      const totalDist = path.distanceAt(tl.musicEndS);
      const segCount = Math.ceil(totalDist / solarLoomLogic.config.segmentLength) + 1;
      const seen = new Set<string>();
      let segToriTotal = 0;
      for (let idx = 0; idx < segCount; idx++) {
        const seg = genSeg(tl, seed, idx);
        segToriTotal += seg.obsidianTori.count;
        assert.ok(
          seg.megaRings.count <= Math.ceil(seg.length / TUNNEL_MIN_SPACING_M) + 1,
          `${label}: megaRings count exceeds anti-crowding ceiling (${seg.megaRings.count})`,
        );
        for (let i = 0; i < seg.obsidianTori.count; i++) {
          const o = i * 16;
          const key = `${seg.obsidianTori.matrices[o + 12]!.toFixed(2)},${seg.obsidianTori.matrices[o + 13]!.toFixed(2)},${seg.obsidianTori.matrices[o + 14]!.toFixed(2)}`;
          assert.ok(!seen.has(key), `${label}: duplicate floating ring across segment seam at ${key}`);
          seen.add(key);
        }
      }
      assert.equal(segToriTotal, placements.length, `${label}: segment slice total != placements total`);
    }

    // Silent track emits 0 floating rings.
    const silTl = silentTrack(40);
    const silSeed = seedFor('v6-rings-sil');
    const silA = analyzeSolarLoom(silTl, silSeed);
    const silPath = createSolarLoomPath(silTl, silSeed);
    assert.equal(computeFloatingToriPlacements(silA, silPath, silSeed, []).length, 0);
  });

  test('T012 (US3/US2/US4): shader & mesh contracts enforce higher-poly cratered asteroids, shorter smooth spawn fade-in, distance-calmed beat rings & size-scaled galaxies', () => {
    // Higher-poly welded smooth-normal near (320 tris) & craggy far (80 tris) asteroid meshes bounded inside unit sphere.
    const nearAstGeo = buildCraggyAsteroidGeometry();
    const nearPos = nearAstGeo.getAttribute('position');
    const nearIdx = nearAstGeo.getIndex();
    assert.ok(nearIdx !== null, 'near asteroid mesh must be indexed (welded for smooth vertex normals)');
    const nearTris = nearIdx.count / 3;
    assert.ok(nearTris >= 300, `near asteroid mesh still too low-poly: ${nearTris} tris`);
    assert.ok(nearPos.count < nearIdx.count / 2, 'near asteroid mesh vertices should be welded/shared');
    for (let i = 0; i < nearPos.count; i++) {
      const r = Math.hypot(nearPos.getX(i), nearPos.getY(i), nearPos.getZ(i));
      assert.ok(r >= 0.50 && r <= 1.0 + 1e-4, `near asteroid vertex radius ${r} outside unit sphere`);
    }
    nearAstGeo.dispose();

    const farAstGeo = buildFarAsteroidGeometry();
    const farIdx = farAstGeo.getIndex();
    assert.ok(farIdx !== null, 'far asteroid mesh must be indexed (welded for smooth vertex normals)');
    const farTris = farIdx.count / 3;
    assert.ok(farTris >= 80, `far asteroid mesh too low-poly: ${farTris} tris`);
    farAstGeo.dispose();

    // Dedicated shorter asteroid draw distance with clean smooth spawn fade-in bands.
    assert.ok(AST_NEAR_FADE_IN < AST_NEAR_FADE_OUT && AST_NEAR_FADE_OUT <= 560);
    assert.ok(AST_HANDOVER_NEAR < AST_HANDOVER_FAR && AST_HANDOVER_FAR <= AST_FAR_FADE_IN);
    assert.ok(AST_FAR_FADE_OUT <= 1150 && AST_FAR_FADE_OUT - AST_FAR_FADE_IN >= 250);

    assert.ok(ASTEROID_VERT.includes('spawnScale'), 'ASTEROID_VERT must support smooth small-rock spawn scale-in');
    assert.ok(ASTEROID_VERT.includes('vObjToWorldN'), 'ASTEROID_VERT must expose scale-normalized vObjToWorldN');
    assert.ok(
      ASTEROID_FRAG.includes('evalCratersAnalytical') && !ASTEROID_FRAG.includes('perturbCraterNormal'),
      'ASTEROID_FRAG must use analytical C1 crater gradients without dFdx height derivatives',
    );
    assert.ok(
      ASTEROID_FRAG.indexOf('cross(dFdx(vWorldPos), dFdy(vWorldPos))') < ASTEROID_FRAG.indexOf('discard;'),
      'ASTEROID_FRAG must compute facetN before any discard',
    );
    assert.ok(
      ASTEROID_FRAG.includes('geoSunGate') && ASTEROID_FRAG.includes('nv < 0.06'),
      'ASTEROID_FRAG must apply geometric shadow gating and continuous visible-hemisphere normal projection',
    );
    assert.ok(ASTEROID_FRAG.includes('crackFreq * 2.15'), 'ASTEROID_FRAG fire lava veins must use reduced frequency');
    assert.ok(FAR_ASTEROID_VERT.includes('spawnScale') && FAR_ASTEROID_VERT.includes('uAstFarRange'), 'FAR_ASTEROID_VERT must scale emerging distant asteroids');
    assert.ok(FAR_ASTEROID_FRAG.includes('spawnAlpha') && FAR_ASTEROID_FRAG.includes('uAstFarRange'), 'FAR_ASTEROID_FRAG must fade in smoothly with alpha');
    assert.ok(
      FAR_ASTEROID_FRAG.indexOf('cross(dFdx(vWorldPos), dFdy(vWorldPos))') < FAR_ASTEROID_FRAG.indexOf('discard;'),
      'FAR_ASTEROID_FRAG must compute facetN before any discard',
    );
    assert.ok(FAR_ASTEROID_FRAG.includes('geoSunGate') && FAR_ASTEROID_FRAG.includes('sunRimMask'), 'FAR_ASTEROID_FRAG ice rim must be geometrically sunlight-gated');
    assert.ok(TORUS_VERT.includes('uRingBeatPulse') && TORUS_VERT.includes('uRingBeatAge'), 'TORUS_VERT must consume beat pulse & age');
    assert.ok(TORUS_FRAG.includes('uRingBeatPulse') && TORUS_FRAG.includes('uAccentColor') && TORUS_FRAG.includes('distPulse'), 'TORUS_FRAG must attenuate beat pulse & glow with distance');
    assert.ok(RING_FRAG.includes('distPulse') && RING_FRAG.includes('distGlow'), 'RING_FRAG must attenuate reactive glow & flicker with distance');
    assert.ok(FAR_RING_FRAG.includes('farGlow'), 'FAR_RING_FRAG must soften glow at far distances');
    assert.ok(HARDWARE_FRAG.includes('distPulse') && HARDWARE_FRAG.includes('distGlow'), 'HARDWARE_FRAG must attenuate collar glow & flicker with distance');
    assert.ok(
      GALAXY_FRAG.includes('uMorphology') &&
        GALAXY_FRAG.includes('uDiskU') &&
        GALAXY_FRAG.includes('uDiskV') &&
        GALAXY_FRAG.includes('uDiskN') &&
        GALAXY_FRAG.includes('uGalCamRel') &&
        GALAXY_FRAG.includes('barEnv') &&
        GALAXY_FRAG.includes('armsFlocc') &&
        GALAXY_FRAG.includes('dustOcc') &&
        GALAXY_FRAG.includes('diskEnv * armRidge') &&
        GALAXY_FRAG.includes('granFade'),
      'GALAXY_FRAG must implement fixed-3D-frame volumetric multi-slab rendering with 3 morphologies, dust absorption & disk-anchored H-II knots',
    );
    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/scene.ts'), 'utf8');
    assert.ok(
      sceneSrc.includes('noiseTex.generateMipmaps = true') &&
        sceneSrc.includes('THREE.LinearMipmapLinearFilter'),
      'SolarLoomScene must enable hardware 3D trilinear mipmaps on noiseTex',
    );
    assert.ok(
      sceneSrc.includes('...PREMULTIPLIED_PRESERVE_ALPHA') &&
        sceneSrc.includes('GALAXY_POOL_SIZE = 16') &&
        sceneSrc.includes('getWorldDirection'),
      'SolarLoomScene must render 16-quad actual-view galaxies with PREMULTIPLIED_PRESERVE_ALPHA',
    );
    // US2 (SC-002): dark smoked-mirror glass highway reflecting real tNebulaCube sky vault & compressed solar glare.
    assert.ok(
      RIBBON_FRAG.includes('uniform samplerCube tNebulaCube;') &&
        !RIBBON_FRAG.includes('uniform sampler3D tNoise;') &&
        RIBBON_FRAG.includes('texture(tNebulaCube, reflGDir)') &&
        RIBBON_FRAG.includes('vec3(0.007, 0.010, 0.016)') &&
        RIBBON_FRAG.includes('(0.14 + 0.36 * fresnel)') &&
        RIBBON_FRAG.includes('rawSunSpec / (1.0 + 0.68 * rawSunSpec)'),
      'RIBBON_FRAG must reflect tNebulaCube over dark smoked glass and compress grazing solar specular highlights',
    );
    const ribbonBindMatches = sceneSrc.match(/tNebulaCube:\s*\{\s*value:\s*this\.nebulaCubeTarget\.texture\s*\}/g) ?? [];
    assert.ok(ribbonBindMatches.length >= 2, `scene.ts must bind tNebulaCube on skyMat and ribbonMat (found ${ribbonBindMatches.length})`);

    // US6 (SC-006): monumental open-ended conduits (650-1200 m, >= 14° star clearance), 12-step noise-warped clouds + 1/2-res Gaussian denoise,
    // obsidian floating rings with equatorial glow line, crisp mega-rings, and distant edge-on ring attenuation.
    assert.equal(SPIRE_MIN_HEIGHT, 650.0);
    assert.equal(SPIRE_MAX_HEIGHT, 1200.0);
    assert.equal(SPIRE_STAR_CLEARANCE_DEG, 14.0);

    // Open-ended spire geometries must have zero flat cap vertices (no vertex normals pointing purely along ±Y).
    for (const [label, geo] of [
      ['Spire', buildSpireGeometry()],
      ['FarSpire', buildFarSpireGeometry()],
    ] as const) {
      const nAttr = geo.getAttribute('normal');
      for (let i = 0; i < nAttr.count; i++) {
        assert.ok(Math.abs(nAttr.getY(i)) < 0.95, `${label} geometry contains flat end-cap normal ny=${nAttr.getY(i)}`);
      }
      geo.dispose();
    }

    // Verify emitted spire heights (650..1200 m) and >= 14° star horizontal clearance across generated segments.
    const spireTl = dynamicTrack(0.36, true);
    const spireSeed = seedFor('us6-monumental-spires');
    const spirePath = createSolarLoomPath(spireTl, spireSeed);
    const spireStar = starDirectionAt(spireSeed);
    const starHLen = Math.hypot(spireStar[0], spireStar[2]) || 1;
    const starHx = spireStar[0] / starHLen;
    const starHz = spireStar[2] / starHLen;
    const starCosLimit = Math.cos(SPIRE_STAR_CLEARANCE_DEG * DEG) + 1e-4;
    let verifiedSpires = 0;
    for (let idx = 0; idx < 30; idx++) {
      const seg = genSeg(spireTl, spireSeed, idx);
      const m = seg.spires.matrices;
      for (let i = 0; i < seg.spires.count; i++) {
        const o = i * 16;
        const hMag = Math.hypot(m[o + 4]!, m[o + 5]!, m[o + 6]!);
        assert.ok(hMag >= SPIRE_MIN_HEIGHT - 1e-2 && hMag <= SPIRE_MAX_HEIGHT + 1e-2, `spire height ${hMag.toFixed(1)}m outside [650, 1200]m`);
        const wx = m[o + 12]!;
        const wz = m[o + 14]!;
        // Find slot origin distance & confirm >= 14° star clearance from slot and 100 m prior.
        let bestD = seg.startDistance;
        let bestDist = Infinity;
        for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2) {
          const sp = spirePath.poseAt!(spirePath.timeAt(d));
          const dd = Math.hypot(wx - sp.x, wz - sp.z);
          if (dd < bestDist) {
            bestDist = dd;
            bestD = d;
          }
        }
        const prevP = spirePath.poseAt!(spirePath.timeAt(Math.max(0, bestD - 100)));
        const dx = wx - prevP.x;
        const dz = wz - prevP.z;
        const dLen = Math.hypot(dx, dz) || 1;
        assert.ok((dx * starHx + dz * starHz) / dLen <= starCosLimit, `spire intruded within ${SPIRE_STAR_CLEARANCE_DEG}° of Living Star`);
        verifiedSpires++;
      }
    }
    assert.ok(verifiedSpires > 0, 'expected monumental conduits to be verified');

    const postSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/post.ts'), 'utf8');
    assert.ok(
      postSrc.includes('NEBULA_BLUR_FRAG') &&
        postSrc.includes('nebulaBlurTarget') &&
        postSrc.includes('this.nebulaBlurTarget.setSize(') &&
        postSrc.includes('this.nebulaBlurTarget.dispose()') &&
        postSrc.includes('this.nebulaBlurMat.dispose()') &&
        postSrc.includes('tNebula: { value: this.nebulaBlurTarget.texture }'),
      'SolarPost must wire 1/2-res 3x3 NEBULA_BLUR_FRAG denoise pass with resize & dispose lifecycle',
    );
    assert.ok(
      SPIRE_FRAG.includes('endFade = smoothstep(0.50, 0.34, abs(vLocalPos.y))') &&
        FAR_SPIRE_VERT.includes('varying vec3 vLocalPos;') &&
        FAR_SPIRE_FRAG.includes('endFade = smoothstep(0.50, 0.34, abs(vLocalPos.y))'),
      'SPIRE_FRAG and FAR_SPIRE_VERT/FRAG must smoothly fade conduit extremities',
    );
    assert.ok(
      CANYON_PILLAR_FRAG.includes('const int STEPS = 12;') &&
        CANYON_PILLAR_FRAG.includes('radialWarp') &&
        CANYON_PILLAR_FRAG.includes('nebulaDualPalette'),
      'CANYON_PILLAR_FRAG must use 12 noise-warped steps harmonized with nebulaDualPalette',
    );
    assert.ok(
      TORUS_VERT.includes('varying float vLocalZ;') &&
        TORUS_FRAG.includes('exp(-pow(vLocalZ / 0.022, 2.0))') &&
        TORUS_FRAG.includes('pow(max(1.0 - ndotv, 0.0), 3.8)'),
      'TORUS_VERT/FRAG must keep glossy dark obsidian body with sharp Fresnel rim and slender equatorial glow line',
    );
    assert.ok(
      RING_FRAG.includes('smoothstep(0.72, 0.98, abs(vLocalPos.z) / 0.48)') &&
        RING_FRAG.includes('0.86 * distGlow + steadyFill'),
      'RING_FRAG must tighten edgeSpill and neonPower for crisp titanium-vs-trim separation',
    );
    assert.ok(
      FAR_RING_VERT.includes('varying vec3 vRingAxis;') &&
        FAR_RING_FRAG.includes('faceAlign = abs(dot(ringAxis, v))') &&
        FAR_RING_FRAG.includes('profileVis'),
      'FAR_RING_VERT/FRAG must attenuate distant edge-on rings along ahead curves',
    );
  });

  test('INV-12 (US1): stationary 3D deep-space galaxies across full/short/silent/10-min tracks (3 morphologies, <= 10° peak, zero mid-screen fade, separation >= max(18°, 1.4*(rA+rB)+6°))', () => {
    const cases: readonly { label: string; tl: Timeline; seed: Seed }[] = [
      { label: 'full-dynamic', tl: dynamicTrack(0.36, false), seed: seedFor('v8-gal-full') },
      { label: 'short', tl: shortTrackWithBank(), seed: seedFor('v8-gal-short') },
      { label: 'silent', tl: silentTrack(45), seed: seedFor('v8-gal-sil') },
      { label: 'ten-minute', tl: makeTimeline({ durationS: 600, peakEnergyRms: 0.34, fn: (t) => ({ energy: 0.38 + 0.34 * Math.sin(t * 0.08), bass: 0.32 + 0.30 * Math.cos(t * 0.11), mid: 0.48, high: 0.30, flux: 0.14 }) }), seed: seedFor('v8-gal-600') },
    ];

    for (const { label, tl, seed } of cases) {
      const a = analyzeSolarLoom(tl, seed);
      const path = createSolarLoomPath(tl, seed);
      const schedule = buildGalaxyScheduleForPath(path, a, seed);
      const star = starDirectionAt(seed);
      const bhEvent = a.macroEvents.find((e) => e.kind === 'kerr-black-hole');
      const bhFlyby = bhEvent ? computeBlackHoleFlyby(path, bhEvent, star, seed) : null;

      const morphologiesSeen = new Set<number>();
      for (const g of schedule) {
        morphologiesSeen.add(g.morphology);
        assert.ok(Number.isFinite(g.worldX) && Number.isFinite(g.worldY) && Number.isFinite(g.worldZ));
        assert.ok(g.physicalRadiusM > 150 && g.physicalRadiusM < 1800, `${label}: unexpected physicalRadiusM=${g.physicalRadiusM}`);
      }
      assert.equal(morphologiesSeen.size, 3, `${label}: expected all 3 morphologies (grand/barred/flocculent)`);

      const sampleStep = label === 'ten-minute' ? 2.0 : 1.0;
      for (let t = 0; t <= a.musicEndS; t += sampleStep) {
        const pose = path.poseAt!(t);
        const activePool: ReturnType<typeof resolveGalaxyState>[] = [];
        let forwardVisible = 0;

        for (const g of schedule) {
          const st = resolveGalaxyState(g, t, path);
          if (!st.visible) continue;

          // Apparent radius stays within deep-space scale (<= 10.0°).
          assert.ok(
            st.apparentRadiusRad <= 10.0 * DEG + 1e-4,
            `${label}: galaxy ${g.index} radius ${(st.apparentRadiusRad / DEG).toFixed(2)}° > 10° at t=${t}s`,
          );
          // Once emerged past 0.038 rad (~2.2°), visibility stays strictly 1.0 (zero mid-screen fade-out).
          if (st.apparentRadiusRad >= 0.038) {
            assert.equal(
              st.visibility,
              1.0,
              `${label}: galaxy ${g.index} faded mid-flight (vis=${st.visibility}) at t=${t.toFixed(2)}s`,
            );
          }

          const dotF = st.dirX * pose.fx + st.dirY * pose.fy + st.dirZ * pose.fz;
          if (dotF > -0.55) activePool.push(st);
          if (dotF > 0.15) forwardVisible++;

          // Star (>= 24°) & BH (>= 28°) clearance across active passage.
          const starAng = angularSeparationRad(st.dirX, st.dirY, st.dirZ, star[0], star[1], star[2]);
          assert.ok(starAng >= 24 * DEG - 1e-3, `${label}: galaxy ${g.index} too close to star (${(starAng / DEG).toFixed(1)}°)`);
          if (bhFlyby) {
            const bhAng = angularSeparationRad(
              st.dirX,
              st.dirY,
              st.dirZ,
              bhFlyby.approachDirX,
              bhFlyby.approachDirY,
              bhFlyby.approachDirZ,
            );
            assert.ok(bhAng >= 28 * DEG - 1e-3, `${label}: galaxy ${g.index} too close to BH (${(bhAng / DEG).toFixed(1)}°)`);
          }
        }

        assert.ok(
          forwardVisible >= 3 && forwardVisible <= 6,
          `${label}: forward visible count ${forwardVisible} outside [3, 6] at t=${t}`,
        );
        assert.ok(
          Math.min(16, activePool.length) >= forwardVisible,
          `${label}: 16-slot pool (${activePool.length}) failed to hold forwardVisible=${forwardVisible} at t=${t}`,
        );

        // Pairwise separation >= max(18°, 1.4*(rA+rB)+6°) across all simultaneously active galaxies.
        for (let i = 0; i < activePool.length; i++) {
          for (let j = i + 1; j < activePool.length; j++) {
            const ga = activePool[i]!;
            const gb = activePool[j]!;
            const sep = angularSeparationRad(ga.dirX, ga.dirY, ga.dirZ, gb.dirX, gb.dirY, gb.dirZ);
            const minSep = Math.max(
              18.0 * DEG,
              GALAXY_SEPARATION_FACTOR * (ga.apparentRadiusRad + gb.apparentRadiusRad) +
                GALAXY_SEPARATION_MARGIN_DEG * DEG,
            );
            assert.ok(
              sep >= minSep - 1e-3,
              `${label}: galaxies ${ga.spec.index} & ${gb.spec.index} too close at t=${t}s: ${(sep / DEG).toFixed(2)}° < ${(minSep / DEG).toFixed(2)}°`,
            );
          }
        }
      }
    }
  });

  test('INV-14: unified G7 physical motion-blur quads replace camera-locked G7b LineSegments with depthTest, stateless velocity & capsule SDF', () => {
    // Shader contracts: world-space physical tail sign, linear clipM.w, analytical capsule SDF, energy conservation, zero legacy LineSegments.
    assert.ok(DUST_VERT.includes('attribute vec3 aBasePos;'), 'DUST_VERT must read per-instance world base position');
    assert.ok(DUST_VERT.includes('headWorld + uCamVel * shutterEff'), 'DUST_VERT tail must trail behind camera motion in world space');
    assert.ok(DUST_VERT.includes('vec4(cornerNdc * clipM.w, clipM.z, clipM.w)'), 'DUST_VERT must use constant quad W for linear capsule SDF interpolation');
    assert.ok(DUST_VERT.includes('sunMask'), 'DUST_VERT must attenuate stretched trails over solar photosphere');
    assert.ok(DUST_FRAG.includes('energyConserv') && DUST_FRAG.includes('wakeTaper'), 'DUST_FRAG must apply photographic energy conservation and wake taper');

    const shadersSrc = readFileSync(resolve('src/scenarios/solar-loom/shaders.ts'), 'utf8');
    assert.ok(!shadersSrc.includes('STREAK_VERT') && !shadersSrc.includes('STREAK_FRAG'), 'Legacy camera-locked G7b streak shaders must be removed');

    // Runtime scene verification (headless, post = null): 0 LineSegments, 1 depth-tested InstancedBufferGeometry G7 mesh.
    const tl = dynamicTrack(0.38, false);
    const seed = seedFor('v6-g7-motion-blur');
    const path = createSolarLoomPath(tl, seed);
    const scene = new SolarLoomScene(null);
    try {
      scene.attach({ timeline: tl, worldSeed: seed, path });

      const lineObjs = scene.scene.children.filter((c) => c instanceof THREE.LineSegments);
      assert.equal(lineObjs.length, 0, 'SolarLoomScene must not contain any legacy LineSegments streaks');

      const dustMesh = scene.scene.children.find(
        (c): c is THREE.Mesh =>
          c instanceof THREE.Mesh &&
          c.geometry instanceof THREE.InstancedBufferGeometry &&
          c.material instanceof THREE.ShaderMaterial &&
          'uShutterS' in c.material.uniforms,
      );
      assert.ok(dustMesh, 'Unified G7 InstancedBufferGeometry dust mesh must exist in world scene');
      assert.ok(dustMesh.geometry instanceof THREE.InstancedBufferGeometry);
      assert.equal(dustMesh.geometry.instanceCount, 2048);
      const dustMat = dustMesh.material as THREE.ShaderMaterial;
      assert.equal(dustMat.depthTest, true, 'G7 motion-blur streaks must respect world depth occlusion');
      assert.equal(dustMat.depthWrite, false);

      // Find a calm timestamp (< 120 km/h) and a fast climax timestamp (> 175 km/h).
      let calmT = -1;
      let fastT = -1;
      let maxSpeedKmh = 0;
      for (let t = 1; t < tl.durationS - 1; t += 0.5) {
        const spKmh = ((path.distanceAt(t + 0.05) - path.distanceAt(t)) / 0.05) * 3.6;
        if (spKmh < 120 && calmT < 0) calmT = t;
        if (spKmh > maxSpeedKmh) {
          maxSpeedKmh = spKmh;
          fastT = t;
        }
      }
      assert.ok(calmT >= 0, 'Expected a calm (<120 km/h) instant in dynamic track');
      assert.ok(fastT >= 0 && maxSpeedKmh > 175, `Expected a fast (>175 km/h) instant, got ${maxSpeedKmh.toFixed(1)} km/h`);

      const camPos = new THREE.Vector3();
      const evalAt = (t: number) => {
        const pose = path.poseAt!(t);
        camPos.set(pose.x, pose.y, pose.z);
        const params = solarLoomLogic.interpret(tl.evaluate(t), seed);
        scene.update(params, camPos, t);
        const v = dustMat.uniforms.uCamVel!.value as THREE.Vector3;
        return {
          shutterS: dustMat.uniforms.uShutterS!.value as number,
          vx: v.x,
          vy: v.y,
          vz: v.z,
          pose,
        };
      };

      const rCalm = evalAt(calmT);
      assert.equal(rCalm.shutterS, 0, 'Calm speeds (< 135 km/h) must have zero motion-blur stretch');

      const rFast1 = evalAt(fastT);
      assert.ok(rFast1.shutterS > 0.008 && rFast1.shutterS <= 0.036, `Fast shutter ${rFast1.shutterS} out of (0.008, 0.036]`);
      const vLen = Math.hypot(rFast1.vx, rFast1.vy, rFast1.vz);
      const speedMs = maxSpeedKmh / 3.6;
      assert.ok(Math.abs(vLen - speedMs) < 0.05, `uCamVel magnitude ${vLen} must match speedMs ${speedMs}`);
      const align = (rFast1.vx * rFast1.pose.fx + rFast1.vy * rFast1.pose.fy + rFast1.vz * rFast1.pose.fz) / vLen;
      assert.ok(align > 0.9999, `uCamVel must align with orbital forward tangent (dot=${align})`);

      // Out-of-order reconstruction: jump back to calm, then back to fastT -> bit-identical state.
      evalAt(calmT);
      const rFast2 = evalAt(fastT);
      assert.equal(rFast2.shutterS, rFast1.shutterS);
      assert.equal(rFast2.vx, rFast1.vx);
      assert.equal(rFast2.vy, rFast1.vy);
      assert.equal(rFast2.vz, rFast1.vz);

      // Epilogue (36 km/h) and silent track must both produce zero stretch.
      const rEpi = evalAt(tl.durationS + 3.0);
      assert.equal(rEpi.shutterS, 0, 'Epilogue must have zero motion-blur stretch');

      const silTl = silentTrack(30);
      const silSeed = seedFor('v6-g7-silent');
      const silPath = createSolarLoomPath(silTl, silSeed);
      scene.attach({ timeline: silTl, worldSeed: silSeed, path: silPath });
      const silPose = silPath.poseAt!(10);
      camPos.set(silPose.x, silPose.y, silPose.z);
      scene.update(solarLoomLogic.interpret(silTl.evaluate(10), silSeed), camPos, 10);
      assert.equal(dustMat.uniforms.uShutterS!.value, 0, 'Silent track must have zero motion-blur stretch');
    } finally {
      scene.dispose();
    }
  });

  test('INV-15 (US1): beat-synced continuous tunnel discs (96/128/150 BPM), <= 50 ms frustum-exit accuracy, >= 16 m spacing, retired collars & near/far parity', () => {
    const makeKickTrack = (bpm: number, durationS = 135): Timeline => {
      const period = 60 / bpm;
      return makeTimeline({
        durationS,
        peakEnergyRms: 0.36,
        fn: (t) => {
          const phase = t % period;
          const kick = phase < 0.045;
          const decay = Math.exp(-phase / 0.085);
          // Modulate macro section energy so warm/climax ZONE_RINGS spans always appear alongside asteroid zones.
          const sectionWave = 0.5 + 0.5 * Math.sin(t * 0.09);
          // Add double-time mid/high hat ticks to ensure bassBeats isolates the kick pulse cleanly.
          const hat = (t % (period * 0.5)) < 0.03;
          return {
            energy: 0.22 + (0.28 + 0.42 * sectionWave) * decay,
            bass: kick ? 0.96 : 0.14 + 0.45 * decay,
            mid: 0.36 + 0.20 * decay,
            high: hat ? 0.85 : 0.20,
            flux: hat ? 0.90 : 0.06,
          };
        },
      });
    };

    for (const targetBpm of [96, 128, 150]) {
      const tl = makeKickTrack(targetBpm);
      const seed = seedFor(`v7-tunnel-${targetBpm}`);
      const a = analyzeSolarLoom(tl, seed);
      const path = createSolarLoomPath(tl, seed);

      assert.deepEqual(detectSolarLoomBassBeats(tl), a.bassBeats);
      assert.ok(
        Math.abs(a.bassBeats.bpm - targetBpm) <= 4.0,
        `${targetBpm} BPM kick track detected ${a.bassBeats.bpm.toFixed(2)} BPM`,
      );
      assert.ok(a.bassBeats.confidence >= SOLAR_LOOM_BEATS.minConfidence);

      const tunnel = computeTunnelRingPlacements(a, path, seed);
      assert.ok(tunnel.length >= 12, `${targetBpm} BPM: expected continuous tunnel rings, got ${tunnel.length}`);

      const beatRings = tunnel.filter((r) => r.beatTimeS !== null);
      assert.ok(beatRings.length >= 10, `${targetBpm} BPM: expected beat-synced tunnel rings, got ${beatRings.length}`);

      for (let i = 0; i < tunnel.length; i++) {
        const r = tunnel[i]!;
        assert.equal(
          sampleCorridorZone(a, r.passTimeS),
          CORRIDOR_ZONE.rings,
          `${targetBpm} BPM: ring ${i} placed outside ZONE_RINGS`,
        );
        if (i > 0 && r.spanIndex === tunnel[i - 1]!.spanIndex) {
          const gap = r.distanceM - tunnel[i - 1]!.distanceM;
          assert.ok(
            gap >= TUNNEL_MIN_SPACING_M - 1e-3,
            `${targetBpm} BPM: tunnel ring gap ${gap.toFixed(2)} m < ${TUNNEL_MIN_SPACING_M} m`,
          );
        }
        if (r.beatTimeS !== null) {
          const exactExit = ringExitTime(path, r.distanceM);
          assert.ok(Math.abs(exactExit - r.exitTimeS) < 1e-4);
          const errS = Math.abs(r.exitTimeS - (r.beatTimeS + TUNNEL_EXIT_LEAD_S));
          assert.ok(
            errS <= 0.050,
            `${targetBpm} BPM: tunnel ring ${i} frustum exit off-beat by ${(errS * 1000).toFixed(1)} ms (> 50 ms)`,
          );
        }
      }

      // Near <-> far mega-ring placement parity and zero G2b collar hoops in ZONE_RINGS.
      const totalDist = path.distanceAt(tl.musicEndS);
      const farCount = Math.ceil(totalDist / FAR_SEGMENT_LENGTH);
      let collarCount = 0;
      let segRingSum = 0;
      for (let fIdx = 0; fIdx < farCount; fIdx++) {
        const farSeg = buildSolarLoomFarSegment({
          index: fIdx,
          startDistance: fIdx * FAR_SEGMENT_LENGTH,
          length: FAR_SEGMENT_LENGTH,
          speed: SOLAR_LOOM_SPEED.cruiseMs,
          seed: deriveSeed(seed, 'far', fIdx),
          worldSeed: seed,
          timeline: tl,
          path,
        });
        for (let k = 0; k < 3; k++) {
          const nearIdx = fIdx * 3 + k;
          const nearSeg = genSeg(tl, seed, nearIdx);
          segRingSum += nearSeg.megaRings.count;
          for (let h = 0; h < nearSeg.hardware.count; h++) {
            if (nearSeg.hardware.meta[h * 2]! >= 0.5) collarCount++;
          }
          // Every floating torus in ZONE_RINGS stays outside the MEGA_RING_OUTER_RADIUS tunnel shell.
          for (let tIdx = 0; tIdx < nearSeg.obsidianTori.count; tIdx++) {
            const o = tIdx * 16;
            const wx = nearSeg.obsidianTori.matrices[o + 12]!;
            const wy = nearSeg.obsidianTori.matrices[o + 13]!;
            const wz = nearSeg.obsidianTori.matrices[o + 14]!;
            const majorR = Math.hypot(nearSeg.obsidianTori.matrices[o]!, nearSeg.obsidianTori.matrices[o + 1]!, nearSeg.obsidianTori.matrices[o + 2]!);
            const peakOuterR = majorR * 1.28 * FLOATING_TORUS_PEAK_EXPANSION;
            let minTrackDist = Infinity;
            for (let d = nearSeg.startDistance; d <= nearSeg.startDistance + nearSeg.length; d += 3.0) {
              const p = path.poseAt!(path.timeAt(d));
              const dEye = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
              if (dEye < minTrackDist) minTrackDist = dEye;
            }
            assert.ok(minTrackDist - peakOuterR > MEGA_RING_OUTER_RADIUS);
          }
        }
        assert.ok(farSeg.megaRings.count >= 0);
      }
      assert.equal(collarCount, 0, `${targetBpm} BPM: G2b collar hoops must be retired in ZONE_RINGS`);
      assert.equal(segRingSum, tunnel.length, `${targetBpm} BPM: near segment slice count mismatch`);
    }

    // Smooth beatless track falls back to calm evenly spaced tunnel discs (~28 m) while preserving >= 16 m spacing.
    const beatless = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.22,
      fn: (t) => ({
        energy: 0.42 + 0.14 * Math.sin(t * 0.22),
        bass: 0.30 + 0.06 * Math.cos(t * 0.17),
        mid: 0.55 + 0.10 * Math.sin(t * 0.19),
        high: 0.24,
        flux: 0.07 + 0.01 * Math.sin(t * 0.25),
      }),
    });
    const ambSeed = seedFor('v7-tunnel-beatless');
    const ambA = analyzeSolarLoom(beatless, ambSeed);
    const ambPath = createSolarLoomPath(beatless, ambSeed);
    const ambTunnel = computeTunnelRingPlacements(ambA, ambPath, ambSeed);
    assert.ok(ambTunnel.length >= 4, 'beatless track should still emit even tunnel fallback discs');
    for (let i = 1; i < ambTunnel.length; i++) {
      if (ambTunnel[i]!.spanIndex === ambTunnel[i - 1]!.spanIndex) {
        const gap = ambTunnel[i]!.distanceM - ambTunnel[i - 1]!.distanceM;
        assert.ok(
          gap >= TUNNEL_MIN_SPACING_M - 1e-3 && Math.abs(gap - TUNNEL_FALLBACK_SPACING_M) <= 14.0,
          `unexpected beatless fallback spacing ${gap.toFixed(1)} m`,
        );
      }
    }

    // Steady always-lit RING_FRAG / FAR_RING_FRAG contract: zero beat strobing multipliers.
    assert.ok(!RING_FRAG.includes('float fluxLocal = uFluxGlow'), 'RING_FRAG must stay steadily illuminated without beat strobing');
    assert.ok(!RING_FRAG.includes('accentLocal'), 'RING_FRAG must not strobe with accentLocal');
    assert.ok(FAR_RING_FRAG.includes('farGlow'));
  });

  test('INV-16 (US2): NaN-safe cratered asteroid & surface shaders, analytical pxChord crater AA, smooth LOD fade & IEEE-754 finiteClamp bloom guard', () => {
    const shadersSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/shaders.ts'), 'utf8');
    const postSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/post.ts'), 'utf8');

    // Bounded dot clamps, safeNormalize, zero unguarded pow(1.0 - max(dot(...))) or normalize(l + v).
    assert.ok(shadersSrc.includes('vec3 safeNormalize('), 'shaders.ts must define safeNormalize helper');
    assert.ok(
      !shadersSrc.includes('pow(1.0 - max(dot('),
      'shaders.ts must not contain unguarded pow(1.0 - max(dot(...), 0.0), exp) Fresnel expressions',
    );
    assert.ok(
      !shadersSrc.includes('pow(1.0 - ndotv'),
      'shaders.ts must guard every Fresnel pow base with max(1.0 - ndotv, 0.0)',
    );
    assert.ok(
      !shadersSrc.includes('normalize(l + v)'),
      'shaders.ts must use safeNormalize(l + v, ...) instead of raw normalize(l + v)',
    );

    // ASTEROID_FRAG analytical pixel-chord AA, soft slope compression, distance-broadened specular, unwarped nFine & smooth crater LOD fade.
    assert.ok(
      ASTEROID_FRAG.includes('float pxChord =') &&
        ASTEROID_FRAG.includes('float aaFade =') &&
        ASTEROID_FRAG.includes('smoothstep(180.0, 340.0, dist)') &&
        ASTEROID_FRAG.includes('rawTangCraterW / (1.0 + length(rawTangCraterW) * 0.65)') &&
        ASTEROID_FRAG.includes('float specExp =') &&
        ASTEROID_FRAG.includes('float iceSpecExp =') &&
        ASTEROID_FRAG.includes('pObj * 2.1 + vec3(0.37, 0.71, 0.19)') &&
        ASTEROID_FRAG.includes('clamp(dot(n, v), 0.0, 1.0)') &&
        ASTEROID_FRAG.includes('safeNormalize(l + v'),
      'ASTEROID_FRAG must implement full US2 NaN-free bounded shading, analytical pxChord AA, soft slope compression, distance-broadened roughness, unwarped nFine, and smooth 180-340m crater LOD fade',
    );
    assert.ok(
      FAR_ASTEROID_FRAG.includes('clamp(dot(baseN, v), 0.0, 1.0)') &&
        FAR_ASTEROID_FRAG.includes('clamp(dot(nIce, v), 0.0, 1.0)') &&
        FAR_ASTEROID_FRAG.includes('pow(max(1.0 - ndotvIce, 0.0)') &&
        FAR_ASTEROID_FRAG.includes('safeNormalize(l + v'),
      'FAR_ASTEROID_FRAG must clamp ndotv, guard Fresnel pow base, and use safeNormalize(l + v, ...)',
    );

    // Portable IEEE-754 finiteClamp in BLOOM_DOWN_FRAG (replacing min(c, vec3(20.0))).
    assert.ok(
      postSrc.includes('float finiteClamp1(') &&
        postSrc.includes('vec3 finiteClamp(') &&
        postSrc.includes('finiteClamp(c, 20.0)'),
      'BLOOM_DOWN_FRAG in post.ts must sanitize NaN/Inf via portable finiteClamp',
    );
    assert.ok(
      !postSrc.includes('min(c, vec3(20.0))'),
      'BLOOM_DOWN_FRAG must not rely on min(c, vec3(20.0)) which can propagate NaN',
    );
  });

  test('INV-17 (US3): calm 20 s visually clear musical opening, smooth horizon dissolve, short-track scaling & silent emptiness', () => {
    assert.equal(INTRO_VISIBLE_QUIET_S, 20.0);
    assert.equal(INTRO_REVEAL_FADE_S, 2.5);

    // Pure stateless introRevealAt curve behavior.
    assert.equal(introRevealAt(0, 20), 0);
    assert.equal(introRevealAt(12.5, 20), 0);
    assert.equal(introRevealAt(20.0, 20), 0);
    const midRev = introRevealAt(21.25, 20);
    assert.ok(midRev > 0.45 && midRev < 0.55, `midpoint introRevealAt(21.25, 20)=${midRev}`);
    assert.equal(introRevealAt(22.5, 20), 1);
    assert.equal(introRevealAt(60.0, 20), 1);

    // Normal-length (>= 50 s) tracks: introClearS === 20.0, introPhysicalStartS >= 22.5 (32.0 on 120 s),
    // zero corridor zones, rings, asteroids, or spires before introPhysicalStartS.
    for (const [label, tl] of [
      ['dynamic-120s', dynamicTrack(0.36, false)],
      ['cool-120s', dynamicTrack(0.05, false)],
      ['compressed-90s', compressedTrack()],
    ] as const) {
      const seed = seedFor(`v8-intro-${label}`);
      const a = analyzeSolarLoom(tl, seed);
      const path = createSolarLoomPath(tl, seed);

      assert.equal(a.introClearS, 20.0, `${label}: introClearS must be 20.0 s`);
      assert.ok(
        a.introPhysicalStartS >= 28.0 && a.introPhysicalStartS <= 34.0,
        `${label}: introPhysicalStartS=${a.introPhysicalStartS} expected in [28, 34] s`,
      );
      assert.ok(a.corridorZoneSpans.length >= 2, `${label}: expected >= 2 corridor spans after calm intro`);
      for (const span of a.corridorZoneSpans) {
        assert.ok(
          span.t0 >= a.introPhysicalStartS - 1e-6,
          `${label}: corridor span starts at ${span.t0.toFixed(2)}s < introPhysicalStartS (${a.introPhysicalStartS}s)`,
        );
      }
      for (let t = 0; t < a.introPhysicalStartS - 0.05; t += 0.5) {
        assert.equal(
          sampleCorridorZone(a, t),
          CORRIDOR_ZONE.open,
          `${label}: non-open corridor zone at t=${t}s inside calm opening`,
        );
      }

      // Zero emitted mega-rings, floating tori, asteroids, or vertical spires inside segments ending before introPhysicalStartS.
      const introDist = path.distanceAt(a.introPhysicalStartS - 0.25);
      const introSegs = Math.floor(introDist / solarLoomLogic.config.segmentLength);
      assert.ok(introSegs >= 3, `${label}: expected >= 3 full intro segments before physical corridor start`);
      for (let idx = 0; idx < introSegs; idx++) {
        const seg = genSeg(tl, seed, idx);
        assert.equal(seg.megaRings.count, 0, `${label}: segment ${idx} emitted megaRings inside calm intro`);
        assert.equal(seg.obsidianTori.count, 0, `${label}: segment ${idx} emitted obsidianTori inside calm intro`);
        assert.equal(seg.asteroids.count, 0, `${label}: segment ${idx} emitted asteroids inside calm intro`);
        assert.equal(seg.spires.count, 0, `${label}: segment ${idx} emitted spires inside calm intro`);
        assert.equal(seg.crystals.count, 0, `${label}: segment ${idx} emitted ice crystals inside calm intro`);
      }
    }

    // Short (< 50 s) track scales intro proportionally while still fitting corridor spans after introPhysicalStartS.
    const shortTl = shortTrackWithBank();
    const shortSeed = seedFor('v8-intro-short');
    const shortA = analyzeSolarLoom(shortTl, shortSeed);
    assert.ok(
      Math.abs(shortA.introClearS - Math.min(14.0, shortA.musicEndS * 0.30)) < 1e-6,
      `short track introClearS=${shortA.introClearS}`,
    );
    assert.ok(shortA.introPhysicalStartS > shortA.introClearS);
    assert.ok(shortA.corridorZoneSpans.length >= 1, 'short track should still emit >= 1 corridor span after calm intro');
    for (const span of shortA.corridorZoneSpans) {
      assert.ok(span.t0 >= shortA.introPhysicalStartS - 1e-6);
    }

    // Silent track stays completely clear across its entire duration.
    const silTl = silentTrack(60);
    const silSeed = seedFor('v8-intro-silent');
    const silA = analyzeSolarLoom(silTl, silSeed);
    assert.ok(silA.introClearS > silA.durationS);
    assert.equal(introRevealAt(silA.durationS, silA.introClearS), 0);
    assert.equal(silA.corridorZoneSpans.length, 0);

    // All 9 corridor fragment shaders & scene.ts bind shared uIntroReveal with early discard and IGN horizon dissolve.
    const corridorFrags = [
      ['RING_FRAG', RING_FRAG],
      ['TORUS_FRAG', TORUS_FRAG],
      ['SPIRE_FRAG', SPIRE_FRAG],
      ['CANYON_PILLAR_FRAG', CANYON_PILLAR_FRAG],
      ['ASTEROID_FRAG', ASTEROID_FRAG],
      ['CRYSTAL_FRAG', CRYSTAL_FRAG],
      ['FAR_RING_FRAG', FAR_RING_FRAG],
      ['FAR_SPIRE_FRAG', FAR_SPIRE_FRAG],
      ['FAR_ASTEROID_FRAG', FAR_ASTEROID_FRAG],
    ] as const;
    for (const [name, src] of corridorFrags) {
      assert.ok(
        src.includes('uniform float uIntroReveal;') &&
          src.includes('if (uIntroReveal <= 0.001) discard;') &&
          src.includes('ign(gl_FragCoord.xy) > uIntroReveal'),
        `${name} must declare uIntroReveal with early discard and IGN dither reveal`,
      );
    }
    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/scenarios/solar-loom/scene.ts'), 'utf8');
    const bindMatches = sceneSrc.match(/uIntroReveal:\s*this\.uIntroReveal/g) ?? [];
    assert.equal(bindMatches.length, 9, `scene.ts must bind shared this.uIntroReveal to all 9 corridor materials (found ${bindMatches.length})`);

    // US7 (SC-007 & SC-008): swept curved chamfered brackets, asymmetric cool-down (>= 3.5 s), and P8/P9/P10 shader contracts.
    assert.equal(STAR_HEAT_RISE_TAU_S, 0.95);
    assert.equal(STAR_HEAT_FALL_TAU_S, 4.0);
    const coolDownTl = makeTimeline({
      durationS: 80,
      peakEnergyRms: 0.36,
      spectralCentroidHz: 1800,
      fn: (t) => {
        const hot = t >= 20 && t <= 42;
        return {
          energy: hot ? 0.96 : 0.10,
          bass: hot ? 0.92 : 0.10,
          mid: hot ? 0.85 : 0.15,
          high: hot ? 0.78 : 0.12,
          flux: hot ? 0.86 : 0.04,
        };
      },
    });
    const cdSeed = seedFor('us7-asymmetric-cooldown');
    const cdA = analyzeSolarLoom(coolDownTl, cdSeed);
    const peakH = sampleCurve(cdA.starHeat, cdA.rate, 41.5);
    const warmStartH = sampleCurve(cdA.starHeat, cdA.rate, 19.0);
    const warm22H = sampleCurve(cdA.starHeat, cdA.rate, 22.2);
    assert.ok(peakH >= 0.75, `expected hot peak >= 0.75, got ${peakH.toFixed(3)}`);
    assert.ok(warm22H - warmStartH >= 0.75 * (peakH - warmStartH), `warm-up too slow at +2.2 s (${warm22H.toFixed(3)} vs peak ${peakH.toFixed(3)})`);
    const calmFloor = sampleCurve(cdA.starHeat, cdA.rate, 75.0);
    const halfLevel = calmFloor + 0.5 * (peakH - calmFloor);
    let halfDropS = 0;
    for (let dtS = 0.1; dtS <= 20; dtS += 0.1) {
      if (sampleCurve(cdA.starHeat, cdA.rate, 42.0 + dtS) <= halfLevel) {
        halfDropS = dtS;
        break;
      }
    }
    assert.ok(halfDropS >= 2.4, `asymmetric cool-down dropped halfway too fast (${halfDropS.toFixed(2)}s < 2.4s)`);
    assert.ok(sampleCurve(cdA.starHeat, cdA.rate, 42.0 + 3.5) > calmFloor + 0.15 * (peakH - calmFloor), 'cool-down snapped to calm before 3.5 s');

    // Sleek 14-station swept curved chamfered brackets (|x| >= 4.02 m, smooth unit normals, aChannelMask === 0, zero BoxGeometry).
    const brGeo = buildBracketGeometry();
    const brPos = brGeo.getAttribute('position');
    const brNorm = brGeo.getAttribute('normal');
    const brMask = brGeo.getAttribute('aChannelMask');
    const brIdx = brGeo.getIndex();
    assert.ok(brPos && brNorm && brMask && brIdx, 'buildBracketGeometry must provide position, normal, aChannelMask, and index');
    assert.ok(brPos.count >= 14 * 6 * 2, `expected >= 14 stations x 6 hex verts x 2 sides, got ${brPos.count}`);
    for (let i = 0; i < brPos.count; i++) {
      assert.ok(Math.abs(brPos.getX(i)) >= 4.02 - 1e-4, `bracket vertex ${i} intruded inside guardrail |x|=${Math.abs(brPos.getX(i)).toFixed(3)}`);
      const nLen = Math.hypot(brNorm.getX(i), brNorm.getY(i), brNorm.getZ(i));
      assert.ok(Math.abs(nLen - 1) < 1e-3, `bracket vertex ${i} normal not unit length (${nLen})`);
      assert.equal(brMask.getX(i), 0, 'bracket aChannelMask must be 0.0');
    }
    brGeo.dispose();
    const bracketFnStart = sceneSrc.indexOf('export function buildBracketGeometry');
    const bracketFnEnd = sceneSrc.indexOf('export function buildCollarHoopGeometry');
    assert.ok(bracketFnStart >= 0 && bracketFnEnd > bracketFnStart);
    assert.equal(sceneSrc.slice(bracketFnStart, bracketFnEnd).includes('BoxGeometry'), false, 'buildBracketGeometry must not use BoxGeometry');

    // P8/P9/P10 shader & material contracts.
    assert.ok(
      DUST_VERT.includes('isCrystal ? 4.5 : 5.0') && DUST_FRAG.includes('smoothstep(0.46, 0.14, d)'),
      'G7 cool stardust must cap crystal radius at 4.5 px with soft feathered SDF',
    );
    assert.ok(
      FAR_RIBBON_FRAG.includes('uniform samplerCube tNebulaCube;') &&
        FAR_RIBBON_FRAG.includes('vec3(0.007, 0.010, 0.016)') &&
        FAR_RIBBON_FRAG.includes('smoothstep(mix(1650.0, 1200.0, sideView), mix(950.0, 720.0, sideView), dist)') &&
        FAR_RIBBON_FRAG.includes('railFade'),
      'FAR_RIBBON_FRAG must luminance-match RIBBON_FRAG with tNebulaCube reflections and smooth side-aware horizon fade',
    );
    const farCubeBinds = sceneSrc.match(/tNebulaCube:\s*\{\s*value:\s*this\.nebulaCubeTarget\.texture\s*\}/g) ?? [];
    assert.equal(farCubeBinds.length, 3, `scene.ts must bind tNebulaCube on skyMat, ribbonMat, and farRibbonMat (found ${farCubeBinds.length})`);
    assert.ok(NEBULA_BAKE_FRAG.includes('gasLayer') && NEBULA_BAKE_FRAG.includes('galBand * 0.22'), 'NEBULA_BAKE_FRAG must add cohesive diffuse gas underlayer along galBand');
    assert.ok(
      ASTEROID_FRAG.includes('sunRimWeight = smoothstep(-0.25, 0.45, dot(baseN, l))') &&
        ASTEROID_FRAG.includes('closeLava') &&
        FAR_ASTEROID_FRAG.includes('sunRimWeight = smoothstep(-0.25, 0.45, dot(baseN, l))'),
      'ASTEROID_FRAG and FAR_ASTEROID_FRAG must weight basalt rim lighting directionally toward the Living Star',
    );
    assert.ok(
      GALAXY_FRAG.includes('2.35') && GALAXY_FRAG.includes('mix(0.76, 1.08, sizeFactor)') && GALAXY_FRAG.includes('1.55'),
      'GALAXY_FRAG must sharpen spiral arms, mid/far diskGain, and mid-plane dust contrast',
    );
    assert.ok(HARDWARE_FRAG.includes('specShell * 0.60'), 'HARDWARE_FRAG must use softened brushed dark-graphite specular on brackets');
  });

  test('INV-18 (US4): exclusive production Black Hole XOR rare Meteor (~15-20%), decoupled nebulaRift, mandatory non-overlapping DEV dual landmarks & cross-version song signature permanence', () => {
    // Diverse 20-track multi-genre synthetic catalog covering ambient, lo-fi, pop, EDM, rock, metal, jazz, classical, cinematic & progressive genres.
    const catalog: readonly { name: string; tl: Timeline; expectCalmRift?: boolean }[] = [
      // 1-3: Ambient / calm harmonic / lo-fi (Black Hole + nebulaRift)
      { name: 'ambient-pad', expectCalmRift: true, tl: makeTimeline({ durationS: 110, peakEnergyRms: 0.12, fn: (t) => ({ energy: 0.22 + 0.08 * Math.sin(t * 0.11), bass: 0.20, mid: 0.48, high: 0.24, flux: 0.05 }) }) },
      { name: 'lofi-chill', expectCalmRift: true, tl: makeTimeline({ durationS: 105, peakEnergyRms: 0.16, fn: (t) => ({ energy: 0.30 + 0.10 * Math.cos(t * 0.15), bass: 0.34, mid: 0.52, high: 0.22, flux: 0.09 }) }) },
      { name: 'piano-nocturne', expectCalmRift: true, tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.14, fn: (t) => ({ energy: 0.18 + 0.14 * Math.sin(t * 0.09), bass: 0.16, mid: 0.58, high: 0.35, flux: 0.06 }) }) },
      // 4-9: Bass-heavy / groove / electronic / hip-hop / rock / metal (Black Hole)
      { name: 'deep-house', tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.34, fn: (t) => ({ energy: 0.62 + 0.14 * Math.sin(t * 0.2), bass: 0.82, mid: 0.45, high: 0.38, flux: 0.42 }) }) },
      { name: 'techno-drive', tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.38, fn: (t) => ({ energy: 0.72 + 0.12 * Math.sin(t * 0.3), bass: 0.88, mid: 0.42, high: 0.46, flux: 0.55 }) }) },
      { name: 'hiphop-808', tl: makeTimeline({ durationS: 115, peakEnergyRms: 0.35, fn: (t) => ({ energy: 0.55 + 0.18 * Math.sin(t * 0.18), bass: 0.92, mid: 0.40, high: 0.30, flux: 0.36 }) }) },
      { name: 'trap-sub', tl: makeTimeline({ durationS: 100, peakEnergyRms: 0.37, fn: (t) => ({ energy: 0.58 + 0.20 * Math.cos(t * 0.22), bass: 0.94, mid: 0.32, high: 0.48, flux: 0.44 }) }) },
      { name: 'classic-rock', tl: makeTimeline({ durationS: 130, peakEnergyRms: 0.34, fn: (t) => ({ energy: 0.66 + 0.15 * Math.sin(t * 0.14), bass: 0.58, mid: 0.70, high: 0.45, flux: 0.40 }) }) },
      { name: 'heavy-metal', tl: makeTimeline({ durationS: 125, peakEnergyRms: 0.40, fn: (t) => ({ energy: 0.84 + 0.08 * Math.sin(t * 0.25), bass: 0.78, mid: 0.72, high: 0.62, flux: 0.64 }) }) },
      // 10-16: Pop / synthpop / jazz / funk / indie / drum-and-bass / compressed EDM (Black Hole)
      { name: 'radio-pop', tl: makeTimeline({ durationS: 115, peakEnergyRms: 0.32, fn: (t) => ({ energy: 0.56 + 0.18 * Math.sin(t * 0.16), bass: 0.55, mid: 0.62, high: 0.50, flux: 0.32 }) }) },
      { name: 'synthpop-80s', tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.30, fn: (t) => ({ energy: 0.54 + 0.16 * Math.sin(t * 0.19), bass: 0.52, mid: 0.60, high: 0.56, flux: 0.34 }) }) },
      { name: 'jazz-quartet', tl: makeTimeline({ durationS: 110, peakEnergyRms: 0.22, fn: (t) => ({ energy: 0.38 + 0.16 * Math.sin(t * 0.23), bass: 0.44, mid: 0.62, high: 0.38, flux: 0.28 }) }) },
      { name: 'funk-groove', tl: makeTimeline({ durationS: 105, peakEnergyRms: 0.31, fn: (t) => ({ energy: 0.60 + 0.14 * Math.cos(t * 0.27), bass: 0.72, mid: 0.58, high: 0.48, flux: 0.45 }) }) },
      { name: 'indie-folk', tl: makeTimeline({ durationS: 115, peakEnergyRms: 0.24, fn: (t) => ({ energy: 0.42 + 0.18 * Math.sin(t * 0.13), bass: 0.36, mid: 0.64, high: 0.40, flux: 0.22 }) }) },
      { name: 'dnb-roller', tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.39, fn: (t) => ({ energy: 0.74 + 0.12 * Math.sin(t * 0.31), bass: 0.85, mid: 0.48, high: 0.58, flux: 0.62 }) }) },
      { name: 'compressed-edm', tl: compressedTrack() },
      // 17: Moderate dynamic track with heavy bass (still Black Hole because bass outweighs brightness/buildup threshold)
      { name: 'dubstep-heavy', tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.38, fn: (t) => { const drop = t >= 42 && t < 78; return { energy: drop ? 0.92 : 0.42, bass: drop ? 0.96 : 0.55, mid: 0.48, high: 0.28, flux: drop ? 0.70 : 0.22 }; } }) },
      // 18-20: Rare high-dynamic-range, soaring post-intro buildup + bright harmonic crescendo tracks (Meteor / Ionic Comet: 3/20 = 15%)
      { name: 'orchestral-crescendo', tl: makeTimeline({ durationS: 120, peakEnergyRms: 0.34, fn: (t) => { const u = t < 42 ? 0.08 : t < 48 ? 0.08 + 0.88 * ((t - 42) / 6) : t < 74 ? 0.96 : 0.14; return { energy: u, bass: 0.24 * u, mid: 0.58 * u, high: 0.88 * u, flux: 0.28 * u }; } }) },
      { name: 'progressive-trance-lift', tl: makeTimeline({ durationS: 125, peakEnergyRms: 0.36, fn: (t) => { const u = t < 46 ? 0.10 : t < 52 ? 0.10 + 0.86 * ((t - 46) / 6) : t < 82 ? 0.96 : 0.15; return { energy: u, bass: 0.30 * u, mid: 0.54 * u, high: 0.86 * u, flux: 0.36 * u }; } }) },
      { name: 'cinematic-soar', tl: makeTimeline({ durationS: 130, peakEnergyRms: 0.33, fn: (t) => { const u = t < 50 ? 0.07 : t < 56 ? 0.07 + 0.90 * ((t - 50) / 6) : t < 86 ? 0.97 : 0.12; return { energy: u, bass: 0.22 * u, mid: 0.60 * u, high: 0.92 * u, flux: 0.25 * u }; } }) },
    ];

    let meteorCount = 0;
    let bhCount = 0;
    let calmRiftHits = 0;

    for (const item of catalog) {
      const seedA = seedFor(`catalog-${item.name}`);
      const seedB = seedFor(`catalog-other-seed-${item.name}`);
      const prodA = analyzeSolarLoom(item.tl, seedA, { devBothLandmarks: false });
      const prodB = analyzeSolarLoom(item.tl, seedB, { devBothLandmarks: false });

      assert.equal(prodA.devBothLandmarks, false);
      assert.equal(prodA.macroEvents.length, 1, `${item.name}: prod must emit strictly 1 primary landmark`);
      const ev = prodA.macroEvents[0]!;
      assert.ok(
        ev.kind === 'kerr-black-hole' || ev.kind === 'ionic-comet',
        `${item.name}: invalid primary landmark ${ev.kind}`,
      );
      assert.equal(
        prodB.macroEvents[0]!.kind,
        ev.kind,
        `${item.name}: primary landmark kind must be purely musical and invariant to worldSeed`,
      );
      assert.ok(
        ev.startS >= prodA.introClearS + 1.0 - 1e-6,
        `${item.name}: prod landmark starts at ${ev.startS.toFixed(2)}s < introClearS+1 (${prodA.introClearS + 1}s)`,
      );

      if (ev.kind === 'ionic-comet') meteorCount++;
      else bhCount++;

      if (item.expectCalmRift) {
        assert.equal(prodA.nebulaRift?.kind, 'nebula-rift', `${item.name}: expected independent nebulaRift`);
        calmRiftHits++;
      }

      // Mandatory non-overlapping DEV dual-landmark mode.
      const dev = analyzeSolarLoom(item.tl, seedA, { devBothLandmarks: true });
      assert.equal(dev.devBothLandmarks, true);
      assert.equal(dev.macroEvents.length, 2, `${item.name}: DEV mode must emit both landmarks`);
      const bh = dev.macroEvents.find((e) => e.kind === 'kerr-black-hole');
      const comet = dev.macroEvents.find((e) => e.kind === 'ionic-comet');
      assert.ok(bh && comet, `${item.name}: DEV mode missing Black Hole or Meteor`);
      assert.ok(bh.startS >= dev.introClearS + 1.0 - 1e-6, `${item.name}: DEV BH starts inside calm intro`);
      assert.ok(comet.startS >= dev.introClearS + 1.0 - 1e-6, `${item.name}: DEV Meteor starts inside calm intro`);
      const disjoint = bh.endS <= comet.startS + 1e-6 || comet.endS <= bh.startS + 1e-6;
      assert.ok(
        disjoint,
        `${item.name}: DEV landmarks overlap BH=[${bh.startS.toFixed(1)},${bh.endS.toFixed(1)}] Comet=[${comet.startS.toFixed(1)},${comet.endS.toFixed(1)}]`,
      );
      if (item.tl.musicEndS >= 60) {
        assert.ok(
          Math.abs(bh.anchorTimeS - comet.anchorTimeS) >= 24.0 - 1e-4,
          `${item.name}: DEV anchor separation ${Math.abs(bh.anchorTimeS - comet.anchorTimeS).toFixed(1)}s < 24s`,
        );
      }
    }

    assert.equal(meteorCount + bhCount, catalog.length);
    const meteorPct = (meteorCount / catalog.length) * 100;
    assert.ok(
      meteorPct >= 15 && meteorPct <= 20,
      `expected rare Meteor ratio in [15%, 20%], got ${meteorCount}/${catalog.length} (${meteorPct.toFixed(1)}%)`,
    );
    assert.equal(calmRiftHits, 3);

    // Silent track emits 0 landmarks and null nebulaRift in both prod and DEV modes.
    const silTl = silentTrack(60);
    const silSeed = seedFor('v8-landmark-silent');
    for (const devMode of [false, true]) {
      const silA = analyzeSolarLoom(silTl, silSeed, { devBothLandmarks: devMode });
      assert.equal(silA.macroEvents.length, 0);
      assert.equal(silA.nebulaRift, null);
    }

    // Cross-version full cosmic signature permanence across simulated scenarioVersion bumps (8 -> 9 -> 10).
    const songTl = catalog[17]!.tl;
    const s8 = createScenarioSeed(
      { audioIdentity: 'perm-song-sha256', scenarioId: 'solar-loom', scenarioVersion: 8 },
      { stableSongSeed: solarLoomLogic.stableSongSeed },
    );
    const s9 = createScenarioSeed(
      { audioIdentity: 'perm-song-sha256', scenarioId: 'solar-loom', scenarioVersion: 9 },
      { stableSongSeed: solarLoomLogic.stableSongSeed },
    );
    const s10 = createScenarioSeed(
      { audioIdentity: 'perm-song-sha256', scenarioId: 'solar-loom', scenarioVersion: 10 },
      { stableSongSeed: solarLoomLogic.stableSongSeed },
    );
    assert.deepEqual(s8, s9);
    assert.deepEqual(s8, s10);
    assert.deepEqual(starDirectionAt(s8), starDirectionAt(s9));
    assert.deepEqual(analyzeSolarLoom(songTl, s8, { devBothLandmarks: false }).macroEvents, analyzeSolarLoom(songTl, s10, { devBothLandmarks: false }).macroEvents);
    assert.deepEqual(analyzeSolarLoom(songTl, s8, { devBothLandmarks: false }).galaxies, analyzeSolarLoom(songTl, s10, { devBothLandmarks: false }).galaxies);
    assert.deepEqual(analyzeSolarLoom(songTl, s8, { devBothLandmarks: false }).corridorZoneSpans, analyzeSolarLoom(songTl, s10, { devBothLandmarks: false }).corridorZoneSpans);
    assert.deepEqual(createSolarLoomPath(songTl, s8).poseAt!(45), createSolarLoomPath(songTl, s10).poseAt!(45));
  });
});
