import { line, on, type Storyline } from '../../sim/storyline/format.ts';

export default [{
  id: 'kettle', order: 3, initial: 'waiting',
  speaker: { avatar: 'tea_m09', plan: 'stay', label: 'Talk to the tea seller' },
  states: [
    { name: 'waiting', rules: [
      on('talk.kettle', 'poured', [], [line('kettle.first', 'The tea seller sets down two glasses. Steam rises from both.', 'caption')]),
      on('quest.offered', 'boiling'),
    ] },
    { name: 'boiling', rules: [on('quest.departed', 'poured', [], [line('kettle.poured', 'Behind you, the tea seller pours a second glass.')])] },
    { name: 'poured', rules: [on('talk.kettle', 'thanked')] },
    { name: 'thanked', enter: [line('kettle.reply', '“The other glass is his,” says the tea seller.', 'caption')] },
  ],
}] satisfies Storyline[];
