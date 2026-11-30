import type { Document, Primitive } from '@gltf-transform/core';
import type { Outfit } from '../../src/content/outfits.ts';
import { attach, cross, Geo, hash, lerp3, mul, norm, rgb, smooth, sub, weave, type Body, type V3 } from './garments.ts';

/** Match each scan's cheek to its authored complexion before grading the hands.
 * Its photographed shadows, lips, brows and highlights stay in the colour map. */
export function gradeFace(px: Buffer, size: number, tone: number, scarf: boolean, silver: boolean) {
  const target = [(tone >> 16) & 255, (tone >> 8) & 255, tone & 255];
  const mask = new Uint8Array(size * size);
  const mean = [0, 0, 0];
  let count = 0;

  for (let y = Math.floor(size * 0.31); y < size * 0.36; y++) {
    for (let x = Math.floor(size * 0.40); x < size * 0.45; x++) {
      for (let k = 0; k < 3; k++) mean[k]! += px[3 * (y * size + x) + k]!;
      count++;
    }
  }

  for (let p = 0; p < size * size; p++) {
    const u = (p % size) / size, v = Math.floor(p / size) / size;
    const i = p * 3, r = px[i]!, g = px[i + 1]!, b = px[i + 2]!;
    // All Rocketbox adult faces share this unwrap. Ear lobes and temples
    // interrupt the hairline. The bun occupies its own island at bottom right.
    const side = Math.abs(u - 0.5);

    if (v > 0.64 && u < 0.42) {
      // Keep the eye white and its catchlight. Darken the coloured iris in
      // the separate eyeball island of the source atlas.
      const radius = Math.hypot(u - 0.273, v - 0.919);

      if (radius < 0.021 && r < 175 && g < 175) {
        const shade = 0.24 * r + 0.34 * g + 0.12 * b;
        px[i] = Math.round(shade);
        px[i + 1] = Math.round(shade * 0.76);
        px[i + 2] = Math.round(shade * 0.56);
      }

      continue;
    }

    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    const bun = v > 0.64 && u > 0.65;
    const region = bun ? 1 : clamp((0.18 + 0.22 * Math.min(1, side / 0.3) ** 2 - v) * 22);
    // Within that region yellow strands and dark roots have different
    // chromaticity from the temple. Preserve the photographed hairline.
    const yellow = clamp((1.35 * (g - b) - (r - g) - 5) / 20);
    const dark = clamp((0.57 - r * count / mean[0]!) / 0.20);
    const hair = scarf ? 0 : region * (bun ? 1 : Math.max(yellow, dark));
    const skin = scarf ? clamp((r - b - 12) / 22) : 1;
    const value = 0.28 * r + 0.56 * g + 0.16 * b;
    const strand = silver ? 40 + 0.72 * value : 4 + 0.18 * value;
    mask[p] = Math.round(255 * (1 - hair) * skin);

    for (let k = 0; k < 3; k++) {
      const source = px[i + k]!;
      const graded = source * (1 + skin * (target[k]! * count / mean[k]! - 1));
      px[i + k] = Math.min(255, Math.round(graded * (1 - hair) + strand * (1 - 0.035 * k) * hair));
    }
  }

  return mask;
}

/** The upper body has new topology where the scan wore a collar or sleeves.
 * Give it a front and a back chart. The third chart keeps the source palms,
 * feet and trouser legs in their original UVs. */
export function skinAtlas(doc: Document, body: Body, prim: Primitive, jointNames: string[], lower: Buffer, cheek: Buffer, tone: number) {
  const g = new Geo(body.jointIndex);
  const size = 512, atlas = size * 2;
  const color = Buffer.alloc(atlas * atlas * 3);
  const hip = body.joint('Bip01 Pelvis')[2], neck = body.joint('Bip01 Neck')[2];
  const clav = body.joint('Bip01 L Clavicle')[2];
  const range = neck + 0.11 - hip;
  const skin = rgb(tone);
  const shoulder = body.joint('Bip01 L UpperArm')[0];
  const wrist = body.joint('Bip01 L Hand')[0];
  const patch = 32;
  const grain = new Float32Array(patch * patch);
  let average = 0;

  for (let y = 0; y < patch; y++) for (let x = 0; x < patch; x++) {
    const i = ((Math.floor(size * 0.315) + y) * size + Math.floor(size * 0.404) + x) * 3;
    grain[y * patch + x] = cheek[i]! * 0.3 + cheek[i + 1]! * 0.55 + cheek[i + 2]! * 0.15;
    average += grain[y * patch + x]! / (patch * patch);
  }

  const gauss = (x: number) => Math.exp(-x * x);

  for (let y = 0; y < size; y++) {
    lower.copy(color, ((size + y) * atlas) * 3, y * size * 3, (y + 1) * size * 3);
    const z = neck + 0.055 - (y / size) * range;

    for (let x = 0; x < atlas; x++) {
      const front = x < size;
      const px = ((x % size) / size - 0.5) * 1.5;
      const ax = Math.abs(px);
      const chest = 1 - smooth(shoulder * 0.63, shoulder, ax);
      const dip = gauss((z - clav + 0.038 - ax * 0.27) / 0.016);
      const breast = gauss((z - clav + 0.193 + 0.012 * Math.cos(px * 33)) / 0.022);
      const sternum = gauss(px / 0.022) * gauss((z - clav + 0.15) / 0.10);
      const areola = gauss(Math.hypot(ax - shoulder * 0.49, z - clav + 0.175) / 0.0085);
      const shoulderBlade = gauss((ax - 0.087) / 0.045) * gauss((z - clav + 0.117) / 0.09);
      const form = front ? chest * (0.077 * dip + 0.062 * breast + 0.095 * sternum + 0.25 * areola) : 0.061 * shoulderBlade;
      const pores = grain[(y % patch) * patch + (x % patch)]! / Math.max(1, average) - 1;
      const detail = 1 + 0.24 * pores + 0.018 * (hash(x, y) - 0.5) - form;

      for (let k = 0; k < 3; k++) color[(y * atlas + x) * 3 + k] = Math.min(255, Math.round(255 * skin[k]! * detail));
    }
  }

  const pos = prim.getAttribute('POSITION')!, uv = prim.getAttribute('TEXCOORD_0')!, normal = prim.getAttribute('NORMAL')!;
  const joints = prim.getAttribute('JOINTS_0')!, weights = prim.getAttribute('WEIGHTS_0')!, idx = prim.getIndices()!;
  const vertices = new Map<number, number>();

  for (let i = 0; i < idx.getCount(); i += 3) {
    const face = [idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2)];
    const points = face.map(v => pos.getElement<V3>(v, [0, 0, 0]));
    const original = points.every(p => p[2] < hip || Math.abs(p[0]) >= wrist - 0.022);
    const front = face.reduce((sum, v) => sum + normal.getElement(v, [0, 0, 0])[1]!, 0) < 0;
    const chart = original ? 2 : Number(!front);

    for (const v of face) {
      const key = 3 * v + chart;
      let cached = vertices.get(key);

      if (cached === undefined) {
        const p = pos.getElement<V3>(v, [0, 0, 0]), n = normal.getElement<V3>(v, [0, 0, 0]);
        const coords = uv.getElement(v, [0, 0]);

        const mapping: [number, number] = original ? [coords[0]! / 2, 0.5 + coords[1]! / 2] :
          [(chart + 0.5 + p[0] / 1.5) / 2, Math.max(0.002, Math.min(0.498, (neck + 0.055 - p[2]) / (2 * range)))];

        const bones = joints.getElement(v, [0, 0, 0, 0]);
        cached = g.vertex(p, n, mapping, weights.getElement(v, [0, 0, 0, 0]).map((w, k) => [jointNames[bones[k]!]!, w]));
        vertices.set(key, cached);
      }

      g.idx.push(cached);
    }
  }

  return { primitive: attach(doc, g, prim.getMaterial()!, true), color, size: atlas };
}

/** Project photographed fabric into the shirt's pattern. Keep the small
 * changes across a crease while discarding the colour of the original jacket. */
export function shirtRelief(prim: Primitive, photo: Buffer, size: number) {
  const pos = prim.getAttribute('POSITION')!, uv = prim.getAttribute('TEXCOORD_0')!;
  const idx = prim.getIndices()!;
  const luminance = new Float32Array(size * size);
  const half = size / 2;

  for (let i = 0; i < idx.getCount(); i += 3) {
    const tri = [idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2)];
    const v = tri.map(j => pos.getElement<V3>(j, [0, 0, 0]));
    const normal = norm(cross(sub(v[1]!, v[0]!), sub(v[2]!, v[0]!)));

    if (Math.abs(normal[1]) < 0.16 || v.every(p => p[2] < 0.9)) continue;
    const back = normal[1] > 0 ? half : 0;
    const x = v.map(p => (p[0] * 0.65 + 0.5) * half + back);
    const y = v.map(p => (1.65 - p[2]) * 1.3 * size);
    const tex = tri.map(j => uv.getElement(j, [0, 0]));
    const area = (x[1]! - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (y[1]! - y[0]!);

    for (let row = Math.max(0, Math.floor(Math.min(...y))); row <= Math.min(size - 1, Math.ceil(Math.max(...y))); row++) {
      for (let col = Math.max(back, Math.floor(Math.min(...x))); col <= Math.min(back + half - 1, Math.ceil(Math.max(...x))); col++) {
        const a = ((x[1]! - col) * (y[2]! - row) - (x[2]! - col) * (y[1]! - row)) / area;
        const b = ((x[2]! - col) * (y[0]! - row) - (x[0]! - col) * (y[2]! - row)) / area;
        const c = 1 - a - b;

        if (Math.min(a, b, c) < 0) continue;
        const at = (k: number) => Math.min(size - 1, Math.max(0, Math.floor(size * (a * tex[0]![k]! + b * tex[1]![k]! + c * tex[2]![k]!))));
        const p = 3 * (at(1) * size + at(0));
        luminance[row * size + col] = 1 + 0.3 * photo[p]! + 0.55 * photo[p + 1]! + 0.15 * photo[p + 2]!;
      }
    }
  }

  const relief = new Float32Array(luminance.length);

  for (let j = 0; j < relief.length; j++) {
    const l = luminance[j]!;

    if (!l) continue;
    let sum = 0, count = 0;

    for (let y = -8; y <= 8; y += 4) for (let x = -8; x <= 8; x += 4) {
      const neighbour = luminance[j + y * size + x];

      if (neighbour) {
        sum += neighbour;
        count++;
      }
    }

    relief[j] = Math.max(-0.48, Math.min(0.44, l * count / sum - 1));
  }

  return relief;
}

export function topTexture(outfit: Outfit, relief: Float32Array) {
  const size = Math.sqrt(relief.length);
  const normal = Buffer.alloc(size * size * 3);
  const px = Buffer.alloc(size * size * 3);
  const top = outfit.top;
  const base = rgb(top.color);
  const check = rgb(top.check ?? top.color);

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const warp = Math.floor(x / 6) % 2, weft = Math.floor(y / 28) % 2;
    let color = lerp3(base, check, (warp + weft) * 0.32);

    if (x < size / 2 && (top.kind === 'shirt' || top.kind === 'half') && outfit.skirt.kind !== 'kurta') {
      // Centre-front placket and four-hole buttons, in the bodice's metre UVs.
      const dx = Math.abs(x - size / 4);

      if (dx === 3 || dx === 4) color = mul(color, dx === 3 ? 0.78 : 1.08);

      if (Math.hypot(dx, (y % 62) - 20) < 1.8) color = mul(lerp3(color, rgb(0xdfd8b8), 0.45), dx ? 1 : 0.72);
    }

    if (top.floral && Math.hypot((x % 23) - 10, (y % 27) - 13) < 3) color = rgb(top.floral);
    const p = y * size + x;
    const amount = top.kind === 'banian' ? 0.18 : top.kind === 'blouse' ? 0.27 : 0.58;
    const light = (0.58 + 0.42 * weave(x, y)) * (1 + amount * relief[p]!);

    const n = norm([amount * (relief[p - 1] ?? 0) - amount * (relief[p + 1] ?? 0) + 0.028 * Math.sin(x * Math.PI / 2),
      amount * (relief[p - size] ?? 0) - amount * (relief[p + size] ?? 0) + 0.035 * Math.sin(y * Math.PI / 3), 1]);

    for (let k = 0; k < 3; k++) {
      px[p * 3 + k] = Math.min(255, Math.round(255 * color[k]! * light));
      normal[p * 3 + k] = Math.round(127.5 * (n[k]! + 1));
    }
  }

  return { color: px, normal };
}
