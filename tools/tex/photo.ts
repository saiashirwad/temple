// Replaces baked layers with CC0 photo-scanned materials from Poly Haven (polyhaven.com):
// colour × ambient occlusion in sRGB (alpha: metalness for metal layers, else 1 = takes the
// mesh tint), and the DirectX normal's x, y with roughness, in the same files bake.ts writes.
//   npx tsx tools/tex/photo.ts [names...]   (offline when /tmp/phcache holds the photos)
import { z } from 'zod';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

import { textureRecipes } from '../../src/content/texture-layers.ts';
import { TEX_LAYERS } from '../../src/generated/textures.gen.ts';
import { writeMaterialMaps } from './write-maps.ts';
import { writeTextureIndex, type TextureLayer } from './metadata.ts';
import { weather, type Texel } from './weather.ts';

const only = process.argv.slice(2);
const METAL = new Set(['tin']);
const S = 1024;
const CACHE = '/tmp/phcache/';

mkdirSync(CACHE, { recursive: true });

const ff = (args: string[]) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
const raw = (file: string, fmt: 'rgb24') => ff(['-i', file, '-vf', `scale=${S}:${S}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', fmt, '-']);

const get = async (url: string, file: string) => {
  if (existsSync(file)) return;
  const res = await fetch(url);

  if (!res.ok) throw new Error(`${res.status} ${url}`);
  writeFileSync(file, new Uint8Array(await res.arrayBuffer()));
};

const updates = new Map<string, Pick<TextureLayer, 'photo' | 'metres' | 'mean'>>();

const download = z.object({ url: z.httpUrl() });

const image = z.union([
  z.object({ jpg: download }).transform(format => format.jpg.url),
  z.object({ png: download }).transform(format => format.png.url),
]);

const sourceMap = z.object({ '1k': image });
const materialFiles = z.object({ Diffuse: sourceMap, nor_dx: sourceMap, arm: sourceMap });

for (const recipe of textureRecipes) {
  const { name, photo: id, metres, rough, weather: weathering } = recipe;

  if (!id || !metres || (only.length && !only.includes(name))) continue;
  const diff = `${CACHE}${id}_diff.jpg`;
  const nor = `${CACHE}${id}_nor.jpg`;
  const arm = `${CACHE}${id}_arm.jpg`;

  // Ask Poly Haven only for what isn't cached, so a re-bake of the weathering works offline
  if (![diff, nor, arm].every(existsSync)) {
    const response = await fetch(`https://api.polyhaven.com/files/${id}`);

    if (!response.ok) throw new Error(`${id}: Poly Haven returned ${response.status}`);
    const files = materialFiles.parse(await response.json());
    await get(files.Diffuse['1k'], diff);
    await get(files.nor_dx['1k'], nor);
    await get(files.arm['1k'], arm);
  }

  const c = raw(diff, 'rgb24');
  const n = raw(nor, 'rgb24');
  const a = raw(arm, 'rgb24');

  const lin = (v: number) => {
    const s = v / 255;

    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };

  const srgb = (x: number) => Math.round((x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055) * 255);
  const albedo = new Uint8Array(S * S * 4);
  const data = new Uint8Array(S * S * 3);
  const mean = [0, 0, 0];

  // The photo's roughness moved to the recipe's mean, its spread about it scaled
  let roughMean = 0;

  for (let i = 0; i < S * S; i++) roughMean += a[i * 3 + 1]! / 255 / (S * S);

  // How far down a corrugation each column lies, from the occlusion averaged down the tile
  const column = new Float32Array(S);

  for (let i = 0; i < S * S; i++) column[i % S]! += a[i * 3]! / 255 / S;
  const lo = Math.min(...column);
  const hi = Math.max(...column);
  const texel: Texel = { c: [0, 0, 0], rough: 0, alpha: 1, height: 0 };
  const height = new Float32Array(S * S);

  // A recipe's `contrast` pulls the photo toward its own mean: a scan's stains are shot up close
  // and read too strong once the tile repeats across a whole house
  const contrast = recipe.contrast ?? 1;
  const photoMean = [0, 0, 0];

  for (let i = 0; i < S * S; i++) {
    const ao = 0.35 + 0.65 * (a[i * 3]! / 255);

    for (let k = 0; k < 3; k++) photoMean[k]! += Math.min(1, lin(c[i * 3 + k]!) * ao) / (S * S);
  }

  for (let i = 0; i < S * S; i++) {
    const ao = 0.35 + 0.65 * (a[i * 3]! / 255);
    const r0 = a[i * 3 + 1]! / 255;

    for (let k = 0; k < 3; k++) texel.c[k] = Math.min(1, lin(c[i * 3 + k]!) * ao);

    for (let k = 0; k < 3; k++) texel.c[k] = Math.max(0, photoMean[k]! + (texel.c[k]! - photoMean[k]!) * contrast);
    texel.rough = rough ? Math.min(1, Math.max(0.02, rough.mean + (r0 - roughMean) * rough.spread)) : r0;
    texel.alpha = METAL.has(name) ? Math.max(1, a[i * 3 + 2]!) / 255 : 1;
    texel.height = 0;

    if (weathering) {
      const x = i % S;
      weather(weathering, (x + 0.5) / S, (Math.floor(i / S) + 0.5) / S, metres, (hi - column[x]!) / Math.max(hi - lo, 1e-3), texel);
    }

    for (let k = 0; k < 3; k++) {
      mean[k] += texel.c[k]!;
      albedo[i * 4 + k] = srgb(texel.c[k]!);
    }

    albedo[i * 4 + 3] = Math.max(1, Math.round(texel.alpha * 255));
    data[i * 3] = n[i * 3]!;
    data[i * 3 + 1] = n[i * 3 + 1]!;
    data[i * 3 + 2] = Math.round(texel.rough * 255);
    height[i] = texel.height;
  }

  // Hollows the weathering cut, bent into the photo's normals (x, y as bake.ts writes them)
  if (weathering) {
    const step = metres / S;

    for (let i = 0; i < S * S; i++) {
      const x = i % S;
      const y = Math.floor(i / S);
      const dx = (height[y * S + ((x + 1) % S)]! - height[y * S + ((x - 1 + S) % S)]!) / (2 * step);
      const dy = (height[((y + 1) % S) * S + x]! - height[((y - 1 + S) % S) * S + x]!) / (2 * step);

      if (dx === 0 && dy === 0) continue;
      const nx = data[i * 3]! / 255 * 2 - 1 - dx;
      const ny = data[i * 3 + 1]! / 255 * 2 - 1 - dy;
      const l = Math.max(1, Math.hypot(nx, ny) / 0.95);
      data[i * 3] = Math.round((nx / l * 0.5 + 0.5) * 255);
      data[i * 3 + 1] = Math.round((ny / l * 0.5 + 0.5) * 255);
    }
  }

  const average = mean.map((m) => +(m / (S * S)).toFixed(4));
  updates.set(name, { metres, mean: average, photo: id });
  await writeMaterialMaps(name, S, albedo, data);
  console.log(name, id, average);
}

// Record each photo's size and mean colour in the generated index
writeTextureIndex([
  ...TEX_LAYERS.filter(layer => !updates.has(layer.name)),
  ...Array.from(updates, ([name, layer]) => ({ name, metal: METAL.has(name), ...layer })),
]);
