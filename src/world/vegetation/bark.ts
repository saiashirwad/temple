import { barkTraits, type TreeSpecies } from '../../content/trees.ts';
import { rng } from '../../math/random.ts';
import { speciesOrder } from './leaf-spray.ts';

const cache = new Map<TreeSpecies, ReturnType<typeof paintBark>>();
export const BARK_SIZE = 128;
const size = BARK_SIZE;

/** The baked scan tiles (tools/tex/bark-photos.ts), read by the specimen bake from the repo root. */
export const BARK_TILES_FILE = 'tools/tex/bark-tiles.bin';

type PhotoTile = { pixels: Uint8Array<ArrayBuffer>; metres: number };

const photos = new Map<TreeSpecies, PhotoTile>();

/** Use these scan tiles in place of the painted ones (the specimen bake calls this first). */
export function setBarkPhotos(tiles: Map<TreeSpecies, PhotoTile>) {
  photos.clear();
  cache.clear();

  for (const [k, v] of tiles) photos.set(k, v);
}

/** Metres of stem one bark tile spans, round and along: the scan's, or the painted tile's 0.75. */
export const barkMetres = (species: TreeSpecies) => photos.get(species)?.metres ?? 0.75;

/** count, then per tile: name length, name, metres (f32), BARK_SIZE² RGBA. */
export function encodeBarkTiles(tiles: Map<TreeSpecies, PhotoTile>) {
  const enc = new TextEncoder();
  let bytes = 4;

  for (const [k] of tiles) bytes += 1 + enc.encode(k).length + 4 + size * size * 4;
  const out = new Uint8Array(bytes);
  const view = new DataView(out.buffer);
  let o = 0;
  view.setUint32(o, tiles.size, true); o += 4;

  for (const [k, t] of tiles) {
    const name = enc.encode(k);
    out[o++] = name.length;
    out.set(name, o); o += name.length;
    view.setFloat32(o, t.metres, true); o += 4;
    out.set(t.pixels, o); o += t.pixels.length;
  }


  return out;
}

export function decodeBarkTiles(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const dec = new TextDecoder();
  const tiles = new Map<TreeSpecies, PhotoTile>();
  let o = 0;
  const count = view.getUint32(o, true); o += 4;

  for (let i = 0; i < count; i++) {
    const len = data[o++]!;
    const text = dec.decode(data.subarray(o, o + len)); o += len;
    const metres = view.getFloat32(o, true); o += 4;
    const pixels = data.slice(o, o + size * size * 4); o += size * size * 4;
    // A species since dropped from the forms has no tree to wear its tile
    const name = speciesOrder.find((s) => s === text);

    if (name) tiles.set(name, { metres, pixels });
  }

  return tiles;
}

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
    let first = Infinity, second = Infinity, plate = [0.5, 0.5];

    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(px) + i, cy = Math.floor(py) + j;
      const seed = sites[((cy % rows + rows) % rows) * cols + (cx % cols + cols) % cols]!;
      const d = (cx + seed[0]! - px) ** 2 + (cy + seed[1]! - py) ** 2;

      if (d < first) { second = first; first = d; plate = seed; }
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
    // Venteak sheds its bark in thin plates: each scar a different age, fresh ones a warm buff,
    // old ones weathered grey, with a dark rim where the next flake is lifting
    const peel = species === 'venteak' ? (plate[0]! - 0.5) * 70 - (1 - edge) ** 6 * 40 : 0;
    const fresh = species === 'venteak' ? Math.max(0, plate[1]! - 0.55) * 60 : 0;
    pixels[at] = tone + crust * 47 + peel + fresh;
    pixels[at + 1] = tone + crust * 66 + peel + fresh * 0.4;
    pixels[at + 2] = tone - (1 - ridge) * 9 + crust * 21 + peel - fresh * 0.5;
    pixels[at + 3] = height * 255;
  }

  return { width: size, height: size, pixels: new Uint8Array(pixels.buffer) };
}

export function barkTile(species: TreeSpecies) {
  const cached = cache.get(species);

  if (cached) return cached;
  const photo = photos.get(species);
  const image = photo ? { width: size, height: size, pixels: photo.pixels } : paintBark(species);
  cache.set(species, image);

  return image;
}
