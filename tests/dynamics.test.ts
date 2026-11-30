import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SILENCE_LEVEL } from '../src/audio/intelligence/timeline.ts';
import {
  boostSlopeContrast,
  meanCenteredNormalize,
  quantile,
  selectClimaxSpans,
  sigmoidResponse,
  sigmoidSlope,
  valleyAndBuildupCurves,
} from '../src/scenarios/dynamics.ts';

describe('shared dynamics math (src/scenarios/dynamics.ts)', () => {
  it('meanCenteredNormalize centers loudness-compressed curves around 0.5', () => {
    const n = 1000;
    const curve = new Float64Array(n);
    const energy = new Float32Array(n);
    // Heavily compressed track: 80% of frames clustered between 0.78 and 0.92,
    // with a brief quieter dip at 0.35.
    for (let i = 0; i < n; i++) {
      energy[i] = 0.8;
      if (i < 100) curve[i] = 0.35;
      else if (i < 550) curve[i] = 0.80;
      else curve[i] = 0.90;
    }
    const { normalized, isSilent, activeSpread } = meanCenteredNormalize(curve, energy, SILENCE_LEVEL);
    assert.equal(isSilent, false);
    assert.ok(activeSpread > 0.4);
    // Quieter-than-average frames (0.80 is still slightly around/below mean ~0.80) vs louder (0.90 > mean)
    const meanLow = normalized[50]!;
    const meanMid = normalized[300]!;
    const meanHigh = normalized[750]!;
    assert.ok(meanLow < 0.25, `dip should map well below 0.5, got ${meanLow}`);
    assert.ok(meanHigh > 0.75, `peak should map well above 0.5, got ${meanHigh}`);
    assert.ok(meanLow < meanMid && meanMid < meanHigh, 'strictly ordered across regimes');
  });

  it('meanCenteredNormalize returns flat 0.5 and isSilent=true on silent tracks', () => {
    const n = 200;
    const curve = new Float64Array(n).fill(0.1);
    const energy = new Float32Array(n).fill(0);
    const res = meanCenteredNormalize(curve, energy, SILENCE_LEVEL);
    assert.equal(res.isSilent, true);
    assert.equal(res.activeSpread, 0);
    for (let i = 0; i < n; i++) assert.equal(res.normalized[i], 0.5);
  });

  it('sigmoidSlope saturates smoothly without flat clipping plateaus (symmetric & asymmetric)', () => {
    // Symmetric
    assert.equal(sigmoidSlope(0, -0.75, 0.75), 0);
    const s1 = sigmoidSlope(0.5, -0.75, 0.75);
    const s2 = sigmoidSlope(1.5, -0.75, 0.75);
    const s3 = sigmoidSlope(3.0, -0.75, 0.75);
    assert.ok(s1 > 0 && s1 < s2 && s2 < s3 && s3 < 0.75, 'strictly increasing and bounded below maxClimb');
    assert.equal(sigmoidSlope(-1.5, -0.75, 0.75), -s2, 'symmetric when bounds are symmetric');

    // Asymmetric (Voxel Nether: maxDescent = -1.0, maxClimb = 0.28)
    const d1 = sigmoidSlope(-0.5, -1.0, 0.28);
    const d2 = sigmoidSlope(-2.0, -1.0, 0.28);
    const c1 = sigmoidSlope(0.5, -1.0, 0.28);
    const c2 = sigmoidSlope(2.0, -1.0, 0.28);
    assert.ok(d2 < d1 && d1 < 0 && d2 > -1.0);
    assert.ok(0 < c1 && c1 < c2 && c2 < 0.28);
    // C1 continuity at 0: unit derivative from both sides
    const eps = 1e-6;
    const derivPlus = (sigmoidSlope(eps, -1.0, 0.28) - 0) / eps;
    const derivMinus = (0 - sigmoidSlope(-eps, -1.0, 0.28)) / eps;
    assert.ok(Math.abs(derivPlus - 1) < 1e-4 && Math.abs(derivMinus - 1) < 1e-4);
  });

  it('sigmoidResponse preserves exact endpoints and monotonicity', () => {
    assert.equal(sigmoidResponse(0), 0);
    assert.ok(Math.abs(sigmoidResponse(0.5) - 0.5) < 1e-12);
    assert.equal(sigmoidResponse(1), 1);
    assert.equal(sigmoidResponse(-0.5), 0);
    assert.equal(sigmoidResponse(1.5), 1);
    // S-curve suppresses low values and boosts high values relative to linear
    assert.ok(sigmoidResponse(0.2) < 0.2);
    assert.ok(sigmoidResponse(0.8) > 0.8);
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const v = sigmoidResponse(i / 100);
      assert.ok(v > prev);
      prev = v;
    }
  });

  it('boostSlopeContrast boosts low-contrast non-silent slopes and skips silent tracks', () => {
    const n = 400;
    const base = new Float64Array(n);
    for (let i = 0; i < n; i++) base[i] = 0.08 * Math.sin((i / n) * Math.PI * 4);

    let calls = 0;
    const boosted = boostSlopeContrast({
      isSilent: false,
      minContrast: 0.3,
      computeSlope: (gain) => {
        calls++;
        const out = new Float64Array(n);
        for (let i = 0; i < n; i++) out[i] = sigmoidSlope(base[i]! * gain, -0.75, 0.75);
        return out;
      },
    });
    assert.ok(calls > 1 && calls <= 7, `expected bounded iterations, got ${calls}`);
    const contrast = quantile(boosted, 0.95) - quantile(boosted, 0.05);
    assert.ok(contrast >= 0.3, `expected contrast >= 0.3, got ${contrast}`);

    // Silence immunity: only 1 call with gain = 1
    let silentCalls = 0;
    const silent = boostSlopeContrast({
      isSilent: true,
      minContrast: 0.3,
      computeSlope: (gain) => {
        silentCalls++;
        assert.equal(gain, 1);
        return new Float64Array(n);
      },
    });
    assert.equal(silentCalls, 1);
    for (let i = 0; i < n; i++) assert.equal(silent[i], 0);
  });

  it('selectClimaxSpans selects top-share intervals deterministically and degrades gracefully on silence & <15s tracks', () => {
    const rate = 100;
    const durS = 60;
    const n = durS * rate;
    const intensity = new Float64Array(n);
    const energy = new Float32Array(n).fill(0.5);
    // Two clear 5.5-second peaks (11 s total = 18.3% of 60 s)
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      intensity[i] = (t >= 15 && t < 20.5) || (t >= 40 && t < 45.5) ? 0.95 : 0.35 + 0.05 * Math.sin(t);
    }
    const spansA = selectClimaxSpans(intensity, energy, SILENCE_LEVEL, rate, {
      share: 0.18,
      minSpanS: 1.5,
      minGapS: 1.5,
    });
    const spansB = selectClimaxSpans(intensity, energy, SILENCE_LEVEL, rate, {
      share: 0.18,
      minSpanS: 1.5,
      minGapS: 1.5,
    });
    assert.deepEqual(spansA, spansB, 'deterministic output');
    assert.equal(spansA.length, 2);
    assert.ok(spansA[0]!.t0 >= 14.5 && spansA[0]!.t1 <= 21);
    assert.ok(spansA[1]!.t0 >= 39.5 && spansA[1]!.t1 <= 46);

    // Silence returns []
    const silentSpans = selectClimaxSpans(intensity, new Float32Array(n), SILENCE_LEVEL, rate, {
      share: 0.18,
      minSpanS: 1.5,
      minGapS: 1.5,
    });
    assert.equal(silentSpans.length, 0);

    // Very short (< 15 s) track degrades gracefully without error
    const shortN = 6 * rate;
    const shortI = new Float64Array(shortN);
    const shortE = new Float32Array(shortN).fill(0.5);
    for (let i = 0; i < shortN; i++) shortI[i] = i > 400 ? 0.9 : 0.3;
    const shortSpans = selectClimaxSpans(shortI, shortE, SILENCE_LEVEL, rate, {
      share: 0.2,
      minSpanS: 1.0,
      minGapS: 1.0,
    });
    assert.ok(Array.isArray(shortSpans));
  });

  it('valleyAndBuildupCurves separates breakdown valleys and rising buildups from steady baselines and silence', () => {
    const rate = 100;
    const durS = 60;
    const n = durS * rate;

    // 1. Steady baseline: both signals <= 0.15
    const steadyD = new Float64Array(n).fill(0.5);
    const steadyE = new Float32Array(n).fill(0.5);
    const steadyArc = valleyAndBuildupCurves(steadyD, steadyE, SILENCE_LEVEL, rate);
    assert.equal(steadyArc.valley.length, n);
    assert.equal(steadyArc.buildup.length, n);
    let maxSteadyV = 0;
    let maxSteadyB = 0;
    for (let i = 0; i < n; i++) {
      if (steadyArc.valley[i]! > maxSteadyV) maxSteadyV = steadyArc.valley[i]!;
      if (steadyArc.buildup[i]! > maxSteadyB) maxSteadyB = steadyArc.buildup[i]!;
    }
    assert.ok(maxSteadyV <= 0.15, `steady valley peak ${maxSteadyV} should be <= 0.15`);
    assert.ok(maxSteadyB <= 0.15, `steady buildup peak ${maxSteadyB} should be <= 0.15`);

    // 2. Track with high energy -> breakdown valley (20..26 s) -> rising buildup (26..32 s) -> drop (32..50 s)
    const dynD = new Float64Array(n);
    const dynE = new Float32Array(n).fill(0.6);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      if (t < 20) dynD[i] = 0.75;
      else if (t < 26) dynD[i] = 0.12;
      else if (t < 32) dynD[i] = 0.12 + ((t - 26) / 6) * 0.8;
      else dynD[i] = 0.92;
    }
    const dynArc = valleyAndBuildupCurves(dynD, dynE, SILENCE_LEVEL, rate);
    let peakValley = 0;
    for (let i = 20 * rate; i < 26 * rate; i++) peakValley = Math.max(peakValley, dynArc.valley[i]!);
    let peakBuildup = 0;
    for (let i = 26 * rate; i < 33 * rate; i++) peakBuildup = Math.max(peakBuildup, dynArc.buildup[i]!);
    assert.ok(peakValley >= 0.4, `expected valley peak >= 0.4, got ${peakValley}`);
    assert.ok(peakBuildup >= 0.4, `expected buildup peak >= 0.4, got ${peakBuildup}`);
    for (let i = 0; i < n; i++) {
      assert.ok(dynArc.valley[i]! >= 0 && dynArc.valley[i]! <= 1 && !Number.isNaN(dynArc.valley[i]!));
      assert.ok(dynArc.buildup[i]! >= 0 && dynArc.buildup[i]! <= 1 && !Number.isNaN(dynArc.buildup[i]!));
    }

    // 3. Silence: identically 0
    const silentArc = valleyAndBuildupCurves(dynD, new Float32Array(n), SILENCE_LEVEL, rate);
    for (let i = 0; i < n; i++) {
      assert.equal(silentArc.valley[i], 0);
      assert.equal(silentArc.buildup[i], 0);
    }
  });
});
