// Leaf-by-leaf building blocks shared by every tree and plant: clumps of leaf cards whose normals
// lean out of the crown so it shades as one soft mass, palm fronds with real leaflets, and
// tattered banana leaves.

import { Builder, P, type Mat, type V3 } from '../../render/geo.ts';

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const sc = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const nrm = (a: V3): V3 => sc(a, 1 / (len(a) || 1));
export const crs = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A random unit vector. */
export const unit = (r: () => number): V3 => {
  const y = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - y * y);

  return [Math.cos(a) * s, y, Math.sin(a) * s];
};

/** One leaf: a pointed oval from `base` along `along`, its face turned to `normal`. */
export function leaf(b: Builder, mat: Mat, base: V3, along: V3, normal: V3, length: number, width: number) {
  const side = nrm(crs(along, normal));
  const mid = add(base, sc(along, length * 0.42));
  const tip = add(base, sc(along, length));
  // Folded a little along the midrib, the two halves dipping, so it catches light like a leaf
  // and not a flat chip of card
  const dip = sc(normal, -width * 0.22);
  b.card(mat, base, add(add(mid, sc(side, width / 2)), dip), tip, add(add(mid, sc(side, -width / 2)), dip), normal, [0.5, 0, 0.5, 1]);
}

export interface Clump {
  c: V3;
  r: number;
  /** Radius scale per axis, default [1, 0.82, 1]: flat pads, tall plumes, long sprays. */
  s?: V3;
}

/**
 * Makes a crown's clumps uneven the way a real tree's are: sizes and shapes varied, a few left
 * out so bare limbs show, and the whole crown reaching toward the open side (`yaw`), fuller
 * there and thinner on the shaded side.
 */
export function uneven(clumps: Clump[], r: () => number, o: { base: V3; yaw: number; lean?: number; drop?: number; jitter?: number; s?: V3; sj?: number }): Clump[] {
  const L: V3 = [Math.sin(o.yaw), 0, Math.cos(o.yaw)];
  const lean = o.lean ?? 0.2;
  const s0 = o.s ?? [1, 0.82, 1];
  const sj = o.sj ?? 0.3;
  const out: Clump[] = [];

  for (const k of clumps) {
    const rel = sub(k.c, o.base);
    const lit = dt(nrm([rel[0], 0, rel[2]]), L);

    // Thinner on the shaded side, never down to nothing
    if (out.length > 1 && r() < (o.drop ?? 0.12) * (1 - lit)) continue;
    const up = Math.max(rel[1], 0);
    const c = add(k.c, sc(L, lean * up * 0.25));
    const rr = k.r * (1 + ((r() - 0.5) * 2 * (o.jitter ?? 0.25))) * (1 + lit * lean * 0.5);
    const s: V3 = [s0[0] * (1 + (r() - 0.5) * sj), s0[1] * (1 + (r() - 0.5) * sj), s0[2] * (1 + (r() - 0.5) * sj)];
    out.push({ c, r: rr, s });
  }

  return out;
}

/**
 * A palm frond in the frond's own frame: the rachis arches out along +x, leaflets in a V either
 * side along z, each bending down at its outer half.
 */
export function frond(b: Builder, mat: Mat, rib: Mat, base: V3, yaw: number, rise: number, length: number, droop: number, opts: { leaflets?: number; reach?: number; width?: number; wear?: () => number } = {}) {
  const K = opts.leaflets ?? 28;
  const reach = opts.reach ?? 0.95;
  const width = opts.width ?? 0.05;
  const at = (u: number): V3 => [u * length, u * length * rise - droop * u * u * length, 0];
  b.withBlade({ at: base, yaw }, length, () => {
    const spine: V3[] = [];
    const radii: number[] = [];

    for (let i = 0; i <= 10; i++) {
      spine.push(at(i / 10));
      radii.push(0.035 * (1 - i / 11));
    }

    b.sweep(rib, spine, radii, 3);

    for (let k = 0; k < K; k++) {
      const u = 0.07 + (0.93 * k) / K;
      const p = at(u);
      const T = nrm(sub(at(Math.min(u + 0.01, 1)), at(u - 0.01)));
      const L = (reach * Math.pow(Math.sin(Math.PI * u**0.86), 0.5) * (1 - 0.45 * u) + 0.12) * (opts.wear ? 0.7 + 0.3 * opts.wear() : 1);

      for (const s of [-1, 1]) {
        if (opts.wear && opts.wear() < 0.06) continue;
        // Each leaflet leaves the rachis angled toward the tip, then hangs in a soft curve, more
        // limply toward the frond's end, no two quite alike, narrowing to a point
        const h = Math.abs(Math.sin(k * 12.9898 + s * 78.233 + length * 3.1) * 43758.5453) % 1;
        const sag = 0.12 + 0.4 * u * u + (h - 0.5) * 0.15;
        // Leaflets stand out from the rachis nearly square to it, in a shallow V
        const side = nrm(crs(T, [0, 1, 0]));
        const lift = nrm(crs(side, T));
        const d1 = nrm(add(add(sc(T, 0.28 + (h - 0.5) * 0.2), sc(side, s)), sc(lift[1] < 0 ? sc(lift, -1) : lift, 0.38 - 0.2 * u)));
        const d2 = nrm(add(d1, [0, -0.55 * sag, 0]));
        const d3 = nrm(add(d2, [0, -1.4 * sag, 0]));
        const p1 = add(p, sc(d1, L * 0.36));
        const p2 = add(p1, sc(d2, L * 0.34));
        const p3 = add(p2, sc(d3, L * 0.3));

        const up = (dir: V3) => {
          const m = nrm(crs(dir, T));

          return m[1] < 0 ? sc(m, -1) : m;
        };

        const w = sc(T, width);
        b.card(mat, p, add(p, sc(w, 0.8)), add(p1, w), p1, up(d1), [0, 0, 1, 0.36]);
        b.card(mat, p1, add(p1, w), add(p2, sc(w, 0.85)), p2, up(d2), [0, 0.36, 1, 0.7]);
        b.card(mat, p2, add(p2, sc(w, 0.85)), add(p3, sc(w, 0.15)), p3, up(d3), [0, 0.7, 1, 1]);
      }
    }
  });
}

/**
 * A banana leaf. The midrib rises from the stalk and arches over, the blade's halves hang a
 * little down from it, and the wind has torn it into slits from the edge toward the rib, some
 * slits wide open, some strips folded down. Each strip is two cards so its outer edge curls.
 */
export function bananaLeaf(b: Builder, mat: Mat, base: V3, yaw: number, lift: number, length: number, r: () => number, opts: { tatter?: number; width?: number; hang?: number } = {}) {
  const tatter = opts.tatter ?? 0.5;
  const W = opts.width ?? 0.3;
  const hang = opts.hang ?? 0.75;
  const at = (u: number): V3 => [u * length * 0.92, lift * u * length - u * u * length * hang, 0];
  const width = (u: number) => W * Math.pow(Math.sin(Math.PI * Math.min(0.06 + u * 0.98, 1)), 0.55) * (1 - 0.25 * u);
  b.withBlade({ at: base, yaw }, length, () => {
    // The midrib, thick at the base
    const spine: V3[] = [];
    const radii: number[] = [];

    for (let i = 0; i <= 8; i++) {
      spine.push(at(i / 8));
      radii.push(0.022 * (1 - i / 9));
    }

    b.sweep({ ...mat, pattern: P.PLAIN }, spine, radii, 3);
    const strips = 22;

    for (const s of [-1, 1]) {
      let u0 = 0.04;

      for (let i = 0; i < strips; i++) {
        const step = (0.96 / strips) * (0.7 + r() * 0.6);
        const u1 = Math.min(u0 + step, 1);
        const torn = r() < tatter;
        const shrink = torn ? 0.003 + r() * 0.01 : 0;
        const ua = u0;
        const ub = u1 - shrink;
        u0 = u1;

        if (ub <= ua) continue;
        const missing = torn && r() < 0.12;
        const reach = missing ? 0.25 + r() * 0.3 : 1;
        const fold = torn ? 0.15 + r() * 0.5 : 0.08;

        const pts = (u: number, k: number): V3 => {
          const a = at(u);
          const w = width(u) * reach * k;
          const T = nrm(sub(at(Math.min(u + 0.01, 1)), at(Math.max(u - 0.01, 0))));
          // across the blade, sloping down from the rib, more steeply further out
          const drop = w * (0.18 + fold * k) + (k > 0.6 ? (k - 0.6) * w * fold : 0);

          return add(add(a, [0, -drop, s * w]), sc(T, -k * w * 0.12));
        };

        // Four bands across: each strip arches gently, its outer edge curling under
        const K = [0, 0.3, 0.6, 0.82, 1];
        const up = (n: V3) => (n[1] * s < 0 ? sc(n, -1) : n);

        for (let j = 0; j < K.length - 1; j++) {
          const a0 = pts(ua, K[j]!), b0 = pts(ub, K[j]!);
          const a1 = pts(ua, K[j + 1]!), b1 = pts(ub, K[j + 1]!);
          // Lean each band's normal toward the rib so the light rolls across rather than steps
          const n = nrm(crs(sub(b0, a0), sub(a1, a0)));
          const roll = nrm(add(up(n), [0, 0.35, 0]));
          b.card(mat, a0, a1, b1, b0, roll, [0.5 + s * 0.5 * K[j]!, ua, 0.5 + s * 0.5 * K[j + 1]!, ub]);
        }
      }
    }
  });
}
