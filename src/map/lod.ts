// What is worth drawing, and so worth picking, at a zoom. The routes and spots that sit on top of
// the viewpoints would smear the overview, so they appear once there is room: draw and pick both
// ask here, so nothing is selectable that the person cannot see.

import type { Feature } from './features.ts';

/** Metres per pixel below which a feature shows. */
const FINER_THAN: Partial<Record<Feature['kind'], number>> = {
  encounter: 0.6,
  standing: 0.5,
};

export const showsAt = (f: Feature, mpp: number) => mpp < (FINER_THAN[f.kind] ?? Infinity);
