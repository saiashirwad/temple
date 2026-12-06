// The ground under the map: a hill-shaded raster of the same heightAt() the game stands on, with
// the river, the pond and the paddy tinted in. Drawn once into an offscreen canvas.

import { heightAt, pondQ } from '../world/terrain.ts';
import { inRiver } from '../world/trail/river.ts';
import { inPaddy } from '../world/town/town.ts';
import { BOUNDS } from './features.ts';

/** Metres per raster cell. Roads and trails are drawn as vectors on top, so this can stay coarse. */
export const CELL = 3;

export interface Terrain {
  canvas: HTMLCanvasElement;
  /** Metres of ground height at the raster's lowest and highest cell. */
  low: number;
  high: number;
}

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);

const LOW = [38, 52, 44], HIGH = [112, 118, 96], WATER = [30, 62, 84], PADDY = [74, 92, 52];

export function renderTerrain(): Terrain {
  const w = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL), h = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
  const heights = new Float32Array((w + 2) * (h + 2));
  let low = Infinity, high = -Infinity;

  for (let j = -1; j <= h; j++) {
    for (let i = -1; i <= w; i++) {
      const y = heightAt(BOUNDS.x0 + (i + 0.5) * CELL, BOUNDS.z0 + (j + 0.5) * CELL);
      heights[(j + 1) * (w + 2) + i + 1] = y;

      if (i >= 0 && j >= 0 && i < w && j < h) {
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  const at = (i: number, j: number) => heights[(j + 1) * (w + 2) + i + 1]!;

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = BOUNDS.x0 + (i + 0.5) * CELL, z = BOUNDS.z0 + (j + 0.5) * CELL;
      const y = at(i, j);
      // Light from the north-west (up and left on the north-up map)
      const shade = Math.min(1.25, Math.max(0.75, 1 + ((at(i + 1, j) - at(i - 1, j)) * 0.5 + (at(i, j + 1) - at(i, j - 1)) * 0.5) / (2 * CELL) * 0.7));
      let base = mix(LOW, HIGH, Math.min(1, Math.max(0, (y - low) / (high - low))));

      if (inPaddy(x, z)) base = mix(base, PADDY, 0.7);

      if (inRiver(x, z) || pondQ(x, z) < 1) base = WATER;
      const o = (j * w + i) * 4;
      image.data[o] = base[0]! * shade;
      image.data[o + 1] = base[1]! * shade;
      image.data[o + 2] = base[2]! * shade;
      image.data[o + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);

  return { canvas, low, high };
}
