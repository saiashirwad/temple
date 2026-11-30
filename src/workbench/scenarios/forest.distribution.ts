import { z } from 'zod';
import vegetation from '../../content/vegetation.json';
import inspection from '../../content/forest-inspection.json';
import { BRIDGE } from '../../world/trail/bridge.ts';
import { inPlantingDensity } from '../../world/vegetation/planting.ts';
import type { meadowPlaces } from '../../world/vegetation/meadow.ts';
import type { plantAll } from '../../world/vegetation/planting.ts';

export interface ForestLayout { planted: ReturnType<typeof plantAll>; grassAt: ReturnType<typeof meadowPlaces> }

import type { ControlSurface } from '../surface.ts';

const schema = z.object({
  seed: z.int().describe('Layout seed'),
  density: z.number().min(0).max(100).describe('Placement density (%)'),
  region: z.enum(['world', 'bridge']).describe('Map extent'),
  group: z.enum(['all', 'trees', 'far', 'plants', 'grass']).describe('Placement group'),
  grass: z.boolean().describe('Include meadow grass'),
});

export type ForestKnobs = z.infer<typeof schema>;

function resolve(knobs: ForestKnobs) {
  return {
    planting: { seed: knobs.seed, density: knobs.density / 100 },
    map: { group: knobs.group, grass: knobs.grass, span: knobs.region === 'bridge' ? 120 : 900,
      x: knobs.region === 'bridge' ? BRIDGE.x : 0, z: knobs.region === 'bridge' ? BRIDGE.z : 0 },
  };
}

export function placementGroups(layout: ForestLayout) {
  return { trees: layout.planted.trees, far: layout.planted.far, plants: layout.planted.plants, grass: layout.grassAt };
}

export const forest = {
  title: 'Forest distribution',
  schema,
  defaults: schema.parse({ ...inspection, seed: vegetation.seed, density: vegetation.density * 100 }),
  resolve,
  scenario(layout, { planting }) {
    let total = 0;

    for (const rows of Object.values(placementGroups(layout))) {
      total += rows.length;

      if (rows.some(p => !p.at.every(Number.isFinite) || !inPlantingDensity(p.at, planting.density)))
        return { verdict: 'fail', reason: 'A placement falls outside the density mask.' };
    }

    if (planting.density === 1 && !total) return { verdict: 'fail', reason: 'Full density produced an empty forest.' };

    return { verdict: 'pass', reason: 'Placements match the density mask.' };
  },
} satisfies ControlSurface<typeof schema, ReturnType<typeof resolve>, ForestLayout>;
