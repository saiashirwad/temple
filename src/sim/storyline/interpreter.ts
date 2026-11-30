import type { Command, Fact } from '../model.ts';
import { readSeconds, readTicks, type Delivery, type Condition, type Output, type Storyline } from './format.ts';

type Effect = { command: Command } | { fact: number; publish?: Fact } | { delivery: Delivery; line: number };

type Check = readonly ['seen', number] | Exclude<Condition, readonly ['seen', string]>;

type Edge = { fact: number; target: number; when: Check[]; effects: Effect[] };

export function compile(definitions: readonly Storyline[], inputs: readonly string[]) {
  const stories = [...definitions].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  const names = [...inputs];
  const producer = new Map<string, number>(inputs.map(name => [name, -1]));
  const lines: { shown: Fact; caption: string; interrupt: Fact; ticks: number }[] = [];
  const lineIds = new Map<string, number>();
  const starts: number[] = [];
  const labels: string[] = [];
  const edges: Edge[] = [];
  const initial: number[] = [];

  function outputs(actions: readonly Output[], owner: number): Effect[] {
    return actions.map(action => {
      if ('line' in action) {
        let id = lineIds.get(action.line);

        if (id === undefined) {
          id = lines.length;
          lineIds.set(action.line, id);
          const ticks = readTicks(action.text);
          lines.push({ shown: { kind: 'tell', text: action.text, seconds: readSeconds(action.text) },
            caption: action.text, interrupt: { kind: 'tell', text: action.text, seconds: 8 }, ticks });
        } else if (lines[id]!.caption !== action.text) throw Error('Conflicting text for ' + action.line);

        return { delivery: action.delivery, line: id };
      }

      if ('command' in action) return action;
      const name = 'fact' in action ? action.fact : action.publish.kind;

      if (!producer.has(name)) {
        producer.set(name, owner);
        names.push(name);
      } else if (producer.get(name) !== owner) throw Error('Multiple writers for ' + name);

      return { fact: names.indexOf(name), publish: action.publish };
    });
  }

  if (new Set(stories.map(s => s.id)).size !== stories.length) throw Error('Duplicate Storyline ID');

  for (const [owner, story] of stories.entries()) {
    const base = labels.length;
    const local = story.states.map(s => s.name);

    if (new Set(local).size !== local.length) throw Error('Duplicate state in ' + story.id);

    const stateId = (name: string) => {
      const index = local.indexOf(name);

      if (index < 0) throw Error(story.id + ' has no state ' + name);

      return base + index;
    };

    const incoming = (name: string) => {
      const writer = producer.get(name);

      if (writer === undefined || writer >= owner) throw Error(story.id + ' needs an earlier producer of ' + name);

      return names.indexOf(name);
    };

    initial.push(stateId(story.initial));

    if (story.states[local.indexOf(story.initial)]!.enter?.length) throw Error('Initial state must be silent: ' + story.id);

    for (const state of story.states) {
      starts.push(edges.length);
      labels.push(story.id + '/' + state.name);

      for (const rule of state.rules ?? []) {
        const target = stateId(rule.to);
        const enter = story.states[target - base]!.enter ?? [];

        const when = (rule.when ?? []).map((guard): Check =>
          guard[0] === 'seen' ? ['seen', incoming(guard[1])] : guard);

        edges.push({ fact: incoming(rule.on), target, when, effects: outputs([...(rule.do ?? []), ...enter], owner) });
      }
    }
  }

  starts.push(edges.length);
  const present = new Uint8Array(names.length);
  const clock = names.indexOf('clock');

  if (clock < 0) throw Error('Missing clock input');

  function initialModel() {
    const deferred: Command[] = [];

    return {
      tick: 0, walked: 0, along: 0, reading: 0,
      active: [...initial], entered: initial.map(() => 0), enteredWalk: initial.map(() => 0),
      seen: names.map(() => false), queuedOnce: lines.map(() => false),
      queue: lines.map(() => 0), head: 0, count: 0, nextLine: 0, until: 0,
      finale: 0, caption: '', deferred,
    };
  }

  type Story = ReturnType<typeof initialModel>;

  function publish(model: Story, id: number) {
    present[id] = 1;
    model.seen[id] = true;
  }

  function matches(model: Story, conditions: readonly Check[], slot: number) {
    for (let i = 0; i < conditions.length; i++) {
      const guard = conditions[i]!;
      const field = guard[0];

      if (field === 'seen') {
        if (!model.seen[guard[1]]) return false;
        continue;
      }

      let value: number;

      if (field === 'age') value = model.tick - model.entered[slot]!;
      else if (field === 'walkedHere') value = model.walked - model.enteredWalk[slot]!;
      else value = model[field];
      const op = guard[1];
      const limit = guard[2];

      if (op === '<' && value >= limit || op === '>=' && value < limit || op === '>' && value <= limit) return false;
    }

    return true;
  }

  function apply(model: Story, facts: Fact[], effect: Effect) {
    if ('command' in effect) {
      model.deferred.push(effect.command);

      return;
    }

    if ('fact' in effect) {
      publish(model, effect.fact);

      if (effect.publish) facts.push(effect.publish);

      return;
    }

    const id = effect.line;
    const line = lines[id]!;
    const delivery = effect.delivery;

    if (delivery === 'queue' || delivery === 'front') {
      if (model.queuedOnce[id] || model.finale) return;
      model.queuedOnce[id] = true;

      if (delivery === 'front') model.head = (model.head + lines.length - 1) % lines.length;
      const offset = delivery === 'front' ? 0 : model.count;
      model.queue[(model.head + offset) % lines.length] = id;
      model.count++;

      return;
    }

    if (delivery === 'finale') {
      model.count = 0;
      model.finale++;
    }

    if (delivery === 'caption') {
      model.caption = line.caption;

      return;
    }

    if (delivery === 'interrupt') {
      model.nextLine = model.tick + 240 + 105;
      model.until = model.tick + 240;
      facts.push(line.interrupt);
    } else facts.push(line.shown);
  }

  function dispatch(model: Story, input: number, facts: Fact[]) {
    present.fill(0);
    publish(model, input);

    for (let slot = 0; slot < model.active.length; slot++) {
      const state = model.active[slot]!;

      for (let r = starts[state]!; r < starts[state + 1]!; r++) {
        const edge = edges[r]!;

        if (!present[edge.fact] || !matches(model, edge.when, slot)) continue;
        model.active[slot] = edge.target;
        model.entered[slot] = model.tick;
        model.enteredWalk[slot] = model.walked;

        for (let e = 0; e < edge.effects.length; e++) apply(model, facts, edge.effects[e]!);
        break;
      }
    }
  }

  return {
    initialModel, dispatch,
    cursor(story: string, state: string) {
      const slot = stories.findIndex(s => s.id === story);
      const id = labels.indexOf(story + '/' + state);

      if (slot < 0 || id < 0) throw Error('Unknown state ' + story + '/' + state);

      return (model: Story) => model.active[slot] === id ? model.entered[slot]! : -1;
    },
    input(name: string) {
      if (!inputs.includes(name)) throw Error('Unknown external Fact ' + name);

      return names.indexOf(name);
    },
    // An interaction can preview its caption without advancing a cursor.
    caption(model: Story, slot: number, input: number) {
      const state = model.active[slot]!;

      for (let r = starts[state]!; r < starts[state + 1]!; r++) {
        const edge = edges[r]!;

        if (edge.fact !== input || !matches(model, edge.when, slot)) continue;

        for (let i = 0; i < edge.effects.length; i++) {
          const effect = edge.effects[i]!;

          if ('delivery' in effect && effect.delivery === 'caption') return lines[effect.line]!.caption;
        }

        break;
      }

      return null;
    },
    slot(id: string) { return stories.findIndex(s => s.id === id); },
    tick(model: Story, busy: boolean, facts: Fact[]) {
      dispatch(model, clock, facts);

      if (model.finale || busy || model.reading || !model.count || model.tick < model.nextLine) return;
      const line = lines[model.queue[model.head]!]!;
      model.head = (model.head + 1) % lines.length;
      model.count--;
      model.until = model.tick + line.ticks;
      model.nextLine = model.until + 105;
      facts.push(line.shown);
    },
  };
}
