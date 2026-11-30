import { test } from 'node:test';
import assert from 'node:assert/strict';
import { surfaceAt } from '../src/world/surface.ts';
import { GHAT } from '../src/world/terrain.ts';
import { POND } from '../src/content/world.ts';
import { PLOTS, plotPoint } from '../src/world/town/town.ts';
import { MACHANS } from '../src/world/trail/machan.ts';

test('rigid ghat treads and concrete sit-outs take precedence over the raised wood fallback', () => {
  assert.equal(surfaceAt(GHAT.x0 + GHAT.step / 2, POND.z), 'stone');
  assert.equal(surfaceAt(GHAT.x0 + 4 * GHAT.step, POND.z), 'wetStone');
  const house = PLOTS.find(p => p.kind === 'concrete')!;
  assert.equal(surfaceAt(...plotPoint(house, 0, house.d + 1)), 'stone');

  for (const m of MACHANS) assert.equal(surfaceAt(m.x, m.z, m.floor), 'wood');
});
