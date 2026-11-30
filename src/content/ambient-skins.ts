import type { Species } from './ambient-wildlife.ts';
import type { InspectionFrame } from './asset-files.ts';

export const ambientSkins = {
  muntjac: { clips: ['freeze', 'browse', 'alert', 'withdraw'], closeup: { target: [0, 0.75, 0.44], span: 0.38 } },
  civet: { clips: ['freeze', 'sniff', 'withdraw'], closeup: { target: [0, 0.23, 0.31], span: 0.28 } },
  langur: { clips: ['freeze', 'roost', 'alert'], closeup: { target: [0, 0.52, 0.07], span: 0.39 } },
  lapwing: { clips: ['freeze', 'probe'], closeup: { target: [0, 0.25, 0.07], span: 0.19 } },
  owlet: { clips: ['freeze', 'watch'], closeup: { target: [0, 0.21, 0.04], span: 0.20 } },
  'flying-fox': { clips: ['circle', 'climb'], closeup: { target: [0, 0.015, 0.10], span: 0.43 } },
} satisfies Record<Species, { clips: string[]; closeup: InspectionFrame }>;

// Metres per second during the contact interval of the one-second withdraw clips.
export const ambientPace = { muntjac: 0.72, civet: 0.40 };

export function skinFile(species: Species, second: boolean) {
  return 'beasts/' + species + (second ? '-b' : '') + '.glb';
}
