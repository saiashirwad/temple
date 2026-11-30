import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GroundData } from '../src/world/authored-ground.ts';
import { stretchWear } from '../src/world/authored-ground.ts';
import { densityCandidates, keepPlacement } from '../src/world/vegetation/density-mask.ts';
import { LAND_N } from '../src/world/town/town.ts';
import { grassExtent } from '../src/content/grass.ts';
import { grassField } from '../src/world/vegetation/grass-field.ts';
import { trailAt } from '../src/world/trail/trail.ts';
import { applyBrush, edits, editedHeight, type Brush } from '../src/workbench/scenarios/world.edit.ts';

const blank: GroundData = { heights: {}, masks: { trees: {}, ferns: {}, understory: {}, grass: {} }, stretches: [] };
const centre: [number, number] = [0, 0];
const mound: Brush = { tool: 'terrain', mode: 'raise', radius: 6, strength: 2, centre };

test('terrain accumulates feathered deltas, smooths from a snapshot and flattens toward the centre', () => {
  const raised = applyBrush(blank, mound);
  assert.deepEqual(blank.heights, {});
  assert.equal(raised.heights['0,0'], 2);
  assert.ok(raised.heights['1,0'] > 0 && raised.heights['1,0'] < 2);
  assert.equal(raised.heights['3,0'], undefined);
  assert.deepEqual(applyBrush(raised, { ...mound, mode: 'lower' }).heights, {});
  const smooth = applyBrush(raised, { ...mound, mode: 'smooth' });
  assert.ok(smooth.heights['0,0'] < raised.heights['0,0']);
  assert.equal(smooth.heights['1,0'], smooth.heights['-1,0']);
  const flat = applyBrush(raised, { ...mound, mode: 'flatten' });
  assert.equal(editedHeight(flat, 0, 0), editedHeight(raised, 0, 0));
  assert.ok(flat.heights['1,0'] > raised.heights['1,0']);
});

test('repainting ferns in an exclusion leaves other groups clear and other cells stationary', () => {
  const clear: Brush = { tool: 'vegetation', target: 'all', centre, radius: 5, strength: -1 };
  const glade = applyBrush(blank, clear);
  const patch = applyBrush(glade, { ...clear, target: 'ferns', strength: 1 });
  assert.ok(!keepPlacement(patch.masks.trees, [1, 0, 1]));
  assert.ok(keepPlacement(patch.masks.ferns, [1, 0, 1]));
  const fern = densityCandidates({ '0,0': 1 }, 5, 1)[0];
  assert.ok(densityCandidates(patch.masks.ferns, 5, 1).some(row => row.x === fern.x && row.z === fern.z));
  assert.deepEqual(densityCandidates(glade.masks.ferns, 5, 1), []);
});

test('path wear has a bounded reach along the route and a brush off the trail fails', () => {
  const point = trailAt(305);
  const brush: Brush = { tool: 'path', centre: [point.x, point.z], radius: 8, strength: 0.9 };
  const { stretches } = applyBrush(blank, brush);
  assert.equal(stretchWear(0.1, 305, stretches), 0.9);
  assert.equal(stretchWear(0.1, 315, stretches), 0.1);
  assert.throws(() => applyBrush(blank, { ...brush, centre: [470, 470] }));
  assert.equal(edits.safeParse([{ ...brush, radius: -1 }]).success, false);
});

test('grass paint and exclusion change the GPU habitat bytes in the brushed cells', () => {
  const brush: Brush = { tool: 'vegetation', target: 'grass', centre: [-49, -54], radius: 6, strength: -1 };
  const cleared = applyBrush(blank, brush);
  const filled = applyBrush(cleared, { ...brush, strength: 1 });
  const area = { x: grassExtent - 49, z: grassExtent - 54, width: 12, height: 1 };
  const planted = { trees: [], plants: [], far: [], walked: () => 100 };
  const soil = new Uint8Array(LAND_N * LAND_N * 4);
  const sample = (data: GroundData) => grassField(soil, planted, 1, data, () => 5, area);
  const initial = sample(blank);
  const empty = sample(cleared);
  const dense = sample(filled);
  assert.ok(initial[2] > 0);
  assert.equal(empty[2], 0);
  assert.ok(dense[2] > initial[2]);
  assert.deepEqual(dense.slice(-4), initial.slice(-4));
});
