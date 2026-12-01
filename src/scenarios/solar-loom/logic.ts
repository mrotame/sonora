// The Solar Loom: pure ScenarioLogic (Worker- and Node-safe, zero Three.js/DOM imports).
// Defines scenario metadata (id: 'solar-loom', version: 1), streaming configuration,
// 3D orbital path factory, isolated G1..G8 live parameter interpretation, and segment builder.
import type { Features } from '../../audio/intelligence/timeline.ts';
import type { Seed } from '../../world/identity/seed.ts';
import { sigmoidResponse } from '../dynamics.ts';
import type { ScenarioLogic, SegmentInput } from '../types.ts';
import { buildSolarLoomSegment, SOLAR_LOOM_EYE_HEIGHT, type SolarLoomSegment } from './geometry.ts';
import { createSolarLoomPath, SOLAR_LOOM_SPEED } from './path.ts';

/** Isolated live micro-parameters ordered strictly G1..G8 with zero cross-group leakage. */
export interface SolarLoomParams {
  // G1 — Living Star (subtle outer corona elasticity & coronal loom arc ripple only)
  readonly starCoronaPulse: number;
  readonly starArcWave: number;

  // G2 — Quantum Ribbon (harmonic warp filament wave & subtle live guide shimmer)
  readonly ribbonFilamentWave: number;
  readonly ribbonGuideSpark: number;

  // G3 — Induction Rings (instant transient sharpness; stateless decay is in analysis.fluxEnvelope)
  readonly ringMicroAccent: number;

  // G4 — Crystalline Asteroid Belt (subtle rim specular contrast)
  readonly asteroidRimBoost: number;

  // G5 — Kerr Black Hole (subtle relativistic accretion turbulence boost)
  readonly blackHoleDiskEnergy: number;

  // G6 — Ionic Comet (plasma tail ionization modulation)
  readonly cometTailGlow: number;

  // G7 — Foreground Dust & Ice Crystals (crystalline Fresnel twinkle)
  readonly dustSparkle: number;

  // G8 — 360° Cosmic Dome & Nebula Rift (gentle bounded ambient breath, never strobes)
  readonly domeAmbientLift: number;
}

const DEFAULT_SEED: Seed = [0, 0, 0, 0];

export const solarLoomLogic: ScenarioLogic<SolarLoomParams, SolarLoomSegment> = {
  id: 'solar-loom',
  version: 1,
  config: {
    segmentLength: 120,
    speed: SOLAR_LOOM_SPEED.cruiseMs,
    segmentsAhead: 7,
    segmentsBehind: 2,
    eyeHeight: SOLAR_LOOM_EYE_HEIGHT,
    viewDistance: 2400,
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
    const highSig = sigmoidResponse(features.high, 4.5);
    const fluxSig = sigmoidResponse(features.flux, 5.5);
    const energySig = sigmoidResponse(features.energy, 4.0);
    const domeSig = sigmoidResponse(features.energy, 3.0);

    return {
      // G1: bass -> subtle outer corona pulse; mid -> coronal loom arcs
      starCoronaPulse: bassSig,
      starArcWave: 0.10 + 0.75 * midSig,

      // G2: mid -> warp filament wave; flux -> guide edge shimmer
      ribbonFilamentWave: 0.10 + 0.75 * midSig,
      ribbonGuideSpark: 0.10 + 0.90 * fluxSig,

      // G3: flux -> instant transient sharpness
      ringMicroAccent: 0.10 + 0.90 * fluxSig,

      // G4: energy -> subtle obsidian/ice rim contrast
      asteroidRimBoost: energySig,

      // G5: bass -> relativistic disk turbulence
      blackHoleDiskEnergy: bassDiskSig,

      // G6: mid -> ionic plasma tail brightness
      cometTailGlow: midSig,

      // G7: high -> crystalline Fresnel sparkle
      dustSparkle: 0.12 + 0.88 * highSig,

      // G8: energy -> bounded [0..0.12] ambient breath (never strobes)
      domeAmbientLift: 0.12 * domeSig,
    };
  },

  generateSegment(input: SegmentInput): SolarLoomSegment {
    return buildSolarLoomSegment(input);
  },
};
