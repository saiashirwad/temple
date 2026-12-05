// The glade herd's bodies, owned by the Model: where the cow, her sister and the calf stand, which
// way they face, how fast they go, where each is heading and whether it is grazing. Plain numbers in
// plain arrays, so a snapshot is JSON. What the family wants (alarm, warning, charge) is in Danger;
// `steerHerd` turns that into a heading and a pace. How far a step gets is the World's to say, since
// trunks, walls and rocks are in the way: it answers with a `herdMoved` Command (`stepHerdFree` is
// the answer when nothing is).
import { TUNING } from '../content/tuning.ts';
import { approach, clamp, wrap } from '../math/math.ts';
import { draw, rng, type RandomState } from '../math/random.ts';
import { heightAt } from '../world/terrain.ts';
import { herdIntent, type Danger } from './danger.ts';
import type { AnimalPose } from './perception.ts';
import { aim } from './steering.ts';

const D = TUNING.dholes, H = TUNING.herd;

type V3 = [number, number, number];

/** Where the family feeds: the middle of the glade, the way it faces (toward the path), and how far it reaches. */
export interface Glade { x: number; z: number; facing: number; r: number }

/** One entry per member, by slot: the cow, her sister, the calf. */
export interface Herd {
  glade: Glade;
  x: number[]; y: number[]; z: number[]; yaw: number[]; speed: number[]; alert: number[];
  /** Where each is heading while at ease, and seconds until it chooses another place. */
  goalX: number[]; goalZ: number[]; wait: number[];
  /** 1 while head down at the grass, and the clock at which that changes. */
  graze: number[]; grazeAt: number[];
  /** Seconds the member has been stopped short of where it was going by something solid. */
  stuck: number[];
  /** Whether the herd is awake this Tick: the player is walking in range. */
  live: boolean;
  clock: number;
  stream: RandomState;
}

/** A glade for a Model that has none: the herd stands about the origin. */
export const NO_GLADE: Glade = { x: 0, z: 0, facing: 0, r: 11 };

const slots = H.sizes.length;
const column = (value = 0) => Array.from({ length: slots }, () => value);

export function initialHerd(seed: number, glade: Glade = NO_GLADE): Herd {
  // The Model's pack takes the first draws of this seed for its gait phases; the herd's follow them, as they always have.
  const random = rng(seed);

  for (let i = 0; i < D.size[1]; i++) random();
  const range = (lo: number, hi: number) => lo + random() * (hi - lo);

  const herd: Herd = { glade, x: column(), y: column(), z: column(), yaw: column(), speed: column(), alert: column(),
    goalX: column(), goalZ: column(), wait: column(), graze: column(), grazeAt: column(), stuck: column(), live: false, clock: 0,
    stream: { seed: seed + 5 } };

  H.sizes.forEach((_, i) => {
    const a = glade.facing + Math.PI + (i - 1) * H.spreadAngle;
    herd.goalX[i] = herd.x[i] = glade.x + Math.sin(a) * H.spacing * i;
    herd.goalZ[i] = herd.z[i] = glade.z + Math.cos(a) * H.spacing * i;
    herd.y[i] = heightAt(herd.x[i]!, herd.z[i]!);
    herd.yaw[i] = glade.facing + range(-H.startYaw, H.startYaw);
    herd.wait[i] = range(...H.firstWait);
  });

  return herd;
}

/** A member that has made no headway for this long has been stopped by something solid, not by choice. */
const STOPPED = 0.4;

/** Where each member is, for perception, and whether something solid has stopped it. */
export const herdPoses = (h: Herd): (AnimalPose & { stopped: boolean })[] =>
  h.x.map((x, i) => ({ x, z: h.z[i]!, yaw: h.yaw[i]!, stopped: h.stuck[i]! > STOPPED }));

export const herdDistance = (h: Herd, x: number, z: number) => Math.min(...h.x.map((hx, i) => Math.hypot(hx - x, h.z[i]! - z)));

/** How far from its middle a member's body reaches, which nothing else of the herd may stand inside. */
const reach = (i: number) => H.reach * H.sizes[i]!;

/** The speed, in metres a second, at which a member's walk looks planted: the walk clip's stride scales with its size. */
export const walkPace = (i: number) => H.walkPace * H.sizes[i]!;

/** Moves a goal away from every other member whose body it would stand in, so the herd never overlaps itself. */
function apart(h: Herd, i: number, tx: number, tz: number): [number, number] {
  let gx = tx, gz = tz;

  for (let j = 0; j < slots; j++) {
    if (j === i) continue;
    const dx = h.x[i]! - h.x[j]!, dz = h.z[i]! - h.z[j]!;
    const room = reach(i) + reach(j) + H.gap;
    const d = Math.hypot(dx, dz);

    if (d >= room) continue;
    const push = (room - d) * 3 / (d || 1);
    gx += (d ? dx : 1) * push;
    gz += (d ? dz : 0) * push;
  }

  return [gx, gz];
}

/** Turns the member toward `bearing`, no faster than a body of its weight can. */
function face(h: Herd, i: number, bearing: number, rate: number, dt: number, quickness: number) {
  const limit = rate * dt;
  h.yaw[i] = h.yaw[i]! + clamp(wrap(bearing - h.yaw[i]!) * Math.min(1, dt * quickness), -limit, limit);
}

/**
 * One Tick of what the family does: alarm raises their heads, intent sets the heading and pace, at
 * ease they wander between patches and graze. Nothing here moves a body; `speed` and `yaw` say how
 * it wishes to move, and the World answers with where it got to.
 */
export function steerHerd(h: Herd, m: Danger, px: number, pz: number, dt: number) {
  const { glade } = h;
  h.live = dt > 0 && Math.hypot(px - glade.x, pz - glade.z) < H.range;

  if (!h.live) {
    h.speed.fill(0);

    return;
  }

  h.clock += dt;
  const random = () => draw(h.stream);
  const rand = (lo: number, hi: number) => lo + random() * (hi - lo);

  for (let i = 0; i < slots; i++) {
    h.alert[i] = approach(h.alert[i]!, m.alarm > H.alarm.alert || (i === 0 && m.charge) ? 1 : 0, H.alarm.alertRate, dt);
    const intent = herdIntent(m, i);
    const walk = walkPace(i);
    const mx = h.x[0]!, mz = h.z[0]!;
    // Away from the disturbance, along the line from it through the cow
    const ax = mx - m.herdX, az = mz - m.herdZ, away = Math.hypot(ax, az) || 1;

    const head = (tx: number, tz: number, pace: number, turn: number, rate: number) => {
      const [gx, gz] = apart(h, i, tx, tz);
      // A body facing the wrong way turns before it sets off
      const wrongWay = Math.max(0, Math.cos(wrap(Math.atan2(gx - h.x[i]!, gz - h.z[i]!) - h.yaw[i]!)));
      aim(h, i, gx, gz, pace * wrongWay, dt, turn, rate);
    };

    if (intent === 'mock' || intent === 'charge') head(m.herdX, m.herdZ, intent === 'mock' ? H.charge.mockSpeed : H.charge.speed, H.charge.turn, H.turnRate.run);
    else if (intent === 'retreat') {
      // Each backs off along the same line, spread across it
      const side = i === 1 ? 2.5 : i === 2 ? -1.8 : 0;
      head(mx + ax / away * 5 - az / away * side, mz + az / away * 5 + ax / away * side, walk, H.alert.turn, H.turnRate.walk);
    } else if (intent === 'follow') {
      // The calf gets on the far side of its mother from whatever frightened her
      head(mx + ax / away * H.alert.calfBehind, mz + az / away * H.alert.calfBehind, Math.max(walk, h.speed[0]! * 1.1), H.alert.turn, H.turnRate.walk);
    } else if (intent !== 'feed') {
      aim(h, i, h.x[i]!, h.z[i]!, 0, dt);
      face(h, i, Math.atan2(m.herdX - h.x[i]!, m.herdZ - h.z[i]!), H.turnRate.walk, dt, H.alert.face);
    } else {
      h.wait[i] = h.wait[i]! - dt;

      if (h.stuck[i]! > STOPPED) h.wait[i] = 0;

      // The next place to feed: anywhere in the glade; the calf stays by its mother
      if (h.wait[i]! <= 0 && h.alert[i]! <= 0.5) {
        const a = random() * Math.PI * 2, r = random() * glade.r * H.feed.roam;
        const calf = i === 2;
        const dx = calf ? rand(-H.feed.calfNear, H.feed.calfNear) : Math.sin(a) * r;
        const dz = calf ? rand(-H.feed.calfNear, H.feed.calfNear) : Math.cos(a) * r;
        h.goalX[i] = (calf ? mx : glade.x) + dx;
        h.goalZ[i] = (calf ? mz : glade.z) + dz;
        h.wait[i] = rand(...H.feed.wait);
        h.stuck[i] = 0;
      }

      head(h.goalX[i]!, h.goalZ[i]!, walk * H.feed.pace, H.feed.turn, H.turnRate.walk);
    }

    // At rest and calm it grazes, and lifts its head again every so often
    const resting = intent === 'feed' && h.speed[i]! < 0.15 && h.alert[i]! < 0.3;

    if (!resting) h.graze[i] = 0;
    else if (h.clock > h.grazeAt[i]!) {
      h.grazeAt[i] = h.clock + rand(8, 18);
      h.graze[i] = 1 - h.graze[i]!;
    }
  }
}

/** Where each member's feet are after a step, and whether something solid stopped it short. */
export interface HerdStep { feet: V3[]; stopped: boolean[] }

/** The step the herd takes when nothing is in its way: where its pace and heading carry it in `dt`. */
export function stepHerdFree(h: Herd, dt: number): HerdStep {
  const feet = h.x.map((x, i): V3 => [x + Math.sin(h.yaw[i]!) * h.speed[i]! * dt, h.y[i]!, h.z[i]! + Math.cos(h.yaw[i]!) * h.speed[i]! * dt]);

  return { feet, stopped: h.x.map(() => false) };
}

/** Takes where the World got each member to: the ground it stands on, and whether it was stopped short. */
export function placeHerd(h: Herd, { feet, stopped }: HerdStep, dt: number) {
  feet.forEach(([x, y, z], i) => {
    h.x[i] = x;
    h.y[i] = y;
    h.z[i] = z;
    h.stuck[i] = stopped[i] ? h.stuck[i]! + dt : 0;
  });
}
