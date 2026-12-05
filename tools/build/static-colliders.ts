import type { PropAt } from '../../src/render/geo.ts';
import type { Solid } from '../../src/math/solid.ts';
import { propSolids } from '../../src/world/town/prop-solids.ts';
import { heightAt } from '../../src/world/terrain.ts';

// The last word is the render placement ID, or -1 for merged architecture.
export function bakeColliders(solids: Solid[], props: PropAt[]) {
  const rows: number[] = [];
  const add = (s: Solid, id: number) => (s.kind === 'box' ? rows.push(0, ...s.c, ...s.h, s.yaw, id) : rows.push(1, ...s.c, s.r, s.h, 0, 0, id));

  for (const s of solids) {
    const g = heightAt(s.c[0], s.c[2]);
    const lo = s.kind === 'box' ? s.c[1] - s.h[1] : s.c[1];
    const hi = s.kind === 'box' ? s.c[1] + s.h[1] : s.c[1] + s.h;

    // Only what stands between the ground and head height, and isn't buried
    if (!(s.kind === 'box' && s.high) && (lo > g + 2.0 || hi < g + 0.1)) continue;
    add(s, -1);
  }

  for (const { id, solid } of propSolids(props)) add(solid, id);

  return Float64Array.from(rows);
}
