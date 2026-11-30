import { program, initialStory } from './story.ts';
import type { Fact as GameFact } from './model.ts';

/** An isolated rehearsal: commands are applied on fixed ticks, then three small machines react. */
export type Item = 'torch' | 'note';

export type Command =
  | { kind: 'acquire'; item: Item }
  | { kind: 'equip'; item: 'torch' }
  | { kind: 'ask'; topic: 'journey' }
  | { kind: 'leave' }
  | { kind: 'wait' };

export type Fact =
  | { kind: 'acquired'; item: Item }
  | { kind: 'equipped'; item: 'torch' }
  | { kind: 'quest'; state: 'offered' | 'ready' | 'departed' }
  | { kind: 'denied'; reason: string };

export type State = {
  tick: number;
  inventory: Item[];
  equipped: 'torch' | null;
  quest: 'unoffered' | 'offered' | 'ready' | 'departed';
};

export interface Tick {
  tick: number;
  command: Command;
  facts: Fact[];
  state: State;
}

export const initialDeparture = (): State => ({ tick: 0, inventory: [], equipped: null, quest: 'unoffered' });

const ask = program.input('journey.asked');
const take = { note: program.input('take.note'), torch: program.input('take.torch') };
const equip = program.input('equip.requested');
const leave = program.input('leave.requested');

export function replayDeparture(commands: readonly Command[]): Tick[] {
  const story = initialStory();
  const state = initialDeparture();

  return commands.map(command => {
    const reported: GameFact[] = [];
    story.tick = ++state.tick;

    if (command.kind !== 'wait') {
      const input = command.kind === 'acquire' ? take[command.item] : command.kind === 'ask' ? ask : command.kind === 'equip' ? equip : leave;
      program.dispatch(story, input, reported);
    }

    program.tick(story, false, reported);
    const facts: Fact[] = [];

    for (const fact of reported) {
      switch (fact.kind) {
        case 'acquired': state.inventory.push(fact.item); break;
        case 'equipped': state.equipped = fact.item; break;
        case 'quest': state.quest = fact.state; break;
        case 'denied': break;
        default: continue;
      }

      facts.push(fact);
    }

    return { tick: story.tick, command, facts, state: { ...state, inventory: [...state.inventory] } };
  });
}

export const DEPARTURE_SCRIPT: readonly Command[] = [
  { kind: 'ask', topic: 'journey' },
  { kind: 'acquire', item: 'note' },
  { kind: 'acquire', item: 'torch' },
  { kind: 'acquire', item: 'torch' },
  { kind: 'equip', item: 'torch' },
  { kind: 'leave' },
];
