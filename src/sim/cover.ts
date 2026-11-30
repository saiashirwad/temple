// Places to hide from what hunts you, and places it won't follow: rocks and big trunks out in
// the forest, the machans' platforms, the shrines' lamps. Pure: built once from the planted world.
import { ROCKS, SHRINES } from '../world/trail/jungle.ts';
import { addMember, cellKey, findCell, groupCells } from '../world/cells.ts';
import { onMachan } from '../world/trail/machan.ts';

type V3 = [number, number, number];

/** Cover is only counted this far out of town. */
const FOREST_R = 90;

/** Cover cells are this many metres a side. */
const CELL = 6;


export interface Cover {
  /** Whether x, z is in cover a crouching person could hide in. */
  inCover(x: number, z: number): boolean;
  /** Whether x, z is up on a machan, for feet at height `foot`. */
  aloft(x: number, z: number, foot: number): boolean;
  /** Whether x, z is by a shrine's lamp. */
  atShrine(x: number, z: number): boolean;
}

export interface CoverData { cells: Int32Array; circles: Float64Array }

export function bakeCover(trees: readonly { at: V3; scale: number; trunk: number }[], plants: readonly { at: V3; scale: number }[]): CoverData {
  const groups = new Map<number, number[]>();
  const circles: number[] = [];

  const add = (x: number, z: number, r: number) => {
    addMember(groups, cellKey(Math.floor(x / CELL), Math.floor(z / CELL)), circles.length);
    circles.push(x, z, r);
  };

  for (const k of ROCKS) if (k.r > 0.45) add(k.x, k.z, k.r + 1.2);

  for (const t of trees) if (t.trunk > 0.14 && Math.hypot(t.at[0], t.at[2]) > FOREST_R) add(t.at[0], t.at[2], t.trunk * t.scale + 1.3);

  for (const pl of plants) if (pl.scale > 0.9 && Math.hypot(pl.at[0], pl.at[2]) > FOREST_R) add(pl.at[0], pl.at[2], 1.1);

  const { cells, members } = groupCells(groups);
  const sorted = new Float64Array(circles.length);
  members.forEach((offset, i) => sorted.set(circles.slice(offset, offset + 3), i * 3));

  return { cells, circles: sorted };
}

export function createCover({ cells, circles }: CoverData): Cover {
  return {
    inCover(x, z) {
      const cx = Math.floor(x / CELL);
      const cz = Math.floor(z / CELL);

      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const cell = findCell(cells, cellKey(cx + i, cz + j));

          if (cell < 0) continue;

          for (let n = cells[cell + 1] * 3; n < cells[cell + 2] * 3; n += 3)
            if (Math.hypot(x - circles[n], z - circles[n + 1]) < circles[n + 2]) return true;
        }

      return false;
    },
    aloft: (x, z, foot) => onMachan(x, z, foot) !== null,
    atShrine: (x, z) => SHRINES.some((sh) => Math.hypot(x - sh.x, z - sh.z) < 7),
  };
}
