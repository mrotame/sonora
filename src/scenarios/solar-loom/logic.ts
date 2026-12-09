// The Solar Loom v17: pure ScenarioLogic (Worker- and Node-safe, zero Three.js/DOM imports).
// Defines scenario metadata (id: 'solar-loom', version: 17, stableSongSeed: true), streaming configuration,
// 3D orbital path factory, isolated G1..G8 live parameter interpretation, and v17 segment builders.
import type { Features } from '../../audio/intelligence/timeline.ts';
import type { Seed } from '../../world/identity/seed.ts';
import { sigmoidResponse } from '../dynamics.ts';
import type { ScenarioLogic, SegmentInput } from '../types.ts';
import {
  buildSolarLoomFarSegment,
  buildSolarLoomSegment,
  FAR_SEGMENT_LENGTH,
  SOLAR_LOOM_EYE_HEIGHT,
  type SolarLoomFarSegment,
  type SolarLoomSegment,
} from './geometry.ts';
import { createSolarLoomPath, SOLAR_LOOM_SPEED } from './path.ts';

/** Isolated live micro-parameters ordered strictly G1..G8 with zero cross-group leakage. */
export interface SolarLoomParams {
  // G1 — Living Star (subtle outer corona elasticity & solar limb prominence ripple)
  readonly starCoronaPulse: number;
  readonly starProminenceWave: number;

  // G2 — Continuous Reflective Glass Track (harmonic deck filament shimmer & rail edge pulse)
  readonly ribbonFilamentWave: number;
  readonly ribbonRailSpark: number;

  // G3 — Spaced Heavy Mega-Ring Portals & Plasma Arcs (instant transient plasma sharpness)
  readonly ringPlasmaAccent: number;

  // G4 — Backlit Asteroid Belt & Quartz/Ice Shards (subtle backlit rim contrast)
  readonly asteroidRimBoost: number;

  // G5 — Relativistic Double-Arch Black Hole (accretion spiral energy)
  readonly blackHoleDiskEnergy: number;

  // G7 — Unified World-Space Stardust, Cool Faceted Crystals & Physical Motion-Blur Streaks (crystalline Fresnel sparkle)
  readonly dustSparkle: number;

  // G8 — Deep Velvet Cosmic Dome & 3D Nebula Canyon Pillars (bounded ambient breath, never strobes)
  readonly domeAmbientLift: number;
}

const DEFAULT_SEED: Seed = [0, 0, 0, 0];

export const solarLoomLogic: ScenarioLogic<SolarLoomParams, SolarLoomSegment> = {
  id: 'solar-loom',
  version: 17, // v17: four-regime thermal palette (brief 0.18 white crossover, saturated Golden Yellow mid-speed) & speed-adaptive highway spectrum octaves; preserve stableSongSeed
  stableSongSeed: true,
  config: {
    segmentLength: 120,
    speed: SOLAR_LOOM_SPEED.cruiseMs,
    segmentsAhead: 8,
    segmentsBehind: 2,
    eyeHeight: SOLAR_LOOM_EYE_HEIGHT,
    viewDistance: 2800,
    pathTilt: 1,
    speedGraph: true,
  },

  createPath(timeline, worldSeed) {
    return createSolarLoomPath(timeline, worldSeed ?? DEFAULT_SEED);
  },

  interpret(features: Features, _seed: Seed): SolarLoomParams {
    // Strictly isolated single-band drivers per group so altering one band never leaks across groups.
    const bassSig = sigmoidResponse(features.bass, 5.0);
    const bassDiskSig = sigmoidResponse(features.bass, 4.5);
    const midSig = sigmoidResponse(features.mid, 4.0);
    const highSig = sigmoidResponse(features.high, 2.6);
    const fluxSig = sigmoidResponse(features.flux, 5.5);
    const energySig = sigmoidResponse(features.energy, 4.0);
    const domeSig = sigmoidResponse(features.energy, 3.0);

    return {
      // G1: bass -> subtle outer corona elasticity; mid -> limb prominence ripple
      starCoronaPulse: bassSig,
      starProminenceWave: 0.12 + 0.78 * midSig,

      // G2: mid -> circuit/truss filament shimmer; flux -> dual rail edge spark
      ribbonFilamentWave: 0.12 + 0.78 * midSig,
      ribbonRailSpark: 0.10 + 0.90 * fluxSig,

      // G3: flux -> instant transient plasma sharpness on mega-ring inner linings
      ringPlasmaAccent: 0.10 + 0.90 * fluxSig,

      // G4: energy -> subtle backlit rim contrast
      asteroidRimBoost: energySig,

      // G5: bass -> relativistic accretion turbulence energy
      blackHoleDiskEnergy: bassDiskSig,

      // G7: softened high-frequency sparkle (prevents rapid transient strobing on space dust)
      dustSparkle: 0.22 + 0.36 * highSig,

      // G8: energy -> bounded [0..0.10] ambient breath (never strobes)
      domeAmbientLift: 0.10 * domeSig,
    };
  },

  generateSegment(input: SegmentInput): SolarLoomSegment {
    return buildSolarLoomSegment(input);
  },

  farField: {
    config: {
      segmentLength: FAR_SEGMENT_LENGTH,
      segmentsAhead: 7,
      segmentsBehind: 1,
    },
    generateSegment(input: SegmentInput): SolarLoomFarSegment {
      return buildSolarLoomFarSegment(input);
    },
  },
};
