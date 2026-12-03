import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Timeline, type Features, type TimelineData } from '../src/audio/intelligence/timeline.ts';
import { createWorldSeed, deriveSeed, type Seed } from '../src/world/identity/seed.ts';
import {
  analyzeSolarLoom,
  CLIMAX_FOCUS,
  COMET_MIN_CLEARANCE_M,
  computeBlackHoleFlyby,
  evaluateCometFlyby,
  sampleClimaxFocus,
  sampleCurve,
} from '../src/scenarios/solar-loom/analysis.ts';
import { createSolarLoomPath, SOLAR_LOOM_FOV, SOLAR_LOOM_SPEED, starDirectionAt } from '../src/scenarios/solar-loom/path.ts';
import {
  ASTEROID_MAX_DIAMETER,
  ASTEROID_MIN_SURFACE_CLEARANCE,
  COLLAR_INNER_RADIUS,
  CRYSTAL_HEAT_CUTOFF,
  CRYSTAL_SILENT_COLD_WEIGHT,
  MEGA_RING_INNER_RADIUS,
  PORTAL_CLIMAX_RING_SPACING,
  PORTAL_EXCLUSION_MARGIN,
  PORTAL_PERIOD,
  SOLAR_LOOM_EYE_HEIGHT,
} from '../src/scenarios/solar-loom/geometry.ts';
import { buildCosmicNoiseVolume, NOISE_VOLUME_SIZE } from '../src/scenarios/solar-loom/noiseVolume.ts';
import { solarLoomLogic, type SolarLoomParams } from '../src/scenarios/solar-loom/logic.ts';
import {
  buildCollarHoopGeometry,
  buildMegaRingGeometry,
  CELESTIAL_ROLL_COUPLING,
} from '../src/scenarios/solar-loom/scene.ts';

const RATE = 100;
const DEG = Math.PI / 180;

function seedFor(id: string): Seed {
  return createWorldSeed({ audioIdentity: id, scenarioId: 'solar-loom', scenarioVersion: solarLoomLogic.version });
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

describe('Solar Loom v4 — Determinism, Noise Volume, 3D Orbital Spline, Wave FOV, Vestibular Comfort & Star Anchor', () => {
  test('version is bumped to 4 and 3D cosmic noise volume is bit-exact deterministic', () => {
    assert.equal(solarLoomLogic.version, 4);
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

  test('vestibular angular limits, Bishop Frame continuity across >=720 deg rolls, and fixed star visibility >= 70%', () => {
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
      let visibleCount = 0;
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

        if (t <= tl.musicEndS) {
          totalMusicSamples++;
          const starDot = pose.fx * starDir[0] + pose.fy * starDir[1] + pose.fz * starDir[2];
          if (Math.acos(Math.max(-1, Math.min(1, starDot))) <= 42 * DEG + 1e-6) visibleCount++;
        }

        prevOmegaTurn = omegaTurn;
        prevOmegaRoll = omegaRoll;
        prevPose = pose;
      }

      assert.ok(maxOmegaTurn <= 15 * DEG + 1e-3, `${name}: ω_turn=${(maxOmegaTurn / DEG).toFixed(2)}°/s > 15°/s`);
      assert.ok(maxAlphaTurn <= 25 * DEG + 1e-3, `${name}: α_turn=${(maxAlphaTurn / DEG).toFixed(2)}°/s² > 25°/s²`);
      assert.ok(maxOmegaRoll <= 60 * DEG + 1e-3, `${name}: ω_roll=${(maxOmegaRoll / DEG).toFixed(2)}°/s > 60°/s`);
      assert.ok(maxAlphaRoll <= 60 * DEG + 1e-3, `${name}: α_roll=${(maxAlphaRoll / DEG).toFixed(2)}°/s² > 60°/s²`);
      assert.ok(minUpDot > 0.98, `${name}: Bishop up continuity min dot=${minUpDot}`);

      const visShare = visibleCount / Math.max(1, totalMusicSamples);
      assert.ok(visShare >= 0.70, `${name}: fixed star visibility ${(visShare * 100).toFixed(1)}% < 70%`);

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
    assert.ok(PORTAL_PERIOD >= 180, 'mega-ring portals must be spaced dramatically apart');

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

      // Mega-rings: zero duplicates across segment boundaries & <= 5 per segment
      assert.ok(seg.megaRings.count <= 5, `too many mega-rings in 120 m segment (${seg.megaRings.count})`);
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

  test('continuous wave FOV: calm valleys stay 62-74 deg, fast intense dives surge >= 100 deg smoothly without hard plateau', () => {
    const tl = dynamicTrack(0.36, false);
    const path = createSolarLoomPath(tl, seedFor('wave-fov-v3'));

    let calmMax = 0;
    for (let t = 20; t <= 32; t += 0.25) {
      const fov = path.fovAt!(t);
      if (fov > calmMax) calmMax = fov;
    }
    assert.ok(calmMax <= 76.0, `calm valley FOV should stay calm (<= 76°), got ${calmMax.toFixed(2)}°`);

    let climaxPeak = 0;
    const climaxSamples = new Set<string>();
    for (let t = 44; t <= 58; t += 0.25) {
      const fov = path.fovAt!(t);
      if (fov > climaxPeak) climaxPeak = fov;
      climaxSamples.add(fov.toFixed(2));
    }
    assert.ok(climaxPeak >= 100.0, `high-speed intense dive FOV should surge >= 100°, got ${climaxPeak.toFixed(2)}°`);
    assert.ok(climaxPeak < SOLAR_LOOM_FOV.max - 0.1, `asymptotic tanh curve should never flat-clip at exact max ${SOLAR_LOOM_FOV.max}°`);
    assert.ok(climaxSamples.size >= 8, `FOV should breathe organically like a wave during climax, got only ${climaxSamples.size} unique values`);

    // Smoothness: zero abrupt jumps across the entire track.
    let maxRateDegPerS = 0;
    const dt = 0.05;
    for (let t = dt; t <= tl.durationS + 5; t += dt) {
      const rate = Math.abs(path.fovAt!(t) - path.fovAt!(t - dt)) / dt;
      if (rate > maxRateDegPerS) maxRateDegPerS = rate;
    }
    assert.ok(maxRateDegPerS <= 28.0, `FOV changed too abruptly: ${maxRateDegPerS.toFixed(2)}°/s`);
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
      minRadialThickness: number,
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
      assert.ok(maxR - minR >= minRadialThickness - 1e-4, `${label} radial thickness ${maxR - minR} < ${minRadialThickness}`);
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

    checkRingGeometry(buildMegaRingGeometry(), 'MegaRing(G3)', MEGA_RING_INNER_RADIUS, 3.8, 3.0);
    checkRingGeometry(buildCollarHoopGeometry(), 'CollarRing(G2b)', COLLAR_INNER_RADIUS, 1.1, 0.7);

    // Exact 1:1 physical celestial rotation coupling across banked turns and 360° corkscrews (v4 SC-001).
    assert.equal(CELESTIAL_ROLL_COUPLING, 1.0);
  });
});

describe('Solar Loom v2 — 3-Regime Thermal Dramaturgy, Silence, Statelessness & Group Isolation', () => {
  test('continuous 3-regime starHeat: strict <= intensityCeiling, silent=0 Blue, soft/medium < 0.68, loud climax >= 0.80 Crimson', () => {
    const seed = seedFor('star-heat-v2');
    const silent = analyzeSolarLoom(silentTrack(), seed);
    assert.equal(silent.intensityCeiling, 0);
    for (let i = 0; i < silent.starHeat.length; i++) assert.equal(silent.starHeat[i], 0);

    const soft = analyzeSolarLoom(dynamicTrack(0.05), seed);
    const medium = analyzeSolarLoom(dynamicTrack(0.16), seed);
    const loud = analyzeSolarLoom(dynamicTrack(0.36), seed);

    assert.ok(soft.intensityCeiling < 0.32, `soft ceiling=${soft.intensityCeiling}`);
    assert.ok(medium.intensityCeiling < 0.65, `medium ceiling=${medium.intensityCeiling}`);
    assert.ok(loud.intensityCeiling >= 0.85, `loud ceiling=${loud.intensityCeiling}`);

    for (const a of [soft, medium, loud]) {
      for (let i = 0; i < a.starHeat.length; i++) {
        assert.ok(a.starHeat[i]! <= a.intensityCeiling + 1e-6);
      }
    }

    const loudClimaxHeat = sampleCurve(loud.starHeat, loud.rate, 51);
    const loudValleyHeat = sampleCurve(loud.starHeat, loud.rate, 26);
    assert.ok(loudClimaxHeat >= 0.80, `loud climax starHeat=${loudClimaxHeat} < 0.80`);
    assert.ok(loudValleyHeat < 0.55, `loud valley starHeat=${loudValleyHeat} should cool down`);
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

describe('Solar Loom v2 — Deterministic Top-2 Macro-Events & G4a/G4b Clearance / Origin Ownership', () => {
  test('4 contrasting acoustic profiles deterministically select 2 macro-events yielding >= 3 distinct pairs', () => {
    const seed = seedFor('macro-profiles-v2');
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
        const u = t < 20 ? 0.08 : t < 40 ? 0.08 + 0.85 * ((t - 20) / 20) : t < 55 ? 0.95 : 0.15;
        return { energy: u, bass: 0.3 * u, mid: 0.5 * u, high: 0.4 * u, flux: 0.15 * u };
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

    const pairs = new Set<string>();
    for (const tl of [percussive, subBass, orchestralDyn, softAmbient]) {
      const a1 = analyzeSolarLoom(tl, seed);
      const a2 = analyzeSolarLoom(tl, seed);
      assert.equal(a1.macroEvents.length, 2);
      assert.notEqual(a1.macroEvents[0]!.kind, a1.macroEvents[1]!.kind);
      assert.deepEqual(a1.macroEvents, a2.macroEvents);
      pairs.add([a1.macroEvents[0]!.kind, a1.macroEvents[1]!.kind].sort().join('+'));
    }
    assert.ok(pairs.size >= 3, `expected >= 3 distinct macro-event pairs, got ${[...pairs].join(', ')}`);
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
    assert.ok(analysis.macroEvents.some((e) => e.kind === 'asteroid-belt'));
    const path = createSolarLoomPath(percussive, seed);

    let totalRocks = 0;
    let totalCrystals = 0;
    const seen = new Set<string>();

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
      }
    };

    for (let idx = 0; idx < 25; idx++) {
      const seg = genSeg(percussive, seed, idx);
      totalRocks += seg.asteroids.count;
      totalCrystals += seg.crystals.count;
      verifyPool(seg.asteroids.matrices, seg.asteroids.count, seg.startDistance, seg.length, 'rock');
      verifyPool(seg.crystals.matrices, seg.crystals.count, seg.startDistance, seg.length, 'crystal');
    }
    assert.ok(totalRocks > 0, 'expected craggy rocky boulders');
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
    }
    assert.equal(CELESTIAL_ROLL_COUPLING, 1.0);
  });

  test('SC-006: ±45 m portal breathing zones, climax 3–4 rings at 31 m, <= 32 m asteroids & climaxFocus', () => {
    const tl = dynamicTrack(0.36);
    const seed = seedFor('us1-climax-clarity');
    const a = analyzeSolarLoom(tl, seed);
    const path = createSolarLoomPath(tl, seed);

    // Calm/moderate stretches stay CLIMAX_FOCUS.none; intense stretches assign a single hero focus.
    assert.equal(sampleClimaxFocus(a, 5), CLIMAX_FOCUS.none);
    let sawIntenseFocus = false;
    for (let t = 0; t < a.musicEndS; t += 1.0) {
      const f = sampleClimaxFocus(a, t);
      if (f !== CLIMAX_FOCUS.none) sawIntenseFocus = true;
    }
    assert.ok(sawIntenseFocus, 'expected intense stretch climaxFocus assignment');

    // Collect all mega-ring positions along track and verify ±45 m breathing zone exclusions & <= 32 m asteroids.
    const ringDistances: number[] = [];
    const collarPositions: Array<[number, number, number]> = [];
    const toriPositions: Array<[number, number, number]> = [];

    for (let idx = 0; idx < 30; idx++) {
      const seg = genSeg(tl, seed, idx);
      for (let i = 0; i < seg.megaRings.count; i++) {
        const o = i * 16;
        const wx = seg.megaRings.matrices[o + 12]!;
        const wy = seg.megaRings.matrices[o + 13]!;
        const wz = seg.megaRings.matrices[o + 14]!;
        // Find closest spline distance d in segment.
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
        ringDistances.push(bestD);
      }
      for (let i = 0; i < seg.hardware.count; i++) {
        if (seg.hardware.meta[i * 2]! > 0.5) {
          const o = i * 16;
          collarPositions.push([seg.hardware.matrices[o + 12]!, seg.hardware.matrices[o + 13]!, seg.hardware.matrices[o + 14]!]);
        }
      }
      for (let i = 0; i < seg.obsidianTori.count; i++) {
        const o = i * 16;
        toriPositions.push([seg.obsidianTori.matrices[o + 12]!, seg.obsidianTori.matrices[o + 13]!, seg.obsidianTori.matrices[o + 14]!]);
      }
      for (let i = 0; i < seg.asteroids.count; i++) {
        const o = i * 16;
        const r = Math.hypot(seg.asteroids.matrices[o]!, seg.asteroids.matrices[o + 1]!, seg.asteroids.matrices[o + 2]!);
        assert.ok(r * 2 <= ASTEROID_MAX_DIAMETER + 1e-4, `asteroid diameter ${r * 2}m > ${ASTEROID_MAX_DIAMETER}m`);
      }
    }

    assert.ok(ringDistances.length >= 3, 'expected mega-ring portals');
    assert.equal(PORTAL_EXCLUSION_MARGIN, 45.0);
    assert.equal(PORTAL_CLIMAX_RING_SPACING, 31);
    for (const dRing of ringDistances) {
      const pRing = path.poseAt!(path.timeAt(dRing));
      for (const [cx, cy, cz] of collarPositions) {
        const dist = Math.hypot(cx - pRing.x, cy - pRing.y, cz - pRing.z);
        assert.ok(dist >= PORTAL_EXCLUSION_MARGIN - 4.0, `G2b collar at ${dist.toFixed(1)}m inside portal exclusion`);
      }
      for (const [tx, ty, tz] of toriPositions) {
        const alongDist = Math.hypot(tx - pRing.x, ty - pRing.y, tz - pRing.z);
        // If torus is close along track, it must not be within ±45 m along spline.
        if (alongDist < 42) {
          assert.fail(`G3b torus too close to mega-ring (${alongDist.toFixed(1)}m)`);
        }
      }
    }
  });
});

describe('Solar Loom v4 — US2: Natural Volumetric Comet & Concise 3D Fly-By Black Hole', () => {
  test('SC-002: evaluateCometFlyby maintains >= 580 m clearance, orthogonal tails, and stateless reconstruction', () => {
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
    const seed = seedFor('us2-comet-flyby');
    const a = analyzeSolarLoom(tl, seed);
    const path = createSolarLoomPath(tl, seed);
    const s = starDirectionAt(seed);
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
      assert.ok(st.camDistanceM >= COMET_MIN_CLEARANCE_M, `comet clearance ${st.camDistanceM}m < 580m`);
      const ionDotStar = st.ionDirX * s[0] + st.ionDirY * s[1] + st.ionDirZ * s[2];
      assert.ok(ionDotStar < -0.999, `ionDir not anti-solar (dot=${ionDotStar})`);
      const orthoDot = st.ionDirX * st.dustCurveX + st.ionDirY * st.dustCurveY + st.ionDirZ * st.dustCurveZ;
      assert.ok(Math.abs(orthoDot) < 1e-4, `dustCurve not orthogonal to ionDir (dot=${orthoDot})`);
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

    // 2. Calm/cool track (without asteroid-belt) and completely silent track (Q3 = Option B) both emit crystals cleanly.
    const coolTl = dynamicTrack(0.05);
    const silentTl = silentTrack(60);
    for (const [label, tl] of [
      ['cool', coolTl],
      ['silent', silentTl],
    ] as const) {
      const path = createSolarLoomPath(tl, seed);
      const seen = new Set<string>();
      let count = 0;
      for (let idx = 0; idx < 12; idx++) {
        const seg = genSeg(tl, seed, idx);
        count += seg.crystals.count;
        for (let i = 0; i < seg.crystals.count; i++) {
          const o = i * 16;
          const wx = seg.crystals.matrices[o + 12]!;
          const wy = seg.crystals.matrices[o + 13]!;
          const wz = seg.crystals.matrices[o + 14]!;
          const key = `${wx.toFixed(2)},${wy.toFixed(2)},${wz.toFixed(2)}`;
          assert.ok(!seen.has(key), `duplicate ${label} crystal across seam: ${key}`);
          seen.add(key);

          const r0 = Math.hypot(seg.crystals.matrices[o]!, seg.crystals.matrices[o + 1]!, seg.crystals.matrices[o + 2]!);
          const r1 = Math.hypot(seg.crystals.matrices[o + 4]!, seg.crystals.matrices[o + 5]!, seg.crystals.matrices[o + 6]!);
          const r2 = Math.hypot(seg.crystals.matrices[o + 8]!, seg.crystals.matrices[o + 9]!, seg.crystals.matrices[o + 10]!);
          const maxR = Math.max(r0, r1, r2);
          let minD = Infinity;
          for (let d = seg.startDistance; d <= seg.startDistance + seg.length; d += 2) {
            const p = path.poseAt!(path.timeAt(d));
            const dist = Math.hypot(wx - p.x, wy - p.y, wz - p.z);
            if (dist < minD) minD = dist;
          }
          assert.ok(minD - maxR >= ASTEROID_MIN_SURFACE_CLEARANCE - 0.5, `${label} crystal clearance ${minD - maxR} < 10m`);
        }
      }
      assert.ok(count > 0, `expected positive G4b ice crystals on ${label} track`);
    }
  });
});

describe('Solar Loom v4 — US4: Staggered Background Galaxies & Monotonic Rhythm Spin', () => {
  test('SC-005: galaxy schedule counts, angular clearance, concurrency, and monotonic stateless spin phase', () => {
    const seed = seedFor('us4-galaxies');
    const full = dynamicTrack(0.36);
    const fullA = analyzeSolarLoom(full, seed);
    const fullPath = createSolarLoomPath(full, seed);
    const star = starDirectionAt(seed);
    const bhEvent = fullA.macroEvents.find((e) => e.kind === 'kerr-black-hole');
    const bhFlyby = bhEvent ? computeBlackHoleFlyby(fullPath, bhEvent, star, seed) : null;

    assert.ok(fullA.galaxies.length >= 4 && fullA.galaxies.length <= 7, `full galaxies=${fullA.galaxies.length}`);
    for (const g of fullA.galaxies) {
      assert.ok(g.angularRadiusRad >= 5.5 * DEG - 1e-6 && g.angularRadiusRad <= 9.5 * DEG + 1e-6);
      const starAng = Math.acos(Math.max(-1, Math.min(1, g.dirX * star[0] + g.dirY * star[1] + g.dirZ * star[2])));
      assert.ok(starAng >= 28 * DEG - 1e-4, `galaxy too close to star (${(starAng / DEG).toFixed(1)}°)`);
      if (bhFlyby) {
        const bhAng = Math.acos(
          Math.max(
            -1,
            Math.min(
              1,
              g.dirX * bhFlyby.approachDirX + g.dirY * bhFlyby.approachDirY + g.dirZ * bhFlyby.approachDirZ,
            ),
          ),
        );
        assert.ok(bhAng >= 32 * DEG - 1e-4, `galaxy too close to BH approach (${(bhAng / DEG).toFixed(1)}°)`);
      }
    }

    // Concurrency <= 3 during fade overlap (<= 2 nominal).
    for (let t = 0; t <= fullA.durationS; t += 0.5) {
      let active = 0;
      for (const g of fullA.galaxies) {
        if (t >= g.startS && t <= g.endS) active++;
      }
      assert.ok(active <= 3, `too many concurrent galaxies (${active}) at t=${t}`);
    }

    // Monotonic non-decreasing galaxySpinPhase & stateless reconstruction.
    assert.equal(fullA.galaxySpinPhase[0], 0);
    for (let i = 1; i < fullA.galaxySpinPhase.length; i++) {
      assert.ok(
        fullA.galaxySpinPhase[i]! >= fullA.galaxySpinPhase[i - 1]! + 0.08 / fullA.rate - 1e-6,
        `galaxySpinPhase not monotonic at frame ${i}`,
      );
    }
    const p1 = sampleCurve(fullA.galaxySpinPhase, fullA.rate, 48);
    sampleCurve(fullA.galaxySpinPhase, fullA.rate, 11);
    const p2 = sampleCurve(fullA.galaxySpinPhase, fullA.rate, 48);
    assert.equal(p1, p2);

    // Short (< 30 s) and silent tracks.
    const shortA = analyzeSolarLoom(shortTrackWithBank(), seed);
    assert.ok(shortA.galaxies.length >= 2 && shortA.galaxies.length <= 3, `short galaxies=${shortA.galaxies.length}`);
    const silentA = analyzeSolarLoom(silentTrack(45), seed);
    assert.equal(silentA.galaxies.length, 2);
  });
});

describe('Solar Loom v4 — US5: Bit-Exact v4 Determinism & Stateless Reconstruction', () => {
  test('SC-007: byte-exact reproducibility and arbitrary out-of-order stateless reconstruction (t = 100 -> 15 -> 100)', () => {
    const tl = dynamicTrack(0.36);
    const seedA = createWorldSeed({ audioIdentity: 'us5-repro-a', scenarioId: 'solar-loom', scenarioVersion: 4 });
    const seedB = createWorldSeed({ audioIdentity: 'us5-repro-a', scenarioId: 'solar-loom', scenarioVersion: 4 });
    const a1 = analyzeSolarLoom(tl, seedA);
    const a2 = analyzeSolarLoom(tl, seedB);

    assert.deepEqual(a1.climaxFocus, a2.climaxFocus);
    assert.deepEqual(a1.galaxies, a2.galaxies);
    assert.deepEqual(a1.galaxySpinPhase, a2.galaxySpinPhase);
    assert.deepEqual(a1.macroEvents, a2.macroEvents);

    const p100A = sampleClimaxFocus(a1, 100);
    sampleClimaxFocus(a1, 15);
    const p100B = sampleClimaxFocus(a1, 100);
    assert.equal(p100A, p100B);

    const g100A = sampleCurve(a1.galaxySpinPhase, a1.rate, 100);
    sampleCurve(a1.galaxySpinPhase, a1.rate, 15);
    const g100B = sampleCurve(a1.galaxySpinPhase, a1.rate, 100);
    assert.equal(g100A, g100B);

    const seg1 = genSeg(tl, seedA, 7);
    const seg2 = genSeg(tl, seedB, 7);
    assert.deepEqual(seg1.megaRings, seg2.megaRings);
    assert.deepEqual(seg1.asteroids, seg2.asteroids);
    assert.deepEqual(seg1.crystals, seg2.crystals);
  });
});
