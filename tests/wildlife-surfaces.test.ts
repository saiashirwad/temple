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

// The Pack numbers were recorded when the bite became a chase that stops when you do; the Herd's, against main (34ba66b).
test('default Control surfaces replay the original encounter transitions', () => {
  assert.deepEqual(packRun({}), { 'First dog leaves a back-turned player (s)': 9.27, 'Dogs following a runner (most)': 1, 'Seconds to stop after you stop': 1.17, 'Torch retreats': 4, 'Pack gave up (s)': 3.07 });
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

  const leave = 'First dog leaves a back-turned player (s)';
  steps(aggression.map(metrics => metrics[leave]), -1);
  steps(values.map(persistence => packRun({ persistence })[leave]), 1);
  // A bolder pack sends more dogs after a runner; none of them bites
  const followers = aggression.map(metrics => metrics['Dogs following a runner (most)']);
  assert.deepEqual(followers, [...followers].sort((a, b) => a - b));
  assert.ok(followers[4]! > followers[0]!);
  steps(values.map(persistence => packRun({ persistence })['Pack gave up (s)']), 1);
  steps(values.map(torchAversion => packRun({ torchAversion })['Pack gave up (s)']), -1);
  steps(values.map(vigilance => herdRun({ vigilance })['First rumble (s)']), -1);
  steps(values.map(tolerance => herdRun({ tolerance })['First rumble (s)']), 1);
  steps(values.map(escalation => herdRun({ escalation })['Mock charge (s)']), -1);
  steps(values.map(calfProtection => herdRun({ calfProtection })['Calf corridor defence (m)']), 1);
});
