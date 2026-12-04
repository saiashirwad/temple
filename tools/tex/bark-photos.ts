// Bakes each species' bark tile from a CC0 Poly Haven scan (see `barkPhotos` in
// src/content/trees.ts): 128 x 128 RGBA, colour pulled to the painted tiles' mean so the species
// tint still sets the hue, alpha the relief (from the scan's occlusion and shading) that the
// torch bends normals with. Writes tools/tex/bark-tiles.bin, which the specimen bake reads.
//   npx tsx tools/tex/bark-photos.ts   (offline when /tmp/phcache holds the photos)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { z } from 'zod';

import { barkPhotos, barkTraits, treeForms, type TreeSpecies } from '../../src/content/trees.ts';
import { BARK_TILES_FILE, BARK_SIZE, encodeBarkTiles } from '../../src/world/vegetation/bark.ts';

const CACHE = '/tmp/phcache/';
const S = BARK_SIZE;

mkdirSync(CACHE, { recursive: true });

const ff = (args: string[]) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 26 });

// Area-averaged down to the tile, so fissures stay as dark lines and don't shimmer
const raw = (file: string) => ff(['-i', file, '-vf', `scale=${S}:${S}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);

const get = async (url: string, file: string) => {
  if (existsSync(file)) return;
  const res = await fetch(url);

  if (!res.ok) throw new Error(`${res.status} ${url}`);
  writeFileSync(file, new Uint8Array(await res.arrayBuffer()));
};

/** The part of Poly Haven's `/files/{id}` answer this reads: the 1k maps' download links. */
const mapFiles = z.object({ '1k': z.object({ jpg: z.object({ url: z.string() }).optional(), png: z.object({ url: z.string() }).optional() }) });
const PolyHavenFiles = z.object({ Diffuse: mapFiles, arm: mapFiles });

const filesOf = async (id: string) => {
  const diff = `${CACHE}${id}_diff.jpg`;
  const arm = `${CACHE}${id}_arm.jpg`;

  if (!existsSync(diff) || !existsSync(arm)) {
    const res = await fetch(`https://api.polyhaven.com/files/${id}`);

    if (!res.ok) throw new Error(`${id}: Poly Haven returned ${res.status}`);
    const files = PolyHavenFiles.parse(await res.json());
    const pick = (m: 'Diffuse' | 'arm') => files[m]['1k'].jpg?.url ?? files[m]['1k'].png!.url;
    await get(pick('Diffuse'), diff);
    await get(pick('arm'), arm);
  }

  return { diff, arm };
};

// The painted tiles sit near this byte value; the shader's tint and gain were set for it
const TONE = 198;
const tiles = new Map<TreeSpecies, { pixels: Uint8Array<ArrayBuffer>; metres: number }>();

for (const species of Object.keys(barkPhotos).filter((k): k is TreeSpecies => Object.hasOwn(treeForms, k))) {
  const spec = barkPhotos[species];

  if (!spec) continue;
  const { diff, arm } = await filesOf(spec.photo);
  const c = raw(diff);
  const a = raw(arm);
  const relief = barkTraits[species][2];
  const n = S * S;
  const lum = new Float32Array(n);
  let mean = 0, aoLo = 255, aoHi = 0;

  for (let i = 0; i < n; i++) {
    lum[i] = 0.2126 * c[i * 3]! + 0.7152 * c[i * 3 + 1]! + 0.0722 * c[i * 3 + 2]!;
    mean += lum[i]! / n;
    aoLo = Math.min(aoLo, a[i * 3]!);
    aoHi = Math.max(aoHi, a[i * 3]!);
  }

  let lumLo = Infinity, lumHi = 0;

  for (let i = 0; i < n; i++) { lumLo = Math.min(lumLo, lum[i]!); lumHi = Math.max(lumHi, lum[i]!); }

  const gain = TONE / Math.max(mean, 1);
  const pixels = new Uint8Array(n * 4);

  // Relief: fissures are where the scan is occluded and dark, ridges where it is lit. Stretched
  // between its 2nd and 98th percentiles, so a faint scan still carves deep under the torch
  const raised = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const ao = (a[i * 3]! - aoLo) / Math.max(1, aoHi - aoLo);
    const shade = (lum[i]! - lumLo) / Math.max(1, lumHi - lumLo);
    raised[i] = 0.6 * ao + 0.4 * shade;
  }

  const sorted = Float32Array.from(raised).sort();
  const lo = sorted[Math.floor(n * 0.02)]!, hi = sorted[Math.floor(n * 0.98)]!;

  for (let i = 0; i < n; i++) {
    const l = lum[i]!;

    // The scan's own hue kept by `keep`, the rest grey at its value, all brought to TONE
    for (let k = 0; k < 3; k++) {
      const v = l + (c[i * 3 + k]! - l) * spec.keep;
      pixels[i * 4 + k] = Math.max(0, Math.min(255, Math.round(v * gain)));
    }

    const t = Math.min(1, Math.max(0, (raised[i]! - lo) / Math.max(1e-3, hi - lo)));
    const height = 0.18 + (0.25 + 0.75 * relief) * 0.78 * t;
    pixels[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(height * 255)));
  }

  tiles.set(species, { pixels, metres: spec.metres });
  console.log(species, spec.photo, (mean / 255).toFixed(3));
}

writeFileSync(BARK_TILES_FILE, encodeBarkTiles(tiles));

console.log('wrote', BARK_TILES_FILE, tiles.size, 'tiles');
