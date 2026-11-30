import { on, type Storyline, type Condition } from '../format.ts';

const ready: Condition[] = [['seen', 'acquired.note'], ['seen', 'equipped.torch']];
const offered = { fact: 'quest.offered' };
const deny = { fact: 'denied.leave' };

const offerRules = [
  on('journey.asked', 'ready', ready, [offered]),
  on('journey.asked', 'offered', [], [offered]),
  on('leave.requested', 'unoffered', [], [deny]),
];

export default [
  ...['note', 'torch'].map(item => ({
    id: 'inventory.' + item, order: 0, initial: 'missing',
    states: [
      { name: 'missing', rules: [on('take.' + item, 'held')] },
      { name: 'held', enter: [{ fact: 'acquired.' + item }] },
    ],
  })),
  { id: 'equipment', order: 1, initial: 'empty', states: [
    { name: 'empty', rules: [
      on('equip.requested', 'lit', [['seen', 'acquired.torch']]),
      on('equip.requested', 'empty', [], [{ fact: 'denied.equip' }]),
    ] },
    { name: 'lit', enter: [{ fact: 'equipped.torch' }] },
  ] },
  { id: 'departure', order: 2, initial: 'unoffered', states: [
    { name: 'unoffered', rules: offerRules },
    { name: 'offered', rules: [
      on('acquired.note', 'ready', ready), on('equipped.torch', 'ready', ready),
      on('leave.requested', 'offered', [], [deny]),
    ] },
    { name: 'ready', enter: [{ fact: 'quest.ready' }], rules: [on('leave.requested', 'departed')] },
    { name: 'departed', enter: [{ fact: 'quest.departed' }] },
  ] },
] satisfies Storyline[];
