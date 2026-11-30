import { z } from 'zod';
import { nightKnobs, resolveNight } from '../../content/night.ts';
import type { ControlSurface } from '../surface.ts';

const schema = z.object({
  moonDegrees: z.number().min(0.5).max(4).describe('Moon diameter (°)'),
  fog: z.number().min(0).max(200).describe('Valley fog (%)'),
  shafts: z.number().min(0).max(200).describe('Canopy shafts (%)'),
  brightness: z.number().min(50).max(125).describe('Exposure (%)'),
});

type Values = ReturnType<typeof resolveNight>;

export const nightLook = {
  title: 'Night look', schema, defaults: nightKnobs, resolve: resolveNight,
  scenario(installed, expected) {
    const fields: (keyof Values)[] = ['moonRadius', 'fogDensity', 'moonDensity', 'lowest', 'highest'];
    const matches = fields.every(key => Math.abs(installed[key] - expected[key]) < 0.00001);

    return matches ? { verdict: 'pass', reason: 'Night lighting applied.' } : { verdict: 'fail', reason: 'Renderer values differ from the requested look.' };
  },
} satisfies ControlSurface<typeof schema, Values, Values>;
