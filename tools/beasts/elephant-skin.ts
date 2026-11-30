// Bake pigment in bind space so the freckles cross UV seams and follow ear folds.
import type { Primitive } from '@gltf-transform/core';
import sharp from 'sharp';

export function ramp(a: number, b: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));

  return t * t * (3 - 2 * t);
}

function grain(x: number, y: number, z: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;

  return value - Math.floor(value);
}

function noise(x: number, y: number, z: number, scale: number) {
  x *= scale;
  y *= scale;
  z *= scale;
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const u = ramp(0, 1, x - ix), v = ramp(0, 1, y - iy), w = ramp(0, 1, z - iz);
  let sum = 0;

  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
    sum += grain(ix + a, iy + b, iz + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }

  return sum;
}

export async function paintHide(prim: Primitive, pigment: Float32Array, age: number) {
  const material = prim.getMaterial()!;
  const texture = material.getBaseColorTexture()!;
  const size = 2048;
  const raw = await sharp(texture.getImage()!).resize(size, size).removeAlpha().raw().toBuffer();
  const uv = prim.getAttribute('TEXCOORD_0')!;
  const pos = prim.getAttribute('POSITION')!;
  const indices = prim.getIndices()!;
  const mask = new Uint8Array(size * size);
  const corners: [number[], number[], number[]] = [[], [], []];
  const points: [number[], number[], number[]] = [[], [], []];
  const weights = [0, 0, 0];

  for (let k = 0; k < indices.getCount(); k += 3) {
    for (let n = 0; n < 3; n++) {
      const i = indices.getScalar(k + n);
      weights[n] = pigment[i]!;
      uv.getElement(i, corners[n]!);
      pos.getElement(i, points[n]!);
    }

    if (Math.max(...weights) <= 0) continue;
    const [a, b, c] = corners;
    const ax = a[0]! * size, ay = a[1]! * size;
    const bx = b[0]! * size, by = b[1]! * size;
    const cx = c[0]! * size, cy = c[1]! * size;
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);

    if (Math.abs(det) < 1e-6) continue;

    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y < Math.min(size, Math.ceil(Math.max(ay, by, cy))); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x < Math.min(size, Math.ceil(Math.max(ax, bx, cx))); x++) {
        const u = ((by - cy) * (x + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / det;
        const v = ((cy - ay) * (x + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / det;
        const w = 1 - u - v;

        if (Math.min(u, v, w) < 0) continue;
        const interpolate = (axis: number) => points[0]![axis]! * u + points[1]![axis]! * v + points[2]![axis]! * w;
        const px = interpolate(0) + age, py = interpolate(1), pz = interpolate(2);
        const mottling = 0.48 * noise(px, py, pz, 7) + 0.52 * noise(px, py, pz, 90);
        const coverage = weights[0]! * u + weights[1]! * v + weights[2]! * w;
        mask[y * size + x] = 255 * ramp(0.44, 0.62, mottling + 0.22 * coverage - 0.16 * (1 - age)) * coverage;
      }
    }
  }

  for (let i = 0; i < mask.length; i++) {
    const k = i * 3;
    const lum = raw[k]! * 0.3 + raw[k + 1]! * 0.58 + raw[k + 2]! * 0.12;
    const grey = 20 + lum * (0.54 + age * 0.09);
    const pink = mask[i]! / 255 * age;
    const tongue = Math.max(0, raw[k]! - raw[k + 1]! - 20) * 0.65;
    raw[k] = grey + 4 + pink * 62;
    raw[k + 1] = grey + pink * 25 - tongue;
    raw[k + 2] = grey - 1 + pink * 24 - tongue * 0.6;
  }

  texture.setImage(await sharp(raw, { raw: { width: size, height: size, channels: 3 } }).jpeg({ quality: 88 }).toBuffer()).setMimeType('image/jpeg');
  material.setNormalScale(0.35 + 0.34 * age);
}
