import { on, type Storyline, type Condition } from '../../sim/storyline/format.ts';

const ready: Condition[] = [['seen', 'acquired.note'], ['seen', 'equipped.torch']];
const offered = { fact: 'quest.offered', publish: { kind: 'quest', state: 'offered' } } as const;
const deny = { publish: { kind: 'denied', reason: 'Ask about the journey, take the note and equip the torch first.' }, fact: 'denied.leave' } as const;

const offerRules = [
  on('journey.asked', 'ready', ready, [offered]),
  on('journey.asked', 'offered', [], [offered]),
  on('leave.requested', 'unoffered', [], [deny]),
];

export default [
  ...(['note', 'torch'] as const).map(item => ({
    id: 'inventory.' + item, order: 0, initial: 'missing',
    states: [
      { name: 'missing', rules: [on('take.' + item, 'held')] },
      { name: 'held', enter: [{ fact: 'acquired.' + item, publish: { kind: 'acquired' as const, item } }] },
    ],
  })),
  { id: 'equipment', order: 1, initial: 'empty', states: [
    { name: 'empty', rules: [
      on('equip.requested', 'lit', [['seen', 'acquired.torch']]),
      on('equip.requested', 'empty', [], [{ fact: 'denied.equip', publish: { kind: 'denied', reason: 'The torch is not in the inventory.' } }]),
    ] },
    { name: 'lit', enter: [{ fact: 'equipped.torch', publish: { kind: 'equipped', item: 'torch' } }] },
  ] },
  { id: 'departure', order: 2, initial: 'unoffered', states: [
    { name: 'unoffered', rules: offerRules },
    { name: 'offered', rules: [
      on('acquired.note', 'ready', ready), on('equipped.torch', 'ready', ready),
      on('leave.requested', 'offered', [], [deny]),
    ] },
    { name: 'ready', enter: [{ fact: 'quest.ready', publish: { kind: 'quest', state: 'ready' } }], rules: [on('leave.requested', 'departed')] },
    { name: 'departed', enter: [{ fact: 'quest.departed', publish: { kind: 'quest', state: 'departed' } }] },
  ] },
] satisfies Storyline[];
