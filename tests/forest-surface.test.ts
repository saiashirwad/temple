import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forest } from '../src/workbench/scenarios/forest.distribution.ts';
import { readKnobs } from '../src/workbench/surface.ts';

test('forest URL and authored JSON use the same Control surface', () => {
  const params = new URLSearchParams('seed=-12&density=37.5&region=bridge&group=far&grass=0');
  const knobs = readKnobs(forest.schema, forest.defaults, params);
  const fromJSON = forest.schema.parse({ seed: -12, density: 37.5, region: 'bridge', group: 'far', grass: false });
  assert.deepEqual(knobs, fromJSON);
  const json = new URLSearchParams({ knobs: JSON.stringify(fromJSON) });
  assert.deepEqual(readKnobs(forest.schema, forest.defaults, json), knobs);
  json.set('density', '0');
  assert.equal(readKnobs(forest.schema, forest.defaults, json).density, 0);
  assert.equal(forest.resolve(knobs).planting.density, 0.375);
  assert.deepEqual(readKnobs(forest.schema, forest.defaults, new URLSearchParams()), forest.defaults);

  for (const invalid of ['density=', 'density=101', 'grass=no', 'group=wild', 'seed=1.5'])
    assert.throws(() => readKnobs(forest.schema, forest.defaults, new URLSearchParams(invalid)));
});
