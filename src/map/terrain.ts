// The ground under the map, from the same heightAt() the game stands on: a faint hill-shaded
// raster, and contour lines (every 10 m, every fifth heavier) as vectors so they stay sharp at any
// zoom. Built once; the raster is a canvas, the contours are Path2Ds in world metres.

import { heightAt } from '../world/terrain.ts';
import { BOUNDS } from './features.ts';
import { PALETTE } from './palette.ts';

/** Metres between height samples. Roads, water and buildings are vectors on top, so this can stay coarse. */
export const CELL = 3;

export const CONTOUR_STEP = 10;

export interface Terrain {
  relief: HTMLCanvasElement;
  minor: Path2D;
  index: Path2D;
  low: number;
  high: number;
}

const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);

/** For each marching-squares case, the pairs of cell edges (0 top, 1 right, 2 bottom, 3 left) a contour joins. */
const SEGMENTS: readonly (readonly [number, number][])[] = [
  [], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]],
  [[2, 3]], [[0, 2]], [[0, 1], [2, 3]], [[1, 2]], [[3, 1]], [[0, 1]], [[3, 0]], [],
];

export function renderTerrain(): Terrain {
  const w = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL), h = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
  const heights = new Float32Array((w + 1) * (h + 1));
  let low = Infinity, high = -Infinity;

  for (let j = 0; j <= h; j++) {
    for (let i = 0; i <= w; i++) {
      const y = heightAt(BOUNDS.x0 + i * CELL, BOUNDS.z0 + j * CELL);
      heights[j * (w + 1) + i] = y;
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
  }

  const at = (i: number, j: number) => heights[Math.min(h, Math.max(0, j)) * (w + 1) + Math.min(w, Math.max(0, i))]!;
  const relief = document.createElement('canvas');
  relief.width = w;
  relief.height = h;
  const ctx = relief.getContext('2d')!;
  const image = ctx.createImageData(w, h);

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      // Light from the north-west, kept gentle: the relief is a backdrop for the places
      const slope = ((at(i + 1, j) - at(i, j)) + (at(i + 1, j + 1) - at(i, j + 1)) + (at(i, j + 1) - at(i, j)) + (at(i + 1, j + 1) - at(i + 1, j))) / (4 * CELL);
      const shade = Math.min(1.12, Math.max(0.9, 1 + slope * 0.2));
      const base = mix(PALETTE.reliefLow, PALETTE.reliefHigh, Math.min(1, Math.max(0, ((at(i, j) + at(i + 1, j + 1)) / 2 - low) / (high - low))));
      const o = (j * w + i) * 4;
      image.data[o] = base[0]! * shade;
      image.data[o + 1] = base[1]! * shade;
      image.data[o + 2] = base[2]! * shade;
      image.data[o + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);

  const minor = new Path2D(), index = new Path2D();

  for (let level = Math.ceil(low / CONTOUR_STEP) * CONTOUR_STEP; level <= high; level += CONTOUR_STEP) {
    const path = Math.round(level / CONTOUR_STEP) % 5 === 0 ? index : minor;

    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
        const code = (a >= level ? 1 : 0) | (b >= level ? 2 : 0) | (c >= level ? 4 : 0) | (d >= level ? 8 : 0);

        if (code === 0 || code === 15) continue;
        const x = BOUNDS.x0 + i * CELL, z = BOUNDS.z0 + j * CELL;

        const edge = (e: number): [number, number] => {
          if (e === 0) return [x + CELL * (level - a) / (b - a), z];

          if (e === 1) return [x + CELL, z + CELL * (level - b) / (c - b)];

          if (e === 2) return [x + CELL * (level - d) / (c - d), z + CELL];

          return [x, z + CELL * (level - a) / (d - a)];
        };

        for (const [from, to] of SEGMENTS[code]!) {
          const p = edge(from), q = edge(to);
          path.moveTo(p[0], p[1]);
          path.lineTo(q[0], q[1]);
        }
      }
    }
  }

  return { relief, minor, index, low, high };
}
