import { z } from 'zod';
import { herdKnobs, resolveHerd, temperament } from '../../content/wildlife.ts';
import { percent, secondsAt, trial } from '../wildlife-trial.ts';
import type { ControlSurface } from '../surface.ts';

const schema = z.object({
  vigilance: percent('Vigilance'),
  calfProtection: percent('Calf protection'),
  tolerance: percent('Light and noise tolerance'),
  escalation: percent('Display escalation'),
});

export const herd = {
  title: 'Herd temperament', schema, defaults: herdKnobs, resolve: resolveHerd,
  scenario(seed, drives) {
    const values = { ...temperament, herd: drives };
    const herdAt = [{ x: 0, z: 0, yaw: 0 }, { x: -2, z: -3, yaw: 0 }, { x: 0, z: -8, yaw: 0 }];
    const warning = trial(seed, values);
    Object.assign(warning.world, { herdAt, gladeDistance: 12, herdDistance: 12, z: 12, torch: true, voice: true });
    let rumble: number | null = null, display: number | null = null, mock: number | null = null;

    for (let tick = 1; tick <= 900; tick++) {
      warning.step();

      if (warning.danger.warned >= 1) rumble ??= secondsAt(tick);

      if (warning.danger.warned === 2) display ??= secondsAt(tick);

      if (warning.danger.charge?.mock) mock ??= secondsAt(tick);
    }

    // A second quiet pass approaches the cow–calf line crosswind at 1 m/s.
    const crossing = trial(seed, values);
    Object.assign(crossing.world, { herdAt, gladeDistance: 6, z: -4, wz: 1, wx: 0, cover: true, crouching: true });
    let defence: number | null = null;

    for (let tick = 1; tick <= 150; tick++) {
      crossing.world.x = 5 - tick / 30;
      crossing.world.herdDistance = Math.hypot(crossing.world.x, crossing.world.z);
      crossing.step();

      if (crossing.danger.charge?.mock === false) defence ??= Number(crossing.world.x.toFixed(2));
    }

    const metrics = { 'First rumble (s)': rumble, 'First display (s)': display, 'Mock charge (s)': mock, 'Calf corridor defence (m)': defence };
    const passed = rumble !== null && display !== null && mock !== null && rumble < display && display < mock && defence !== null;

    return { verdict: passed ? 'pass' : 'fail', reason: '30 s lit approach · 5 s calf crossing', metrics };
  },
} satisfies ControlSurface<typeof schema, ReturnType<typeof resolveHerd>, number>;
