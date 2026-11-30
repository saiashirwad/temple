import { line, on, type Storyline } from '../../sim/storyline/format.ts';

export default [{
  id: 'machan', order: 12, initial: 'walking',
  states: [
    { name: 'walking', rules: [on('rest.requested', 'rested', [['along', '<', 500]])] },
    { name: 'rested', rules: [on('clock', 'river', [['along', '>=', 515]])] },
    { name: 'river', enter: [line('machan.river', 'Above the water you can still hear the little tick of the machan lantern. You stop to listen.')] },
  ],
}] satisfies Storyline[];
