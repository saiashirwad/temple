import { storylines } from '#storylines';
import { EVENTS, type StoryEvent } from '../content/narrative.ts';
import type { Fact } from './model.ts';
import { compile } from './storyline/interpreter.ts';

const marks = Object.keys(EVENTS);
const speakers = storylines.flatMap(s => s.speaker ? [s] : []);

export const program = compile(storylines, [
  'clock', 'note.examined', 'chair.examined', 'watcher.window', 'watcher.addressed', 'rest.requested',
  'player.down', 'journey.asked', 'take.torch', 'take.note', 'equip.requested', 'leave.requested',
  ...marks.map(name => 'encounter.' + name), ...speakers.map(s => 'talk.' + s.id),
]);

export const initialStory = program.initialModel;

export type Story = ReturnType<typeof initialStory>;

export const storyInputs = {
  note: program.input('note.examined'), chair: program.input('chair.examined'),
  window: program.input('watcher.window'), watcher: program.input('watcher.addressed'),
  rest: program.input('rest.requested'), down: program.input('player.down'),
};

export const speakerBindings = speakers.map(s => ({
  ...s.speaker!, input: program.input('talk.' + s.id), slot: program.slot(s.id),
}));

const encounter = new Map(marks.map(name => [name, program.input('encounter.' + name)]));
export const seatedAt = program.cursor('bungalow', 'sitting');
export const chairReady = program.cursor('bungalow', 'chair');
const bungalow = program.slot('bungalow');
const rest = program.slot('rest');
const watcher = program.slot('watcher');
export const noteCaption = (s: Story) => program.caption(s, bungalow, storyInputs.note)!;
export const restCaption = (s: Story) => program.caption(s, rest, storyInputs.rest)!;
export const watcherCaption = (s: Story) => program.caption(s, watcher, storyInputs.watcher);
export const sitting = (s: Story) => seatedAt(s) < 0 ? -1 : (s.tick - seatedAt(s)) / 30;

export const storyDebug = (s: Story) => ({ queued: s.count, showing: Math.max(0, s.until - s.tick) / 30,
  finale: s.finale, sitting: +sitting(s).toFixed(1) });

export function markStory(s: Story, event: StoryEvent, facts: Fact[]) {
  const id = encounter.get(event);

  if (id !== undefined) program.dispatch(s, id, facts);
}
