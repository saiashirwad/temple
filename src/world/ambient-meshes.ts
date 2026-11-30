import { Builder, hex, P, xf, type V3 } from '../render/geo.ts';
import type { Species } from '../content/ambient-wildlife.ts';

const coat = (rgb: number) => ({ color: hex(rgb), roughness: 0.92, pattern: P.PLAIN, doubleSided: true });
const chestnut = coat(0xad6c42), buff = coat(0xd9b689), black = coat(0x342e2a);
const silver = coat(0x978c7d), cream = coat(0xe0d4bc), ochre = coat(0xc68c48);

type Joint = 'body' | 'neck' | 'tail' | 'left' | 'right' | 'strideA' | 'strideB';

type Piece = { joint: Joint; pivot: V3; draw: (b: Builder) => void };

function quadruped(deer: boolean): Piece[] {
  const fur = deer ? chestnut : silver, leg = deer ? 0.34 : 0.13;
  const back = leg + (deer ? 0.18 : 0.09), length = deer ? 0.42 : 0.3;

  const legs: Piece[] = [];

  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    legs.push({ joint: side === end ? 'strideA' : 'strideB', pivot: [side * (deer ? 0.09 : 0.06), back, end * length * 0.68 + side * 0.025], draw(b) {
      b.sweep(fur, [[0, 0, 0], [0, leg * 0.72 - back, -end * 0.06], [0, 0.04 - back, 0]], [leg * 0.24, leg * 0.12, 0.018]);
      b.blob(black, [0, 0.025 - back, 0.016], [0.023, 0.023, 0.04]);
    } });
  }

  return [
    ...legs,
    { joint: 'body', pivot: [0, 0, 0], draw(b) {
      b.blob(fur, [0, back, 0], [deer ? 0.16 : 0.1, back - leg, length], 12, 7);

      for (const side of [-1, 1]) {
        if (!deer) for (let i = 0; i < 5; i++) b.blob(black, [side * 0.084, back + 0.02, (i - 2) * 0.075], [0.018, 0.021, 0.027]);
      }
    } },
    { joint: 'neck', pivot: [0, back + 0.03, length * 0.68], draw(b) {
      const h = deer ? 0.24 : 0.035, w = deer ? 0.09 : 0.068;
      b.sweep(fur, [[0, 0, 0], [0, h, 0.09], [0, h, 0.18], [0, h - 0.04, 0.27]], [w, w, w * 0.85, w * 0.48], 10);
      b.blob(black, [0, h - 0.032, 0.27], [w * 0.45, 0.024, 0.022]);

      for (const s of [-1, 1]) {
        b.sweep(fur, [[s * w * 0.6, h + 0.03, 0.1], [s * w * 1.18, h + 0.08, 0.08], [s * w * 1.45, h + (deer ? 0.17 : 0.10), 0.07]], [0.024, 0.034, 0.003]);
        b.blob(black, [s * w * 0.79, h + 0.012, 0.171], [0.012, 0.013, 0.016]);
      }
    } },
    { joint: 'tail', pivot: [0, back + 0.045, -length * 0.86], draw(b) {
      if (deer) b.sweep(buff, [[0, 0, 0], [0, -0.02, -0.055], [0, -0.10, -0.065]], [0.036, 0.034, 0.012]);
      else for (let i = 0; i < 8; i++) {
        const point = (n: number): V3 => [0.024 * n, -0.018 * n, -0.051 * n];
        b.sweep(i % 2 ? black : cream, [point(i), point(i + 1)], [0.037 - i * 0.0036, 0.037 - (i + 1) * 0.0036]);
      }
    } },
  ];
}

function langur(): Piece[] {
  return [
    { joint: 'body', pivot: [0, 0, 0], draw(b) {
      b.blob(black, [0, 0.28, -0.03], [0.16, 0.27, 0.15], 12, 8);

      for (const s of [-1, 1]) {
        b.sweep(black, [[s * 0.11, 0.40, 0.03], [s * 0.16, 0.18, 0.14], [s * 0.12, 0.04, 0.26]], [0.053, 0.044, 0.029]);
        b.sweep(black, [[s * 0.08, 0.11, -0.05], [s * 0.17, 0.15, 0.13], [s * 0.12, 0.035, 0.17]], [0.08, 0.062, 0.033]);
      }
    } },
    { joint: 'neck', pivot: [0, 0.48, 0], draw(b) {
      b.blob(buff, [0, 0.08, 0], [0.123, 0.14, 0.117], 12, 8);
      b.blob(black, [0, 0.073, 0.085], [0.080, 0.086, 0.065], 9, 6);
      b.blob(coat(0x514338), [0, 0.048, 0.147], [0.046, 0.034, 0.024]);

      for (const s of [-1, 1]) b.blob(ochre, [s * 0.036, 0.097, 0.138], [0.009, 0.006, 0.007]);

    } },
    { joint: 'tail', pivot: [0, 0.13, -0.13], draw(b) {
      b.sweep(black, [[0, 0, 0], [0.05, -0.04, -0.12], [0.12, -0.33, -0.18], [0.16, -0.66, -0.17], [0.22, -0.77, -0.12]], [0.046, 0.04, 0.032, 0.022, 0.012], 8);
    } },
  ];
}

function birds(owl: boolean): Piece[] {
  const h = owl ? 0.095 : 0.19, fur = owl ? silver : chestnut;

  return [
    { joint: 'body', pivot: [0, 0, 0], draw(b) {
      for (const s of [-1, 1]) {
        const x = s * 0.04;
        b.sweep(ochre, [[x, h, 0], [x, 0.02, 0.012], [x, 0.009, 0.045]], [0.009, 0.007, 0.004]);
      }

      b.blob(cream, [0, h + 0.04, 0], [0.077, 0.085, 0.104], 10, 7);

      for (const s of [-1, 1]) {
        b.sweep(fur, [[s * 0.055, h + 0.09, 0.035], [s * 0.067, h + 0.06, -0.03], [s * 0.039, h + 0.008, -0.145]], [0.039, 0.042, 0.008]);

        if (owl) for (let i = 0; i < 3; i++) b.blob(cream, [s * 0.103, h + 0.064, -0.02 - i * 0.019], [0.006, 0.005, 0.007]);
      }
    } },
    { joint: 'neck', pivot: [0, h + 0.116, 0.036], draw(b) {
      const r = owl ? 0.075 : 0.049;
      b.blob(owl ? silver : black, [0, r * 0.47, 0.01], [r, r, r * 0.94], 12, 8);

      for (const s of [-1, 1]) {
        b.blob(owl ? cream : coat(0xc95438), [s * r * 0.5, r * 0.6, r * 0.75], [r * 0.4, r * 0.36, r * 0.3]);
        b.blob(black, [s * r * 0.5, r * 0.6, r * 1.01], [r * 0.18, r * 0.21, 0.008]);
      }

      b.sweep(owl ? ochre : black, [[0, r * 0.32, r * 0.76], [0, 0, r + (owl ? 0.015 : 0.06)]], [0.017, 0.002]);
    } },
  ];
}

function bat(): Piece[] {
  const wings: Piece[] = ([-1, 1] as const).map(s => ({
    joint: s < 0 ? 'left' : 'right', pivot: [s * 0.035, 0.045, 0.05], draw(b) {
      const wrist: V3 = [s * 0.34, 0.05, 0.13];
      const edge: V3[] = [[s * 0.64, 0.015, 0.09], [s * 0.44, 0, -0.025], [s * 0.39, -0.015, -0.12], [s * 0.23, 0, -0.11], [s * 0.18, -0.02, -0.22], [0, 0, -0.15], [0, 0, 0]];

      for (let i = 1; i < edge.length; i++) b.tri(black, wrist, edge[i - 1]!, edge[i]!, [0, 1, 0]);
      b.sweep(chestnut, [[0, 0, 0], wrist, edge[0]!], [0.017, 0.01, 0.002]);
    },
  }));

  return [{ joint: 'body', pivot: [0, 0, 0], draw(b) {
    b.blob(black, [0, 0, 0], [0.06, 0.064, 0.16], 9, 6);
    b.blob(ochre, [0, 0.03, 0.088], [0.065, 0.066, 0.068]);
    b.sweep(black, [[0, 0.05, 0.11], [0, 0.065, 0.16], [0, 0.045, 0.205]], [0.044, 0.04, 0.017]);
  } }, ...wings];
}

export function animalPieces(id: Species): Piece[] {
  switch (id) {
    case 'muntjac': return quadruped(true);
    case 'civet': return quadruped(false);
    case 'langur': return langur();
    case 'flying-fox': return bat();
    case 'lapwing': return birds(false);
    case 'owlet': return birds(true);
  }
}

export function animalMesh(id: Species) {
  const b = new Builder(true);

  for (const piece of animalPieces(id)) b.with(xf(piece.pivot), () => piece.draw(b));

  return b.model();
}
