// The forest as density, not dots: every tree's crown drawn as a soft translucent disc into an
// offscreen canvas, so where crowns overlap the forest is darker and denser, and clearings, the
// town and the paddy read as gaps. One raster per layer, built once from the baked placements.

import { BOUNDS } from './features.ts';
import { PALETTE } from './palette.ts';
import type { Plantings } from './trees.ts';

/** Metres per pixel of the density raster. */
export const GRAIN = 1.5;

type Colour = readonly number[];

function raster(p: Plantings, wanted: (group: number) => boolean, colour: Colour, alpha: number, floor: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / GRAIN);
  canvas.height = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / GRAIN);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgba(${colour.join(',')},${alpha})`;

  for (let i = 0; i < p.count; i++) {
    if (!wanted(p.group[i]!)) continue;
    const x = (p.x[i]! - BOUNDS.x0) / GRAIN, z = (p.z[i]! - BOUNDS.z0) / GRAIN, r = Math.max(floor, p.r[i]! / GRAIN);
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blurred once over the whole raster: a filter on every disc would cost minutes
  const soft = document.createElement('canvas');
  soft.width = canvas.width;
  soft.height = canvas.height;
  const out = soft.getContext('2d')!;
  out.filter = 'blur(0.8px)';
  out.drawImage(canvas, 0, 0);

  return soft;
}

/** The distant forest and the trees near the path: the layer that makes the valley read as forest. */
export const canopyRaster = (p: Plantings) => raster(p, group => group !== 3, PALETTE.canopy, 0.5, 1.2);

/** Ferns, shrubs and seedlings. Fainter, since there are tens of thousands. */
export const understoryRaster = (p: Plantings) => raster(p, group => group === 3, PALETTE.understory, 0.1, 0.7);
