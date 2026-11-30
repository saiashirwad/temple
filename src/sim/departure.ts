import { program, initialStory, type Story } from './story.ts';
import type { Fact as GameFact } from './model.ts';

/** The workbench projects these typed Facts from the same Storylines as the game. */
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

export function requestDeparture(story: Story, command: Command, facts: GameFact[]) {
  switch (command.kind) {
    case 'acquire': program.dispatch(story, take[command.item], facts); break;
    case 'ask': program.dispatch(story, ask, facts); break;
    case 'equip': program.dispatch(story, equip, facts); break;
    case 'leave': program.dispatch(story, leave, facts); break;
    case 'wait': break;
  }
}

export function departureTick(before: State, command: Command, reported: readonly GameFact[]): Tick {
  const state = { ...before, tick: before.tick + 1, inventory: [...before.inventory] };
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

  return { tick: state.tick, command, facts, state };
}

export function replayDeparture(commands: readonly Command[]): Tick[] {
  const story = initialStory();
  let state = initialDeparture();

  return commands.map(command => {
    const facts: GameFact[] = [];
    story.tick++;
    requestDeparture(story, command, facts);
    program.tick(story, false, facts);
    const tick = departureTick(state, command, facts);
    state = tick.state;

    return tick;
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
