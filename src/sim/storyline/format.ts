import type { Command } from '../model.ts';
import type { Fact as DepartureFact } from '../departure.ts';
import type { Who } from '../../content/npc-plans.ts';

type Published = DepartureFact | { kind: 'sit' | 'guardGone' | 'end' };

// Setup-only authoring vocabulary. Every helper returns plain data.
export type Field = 'age' | 'walkedHere' | 'along' | 'reading';

export type Condition = readonly [Field, '<' | '>=' | '>', number] | readonly ['seen', string];

export type Delivery = 'queue' | 'front' | 'caption' | 'interrupt' | 'finale';

export type Output =
  | { fact: string; publish?: Published }
  | { publish: Published }
  | { command: Command }
  | { line: string; text: string; delivery: Delivery };

export const line = (id: string, text: string, delivery: Delivery = 'queue'): Output =>
  ({ line: id, text, delivery });

export type Rule = { on: string; to: string; when?: readonly Condition[]; do?: readonly Output[] };

export type State = { name: string; enter?: readonly Output[]; rules?: readonly Rule[] };

export type Storyline = { id: string; order: number; initial: string; speaker?: { avatar: Who; plan: 'stay'; label: string }; states: readonly State[] };

export const on = (fact: string, to: string, when: readonly Condition[] = [], outputs: readonly Output[] = []): Rule =>
  ({ on: fact, to, when, do: outputs });

export const readSeconds = (text: string) => Math.max(6, 3 + text.split(/\s+/).length * 0.33);

export const readTicks = (text: string) => Math.ceil(30 * readSeconds(text));
