import { GUARD_LINES } from '../../../../src/content/narrative.ts';
import { line, on, type Storyline } from '../format.ts';

const gone = on('guardGone', 'gone');

export default [{
  id: 'watcher', order: 22, initial: 'walking',
  states: [
    { name: 'walking', rules: [gone, on('watcher.window', 'speech.0')] },
    ...GUARD_LINES.map((text, i) => ({
      name: 'speech.' + i, rules: [
        gone, on('watcher.window', 'speech.' + ((i + 1) % GUARD_LINES.length)),
        on('watcher.addressed', 'speech.' + i, [], [line('watcher.' + i, text, 'caption')]),
      ],
    })),
    { name: 'gone' },
  ],
}] satisfies Storyline[];
