// Which placed props a walker bumps into, and the solid each one is. The Box3D bake
// (tools/build/static-colliders.ts) and the clearing of the townsfolk's routes (npc-plans.ts) both
// read this, so a bench is a wall to the player and a wall to a route. Props outside this
// catalogue have no collider.
import type { PropAt, V3 } from '../../render/geo.ts';
import type { Solid } from '../../math/solid.ts';

type PropCollider = { radius: number; height: number } | { halfExtents: V3 };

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

/** The solid of each placed prop that has one, with the prop's placement ID (its index in `props`). */
export function propSolids(props: readonly PropAt[]): { id: number; solid: Solid }[] {
  const out: { id: number; solid: Solid }[] = [];

  for (const [id, p] of props.entries()) {
    const k = PROPS.get(p.name);

    if (!k) continue;
    const sc = p.scale[0];

    if ('radius' in k) out.push({ id, solid: { kind: 'cyl', c: p.at, r: k.radius * sc, h: k.height * sc } });
    else {
      const h = k.halfExtents;
      out.push({ id, solid: { kind: 'box', c: [p.at[0], p.at[1] + h[1] * sc, p.at[2]], h: [h[0] * sc, h[1] * sc, h[2] * sc], yaw: p.yaw } });
    }
  }

  return out;
}
