// The townsfolk who walk, and the forest guard, owned by the Model: where each is, how fast it
// goes, and how far along its route. Plain numbers in plain arrays, so a snapshot is JSON. What
// the solid world says about where a body can go is not here: `wishes` says where each wants to go,
// the scene asks Box3D (physics.moveCharacter) where that takes them, and `settle` takes the answer
// in, as the Model does for the player. Nobody walks through a wall because nothing here sets a
// position except what the solid world allowed.
import { routines, type Round } from '../content/npc-routines.ts';
import type { TimeOfDay } from '../content/time.ts';
import { roadZ } from '../world/terrain.ts';
import { newBody, type Body } from './character.ts';

type XZ = [number, number];

export interface WalkPlan {
  route: readonly XZ[];
  round?: Round;
  loop?: boolean;
  speed: number;
  from?: number;
  pause?: number;
  watcher?: boolean;
}

/** The walkers, by slot. Routes are authored content, copied in once so the snapshot holds them. */
export interface Townsfolk {
  /** Each route's points, x then z, closed when it loops, with the metres from its start to each. */
  points: number[][]; marks: number[][];
  loop: boolean[]; cruise: number[]; pause: number[];
  round: Round[];
  bodies: Body[];
  /** Metres along the route, which way (1 or -1), and seconds left standing at an end. */
  metres: number[]; dir: number[]; wait: number[];
  /** The speed it means to go, eased, and the speed it went last Tick, over the ground. */
  pace: number[]; speed: number[]; yaw: number[];
  /** Steps to the side of the route to pass someone, and seconds spent pushing against something. */
  dodge: number[]; stuck: number[];
  /** The forest guard's slot, or -1; once his beat is over he is gone. */
  guard: number; gone: boolean[];
}

/** How close another body must come, ahead and to the side, before a walker slows or steps aside. */
const LANE = 0.75;
const GAP = 0.8;
const SIDESTEP = 0.8;

/** Seconds of pressing on without getting anywhere before a walker turns back. */
const PATIENCE = 3.5;

export const initialTownsfolk = (): Townsfolk => ({
  points: [], marks: [], loop: [], cruise: [], pause: [], round: [], bodies: [], metres: [], dir: [], wait: [], pace: [], speed: [], yaw: [], dodge: [], stuck: [], guard: -1, gone: [],
});

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A route's points, closed again when it loops, and the metres at each. */
function measure(plan: WalkPlan) {
  const pts = plan.loop ? [...plan.route, plan.route[0]!] : plan.route;
  const points: number[] = [];
  const marks = [0];

  for (let k = 0; k < pts.length; k++) {
    points.push(pts[k]![0], pts[k]![1]);

    if (k) marks.push(marks[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]));
  }

  return { points, marks };
}

/** The place on a route at `m` metres, and which way the route runs there. */
function routeAt(points: readonly number[], marks: readonly number[], m: number) {
  let k = 1;

  while (k < marks.length - 1 && marks[k]! < m) k++;
  const ax = points[2 * (k - 1)]!, az = points[2 * (k - 1) + 1]!, bx = points[2 * k]!, bz = points[2 * k + 1]!;
  const t = Math.min(1, Math.max(0, (m - marks[k - 1]!) / (marks[k]! - marks[k - 1]! || 1)));

  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: Math.atan2(bx - ax, bz - az) };
}

/** Where a plan puts its walker at the start: x and z. */
export function startOf(plan: WalkPlan): XZ {
  const { points, marks } = measure(plan);
  const length = marks.at(-1)!;
  const at = routeAt(points, marks, length ? (plan.from ?? 0) % length : 0);

  return [at.x, at.z];
}

/** Puts a walker at the start of each plan, on the ground there (`heights`, one a plan). */
export function populate(t: Townsfolk, plans: readonly WalkPlan[], heights: readonly number[]) {
  Object.assign(t, initialTownsfolk());

  plans.forEach((plan, i) => {
    const { points, marks } = measure(plan);
    const length = marks.at(-1)!;
    const metres = length ? (plan.from ?? 0) % length : 0;
    const at = routeAt(points, marks, metres);
    const body = newBody();
    body.feet = [at.x, heights[i]!, at.z];
    t.points.push(points);
    t.marks.push(marks);
    t.loop.push(!!plan.loop);
    t.cruise.push(plan.speed);
    t.pause.push(plan.pause ?? 3);
    t.round.push(plan.watcher ? 'beat' : plan.round ?? 'errand');
    t.bodies.push(body);
    t.metres.push(metres);
    t.dir.push(1);
    t.wait.push(0);
    t.pace.push(plan.speed);
    t.speed.push(0);
    t.yaw.push(at.heading);
    t.dodge.push(0);
    t.stuck.push(0);
    t.gone.push(false);

    if (plan.watcher) t.guard = i;
  });
}

/** The point a walker steers for: a little way along its route, to the side it is passing on. */
function target(t: Townsfolk, i: number) {
  const ahead = t.metres[i]! + t.dir[i]! * (0.5 + 0.5 * t.pace[i]!);
  const length = t.marks[i]!.at(-1)!;
  const m = t.loop[i] ? ((ahead % length) + length) % length : Math.min(Math.max(ahead, 0), length);
  const s = routeAt(t.points[i]!, t.marks[i]!, m);
  const heading = s.heading + (t.dir[i]! < 0 ? Math.PI : 0);

  return { x: s.x + Math.cos(heading) * t.dodge[i]!, z: s.z - Math.sin(heading) * t.dodge[i]! };
}

/** How fast each walker wishes to go over the ground, x then z: toward what it steers for, at its pace. */
export function wishes(t: Townsfolk, time: TimeOfDay): number[][] {
  return t.bodies.map((body, i) => {
    if (t.gone[i]) return [0, 0];
    const to = target(t, i);
    const dx = to.x - body.feet[0]!, dz = to.z - body.feet[2]!;
    const len = Math.hypot(dx, dz) || 1;
    const pace = t.pace[i]! * routines[time].pace[t.round[i]!];

    return [(dx / len) * pace, (dz / len) * pace];
  });
}

/** The metres along walker i's route nearest to x, z, looking only a few metres either side of where it was. */
function project(t: Townsfolk, i: number, x: number, z: number) {
  const points = t.points[i]!, marks = t.marks[i]!;
  const length = marks.at(-1)!;
  const near = t.metres[i]!;
  const apart = (m: number) => (t.loop[i] ? Math.min(Math.abs(m - near), Math.abs(m - near + length), Math.abs(m - near - length)) : Math.abs(m - near));
  let best = near, least = Infinity;

  for (let k = 1; k < marks.length; k++) {
    const a = marks[k - 1]!, b = marks[k]!;

    if (apart(a) > 3 && apart(b) > 3 && !(near >= a && near <= b)) continue;
    const ax = points[2 * (k - 1)]!, az = points[2 * (k - 1) + 1]!, bx = points[2 * k]!, bz = points[2 * k + 1]!;
    const lx = bx - ax, lz = bz - az;
    const f = Math.min(1, Math.max(0, ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz || 1)));
    const m = a + (b - a) * f;
    const cost = Math.hypot(ax + lx * f - x, az + lz * f - z) + 0.02 * apart(m);

    if (cost < least) {
      least = cost;
      best = m;
    }
  }

  return t.loop[i] ? ((best % length) + length) % length : best;
}

/** Everyone a walker must not walk into: the player, and the other walkers who are about. */
function others(t: Townsfolk, i: number, you: readonly number[]) {
  const out: { x: number; z: number }[] = [{ x: you[0]!, z: you[1]! }];

  for (let j = 0; j < t.bodies.length; j++) if (j !== i && !t.gone[j]) out.push({ x: t.bodies[j]!.feet[0]!, z: t.bodies[j]!.feet[2]! });

  return out;
}

/**
 * Takes in where the solid world let each walker go in `dt`, then decides what each wishes next:
 * along the route at its pace, slowing for whoever is ahead in its lane, stepping aside for them,
 * standing a while at a route's end, and turning back when it can get no further.
 */
export function settle(t: Townsfolk, bodies: readonly Body[], you: readonly number[], dt: number) {
  for (let i = 0; i < t.bodies.length; i++) {
    if (t.gone[i]) continue;
    const body = t.bodies[i]!;
    const wasX = body.feet[0]!, wasZ = body.feet[2]!;
    const next = bodies[i];

    if (next) {
      for (let k = 0; k < 3; k++) {
        body.feet[k] = next.feet[k]!;
        body.velocity[k] = next.velocity[k]!;
      }

      body.spring = next.spring;
      body.grounded = next.grounded;
    }

    const x = body.feet[0]!, z = body.feet[2]!;
    const moved = dt > 0 ? Math.hypot(x - wasX, z - wasZ) / dt : 0;
    t.speed[i] = t.speed[i]! + (moved - t.speed[i]!) * Math.min(1, dt * 6);
    t.metres[i] = project(t, i, x, z);

    const length = t.marks[i]!.at(-1)!;
    const here = routeAt(t.points[i]!, t.marks[i]!, t.metres[i]!);
    const heading = here.heading + (t.dir[i]! < 0 ? Math.PI : 0);
    const fx = Math.sin(heading), fz = Math.cos(heading);
    let cap = t.cruise[i]!;
    let aside = 0;

    // Whoever is ahead in the lane: slow for them, and step to the side to pass
    for (const o of others(t, i, you)) {
      const ox = o.x - x, oz = o.z - z;
      const ahead = ox * fx + oz * fz, across = ox * fz - oz * fx;

      if (ahead > -0.2 && ahead < 2 && Math.abs(across - t.dodge[i]!) < LANE) {
        cap = Math.min(cap, Math.max(0, ahead - GAP) * 1.5);

        if (ahead < 1.6) aside = across > 0 ? -SIDESTEP : SIDESTEP;
      }
    }

    t.dodge[i] = aside ? t.dodge[i]! + (aside - t.dodge[i]!) * Math.min(1, dt * 2.5) : t.dodge[i]! - t.dodge[i]! * Math.min(1, dt * 1.2);

    if (t.wait[i]! > 0) {
      t.wait[i] = t.wait[i]! - dt;
      cap = 0;

      if (t.wait[i]! <= 0) t.dir[i] = -t.dir[i]!;
    } else if (!t.loop[i] && ((t.dir[i]! > 0 && t.metres[i]! >= length - 0.15) || (t.dir[i]! < 0 && t.metres[i]! <= 0.15))) t.wait[i] = t.pause[i]!;

    const wished = t.pace[i]!;
    t.pace[i] = wished + (cap - wished) * Math.min(1, dt * (cap < wished ? 5 : 1.2));

    // Pressing on and getting nowhere: after a while, give up and go the other way
    t.stuck[i] = wished > 0.3 && moved < wished * 0.25 ? t.stuck[i]! + dt : Math.max(0, t.stuck[i]! - dt);

    if (t.stuck[i]! > PATIENCE) {
      t.stuck[i] = 0;
      t.dir[i] = -t.dir[i]!;
    }

    if (t.speed[i]! > 0.1) {
      const to = target(t, i);
      t.yaw[i] = wrap(t.yaw[i]! + wrap(Math.atan2(to.x - x, to.z - z) - t.yaw[i]!) * Math.min(1, dt * 3));
    }
  }
}

/** The guard's feet, or where nothing is when he has no beat left. */
export function guardAt(t: Townsfolk): [number, number, number] {
  const i = t.guard;

  return i < 0 || t.gone[i] ? [0, -50, 0] : [t.bodies[i]!.feet[0]!, t.bodies[i]!.feet[1]!, t.bodies[i]!.feet[2]!];
}

/** Where each walker out near the town road stands, as x, z pairs: the traffic gives way to them. */
export function walkersOnRoad(t: Townsfolk): number[] {
  const at: number[] = [];

  t.bodies.forEach((body, i) => {
    const x = body.feet[0]!, z = body.feet[2]!;

    if (!t.gone[i] && Math.abs(z - roadZ(x)) < 12) at.push(x, z);
  });

  return at;
}
