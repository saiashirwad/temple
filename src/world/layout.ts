import type { Plan } from '../content/npc-plans.ts';
import type { Interest } from './trail/jungle.ts';
import { fetchPack, readPack } from './baked-pack.ts';
import type { CoverData } from '../sim/cover.ts';
import type { Solid } from '../math/solid.ts';

export const KERB_WORDS = 11;
export const CELL_SIZE = 12;

// xyz, scale, yaw quaternion y/w, tint RGB, specimen ID, stiffness, heading x/z, distant canopy width.
export const ROW_WORDS = 14;

interface PlacementCounts {
  far: number; trees: number; smallTrees: number; plants: number; grass: number;
}

export interface Placements {
  counts: PlacementCounts;
  catalog: string[];
  canopy: string[];
  ground: string[];
  rows: Float32Array;
  cells: Int32Array;
  members: Uint32Array;
  trunks: Uint32Array;
  radii: Float64Array;
  cover: CoverData;
}

/** The tree trunks a walker bumps into, as upright cylinders from just under the ground. */
export function trunkSolids({ trunks, radii, rows }: Pick<Placements, 'trunks' | 'radii' | 'rows'>): Extract<Solid, { kind: 'cyl' }>[] {
  return Array.from(trunks, (row, i) => {
    const r = row * ROW_WORDS;
    const base: [number, number, number] = [rows[r]!, rows[r + 1]! - 0.3, rows[r + 2]!];

    return { kind: 'cyl', c: base, r: radii[i]! * rows[r + 3]!, h: 3.2 };
  });
}

export interface LayoutDirectory extends Pick<Placements, 'counts' | 'catalog' | 'canopy' | 'ground'> {
  width: number; height: number; kerbs: number; cells: number; trunks: number;
  coverCells: number; circles: number; grassBytes: number;
  plans: Plan[]; lineup: Plan[]; interests: Interest[]; lineupInterests: Interest[];
}

export function decodeWorldLayout(buffer: ArrayBuffer): WorldLayout {
  const { directory, take, finish } = readPack<LayoutDirectory>(buffer, 6);
  const { counts, catalog, canopy, ground, width, height, plans, lineup, interests, lineupInterests } = directory;
  const count = counts.far + counts.trees + counts.plants + counts.grass;
  const rows = take(Float32Array, count * ROW_WORDS);
  const cells = take(Int32Array, directory.cells), members = take(Uint32Array, count);
  const trunks = take(Uint32Array, directory.trunks);
  const coverCells = take(Int32Array, directory.coverCells);
  const kerbs = take(Float32Array, directory.kerbs);
  const pixels = take(Uint8Array, width * height * 4);
  const radii = take(Float64Array, directory.trunks);
  const circles = take(Float64Array, directory.circles * 3);
  const grassField = take(Uint8Array, directory.grassBytes);
  finish();

  return { plans, lineup, interests, lineupInterests, grassField, kerbs, land: { width, height, pixels },
    placements: { counts, catalog, canopy, ground, rows, cells, members, trunks, radii, cover: { cells: coverCells, circles } } };
}

export interface WorldLayout extends Pick<LayoutDirectory, 'plans' | 'lineup' | 'interests' | 'lineupInterests'> {
  grassField: Uint8Array; placements: Placements; kerbs: Float32Array; land: { width: number; height: number; pixels: Uint8Array };
}

export async function loadWorldLayout(url: string) {
  return decodeWorldLayout(await fetchPack(url));
}
