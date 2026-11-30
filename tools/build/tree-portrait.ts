import { PORTRAIT_SIZE } from '../../src/render/specimen-pack.ts';
import type { Specimen } from '../../src/world/vegetation/specimens.ts';
import { SPRAY } from '../../src/world/vegetation/leaf-spray.ts';

/** Two side elevations and a plan view share the same mesh, leaf cutouts and depth bake. */
export function treePortrait(model: ReturnType<Specimen['build']>, size = PORTRAIT_SIZE) {
  let half = 0, height = 0;

  for (const m of model.meshes) for (let i = 0; i < m.positions.length; i += 3) {
    half = Math.max(half, Math.abs(m.positions[i]!), Math.abs(m.positions[i + 2]!));
    height = Math.max(height, m.positions[i + 1]!);
  }

  const width = 2 * half * 1.04;
  height *= 1.02;
  const pixels = new Uint8Array(size * size * 12);
  const relief = new Uint8Array(pixels.length);
  const depth = new Float32Array(size * size * 3).fill(-Infinity);
  const gamma = Array.from({ length: 2048 }, (_, i) => Math.round(255 * Math.min(1, (i / 2047) ** (1 / 2.2))));

  for (const m of model.meshes) {
    const p = m.positions, uv = m.uvs, color = m.extra!.col!, mat = m.material;
    const picture = model.images[0];
    const tex = m.extra!.pat![0]! >= SPRAY && picture && 'pixels' in picture ? picture : null;

    for (let plane = 0; plane < 3; plane++) {
      const x = new Float32Array(p.length / 3), y = new Float32Array(x.length), z = new Float32Array(x.length);

      for (let i = 0; i < x.length; i++) {
        const px = p[3*i]!, py = p[3*i+1]!, pz = p[3*i+2]!;
        x[i] = size * (0.5 + (plane === 1 ? -pz : px) / width);
        y[i] = size * (plane === 2 ? 0.5 - pz / width : 1 - py / height);
        z[i] = plane === 2 ? py : plane === 1 ? px : pz;
      }

      for (let j = 0; j < m.indices.length; j += 3) {
        const a = m.indices[j]!, b = m.indices[j + 1]!, c = m.indices[j + 2]!;
        const abx = x[b]! - x[a]!, aby = y[b]! - y[a]!, acx = x[c]! - x[a]!, acy = y[c]! - y[a]!;
        const det = abx * acy - aby * acx;

        if (Math.abs(det) < 0.00001) continue;
        const x0 = Math.max(0, Math.floor(Math.min(x[a]!, x[b]!, x[c]!)));
        const y0 = Math.max(0, Math.floor(Math.min(y[a]!, y[b]!, y[c]!)));
        const x1 = Math.min(size, Math.ceil(Math.max(x[a]!, x[b]!, x[c]!)));
        const y1 = Math.min(size, Math.ceil(Math.max(y[a]!, y[b]!, y[c]!)));

        for (let iy = y0; iy < y1; iy++) for (let ix = x0; ix < x1; ix++) {
          const dx = ix + 0.5 - x[a]!, dy = iy + 0.5 - y[a]!;
          const u = (dx * acy - dy * acx) / det, v = (abx * dy - aby * dx) / det, w = 1 - u - v;

          if (Math.min(u, v, w) < 0) continue;
          const d = w * z[a]! + u * z[b]! + v * z[c]!;
          const i = iy * size * 3 + ix + plane * size;

          if (d < depth[i]!) continue;
          let shade = 0.87 + 0.18 * m.normals[a * 3 + 1]!;

          if (tex) {
            const tx = Math.min(tex.width - 1, Math.max(0, Math.floor((w * uv[2*a]! + u * uv[2*b]! + v * uv[2*c]!) * tex.width)));
            const ty = Math.min(tex.height - 1, Math.max(0, Math.floor((w * uv[2*a+1]! + u * uv[2*b+1]! + v * uv[2*c+1]!) * tex.height)));
            const t = (ty * tex.width + tx) * 4;

            if (tex.pixels[t+3]! < 92) continue;
            shade *= (tex.pixels[t+1]! / 255) ** 2;
          }

          depth[i] = d;

          for (let k = 0; k < 3; k++) pixels[4*i+k] = gamma[Math.min(2047, Math.round(2047 * shade * mat.color[k]! * color[a*4+k]!))]!;
          pixels[4*i+3] = 255;
        }
      }
    }
  }

  // The plan-view depth is the actual canopy roof. A leaf in the hollow
  // between two boughs receives less skylight than their exposed leaders.
  const pixelMetres = width / size;

  const roofAt = (x: number, z: number) => {
    const col = Math.floor(size * (0.5 + x / width)), row = Math.floor(size * (0.5 - z / width));

    return col < 0 || col >= size || row < 0 || row >= size ? -Infinity : depth[(3 * row + 2) * size + col]!;
  };

  const skyRay = (x: number, y: number, z: number, radius: number) =>
    Math.min(1, Math.max(0, (roofAt(x, z) - y - radius * 0.45) / (radius + 0.3)));

  for (let plane = 0; plane < 3; plane++) for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const index = (row * 3 + plane) * size + col, front = depth[index]!;

    if (!Number.isFinite(front)) continue;
    const horizontal = (col + 0.5 - size * 0.5) * pixelMetres;
    const x = plane === 1 ? front : horizontal;
    const z = plane === 2 ? (size * 0.5 - row - 0.5) * pixelMetres : plane === 1 ? -horizontal : front;
    const y = plane === 2 ? front : (1 - (row + 0.5) / size) * height;
    let occlusion = 0;

    for (const radius of [2 * pixelMetres, 6 * pixelMetres, 14 * pixelMetres]) {
      occlusion += skyRay(x - radius, y, z, radius) + skyRay(x + radius, y, z, radius)
        + skyRay(x, y, z - radius, radius) + skyRay(x, y, z + radius, radius);
    }

    // Reconstruct the orientation of the exposed leaf clusters at two scales.
    // Samples across open sky bend towards the silhouette. Limit the gradient
    // where the ray crosses into a separate bough behind the first one.
    const texelY = plane === 2 ? pixelMetres : height / size;

    const neighbour = (dx: number, dy: number, metres: number) => {
      if (col + dx < 0 || col + dx >= size || row + dy < 0 || row + dy >= size) return -metres;
      const delta = depth[index + dx + 3 * size * dy]! - front;

      return Math.max(-metres, Math.min(metres, delta));
    };

    const slope = (dx: number, dy: number, metres: number) => {
      const fine = neighbour(-dx, -dy, metres * 2) - neighbour(dx, dy, metres * 2);
      const coarse = neighbour(-3*dx, -3*dy, metres * 4) - neighbour(3*dx, 3*dy, metres * 4);

      return 0.38 * fine / metres + 0.15 * coarse / metres;
    };

    const nx = slope(1, 0, pixelMetres), ny = slope(0, -1, texelY);
    const length = Math.hypot(nx, ny, 1);
    relief[4*index] = Math.round(127.5 * (1 + nx / length));
    relief[4*index+1] = Math.round(127.5 * (1 + ny / length));
    relief[4*index+3] = 255;

    // Interpolate in linear light before returning to the atlas colour space.
    const skylight = (1.18 - occlusion * 0.075) ** (1 / 2.2);

    for (let k = 0; k < 3; k++) pixels[4*index+k] = Math.min(255, Math.round(pixels[4*index+k]! * skylight));
  }

  // One relief texel describes a cluster of leaves. Box-filter the covered
  // normals and alpha together so an empty neighbour adds no slope at the edge.
  const halfSize = size / 2, normals = new Uint8Array(3 * halfSize * halfSize * 4);

  for (let y = 0; y < halfSize; y++) for (let x = 0; x < 3 * halfSize; x++) {
    const src = 4 * (2 * y * 3 * size + 2 * x), dst = 4 * (y * 3 * halfSize + x);
    const next = src + 3 * size * 4;

    for (const k of [0, 1, 3]) normals[dst+k] = Math.round((relief[src+k]! + relief[src+4+k]! + relief[next+k]! + relief[next+4+k]!) * 0.25);
  }

  return { width, height, pixels, relief: normals };
}
