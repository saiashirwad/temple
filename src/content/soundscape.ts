// Linear gains at the source. Window speech and temple music were band-limited in the edits.
export const nightBeds = {
  bed: 0.34, forest: 0.56, river: 0.92, town: 0.22, canopy: 0.09,
  bamboo: 0.42, frogs: 0.64, drops: 0.48, dogs: 0.44, window: 0.64, temple: 0.52,
};

export const footfalls = {
  sneak: { gain: 0.075, rate: 0.91, low: 2300 },
  walk: { gain: 0.16, rate: 1, low: 7500 },
  run: { gain: 0.25, rate: 1.09, low: 11000 },
};
