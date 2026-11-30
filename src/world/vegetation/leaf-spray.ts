import type { images } from '@typegpu/kit';
import { treeForms, type TreeSpecies } from '../../content/trees.ts';
import { rng } from '../../render/geo.ts';

export const SPRAY = 64;
export const speciesOrder = Object.keys(treeForms).filter((key): key is TreeSpecies => Object.hasOwn(treeForms, key));
const cache = new Map<TreeSpecies, images.DecodedImage>();

/** Paint a shoot in UV space. The pointed blades taper at each end, fold
 * either side of their midrib, and overlap the petiole at their base. */
export function leafSpray(species: TreeSpecies) {
  const cached = cache.get(species);

  if (cached) return cached;
  const form = treeForms[species];
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const image = { width: size, height: size, pixels };
  cache.set(species, image);

  if (form.blade[0] === 0) return image;
  const r = rng(921 + speciesOrder.indexOf(species));
  const stemX = (y: number) => 0.5 + 0.045 * Math.sin(3.7 * y);

  function paint(x: number, y: number, light: number, warm: number, alpha: number) {
    const i = 4 * (y * size + x);
    pixels[i] = Math.min(255, light * warm);
    pixels[i + 1] = light;
    pixels[i + 2] = light * (1.03 - warm * 0.13);
    pixels[i + 3] = Math.max(pixels[i + 3]!, Math.round(255 * alpha));
  }

  for (let y = 2; y < size - 2; y++) paint(Math.floor(size * stemX(y / size)), y, 174, 1.12, 1);

  for (let j = 0; j <= 2 * form.pairs; j++) {
    const v = 0.98 - j / (2 * form.pairs) * 0.8;
    const side = j % 2 ? 1 : -1;
    const dx = side * (0.33 + 0.08 * r()) * (0.52 + v * 0.48);
    const dy = -Math.min(0.24, v - 0.015) * (0.84 + r() * 0.16);
    const width = Math.min(0.48 / form.pairs, Math.abs(dx) * form.blade[1] / form.blade[0] * 0.47);
    const brightness = 175 + 50 * r();

    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - stemX(v), w = (y + 0.5) / size - v;
      const t = (u * dx + w * dy) / (dx * dx + dy * dy);

      if (t <= 0 || t >= 1) continue;
      const cross = (w * dx - u * dy) / Math.hypot(dx, dy);
      const rib = cross - Math.sin(t * Math.PI) * 0.026;
      const radius = width * Math.pow(Math.sin(Math.PI * t ** 0.87), 0.8);
      const alpha = Math.min(1, (radius - Math.abs(rib)) * size + 0.5);

      if (alpha <= 0) continue;
      const vein = 1 - Math.min(1, Math.abs(Math.sin(30 * t - Math.abs(rib) * 60)) * 7);
      const light = brightness + (rib > 0 ? 9 : -12) + vein * 12 + 18 * Math.max(0, 1 - Math.abs(rib) * size);
      paint(x, y, light, 0.98 + t * 0.06, alpha);
    }
  }

  return image;
}
