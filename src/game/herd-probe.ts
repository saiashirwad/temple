// What is wrong with the herd's bodies, counted every Tick, for the state readout and for recordings:
// how often a body stood in something solid or in another, how fast one turned and how long one was
// stopped short. After the fix every count of a fault stays at zero.
import { TUNING } from '../content/tuning.ts';
import { wrap } from '../math/math.ts';
import type { Model } from '../sim/model.ts';

const PAIRS = [[0, 1], [0, 2], [1, 2]] as const;

/** What is a fault: a second pressed into something solid (a trunk, a wall, another body), or this long held up. */
const SOLID_TICKS = 30, STUCK_SECONDS = 4;

/** `problem` hears each kind of fault once, the first time it is seen. */
export function createHerdProbe(model: Model, solidsAt: (slot: number, x: number, y: number, z: number, size: number) => number, problem: (text: string) => void) {
  const { herd } = model;
  const slots = herd.x.length;
  const zeros = () => Array.from({ length: slots }, () => 0);
  const lastYaw = herd.yaw.slice();

  const stats = {
    ticks: 0,
    /** Ticks each member's body was pressed into something solid. */
    inSolid: zeros(),
    /** The closest each pair's centres came, and how much of the two bodies' reach that left between them (negative: their reaches overlapped, which is a close pass, not a fault). */
    closest: PAIRS.map(() => Infinity),
    room: PAIRS.map(() => Infinity),
    /** Ticks each pair's bodies stood overlapping, taking each as a round footprint of its width. */
    overlapped: PAIRS.map(() => 0),
    /** The fastest each turned, radians a second, and the fastest while standing nearly still. */
    turned: zeros(),
    pivoted: zeros(),
    fastest: zeros(),
    /** The longest each was held up by something solid, seconds. */
    stuck: zeros(),
  };

  const reported = new Set<string>();

  const report = (kind: string, text: string) => {
    if (reported.has(kind)) return;
    reported.add(kind);
    problem(`herd ${text} at ${(model.tick / 30).toFixed(1)} s`);
  };

  return {
    stats,
    step(dt: number) {
      if (!dt || !herd.live) return;
      stats.ticks++;

      for (let i = 0; i < slots; i++) {
        if (solidsAt(i, herd.x[i]!, herd.y[i]!, herd.z[i]!, TUNING.herd.sizes[i]!) > 0) stats.inSolid[i]!++;
        const turn = Math.abs(wrap(herd.yaw[i]! - lastYaw[i]!)) / dt;
        stats.turned[i] = Math.max(stats.turned[i]!, turn);

        if (herd.speed[i]! < 0.2) stats.pivoted[i] = Math.max(stats.pivoted[i]!, turn);
        stats.fastest[i] = Math.max(stats.fastest[i]!, herd.speed[i]!);
        stats.stuck[i] = Math.max(stats.stuck[i]!, herd.stuck[i]!);
        lastYaw[i] = herd.yaw[i]!;

        if (stats.inSolid[i]! > SOLID_TICKS) report('solid' + i, `member ${i} stood in something solid for over a second`);

        if (stats.turned[i]! > TUNING.herd.turnRate.run * 1.05) report('turn' + i, `member ${i} turned at ${stats.turned[i]!.toFixed(1)} rad/s, faster than a body can`);

        if (stats.stuck[i]! > STUCK_SECONDS) report('stuck' + i, `member ${i} was held up by something solid for over ${STUCK_SECONDS} s`);
      }

      PAIRS.forEach(([a, b], k) => {
        const apart = Math.hypot(herd.x[a]! - herd.x[b]!, herd.z[a]! - herd.z[b]!);
        stats.closest[k] = Math.min(stats.closest[k]!, apart);

        if (apart < TUNING.herd.footprint * (TUNING.herd.sizes[a]! + TUNING.herd.sizes[b]!)) stats.overlapped[k]!++;

        if (stats.overlapped[k]! > SOLID_TICKS) report('overlap' + k, `members ${a} and ${b} stood overlapping for over a second`);
        stats.room[k] = Math.min(stats.room[k]!, apart - TUNING.herd.reach * (TUNING.herd.sizes[a]! + TUNING.herd.sizes[b]!));
      });
    },
  };
}
