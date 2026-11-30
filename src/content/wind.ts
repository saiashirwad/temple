export const nightWind = {
  strength: 1, directionX: 0.89, directionZ: 0.456,
  lull: 0.045, frontFrequency: 0.44, frontSpacing: 0.105, turbulence: 0.18,
  grassBend: 0.27,
};

// Maximum displacement in local metres at full gust, and branch rate in radians/s.
const broadleaf = { stem: 0.035, branch: 0.155, edge: 0.023, rate: 1.8 };
const palm = { stem: 0.035, branch: 0.32, edge: 0.038, rate: 2.4 };
const understory = { stem: 0.016, branch: 0.068, edge: 0.014, rate: 2.2 };

const characters = {
  coconut: palm, areca: { ...palm, stem: 0.055, branch: 0.21 },
  bamboo: { stem: 0.19, branch: 0.12, edge: 0.043, rate: 3.2 },
  teak: { stem: 0.026, branch: 0.10, edge: 0.042, rate: 1.25 },
  banana: { stem: 0.028, branch: 0.18, edge: 0.069, rate: 2.7 },
  fern: { stem: 0.014, branch: 0.075, edge: 0.018, rate: 2.2 },
  'fallen-log': { stem: 0, branch: 0, edge: 0, rate: 0 },
};

function hasCharacter(species: string): species is keyof typeof characters {
  return Object.hasOwn(characters, species);
}

export function windCharacter(id: string) {
  const [group, species] = id.split('/');

  if (species && hasCharacter(species)) return characters[species];

  return group === 'tree' ? broadleaf : understory;
}
