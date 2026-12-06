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
      const poses = Array.from({ length: 4 }, (_, slot) => ({ x: 0, z: 13 + slot, yaw: Math.PI }));
      sample.world.packAt = poses;
      sample.danger.pack = 'searching';
      sample.danger.size = poses.length;

      return { ...sample, poses };
    };

    const approach = encounter(), beam = encounter();
    beam.world.torch = true;
    beam.world.fz = 1;
    let firstLeave: number | null = null, giveUp: number | null = null;
    let retreats = 0;

    for (let tick = 1; tick <= 900; tick++) {
      approach.step();

      if (Object.values(approach.danger.dogs).some(d => d.intent === 'withdraw')) firstLeave ??= secondsAt(tick);

      // Repeat the confrontation facing all four with the torch from the first Tick.
      beam.step();
      retreats = Object.values(beam.danger.dogs).filter(d => d.intent === 'withdraw').length;

      if (retreats === beam.poses.length) giveUp ??= secondsAt(tick);
    }

    // A runner at the dogs for 6 s, then standing still facing them: how many follow, and how soon the last stops.
    const passes = 12;
    let following = 0, halted = 0, stops = 0;

    for (let pass = 0; pass < passes; pass++) {
      const runner = encounter();
      runner.world.running = true;
      runner.world.pace = 5;
      runner.world.fz = 1;
      let stoppedAt: number | null = null;

      for (let tick = 1; tick <= 14 / TICK_SECONDS; tick++) {
        const seconds = tick * TICK_SECONDS;

        // Each pass starts a second later, so a different Tick of the dogs' gaze meets the runner
        if (seconds > 6 + pass * 0.1 && stoppedAt === null) {
          Object.assign(runner.world, { running: false, pace: 0 });
          stoppedAt = seconds;
        }

        runner.step();
        const pressing = Object.values(runner.danger.dogs).filter(d => d.intent === 'press').length;

        if (stoppedAt === null) following = Math.max(following, pressing);
        else if (pressing === 0 && seconds - stoppedAt > 0) { halted += seconds - stoppedAt; stops++; break; }
      }
    }

    const metrics = { 'First dog leaves a back-turned player (s)': firstLeave, 'Dogs following a runner (most)': following, 'Seconds to stop after you stop': stops ? Number((halted / stops).toFixed(2)) : null, 'Torch retreats': retreats, 'Pack gave up (s)': giveUp };

    return { verdict: giveUp !== null && stops === passes ? 'pass' : 'fail', reason: '30 s observation and torch trials · 12 runner passes, none bites', metrics };
  },
} satisfies ControlSurface<typeof schema, ReturnType<typeof resolvePack>, number>;
