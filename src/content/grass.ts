/** A metre per sample across the playable hills. The outer row has zero cover. */
export const grassExtent = 448;
export const grassSamples = grassExtent * 2 + 1;

export const grassGrid = {
  desktop: { side: 120, step: 0.24, blades: 10, outerStep: 0.84, outerBlades: 5 },
  phone: { side: 72, step: 0.32, blades: 7, outerStep: 0.92, outerBlades: 4 },
};
