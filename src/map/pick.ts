// What is under a pointer: the nearest of the features on the layers that are showing, tested
// against their geometry as the map now draws them (a dragged feature is where it was dragged to).
// A thing that is not drawn at this zoom cannot be picked. Small, specific things win over the
// large areas they sit in.

import { anchorOf, corners, shifted, type Feature, type Geometry, type XZ } from './features.ts';
import { showsAt } from './lod.ts';
import type { Hit, MapModel } from './model.ts';

const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function toSegment(p: XZ, a: XZ, b: XZ) {
  const vx = b[0] - a[0], vz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz || 1)));

  return Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]);
}

const insidePolygon = (p: XZ, poly: XZ[]) => {
  let inside = false;

  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;

    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }

  return inside;
};

/** How well `p` hits a geometry: smaller is better, null is a miss. `tol` is the slop in metres. */
export function score(geometry: Geometry, p: XZ, tol: number): number | null {
  switch (geometry.kind) {
    case 'point': return dist(geometry.at, p) <= tol ? dist(geometry.at, p) : null;

    case 'line': {
      let best = Infinity;

      for (let i = 0; i + 1 < geometry.pts.length; i++) best = Math.min(best, toSegment(p, geometry.pts[i]!, geometry.pts[i + 1]!));

      return best <= Math.max(geometry.width / 2, tol) ? tol + best : null;
    }

    case 'rect': return insidePolygon(p, corners(geometry)) ? 3 * tol + Math.sqrt(geometry.hx * geometry.hz) * 0.1 : null;
    case 'circle': return dist(geometry.at, p) <= geometry.r + tol ? 3 * tol + geometry.r * 0.1 : null;
    case 'polygon': return insidePolygon(p, geometry.pts) ? 4 * tol + 50 : null;
  }
}

export function pickFeature(features: readonly Feature[], m: Pick<MapModel, 'layers' | 'moves' | 'view'>, p: XZ): Hit | null {
  const tol = Math.max(0.4, 7 * m.view.mpp);
  let best: { feature: Feature; geometry: Geometry; score: number } | null = null;

  for (const feature of features) {
    if (!m.layers[feature.layer] || !showsAt(feature, m.view.mpp)) continue;
    const moved = m.moves[feature.id];
    const geometry = moved ? shifted(feature.geometry, moved) : feature.geometry;
    const s = score(geometry, p, tol);

    if (s !== null && (!best || s < best.score)) best = { feature, geometry, score: s };
  }

  if (!best) return null;

  return { selection: { kind: 'feature', id: best.feature.id }, anchor: best.feature.mover ? anchorOf(best.geometry) : null };
}
