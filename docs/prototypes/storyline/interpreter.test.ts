import assert from 'node:assert/strict';
import test from 'node:test';
import { compile } from './interpreter.ts';
import { on, type Storyline } from './format.ts';

test('setup rejects broken targets, unknown or backward Fact references and duplicate writers', () => {
  const base: Storyline = { id: 'a', order: 0, initial: 'a', states: [
    { name: 'a', rules: [on('clock', 'a', [], [{ fact: 'pulse' }])] },
  ] };

  const check = (extra: Storyline) => compile([base, extra], ['clock']);
  assert.throws(() => check(base), /Duplicate Storyline/);
  assert.throws(() => check({ ...base, id: 'b' }), /Multiple writers/);

  for (const [fact, target, error] of [['clock', 'bad', /no state/], ['missing', 'a', /earlier producer/],
    ['pulse', 'a', /earlier producer/]] as const) {
    assert.throws(() => check({ ...base, id: 'b', order: -1, states: [{ name: 'a', rules: [on(fact, target)] }] }), error);
  }
});

test('two readers receive the same Fact in one pass; the first eligible rule wins', () => {
  const author: Storyline = { id: 'source', initial: 'a', order: 0, states: [
    { name: 'a', rules: [on('asked', 'a', [], [{ fact: 'answered' }])] },
  ] };

  const reader = (id: string): Storyline => ({
    id, initial: 'waiting', order: 1, states: [
      { name: 'waiting', rules: [on('answered', 'heard'), on('answered', 'waiting')] },
      { name: 'heard', enter: [{ fact: id + '.heard' }] },
    ],
  });

  const start = compile([reader('second'), reader('first'), author], ['clock', 'asked']);
  const trace: string[] = [];
  const run = start(f => trace.push(f.kind), () => assert.fail('unexpected Command'));
  const slots = run.model.active;
  const queue = run.model.queue;
  run.tick([run.input('asked'), run.input('asked')]);
  assert.deepEqual(trace, ['asked', 'answered', 'first.heard', 'second.heard', 'asked', 'answered', 'clock']);
  const empty: number[] = [];

  for (let i = 0; i < 1000; i++) run.tick(empty);
  assert.equal(run.model.active, slots);
  assert.equal(run.model.queue, queue);
});
