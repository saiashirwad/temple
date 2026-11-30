/** A metre per sample across the playable hills. The outer row has zero cover. */
export const grassExtent = 448;
export const grassSamples = grassExtent * 2 + 1;

export const grassGrid = {
  desktop: { side: 112, step: 0.34, blades: 8 },
  phone: { side: 68, step: 0.4, blades: 6 },
};
