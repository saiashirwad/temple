import type { Specimen } from '../../src/world/vegetation/specimens.ts';
import { SPRAY } from '../../src/world/vegetation/leaf-spray.ts';

/** Two orthographic cutouts share an image. Preserve negative space between
 * leaves with the same shoot alpha as the mesh, including the far side. */
export function treePortrait(model: ReturnType<Specimen['build']>, size = 96) {
  let half = 0, height = 0;

  for (const m of model.meshes) for (let i = 0; i < m.positions.length; i += 3) {
    half = Math.max(half, Math.abs(m.positions[i]!), Math.abs(m.positions[i + 2]!));
    height = Math.max(height, m.positions[i + 1]!);
  }

  const width = 2 * half * 1.04;
  height *= 1.02;
  const pixels = new Uint8Array(size * size * 8);
  const depth = new Float32Array(size * size * 2).fill(-Infinity);
  const gamma = Array.from({ length: 2048 }, (_, i) => Math.round(255 * Math.min(1, (i / 2047) ** (1 / 2.2))));

  for (const m of model.meshes) {
    const p = m.positions, uv = m.uvs, color = m.extra!.col!, mat = m.material;
    const picture = model.images[0];
    const tex = m.extra!.pat![0]! >= SPRAY && picture && 'pixels' in picture ? picture : null;

    for (let plane = 0; plane < 2; plane++) {
      const x = new Float32Array(p.length / 3), y = new Float32Array(x.length), z = new Float32Array(x.length);

      for (let i = 0; i < x.length; i++) {
        x[i] = size * (0.5 + (plane ? -p[3 * i + 2]! : p[3 * i]!) / width);
        y[i] = size * (1 - p[3 * i + 1]! / height);
        z[i] = p[3 * i + (plane ? 0 : 2)]!;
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
          const i = iy * size * 2 + ix + plane * size;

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

  return { width, height, pixels };
}
