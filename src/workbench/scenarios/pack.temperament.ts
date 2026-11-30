import { z } from 'zod';
import { packKnobs, resolvePack, temperament } from '../../content/wildlife.ts';
import { percent, secondsAt, trial } from '../wildlife-trial.ts';
import type { ControlSurface } from '../surface.ts';

const schema = z.object({
  aggression: percent('Aggression'),
  persistence: percent('Pursuit persistence'),
  torchAversion: percent('Torch aversion'),
});

export const pack = {
  title: 'Pack temperament', schema, defaults: packKnobs, resolve: resolvePack,
  scenario(seed, drives) {
    const encounter = () => {
      const sample = trial(seed, { ...temperament, pack: drives });
      const poses = Array.from({ length: 4 }, (_, slot) => ({ x: 0, z: 3 + slot, yaw: Math.PI }));
      sample.world.packAt = poses;
      sample.danger.pack = 'searching';
      sample.danger.size = poses.length;

      return { ...sample, poses };
    };

    const approach = encounter(), beam = encounter();
    beam.world.torch = true;
    beam.world.fz = 1;
    let firstPress: number | null = null, giveUp: number | null = null;
    let bites = 0, retreats = 0;

    for (let tick = 1; tick <= 900; tick++) {
      // Turn away, then run within contact of one watching Dhole.
      approach.world.running = tick > 237 && tick <= 285;
      approach.world.pace = approach.world.running ? 5 : 0;
      approach.poses[0]!.z = approach.world.running ? 0.9 : 3;
      const facts = approach.step();
      const bitten = facts.some(f => f.kind === 'mark' && f.event === 'bitten');

      if (bitten) bites++;

      if (bitten || Object.values(approach.danger.dogs).some(d => d.intent === 'press')) firstPress ??= secondsAt(tick);

      // Repeat the confrontation facing all four with the torch from the first Tick.
      beam.step();
      retreats = Object.values(beam.danger.dogs).filter(d => d.intent === 'withdraw').length;

      if (retreats === beam.poses.length) giveUp ??= secondsAt(tick);
    }

    const metrics = { 'First press (s)': firstPress, Bites: bites, 'Torch retreats': retreats, 'Pack gave up (s)': giveUp };

    return { verdict: giveUp !== null && bites <= 1 ? 'pass' : 'fail', reason: '30 s runner pass · 30 s torch stand', metrics };
  },
} satisfies ControlSurface<typeof schema, ReturnType<typeof resolvePack>, number>;
