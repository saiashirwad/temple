import { barkTraits, type TreeSpecies } from '../../content/trees.ts';
import { rng } from '../../math/random.ts';
import { speciesOrder } from './leaf-spray.ts';

const cache = new Map<TreeSpecies, ReturnType<typeof paintBark>>();
const size = 128;

/** Wrapped cellular ridges follow the branch UVs. Alpha stores relief for the torch. */
function paintBark(species: TreeSpecies) {
  const [columns, rows, relief] = barkTraits[species];
  const random = rng(2761 + speciesOrder.indexOf(species));
  const cols = Math.max(columns, 1);
  const sites = Array.from({ length: cols * rows }, () => [random(), random()]);
  const phase = random() * Math.PI * 2;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const tau = Math.PI * 2;

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const grain = random();
    const warp = Math.sin(v * tau + phase) + .32 * Math.sin(v * tau * 5 + u * tau);
    const ripple = .11 * Math.sin(tau * (v * 11 + u * 3)) + .045 * Math.sin(tau * (v * 23 - u * 2));
    const px = u * cols + .36 * warp + ripple;
    const py = v * rows + .15 * Math.sin(tau * u + phase) + .08 * Math.sin(tau * (u*7 + v*2));
    let first = Infinity, second = Infinity;

    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(px) + i, cy = Math.floor(py) + j;
      const seed = sites[((cy % rows + rows) % rows) * cols + (cx % cols + cols) % cols]!;
      const d = (cx + seed[0]! - px) ** 2 + (cy + seed[1]! - py) ** 2;

      if (d < first) { second = first; first = d; }
      else second = Math.min(second, d);
    }

    const edge = Math.min(1, (Math.sqrt(second) - Math.sqrt(first)) * 5);
    const scar = Math.abs(Math.sin(py * Math.PI + .15 * Math.sin(tau * u * 3)));
    const flake = Math.min(1, edge * (1.15 + .35 * Math.sin(tau * (u*9 + v*3))));
    const ridge = columns ? flake : Math.min(1, scar * 4);
    const fibre = Math.sin(tau * (u * 37 + warp * .8)) * .5 + .5;
    const height = .18 + relief * (.53 * ridge + .14 * fibre) + grain * .07;
    const colony = Math.sin(tau * (u * 2 + v) + phase) * .45 + Math.cos(tau * (u - v * 3)) * .33 + grain * .22;
    const crust = Math.max(0, colony - .48);
    const tone = 198 + (ridge - .67) * relief * 115 + (fibre - .5) * 19 + (grain - .5) * 27;
    const at = (y * size + x) * 4;
    pixels[at] = tone + crust * 47;
    pixels[at + 1] = tone + crust * 66;
    pixels[at + 2] = tone - (1 - ridge) * 9 + crust * 21;
    pixels[at + 3] = height * 255;
  }

  return { width: size, height: size, pixels: new Uint8Array(pixels.buffer) };
}

export function barkTile(species: TreeSpecies) {
  const cached = cache.get(species);

  if (cached) return cached;
  const image = paintBark(species);
  cache.set(species, image);

  return image;
}
