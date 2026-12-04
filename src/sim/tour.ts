// The slow walk the game takes before anyone steers: a closed path through the town.
import { TOUR } from '../content/world.ts';

/** The tour as a dense closed polyline with distances along it. */
export function tourPath() {
  const pts: [number, number][] = [];
  const n = TOUR.length;

  for (let i = 0; i < n; i++) {
    const p0 = TOUR[(i - 1 + n) % n]!;
    const p1 = TOUR[i]!;
    const p2 = TOUR[(i + 1) % n]!;
    const p3 = TOUR[(i + 2) % n]!;
    const steps = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 4);

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, e: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (3 * b - a - 3 * c + e) * t3);
      pts.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }

  const at: number[] = [0];

  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i % pts.length]!;
    at.push(at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }

  const total = at[pts.length]!;

  const sample = (s: number): [number, number] => {
    s = ((s % total) + total) % total;
    let lo = 0;
    let hi = pts.length;

    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;

      if (at[mid]! <= s) lo = mid;
      else hi = mid;
    }

    const a = pts[lo]!;
    const b = pts[(lo + 1) % pts.length]!;
    const t = (s - at[lo]!) / (at[lo + 1]! - at[lo]!);

    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };

  const nearest = (x: number, z: number) => {
    let best = 0;
    let bd = Infinity;

    for (let i = 0; i < pts.length; i++) {
      const dd = Math.hypot(pts[i]![0] - x, pts[i]![1] - z);

      if (dd < bd) {
        bd = dd;
        best = i;
      }
    }

    return at[best]!;
  };

  return { sample, nearest, total };
}
