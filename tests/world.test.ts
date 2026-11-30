import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTrack } from '../src/audio/analysis/analyze.ts';
import { Timeline } from '../src/audio/intelligence/timeline.ts';
import { amplitudeAt, ARCH_SPACING, synthwaveLogic, type SynthwaveSegment } from '../src/scenarios/synthwave/logic.ts';
import { PATH, synthwaveArcSignals, synthwaveClimaxSpans } from '../src/scenarios/synthwave/path.ts';
import { createWorldSeed, deriveSeed } from '../src/world/identity/seed.ts';
import { SegmentManager } from '../src/world/segments/manager.ts';
import { SegmentQueue, type DispatchedSegment } from '../src/world/generation/segmentQueue.ts';
import { PITCH_DOWN_LIMIT_RAD, PITCH_UP_LIMIT_RAD, YAW_LIMIT_RAD, LookState } from '../src/experience/camera/lookState.ts';
import type { SegmentInput } from '../src/scenarios/types.ts';

const SR = 44100;
const left = new Float32Array(20 * SR);
for (let i = 0; i < left.length; i++) left[i] = 0.4 * Math.sin((2 * Math.PI * 70 * i) / SR) * (1 + Math.sin(i / SR)) / 2;
const timeline = new Timeline(analyzeTrack(left, left, SR));
const worldSeed = createWorldSeed({ audioIdentity: 'f'.repeat(64), scenarioId: 'synthwave', scenarioVersion: synthwaveLogic.version });
const L = synthwaveLogic.config.segmentLength;

function input(index: number, seed = worldSeed): SegmentInput {
  return { index, startDistance: index * L, length: L, worldSeed: seed, seed: deriveSeed(seed, 'segment', index), timeline, speed: synthwaveLogic.config.speed };
}

test('a segment is reproducible: regenerating it gives identical output', () => {
  const a = synthwaveLogic.generateSegment(input(3));
  synthwaveLogic.generateSegment(input(9)); // generating others in between must not matter
  const b = synthwaveLogic.generateSegment(input(3));
  assert.deepEqual(a.heights, b.heights);
});

test('adjacent segments share their boundary row (no seams)', () => {
  const a = synthwaveLogic.generateSegment(input(4));
  const b = synthwaveLogic.generateSegment(input(5));
  const stride = a.cols + 1;
  assert.deepEqual(a.heights.slice(a.rows * stride), b.heights.slice(0, stride));
});

test('different worlds differ; the road stays flat; mountains rise', () => {
  const other = createWorldSeed({ audioIdentity: '0'.repeat(64), scenarioId: 'synthwave', scenarioVersion: synthwaveLogic.version });
  const a = synthwaveLogic.generateSegment(input(2));
  const b = synthwaveLogic.generateSegment(input(2, other));
  assert.notDeepEqual(a.heights, b.heights);
  const mid = Math.floor(a.cols / 2);
  for (let r = 0; r <= a.rows; r++) assert.equal(a.heights[r * (a.cols + 1) + mid], 0);
  assert.ok(Math.max(...a.heights) > 10);
});

test('interpret is pure and responds to bass', () => {
  const quiet = synthwaveLogic.interpret({ energy: 0, bass: 0, mid: 0, high: 0, flux: 0 }, worldSeed);
  const loud = synthwaveLogic.interpret({ energy: 1, bass: 1, mid: 0, high: 0, flux: 0 }, worldSeed);
  assert.ok(loud.gridGlow > quiet.gridGlow && loud.sunScale > quiet.sunScale);
  assert.deepEqual(quiet, synthwaveLogic.interpret({ energy: 0, bass: 0, mid: 0, high: 0, flux: 0 }, worldSeed));
});

test('each star population follows its own band, and the mountains pulse with bass', () => {
  const at = (bass: number, mid: number, high: number) => synthwaveLogic.interpret({ energy: 0.5, bass, mid, high, flux: 0 }, worldSeed);
  const base = at(0, 0, 0);
  const bassOnly = at(1, 0, 0), midOnly = at(0, 1, 0), highOnly = at(0, 0, 1);
  assert.ok(bassOnly.starBass > base.starBass && bassOnly.starMid === base.starMid && bassOnly.starHigh === base.starHigh);
  assert.ok(midOnly.starMid > base.starMid && midOnly.starBass === base.starBass && midOnly.starHigh === base.starHigh);
  assert.ok(highOnly.starHigh > base.starHigh && highOnly.starBass === base.starBass && highOnly.starMid === base.starMid);
  assert.ok(bassOnly.mountainPulse > base.mountainPulse);
  assert.equal(base.worldSalt, synthwaveLogic.interpret({ energy: 1, bass: 1, mid: 1, high: 1, flux: 1 }, worldSeed).worldSalt);
});

test('mountain height follows the track energy: quiet passages are lower than loud ones', () => {
  const samples = (energy: number) => {
    const flat = { rate: 100, durationS: 20, tracks: { energy: new Float32Array(2001).fill(energy), bass: new Float32Array(2001), mid: new Float32Array(2001), high: new Float32Array(2001), flux: new Float32Array(2001) } };
    return amplitudeAt(new Timeline(flat), 300, synthwaveLogic.config.speed);
  };
  assert.ok(samples(1) > 2 * samples(0));
});

test('mountain sizes vary widely, start small and grow; the road stays flat', () => {
  const seg = synthwaveLogic.generateSegment(input(2));
  assert.ok(seg.startRatio.every((r) => r > 0 && r <= 1));
  assert.ok(seg.startRatio.some((r) => r < 0.7), 'far mountains start smaller than their final size');
  const peaks = new Set<number>();
  for (let i = 0; i < 120; i++) { // a larger sample, so the check does not depend on one seed's luck
    const s = synthwaveLogic.generateSegment(input(i));
    // Only a central band (+-160): over the whole, much wider segment some giant is always present.
    const cell = (2 * s.halfWidth) / s.cols;
    let peak = 0;
    for (let r = 0; r <= s.rows; r++) {
      for (let c = 0; c <= s.cols; c++) {
        if (Math.abs(-s.halfWidth + c * cell) <= 160) peak = Math.max(peak, s.heights[r * (s.cols + 1) + c]!);
      }
    }
    peaks.add(Math.round(peak));
  }
  const sorted = [...peaks].sort((a, b) => a - b);
  assert.ok(sorted[sorted.length - 1]! > 2 * sorted[0]!, `peak heights should vary widely, got ${sorted.join(',')}`);
});

// A track that is quiet for 30 s, then loud for 30 s, at 100 Hz.
function twoPaceTimeline(): Timeline {
  const n = 6001;
  const fill = (lo: number, hi: number) => Float32Array.from({ length: n }, (_, i) => (i < n / 2 ? lo : hi));
  return new Timeline({ rate: 100, durationS: 60, tracks: { energy: fill(0.1, 0.9), bass: new Float32Array(n), mid: new Float32Array(n), high: new Float32Array(n), flux: fill(0.1, 0.9) } });
}

const kmhAt = (path: { distanceAt(t: number): number }, t: number) => (path.distanceAt(t + 0.1) - path.distanceAt(t)) * 36;

const flat = (n: number) => new Float32Array(n);
/** A timeline at 100 Hz whose energy and flux both follow `level(t)`. */
function levelTimeline(durationS: number, level: (t: number) => number): Timeline {
  const n = durationS * 100 + 1;
  const sig = Float32Array.from({ length: n }, (_, i) => level(i / 100));
  return new Timeline({ rate: 100, durationS, tracks: { energy: sig, bass: flat(n), mid: flat(n), high: flat(n), flux: sig } });
}

test('synthwave path: calm passages climb and go slow, intense passages descend and go fast', () => {
  const path = synthwaveLogic.createPath!(twoPaceTimeline());
  assert.ok(path.slopeAt(15) > 0.1 && path.slopeAt(50) < -0.1, `${path.slopeAt(15)} / ${path.slopeAt(50)}`);
  assert.ok(kmhAt(path, 15) < 120 && kmhAt(path, 50) > 300, `${kmhAt(path, 15)} / ${kmhAt(path, 50)}`);
  assert.ok(path.heightAt(25) > path.heightAt(5), 'climbing during the calm passage');
  assert.ok(path.heightAt(55) < path.heightAt(35), 'descending during the intense passage');
  for (let t = 0; t <= 60; t += 0.5) {
    const kmh = kmhAt(path, Math.min(t, 59.8));
    assert.ok(kmh >= PATH.minKmh - 1e-6 && kmh <= PATH.maxKmh + 1e-6, `t=${t} ${kmh} km/h`);
    assert.ok(Math.abs(path.slopeAt(t)) <= PATH.maxSlope + 1e-9, `t=${t}`);
  }
});

test('synthwave path: reacts within about a second of a change, with no step', () => {
  const path = synthwaveLogic.createPath!(levelTimeline(60, (t) => (t < 30 ? 0.3 : 0.8)));
  // Centered smoothing: the descent is already under way one second after the change (the old model took ~8 s).
  assert.ok(path.slopeAt(31) < -0.1, `slope 1 s after the change: ${path.slopeAt(31)}`);
  assert.ok(kmhAt(path, 32) > 1.5 * kmhAt(path, 28), `${kmhAt(path, 28)} -> ${kmhAt(path, 32)}`);
  for (let t = 0; t < 59.8; t += 0.1) assert.ok(Math.abs(path.slopeAt(t + 0.1) - path.slopeAt(t)) < 0.2, `jump at ${t}`);
});

test('synthwave path: a subtle change bends the road a little, a big change bends it a lot', () => {
  const base = (t: number) => 0.4 + 0.2 * Math.sin(t / 7); // keeps the normalization comparable between both
  const small = synthwaveLogic.createPath!(levelTimeline(120, (t) => base(t) + (t > 60 && t < 70 ? 0.015 : 0)));
  const big = synthwaveLogic.createPath!(levelTimeline(120, (t) => base(t) + (t > 60 && t < 70 ? 0.06 : 0)));
  const none = synthwaveLogic.createPath!(levelTimeline(120, base));
  const ds = Math.abs(small.slopeAt(65) - none.slopeAt(65)), db = Math.abs(big.slopeAt(65) - none.slopeAt(65));
  assert.ok(ds > 0.01, `a subtle change must have an effect: ${ds}`);
  assert.ok(db > 2 * ds, `${ds} vs ${db}`);
});

test('synthwave path: steeper climbs brake more; descents are steeper than climbs (AS2 ratios)', () => {
  const steps = [0.5, 0.4, 0.5, 0.15, 0.5, 0.8, 0.5]; // 20 s each: mild calm, deep calm, intense
  const path = synthwaveLogic.createPath!(levelTimeline(140, (t) => steps[Math.min(6, Math.floor(t / 20))]!));
  const mild = path.slopeAt(30), deep = path.slopeAt(70), drop = path.slopeAt(110);
  assert.ok(mild > 0 && deep > mild, `climbs ${mild} < ${deep}`);
  assert.ok(kmhAt(path, 70) < kmhAt(path, 30), 'the steeper climb is slower');
  assert.ok(-drop > deep * 0.9, `descent ${drop} vs climb ${deep}`);
});

test('synthwave path: timeAt inverts distanceAt, distance is monotonic, and evaluation is pure', () => {
  const path = synthwaveLogic.createPath!(twoPaceTimeline());
  let prev = -Infinity;
  for (const t of [-2, 0, 0.5, 7, 29.9, 30, 45.3, 59.99, 60, 65]) {
    const d = path.distanceAt(t);
    assert.ok(d > prev);
    prev = d;
    assert.ok(Math.abs(path.timeAt(d) - t) < 1e-6, `t=${t}`);
  }
  assert.equal(path.heightAt(33.3), path.heightAt(33.3));
  assert.equal(synthwaveLogic.createPath!(twoPaceTimeline()).heightAt(33.3), path.heightAt(33.3)); // rebuilt from the same timeline
});

test('segments follow the path: roadY matches the camera height, seams stay shared, and constant-speed scenarios are unaffected', () => {
  const tl = twoPaceTimeline();
  const path = synthwaveLogic.createPath!(tl);
  const withPath = (index: number): SegmentInput => ({ ...input(index), timeline: tl, path });
  const a = synthwaveLogic.generateSegment(withPath(4));
  const b = synthwaveLogic.generateSegment(withPath(5));
  assert.equal(a.roadY[a.rows], b.roadY[0]);
  assert.ok(Math.abs(a.roadY[0]! - path.heightAt(path.timeAt(4 * L))) < 1e-4);
  const flat = synthwaveLogic.generateSegment(input(4));
  assert.ok(flat.roadY.every((y) => y === 0));
});

test('segment manager keeps the window, nearest first, and drops stale results', async () => {
  const requested: number[] = [], added: number[] = [], removed: number[] = [];
  const resolvers = new Map<number, () => void>();
  const manager = new SegmentManager<number>({
    length: 10, ahead: 2, behind: 1,
    source: { request: (i) => { requested.push(i); return new Promise((res) => resolvers.set(i, () => res(i))); } },
    onAdd: (i) => added.push(i), onRemove: (i) => removed.push(i), onError: (e) => { throw e; },
  });
  const settled = manager.update(25); // current = 2 -> window [1, 4]
  assert.deepEqual(requested, [2, 3, 4, 1]);
  resolvers.get(2)!(); resolvers.get(3)!(); resolvers.get(4)!(); resolvers.get(1)!();
  await settled;
  assert.deepEqual(added.sort(), [1, 2, 3, 4]);

  const next = manager.update(45); // current = 4 -> window [3, 6]; 1 and 2 leave
  assert.deepEqual(removed.sort(), [1, 2]);
  assert.deepEqual(requested.slice(4), [5, 6]);
  const stale = manager.update(105); // current = 10 -> window [9, 12]; 5 and 6 leave before finishing
  resolvers.get(5)!(); resolvers.get(6)!();
  for (const i of [9, 10, 11, 12]) resolvers.get(i)!();
  await Promise.all([next, stale]);
  assert.ok(!added.includes(5) && !added.includes(6));
});

test('look offset clamps per axis and recenters after idling', () => {
  const look = new LookState();
  look.addInput(100000, -100000, 0);
  assert.equal(look.yaw, YAW_LIMIT_RAD);
  assert.equal(look.pitch, PITCH_UP_LIMIT_RAD);
  look.addInput(-100000, 100000, 0);
  assert.equal(look.yaw, -YAW_LIMIT_RAD);
  assert.equal(look.pitch, -PITCH_DOWN_LIMIT_RAD);

  look.addInput(300, 0, 10);
  const before = look.yaw;
  look.update(0.1, 10.2); // still inside the idle delay
  assert.equal(look.yaw, before);
  for (let t = 11; t < 40; t += 0.1) look.update(0.1, t);
  assert.equal(look.yaw, 0);
  assert.equal(look.pitch, 0);
});

test('timeline: the music ends at the last non-silent frame, before trailing silence', () => {
  const tl = levelTimeline(40, (t) => (t < 30 ? 0.5 : 0));
  assert.ok(Math.abs(tl.musicEndS - 30) < 0.02, `${tl.musicEndS}`);
  assert.equal(levelTimeline(10, () => 0).musicEndS, 10); // silent throughout: the whole track counts
});

test('synthwave path: a calm or fading ending flattens the road; an intense ending keeps following the music', () => {
  const wave = (t: number) => 0.5 + 0.3 * Math.sin(t / 3); // hilly road all along
  const calm = synthwaveLogic.createPath!(levelTimeline(90, (t) => (t < 80 ? wave(t) : 0.15)));
  const fade = synthwaveLogic.createPath!(levelTimeline(90, (t) => (t < 80 ? wave(t) : 0.8 * (1 - (t - 80) / 10) + 0.05)));
  const loud = synthwaveLogic.createPath!(levelTimeline(90, (t) => (t < 80 ? wave(t) : 0.9 + 0.1 * Math.sin(t * 2))));
  for (let t = 82; t < 89.5; t += 0.25) {
    assert.ok(Math.abs(calm.slopeAt(t)) < 0.05, `calm t=${t} slope ${calm.slopeAt(t)}`);
    assert.ok(Math.abs(fade.slopeAt(t)) < 0.05, `fade t=${t} slope ${fade.slopeAt(t)}`);
  }
  assert.ok(Math.abs(loud.slopeAt(86)) > 0.1, `intense ending still descends: ${loud.slopeAt(86)}`);
  for (let t = 70; t < 95; t += 0.1) assert.ok(Math.abs(calm.slopeAt(t + 0.1) - calm.slopeAt(t)) < 0.2, `jump at ${t}`);
});

test('synthwave path: after the music ends the road is flat and the camera slows to the end speed', () => {
  const path = synthwaveLogic.createPath!(levelTimeline(60, (t) => (t < 50 ? 0.5 + 0.4 * Math.sin(t) : 0)));
  for (const t of [54, 56, 58, 62, 65]) {
    assert.ok(Math.abs(path.slopeAt(t)) < 1e-3, `t=${t} slope ${path.slopeAt(t)}`);
    assert.ok(Math.abs(kmhAt(path, t) - PATH.endKmh) < 0.5, `t=${t} ${kmhAt(path, t)} km/h`);
  }
  // An abrupt end (no trailing silence) still reaches the end speed in the epilogue, past the audio.
  const abrupt = synthwaveLogic.createPath!(levelTimeline(60, () => 0.8));
  assert.ok(Math.abs(kmhAt(abrupt, 63.5) - PATH.endKmh) < 0.5, `${kmhAt(abrupt, 63.5)} km/h`);
  assert.ok(Math.abs(abrupt.timeAt(abrupt.distanceAt(64)) - 64) < 1e-6);
});

test('synthwave US1: S-curve slope saturation, mean-centered compressed contrast, low-contrast boost, silence flatness, 10-min bounds, v18', () => {
  assert.equal(synthwaveLogic.version, 18);

  // 1. S-curve saturation: never hard-clips flat at ±maxSlope even on extreme jumps
  const extreme = synthwaveLogic.createPath!(levelTimeline(60, (t) => (t % 12 < 6 ? 0.05 : 1.0)));
  let maxAbsSlope = 0;
  for (let t = 0; t < 58; t += 0.1) {
    const s = Math.abs(extreme.slopeAt(t));
    assert.ok(s < PATH.maxSlope, `slope ${s} must saturate smoothly strictly below ${PATH.maxSlope}`);
    if (s > maxAbsSlope) maxAbsSlope = s;
  }
  assert.ok(maxAbsSlope > 0.45, `extreme track still reaches steep slopes (${maxAbsSlope})`);

  // 2. Heavily compressed track (0.75..0.95): balanced climbs and descents
  const compressed = synthwaveLogic.createPath!(levelTimeline(60, (t) => 0.85 + 0.08 * Math.sin((t / 6) * Math.PI)));
  let climbs = 0, descents = 0;
  for (let t = 2; t < 48; t += 0.2) {
    const s = compressed.slopeAt(t);
    if (s > 0.05) climbs++;
    if (s < -0.05) descents++;
  }
  assert.ok(climbs > 20 && descents > 20, `compressed track produces both climbs (${climbs}) and descents (${descents})`);

  // 3. Low-contrast non-silent track: minimum relief contrast is boosted
  const gentle = synthwaveLogic.createPath!(levelTimeline(60, (t) => 0.5 + 0.03 * Math.sin(t / 4)));
  let lo = Infinity, hi = -Infinity;
  for (let t = 2; t < 48; t += 0.2) {
    const s = gentle.slopeAt(t);
    if (s < lo) lo = s;
    if (s > hi) hi = s;
  }
  assert.ok(hi - lo >= 0.25, `low-contrast track boosted to perceptible relief (${hi - lo})`);

  // 4. Silence: 100% flat
  const silent = synthwaveLogic.createPath!(levelTimeline(30, () => 0));
  for (let t = 0; t <= 30; t += 0.5) {
    assert.equal(silent.slopeAt(t), 0);
    assert.equal(silent.heightAt(t), 0);
  }

  // 5. 10-minute synthetic timeline builds cleanly and stays finite/bounded
  const longTl = levelTimeline(600, (t) => 0.5 + 0.35 * Math.sin(t / 15));
  const longPath = synthwaveLogic.createPath!(longTl);
  assert.ok(Number.isFinite(longPath.heightAt(599)) && longPath.distanceAt(600) > 10000);
});

test('synthwave US2: dynamic fovAt range >= 18 deg, calm/epilogue settling to 70 deg, S-curved interpret, roadSlope seam & determinism', () => {
  const tl = levelTimeline(90, (t) => (t < 80 ? (t % 16 < 8 ? 0.08 : 0.95) : 0.1));
  const path = synthwaveLogic.createPath!(tl);
  assert.ok(path.fovAt, 'SynthwavePath implements fovAt');

  let minFov = Infinity, maxFov = -Infinity;
  for (let t = 2; t < 75; t += 0.1) {
    const f = path.fovAt!(t);
    assert.ok(f >= PATH.fovMinDeg - 1e-6 && f <= PATH.fovMaxDeg + 1e-6, `fov ${f} within [${PATH.fovMinDeg}, ${PATH.fovMaxDeg}]`);
    if (f < minFov) minFov = f;
    if (f > maxFov) maxFov = f;
  }
  assert.ok(maxFov - minFov >= 18, `FOV span ${(maxFov - minFov).toFixed(2)} deg should be >= 18 deg`);

  // Calm ending and epilogue settle smoothly to 70 deg
  assert.ok(Math.abs(path.fovAt!(88) - PATH.fovNeutralDeg) < 1.0, `calm ending FOV ${path.fovAt!(88)}`);
  assert.ok(Math.abs(path.fovAt!(93) - PATH.fovNeutralDeg) < 0.5, `epilogue FOV ${path.fovAt!(93)}`);

  // S-curved interpret suppresses low values and boosts high values relative to linear midpoint
  const seed = createWorldSeed({ audioIdentity: 'a'.repeat(64), scenarioId: 'synthwave', scenarioVersion: synthwaveLogic.version });
  const pLow = synthwaveLogic.interpret({ energy: 0.2, bass: 0.2, mid: 0.2, high: 0.2, flux: 0.2 }, seed);
  const pMid = synthwaveLogic.interpret({ energy: 0.5, bass: 0.5, mid: 0.5, high: 0.5, flux: 0.5 }, seed);
  const pHigh = synthwaveLogic.interpret({ energy: 0.8, bass: 0.8, mid: 0.8, high: 0.8, flux: 0.8 }, seed);
  assert.ok(pLow.mountainPulse < 0.25 * 0.2, 'S-curve suppresses low bass pulse');
  assert.ok(Math.abs(pMid.mountainPulse - 0.25 * 0.5) < 1e-6, 'S-curve preserves midpoint');
  assert.ok(pHigh.mountainPulse > 0.25 * 0.8, 'S-curve boosts high bass pulse');

  // roadSlope seam continuity & determinism on near segments
  const segA = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', 3), index: 3, startDistance: 3 * L, length: L, speed: 30, timeline: tl, path });
  const segB = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', 4), index: 4, startDistance: 4 * L, length: L, speed: 30, timeline: tl, path });
  assert.equal(segA.roadSlope.length, segA.rows + 1);
  assert.equal(segA.roadSlope[segA.rows], segB.roadSlope[0], 'roadSlope shares exact seam value');
  const segA2 = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', 3), index: 3, startDistance: 3 * L, length: L, speed: 30, timeline: tl, path });
  assert.deepEqual(segA.roadSlope, segA2.roadSlope, 'roadSlope is deterministic');
});

test('synthwave US3: climax spans target top 15-20%, empty on silence, excluded on calm ending, graceful on <15s, origin-point ownership', () => {
  // 1. Track with two clear peaks (~18% total) and a calm ending
  const tl = levelTimeline(100, (t) => {
    if (t >= 85) return 0.12;
    if ((t >= 20 && t < 29) || (t >= 55 && t < 64)) return 0.98;
    return 0.35 + 0.05 * Math.sin(t);
  });
  const spans = synthwaveClimaxSpans(tl);
  assert.ok(spans.length >= 2, `expected climax spans on peaks, got ${spans.length}`);
  for (const s of spans) {
    assert.ok(s.t1 <= 87.5, `calm ending excluded from climax spans (${s.t0}..${s.t1})`);
  }

  // 2. Empty on silence
  assert.equal(synthwaveClimaxSpans(levelTimeline(30, () => 0)).length, 0);

  // 3. Graceful on very short (< 15 s) track
  const shortSpans = synthwaveClimaxSpans(levelTimeline(8, (t) => (t > 5 ? 0.95 : 0.3)));
  assert.ok(Array.isArray(shortSpans));

  // 4. Origin-point ownership across near segments, empty on far segments, deterministic on replay
  const path = synthwaveLogic.createPath!(tl);
  const seed = createWorldSeed({ audioIdentity: 'c'.repeat(64), scenarioId: 'synthwave', scenarioVersion: synthwaveLogic.version });
  const seenD = new Set<number>();
  let totalArchways = 0;
  const startSeg = Math.floor(path.distanceAt(18) / L);
  const endSeg = Math.ceil(path.distanceAt(32) / L);
  for (let idx = startSeg; idx <= endSeg; idx++) {
    const seg = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', idx), index: idx, startDistance: idx * L, length: L, speed: 30, timeline: tl, path });
    for (let i = 0; i < seg.archways.length; i += 3) {
      const d = seg.archways[i]!;
      assert.ok(d >= idx * L && d < (idx + 1) * L, `origin-point ownership: ${d} in [${idx * L}, ${(idx + 1) * L})`);
      assert.equal(d % ARCH_SPACING, 0, 'aligned to ARCH_SPACING');
      assert.ok(!seenD.has(d), `no duplicate archway at ${d}`);
      seenD.add(d);
      totalArchways++;
    }
    const replay = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', idx), index: idx, startDistance: idx * L, length: L, speed: 30, timeline: tl, path });
    assert.deepEqual(seg.archways, replay.archways, 'archway placement is deterministic');
  }
  assert.ok(totalArchways > 0, 'climax peak generated archways');

  const farSeg = synthwaveLogic.farField!.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'far-segment', 0), index: 0, startDistance: 0, length: 500, speed: 30, timeline: tl, path }) as SynthwaveSegment;
  assert.equal(farSeg.archways.length, 0, 'far segments carry no archways');
});

test('synthwave US4: synthwaveArcSignals peak >= 0.4 vs steady <= 0.15, seam continuity, determinism, silence zeroing', () => {
  // 1. Steady track: both valley & buildup <= 0.15
  const steadyArc = synthwaveArcSignals(levelTimeline(60, () => 0.5));
  let maxSV = 0, maxSB = 0;
  for (let i = 0; i < steadyArc.valley.length; i++) {
    if (steadyArc.valley[i]! > maxSV) maxSV = steadyArc.valley[i]!;
    if (steadyArc.buildup[i]! > maxSB) maxSB = steadyArc.buildup[i]!;
  }
  assert.ok(maxSV <= 0.15 && maxSB <= 0.15, `steady baseline valley=${maxSV} buildup=${maxSB}`);

  // 2. Breakdown valley (20..26 s) -> rising buildup (26..32 s) -> drop (32..50 s)
  const dynTl = levelTimeline(60, (t) => {
    if (t < 20) return 0.75;
    if (t < 26) return 0.1;
    if (t < 32) return 0.1 + ((t - 26) / 6) * 0.85;
    return 0.95;
  });
  const arc = synthwaveArcSignals(dynTl);
  let peakV = 0, peakB = 0;
  for (let i = 2000; i < 2600; i++) peakV = Math.max(peakV, arc.valley[i]!);
  for (let i = 2600; i < 3300; i++) peakB = Math.max(peakB, arc.buildup[i]!);
  assert.ok(peakV >= 0.4, `valley peak ${peakV} >= 0.4`);
  assert.ok(peakB >= 0.4, `buildup peak ${peakB} >= 0.4`);

  // 3. Segment seam continuity & determinism
  const path = synthwaveLogic.createPath!(dynTl);
  const seed = createWorldSeed({ audioIdentity: 'd'.repeat(64), scenarioId: 'synthwave', scenarioVersion: synthwaveLogic.version });
  const segA = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', 4), index: 4, startDistance: 4 * L, length: L, speed: 30, timeline: dynTl, path });
  const segB = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', 5), index: 5, startDistance: 5 * L, length: L, speed: 30, timeline: dynTl, path });
  assert.equal(segA.valley[segA.rows], segB.valley[0], 'valley shares exact seam');
  assert.equal(segA.buildup[segA.rows], segB.buildup[0], 'buildup shares exact seam');
  const segA2 = synthwaveLogic.generateSegment({ worldSeed: seed, seed: deriveSeed(seed, 'segment', 4), index: 4, startDistance: 4 * L, length: L, speed: 30, timeline: dynTl, path });
  assert.deepEqual(segA.valley, segA2.valley);
  assert.deepEqual(segA.buildup, segA2.buildup);

  // 4. Silence: identically 0
  const silentArc = synthwaveArcSignals(levelTimeline(30, () => 0));
  for (let i = 0; i < silentArc.valley.length; i++) {
    assert.equal(silentArc.valley[i], 0);
    assert.equal(silentArc.buildup[i], 0);
  }
});

test('segment queue: dispatches one at a time, prioritizes ahead far then near, and cancels stale queued jobs', async () => {
  const dispatched: DispatchedSegment[] = [];
  const queue = new SegmentQueue((job) => dispatched.push(job));

  const addedNear: number[] = [];
  const addedFar: number[] = [];
  const near = new SegmentManager<number>({
    length: 10, ahead: 3, behind: 1,
    source: {
      request: (i) => queue.enqueue(i, 'near') as Promise<number>,
      cancel: (i) => { queue.cancel(i, 'near'); },
      prioritize: (cur) => queue.setCurrent('near', cur),
    },
    onAdd: (i) => addedNear.push(i),
    onRemove: () => undefined,
    onError: (e) => { throw e; },
  });
  const far = new SegmentManager<number>({
    length: 40, ahead: 2, behind: 0,
    source: {
      request: (i) => queue.enqueue(i, 'far') as Promise<number>,
      cancel: (i) => { queue.cancel(i, 'far'); },
      prioritize: (cur) => queue.setCurrent('far', cur),
    },
    onAdd: (i) => addedFar.push(i),
    onRemove: () => undefined,
    onError: (e) => { throw e; },
  });

  // Camera starts at 0: near 0 is dispatched immediately (1 in-flight); remaining near & far jobs wait in queue.
  const pNear0 = near.update(0);
  const pFar0 = far.update(0);
  assert.equal(dispatched.length, 1);
  assert.deepEqual({ layer: dispatched[0]!.layer, index: dispatched[0]!.index }, { layer: 'near', index: 0 });

  // Before near 0 even finishes, the camera jumps far ahead to distance 65 (near cur=6, window [5..9]; far cur=1, window [1..3]).
  // Stale queued near segments (1, 2, 3, -1) and far segment (0) must be cancelled before ever reaching the Worker.
  const pNear1 = near.update(65);
  const pFar1 = far.update(65);

  // Drain all jobs until queue is empty.
  while (queue.isBusy) {
    const active = dispatched[dispatched.length - 1]!;
    queue.complete(active.id, active.index);
  }
  await Promise.all([pNear0, pFar0, pNear1, pFar1]);

  const keys = dispatched.map((d) => `${d.layer}:${d.index}`);
  // After initial in-flight near:0, ahead far (1, 2, 3) run first, then ahead near (6, 7, 8, 9), then behind near (5).
  assert.deepEqual(keys, ['near:0', 'far:1', 'far:2', 'far:3', 'near:6', 'near:7', 'near:8', 'near:9', 'near:5']);
  // Stale near:0 was discarded on completion; cancelled jobs never ran and never got added.
  assert.deepEqual([...addedNear].sort((a, b) => a - b), [5, 6, 7, 8, 9]);
  assert.deepEqual([...addedFar].sort((a, b) => a - b), [1, 2, 3]);
});
