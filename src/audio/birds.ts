// A bird within earshot, chosen by light and habitat.
import type { TimeOfDay } from '../content/time.ts';

export function birdCall(period: TimeOfDay, forest: boolean, roll: number) {
  switch (period) {
    case 'Night':
      if (!forest) return roll < 0.5 ? 'scops' : 'nightjar';

      return roll < 0.4 ? 'nightjar' : roll < 0.75 ? 'owl' : 'scops';
    case 'Dawn':
      if (roll < (forest ? 0.42 : 0.23)) return 'thrush';

      return roll < 0.54 ? 'cuckoo' : roll < 0.8 ? 'warble' : 'twitter';
    case 'Day':
      if (roll < 0.18) return forest ? 'cuckoo' : 'lapwing';

      return roll < 0.33 ? 'cuckoo' : roll < 0.7 ? 'warble' : 'twitter';
    case 'Dusk':
      return roll < 0.5 ? 'warble' : forest ? 'cuckoo' : 'lapwing';
  }
}
