import { COOK_NOTE, FINALE } from '../narrative.ts';
import { line, on, readTicks, type Storyline } from '../../sim/storyline/format.ts';

const openNote = on('note.examined', 'reading', [], [line('cook.note', COOK_NOTE, 'caption')]);
const last = FINALE.length - 1;

export default [
  { id: 'bungalow', order: 20, initial: 'note', states: [
    { name: 'note', rules: [openNote] },
    { name: 'reading', rules: [openNote, on('clock', 'chair', [['age', '>', 18], ['reading', '<', 1]])] },
    { name: 'chair', rules: [on('chair.examined', 'sitting')] },
    { name: 'sitting', enter: [{ publish: { kind: 'sit' } }] },
  ] },
  { id: 'finale', order: 21, initial: 'waiting', states: [
    { name: 'waiting', rules: [on('sit', 'seated')] },
    { name: 'seated', rules: [on('clock', 'beat.0')] },
    ...FINALE.map(({ text, after }, i) => ({
      name: 'beat.' + i,
      enter: i === 2
        ? [line('finale.2', text, 'finale'), { publish: { kind: 'guardGone' } } as const]
        : [line('finale.' + i, text, 'finale')],
      rules: [i === last
        ? on('clock', 'ended', [['age', '>=', readTicks(text) + 45]])
        : on('clock', 'beat.' + (i + 1), [['age', '>=', (FINALE[i + 1]!.after - after) * 30]])],
    })),
    { name: 'ended', enter: [{ publish: { kind: 'end' } }] },
  ] },
] satisfies Storyline[];
