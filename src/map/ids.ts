// What a selection is called. A feature's id comes from features.ts; the three other kinds of
// thing you can select are named here, by what they are and never by where the map happens to
// hold them. Each id is meant to be pasted into a message to an agent, so each one says how it
// is found: docs/map.md has the grammar and `npm run map:id` resolves it.

import type { XZ } from './features.ts';

/** One thing the person has selected. */
export type Selection =
  | { kind: 'feature'; id: string }
  /** A tree or plant of the baked World, by its row in the placement table. */
  | { kind: 'planting'; index: number }
  /** A bare spot of ground. */
  | { kind: 'ground'; at: XZ }
  /** A rectangle of ground, metres: x0, z0, x1, z1 (x0 < x1, z0 < z1). */
  | { kind: 'region'; box: [number, number, number, number] };

const m = (n: number) => String(Math.round(n * 10) / 10);

export function selectionId(s: Selection): string {
  switch (s.kind) {
    case 'feature': return s.id;
    case 'planting': return 'planting:' + s.index;
    case 'ground': return `point:${m(s.at[0])},${m(s.at[1])}`;
    case 'region': return `region:${s.box.map(m).join(',')}`;
  }
}

/** Two selections are the same thing when their ids are. */
export const sameSelection = (a: Selection, b: Selection) => selectionId(a) === selectionId(b);

/** The selections of `next` added to `now`, each once. */
export function union(now: readonly Selection[], next: readonly Selection[]): Selection[] {
  const out = [...now];

  for (const s of next) if (!out.some(o => sameSelection(o, s))) out.push(s);

  return out;
}

/** `now` with `s` taken out if it is there, put in if it is not. */
export function toggled(now: readonly Selection[], s: Selection): Selection[] {
  return now.some(o => sameSelection(o, s)) ? now.filter(o => !sameSelection(o, s)) : [...now, s];
}

/** The ids in a pasted message, in order: every line of the copy text starts `- <id> | `. */
export function idsIn(text: string): string[] {
  return [...text.matchAll(/^- (\S+) \|/gm)].map(match => match[1]!);
}
