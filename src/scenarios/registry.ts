// Main-thread registry of scenarios (logic + Three.js scene). Adding a scenario
// means adding its module here and its pure logic to `logics.ts` for the Worker.
import type { ScenarioDefinition } from './types.ts';
import { synthwaveLogic } from './synthwave/logic.ts';
import { SynthwaveScene } from './synthwave/scene.ts';
import { voxelLogic } from './voxel/logic.ts';
import { VoxelScene } from './voxel/scene.ts';
import { solarLoomLogic } from './solar-loom/logic.ts';
import { SolarLoomScene } from './solar-loom/scene.ts';

export const scenarios: ScenarioDefinition[] = [
  {
    logic: synthwaveLogic as ScenarioDefinition['logic'],
    label: 'Synthwave Dimension',
    createScene: () => new SynthwaveScene(),
  },
  {
    logic: voxelLogic as ScenarioDefinition['logic'],
    label: 'Voxel Dreamscape',
    createScene: () => new VoxelScene(),
  },
  {
    logic: solarLoomLogic as ScenarioDefinition['logic'],
    label: 'The Solar Loom',
    createScene: () => new SolarLoomScene(),
  },
];
