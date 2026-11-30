import { line, on, type Storyline } from '../format.ts';

export default [{
  id: 'kettle', order: 3, initial: 'cold', speaker: { avatar: 'tea_m09', plan: 'stay' }, states: [
    { name: 'cold', rules: [on('quest.offered', 'boiling')] },
    { name: 'boiling', rules: [on('quest.departed', 'poured')] },
    { name: 'poured', enter: [line('kettle.poured', 'Behind you, the tea seller pours a second glass.')], rules: [on('talk.kettle', 'thanked')] },
    { name: 'thanked', enter: [line('kettle.reply', '“The other glass is his,” says the tea seller.', 'caption')] },
  ],
}] satisfies Storyline[];
