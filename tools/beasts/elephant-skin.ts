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

// Angular centres follow the toe pads of the slightly turned-out bind feet.
const foreNails = [-1.57, -0.58, 0.42, 1.40, 2.18];
const hindNails = [-0.64, 0.27, 1.10, 1.91];

export function nailPlate(x: number, y: number, z: number) {
  const fore = z > 0;
  const centre = (fore ? 0.351 : 0.341) + (x < 0 ? 0.021 : 0);
  const angle = Math.atan2((Math.abs(x) - centre) / 0.22, (z - (fore ? 1.015 : -1.075)) / 0.27);
  let plate = 0;

  for (const toe of fore ? foreNails : hindNails) {
    const lateral = Math.abs(toe) / 2.2;
    const dome = ((angle - toe) / (0.42 - 0.09 * lateral)) ** 2 + ((y - 0.036) / (0.096 - 0.035 * lateral)) ** 2;
    plate = Math.max(plate, 1 - ramp(0.78, 1.02, dome));
  }

  return plate * ramp(0.006, 0.023, y);
}

export async function paintHide(prim: Primitive, pigment: Float32Array, age: number) {
  const material = prim.getMaterial()!;
  const texture = material.getBaseColorTexture()!;
  const size = 2048;
  const raw = await sharp(texture.getImage()!).resize(size, size).sharpen({ sigma: 0.8 }).removeAlpha().raw().toBuffer();
  const uv = prim.getAttribute('TEXCOORD_0')!;
  const pos = prim.getAttribute('POSITION')!;
  const indices = prim.getIndices()!;
  const mask = new Uint8Array(size * size);
  const nails = new Uint8Array(size * size);
  const corners: [number[], number[], number[]] = [[], [], []];
  const points: [number[], number[], number[]] = [[], [], []];
  const weights = [0, 0, 0];
  // Wild herds in the Ghats dust-bathe in red laterite and wade in mud: the back and brow go
  // rust-brown, the legs dark to the knee. Bake both from height in bind space.
  const dust = new Uint8Array(size * size), mud = new Uint8Array(size * size);
  let top = 0;

  for (let i = 0; i < pos.getCount(); i++) top = Math.max(top, pos.getElement(i, [0, 0, 0])[1]!);

  for (let k = 0; k < indices.getCount(); k += 3) {
    for (let n = 0; n < 3; n++) {
      const i = indices.getScalar(k + n);
      weights[n] = pigment[i]!;
      uv.getElement(i, corners[n]!);
      pos.getElement(i, points[n]!);
    }

    const foot = points.some(point => point[1]! < 0.15);
    const pigmented = foot || Math.max(...weights) >= 0.015;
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
        const xBind = interpolate(0);
        const px = xBind + age, py = interpolate(1), pz = interpolate(2);
        const h = py / top;
        dust[y * size + x] = 255 * ramp(0.66, 0.92, h + 0.12 * noise(px, py, pz, 5)) * (0.45 + 0.55 * noise(px, py, pz, 13));
        mud[y * size + x] = 255 * (1 - ramp(0.1, 0.3, h - 0.06 * noise(px, py, pz, 7)));

        if (!pigmented) continue;

        if (foot) {
          nails[y * size + x] = 255 * nailPlate(xBind, py, pz);
          continue;
        }

        const mottling = 0.34 * noise(px, py, pz, 9) + 0.66 * noise(px, py, pz, 85);
        const coverage = weights[0]! * u + weights[1]! * v + weights[2]! * w;
        mask[y * size + x] = 255 * ramp(0.53, 0.61, mottling + 0.065 * coverage - 0.08 * (1 - age)) * coverage;
      }
    }
  }

  for (let i = 0; i < mask.length; i++) {
    const k = i * 3;
    const lum = raw[k]! * 0.3 + raw[k + 1]! * 0.58 + raw[k + 2]! * 0.12;
    const grey = 15 + lum * (0.55 + age * 0.055) + nails[i]! * 0.18;
    const pink = mask[i]! / 255 * age;
    // Each animal carries its own amount of dust; the calf rolls in it most
    const red = dust[i]! / 255 * (0.32 + 0.3 * (1 - age)), dark = 1 - mud[i]! / 255 * 0.3;
    raw[k] = Math.min(255, (grey + 4 + pink * 75) * (1 + red * 0.42) * dark);
    raw[k + 1] = Math.min(255, (grey + pink * 31) * (1 + red * 0.1) * dark);
    raw[k + 2] = Math.min(255, (grey - 1 + pink * 25) * (1 - red * 0.12) * dark);
  }

  texture.setImage(await sharp(raw, { raw: { width: size, height: size, channels: 3 } }).jpeg({ quality: 88 }).toBuffer()).setMimeType('image/jpeg');
  material.setNormalScale(0.57 + 0.39 * age);
}
