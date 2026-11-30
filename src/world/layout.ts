import type { Plan } from '../content/npc-plans.ts';
import type { Interest } from './trail/jungle.ts';
import { fetchPack, readPack } from './pack.ts';
import type { CoverData } from '../sim/cover.ts';

export const KERB_WORDS = 11;
export const CELL_SIZE = 24;

// xyz, scale, yaw quaternion y/w, tint RGB, specimen ID, stiffness, heading x/z, distant card sample.
export const ROW_WORDS = 14;

export interface PlacementCounts {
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

export interface LayoutDirectory extends Pick<Placements, 'counts' | 'catalog' | 'canopy' | 'ground'> {
  width: number; height: number; kerbs: number; cells: number; trunks: number;
  coverCells: number; circles: number;
  plans: Plan[]; lineup: Plan[]; interests: Interest[]; lineupInterests: Interest[];
}

export function decodeWorldLayout(buffer: ArrayBuffer): WorldLayout {
  const { directory, take, finish } = readPack<LayoutDirectory>(buffer, 3);
  const { counts, catalog, canopy, ground, width, height, plans, lineup, interests, lineupInterests } = directory;
  const count = counts.far + counts.trees + counts.plants + counts.grass;
  const rows = take(Float32Array, count * ROW_WORDS);
  const cells = take(Int32Array, directory.cells), members = take(Uint32Array, count);
  const trunks = take(Uint32Array, directory.trunks);
  const coverCells = take(Int32Array, directory.coverCells);
  const kerbs = take(Float32Array, directory.kerbs);
  const pixels = take(Uint8Array, width * height * 4, 1);
  // Double-precision queries use their own aligned payload.
  const doubles = take(Uint8Array, (directory.trunks + directory.circles * 3) * 8, 1).slice();
  const radii = new Float64Array(doubles.buffer, 0, directory.trunks);
  const circles = new Float64Array(doubles.buffer, radii.byteLength);
  finish();

  return { plans, lineup, interests, lineupInterests, kerbs, land: { width, height, pixels },
    placements: { counts, catalog, canopy, ground, rows, cells, members, trunks, radii, cover: { cells: coverCells, circles } } };
}

export interface WorldLayout extends Pick<LayoutDirectory, 'plans' | 'lineup' | 'interests' | 'lineupInterests'> {
  placements: Placements; kerbs: Float32Array; land: { width: number; height: number; pixels: Uint8Array };
}

export async function loadWorldLayout(url: string) {
  return decodeWorldLayout(await fetchPack(url));
}
