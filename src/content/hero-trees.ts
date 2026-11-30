// Each trial tree borrows the closest existing canopy placement and its ground height.
export const heroTreeSpots = [
  { species: 'banyan', x: 112, z: -119 },
  { species: 'mango', x: 119, z: -106 },
  { species: 'coconut', x: 96, z: -98 },
  { species: 'banyan', x: -160.4, z: -102.01 },
  { species: 'mango', x: -181, z: -112 },
  { species: 'coconut', x: -158, z: -99 },
] as const;

// The 2K material trial only requests its close inspection tier inside this distance.
// The mesh-to-portrait band also follows the World's quality settings.
export const heroTreeDistances = { nearEnd: 16, nearFade: 4, midMinimum: 40 };
