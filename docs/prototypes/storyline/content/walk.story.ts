import { TOWN, PATH, EVENTS, DOWN_TEXT, REST_TEXT } from '../../../../src/content/narrative.ts';
import { on, line, type Output, type Rule, type Storyline } from '../format.ts';

const once = (id: string, rules: Rule[], output: Output): Storyline => ({
  id, order: 10, initial: 'waiting', states: [
    { name: 'waiting', rules }, { name: 'said', enter: [output] }, { name: 'skipped' },
  ],
});

export default [
  ...TOWN.map((text, i) => {
    // The first moving Tick after 8s, then the first after another 30s.
    const threshold = 8 * 30 + i * (30 * 30 + 1);
    const id = 'town.' + i;

    return once(id, [
      on('clock', 'skipped', [['along', '>=', 150]]),
      on('clock', 'said', [['along', '>=', 2]]),
      on('clock', 'said', [['walkedHere', '>', threshold]]),
    ], line(id, text));
  }),
  ...PATH.map(({ at, text }, i) => {
    const id = 'path.' + String(i).padStart(2, '0');

    const story = once(id, [
      on('clock', 'skipped', [['along', '>', at + 150]]),
      on('clock', 'said', [['along', '>=', at]]),
    ], line(id, text));

    story.order = 11;

    return story;
  }),
  ...Object.entries(EVENTS).map(([name, text]) => {
    const id = 'encounter.' + name;
    const priority = ['hid', 'stood', 'trampled'].includes(name);

    return once(id, [on(id, 'said')], line(id, text, priority ? 'front' : 'queue'));
  }),
  { id: 'rest', order: 10, initial: 'awake', states: [
    { name: 'awake', rules: [on('rest.requested', 'awake', [], [line('rest', REST_TEXT, 'caption')])] },
  ] },
  { id: 'down', order: 10, initial: 'awake', states: [
    { name: 'awake', rules: [on('player.down', 'waiting')] },
    { name: 'waiting', rules: [on('player.down', 'waiting'), on('clock', 'awake', [['age', '>=', 102]], [line('down', DOWN_TEXT, 'interrupt')])] },
  ] },
] satisfies Storyline[];
