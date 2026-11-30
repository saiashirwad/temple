import { BUNGALOW, NOTE_AT } from './trail/bungalow.ts';
import { onBridge } from './trail/bridge.ts';
import type { Cover } from '../sim/cover.ts';
import { CROSSING, GLADE, INTEREST, SHRINES, type Interest } from './trail/jungle.ts';
import { TRAIL_LENGTH, trailAt, trailNear } from './trail/trail.ts';
import { heightAt } from './terrain.ts';
import type { Fact, Model, Observation } from '../sim/model.ts';
import type { Plan } from '../content/npc-plans.ts';
import { program, speakerBindings } from '../sim/story.ts';
import { moving, TICK_SECONDS } from '../sim/model.ts';
import type { createWildlife } from './wildlife.ts';
import type { createWalker } from './walk.ts';

type V3 = [number, number, number];

export interface WorldPose { eye: V3; fwd: V3; yaw: number; x: number; z: number }

const BUNGALOW_FRONT = [BUNGALOW.x + Math.sin(BUNGALOW.yaw) * 8, BUNGALOW.z + Math.cos(BUNGALOW.yaw) * 8] as const;

/** The stretch of path seen from his chair where the light walks at the end: going down toward the river. */
const FAR_FROM = 905;
const FAR_TO = 870;

/** The lantern far down the hill at the end, `sat` seconds after sitting: xyz and brightness. */
export const farLanternAt = (sat: number): [number, number, number, number] => {
  // Coming into view, walking down toward the river, stopping; then gone
  if (sat < 2) return [0, -999, 0, 0];
  const k = Math.min(1, (sat - 2) / 13);
  const p = trailAt(FAR_FROM + (FAR_TO - FAR_FROM) * k);
  const swing = sat < 15 ? Math.sin(sat * 3.4) * 0.15 : 0;
  let w = 16 * Math.min(1, (sat - 2) / 2) * (0.9 + Math.sin(sat * 11) * 0.06);

  if (sat > 22) w *= Math.max(0, 1 - (sat - 22) / 1.2);

  return [p.x, heightAt(p.x, p.z) + 0.7 + swing * 0.2, p.z, w];
};


export function bindStorySpeakers(plans: readonly Plan[]) {
  const spots: Interest[] = [];

  for (const binding of speakerBindings) {
    const plan = plans.find(p => p.who === binding.avatar && p.kind === binding.plan);

    if (plan?.kind !== 'stay') throw Error('Missing seated or standing speaker ' + binding.avatar);
    spots.push({ input: binding.input, slot: binding.slot, x: plan.at[0], z: plan.at[1], r: 3.2,
      label: binding.label, text: '', low: false });
  }

  return [...INTEREST, ...spots];
}

export function observeWorld(m: Model, t: WorldPose, walker: Pick<ReturnType<typeof createWalker>, 'pace' | 'grounded' | 'stepHeight'>, cover: Cover, guard: V3, wildlife: ReturnType<typeof createWildlife>, interests: readonly Interest[] = INTEREST): Observation {
  const { x, z } = t;
  const path = trailNear(x, z, 30);
  let spot: Interest | null = null, best = Infinity;

  for (const it of interests) {
    const d = Math.hypot(x - it.x, z - it.z);

    if (d >= it.r || d >= best) continue;

    if (it.slot !== undefined && m.reading?.input !== it.input && !program.caption(m.story, it.slot, it.input!)) continue;
    best = d;
    spot = it;
  }

  const fl = Math.hypot(t.fwd[0], t.fwd[2]) || 1;

  const voice = m.reading?.label === 'Talk' && m.tick * TICK_SECONDS - m.readAt < 1.5;

  const seconds = (m.tick + 1) * TICK_SECONDS;
  const wind = 0.8 + Math.sin(seconds * 0.011) * 1.6 + Math.sin(seconds * 0.037 + 2) * 0.5;

  return { x, z, wx: Math.sin(wind), wz: Math.cos(wind), voice, fx: t.fwd[0] / fl, fz: t.fwd[2] / fl, pace: walker.pace, moving: moving(m.player),
    stepHeight: walker.stepHeight, ground: walker.grounded, crouching: m.player.crouching, running: m.player.running && walker.pace > 2.6,
    along: path.along, distance: path.distance, trailLength: TRAIL_LENGTH, gladeAlong: GLADE.along,
    guardX: guard[0], guardZ: guard[2], guardDistance: Math.hypot(x - guard[0], z - guard[2]),
    crossing: Math.hypot(x - CROSSING.at[0], z - CROSSING.at[1]) < 22, bridge: onBridge(x, z),
    bungalowDistance: Math.hypot(x - BUNGALOW.x, z - BUNGALOW.z), gladeDistance: Math.hypot(x - GLADE.x, z - GLADE.z),
    atSteps: Math.hypot(x - BUNGALOW_FRONT[0], z - BUNGALOW_FRONT[1]) < 8, atNote: Math.hypot(x - NOTE_AT.x, z - NOTE_AT.z) < 2.2,
    aloft: cover.aloft(x, z, t.eye[1] - 0.8), shrine: cover.atShrine(x, z), cover: cover.inCover(x, z), spot, ...wildlife.observe(x, z) };
}

export function wakePosition(along: number): Extract<Fact, { kind: 'move' }> {
  let shrine = 8;

  for (const sh of SHRINES) if (sh.along <= along) shrine = sh.along;
  const p = trailAt(shrine);

  return { kind: 'move', x: p.x, z: p.z, yaw: p.heading + Math.PI, fresh: true };
}
