// The trees and understory of the baked World pack, as flat columns for drawing and picking.
// Read only: the pack is seeded planting, so a tree has no authored position to move yet.

import { ROW_WORDS, type WorldLayout } from '../world/layout.ts';
import type { XZ } from './features.ts';

/** The row groups the placement table writes, in order: distant trees, trees, small trees, understory, grass. */
export type Planting = 'far' | 'tree' | 'small' | 'understory';

export interface Plantings {
  count: number;
  x: Float32Array;
  z: Float32Array;
  /** Canopy radius in metres: the row's scale times a typical crown. */
  r: Float32Array;
  group: Uint8Array;
  species: Uint16Array;
  catalog: readonly string[];
  /** Row index of each planting in the pack. */
  row: Uint32Array;
}

const GROUPS: Planting[] = ['far', 'tree', 'small', 'understory'];

export function plantings(layout: Pick<WorldLayout, 'placements'>): Plantings {
  const { counts, rows, catalog } = layout.placements;
  const ends = [counts.far, counts.far + counts.trees, counts.far + counts.trees + counts.smallTrees, counts.far + counts.trees + counts.plants];
  const count = ends[3]!;
  const out: Plantings = { count, x: new Float32Array(count), z: new Float32Array(count), r: new Float32Array(count), group: new Uint8Array(count), species: new Uint16Array(count), catalog, row: new Uint32Array(count) };
  let group = 0;

  for (let i = 0; i < count; i++) {
    while (i >= ends[group]!) group++;
    const at = i * ROW_WORDS;
    out.x[i] = rows[at]!;
    out.z[i] = rows[at + 2]!;
    // Distant trees carry their own canopy width in the last word
    out.r[i] = group === 0 ? Math.max(1.5, rows[at + 13]! * rows[at + 3]! * 0.5) : group === 3 ? 0.4 * rows[at + 3]! : 2.5 * rows[at + 3]!;
    out.group[i] = group;
    out.species[i] = rows[at + 9]!;
    out.row[i] = i;
  }

  return out;
}

export const groupName = (p: Plantings, i: number) => GROUPS[p.group[i]!]!;

/** The layer a planting group belongs to: the understory has its own, the rest is canopy. */
export const plantingLayer = (group: number): 'canopy' | 'understory' => (group === 3 ? 'understory' : 'canopy');

/** Which planting stands nearest `at` within `reach` metres, or -1. A linear scan is fast enough for a click. */
export function nearestPlanting(p: Plantings, at: XZ, reach: number, wanted: (i: number) => boolean) {
  let best = -1, bestD = reach;

  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.x[i]! - at[0], p.z[i]! - at[1]);

    if (d < bestD && wanted(i)) {
      best = i;
      bestD = d;
    }
  }

  return best;
}
