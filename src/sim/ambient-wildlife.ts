// Ambient routines, reactions and calls at the current time of day.
import type { Fact, Model } from './model.ts';
import { activity, warningRadius, wildlifeSites, type Routine } from '../content/ambient-wildlife.ts';

export type WildlifeBehaviour = Routine | 'freeze' | 'alert' | 'climb' | 'withdraw' | 'scan' | 'away';

export type HabitatObservation = {
  intruding: number; clear: number; close: number; audible: number; deerPack: number; langurPack: number;
};

export type WildlifeCall = {
  kind: 'wildlifeCall'; species: 'muntjac' | 'langur' | 'owlet' | 'lapwing';
  cause: 'pack' | 'contact'; distance: number; tick: number;
};

export function initialAmbientWildlife(seed: number) {
  return { shelter: 0, close: 0, deerAlert: false, langurAlert: false, deerCallAt: -1, langurCallAt: -1,
    nextBird: 150 + (seed >>> 0) % 240 };
}

type Habitat = Pick<Model, 'timeOfDay' | 'wildlife'>;

export function behaviour({ wildlife: m, timeOfDay }: Habitat, index: number): WildlifeBehaviour {
  const site = wildlifeSites[index]!;
  const schedule = activity[timeOfDay];

  if (schedule.away & (1 << index)) return 'away';

  if (m.shelter & (1 << index)) return 'withdraw';

  if ((site.species === 'muntjac' && m.deerAlert) || (site.species === 'langur' && m.langurAlert)) return 'alert';

  if (m.close & (1 << index)) return site.species === 'flying-fox' ? 'climb' : 'freeze';

  return site.species === 'langur' ? schedule.langur : site.routine;
}

export function observeHabitat({ wildlife: m, timeOfDay }: Habitat, o: HabitatObservation, tick: number, facts: Fact[]) {
  const schedule = activity[timeOfDay];
  const present = ~schedule.away;
  m.close = o.close & present;
  m.shelter = (m.shelter | o.intruding) & ~o.clear & present;
  // A departing Pack must clear the outer ring before another approach can call.
  const warned = (distance: number, alert: boolean) => distance < warningRadius + (alert ? 6 : 0);
  const deer = warned(o.deerPack, m.deerAlert), langur = warned(o.langurPack, m.langurAlert);

  if (deer && !m.deerAlert && (m.deerCallAt < 0 || tick - m.deerCallAt >= 240)) {
    facts.push({ kind: 'wildlifeCall', species: 'muntjac', cause: 'pack', distance: o.deerPack, tick });
    m.deerCallAt = tick;
  }

  if (langur && !m.langurAlert) m.langurCallAt = tick + 23;

  if (langur && tick >= m.langurCallAt && m.langurCallAt >= 0) {
    facts.push({ kind: 'wildlifeCall', species: 'langur', cause: 'pack', distance: o.langurPack, tick });
    m.langurCallAt = -1;
  }

  if (deer && m.deerCallAt >= 0 && tick - m.deerCallAt > 24) {
    const deerIndex = wildlifeSites.findIndex(site => site.species === 'muntjac');
    m.shelter |= 1 << deerIndex;
  }

  m.deerAlert = deer;
  m.langurAlert = langur;

  if (tick < m.nextBird) return;
  m.nextBird = tick + schedule.contactInterval;

  for (const [i, site] of wildlifeSites.entries()) {
    const id = site.species;

    if (!(o.audible & present & (1 << i)) || (o.close & (1 << i))) continue;

    if (id === 'owlet' || id === 'lapwing') facts.push({ kind: 'wildlifeCall', species: id, cause: 'contact', distance: 0, tick });
  }
}
