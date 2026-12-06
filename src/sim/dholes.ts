// The dhole pack's bodies, owned by the Model: where each dhole is, which way it faces, how fast it
// goes and how far through its stride. Plain numbers in plain arrays, so a snapshot is JSON. What the
// pack wants (intent, fear, bites) is in Danger; steering turns that into movement, here, in update.
import type { DholeClip } from '../content/dholes.ts';
import { TUNING } from '../content/tuning.ts';
import { rng } from '../math/random.ts';
import type { Danger } from './danger.ts';
import { steer } from './steering.ts';
import type { AnimalPose } from './perception.ts';

const D = TUNING.dholes;

/** One entry per possible dhole, by slot. */
export interface Dholes { x: number[]; z: number[]; yaw: number[]; speed: number[]; phase: number[] }

/** How many dholes are out: none while the pack is away, otherwise its size. */
export const dholesShown = (danger: Pick<Danger, 'pack' | 'size'>) => danger.pack === 'away' ? 0 : danger.size;

export function initialDholes(seed: number): Dholes {
  const random = rng(seed);
  const column = () => Array.from({ length: D.size[1] }, () => 0);

  return { x: column(), z: column(), yaw: column(), speed: column(), phase: column().map(() => random() * 6) };
}

export function placeDhole(d: Dholes, slot: number, x: number, z: number, yaw: number, speed: number) {
  d.x[slot] = x;
  d.z[slot] = z;
  d.yaw[slot] = yaw;
  d.speed[slot] = speed;
}

/** The first `size` dholes as poses, for perception. */
export const dholePoses = (d: Dholes, size: number): AnimalPose[] => Array.from({ length: size }, (_, i) => ({ x: d.x[i]!, z: d.z[i]!, yaw: d.yaw[i]! }));

/** Projects a decision onto a pose. The clip renderer matches its gait to ground speed. */
export function dholeClip(m: Danger, slot: number, speed: number): DholeClip | undefined {
  const dog = m.dogs[slot];

  if (!dog) return undefined;

  if (m.clock < dog.callUntil && speed < 0.45) return 'whistle';

  switch (dog.intent) {
    case 'wait': return speed < 0.25 ? 'sniff' : 'walk';
    case 'withdraw': return speed > 3.7 ? 'flee' : 'trot';
    case 'circle': return speed < 0.12 ? 'look' : 'circle';
    case 'press': return speed > 3.7 ? 'gallop' : 'trot';
    case 'travel': return speed < 0.12 ? 'alert' : speed < 1.55 ? 'walk' : 'trot';
  }
}

/**
 * Moves each shown dhole one step toward where its intent takes it.
 * - travel: along the pack's route across the path, in file; at the crossing the lead stops to look and the rest close up behind it.
 * - circle: holds off at a distance from where it last noticed you, going round you.
 * - press: a dog seeing a runner off: follows at a few metres' standoff, faster than you run.
 * - withdraw: off, away from you; a dog that never noticed you just walks on along the route.
 */
export function steerDholes(d: Dholes, m: Danger, dt: number) {
  if (!dt) return;
  const shown = dholesShown(m), route = m.route;
  const active = (i: number) => m.dogs[i] && m.dogs[i]!.intent !== 'withdraw';
  const lead = Array.from({ length: shown }, (_, i) => i).find(active) ?? -1;
  const holding = m.hold > 0;

  for (let i = 0; i < shown; i++) {
    const dog = m.dogs[i];

    if (!dog) continue;
    const x = d.x[i]!, z = d.z[i]!;
    const dx = dog.x - x, dz = dog.z - z, len = Math.hypot(dx, dz) || 1;
    const side = i - (m.size - 1) / 2 < 0 ? -1 : 1;

    if (m.clock < dog.callUntil && dog.intent !== 'withdraw') steer(d, i, x, z, 0, dt);
    else if (dog.intent === 'withdraw') {
      if (route && !dog.seen) steer(d, i, x + route.dx * D.leaving.ahead, z + route.dz * D.leaving.ahead, D.crossing.speed, dt);
      else steer(d, i, x - dx / len * D.leaving.ahead, z - dz / len * D.leaving.ahead, D.leaving.speed, dt);
    } else if (dog.intent === 'wait') {
      steer(d, i, dog.x - dx / len * 4, dog.z - dz / len * 4, D.investigateSpeed, dt);
    } else if (dog.intent === 'press') {
      // Keep `standoff` metres off the person, on this side of them
      const stand = dog.standoff;
      steer(d, i, dog.x - dx / len * stand, dog.z - dz / len * stand, D.chase.speed, dt);
    } else if (dog.intent === 'circle') {
      const radius = D.ring[0] + dog.fear * D.ring[1];
      const angle = Math.atan2(-dx, -dz) + side * 0.32;
      steer(d, i, dog.x + Math.sin(angle) * radius, dog.z + Math.cos(angle) * radius, D.investigateSpeed, dt);
    } else if (route) {
      // The one ahead in the file: close up behind it, but not past the gap
      let ahead = i - 1;

      while (ahead >= 0 && !active(ahead)) ahead--;
      const gap = ahead >= 0 ? Math.hypot(d.x[ahead]! - x, d.z[ahead]! - z) : Infinity;
      const stop = holding && (i === lead || gap < D.crossing.file * 1.1);
      steer(d, i, x + route.dx * D.leaving.ahead, z + route.dz * D.leaving.ahead, stop ? 0 : D.crossing.speed, dt);
    } else {
      steer(d, i, x, z, 0, dt);
    }

    d.phase[i] = d.phase[i]! + d.speed[i]! / D.stride * Math.PI * 2 * dt;
  }
}
