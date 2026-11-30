// Bakes the trail map (src/world/trail/trail.ts) to public/tex/trail.png, so loading needn't work it out.
// Run after tools/trail/make.ts:   npx tsx tools/trail/map.ts
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { buildGrounds } from '../../src/world/town/grounds.ts';
import { buildVillage } from '../../src/world/town/village.ts';
import { plantAll } from '../../src/world/vegetation/planting.ts';
import { TRAIL_MAP, trailMap } from '../../src/world/trail/trail.ts';
import { BROOK_HALF, brookDistance, CROSSING, crossingDistance } from '../../src/world/trail/jungle.ts';

const { nx, nz } = TRAIL_MAP;
const c = createCanvas(nx, nz);
const g = c.getContext('2d');
const img = g.createImageData(nx, nz);
const px = trailMap();

// Blue: the bare wet earth along the brooks and where the elephants trampled across
const { lo, res } = TRAIL_MAP;

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));

  return t * t * (3 - 2 * t);
};

// Project tree crowns once, using the same World placements as the game.
const village = buildVillage();
const planted = plantAll(village.homes, buildGrounds().gaps, village.tulsi);
const cover = new Uint8Array(nx * nz);

for (const tree of [...planted.trees, ...planted.far]) {
  const radius = tree.scale * ('kind' in tree && tree.kind === 'areca' ? 2.5 : 4.8);
  const cx = (tree.at[0] - lo[0]) / res - 0.5, cz = (tree.at[2] - lo[1]) / res - 0.5;
  const reach = radius / res;

  for (let z = Math.max(0, Math.ceil(cz - reach)); z <= Math.min(nz - 1, cz + reach); z++) {
    for (let x = Math.max(0, Math.ceil(cx - reach)); x <= Math.min(nx - 1, cx + reach); x++) {
      const crown = 1 - ss(0.15, 1, ((x - cx) ** 2 + (z - cz) ** 2) / (reach * reach));
      const i = z * nx + x;
      cover[i] = Math.max(cover[i], Math.round(15 * crown));
    }
  }
}

for (let j = 0; j < nz; j++) {
  const z = lo[1] + (j + 0.5) * res;

  for (let i = 0; i < nx; i++) {
    const x = lo[0] + (i + 0.5) * res;
    const k = (j * nx + i) * 4;
    const wet = 1 - ss(BROOK_HALF, BROOK_HALF + 1.8, brookDistance(x, z));
    const trodden = (1 - ss(CROSSING.half - 0.5, CROSSING.half + 0.7, crossingDistance(x, z))) * 0.8;
    px[k + 1] = Math.round(px[k + 1] * (0.48 + 0.52 * cover[j * nx + i] / 15));
    px[k + 2] = Math.round(Math.max(wet, trodden) * 255);
    px[k + 3] = 255;
  }
}

img.data.set(px);

g.putImageData(img, 0, 0);

writeFileSync(new URL('../../public/tex/trail.png', import.meta.url).pathname, c.toBuffer('image/png'));

console.log('trail map', nx, 'x', nz);
