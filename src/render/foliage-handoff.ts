import type { instances, passes } from '@typegpu/kit';
import { d, tgpu } from 'typegpu';

// Culling and single-sample passes read zero. In the four-sample fragment
// mask, both LODs read the same sub-sample offset for this screen pixel.
export const handoffPhase = tgpu.privateVar(d.f32);

const pixelRank = (position: d.v4f) => {
  'use gpu';
  const x = d.u32(position.x) & 3;
  const y = d.u32(position.y) & 3;
  const a = x ^ y;

  return d.f32(((a & 1) << 3) | ((y & 1) << 2) | (a & 2) | (y >> 1));
};

export function foliageHandoff(renderer: instances.Renderer): passes.Compound {
  return {
    build(into) {
      if (into.samples !== 4) return renderer.build(into);
      const phased: passes.Into = Object.create(into);

      phased.pipeline = (drawing, cfg) => {
        const mask = drawing.sampleMask;

        if (!mask) return into.pipeline(drawing, cfg);

        return into.pipeline({ ...drawing, sampleMask: (vertex, pixel) => {
          'use gpu';
          handoffPhase.$ = (pixelRank(vertex.position) - 7.5) / 64;

          return mask(vertex, pixel);
        } }, cfg);
      };

      return renderer.build(phased);
    },
  };
}

/** Reserve complementary shadow texels while the two casters overlap. The
 * kit's single-sample depth pass ordinarily switches at the band centre. */
export function foliageShadow(renderer: instances.Renderer, nearShare: (row: number) => number, near: boolean): passes.Compound {
  return {
    build(into) {
      const phased: passes.Into = Object.create(into);

      phased.pipeline = (drawing, cfg) => {
        const cut = drawing.cutout;

        return into.pipeline({ ...drawing, cutout: vertex => {
          'use gpu';
          // SAFETY: both foliage casters use kit instance surfaces, whose cast vertex carries its row.
          const row = (vertex as instances.Corner).row;
          const threshold = (pixelRank(vertex.position) + 0.5) / 16;
          const owned = threshold < nearShare(row);

          return owned !== near || (cut ? cut(vertex) : false);
        } }, cfg);
      };

      return renderer.build(phased);
    },
  };
}
