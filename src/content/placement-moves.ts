// Where the map editor has moved the town's buildings. The layout still generates every house,
// the church, the mosque and the school where its rules put them; an entry here replaces one
// position and remembers where the rule had put it. The map (src/map/) writes this file, and
// tools/placement-edit.ts is the only other thing that does.

import moves from './placement-moves.json';

export interface Move { x: number; z: number; /** Where the layout rules put it before the move. */ from: [number, number] }

// SAFETY: the file is written only by the map's save endpoint, which validates every entry with edits.ts first.
export const MOVES = moves as Readonly<Record<string, Move>>;

/** `at` with its x and z replaced by the move saved for `id` in `moves`, if there is one. */
export function moved<T extends { x: number; z: number }>(moves: Readonly<Record<string, Move>>, id: string, at: T): T {
  const move = moves[id];

  return move ? { ...at, x: move.x, z: move.z } : at;
}

/** Where the layout rules put `at`, unless the map has moved it. */
export const placed = <T extends { x: number; z: number }>(id: string, at: T): T => moved(MOVES, id, at);
