// One site per species. Distances in metres, angles in radians.
export const wildlifeSites = [
  { species: 'muntjac', x: -164.4, z: -112.8, yaw: 0.95, wariness: 3, routine: 'browse' },
  { species: 'langur', x: -167, z: -117, yaw: 0.6, wariness: 5, routine: 'roost' },
  { species: 'lapwing', x: -176.4, z: -112.5, yaw: 2, wariness: 3, routine: 'probe' },
  { species: 'flying-fox', x: -180, z: -115, yaw: 0, wariness: 7, routine: 'circle' },
  { species: 'civet', x: 21.8, z: 2.7, yaw: -1, wariness: 3, routine: 'sniff' },
  { species: 'owlet', x: 23, z: 1.9, yaw: -1.9, wariness: 3, routine: 'watch' },
] as const;

export type Species = typeof wildlifeSites[number]['species'];

export type Routine = typeof wildlifeSites[number]['routine'];

export const warningRadius = 18;
