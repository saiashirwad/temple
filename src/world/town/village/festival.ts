// The season on the houses' fronts: Thrikarthika's clay lamps and the Christmas star.

import { hex, type Mat, P, type V3 } from '../../../render/geo.ts';
import { M } from '../../../content/world.ts';
import { SEASON } from '../../../content/interiors.ts';
import { type Ctx, GLOBE, gy, H, interiorDice, WINDOW, world } from './shared.ts';

const CHIRATH: Mat = { color: hex(0x8a4226), roughness: 0.9, pattern: P.PLAIN };

/** Oil-soaked and sooted at the lip where the wick lies. */
const CHIRATH_OLD: Mat = { color: hex(0x4a2a1c), roughness: 0.7, pattern: P.PLAIN };

/**
 * Thrikarthika: rows of clay lamps (chirath) lit at dusk along the front compound wall's coping
 * (either side of the gate), on the gate posts of an old house, at both ends of every front
 * step and along the veranda's edge by the steps, and at the corners of the tulsi thara. Each is
 * a pressed terracotta saucer with a pinched spout and a cotton wick in coconut oil; a few have
 * gone out. Three lights at most: one per half wall, one for the steps and veranda.
 */
export function karthika(c: Ctx, hw: number, front: number, wall: { gate: number; top: number } | null, posts: boolean) {
  const { b, p } = c;
  const K = SEASON.karthika;
  const dr = interiorDice(p, 9);
  const L = K.light;

  const chirath = (x: number, y: number, z: number) => {
    const yaw = dr() * 6.28;
    const out = dr() < 0.08;
    const sx = Math.sin(yaw) * K.radius * 0.75;
    const sz = Math.cos(yaw) * K.radius * 0.75;
    const rr = K.radius * (0.85 + dr() * 0.3);
    b.lathe(dr() < 0.4 ? CHIRATH_OLD : CHIRATH, [x, y, z], [[0, 0], [rr * 0.55, 0.002], [rr, 0.018], [rr * 0.94, 0.024], [rr * 0.6, 0.014], [0, 0.014]], 6);

    if (!out) b.seeded(dr() * 0.45, () => b.flame(M.flame, [x + sx, y + 0.02, z + sz], K.flame[0] + dr() * (K.flame[1] - K.flame[0])));
  };

  const light = (pts: V3[]) => {
    if (!pts.length) return;
    const m = pts.reduce<V3>((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length, a[2] + q[2] / pts.length], [0, 0, 0]);
    c.lamps.push({ position: world(c, m[0], m[1] + 0.12, m[2]), color: [L.color[0], L.color[1], L.color[2]], intensity: L.intensity, range: L.range, kind: 'oil', seed: Math.round(dr() * 45) / 100 });
  };

  b.open(() => {
    // Along the front wall's coping, segment by segment as yardWall laid it, clear of the posts
    if (wall) {
      const n = Math.max(1, Math.round((2 * hw) / 2.2));
      const half = hw / n;

      for (const s of [-1, 1]) {
        const pts: V3[] = [];

        for (let i = 0; i < n; i++) {
          const mx = -hw + (2 * i + 1) * half;

          if (Math.sign(mx) !== s || Math.abs(mx) < wall.gate / 2 + 0.2) continue;
          const top = gy(c, mx, front) + wall.top + 0.08;

          for (let x = mx - half + K.spacing / 2; x < mx + half; x += K.spacing) {
            if (Math.abs(x) < wall.gate / 2 + 0.5 || Math.abs(x) > hw - 0.15) continue;
            chirath(x, top, front);
            pts.push([x, top, front]);
          }
        }

        if (posts) {
          const x = s * (wall.gate / 2 + 0.2);
          const g = gy(c, x, front) + Math.max(1.7, wall.top + 0.3) + 0.09;
          chirath(x, g, front);
        }

        light(pts);
      }
    }

    // Both ends of each front step, and a row along the veranda's edge either side of the flight
    const pts: V3[] = [];

    for (const f of c.flights) {
      for (const [y, z] of f.treads) for (const s of [-1, 1]) {
        chirath(f.x + s * (f.w - 0.09), y, z + 0.05);
        pts.push([f.x, y, z]);
      }

      // (a concrete house's plinth stands 5 cm above the top its steps were drawn to)
      const lip = p.kind === 'concrete' || p.kind === 'storey' ? 0.05 : 0;

      for (let x = f.x - f.w - K.reach; x <= f.x + f.w + K.reach + 1e-3; x += K.spacing) chirath(x, f.top + lip, f.z - 0.06);
      pts.push([f.x, f.top, f.z]);
    }

    light(pts);

    // The tulsi thara's four corners
    const t = c.tulsiAt;

    if (t) for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) chirath(t[0] + dx * 0.27, t[1] + 0.85, t[2] + dz * 0.27);
  });
}

/** The town's glows a paper star shares, by its paper: the Sacred Heart lamp's red, the gate globes' white-gold, a lit window's amber. */
const STAR_GLOW: Record<'red' | 'white' | 'amber', Mat> = { red: { color: [0, 0, 0], roughness: 1, emission: [8, 0.6, 0.3], pattern: P.BULB }, white: GLOBE, amber: WINDOW };

/**
 * An Advent star (nakshatram) already up on a Christian veranda: glazed paper on a bamboo frame,
 * five-pointed and fat, a bulb inside on a flex from the veranda's plug point, hung by a string
 * from the rafters beside the veranda light, turning a little; tissue tails off its lower points.
 */
export function christmasStar(c: Ctx) {
  const { b, p } = c;
  const at = c.porch;

  if (!at) return;
  const S = SEASON.christmasStar;
  const dr = interiorDice(p, 11);
  let roll = dr();
  const [kind, , tint] = S.paper.find(([, w]) => (roll -= w) < 0) ?? S.paper[0]!;
  const R = (S.size[0] + dr() * (S.size[1] - S.size[0])) / 2;
  const hut = p.kind === 'hut';
  // Off to the side of the door, clear of heads: a hut's low eave puts it out by the corner post
  const cx = at[0] + (hut ? 1 : dr() < 0.5 ? -1 : 1) * (hut ? 1.0 : 0.75);
  const cz = at[2] + 0.3;
  const hook = at[1] + 0.1;
  const cy = hook - 0.1 - R;
  const seed = Math.round(dr() * 45) / 100;
  const tail = S.tails.map((h) => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true }) satisfies Mat);
  b.open(() => b.with({ at: [cx, cy, cz], yaw: (dr() - 0.5) * 0.6 }, () => {
    const rim: V3[] = [];

    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const rr = i % 2 ? R * 0.42 : R;
      rim.push([Math.sin(a) * rr, Math.cos(a) * rr, 0]);
    }

    // Fat as the paper stars are: the centre stands out a third of the radius front and back
    const depth = R * 0.32;
    b.seeded(seed, () => {
      for (let i = 0; i < 10; i++) {
        const q0 = rim[i]!;
        const q1 = rim[(i + 1) % 10]!;
        const mx = q0[0] + q1[0];
        const my = q0[1] + q1[1];
        b.tri(STAR_GLOW[kind], [0, 0, depth], q0, q1, [mx, my, R]);
        b.tri(STAR_GLOW[kind], [0, 0, -depth], q1, q0, [mx, my, -R]);
      }
    });
    b.bar(H.rope, [0, R, 0], [0, hook - cy, 0], 0.002);

    // The tails from the two lower points, a strip each, fluttering a little out of line
    for (const i of [4, 6]) {
      const q = rim[i]!;
      const len = 0.3 + dr() * 0.2;
      b.box(tail[Math.floor(dr() * tail.length)]!, [q[0], q[1] - len / 2, (dr() - 0.5) * 0.04], [0.02, len / 2, 0.001]);
    }
  }));
  c.lamps.push({ position: world(c, cx, cy, cz), color: [tint[0], tint[1], tint[2]], intensity: S.light.intensity, range: S.light.range, kind: 'bulb', seed });
}
