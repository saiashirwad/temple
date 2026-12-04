// Low colonies for ledges, exposed laterite seams and masonry joints.
// A wall specimen's +z faces the air and its root node touches the host.
import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { add, leaf, nrm, sc } from './foliage.ts';

const paint = (h: number): Mat => ({ color: hex(h), roughness: 0.72, pattern: P.PLAIN, doubleSided: true });
const moss = [0x495839, 0x526441, 0x64744b].map(paint);
const shoot = [0x416047, 0x657e45, 0x738450].map(paint);
const fibre = paint(0x51483b);

// A Kerala road or path cut shows the laterite profile: pale mottled lithomarge clay at the
// foot, iron-red vesicular laterite above it, dark humus-stained soil under the turf.
const soil = [0x8a7160, 0x84513a, 0x5a4232].map(h => ({ ...paint(h), pattern: P.LATERITE }));
const up: V3 = [0, 1, 0];

export function spikeMoss(b: Builder, r: () => number) {
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + r() * 0.6;
    const dx = Math.cos(a), dz = Math.sin(a);
    const base: V3 = [dx * r() * 0.16, 0, dz * r() * 0.12];
    b.blob(moss[i % 3]!, base, [0.08 + r() * 0.07, 0.02 + r() * 0.02, 0.06 + r() * 0.06], 6, 3, 0.31);
    const axis: V3 = [dx * 0.2, 0.06 + r() * 0.08, dz * 0.2];

    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      const node = add(base, sc(axis, t));

      for (const side of [-1, 1]) {
        const dir = nrm([dx - dz * side, 0.25, dz + dx * side]);
        leaf(b, shoot[i % 3]!, node, dir, up, 0.065 * (1 - t * 0.6), 0.023);
      }
    }
  }
}

/** Creeping fig shoots fan sideways across the wall and root at their nodes. */
export function wallRunner(b: Builder, r: () => number) {
  for (let stem = 0; stem < 4; stem++) {
    const spread = (stem - 1.5) * 0.31;
    const length = 0.42 + r() * 0.62;
    const nodes: V3[] = [];

    for (let i = 0; i <= 9; i++) {
      const t = i / 9, side = i % 2 ? 1 : -1;
      const p: V3 = [t * spread + Math.sin(t * 5 + stem) * t * 0.055, -t * length, 0.015 + t * 0.012];
      nodes.push(p);
      leaf(b, shoot[(stem + i) % 3]!, p, nrm([side, 0.28 - t, 0.4]), [0, 0.2, 1], 0.072 + r() * 0.058, 0.065);
    }

    b.sweep(fibre, nodes, nodes.map((_, i) => 0.008 - i * 0.00065), 3);
  }
}

export function peepalShoot(b: Builder, r: () => number) {
  const stem: V3 = [0.04, 0.48, -0.03];
  b.sweep(fibre, [[0, -0.025, 0], [0.012, 0.19, 0], stem], [0.012, 0.008, 0.003], 4);

  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + r() * 0.45;
    const dir: V3 = [Math.cos(a), 0, Math.sin(a)];
    const side: V3 = [-dir[2], 0, dir[0]];
    const node = sc(stem, 0.26 + i * 0.1);
    const base = add(node, add(sc(dir, 0.09), [0, 0.033, 0]));
    b.sweep(fibre, [node, base], [0.004, 0.002], 3);
    const end = add(base, add(sc(dir, 0.14), [0, -0.045, 0]));
    const tip = add(end, add(sc(dir, 0.036), [0, -0.037, 0]));

    for (const s of [-1, 1]) {
      const lobe = add(base, add(sc(dir, -0.025), sc(side, 0.036 * s)));
      const rim = add(base, add(sc(dir, 0.052), sc(side, 0.055 * s)));
      b.card(shoot[i % 3]!, base, lobe, rim, end, up);
      b.tri(shoot[i % 3]!, rim, end, tip, up);
    }
  }
}

/** A weathered shelf daylighting on a slope. Its back and both ends bury into
 * the hill. Fine roots emerge under the turf lip, down the exposed face. */
export function cutBank(b: Builder, r: () => number) {
  const cols = 18;
  let previous: V3[] = [];
  const ridgePhase = r() * 6.28;

  for (let i = 0; i <= cols; i++) {
    const x = (i / cols - 0.5) * 4;
    const rise = Math.sin(Math.PI * i / cols);
    const lip = rise * (0.56 + 0.12 * Math.sin(x * 3.5 + ridgePhase) + r() * 0.07) - 0.13;
    const nose = rise * (0.24 + 0.15 * Math.sin(x * 2.4 + ridgePhase));

    const row: V3[] = [
      [x, -0.66, nose + 0.36], [x, lip - 0.53, nose + 0.22 + r() * 0.06],
      [x, lip - 0.18, nose - 0.015], [x, lip, nose + 0.04], [x, lip - 0.15, -0.88],
    ];

    for (let k = 0; previous.length && k < 4; k++) {
      const mat = k < 3 ? soil[k]! : moss[i % 3]!;
      const a = previous[k]!, b0 = row[k]!, c = row[k + 1]!, d = previous[k + 1]!;
      b.tri(mat, a, b0, c);
      b.tri(mat, a, c, d);
    }

    previous = row;

    if (rise < 0.3) continue;
    const top = row[3]!;

    if (i % 4 === 2) b.with({ at: top, yaw: r() * 0.9 }, () => spikeMoss(b, r));

    for (let j = 0; j < 2; j++) {
      const root = add(top, [r() * 0.14, -0.012, 0.018]);
      const elbow = add(root, [r() * 0.08 - 0.04, -0.14, 0.024]);
      const end = add(elbow, [r() * 0.13 - 0.06, -rise * (0.12 + r() * 0.26), 0.16]);
      b.sweep(fibre, [root, elbow, end], [0.014, 0.009, 0.003], 4);
      b.sweep(fibre, [elbow, add(end, [-0.063, 0.06, 0.026])], [0.006, 0.001], 3);
    }
  }
}

/** A small tuft rooted in a vertical joint. The fronds arch toward local +z
 * so their divided silhouettes clear the wall all the way to their tips. */
export function jointFern(b: Builder, r: () => number) {
  for (let j = 0; j < 7; j++) {
    const a = (j / 6 - 0.5) * 2.95 + (r() - 0.5) * 0.18;
    const length = 0.32 + r() * 0.4;
    const axis: V3 = [Math.sin(a), 0, Math.cos(a)];
    const across: V3 = [axis[2], 0, -axis[0]];
    const at = (t: number) => add(sc(axis, t * length), [0, length * (1.24 * t - 1.48 * t * t), 0.016]);
    b.sweep(shoot[0]!, [at(0), at(0.33), at(0.67), at(1)], [0.008, 0.006, 0.004, 0.001], 3);

    for (let k = 1; k < 10; k++) {
      const t = k / 10;

      for (const sign of [-1, 1]) {
        const dir = nrm(add(sc(across, sign), sc(axis, 0.35 + t * 0.5)));
        const size = length * (0.06 + Math.sin(t * Math.PI) * 0.16);
        leaf(b, shoot[(j + k % 2) % 3]!, at(t), dir, up, size, size * 0.35);
      }
    }
  }
}

/** Centella spreads on stolons; single round, notched blades rise on long
 * petioles at their nodes. The lip scallops aim away from the basal notch. */
export function pennywort(b: Builder, r: () => number) {
  const phase = r() * Math.PI * 2;

  for (let j = 0; j < 4; j++) {
    const a = phase + j * 1.58;
    const along: V3 = [Math.cos(a), 0, Math.sin(a)];
    const across: V3 = [-along[2], 0, along[0]];
    const end = sc(along, 0.28 + r() * 0.15);
    b.sweep(shoot[0]!, [[0, 0.014, 0], add(end, [0, 0.021, 0])], [0.005, 0.003], 3);

    for (let k = 1; k <= 3; k++) {
      const base = sc(end, k / 3);
      const tip = add(base, [0, 0.075 + r() * 0.13, 0]);
      b.sweep(shoot[1]!, [base, tip], [0.0035, 0.002], 3);
      const radius = 0.045 + r() * 0.045;
      const mat = shoot[(j + k) % 3]!;
      let previous = tip;

      for (let l = 0; l <= 10; l++) {
        const angle = (l / 10 - 0.5) * 5.6;
        const reach = radius * (l % 2 ? 0.91 : 1);
        const rim = add(tip, add(sc(along, radius * 0.34 + reach * Math.cos(angle)), sc(across, reach * Math.sin(angle))));
        rim[1] += 0.013 * Math.cos(angle) - 0.005 * (l % 2);

        if (l) b.tri(mat, tip, previous, rim, up);
        previous = rim;
      }
    }
  }
}
