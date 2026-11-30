import { z } from 'zod';
import { packKnobs, resolvePack, temperament } from '../../content/wildlife.ts';
import { TICK_SECONDS } from '../../sim/model.ts';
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
    let retreats = 0;

    for (let tick = 1; tick <= 900; tick++) {
      approach.step();

      if (Object.values(approach.danger.dogs).some(d => d.intent === 'press')) firstPress ??= secondsAt(tick);

      // Repeat the confrontation facing all four with the torch from the first Tick.
      beam.step();
      retreats = Object.values(beam.danger.dogs).filter(d => d.intent === 'withdraw').length;

      if (retreats === beam.poses.length) giveUp ??= secondsAt(tick);
    }

    // Sample successive seconds of a chase. Each runner passes two different Dholes
    // 12 s apart, so contact recovery has elapsed before the second opportunity.
    const passes = 12;
    let bites = 0;

    for (let pass = 0; pass < passes; pass++) {
      const runner = encounter();
      runner.world.running = true;
      runner.world.pace = 5;
      const firstContact = 12.5 + pass;

      for (let tick = 1; tick <= 36 / TICK_SECONDS; tick++) {
        const seconds = tick * TICK_SECONDS;
        runner.poses[0]!.z = Math.min(3, 0.8 + 5 * Math.abs(seconds - firstContact));
        runner.poses[1]!.z = Math.min(4, 0.8 + 5 * Math.abs(seconds - firstContact - 12));
        const facts = runner.step();

        if (facts.some(f => f.kind === 'mark' && f.event === 'bitten')) bites++;
      }
    }

    const metrics = { 'First press (s)': firstPress, 'Bites per runner pass': Number((bites / passes).toFixed(2)), 'Torch retreats': retreats, 'Pack gave up (s)': giveUp };

    return { verdict: giveUp !== null && bites <= 2 * passes ? 'pass' : 'fail', reason: '30 s observation and torch trials · 12 runner passes', metrics };
  },
} satisfies ControlSurface<typeof schema, ReturnType<typeof resolvePack>, number>;
