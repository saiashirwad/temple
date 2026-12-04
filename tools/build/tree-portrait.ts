import { PORTRAIT_SIZE, PORTRAIT_VIEWS } from '../../src/render/specimen-pack.ts';
import type { Specimen } from '../../src/world/vegetation/specimens.ts';
import { SPRAY } from '../../src/world/vegetation/leaf-spray.ts';

/** Supersampling per axis. Each portrait texel averages ss × ss coverage samples, so the
 * crown's silhouette and leaf gaps get soft, antialiased edges instead of a binary stair-step. */
const SUPERSAMPLE = 2;

/**
 * Four side elevations and a plan view, baked at SUPERSAMPLE × the size and box-filtered down.
 * Both atlases are premultiplied: an empty sample adds zero colour and zero coverage, and the
 * card shader divides by alpha (distant-trees.ts), so a half-covered edge texel keeps its true
 * leaf colour and relief instead of being brightened.
 */
export function treePortrait(model: ReturnType<Specimen['build']>, size = PORTRAIT_SIZE) {
  const ss = SUPERSAMPLE, n = ss * ss, big = bakePortrait(model, size * ss);
  const toLinear = Array.from({ length: 256 }, (_, i) => i <= 10 ? i / (255 * 12.92) : ((i / 255 + 0.055) / 1.055) ** 2.4);
  const toGamma = (v: number) => Math.round(255 * (v < 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));

  /** Averages each ss × ss block of a `width` × `height` RGBA atlas; `srgb` blends in linear light. */
  const shrink = (src: Uint8Array, width: number, height: number, srgb: boolean) => {
    const out = new Uint8Array(width * height * 4), BW = width * ss;

    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, a = 0;

      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const i = 4 * ((y * ss + sy) * BW + x * ss + sx);

        // The relief is premultiplied already (its own half-size filter), so it averages as is
        if (!srgb) { r += src[i]!; g += src[i + 1]!; b += src[i + 2]!; a += src[i + 3]! / 255; continue; }

        if (!src[i + 3]) continue;
        r += toLinear[src[i]!]!; g += toLinear[src[i + 1]!]!; b += toLinear[src[i + 2]!]!;
        a++;
      }

      const o = 4 * (y * width + x);

      if (srgb) { out[o] = toGamma(r / n); out[o + 1] = toGamma(g / n); out[o + 2] = toGamma(b / n); }
      else { out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); }

      out[o + 3] = Math.round(255 * a / n);
    }

    return out;
  };

  return {
    width: big.width, height: big.height,
    pixels: shrink(big.pixels, size * PORTRAIT_VIEWS, size, true),
    relief: shrink(big.relief, size * PORTRAIT_VIEWS / 2, size / 2, false),
  };
}

function bakePortrait(model: ReturnType<Specimen['build']>, size: number) {
  let half = 0, height = 0;

  for (const m of model.meshes) for (let i = 0; i < m.positions.length; i += 3) {
    half = Math.max(half, Math.abs(m.positions[i]!), Math.abs(m.positions[i + 2]!));
    height = Math.max(height, m.positions[i + 1]!);
  }

  const width = 2 * half * 1.04;
  height *= 1.02;
  const pixels = new Uint8Array(size * size * PORTRAIT_VIEWS * 4);
  const relief = new Uint8Array(pixels.length);
  const depth = new Float32Array(size * size * PORTRAIT_VIEWS).fill(-Infinity);
  const linear = Array.from({ length: 256 }, (_, i) => i <= 10 ? i / (255 * 12.92) : ((i / 255 + 0.055) / 1.055) ** 2.4);
  const gamma = Array.from({ length: 2048 }, (_, i) => Math.round(255 * (i / 2047 < 0.0031308 ? 12.92 * i / 2047 : 1.055 * (i / 2047) ** (1 / 2.4) - 0.055)));

  for (const m of model.meshes) {
    const p = m.positions, uv = m.uvs, color = m.extra!.col!, mat = m.material;
    const leaf = m.extra!.pat![0]! >= SPRAY;
    const picture = model.images[mat.textures.color?.image ?? -1];
    const tex = picture && 'pixels' in picture ? picture : null;

    for (let view = 0; view < PORTRAIT_VIEWS; view++) {
      const reverse = view >= 3, plane = reverse ? view - 3 : view;
      const horizontal = plane === 1 ? 2 : 0, vertical = plane === 2 ? 2 : 1;
      const right = plane === 1 ? -1 : 1;
      const x = new Float32Array(p.length / 3), y = new Float32Array(x.length), z = new Float32Array(x.length);

      for (let i = 0; i < x.length; i++) {
        const px = p[3*i]!, py = p[3*i+1]!, pz = p[3*i+2]!;
        x[i] = size * (0.5 + (plane === 1 ? -pz : px) / width);
        y[i] = size * (plane === 2 ? 0.5 - pz / width : 1 - py / height);
        z[i] = (plane === 2 ? py : plane === 1 ? px : pz) * (reverse ? -1 : 1);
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
          const i = iy * size * PORTRAIT_VIEWS + ix + view * size;

          if (d < depth[i]!) continue;
          let t = 0;

          if (tex) {
            const tu = w * uv[2*a]! + u * uv[2*b]! + v * uv[2*c]!;
            const tx = Math.floor((tu - Math.floor(tu)) * tex.width);
            const tv = w * uv[2*a+1]! + u * uv[2*b+1]! + v * uv[2*c+1]!;
            const ty = Math.floor((tv - Math.floor(tv)) * tex.height);
            t = (ty * tex.width + tx) * 4;

            if (leaf && tex.pixels[t+3]! < 80) continue;
          }

          depth[i] = d;

          for (let k = 0; k < 3; k++) {
            const tint = w * color[a*4+k]! + u * color[b*4+k]! + v * color[c*4+k]!;
            const tile = tex ? linear[tex.pixels[t+k]!]! : 1;
            const paint = tex ? (leaf ? 0.37 + 1.04 * tile : tile * 1.68) : 1;
            pixels[4*i+k] = gamma[Math.min(2047, Math.round(2047 * paint * mat.color[k]! * tint))]!;
          }

          const nx = w * m.normals[3*a+horizontal]! + u * m.normals[3*b+horizontal]! + v * m.normals[3*c+horizontal]!;
          const ny = w * m.normals[3*a+vertical]! + u * m.normals[3*b+vertical]! + v * m.normals[3*c+vertical]!;
          relief[4*i] = Math.round(127.5 * (1 + right * nx));
          relief[4*i+1] = Math.round(127.5 * (1 + ny));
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

    return col < 0 || col >= size || row < 0 || row >= size ? -Infinity : depth[(PORTRAIT_VIEWS * row + 2) * size + col]!;
  };

  const skyRay = (x: number, y: number, z: number, radius: number) =>
    Math.min(1, Math.max(0, (roofAt(x, z) - y - radius * 0.45) / (radius + 0.3)));

  for (let view = 0; view < PORTRAIT_VIEWS; view++) for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const reverse = view >= 3, plane = reverse ? view - 3 : view;
    const index = (row * PORTRAIT_VIEWS + view) * size + col, front = depth[index]!;
    const coordinate = reverse ? -front : front;

    if (!Number.isFinite(front)) continue;
    const horizontal = (col + 0.5 - size * 0.5) * pixelMetres;
    const x = plane === 1 ? coordinate : horizontal;
    const z = plane === 2 ? (size * 0.5 - row - 0.5) * pixelMetres : plane === 1 ? -horizontal : coordinate;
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
      const delta = depth[index + dx + PORTRAIT_VIEWS * size * dy]! - front;

      return Math.max(-metres, Math.min(metres, delta));
    };

    const slope = (dx: number, dy: number, metres: number) => {
      const fine = neighbour(-dx, -dy, metres * 2) - neighbour(dx, dy, metres * 2);
      const coarse = neighbour(-3*dx, -3*dy, metres * 4) - neighbour(3*dx, 3*dy, metres * 4);

      return 0.38 * fine / metres + 0.15 * coarse / metres;
    };

    const leafX = relief[4*index] / 127.5 - 1, leafY = relief[4*index+1] / 127.5 - 1;
    const nx = leafX + 0.45 * slope(1, 0, pixelMetres);
    const ny = leafY + 0.45 * slope(0, -1, texelY);
    const length = Math.hypot(nx, ny, Math.sqrt(Math.max(0.001, 1 - leafX*leafX - leafY*leafY)));
    relief[4*index] = Math.round(127.5 * (1 + nx / length));
    relief[4*index+1] = Math.round(127.5 * (1 + ny / length));
    relief[4*index+2] = Math.round(255 * (plane === 2 ? front / height : 0.5 + front / width));
    relief[4*index+3] = 255;

    // Interpolate in linear light before returning to the atlas colour space.
    const skylight = (1.18 - occlusion * 0.075) ** (1 / 2.2);

    for (let k = 0; k < 3; k++) pixels[4*index+k] = Math.min(255, Math.round(pixels[4*index+k]! * skylight));
  }

  // One relief texel describes a cluster of leaves. Box-filter the covered
  // normals and alpha together so an empty neighbour adds no slope at the edge.
  const halfSize = size / 2, normals = new Uint8Array(PORTRAIT_VIEWS * halfSize * halfSize * 4);

  for (let y = 0; y < halfSize; y++) for (let x = 0; x < PORTRAIT_VIEWS * halfSize; x++) {
    const src = 4 * (2 * y * PORTRAIT_VIEWS * size + 2 * x), dst = 4 * (y * PORTRAIT_VIEWS * halfSize + x);
    const next = src + PORTRAIT_VIEWS * size * 4;

    for (const k of [0, 1, 2, 3]) normals[dst+k] = Math.round((relief[src+k]! + relief[src+4+k]! + relief[next+k]! + relief[next+4+k]!) * 0.25);
  }

  return { width, height, pixels, relief: normals };
}
