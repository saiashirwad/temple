import { z } from 'zod';
import { CELL, GROUPS, heightDelta, type GroundData } from '../../world/authored-ground.ts';
import { baseHeight } from '../../world/terrain.ts';
import { trailNear } from '../../world/trail/trail.ts';

const radius = z.number().min(2).max(40).describe('Radius (m)');
const coordinate = z.number().min(-480).max(480);
const centre = z.tuple([coordinate, coordinate]);
const target = z.enum(['all', ...GROUPS]).describe('Vegetation');
const mode = z.enum(['raise', 'lower', 'smooth', 'flatten']).describe('Operation');
const amount = z.number().min(0).max(1);

export const fields = {
  terrain: z.object({ mode, radius, strength: z.number().min(0.01).max(8).describe('Strength (m)') }),
  vegetation: z.object({ target, radius, strength: z.number().min(-1).max(1).describe('Density (−1 to 1)') }),
  path: z.object({ radius, strength: amount.describe('Foot traffic (0–1)') }),
};

export const edits = z.array(z.discriminatedUnion('tool', [
  fields.terrain.extend({ tool: z.literal('terrain'), centre }).strict(),
  fields.vegetation.extend({ tool: z.literal('vegetation'), centre }).strict(),
  fields.path.extend({ tool: z.literal('path'), centre }).strict(),
])).min(1).max(128);

export type Brush = z.infer<typeof edits>[number];

export function editedHeight(data: GroundData, x: number, z: number) {
  return baseHeight(x, z) + heightDelta(data.heights, x, z);
}

/** Resolve one brush against the preceding World. Smooth always samples the unmodified neighbourhood. */
export function applyBrush(before: GroundData, brush: Brush): GroundData {
  const [cx, cz] = brush.centre;
  const { radius, strength } = brush;

  if (brush.tool === 'path') {
    const hit = trailNear(cx, cz, radius);

    if (hit.distance > radius) throw new Error('Brush does not reach the trail.');
    const stretch = { metres: hit.along, radius, wear: strength };

    return { ...before, stretches: [...before.stretches, stretch] };
  }

  const result: GroundData = brush.tool === 'terrain'
    ? { ...before, heights: { ...before.heights } }
    : { ...before, masks: structuredClone(before.masks) };

  const offset = brush.tool === 'terrain' ? 0 : 0.5;
  const level = editedHeight(before, cx, cz);

  for (let j = Math.ceil((cz - radius) / CELL - offset); j <= (cz + radius) / CELL - offset; j++) {
    for (let i = Math.ceil((cx - radius) / CELL - offset); i <= (cx + radius) / CELL - offset; i++) {
      const x = (i + offset) * CELL, z = (j + offset) * CELL;
      const d = Math.hypot(cx - x, cz - z) / radius;

      if (d >= 1) continue;
      const key = i + ',' + j;

      if (brush.tool === 'vegetation') {
        for (const group of brush.target === 'all' ? GROUPS : [brush.target]) {
          if (strength === 0) delete result.masks[group][key];
          else result.masks[group][key] = strength;
        }

        continue;
      }

      const h = editedHeight(before, x, z);
      let delta = strength;

      if (brush.mode === 'lower') delta = -strength;

      if (brush.mode === 'flatten') delta = Math.max(-strength, Math.min(strength, level - h));

      if (brush.mode === 'smooth') {
        const sum = editedHeight(before, x - CELL, z) + editedHeight(before, x + CELL, z)
          + editedHeight(before, x, z - CELL) + editedHeight(before, x, z + CELL);

        delta = Math.max(-strength, Math.min(strength, sum / 4 - h));
      }

      const total = (before.heights[key] ?? 0) + delta * (1 - d * d * (3 - 2 * d));
      result.heights[key] = Math.round(Math.max(-32, Math.min(32, total)) * 1000) / 1000;

      if (!result.heights[key]) delete result.heights[key];
    }
  }

  return result;
}
