// Seated occupants of the town vehicles.
import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';

const plain = (h: number, rough = 0.6, metallic = 0): Mat => ({ color: hex(h), roughness: rough, metallic, pattern: P.PLAIN });
const paint = (h: number, rough = 0.35): Mat => ({ color: hex(h), roughness: rough, pattern: P.PAINT });
const GLASS: Mat = { color: [0.02, 0.02, 0.025], roughness: 0.05, pattern: P.GLASS };
const SKIN = plain(0x5e3a24, 0.7);
const HAIR = plain(0x141010, 0.6);

/** A seated figure, hips at `hip`, facing +z: shirt and lower cloth, hands reaching to `hands`. */
function figure(b: Builder, hip: V3, o: { shirt: Mat; lower: Mat; hands?: V3; helmet?: Mat; knees?: number; feet?: number; hair?: 'short' | 'long'; side?: boolean }) {
  const [x, y, z] = hip;
  const knees = o.knees ?? 0.42;
  const feet = o.feet ?? y - 0.45;

  // Hips and thighs forward, shins down, sitting astride or (side) both legs to the left
  if (o.side) {
    b.blob(o.lower, [x, y + 0.05, z], [0.19, 0.13, 0.17], 8, 4);

    for (const s of [-0.07, 0.07]) b.sweep(o.lower, [[x + 0.05, y + 0.02, z + s], [x + 0.38, y, z + s * 1.2], [x + 0.42, feet + 0.05, z + s * 1.4]], [0.085, 0.075, 0.07], 6);
    b.sweep(o.lower, [[x + 0.4, y + 0.02, z - 0.13], [x + 0.44, feet + 0.25, z - 0.15], [x + 0.45, feet, z - 0.12]], [0.03, 0.1, 0.16], 7);
  } else {
    b.blob(o.lower, [x, y + 0.05, z], [0.19, 0.13, 0.17], 8, 4);

    for (const s of [-1, 1]) {
      b.sweep(o.lower, [[x + s * 0.1, y + 0.02, z + 0.02], [x + s * 0.17, y + 0.02, z + knees], [x + s * 0.17, feet + 0.08, z + knees + 0.04]], [0.085, 0.075, 0.065], 6);
      b.blob(plain(0x2a1a12, 0.7), [x + s * 0.17, feet + 0.03, z + knees + 0.1], [0.05, 0.035, 0.11], 6, 3);
    }
  }

  // The torso, leaning a little forward, and shoulders
  const chest: V3 = [x, y + 0.42, z - 0.02 + (o.hands ? 0.06 : 0)];
  b.sweep(o.shirt, [[x, y + 0.12, z - 0.02], [x, y + 0.3, z], chest, [x, y + 0.56, chest[2] + 0.01]], [0.16, 0.17, 0.19, 0.12], 8);
  // Neck and head
  const head: V3 = [x, y + 0.75, chest[2] + 0.03];
  b.bar(SKIN, [x, y + 0.56, chest[2]], [x, y + 0.66, head[2]], 0.045);
  b.blob(SKIN, head, [0.085, 0.11, 0.1], 8, 5);

  if (o.helmet) {
    b.blob(o.helmet, [x, head[1] + 0.035, head[2] - 0.01], [0.135, 0.13, 0.15], 10, 6);
    b.box(GLASS, [x, head[1] + 0.01, head[2] + 0.13], [0.09, 0.045, 0.012]);
  } else {
    b.blob(HAIR, [x, head[1] + 0.04, head[2] - 0.015], [0.09, 0.08, 0.1], 8, 4);

    if (o.hair === 'long') {
      b.sweep(HAIR, [[x, head[1] + 0.02, head[2] - 0.08], [x, head[1] - 0.12, head[2] - 0.12], [x, head[1] - 0.35, head[2] - 0.12]], [0.05, 0.035, 0.02], 5);
      // Jasmine at the plait
      b.blob(plain(0xf2efe4, 0.8), [x, head[1] - 0.04, head[2] - 0.11], [0.05, 0.03, 0.025], 6, 3);
    }
  }

  // Arms: to the handlebar, or folded in the lap
  for (const s of [-1, 1]) {
    const sh: V3 = [x + s * 0.17, y + 0.52, chest[2]];
    const hand: V3 = o.hands ? [o.hands[0] + s * 0.25, o.hands[1], o.hands[2]] : o.side ? [x + 0.2 + s * 0.04, y + 0.12, z + 0.08] : [x + s * 0.1, y + 0.12, z + 0.22];
    const elbow: V3 = [(sh[0] + hand[0]) / 2 + s * 0.06, (sh[1] + hand[1]) / 2 - 0.08, (sh[2] + hand[2]) / 2];
    b.sweep(o.shirt, [sh, elbow], [0.055, 0.045], 6);
    b.sweep(SKIN, [elbow, hand], [0.04, 0.032], 6);
  }
}

export function scooterOccupants() {
  const b = new Builder(true);
  // The man in a helmet, white shirt and mundu; his wife behind in a sari, sitting sideways
  figure(b, [0, 0.8, -0.12], { shirt: plain(0xe4e0d6, 0.85), lower: plain(0xe8e4da, 0.85), hands: [0, 1.04, 0.47], helmet: paint(0x1c2030, 0.3), knees: 0.38, feet: 0.36 });
  b.with({ at: [0, 0, -0.5], yaw: 0 }, () => figure(b, [-0.05, 0.8, 0], { shirt: plain(0x2a6a3a, 0.8), lower: { color: hex(0xe8dcc0), roughness: 0.85, pattern: P.CLOTH }, side: true, feet: 0.32, hair: 'long' }));

  return b.model();
}

export function busOccupants() {
  const b = new Builder(true);
  const heads: Mat[] = [HAIR, plain(0x222018, 0.7), plain(0xe8e4da, 0.8)];
  let k = 0;

  for (let i = 0; i < 9; i++) {
    const z = -4.48 + i * 1.02125;

    for (const s of [-1, 1]) {
      // Not every seat taken this late
      if ((i * 7 + (s + 1) * 3) % 5 < 2) {
        const x = s * (0.55 + ((i + s) % 2) * 0.3);
        b.blob(heads[k++ % 3]!, [x, 1.7, z + 0.2], [0.18, 0.18, 0.12], 6, 3);
        b.blob(SKIN, [x, 2.0, z + 0.2], [0.09, 0.11, 0.1], 6, 4);
        b.blob(HAIR, [x, 2.06, z + 0.18], [0.09, 0.07, 0.1], 6, 3);
      }
    }
  }

  return b.model();
}

export function autoOccupants() {
  const b = new Builder(true);
  figure(b, [0, 0.82, 0.12], { shirt: { color: hex(0x8a7448), roughness: 0.85, pattern: P.CLOTH }, lower: plain(0xd8d2c4, 0.85), hands: [0, 1.06, 0.5], knees: 0.4, feet: 0.34 });
  // A passenger in the back
  figure(b, [0.3, 0.84, -0.72], { shirt: plain(0x3a4a6a, 0.85), lower: plain(0xe4e0d6, 0.85), knees: 0.4, feet: 0.36 });

  return b.model();
}
