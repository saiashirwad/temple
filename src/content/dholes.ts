// Signed ground speed in metres/second at the authored clip rate.
// Retreat faces the threat while travelling backward.
export const dholeGaits = {
  walk: { pace: 0.92, seconds: 0.76, stance: 0.64 },
  trot: { pace: 2.2, seconds: 0.46, stance: 0.43 },
  gallop: { pace: 6.4, seconds: 0.34, stance: 0.22 },
  stalk: { pace: 0.55, seconds: 1.04, stance: 0.73 },
  retreat: { pace: -0.72, seconds: 0.82, stance: 0.62 },
  circle: { pace: 1.16, seconds: 0.68, stance: 0.60 },
  flee: { pace: 7, seconds: 0.32, stance: 0.21 },
} as const;

export const dholeClips = [
  'idle', 'look', 'sniff', 'walk', 'trot', 'gallop', 'stalk', 'freeze', 'alert',
  'whistle', 'retreat', 'circle', 'lunge', 'bite', 'tug', 'flee', 'lie_down', 'groom', 'snarl',
] as const;

export type DholeClip = typeof dholeClips[number];
