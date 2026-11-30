import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';

const mat = (h: number): Mat => ({ color: hex(h), roughness: 0.75, pattern: P.GRASS, doubleSided: true });

// Fresh green, a yellower green, a blue-green, and the straw of dry tips and seed heads
const GREENS = [0x4a7e20, 0x5a8826, 0x68902e, 0x3c6e28, 0x548e32].map(mat);
const STRAW = mat(0x8a8248);
const PINK: Mat = { color: hex(0xd070a8), roughness: 0.7, pattern: P.FLOWER, doubleSided: true };

/** One blade, three tapering segments that arc over toward its tip. */
function blade(b: Builder, r: () => number, at: V3, height: number, colour: Mat, curl = 1) {
  const a = r() * Math.PI * 2;
  const lean = (0.15 + r() * 0.45) * curl;
  const dx = Math.sin(a);
  const dz = Math.cos(a);
  const w0 = 0.011 + r() * 0.01;
  // Facing across its lean, so the face catches the light as it bends
  const wx = Math.cos(a) * w0;
  const wz = -Math.sin(a) * w0;
  const pts: V3[] = [];

  for (let k = 0; k <= 3; k++) {
    const t = k / 3;
    const bend = lean * t * t * height * 1.2;
    pts.push([at[0] + dx * bend, at[1] + height * t * (1 - lean * t * 0.25), at[2] + dz * bend]);
  }

  const n: V3 = [dx * 0.3, 1, dz * 0.3];
  const widths = [1, 0.8, 0.5];

  for (let k = 0; k < 2; k++) {
    const p = pts[k]!;
    const q = pts[k + 1]!;
    const u = widths[k]!;
    const v = widths[k + 1]!;
    b.card(colour, [p[0] - wx * u, p[1], p[2] - wz * u], [p[0] + wx * u, p[1], p[2] + wz * u], [q[0] + wx * v, q[1], q[2] + wz * v], [q[0] - wx * v, q[1], q[2] - wz * v], n, [0, k / 3, 1, (k + 1) / 3]);
  }

  const p = pts[2]!;
  const q = pts[3]!;
  b.card(colour, [p[0] - wx * 0.5, p[1], p[2] - wz * 0.5], [p[0] + wx * 0.5, p[1], p[2] + wz * 0.5], q, q, n, [0, 2 / 3, 1, 1]);
}

/**
 * A patch `size` wide: `count` blades about `height` tall, clumped the way grass tillers, with
 * `seeds` seeding stalks and `flowers` puffs of touch-me-not.
 */
export function meadowPatch(b: Builder, r: () => number, size: number, count: number, height: number, seeds: number, flowers: number) {
  const clumps = 5 + Math.floor(r() * 4);
  const centres = Array.from({ length: clumps }, () => [(r() - 0.5) * size, (r() - 0.5) * size] as const);

  for (let i = 0; i < count; i++) {
    // Most blades in clumps, the rest scattered between
    const c = centres[i % clumps]!;
    const loose = r() < 0.28;
    const spread = loose ? size * 0.5 : 0.16;
    const x = loose ? (r() - 0.5) * size : c[0] + (r() - 0.5) * spread;
    const z = loose ? (r() - 0.5) * size : c[1] + (r() - 0.5) * spread;
    const h = height * (0.45 + r() * 0.8);
    const tone = r() < 0.08 ? STRAW : GREENS[Math.floor(r() * GREENS.length)]!;
    blade(b, r, [x, -0.03, z], h, tone);
  }

  // Seed stalks: stiff, straight and pale, a narrow head at the top
  for (let i = 0; i < seeds; i++) {
    const c = centres[i % clumps]!;
    blade(b, r, [c[0], -0.03, c[1]], height * (1.5 + r() * 0.6), STRAW, 0.25);
  }

  // Touch-me-not: a sprawl of tiny leaves near the ground and round pink puffs
  for (let i = 0; i < flowers; i++) {
    const x = (r() - 0.5) * size * 0.8;
    const z = (r() - 0.5) * size * 0.8;
    b.blob(PINK, [x, 0.12 + r() * 0.06, z], [0.022, 0.022, 0.022], 6, 4, 0.3);

    for (let k = 0; k < 4; k++) blade(b, r, [x + (r() - 0.5) * 0.15, -0.02, z + (r() - 0.5) * 0.15], 0.1, GREENS[1]!, 2.5);
  }
}
