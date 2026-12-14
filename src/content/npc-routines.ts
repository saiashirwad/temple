// Daily routines on the same clear routes, with the original night walk as the base pace.
import type { ClipName } from './asset-files.ts';
import type { TimeOfDay } from './time.ts';

export type Round = 'temple' | 'errand' | 'sweep' | 'beat';

export const routines = {
  Dawn: { pace: { temple: 1.2, errand: 0.75, sweep: 1.3, beat: 1 }, sweeping: true, closing: false },
  Day: { pace: { temple: 0.7, errand: 1.25, sweep: 1, beat: 1 }, sweeping: false, closing: false },
  Dusk: { pace: { temple: 0.85, errand: 1.1, sweep: 1, beat: 1 }, sweeping: false, closing: true },
  Night: { pace: { temple: 1, errand: 1, sweep: 1, beat: 1 }, sweeping: true, closing: true },
} satisfies Record<TimeOfDay, { pace: Record<Round, number>; sweeping: boolean; closing: boolean }>;

/** Return the scheduled clip, or leave the person's usual random turns alone. */
export function gesture(period: TimeOfDay, seconds: number, clip: ClipName, swap: ClipName) {
  if (period === 'Night') return;

  if (clip === 'drink_drinking') return seconds % (period === 'Dawn' ? 7 : 15) < 4 ? clip : swap;

  if (clip !== 'gestic_talk_neutral_01' && swap !== 'gestic_talk_neutral_01') return;

  // Both men listen at first light. At the counter and mosque gate the pair's clips
  // are opposites, so swapping together hands the conversation to the other man.
  if (period === 'Dawn') return clip === 'gestic_talk_neutral_01' ? swap : clip;
  const turn = period === 'Day' ? 4 : 9;

  return Math.floor(seconds / turn) % 2 === 0 ? clip : swap;
}
