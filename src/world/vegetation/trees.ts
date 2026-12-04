// The trees: coconut palms leaning over the road and the pond, slim areca palms, the great banyan
// on its stone platform by the road, and dark mango and jackfruit trees. The palms have individual leaflets,
// and broadleaf shoots carry folded cutout cards. Every tree is its own instance, swayed from the base up.

import { SCAN } from '../../content/surface-scans.ts';
import { instances, shading, type meshPool } from '@typegpu/kit';
import { perlin3d } from '@typegpu/noise';
import { d, std, type TgpuTextureView, type TgpuSampler } from 'typegpu';
import type { Tex } from '../../render/tex.ts';
import { TEX } from '../../generated/textures.gen.ts';
import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { canopyWind, windFrame } from '../../render/vegetation-wind.ts';
import { Q } from '../../render/quality.ts';
import { surfaceGrowth } from '../../render/surface-growth.ts';
import { add, frond, lerp, nrm, sc, uneven, unit, type Clump } from './foliage.ts';
import { SPRAY, speciesOrder } from './leaf-spray.ts';
import { shoots } from './tree-shoots.ts';
import { treeForms } from '../../content/trees.ts';
import { M } from '../../content/world.ts';

const g = (h: number, rough = 0.9): Mat => ({ color: hex(h), roughness: rough, pattern: P.LEAVES, doubleSided: true });

export const T = {
  palmBark: { color: hex(0x726a60), roughness: 0.9, pattern: P.PALM_BARK },
  frond: { color: hex(0x4a6a22), roughness: 0.65, pattern: P.FROND, doubleSided: true },
  frondDark: { color: hex(0x35501a), roughness: 0.65, pattern: P.FROND, doubleSided: true },
  frondDry: { color: hex(0x8a7238), roughness: 0.8, pattern: P.FROND, doubleSided: true },
  rib: { color: hex(0x6a7a32), roughness: 0.7, pattern: P.PLAIN },
  coconut: { color: hex(0x6a7a28), roughness: 0.5, pattern: P.PLAIN },
  husk: { color: hex(0x5a3e24), roughness: 0.9, pattern: P.BARK },
  bark: { color: hex(0x4a3e34), roughness: 0.9, pattern: P.BARK },
  barkPale: { color: hex(0x7a6e60), roughness: 0.9, pattern: P.BARK },
  mango: [g(0x1f3a12), g(0x284616), g(0x1a3010)],
  jack: [g(0x22421a), g(0x2a4c1c), g(0x1c3814)],
  banyan: [g(0x2a4818), g(0x34541c), g(0x223e14), g(0x3e5a22)],
  core: { color: hex(0x0c1608), roughness: 0.9, pattern: P.PLAIN },
  arecaBark: { color: hex(0x9a9484), roughness: 0.85, pattern: P.PALM_BARK },
  crownshaft: { color: hex(0x5a7a2a), roughness: 0.5, pattern: P.PLAIN },
  jackfruit: { color: hex(0x6a7a2a), roughness: 0.8, pattern: P.GRANITE },
  areca: { color: hex(0xc07a20), roughness: 0.5, pattern: P.PLAIN },
  rubberBark: { color: hex(0x8a8478), roughness: 0.8, pattern: P.BARK },
  tapped: { color: hex(0x4a3a2c), roughness: 0.7, pattern: P.BARK },
  latex: { color: hex(0xe8e4d8), roughness: 0.3, pattern: P.PLAIN },
  cup: { color: hex(0x1a1a1a), roughness: 0.4, pattern: P.PLAIN },
  rubber: [g(0x2c4a18), g(0x36561e), g(0x405e22)],
  teak: [g(0x3a4a1c, 0.8), g(0x46561f, 0.8)],
} satisfies Record<string, Mat | Mat[]>;

/** Old coconut stems weather from brown to ash grey; the ring scars stay darker. */
const PALM_STEMS = [0x6a5a4a, 0x76706a, 0x7e7a72, 0x6e655a, 0x857f74];

/** Nuts: green, the orange 'gowri gathram' kind, and old bunches browning on the palm. */
const NUTS = [0x6a7a28, 0x5e7024, 0xb07a24, 0x7a5a2c];

/** Crowns: healthy dark green, and the yellowed crowns of palms short of potash or wilting. */
const PALM_CROWNS: [number, number][] = [[0x4a6a22, 0x35501a], [0x4e6c24, 0x3a561c], [0x5a6e26, 0x44581e], [0x627028, 0x4c5a20]];

export function coconutPalm(b: Builder, r: () => number, height: number, leanAngle: number, bend = 0.06 + r() ** 1.5 * 0.36) {
  // Most village palms stand within ten degrees of upright; a few lean twenty or more
  // toward light or water, curving back up at the crown.
  const lx = Math.sin(leanAngle) * bend * height;
  const lz = Math.cos(leanAngle) * bend * height;
  const stem = { ...T.palmBark, color: hex(PALM_STEMS[Math.floor(r() * PALM_STEMS.length)]!) };
  const [live, shade] = PALM_CROWNS[Math.floor(r() * PALM_CROWNS.length)]!;
  const frondLive = { ...T.frond, color: hex(live) }, frondShade = { ...T.frondDark, color: hex(shade) };
  b.tube(stem, [0, -0.3, 0], 0.22, 0.13, height + 0.3, 10, {
    rings: 14,
    lean: (v) => [lx * (1 - (1-v)**1.8), lz * (1 - (1-v)**1.8)],
    radius: (v) => 0.2 - v * 0.07 + (v < 0.06 ? (0.06 - v) * 3 : 0) + Math.sin(v * 40) * 0.004,
  });
  const top: V3 = [lx, height, lz];
  b.blob(T.husk, top, [0.24, 0.42, 0.24], 9, 5, 0.2);
  // 12 to 24 fronds: a rhinoceros-beetle or wilt-struck palm carries a thin crown
  const n = Math.max(3, Math.round((12 + r() * 12) * treeForms.coconut.density));
  const wear = r;

  for (let i = 0; i < n; i++) {
    const yaw = i * 2.399963 + r() * 0.3;
    const age = (i / n) + r() * 0.2;
    // Young fronds stand up out of the crown, the rest arch out wide and level before their tips
    // fall; only the oldest few hang
    const rise = 1.0 - age * 1.05;
    const mat = age > 1.05 ? T.frondDry : r() < 0.5 ? frondLive : frondShade;
    frond(b, mat, T.rib, [top[0], top[1] + 0.25 - age * 0.3, top[2]], yaw, rise, 3.8 + r() * 1.2, 0.35 + age * 0.55, { wear, leaflets: 32, width: treeForms.coconut.blade[1], reach: treeForms.coconut.blade[0] });
  }

  // Dead fronds hang down the trunk until they drop or the climber cuts them: none to three
  const dead = Math.floor(r() * r() * 4);

  // The dead petiole is straw brown, not wood: it swings with the frond, not the trunk
  const petiole = { ...T.rib, color: hex(0x7a6440) };

  for (let k = 0; k < dead; k++) frond(b, T.frondDry, petiole, [top[0], top[1] - 0.2 - k * 0.15, top[2]], r() * 6.3, -1.6 - r() * 0.5, 2.8 + r() * 0.8, 0.2, { leaflets: 36, reach: 0.6, width: 0.07 });

  // Bunches of coconuts tucked under the crown, one to five, the lowest the ripest
  const bunches = 1 + Math.floor(r() * 5);

  for (let k = 0; k < bunches; k++) {
    const a = r() * Math.PI * 2;
    const nut = { ...T.coconut, color: hex(NUTS[k === 0 && r() < 0.45 ? 3 : Math.floor(r() * 3)]!) };

    for (let i = 0; i < 3 + Math.floor(r() * 6); i++) {
      const o = unit(r);
      b.blob(nut, [top[0] + Math.sin(a) * 0.3 + o[0] * 0.15, top[1] - 0.25 + o[1] * 0.12, top[2] + Math.cos(a) * 0.3 + o[2] * 0.15], [0.12, 0.14, 0.12], 7, 5);
    }
  }
}

export function arecaPalm(b: Builder, r: () => number, height: number) {
  const la = r() * Math.PI * 2;
  const lean = r() * 0.5;
  const lx = Math.sin(la) * lean;
  const lz = Math.cos(la) * lean;
  // A slender stem, 15 to 18 cm through at the foot, green-grey and pale-ringed when
  // young, weathering grey with age; the crownshaft from leaf green to yellow-green.
  const stem = { ...T.arecaBark, color: hex([0x9a9484, 0x8e9482, 0xa29c8c, 0x8a8a7c][Math.floor(r() * 4)]!) };
  const shaft = { ...T.crownshaft, color: hex([0x5a7a2a, 0x4e7228, 0x6a8230][Math.floor(r() * 3)]!) };
  b.tube(stem, [0, -0.2, 0], 0.085, 0.062, height + 0.2, 8, { rings: 8, lean: (v) => [lx * v * (0.6 + 0.4 * v), lz * v * (0.6 + 0.4 * v)], radius: (v) => 0.085 - v * 0.023 + Math.sin(v * 90) * 0.003 });
  b.tube(shaft, [lx, height, lz], 0.072, 0.058, 1.1, 8, { rings: 2 });
  const top: V3 = [lx, height + 1.1, lz];

  const fronds = Math.max(3, Math.round((7 + r() * 3) * treeForms.areca.density));

  for (let i = 0; i < fronds; i++) frond(b, r() < 0.5 ? T.frond : T.frondDark, T.rib, top, (i / fronds) * Math.PI * 2 + r(), 1.0 - (i % 3) * 0.35, 2.3 + r() * 0.5, 1.0 + (i % 3) * 0.3, { leaflets: 28, reach: treeForms.areca.blade[0], width: treeForms.areca.blade[1] });

  // Bunches below the crownshaft: green, or ripening orange before the harvest
  for (let i = 0; i < 1 + Math.floor(r() * 3); i++) {
    const a = r() * 6.3;
    b.blob({ ...T.areca, color: hex(r() < 0.6 ? 0x6a7a26 : 0xc07a20) }, [lx + Math.sin(a) * 0.15, height - 0.1, lz + Math.cos(a) * 0.15], [0.12, 0.2, 0.12], 7, 5, 0.3);
  }
}

/** A crooked branch from a point, as a swept tube, returning its tip. */
export function limb(b: Builder, mat: Mat, from: V3, dir: V3, length: number, r0: number, r1: number, r: () => number, curl = 0.25): V3 {
  const pts: V3[] = [from];
  const radii = [r0 * 1.34];
  let p = from;
  let dd = nrm(dir);
  const steps = 6;

  for (let i = 1; i <= steps; i++) {
    dd = nrm(add(dd, sc(unit(r), curl)));
    p = add(p, sc(dd, length / steps));
    pts.push(p);
    radii.push((r0 + (r1 - r0) * (i / steps)) * (i === 1 ? 0.92 : 1));
  }

  b.sweep(mat, pts, radii, 7);

  return p;
}

/** Mango or jackfruit: a short trunk forking into limbs, a dome of dense leaf clumps. */
export function broadleaf(b: Builder, r: () => number, size: number, kind: 'mango' | 'jack') {
  const leaves = kind === 'mango' ? T.mango : T.jack;
  // Mango bark is near black and fissured; jack's a paler grey-brown
  const bark = kind === 'mango' ? T.bark : { ...T.bark, color: hex(0x5e5246) };
  const trunkTop: V3 = [(r() - 0.5) * 0.4, (kind === 'mango' ? 1.7 + r() : 2.6 + r()) * size, 0];
  b.sweep(bark, [[0, -0.3, 0], [0.05, 1.2 * size, 0.03], trunkTop], [0.55 * size, 0.3 * size, 0.22 * size], 10);
  const clumps: Clump[] = [];
  const mango = kind === 'mango';
  const axis = r() * Math.PI * 2;
  const leader = limb(b, bark, trunkTop, [0.08, 1, -0.06], (mango ? 4.85 : 5.2) * size, 0.22 * size, 0.035, r, 0.13);
  clumps.push({ c: leader, r: 1.34 * size });

  // A central leader carries progressively shorter scaffolds. Lower limbs
  // arch back down under the skirt while the youngest limbs reach upwards.
  for (let i = 0; i < 11; i++) {
    const level = i / 11;
    const a = axis + i * 2.39996 + (r() - .5) * .5;
    const from = lerp(trunkTop, leader, level * .91);
    const reach = (mango ? 3.45 : 2.56) * Math.sqrt(1-level) * (.9 + .22*r()) * size;
    const shoulder = limb(b, bark, from, [Math.sin(a), .38 + level, Math.cos(a)], reach * .72, (.15-.08*level)*size, .055, r, .22);
    const end = limb(b, bark, shoulder, [Math.sin(a+.18), (mango ? -.48 : -.14) + level, Math.cos(a+.18)], reach*.55, .06, .017, r);
    const fork = limb(b, bark, shoulder, [Math.sin(a-.75), .68, Math.cos(a-.75)], reach*.52, .05, .012, r);
    clumps.push({c: end, r: (1.02+.3*r())*size}, {c: fork, r: (1.05+.3*r())*size});
  }

  shoots(b, r, clumps, bark, leaves, mango ? .75 : .44);

  // Mature orchard trees flare into shallow lateral roots. Sink the taper
  // under the litter so the foot meets sloping ground from either side.
  for (let i = 0; i < 6; i++) {
    const a = axis + i * 1.047 + (r() - .5) * .48;
    const reach = (.7 + r() * .58) * size;
    const x = Math.sin(a), z = Math.cos(a);
    const base: V3 = [.24 * x * size, (.42 + .3*r()) * size, .24 * z * size];
    const knee: V3 = [.45*x*size, .13*size, .45*z*size];
    const foot: V3 = [x*reach, -.13*size, z*reach];
    b.sweep(bark, [base, knee, foot], [.14*size, .16*size, .023*size], 6);
  }

  if (kind === 'jack') {
    // Jackfruit hang right off the trunk and the big limbs
    // Jackfruit hang right off the trunk and the big limbs: none on some trees, a dozen on
    // others, 30 to 60 cm long, green or ripening to a dull yellow-brown
    for (let i = Math.floor(r() * 13); i > 0; i--) {
      const a = r() * 6.3;
      const y = (0.9 + r() * 1.4) * size;
      const k = 0.75 + r() * 0.5;
      b.blob(r() < 0.2 ? { ...T.jackfruit, color: hex(0x8a7a34) } : T.jackfruit, [Math.sin(a) * 0.34 * size, y, Math.cos(a) * 0.34 * size], [0.2 * k, 0.3 * k, 0.2 * k], 8, 6, 0.08);
    }
  }
}

/**
 * A rubber tree as they stand in an estate: a straight slender trunk leaning a little, smooth
 * grey bark, the tapping panel cut in a slant down one side with a cup wired under its spout,
 * and high up, a light, open crown of trifoliate leaves in small clusters.
 */
export function rubberTree(b: Builder, r: () => number, size: number) {
  const la = r() * Math.PI * 2;
  const lean = 0.2 + r() * 0.4;
  const lx = Math.sin(la) * lean;
  const lz = Math.cos(la) * lean;
  const H = 7.5 * size;
  b.tube(T.rubberBark, [0, -0.2, 0], 0.16 * size, 0.1 * size, H, 9, { rings: 6, lean: (v) => [lx * v, lz * v] });
  // The tapping panel: a band of dark cut bark slanting round half the trunk
  const panel = 0.9 + r() * 0.3;

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    const y = panel + 0.35 - (i / 10) * 0.35;
    b.box(T.tapped, [Math.sin(a) * 0.15 * size, y, Math.cos(a) * 0.15 * size], [0.035, 0.12, 0.035]);
  }

  b.box(T.latex, [0, panel - 0.05, 0.16 * size], [0.008, 0.06, 0.008]);
  b.lathe(T.cup, [0, panel - 0.35, 0.22 * size], [[0, 0], [0.05, 0.005], [0.075, 0.08], [0.065, 0.085], [0, 0.07]], 8);
  b.disc(T.latex, [0, panel - 0.29, 0.22 * size], 0.062, 8, 1);
  // Limbs from high on the trunk, and a light crown
  const top: V3 = [lx, H, lz];
  const clumps: Clump[] = [];

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r() * 0.6;
    const from: V3 = [lx * (0.75 + i * 0.05), H * (0.75 + i * 0.06), lz * (0.75 + i * 0.05)];
    const tip = limb(b, T.rubberBark, from, [Math.sin(a) * 0.6, 1, Math.cos(a) * 0.6], 3.0 * size, 0.07 * size, 0.025 * size, r, 0.18);
    clumps.push({ c: tip, r: (0.9 + r() * 0.4) * size });
    clumps.push({ c: lerp(from, tip, 0.6), r: (0.7 + r() * 0.3) * size });
  }

  clumps.push({ c: limb(b, T.rubberBark, top, [0.1, 1, 0.2], 2.2 * size, 0.095 * size, 0.02, r), r: 1.1 * size });
  const foliageClumps = uneven(clumps, r, { base: top, yaw: r() * Math.PI * 2, lean: 0.3, drop: 0.2, s: [1.1, 0.75, 1.1] });
  shoots(b, r, foliageClumps, T.rubberBark, T.rubber, 0.56);
}

/** The banyan: a trunk of fused stems, buttress roots over its platform, great level limbs hung with aerial roots, and a vast low dome of leaves. */
export function banyan(b: Builder, r: () => number) {
  // The stone platform (aalthara): laterite base, a granite rim and a seat ledge
  b.tube(M.laterite, [0, -0.3, 0], 3.6, 3.5, 0.75, 28, { cap: true, smooth: false });
  b.tube(M.granite, [0, 0.45, 0], 3.7, 3.7, 0.14, 28, { cap: true, smooth: false });
  b.tube(M.granite, [0, -0.2, 0], 4.2, 4.2, 0.35, 28, { cap: true, smooth: false });

  const base = 0.59;

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + r() * 0.2;
    const o = 0.5 + r() * 0.7;
    const twist = (r() - 0.5) * 1.2;
    const pts: V3[] = [];
    const radii: number[] = [];

    for (let k = 0; k <= 6; k++) {
      const v = k / 6;
      const aa = a + twist * v;
      const rr = o * (1 - v * 0.55) + Math.sin(v * 5 + i) * 0.08;
      pts.push([Math.sin(aa) * rr, base + v * 5.2, Math.cos(aa) * rr]);
      radii.push((0.36 + r() * 0.1) * (1 - v * 0.3));
    }

    b.sweep(T.bark, pts, radii, 7);
  }

  // Buttress roots spilling over the platform
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + r() * 0.3;
    const pts: V3[] = [];
    const radii: number[] = [];

    for (let k = 0; k <= 7; k++) {
      const v = k / 7;
      const rr = 0.9 + v * 3.0;
      const y = v < 0.75 ? base + 0.9 * (1 - v / 0.75) * 0.6 + 0.05 : base - (v - 0.75) * 3.6;
      pts.push([Math.sin(a + v * 0.3) * rr, y, Math.cos(a + v * 0.3) * rr]);
      radii.push(0.28 * (1 - v * 0.8));
    }

    b.sweep(T.bark, pts, radii, 6);
  }

  const top: V3 = [0, base + 5, 0];
  const clumps: Clump[] = [];
  const limbs = 9;

  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + r() * 0.3;
    const reach = 7 + r() * 4;
    const pts: V3[] = [];
    const radii: number[] = [];

    for (let k = 0; k <= 8; k++) {
      const v = k / 8;
      const lift = Math.sin(v * Math.PI * 0.7) * (1.6 + r() * 0.3) + v * 0.6;
      pts.push([Math.sin(a + v * 0.25) * reach * v, top[1] + lift + (k ? (r() - 0.5) * 0.3 : 0), Math.cos(a + v * 0.25) * reach * v]);
      radii.push(0.45 * (1 - v * 0.75));
    }

    b.sweep(T.bark, pts, radii, 8);

    // Branches up into the crown, each ending in a clump
    for (const t of [0.35, 0.6, 0.85, 1]) {
      const at = pts[Math.round(t * 8)]!;
      const up = limb(b, T.bark, at, [Math.sin(a) * 0.4 + (r() - 0.5), 1, Math.cos(a) * 0.4 + (r() - 0.5)], 1.6 + r() * 1.8, 0.14, 0.04, r, 0.35);
      clumps.push({ c: up, r: 1.9 + r() * 0.9 });
    }

    // Aerial roots: a curtain of thin ones, and a few grown down into pillars
    for (let k = 0; k < 22; k++) {
      const t = 0.2 + r() * 0.78;
      const j = Math.min(Math.floor(t * 8), 7);
      const p = lerp(pts[j]!, pts[j + 1]!, t * 8 - j);
      const pillar = r() < 0.12;
      const end = pillar ? -0.2 : p[1] - (0.8 + r() * 3.5);
      const rp: V3[] = [];
      const rr: number[] = [];

      for (let s = 0; s <= 5; s++) {
        const v = s / 5;
        rp.push([p[0] + Math.sin(v * 3 + k) * 0.08, p[1] + (end - p[1]) * v, p[2] + Math.cos(v * 2 + k) * 0.08]);
        rr.push(pillar ? 0.09 + v * 0.05 : 0.02 * (1 - v * 0.6));
      }

      b.sweep(pillar ? T.bark : T.barkPale, rp, rr, pillar ? 6 : 3);
    }
  }

  for (let k = 0; k < 9; k++) {
    const a = r() * Math.PI * 2;
    const o = r() * 5;
    const rise = 5.5 + r() * 2.5 - o * 0.3;
    const tip = limb(b, T.bark, top, [Math.sin(a) * o, rise, Math.cos(a) * o], Math.hypot(rise, o), 0.25, 0.035, r, 0.11);
    clumps.push({ c: tip, r: 2.4 + r() * 0.8 });
  }

  const foliageClumps = uneven(clumps, r, { base: top, yaw: r() * Math.PI * 2, lean: 0.15, drop: 0.06, jitter: 0.25, s: [1.15, 0.7, 1.15] });
  shoots(b, r, foliageClumps, T.bark, T.banyan, 0.45);
}

const v3 = (h: number) => {
  const c = hex(h);

  return d.vec3f(c[0], c[1], c[2]);
};

const barkOffset = speciesOrder.length;
const mangoLayer = SPRAY + speciesOrder.indexOf('mango');
const jackLayer = SPRAY + speciesOrder.indexOf('jack');
const LEAF_LIT = v3(0x5a7a26);
const CROTON_A = v3(0xd8a020);
const CROTON_B = v3(0xa02818);

/** Foliage pattern ids, whose vertices swing and whose leaves pass light. */
const FOLIAGE = new Set<number>([P.FROND, P.LEAVES, P.BANANA, P.GRASS, P.CROTON, P.FLOWER, P.VEINED_LEAF]);

/** Foliage extent used by the specimen bake and the World placement metrics. */
export function crownOf(model: { meshes: readonly { positions: ArrayLike<number>; extra?: { pat?: ArrayLike<number> } }[] }) {
  let sx = 0, sy = 0, sz = 0, n = 0, top = 0;

  for (const m of model.meshes) {
    const pat = m.extra?.pat;

    for (let i = 0; i < m.positions.length / 3; i++) {
      top = Math.max(top, m.positions[i * 3 + 1]!);

      if (!pat || (pat[i]! < SPRAY && !FOLIAGE.has(Math.floor(pat[i]! + 0.5)))) continue;
      sx += m.positions[i * 3]!; sy += m.positions[i * 3 + 1]!; sz += m.positions[i * 3 + 2]!; n++;
    }
  }

  if (n === 0) return { crown: [0, top, 0] satisfies V3, reach: Math.max(top, 0.3) };
  const c: V3 = [sx / n, sy / n, sz / n];
  let far = 0;

  for (const m of model.meshes) {
    const pat = m.extra?.pat;

    for (let i = 0; i < m.positions.length / 3; i++) {
      if (!pat || (pat[i]! < SPRAY && !FOLIAGE.has(Math.floor(pat[i]! + 0.5)))) continue;
      far = Math.max(far, Math.hypot(m.positions[i * 3]! - c[0], m.positions[i * 3 + 1]! - c[1], m.positions[i * 3 + 2]! - c[2]));
    }
  }

  return { crown: c, reach: Math.max(far, 0.25) };
}

export function defineTree(pool: meshPool.MeshPool<{ pat: d.F32; col: d.Vec4f }>, tex: Tex, sprays: TgpuTextureView<d.WgslTexture2dArray<d.F32>>, sampler: TgpuSampler) {
  return instances.define('Tree', {
    host: { stiff: d.f32, rate: d.f32, fullHeight: d.f32 },
    carry: (vertexIndex) => {
      'use gpu';

      return d.vec4f(pool.extra.pat(vertexIndex), pool.extra.col(vertexIndex).xyz);
    },
    deform: (vertex, tree) => {
      'use gpu';

      if (tree.stiff < 0) return d.vec3f(vertex.position);
      const delta = windFrame.$.xyz - tree.position;
      const above = delta.y - std.clamp(delta.y, 0, tree.fullHeight);
      const distance = std.length(d.vec3f(delta.x, above, delta.z));
      // The portrait is a still bake. Reach its rest pose at the first covered sample.
      const handoff = Q.lod + tree.fullHeight * Q.lodPerMetre - Q.lodFade * 0.5;
      const weight = std.select(1, 1 - std.smoothstep(handoff * 0.52, handoff, distance), tree.fullHeight > 0);

      return canopyWind(vertex.position, vertex.uv, tree.position, tree.rotation, tree.rate, weight);
    },
    deformShadow: true,
    coverage: pixel => {
      'use gpu';
      const layer = d.i32(pixel.carried.x + 0.5) - SPRAY;
      const uv = pixel.point.uv1;
      const dx = std.dpdx(uv);
      const dy = std.dpdy(uv);

      if (layer < 0) return 1;

      return std.saturate(std.textureSampleGrad(sprays.$, sampler.$, uv, layer, dx, dy).w * 1.6);
    },
    bounds: (_tree, base) => {
      'use gpu';

      return instances.Sphere({ center: base.center, radius: base.radius + 1.2 });
    },
    surface: (pixel, base) => {
      'use gpu';
      const pat = d.i32(pixel.carried.x + 0.5);
      const p = pixel.point.position;
      const m = shading.Material(base);
      const tint = base.color * pixel.carried.yzw;
      m.color = d.vec3f(tint);
      const fine = perlin3d.sample(p * 5.0);
      // Bark from the baked tiles, projected from the world so its fissures run up the trunk
      const barky = pat === P.PALM_BARK || pat === P.BARK;
      const layer = std.select(d.f32(TEX.bark), d.f32(TEX.palmbark), pat === P.PALM_BARK);
      // Derivatives here, in uniform control flow, so only bark pixels pay for the six fetches
      const dpx = std.dpdx(p);
      const dpy = std.dpdy(p);
      let normal = d.vec3f(pixel.point.normal);
      const uv = pixel.point.uv1;

      const dx = std.dpdx(uv);
      const dy = std.dpdy(uv);
      const across = std.cross(dpy, normal);
      const along = std.cross(normal, dpx);
      const tangent = across * dx.x + along * dy.x;
      const bitangent = across * dx.y + along * dy.y;
      const inv = std.inverseSqrt(std.max(1e-12, std.max(std.dot(tangent, tangent), std.dot(bitangent, bitangent))));

      if (pat >= SPRAY) {
        const paint = std.textureSampleGrad(sprays.$, sampler.$, uv, pat - SPRAY, dx, dy);
        // The painted midrib and two blade halves bend highlights across each
        // individual leaf instead of mirroring the silhouette of its whole card.
        const gu = std.textureSampleGrad(sprays.$, sampler.$, uv + d.vec2f(1 / 128, 0), pat - SPRAY, dx, dy);
        const gv = std.textureSampleGrad(sprays.$, sampler.$, uv + d.vec2f(0, 1 / 128), pat - SPRAY, dx, dy);
        const du = (gu.g - paint.g) * std.min(gu.a, paint.a);
        const dv = (gv.g - paint.g) * std.min(gv.a, paint.a);
        normal = std.normalize(normal - (tangent * du + bitangent * dv) * inv * 0.86);
        m.color = tint * (0.37 + paint.xyz * 1.04);
        const waxy = pat === mangoLayer || pat === jackLayer;
        m.roughness = std.select(0.63, 0.29, waxy) + (1 - paint.g) * 0.09;
        m.metallic = std.select(-0.62, -0.32, waxy);
      } else if (pixel.carried.x < 0) {
        const code = -pixel.carried.x;
        const tile = d.i32(code) - 1 + barkOffset;
        const sample = std.textureSampleGrad(sprays.$, sampler.$, uv, tile, dx, dy);
        const du = std.textureSampleGrad(sprays.$, sampler.$, uv + d.vec2f(1 / 128, 0), tile, dx, dy).a - sample.a;
        const dv = std.textureSampleGrad(sprays.$, sampler.$, uv + d.vec2f(0, 1 / 128), tile, dx, dy).a - sample.a;
        normal = std.normalize(normal - (tangent * du + bitangent * dv) * inv * 2.4);
        const damp = perlin3d.sample(p * 0.7);
        const wood = tint * sample.rgb * 1.68;
        const grain = perlin3d.sample(p * 23);
        const colonies = surfaceGrowth(wood, normal, damp + fine * 0.36 + grain * 0.18 - 0.22, sample.a - 0.48);
        m.color = std.mix(wood, colonies, 0.45);
        m.roughness = std.clamp(std.fract(code) * 2 + (sample.a - 0.55) * 0.12, 0.32, 1);
      } else if (barky) {
        const tx = tex.sampleGrad(layer, pixel.point.normal, p, dpx, dpy);
        const damp = perlin3d.sample(p * 0.4);
        const wood = tx.color.xyz * std.mix(d.vec3f(1), tex.ratio(layer, tint), tx.color.w) * (0.85 + damp * 0.3);
        m.color = surfaceGrowth(wood, normal, damp + fine * 0.4 - 0.13, std.dot(tx.normal - normal, d.vec3f(0.57, 0.72, 0.31)));
        m.roughness = tx.rough;
        normal = d.vec3f(tx.normal);
      } else if (pat === P.LATERITE) {
        const rock = tex.scan(SCAN.laterite, normal, p, dpx, dpy);
        const pore = std.dot(rock.color.xyz, d.vec3f(0.7, 1.5, 0.8));
        m.color = std.mix(rock.color.xyz * 0.68, tint * (0.68 + pore * 2.4 + fine * 0.18), 0.34);
        m.roughness = rock.rough;
        normal = d.vec3f(rock.normal);
      } else if (pat === P.LEAF_MOULD) {
        m.roughness = 0.44 + fine * 0.12;
      } else if (pat === P.FROND) {
        // A coconut leaflet: a pale midrib down its length, glossy upper face, tips browning
        const across = std.abs(uv.x - 0.5) * 2;
        const rib = 1 - std.smoothstep(0.0, 0.18, std.abs(uv.x - 0.5));
        const tipDry = std.smoothstep(0.78, 1.0, uv.y) * std.saturate(perlin3d.sample(p * 3.1) + 0.6);
        const c = tint * (0.78 + perlin3d.sample(p * 2.0) * 0.25) * (0.9 + uv.y * 0.2) + d.vec3f(0.05, 0.06, 0.015) * rib;
        m.color = std.mix(c, d.vec3f(0.24, 0.16, 0.06), tipDry * 0.7);
        m.roughness = 0.42 + across * 0.15 + tipDry * 0.3;
        m.metallic = -0.55 * (1 - tipDry);
      } else if (pat === P.VEINED_LEAF) {
        const offset = std.abs(uv.x - 0.5) * 2;
        const midrib = 1 - std.smoothstep(0.012, 0.048, offset);
        const arch = uv.y * 8 - offset * (0.48 + 0.58 * offset);
        const rib = 1 - std.smoothstep(0.01, 0.08, std.abs(std.fract(arch) - 0.5));
        const detail = std.saturate(1 - 12 * (std.abs(dx.y) + std.abs(dy.y)));
        m.color = tint * (0.82 + 0.23 * uv.y + fine * 0.14 + detail * (0.2 * rib + 0.47 * midrib));
        m.roughness = 0.37 + 0.14 * offset;
        m.metallic = -0.49;
      } else if (pat === P.LEAVES) {
        // Clumps of leaves catching light at their tops; each leaf a shade of its own
        const clump = perlin3d.sample(p * 0.9) * 0.6 + fine * 0.4;
        const top = std.saturate(pixel.point.normal.y);
        m.color = std.mix(tint * (0.65 + clump * 0.45), LEAF_LIT, top * 0.3 * std.saturate(clump + 0.5));
        m.roughness = 0.5;
        m.metallic = -0.35;
      } else if (pat === P.GRASS) {
        m.color = tint * (0.45 + uv.y * 0.7) * (0.8 + perlin3d.sample(p * 0.7) * 0.4);
        m.metallic = -0.3;
      } else if (pat === P.BANANA) {
        // A banana blade: a thick pale-yellow midrib, fine parallel veins running out from it,
        // a waxy bloom on the face, and torn edges dried brown
        const off = std.abs(uv.x - 0.5) * 2;
        const rib = 1 - std.smoothstep(0.0, 0.045, off);
        const veins = std.pow(std.abs(std.sin(uv.y * 340 + off * 6)), 6) * 0.08;
        const edge = std.smoothstep(0.82, 1.0, off) * std.saturate(perlin3d.sample(p * 4.0) * 1.5 + 0.7);
        const blotch = std.smoothstep(0.35, 0.6, perlin3d.sample(p * 1.7)) * 0.35;
        let c = tint * (0.85 + fine * 0.15 - veins + off * 0.12);
        c = std.mix(c, d.vec3f(0.36, 0.42, 0.12), rib * 0.8);
        c = std.mix(c, d.vec3f(0.22, 0.15, 0.06), std.max(edge, blotch) * 0.85);
        m.color = d.vec3f(c);
        m.roughness = 0.38 + edge * 0.4;
        m.metallic = -0.7 * (1 - edge);
      } else if (pat === P.CROTON) {
        // A croton leaf: green, veined in yellow from a gold midrib, some leaves going wholly
        // to orange and red with age, the colour belonging to the leaf and not the bush
        const off = std.abs(uv.x - 0.5) * 2;
        const rib = 1 - std.smoothstep(0.0, 0.09, off);
        const veins = std.pow(std.saturate(std.sin((uv.y * 1.6 - off * 0.9) * 26)), 10) * (1 - off) * 0.8;
        const age = std.saturate(perlin3d.sample(p * 1.3) * 1.8 + 0.4);
        // Gold splashes over the green, the older leaves flushed through orange to red
        const splash = std.smoothstep(0.0, 0.3, perlin3d.sample(p * 13.0) + 0.1) * 0.75;
        const young = std.mix(tint * 1.3, CROTON_A * 0.75, splash);
        const old = std.mix(CROTON_A * 0.9, CROTON_B, std.smoothstep(0.7, 1.0, age));
        const body = std.mix(young, old, std.smoothstep(0.35, 0.75, age));
        const vein = std.mix(CROTON_A, CROTON_B * 1.3, std.smoothstep(0.75, 1.0, age));
        m.color = std.mix(body * (0.85 + fine * 0.2), vein, std.max(rib, veins) * 0.8);
        m.roughness = 0.32;
        m.metallic = -0.45;
      } else if (pat === P.FLOWER) {
        m.color = tint * (0.85 + fine * 0.3);
        m.metallic = -0.4;
      }

      const moved = shading.Point(pixel.point);
      moved.normal = d.vec3f(normal);

      return instances.Shaded({ point: moved, material: m });
    },
  });
}
