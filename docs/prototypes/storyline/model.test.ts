import assert from 'node:assert/strict';
import test from 'node:test';
import { createModel, update, type Command, type Fact } from '../../../src/sim/model.ts';
import { NOTE_AT } from '../../../src/world/trail/bungalow.ts';
import { observeWorld } from '../../../src/world/journey.ts';
import { createWildlife } from '../../../src/world/wildlife.ts';
import { createCover } from '../../../src/sim/cover.ts';
import { FINALE } from '../../../src/content/narrative.ts';
import { loadStories, walkProgram } from './walk.ts';
import { compile } from './interpreter.ts';
import { on } from './format.ts';

const start = walkProgram(await loadStories());

test('production observe/examine/close log yields the same ordered bungalow Facts and tell payloads', () => {
  const game = createModel(42);
  const x = NOTE_AT.x, z = NOTE_AT.z;

  const world = observeWorld(game, { x, z, eye: [x, 2, z], fwd: [0, 0, -1], yaw: 0 },
    { grounded: true, pace: 0, stepHeight: null }, createCover([], []), [0, 0, 0], createWildlife(42));

  const observe: Command = { kind: 'observe', world };
  const expected: Fact[] = [], actual: Fact[] = [];

  const live = start(notice => {
    if (notice.gameFact) actual.push(notice.gameFact);
  }, () => assert.fail('unexpected Command'));

  function send(tick: number, command: Command) {
    const facts = update(game, command, tick);

    for (const fact of facts) {
      if (fact.kind === 'sit' || fact.kind === 'guardGone' || fact.kind === 'end' || fact.kind === 'tell') expected.push(fact);
    }

    live.apply(game, command, tick, facts);
  }

  send(0, observe);
  send(0, { kind: 'examine' });

  for (let tick = 1; tick <= 1250; tick++) {
    if (tick === 31) send(tick, { kind: 'close' });

    if (tick === 33) send(tick, { kind: 'examine' });
    send(tick, observe);
  }

  assert.deepEqual(actual, expected);
  assert.deepEqual(actual.flatMap(fact => fact.kind === 'tell' ? [fact.text] : []).slice(-4), FINALE.map(f => f.text));
  assert.ok(game.guardGone && game.ended);
});

test('an authored Command uses the game union and the ordinary Model update', () => {
  const program = compile([{ id: 'lamp', order: 0, initial: 'waiting', states: [
    { name: 'waiting', rules: [on('departed', 'lit')] },
    { name: 'lit', enter: [{ command: { kind: 'torch', on: true } }] },
  ] }], ['clock', 'departed']);

  const game = createModel();
  game.torchOff = true;
  const pending: Command[] = [];
  const run = program(() => {}, c => pending.push(c));
  run.tick([run.input('departed')]);
  assert.deepEqual(pending, [{ kind: 'torch', on: true }]);
  assert.equal(game.torchOff, true);

  for (const command of pending) update(game, command, 2);
  assert.equal(game.torchOff, false);
});
