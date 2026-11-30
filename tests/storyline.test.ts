import assert from 'node:assert/strict';
import test from 'node:test';
import { compile } from '../src/sim/storyline/interpreter.ts';
import { on, type Storyline } from '../src/sim/storyline/format.ts';
import { initialStory, program, storyInputs, watcherCaption } from '../src/sim/story.ts';
import { DOWN_TEXT, GUARD_LINES } from '../src/content/narrative.ts';
import { createModel, update, type Fact } from '../src/sim/model.ts';

test('compilation rejects duplicate states, missing targets and backward Fact dependencies', () => {
  const producer: Storyline = { id: 'producer', initial: 'a', order: 0, states: [
    { name: 'a', rules: [on('clock', 'a', [], [{ fact: 'pulse' }])] },
  ] };

  const reader = (input: string, to = 'a', order = 1): Storyline => ({
    id: 'reader', order, initial: 'a', states: [{ name: 'a', rules: [on(input, to)] }],
  });

  assert.throws(() => compile([producer, producer], ['clock']), /Duplicate Storyline/);
  assert.throws(() => compile([producer, { ...producer, id: 'other' }], ['clock']), /Multiple writers/);
  assert.throws(() => compile([producer, reader('clock', 'bad')], ['clock']), /no state/);
  assert.throws(() => compile([producer, reader('pulse', 'a', -1)], ['clock']), /earlier producer/);
  assert.throws(() => compile([producer, reader('missing')], ['clock']), /earlier producer/);
  assert.throws(() => compile([{ ...producer, states: [...producer.states, ...producer.states] }], ['clock']), /Duplicate state/);
});

test('watcher cycles through captions once per visited window and repeats on examination', () => {
  const story = initialStory();
  const facts: Fact[] = [];

  for (const text of [...GUARD_LINES, GUARD_LINES[0]]) {
    program.dispatch(story, storyInputs.window, facts);
    assert.equal(watcherCaption(story), text);

    for (let i = 0; i < 2; i++) {
      program.dispatch(story, storyInputs.watcher, facts);
      assert.equal(story.caption, text);
    }
  }
});

test('rest before the river unlocks one later line, and a second knockdown restarts the shrine timer', () => {
  const story = initialStory();
  const facts: Fact[] = [];
  story.along = 400;
  program.dispatch(story, storyInputs.rest, facts);
  story.along = 600;
  program.tick(story, true, facts);

  for (let i = 0; i < 2500; i++) {
    story.tick++;
    program.tick(story, false, facts);
  }

  assert.equal(facts.filter(f => f.kind === 'tell' && f.text.includes('tick of the machan')).length, 1);
  program.dispatch(story, storyInputs.down, facts);
  story.tick += 50;
  program.dispatch(story, storyInputs.down, facts);
  story.tick += 101;
  facts.length = 0;
  program.tick(story, true, facts);
  assert.deepEqual(facts, []);
  story.tick++;
  program.tick(story, true, facts);
  assert.deepEqual(facts, [{ kind: 'tell', seconds: 8, text: DOWN_TEXT }]);
});

test('an authored Command survives a JSON checkpoint and reaches the next Tick once', () => {
  const lamp = compile([{ id: 'lamp', order: 0, initial: 'waiting', states: [
    { name: 'waiting', rules: [on('clock', 'done', [], [{ command: { kind: 'torch' } }])] },
    { name: 'done' },
  ] }], ['clock']);

  const m = createModel();
  const story = lamp.initialModel();
  lamp.tick(story, false, []);
  m.story.deferred = story.deferred;
  const saved: typeof m = JSON.parse(JSON.stringify(m));
  update(saved, { kind: 'releaseKeys' }, 0);
  assert.equal(saved.torchOff, false);
  update(saved, { kind: 'releaseKeys' }, 1);
  update(saved, { kind: 'releaseKeys' }, 2);
  assert.equal(saved.torchOff, true);
  assert.deepEqual(saved.story.deferred, []);
});

test('two readers see the same Fact and take only the first matching rule', () => {
  const producer: Storyline = { id: 'source', order: 0, initial: 'ready', states: [
    { name: 'ready', rules: [on('ask', 'ready', [], [{ fact: 'answer' }])] },
  ] };

  const reader = (id: string, kind: 'end' | 'sit'): Storyline => ({
    id, order: 1, initial: 'waiting', states: [
      { name: 'waiting', rules: [on('answer', 'heard'), on('answer', 'waiting')] },
      { name: 'heard', enter: [{ publish: { kind } }] },
    ],
  });

  const result = compile([reader('second', 'end'), reader('first', 'sit'), producer], ['clock', 'ask']);
  const model = result.initialModel();
  const facts: Fact[] = [];
  const { active, queue } = model;
  result.dispatch(model, result.input('ask'), facts);
  result.dispatch(model, result.input('ask'), facts);

  for (let i = 0; i < 1000; i++) result.tick(model, false, facts);
  assert.equal(model.active, active);
  assert.equal(model.queue, queue);
  assert.deepEqual(facts, [{ kind: 'sit' }, { kind: 'end' }]);
});
