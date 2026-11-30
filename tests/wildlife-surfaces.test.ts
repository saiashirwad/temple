import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pack } from '../src/workbench/scenarios/pack.temperament.ts';
import { herd } from '../src/workbench/scenarios/herd.temperament.ts';

const packRun = (change: Partial<typeof pack.defaults>) => {
  const result = pack.scenario(42, pack.resolve({ ...pack.defaults, ...change }));
  assert.equal(result.verdict, 'pass');

  return result.metrics;
};

const herdRun = (change: Partial<typeof herd.defaults>) => {
  const result = herd.scenario(42, herd.resolve({ ...herd.defaults, ...change }));
  assert.equal(result.verdict, 'pass');

  return result.metrics;
};

// Recorded with these same World observations against main (6010567).
test('default Control surfaces replay the original encounter transitions', () => {
  assert.deepEqual(packRun({}), { 'First press (s)': 7.77, Bites: 1, 'Torch retreats': 4, 'Pack gave up (s)': 3.07 });
  assert.deepEqual(herdRun({}), { 'First rumble (s)': 2.53, 'First display (s)': 4.47, 'Mock charge (s)': 5.57, 'Calf corridor defence (m)': 1.8 });
});

test('each temperament knob moves its measured response through low, default and high', () => {
  const values = [0, 50, 100];
  const presses = values.map(aggression => packRun({ aggression })['First press (s)']);
  const pursuit = values.map(persistence => packRun({ persistence })['Pack gave up (s)']);
  const torch = values.map(torchAversion => packRun({ torchAversion })['Pack gave up (s)']);
  const vigilance = values.map(vigilance => herdRun({ vigilance })['First rumble (s)']);
  const tolerance = values.map(tolerance => herdRun({ tolerance })['First rumble (s)']);
  const charge = values.map(escalation => herdRun({ escalation })['Mock charge (s)']);
  const corridor = values.map(calfProtection => herdRun({ calfProtection })['Calf corridor defence (m)']);

  for (const [a, b, c] of [presses, torch, vigilance, charge]) assert.ok(a != null && b != null && c != null && a > b && b > c);

  for (const [a, b, c] of [pursuit, tolerance, corridor]) assert.ok(a != null && b != null && c != null && a < b && b < c);
});
