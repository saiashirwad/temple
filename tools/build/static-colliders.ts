import type { PropAt, V3 } from '../../src/render/geo.ts';
import type { Solid } from '../../src/math/solid.ts';
import { heightAt } from '../../src/world/terrain.ts';

type PropCollider = { radius: number; height: number } | { halfExtents: V3 };

/** Heavy props a walker bumps into. Props outside this catalogue have no collider. */
const PROPS = new Map<string, PropCollider>([
  ['monobloc', { radius: 0.3, height: 0.85 }],
  ['bench', { halfExtents: [0.85, 0.25, 0.22] }],
  ['crate', { halfExtents: [0.25, 0.15, 0.2] }],
  ['planter', { radius: 0.25, height: 0.5 }],
  ['pole1', { radius: 0.16, height: 8 }],
  ['pole2', { radius: 0.16, height: 8 }],
  ['pole3', { radius: 0.16, height: 8 }],
  ['lpg', { radius: 0.17, height: 0.6 }],
  ['tyre', { radius: 0.35, height: 0.3 }],
  ['gallon', { radius: 0.15, height: 0.45 }],
]);

// The last word is the render placement ID, or -1 for merged architecture.
export function bakeColliders(solids: Solid[], props: PropAt[]) {
  const rows: number[] = [];
  const staticBox = (c: V3, h: V3, yaw: number, id = -1) => rows.push(0, ...c, ...h, yaw, id);
  const staticCylinder = (c: V3, radius: number, height: number, id = -1) => rows.push(1, ...c, radius, height, 0, 0, id);

  for (const s of solids) {
    const g = heightAt(s.c[0], s.c[2]);
    const lo = s.kind === 'box' ? s.c[1] - s.h[1] : s.c[1];
    const hi = s.kind === 'box' ? s.c[1] + s.h[1] : s.c[1] + s.h;

    // Only what stands between the ground and head height, and isn't buried
    if (!(s.kind === 'box' && s.high) && (lo > g + 2.0 || hi < g + 0.1)) continue;

    if (s.kind === 'box') staticBox(s.c, s.h, s.yaw);
    else staticCylinder(s.c, s.r, s.h);
  }

  for (const [id, p] of props.entries()) {
    const k = PROPS.get(p.name);

    if (!k) continue;
    const sc = p.scale[0];

    if ('radius' in k) staticCylinder(p.at, k.radius * sc, k.height * sc, id);
    else {
      const h = k.halfExtents;
      staticBox([p.at[0], p.at[1] + h[1] * sc, p.at[2]], [h[0] * sc, h[1] * sc, h[2] * sc], p.yaw, id);
    }
  }

  return Float64Array.from(rows);
}
