// The town road's vehicles, owned by the Model: how far along its run each has come, how fast it
// goes, how long until its next run. Plain numbers in plain arrays, so a snapshot is JSON.
// A vehicle keeps its speed until something stands in its lane ahead: you, anyone walking on the
// road, or a slower vehicle. Then it eases down to stop short of it, and goes again once the way
// is clear. Nothing is ever hit; the solid world only has to stop you walking into its side.
import { PARKED, SPAN, VEHICLES, vehicleX, type Vehicle } from '../content/traffic.ts';
import { roadZ } from '../world/terrain.ts';

/** One entry per vehicle in `VEHICLES`. `s` is metres run, or -1 while it is off the road. */
export interface Traffic { s: number[]; speed: number[]; wait: number[]; held: number[]; parked: boolean }

/** How near it stops: from its front to whatever is ahead. */
const STOP_SHORT = 3;

/** The least room it ever leaves, which no braking, however late, may use up. */
const CLEARANCE = 0.9;

/** The hardest it brakes, for someone who steps out close in front. */
const EMERGENCY = 8;

/** Nobody beyond this is looked at. */
const LOOK = 70;

/** A person is this wide, as a radius. */
const PERSON = 0.3;

/** Anyone this close to the sides of its body is in its way; a little further out it crawls past. */
const IN_WAY = 1;
const BESIDE = 2;
const CRAWL = 4;
const CRAWL_WITHIN = 14;

export const initialTraffic = (): Traffic => ({
  s: VEHICLES.map(() => -1), speed: VEHICLES.map(() => 0), wait: VEHICLES.map((v) => v.start), held: VEHICLES.map(() => 0), parked: false,
});

/** Sends a vehicle out at once, `metres` into its run at its cruising speed. */
export function launchVehicle(t: Traffic, slot: number, metres: number) {
  t.s[slot] = metres;
  t.speed[slot] = VEHICLES[slot]!.cruise;
}

/** Stands every vehicle by the tea shop, for a look at the models. */
export function parkTraffic(t: Traffic) {
  t.parked = true;

  VEHICLES.forEach((v, i) => {
    t.s[i] = v.dir > 0 ? PARKED[v.kind] + SPAN / 2 : SPAN / 2 - PARKED[v.kind];
    t.speed[i] = 0;
    t.held[i] = 0;
  });
}

/** Where it keeps across the road, from the road's middle. */
const across = (v: Vehicle) => -v.dir * v.lane;

/** The speed from which it can still stop `gap` short of something moving at `lead`. */
const limit = (gap: number, lead: number, brake: number) => Math.sqrt(lead * lead + 2 * brake * Math.max(0, gap - STOP_SHORT));

/**
 * Moves every vehicle on for `dt` seconds. `people` is where anyone it must not run over stands,
 * as x, z pairs: you, and everyone near the road.
 */
export function stepTraffic(t: Traffic, dt: number, people: readonly number[]) {
  if (t.parked || dt <= 0) return;
  // Each judges the others where they were at the start of this step, whichever it moves first
  const s = t.s.slice();
  const speed = t.speed.slice();

  VEHICLES.forEach((v, i) => {
    if (s[i]! < 0) {
      t.wait[i] = t.wait[i]! - dt;

      if (t.wait[i]! <= 0) {
        t.s[i] = 0;
        t.speed[i] = v.cruise;
      }

      return;
    }

    const x = vehicleX(v, s[i]!);
    let allowed = v.cruise;
    // How far it may go this step before it uses up the room it must leave
    let room = Infinity;

    for (let k = 0; k < people.length; k += 2) {
      const px = people[k]!;
      const pz = people[k + 1]!;
      const ahead = (px - x) * v.dir;

      // Behind it, a person is clear of it. Alongside it, in its lane, it stops dead.
      if (ahead < -v.half[2] - 0.5 || ahead > LOOK) continue;
      const side = Math.abs(pz - roadZ(px) - across(v));
      const gap = ahead - v.half[2] - PERSON;

      if (side < v.half[0] + IN_WAY) {
        allowed = Math.min(allowed, limit(gap, 0, v.brake));
        room = Math.min(room, gap - CLEARANCE);
      } else if (side < v.half[0] + BESIDE && gap < CRAWL_WITHIN) allowed = Math.min(allowed, CRAWL);
    }

    VEHICLES.forEach((other, j) => {
      if (j === i || s[j]! < 0) return;
      const ahead = (vehicleX(other, s[j]!) - x) * v.dir;

      if (ahead <= 0 || Math.abs(across(v) - across(other)) >= v.half[0] + other.half[0] + 0.3) return;
      const gap = ahead - v.half[2] - other.half[2];
      allowed = Math.min(allowed, limit(gap, speed[j]!, v.brake));
      room = Math.min(room, gap - CLEARANCE);
    });

    const now = speed[i]!;
    let next = allowed < now ? Math.max(allowed, now - EMERGENCY * dt) : Math.min(allowed, now + v.pull * dt);
    let advance = next * dt;

    if (advance > room) {
      advance = Math.max(0, room);
      next = advance / dt;
    }

    t.held[i] = allowed < v.cruise - 0.2 ? 1 : 0;
    t.s[i] = s[i]! + advance;
    t.speed[i] = next;

    if (t.s[i]! >= SPAN) {
      t.s[i] = -1;
      t.speed[i] = 0;
      t.wait[i] = v.rest;
      t.held[i] = 0;
    }
  });
}
