import dressing from '../../content/surface-dressing.json';
import { herbs } from '../../content/plants.ts';
import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { add, leaf, nrm, sc } from './foliage.ts';

const leafMat = (color: number, pattern: number = P.LEAVES): Mat => ({ color: hex(color), roughness: 0.68, pattern, doubleSided: true });
const green = [leafMat(0x386439), leafMat(0x679048), leafMat(0x467c40)];
const shadeLeaves = [0x315b34, 0x427345, 0x658947, 0x487d44].map(color => leafMat(color, P.VEINED_LEAF));
const stalk = leafMat(0x71864c, P.PLAIN);
const spore = leafMat(0x937647, P.PLAIN);
const pink = leafMat(0xdb83a4, P.FLOWER);
const bark = leafMat(0x6c5544, P.BARK);
const litter = dressing.leafColours.map(h => leafMat(parseInt(h, 16), P.LEAF_MOULD));
const fresh = leafMat(parseInt(dressing.freshLeafColour, 16), P.LEAF_MOULD);
const polar = (a: number, reach: number, y: number): V3 => [Math.cos(a) * reach, y, Math.sin(a) * reach];

/** Two basal lobes sweep behind the petiole insertion on each side of the midrib. */
function heart(b: Builder, mat: Mat, node: V3, yaw: number, length: number, slope: number) {
  const axis = polar(yaw, length, -length * slope);
  const side = polar(yaw + Math.PI / 2, length, 0);
  const point = (u: number, v: number, lift: number) => add(node, add(sc(axis, u), add(sc(side, v), [0, lift * length, 0])));
  const normal = nrm(polar(yaw, slope, 1));

  for (const s of [-1, 1]) {
    const notch = point(-0.18, 0.07 * s, 0.082);
    const lobe = point(-0.27, 0.25 * s, 0.13);
    const arc = point(-0.13, 0.41 * s, 0.12);
    const rim = point(0.13, 0.46 * s, 0.086);
    const shoulder = point(0.52, 0.34 * s, -0.04);
    const taper = point(0.76, 0.165 * s, -0.11);
    const spine = point(0.4, 0, -0.018);
    const tip = point(1, 0, -0.19);
    b.tri(mat, node, notch, lobe, normal);
    b.card(mat, node, lobe, arc, rim, normal);
    b.card(mat, node, rim, shoulder, spine, normal);
    b.card(mat, spine, shoulder, taper, tip, normal);
  }

  b.sweep(stalk, [node, point(0.4, 0, -0.012), point(0.96, 0, -0.17)], [length * 0.01, length * 0.006, 0.001], 3);
}

export function taro(b: Builder, r: () => number) {
  for (let i = 0; i < 8; i++) {
    const yaw = i * 2.4 + r() * 0.5;
    const age = (i + r()) / 8;
    const h = herbs.taro.height * (0.57 + age * 0.65);
    const end = polar(yaw, h * (0.8 - age * 0.53), h);
    b.sweep(stalk, [[0, 0, 0], [end[0] * 0.34, h * 0.53, end[2] * 0.34], end], [0.023, 0.017, 0.008], 5);
    heart(b, green[i % 3]!, end, yaw, herbs.taro.leaf * (0.8 + r() * 0.48), 0.7 - age * 0.47);
  }
}

export function graminoid(b: Builder, r: () => number, kind: 'sedge' | 'tuft') {
  const spec = herbs[kind];
  const tall = spec.height * (0.77 + r() * 0.48);
  const phase = r() * 6.28;

  for (let i = 0; i < spec.blades; i++) {
    const yaw = phase + i * 2.4 + r() * 0.38;
    const origin = polar(yaw, r() * 0.09, -0.018);
    const h = tall * (0.53 + r() * 0.54);
    const reach = 0.22 + r() * 0.72;
    const at = (t: number) => add(origin, polar(yaw, h * reach * t * t, h * (1.75 * t - (0.72 + reach * 0.32) * t * t)));
    const across = polar(yaw + Math.PI / 2, spec.width * (0.37 + r() * 0.34), 0);

    for (let j = 0; j < 4; j++) {
      const t = j / 4, u = (j + 1) / 4;
      const p = at(t), q = at(u);
      const a = sc(across, 1 - t * t), c = sc(across, 1 - u * u);
      b.card(green[i % 3]!, add(p, a), add(p, sc(a, -1)), add(q, sc(c, -1)), add(q, c), nrm(polar(yaw, 1 - t, t + 0.1)));
    }

    if (kind === 'sedge' && i < 4) {
      const top = add(origin, polar(yaw, 0.09, h * 1.25));
      b.sweep(stalk, [origin, top], [0.005, 0.003], 3);

      for (let k = 0; k < 6; k++) {
        const dir = nrm(polar(yaw + k, 1, 0.38));
        const head = add(top, sc(dir, 0.052 + r() * 0.025));
        b.sweep(stalk, [top, head], [0.002, 0.001], 3);
        b.blade(spore, head, dir, [0, 1, 0], 0.038, 0.012);
      }
    }
  }
}

export function swordFern(b: Builder, r: () => number) {
  const count = 8 + Math.floor(r() * 4);

  for (let j = 0; j < count; j++) {
    const yaw = j * 2.4 + r() * 0.4;
    const length = herbs.fern.length * (0.65 + r() * 0.56);
    const rise = 1.25 + r() * 0.72;
    const at = (t: number) => polar(yaw, length * t, 0.03 + length * (rise * t - 1.16 * t * t));
    b.sweep(stalk, [at(0), at(0.25), at(0.5), at(0.75), at(1)], [0.009, 0.007, 0.005, 0.003, 0.001], 3);

    for (let k = 1; k <= herbs.fern.pinnae; k++) {
      for (const s of [-1, 1]) {
        const t = (k + (s + 1) * 0.14) / (herbs.fern.pinnae + 1);
        const dir = nrm(polar(yaw + s * (1.4 - 0.58 * t), 1, 0.23 - 0.34 * t));
        const l = length * (0.03 + 0.16 * Math.sin(Math.PI * t ** 0.72));
        leaf(b, green[(j + k % 2) % 3]!, at(t), dir, [0, 1, 0], l, l * 0.26);
      }
    }
  }
}

export function nestFern(b: Builder, r: () => number) {
  // A fallen fork traps humus where the fern takes root.
  const base: V3 = [0.06, 0.38, 0.04];
  b.sweep(bark, [[-0.78, 0.12, -0.26], [0, 0.21, 0], [0.72, 0.26, 0.12]], [0.16, 0.19, 0.1], 8);
  b.sweep(bark, [[0, 0.21, 0], [0.22, 0.46, 0.19], [0.3, 0.52, 0.24]], [0.12, 0.077, 0.06], 6);

  for (let k = 0; k < herbs.nest.leaves; k++) {
    const a = k * 2.4 + r() * 0.4;
    const age = k / herbs.nest.leaves;
    const dir = nrm(polar(a, 0.37 + age * 0.85, 1.36 - age * 0.85));
    const len = herbs.nest.length * (0.6 + age * 0.49 + r() * 0.14);
    b.blade(green[k % 3]!, add(base, polar(a, 0.028, 0)), dir, nrm(polar(a, -dir[1], 1)), len, len * 0.17, 0.37, 0.65);
  }
}

export function mimosa(b: Builder, r: () => number) {
  for (let j = 0; j < herbs.mimosa.runners; j++) {
    const a = j * 2.4 + r() * 0.7;
    const end = polar(a, herbs.mimosa.length * (0.64 + r() * 0.62), 0.06 + r() * 0.08);
    b.sweep(stalk, [[0, 0.015, 0], end], [0.004, 0.002], 3);

    for (let k = 1; k <= 5; k++) {
      const node = sc(end, k / 5);
      const axis = polar(a + (k % 2 ? 1 : -1), 0.09, 0.045);

      for (const s of [-1, 1]) {
        const rib = add(axis, polar(a + s * 1.5, 0.034, 0));
        b.sweep(stalk, [node, add(node, rib)], [0.002, 0.001], 3);

        for (let n = 1; n <= 6; n++) {
          const p = add(node, sc(rib, n / 7));

          for (const sign of [-1, 1]) leaf(b, green[j % 3]!, p, nrm([-rib[2] * sign, 0.013, rib[0] * sign]), [0, 1, 0], 0.024, 0.009);
        }
      }
    }

    const puff = add(end, [0, 0.055, 0]);
    b.sweep(stalk, [end, puff], [0.003, 0.002], 3);
    b.blob(pink, puff, [0.022, 0.019, 0.022], 7, 4, 0.3);
  }
}

export function leafLitter(b: Builder, r: () => number) {
  // Broad corrugated teak, narrow mango and rounder jackfruit blades, pressed
  // into an overlapping mat. The rachis keeps the torn palm leaflets in pairs.
  for (let i = 0; i < 12; i++) {
    const yaw = r() * 6.28;
    const base = polar(r() * 6.28, r() ** 1.5 * 0.48, 0.027 + r() * 0.015);
    const species = i % 3;
    const length = [0.39, 0.23, 0.18][species]! * (0.72 + r() * 0.43);
    const width = length * [0.28, 0.13, 0.25][species]!;
    const mat = r() < 0.055 ? fresh : litter[Math.floor(r() * litter.length)]!;

    const point = (t: number, side: number): V3 => {
      const span = Math.sin(Math.PI * t ** (species === 2 ? 1.3 : 1)) ** 0.75;

      return add(base, add(polar(yaw, length * t, span * 0.014),
        polar(yaw + 1.57, width * span * side, -Math.abs(side) * span * 0.013)));
    };

    for (let j = 0; j < 4; j++) {
      const t = j / 4, u = (j + 1) / 4;

      for (const side of [-1, 1]) b.card(mat, point(t, 0), point(t, side), point(u, side), point(u, 0), [0, 1, 0]);
    }
  }

  const stem = (t: number): V3 => [0.48 * t - 0.26, 0.032 + t * 0.013, 0.16 - t * 0.1];
  b.sweep(bark, [stem(0), stem(0.6), stem(1)], [0.007, 0.005, 0.003], 4);

  for (let j = 1; j < 8; j++) {
    for (const sign of [-1, 1]) {
      const dir = nrm([0.6, 0.018, sign]);
      leaf(b, litter[j % litter.length]!, stem(j / 9), dir, [0, 1, 0], 0.08 + r() * 0.15, 0.019);
    }
  }

  b.sweep(bark, [[-0.18, 0.032, -0.26], [0.06, 0.042, -0.14], [0.2, 0.033, -0.16]], [0.009, 0.006, 0.002], 4);
  b.blob(litter[2]!, [0.08, 0.045, -0.19], [0.052, 0.018, 0.019], 6, 3, 0.14);
}

/** Pepper on a dead standard, pothos against the +z face of a wall with a projecting plinth. */
export function climber(b: Builder, r: () => number, kind: 'pepper' | 'pothos', standard = true) {
  const spec = herbs[kind];
  const pepper = kind === 'pepper';
  const phase = r() * 6.28;
  const height = spec.height * (0.87 + r() * 0.17);

  if (pepper && standard) b.sweep(bark, [[0, -0.12, 0], [0.04, height * 0.49, 0], [0.08, height + 0.18, 0]], [0.106, 0.086, 0.064], 8);

  for (let j = 0; j < 2; j++) {
    const nodes: V3[] = [];

    for (let k = 0; k <= spec.nodes; k++) {
      const t = k / spec.nodes, y = height * t * (1 - j * 0.24);
      const a = phase + j * 2.4 + t * 4.3;
      const radial = polar(a, 0.105 - t * 0.032, y);
      const node: V3 = pepper ? add(radial, [0.08 * t, 0, 0]) : [Math.sin(a + t * 2) * 0.28 + (j - 0.5) * t * 0.76, y, y <= 0.62 ? 0.093 : 0.014];

      if (!pepper && nodes.length && nodes[nodes.length - 1]![1] < 0.6 && y > 0.6) {
        nodes.push([node[0], 0.607, 0.093], [node[0], 0.617, 0.014]);
      }

      nodes.push(node);
      const yaw = pepper ? a + (k % 2 ? 0.8 : -0.8) : k % 2 ? 0.8 + r() * 0.52 : 1.9 + r() * 0.5;
      const end = add(node, polar(yaw, 0.055 + t * 0.057, 0.037));
      b.sweep(stalk, [node, end], [0.005, 0.003], 3);
      heart(b, green[(j + k) % 3]!, end, yaw, (pepper ? 0.12 : 0.21) * (0.8 + t * 0.5), 0.5 + r() * 0.43);

      if (pepper && k % 3 === 2) {
        const axis = polar(a + (j ? 0.62 : -0.46), (0.19 + r() * 0.16) * (1.1 - t * 0.36), 0.06);
        const tip = add(node, axis);
        b.sweep(stalk, [node, tip], [0.005, 0.002], 3);

        for (let n = 1; n <= 3; n++) {
          const direction = a + (n % 2 ? 0.91 : -1.1);
          heart(b, green[(n + k) % 3]!, add(node, sc(axis, n / 3)), direction, 0.13 + r() * 0.075, 0.47 + r() * 0.28);
        }

        for (let n = 1; n <= 7; n++) b.blob(green[1]!, add(end, [0.003 * Math.sin(n), -n * 0.009, 0]), [0.007, 0.007, 0.007], 4, 2);
      }
    }

    b.sweep(stalk, nodes, nodes.map((_, i) => 0.009 - 0.005 * i / nodes.length), 4);
  }
}

/** A woody cassava cutting with red petioles and deeply divided, palmate leaves. */
export function cassava(b: Builder, r: () => number) {
  const height = 1.15 + r() * 0.35;
  b.sweep(bark, [[0, 0, 0], [0.03, height, 0]], [0.026, 0.011], 5);

  for (let i = 0; i < 10; i++) {
    const yaw = i * 2.4 + r() * 0.35;
    const base: V3 = [0.03, height * (0.46 + i * 0.052), 0];
    const end = add(base, polar(yaw, 0.28, 0.16));
    b.sweep(litter[1]!, [base, end], [0.008, 0.004], 3);

    for (let j = -3; j <= 3; j++) {
      const angle = yaw + j * 0.55;
      leaf(b, green[i % 3]!, end, nrm(polar(angle, 1, -0.18)), [0, 1, 0], 0.28 - Math.abs(j) * 0.027, 0.045);
    }
  }
}

/** Six metres between host trunks in local +z. Placement scales to the measured span. */
export function liana(b: Builder, r: () => number) {
  const sag = 1.2 + r() * 0.75;
  const nodes: V3[] = [];

  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const node: V3 = [Math.sin(t * Math.PI * 2) * 0.16, -4 * sag * t * (1 - t), 6 * t];
    nodes.push(node);
    const yaw = i * 2.4;
    const end = add(node, polar(yaw, 0.14, -0.11));
    b.sweep(stalk, [node, end], [0.009, 0.004], 3);
    leaf(b, green[i % 3]!, end, nrm(polar(yaw, 1, -0.5)), [0, 1, 0], 0.29, 0.15);
  }

  b.sweep(bark, nodes, nodes.map(() => 0.028), 5);
}

/** Mixed ages of shade seedlings, with long drip tips, leathery folds and a lighter flush. */
export function forestFloor(b: Builder, r: () => number) {
  for (let shoot = 0; shoot < 9; shoot++) {
    const root = polar(r() * 6.28, Math.sqrt(r()) * 1.08, -0.04);
    const yaw = r() * 6.28;
    const height = 0.19 + r() ** 2 * 0.84;
    const top = add(root, polar(yaw, height * 0.36, height));
    b.sweep(stalk, [root, top], [0.011 * height + 0.004, 0.003], 4);

    for (let k = 0; k < 5; k++) {
      const a = yaw + k * 2.4 + r() * 0.38;
      const node = add(root, sc(polar(yaw, height * 0.36, height), 0.39 + k * 0.15));
      const origin = add(node, polar(a, 0.045 + height * 0.08, 0.033));
      const rise = k / 5 - 0.25;
      const dir = nrm(polar(a, 1, rise));
      const normal = nrm(polar(a, -rise, 1));
      const length = (0.24 + r() * 0.26) * (1.16 - k * 0.06);
      const color = k === 4 ? shadeLeaves[2]! : shadeLeaves[shoot % 2]!;
      b.sweep(stalk, [node, origin], [0.0038, 0.002], 3);
      b.blade(color, origin, dir, normal, length, length * (0.38 + r() * 0.18), 0.31, 0.3 + r() * 0.27);
    }
  }
}
