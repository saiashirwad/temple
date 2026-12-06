// What the map saves, and how a save changes the content files. Pure text and JSON in, text and
// JSON out, so the dev server's save endpoint, the tests and the map's own checks all run the same
// code. A viewpoint is a literal in src/content/viewpoints.ts, so its two numbers are replaced in
// place; a building's move is an entry in src/content/placement-moves.json.

import { z } from 'zod';
import type { Move } from '../content/placement-moves.ts';

const xz = z.tuple([z.number().finite(), z.number().finite()]);

/** Each edit carries where the thing was when the map loaded, so a save never overwrites a change made since. */
export const placementEdit = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('viewpoint'), key: z.string().min(1), from: xz, to: xz }),
  z.object({ kind: z.literal('move'), id: z.string().regex(/^[a-z]+(:\d+)?$/), from: xz, to: xz }),
  z.object({ kind: z.literal('reset'), id: z.string().regex(/^[a-z]+(:\d+)?$/) }),
]);

export type PlacementEdit = z.infer<typeof placementEdit>;

export const placementEdits = z.array(placementEdit).min(1).max(64);

const NUMBER = String.raw`(-?\d+(?:\.\d+)?)`;

/** The line that defines viewpoint `key`: `key: { shot: …, at: [x, z, …] }`, with the key bare or quoted. */
function viewpointLine(source: string, key: string) {
  const name = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const line = new RegExp(String.raw`^(\s*(?:'${name}'|${name}):\s*\{[^\n]*?\bat:\s*\[\s*)${NUMBER}(\s*,\s*)${NUMBER}`, 'm');

  return { line, match: line.exec(source) };
}

/** Where viewpoint `key` stands in the source, or null when its position is computed and not a literal. */
export function viewpointPosition(source: string, key: string): [number, number] | null {
  const { match } = viewpointLine(source, key);

  return match ? [Number(match[2]), Number(match[4])] : null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** `source` with viewpoint `key` standing at `to` (to the centimetre); throws if it is not at `from` or is not a literal. */
export function moveViewpoint(source: string, key: string, from: readonly [number, number], to: readonly [number, number]) {
  const { line, match } = viewpointLine(source, key);

  if (!match) throw new Error(`Viewpoint ${key} has no literal position to change.`);

  if (Math.abs(Number(match[2]) - from[0]) > 0.005 || Math.abs(Number(match[4]) - from[1]) > 0.005)
    throw new Error(`Viewpoint ${key} changed on disk. Reload the map before saving.`);

  return source.replace(line, (_all, head: string, _x: string, gap: string) => `${head}${round(to[0])}${gap}${round(to[1])}`);
}

/** The moves file after `edit`. A move keeps the position the layout rules gave, from the first move on. */
export function applyMove(moves: Record<string, Move>, edit: Extract<PlacementEdit, { kind: 'move' | 'reset' }>) {
  const next = { ...moves };

  if (edit.kind === 'reset') {
    delete next[edit.id];

    return next;
  }

  const now = moves[edit.id];

  if (now && (Math.abs(now.x - edit.from[0]) > 0.005 || Math.abs(now.z - edit.from[1]) > 0.005))
    throw new Error(`${edit.id} changed on disk. Reload the map before saving.`);

  next[edit.id] = { x: round(edit.to[0]), z: round(edit.to[1]), from: now?.from ?? [round(edit.from[0]), round(edit.from[1])] };

  return next;
}

/** Both content files after every edit, in order. */
export function applyPlacementEdits(files: { viewpoints: string; moves: Record<string, Move> }, edits: readonly PlacementEdit[]) {
  let { viewpoints, moves } = files;

  for (const edit of edits) {
    if (edit.kind === 'viewpoint') viewpoints = moveViewpoint(viewpoints, edit.key, edit.from, edit.to);
    else moves = applyMove(moves, edit);
  }

  return { viewpoints, moves };
}
