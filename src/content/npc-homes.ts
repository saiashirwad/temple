// People at home at 7 PM, in the lit houses, the church and the mosque: a woman at the stove, a
// man in the front room in his chair (the old one beside the radio, another by the day's paper),
// two at the dining table, a woman crouched at the nilavilakku by a Hindu front door; at Mary's
// candles in the church a woman standing, an old man on the bench by the wall; two men standing
// on the mats of the mosque facing the qibla between maghrib and isha.
//
// Baked with the plans (tools/build/world-layout.ts): each person is put on the furniture or by the
// stove the house was built with (village.rooms), on that room's floor, never in a dark room and
// never in the 0.95 m kept clear inside a doorway.

import { heightAt } from '../world/terrain.ts';
import { CHURCH, MOSQUE, PLOTS, plotPoint, type Faith } from '../world/town/town.ts';
import { INTERIOR_KIT } from '../world/town/interior-props.ts';
import type { DoorLamp, RoomRec, Seat } from '../world/town/village.ts';
import type { InteriorProp } from './interiors.ts';
import type { XZ } from '../sim/routes.ts';
import type { Plan, Who } from './npc-plans.ts';

/** What the village says about its insides, for the people placed in them. */
export interface Evening {
  rooms: readonly RoomRec[];
  doorLamps: readonly DoorLamp[];
  floors: { church: number; mosque: number };
}

/** Times one avatar may be cast indoors: there are only nineteen people's looks to go round. */
const HOME_TIMES = 2;

/** How many of each are filled, nearest the temple first, so the town centre is lived in. */
export const HOME_COUNTS = { kitchens: 8, frontRooms: 9, dining: 1, doorLamps: 3 } as const;

type Role = 'stove' | 'chair' | 'radio' | 'paper' | 'diner' | 'doorLamp';

/**
 * Who is in which role, by the faith of the house, taken in turn. Home clothes all: the nightie
 * with the thorthu towel over the shoulder is every faith's evening wear at home; set-mundu with
 * jasmine back from the temple for the Hindu women at the lamp; a working woman still in her sari
 * at the stove; the men bare-chested in a mundu after their bath (Hindu), in shirt or half-sleeves
 * and mundu or lungi (Christian), in lungi and the crochet cap (Muslim). The bus conductor home
 * from his last trip still in khaki. Nobody here carries an umbrella or a torch indoors.
 */
export const HOME_CAST: Record<Faith, Record<Role, readonly Who[]>> = {
  hindu: {
    stove: ['home_f06', 'road_f11'],
    chair: ['lamp_m08', 'dev_m11', 'tea_m01', 'home_m12'],
    radio: ['home_m12'],
    paper: ['dev_m11', 'lamp_m08'],
    diner: ['tea_m09', 'dev_f06'],
    doorLamp: ['dev_f06', 'dev_f15', 'gate_f02'],
  },
  christian: {
    stove: ['gate_f02', 'home_f06', 'road_f11'],
    chair: ['tea_m17', 'road_m08', 'tea_m15', 'tea_m09'],
    radio: ['home_m12'],
    paper: ['tea_m17', 'road_m08'],
    diner: ['tea_m17', 'gate_f02'],
    doorLamp: [],
  },
  muslim: {
    stove: ['home_f11', 'home_f06'],
    chair: ['mosque_m11', 'tea_m15'],
    radio: ['mosque_m15'],
    paper: ['mosque_m11', 'tea_m15'],
    diner: ['mosque_m11', 'home_f11'],
    doorLamp: [],
  },
};

/** The sitting clips were made for a 0.46 m seat; each seat's own height (top of the cushion). */
const SEAT_H: Partial<Record<InteriorProp, number>> = { plasticChair: 0.44, woodChair: 0.47, teakSofa: 0.37, rexineSofa: 0.4 };
const CLIP_SEAT = 0.46;

/** Where one sits on each, in its own frame (x, z); a sofa takes one at either end. */
const SITS: Partial<Record<InteriorProp, readonly XZ[]>> = {
  plasticChair: [[0, 0.02]], woodChair: [[0, 0.03]], teakSofa: [[-0.5, 0.04], [0.5, 0.04]], rexineSofa: [[-0.5, 0.06], [0.5, 0.06]],
};

/** Where the cook stands (or squats, at a hearth on the floor), in the stove's frame, facing it. */
const STOVES: Partial<Record<InteriorProp, { at: readonly XZ[]; clip: 'idle_neutral_01' | 'crouch_idle' }>> = {
  // At the firebox mouth of the raised wood stove, 0.3 m out from its 0.32 m face
  aduppu: { at: [[-0.32, 0.64], [0.1, 0.64]], clip: 'idle_neutral_01' },
  gasSlab: { at: [[-0.3, 0.62], [0.2, 0.62]], clip: 'idle_neutral_01' },
  // Squatting at the three stones, as one cooks on them
  threeStoneHearth: { at: [[0, 0.72], [0.2, 0.68]], clip: 'crouch_idle' },
};

type Rect = { x0: number; x1: number; z0: number; z1: number };

const turn = (lx: number, lz: number, yaw: number): XZ => [lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw)];

/** A floor-standing thing's footprint in the plot frame. */
function footprint(t: RoomRec['things'][number]): Rect | null {
  const spec = INTERIOR_KIT[t.name as InteriorProp];

  if (!spec || t.at[1] > 0.05 || spec.min[1] > 0.3) return null;
  const corners = [[spec.min[0], spec.min[2]], [spec.max[0], spec.min[2]], [spec.min[0], spec.max[2]], [spec.max[0], spec.max[2]]].map(([x, z]) => turn(x!, z!, t.yaw));
  const xs = corners.map((c) => c[0] + t.at[0]);
  const zs = corners.map((c) => c[1] + t.at[2]);

  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

const near = (q: Rect, x: number, z: number, r: number) => x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r;

/** Room for a body of radius `r` at (x, z) in the plot frame: off the walls, out of the doorways, clear of the furniture but `host`. */
export function roomFor(q: RoomRec, x: number, z: number, r: number, host?: RoomRec['things'][number]): boolean {
  // Room rects run on the walls' centre lines; an outer wall is 0.22 m thick
  if (x < q.x0 + 0.24 + r || x > q.x1 - 0.24 - r || z < q.z0 + 0.24 + r || z > q.z1 - 0.24 - r) return false;

  if (q.doorways.some((d) => near(d, x, z, r))) return false;

  return q.things.every((t) => {
    if (t === host) return true;
    const f = footprint(t);

    return !f || !near(f, x, z, r * 0.6);
  });
}

const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Everyone indoors at 7 PM, cast so nobody stands in sight of their own double: a person is not
 * put within 30 m of another placing of the same avatar that stays put.
 */
export function homePlans(ev: Evening, seats: readonly Seat[], others: readonly Plan[]): Plan[] {
  const out: Plan[] = [];

  const taken = (who: Who, at: XZ) =>
    out.filter((p) => p.who === who).length >= HOME_TIMES || [...others, ...out].some((p) => p.kind === 'stay' && p.who === who && dist(p.at, at) < 30);

  const turnOf = new Map<string, number>();

  /** The next of the role's cast not already standing near `at`, in turn. */
  const cast = (faith: Faith, role: Role, at: XZ, skip: readonly Who[] = []): Who | null => {
    const list = HOME_CAST[faith][role];
    const key = faith + role;
    const k = turnOf.get(key) ?? 0;

    for (let i = 0; i < list.length; i++) {
      const who = list[(k + i) % list.length]!;

      if (skip.includes(who) || taken(who, at)) continue;
      turnOf.set(key, k + i + 1);

      return who;
    }

    return null;
  };

  const plotOf = (q: RoomRec) => PLOTS[q.plot]!;
  const world = (q: RoomRec, lx: number, lz: number) => plotPoint(plotOf(q), lx, lz);
  const lift = (floor: number, at: XZ) => floor - heightAt(at[0], at[1]);
  const byNear = <T>(xs: readonly T[], at: (x: T) => XZ) => [...xs].sort((a, b) => Math.hypot(...at(a)) - Math.hypot(...at(b)));
  const lit = byNear(ev.rooms.filter((q) => q.lit && q.entered), (q) => [plotOf(q).x, plotOf(q).z]);
  const home = new Map<number, Who[]>();

  const add = (q: RoomRec | null, p: Plan) => {
    out.push(p);

    if (q) home.set(q.plot, [...(home.get(q.plot) ?? []), p.who]);
  };

  // ---- the church: at Mary's candles (church.ts: her stand at -6.1, -11.9 from the centre), and
  // an old man on the bench under the left aisle's windows (at -6.9, -6.5, facing the nave)
  {
    const fl = ev.floors.church + 0.05;
    const candles: XZ = [CHURCH.x - 6.1, CHURCH.z - 11.25];
    out.push({ kind: 'stay', who: 'road_f11', at: candles, yaw: Math.PI, clip: 'idle_neutral_02', lift: lift(fl, candles), indoors: true });
    const bench: XZ = [CHURCH.x - 6.9 + 0.03, CHURCH.z - 6.5];
    out.push({ kind: 'stay', who: 'tea_m17', at: bench, yaw: Math.PI / 2, clip: 'sit_chair_idle_neutral_01', lift: lift(fl, bench) + 0.45 - CLIP_SEAT });
  }

  // ---- the mosque: two men on the second and third rows of mats (mosque.ts: rows at x 3.6 and
  // 2.45, the hall's middle at z -1.5), clear of the pillars, facing the mihrab (+x, the qibla)
  {
    const fl = ev.floors.mosque + 0.05 + 0.012;
    const c = Math.cos(MOSQUE.yaw);
    const s = Math.sin(MOSQUE.yaw);
    const toWorld = (lx: number, lz: number): XZ => [MOSQUE.x + lx * c + lz * s, MOSQUE.z - lx * s + lz * c];
    const men: [Who, XZ][] = [['mosque_m15', [3.6, -2.3]], ['tea_m09', [2.45, -0.4]]];

    for (const [who, [lx, lz]] of men) {
      const at = toWorld(lx, lz);
      out.push({ kind: 'stay', who, at, yaw: MOSQUE.yaw + Math.PI / 2, clip: 'idle_neutral_02', lift: lift(fl, at), indoors: true });
    }
  }

  // ---- two at the dining table, across a corner from each other: he leans on it, she sits back
  let n = 0;

  for (const q of lit) {
    if (n >= HOME_COUNTS.dining) break;
    const table = q.things.find((t) => t.name === 'diningTable');

    if (!table) continue;
    const faith = plotOf(q).faith;
    // Its chairs (interior-props.ts diningTable): x -0.28 on the far side, +0.28 on the near, 0.56 out
    const places: [XZ, number][] = [[[-0.28, 0.56], Math.PI], [[0.28, -0.56], 0]];
    const [a, b] = HOME_CAST[faith].diner;

    const pair = places.map(([[x, z]]) => {
      const [dx, dz] = turn(x, z, table.yaw);

      return world(q, table.at[0] + dx, table.at[2] + dz);
    });

    if (taken(a!, pair[0]!) || taken(b!, pair[1]!)) continue;
    places.forEach(([, yaw], i) => {
      const at = pair[i]!;
      const who = i ? b! : a!;
      const female = who.includes('_f');
      add(q, { kind: 'stay', who, at, yaw: plotOf(q).yaw + table.yaw + yaw, clip: female ? 'sit_chair_idle_neutral_01' : 'sit_table_idle_neutral_01', lift: lift(q.floor, at) + (SEAT_H.woodChair! - CLIP_SEAT) });
    });
    n++;
  }

  // ---- at the stove
  n = 0;

  for (const q of lit) {
    if (n >= HOME_COUNTS.kitchens || q.kind !== 'kitchen') continue;
    const stove = q.things.find((t) => STOVES[t.name as InteriorProp]);

    if (!stove) continue;
    const how = STOVES[stove.name as InteriorProp]!;
    const spot = how.at.map(([x, z]) => turn(x, z, stove.yaw)).map(([x, z]): XZ => [stove.at[0] + x, stove.at[2] + z]).find(([x, z]) => roomFor(q, x, z, 0.28, stove));

    if (!spot) continue;
    const at = world(q, spot[0], spot[1]);
    const who = cast(plotOf(q).faith, 'stove', at);

    if (!who) continue;
    add(q, { kind: 'stay', who, at, yaw: plotOf(q).yaw + stove.yaw + Math.PI, clip: how.clip, lift: lift(q.floor, at), indoors: true });
    n++;
  }

  // ---- at the nilavilakku by the front door, crouched on its far side from the door, tending the wick
  n = 0;

  for (const l of byNear(ev.doorLamps, (l) => [l.at[0], l.at[2]])) {
    // A hut's door is off to one side of where the lamp stands: no room there to crouch
    if (n >= HOME_COUNTS.doorLamps || l.kind === 'hut') continue;
    const ax = l.at[0] - l.door[0];
    const az = l.at[2] - l.door[1];
    const len = Math.hypot(ax, az) || 1;
    const at: XZ = [l.at[0] + (ax / len) * 0.5, l.at[2] + (az / len) * 0.5];

    if (seats.some((s) => dist([s.at[0], s.at[2]], at) < 0.8)) continue;
    const who = cast('hindu', 'doorLamp', at);

    if (!who) continue;
    add(null, { kind: 'stay', who, at, yaw: Math.atan2(l.at[0] - at[0], l.at[2] - at[1]), clip: 'crouch_idle', lift: lift(l.at[1] - 0.012, at), indoors: true });
    n++;
  }

  // ---- in the front room, in a chair: by the radio, by the paper, or just sitting
  n = 0;

  for (const q of lit) {
    if (n >= HOME_COUNTS.frontRooms || q.kind !== 'front') continue;
    const faith = plotOf(q).faith;
    const radio = q.things.find((t) => t.name === 'radio');
    const paper = q.things.find((t) => t.name === 'newspaper');
    const by = radio ?? paper;
    const role: Role = radio ? 'radio' : paper ? 'paper' : 'chair';

    const chairs = q.things.flatMap((t) => (SITS[t.name as InteriorProp] ?? []).map((s) => ({ t, s })))
      .map(({ t, s }) => {
        const [x, z] = turn(s[0], s[1], t.yaw);
        const [fx, fz] = turn(0, 0.45, t.yaw);

        return { t, x: t.at[0] + x, z: t.at[2] + z, feet: [t.at[0] + x + fx, t.at[2] + z + fz] as XZ };
      })
      // The knees and feet out in front must not be in a doorway either
      .filter((c) => !q.doorways.some((d) => near(d, c.feet[0], c.feet[1], 0.12)))
      .sort((a, b) => (by ? Math.hypot(a.x - by.at[0], a.z - by.at[2]) - Math.hypot(b.x - by.at[0], b.z - by.at[2]) : 0));

    const c = chairs[0];

    if (!c) continue;
    const at = world(q, c.x, c.z);
    const who = cast(faith, role, at, home.get(q.plot)) ?? cast(faith, 'chair', at, home.get(q.plot));

    if (!who) continue;
    const seat = SEAT_H[c.t.name as InteriorProp] ?? CLIP_SEAT;
    add(q, { kind: 'stay', who, at, yaw: plotOf(q).yaw + c.t.yaw, clip: 'sit_chair_idle_neutral_01', lift: lift(q.floor, at) + seat - CLIP_SEAT });
    n++;
  }

  return out;
}
