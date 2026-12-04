import { shrubs, shrubVariants, type Shrub } from '../../content/plants.ts';
import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { add, lerp, nrm } from './foliage.ts';

const bark: Mat = { color: hex(0x675038), roughness: 0.86, pattern: P.PLAIN };
const pollen: Mat = { color: hex(0xf2ab46), roughness: 0.7, pattern: P.FLOWER };
const polar = (angle: number, radius: number, y: number): V3 => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];

function corolla(b: Builder, m: Mat, base: V3, petals: number, radius: number, tilt: number) {
  for (let j = 0; j < petals; j++) {
    const a = j * Math.PI * 2 / petals;

    const petal = (angle: number, length: number, lift: number): V3 => {
      const x = Math.cos(angle) * length, z = Math.sin(angle) * length;

      return add(base, [x, lift * Math.cos(tilt) - z * Math.sin(tilt), z * Math.cos(tilt) + lift * Math.sin(tilt)]);
    };

    b.card(m, base, petal(a - 0.67, radius * 0.82, radius * 0.34), petal(a, radius, radius * 0.48), petal(a + 0.61, radius * 0.88, radius * 0.28), [0, Math.cos(tilt), Math.sin(tilt)]);
  }
}

function inflorescence(b: Builder, r: () => number, kind: Shrub, at: V3, bloom: Mat) {
  if (kind === 'hibiscus') {
    corolla(b, bloom, at, 5, 0.095, 0.95);
    const end = add(at, [0, 0.065, 0.088]);
    b.sweep(pollen, [at, end], [0.004, 0.003], 4);
    b.blob(pollen, end, [0.012, 0.009, 0.012], 5, 3);

    return;
  }

  if (kind === 'tulsi') {
    const end = add(at, [0.018, 0.15, 0]);
    b.sweep(bark, [at, end], [0.003, 0.001], 3);

    for (let i = 1; i <= 5; i++) corolla(b, bloom, lerp(at, end, i / 5), 4, 0.014, 0.3);

    return;
  }

  const count = kind === 'jasmine' ? 3 : 24;
  const spread = kind === 'chethi' ? 0.077 : 0.041;

  for (let k = 0; k < count; k++) {
    const t = Math.sqrt(k / count);
    const tip = add(at, polar(k * 2.4, spread * t, 0.012 + spread * (1 - t * t) * 0.5));
    corolla(b, kind === 'lantana' && k < 5 ? pollen : bloom, tip, kind === 'jasmine' ? 7 : 4, kind === 'jasmine' ? 0.024 : 0.019, t * 0.6 + r() * 0.18);
  }
}

/** A few basal canes each carry two lateral shoots. Every leaf grows from a shoot node. */
export function shrub(b: Builder, r: () => number, kind: Shrub, variant = 0) {
  const spec = shrubs[kind];
  const own = shrubVariants[kind];
  const pick = <T,>(list: T[] | undefined, fallback: T) => list?.length ? list[variant % list.length]! : fallback;
  const leaves = pick<readonly number[]>(own?.leaves, spec.leaves).map(color => ({ color: hex(color), roughness: 0.65, pattern: kind === 'croton' ? P.CROTON : P.LEAVES, doubleSided: true }));
  const bloom = { color: hex(pick(own?.bloom, spec.bloom)), roughness: 0.68, pattern: P.FLOWER, doubleSided: true };
  const size = spec.height * (0.87 + r() * 0.29);
  const phase = r() * Math.PI * 2;

  for (let i = 0; i < spec.shoots; i++) {
    const a = phase + i * 2.4 + r() * 0.53;
    const h = size * (0.58 + r() * 0.52);
    const fork = polar(a, h * spec.reach * 0.38, h * (0.23 + r() * 0.18));
    b.sweep(bark, [[0, -0.02, 0], polar(a, h * spec.reach * 0.13, h * 0.14), fork], [h * 0.021, h * 0.015, h * 0.01], 4);

    for (const side of [-1, 0, 1]) {
      const yaw = a + side * (0.45 + r() * 0.83);
      const length = h * (0.43 + r() * 0.34);
      const mid = add(fork, polar(yaw, spec.reach * length * 0.45, length * 0.64));
      const top = add(mid, polar(yaw + side * 0.24, spec.reach * length * 0.61, length * (0.59 - spec.reach * 0.54) * (1 + r() * 0.4)));
      b.sweep(bark, [fork, mid, top], [h * 0.012, h * 0.007, h * 0.002], 4);

      for (let j = 0; j < 6; j++) {
        const t = (j + 0.6) / 6;
        const node = t < 0.5 ? lerp(fork, mid, t * 2) : lerp(mid, top, t * 2 - 1);
        const azimuth = yaw + j * (spec.paired ? 1.57 : 2.4) + r() * 0.24;

        for (let n = 0; n < (spec.paired ? 2 : 1); n++) {
          const az = azimuth + n * Math.PI;
          const l = spec.leaf * (1.39 - 0.37 * t) * (0.85 + r() * 0.32);
          const dir = nrm(polar(az, 1, 0.04 + t * 0.72 + (r() - 0.5) * 0.77));
          b.blade(leaves[(i + j + n) % leaves.length]!, node, dir, nrm(polar(az, -dir[1], 1)), l, l * spec.width, 0.21, 0.37);
        }
      }

      if (spec.bloom && r() < 0.62) inflorescence(b, r, kind, top, bloom);
    }
  }
}
