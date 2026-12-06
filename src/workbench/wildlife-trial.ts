import { z } from 'zod';
import { initialDanger, stepDanger, type EncounterObservation } from '../sim/danger.ts';
import { TICK_SECONDS, type Fact } from '../sim/model.ts';
import { temperament } from '../content/wildlife.ts';

export const percent = (label: string) => z.number().min(0).max(100).describe(label + ' (%)');
export const secondsAt = (tick: number) => Number((tick * TICK_SECONDS).toFixed(2));

// Replay World observations relative to the animals. No GPU or wall clock enters these trials.
export function trial(seed: number, drives: typeof temperament) {
  const danger = initialDanger({ seed }, drives);

  const world: EncounterObservation = {
    x: 0, z: 0, fx: 0, fz: -1, wx: 1, wz: 0, crouching: false, running: false,
    pace: 0, torch: false, voice: false, aloft: false, safe: false, wild: false, cover: false,
    pathX: 0, pathZ: 1, gladeDistance: 300, herdDistance: 300, gladeRadius: 12, herdAt: [], packAt: [],
  };

  function step() {
    const facts: Fact[] = [];
    stepDanger(danger, world, TICK_SECONDS, facts);

    return facts;
  }

  return { danger, world, step };
}
