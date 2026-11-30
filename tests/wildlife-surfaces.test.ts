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

// Recorded with these same World observations against main (34ba66b).
test('default Control surfaces replay the original encounter transitions', () => {
  assert.deepEqual(packRun({}), { 'First press (s)': 7.77, 'Bites per runner pass': 1, 'Torch retreats': 4, 'Pack gave up (s)': 3.07 });
  assert.deepEqual(herdRun({}), { 'First rumble (s)': 2.53, 'First display (s)': 4.47, 'Mock charge (s)': 5.57, 'Calf corridor defence (m)': 1.8 });
});

test('each quarter-turn moves the primary response by a comparable amount', () => {
  const values = [0, 25, 50, 75, 100];
  const aggression = values.map(value => packRun({ aggression: value }));

  const steps = (series: (number | null)[], direction: number) => {
    const first = series[0], last = series[4];
    assert.ok(first != null && last != null);
    const average = direction * (last - first) / 4;
    assert.ok(average > 0);

    for (let i = 1; i < series.length; i++) {
      const a = series[i - 1], b = series[i];
      assert.ok(a != null && b != null);
      const step = direction * (b - a);
      assert.ok(Math.abs(step - average) <= average * 0.2, `uneven quarter-turn in ${series.join(', ')}`);
    }
  };

  steps(aggression.map(metrics => metrics['First press (s)']), -1);
  assert.deepEqual(aggression.map(metrics => metrics['Bites per runner pass']), [0, 0.5, 1, 1.5, 2]);
  steps(values.map(persistence => packRun({ persistence })['Pack gave up (s)']), 1);
  steps(values.map(torchAversion => packRun({ torchAversion })['Pack gave up (s)']), -1);
  steps(values.map(vigilance => herdRun({ vigilance })['First rumble (s)']), -1);
  steps(values.map(tolerance => herdRun({ tolerance })['First rumble (s)']), 1);
  steps(values.map(escalation => herdRun({ escalation })['Mock charge (s)']), -1);
  steps(values.map(calfProtection => herdRun({ calfProtection })['Calf corridor defence (m)']), 1);
});
