import { clamp, hypot2 } from '../math/math.ts';
import { TUNING } from '../content/tuning.ts';
import { temperament } from '../content/wildlife.ts';
import { wildlifeSites } from '../content/ambient-wildlife.ts';
import { betweenCalf, decideDhole, dholeMind, perceive, type AnimalPose } from './perception.ts';
import { draw, type RandomState } from '../math/random.ts';
import type { Fact, Call } from './model.ts';
import type { StoryEvent } from '../content/narrative.ts';

type V3 = [number, number, number];

const D = TUNING.dholes;
const C = D.crossing;
const B = D.boldness;
const K = D.chase;
const H = TUNING.herd;
const HA = H.alarm;
const HC = H.charge;
const P = TUNING.player;

export interface Player {
  x: number;
  z: number;
  crouching: boolean;
  running: boolean;
  /** Metres a second over the ground. */
  pace: number;
  torch: boolean;
  voice: boolean;
  /** Up on a machan, out of reach. */
  aloft: boolean;
  /** Which way the torch points, flat. */
  fx: number;
  fz: number;
  /** Which way the wind is blowing, flat and unit length. */
  wx: number;
  wz: number;
}

type PackPhase = 'away' | 'coming' | 'searching' | 'watching' | 'leaving';

type DholeObservation = AnimalPose;

export interface EncounterObservation extends Player {
  cover: boolean;
  safe: boolean;
  wild: boolean;
  herdDistance: number; gladeDistance: number; gladeRadius: number;
  herdAt: readonly (AnimalPose & { stopped?: boolean })[];
  packAt: readonly DholeObservation[];
  /** Which way the path runs where the player stands, flat and unit length, toward the bungalow. */
  pathX: number; pathZ: number;
}

/** Where the pack is going: across the path from `s` to `e` through the crossing `c`, along the unit `dx`, `dz`. */
export interface Route { sx: number; sz: number; cx: number; cz: number; ex: number; ez: number; dx: number; dz: number }

export interface Danger {
  temperament: typeof temperament;
  stream: RandomState; said: string[]; pack: PackPhase; summoned: boolean; health: number; hurtAt: number; clock: number;
  packIn: number; size: number; packTime: number; whistleIn: number; distantIn: number;
  /** The pack's way across the path (null for a pack that was placed), how long the lead still looks at the path, whether it has, and how long since you last ran. */
  route: Route | null; hold: number; paused: boolean; calm: number;
  nerve: number; answer: { in: number; at: V3 } | null; alarm: number;
  dogs: Record<number, ReturnType<typeof dholeMind>>;
  herdX: number; herdZ: number; retreat: number;
  displayedAt: number; warned: number; startled: number; charge: { from: [number, number]; mock: boolean; t: number } | null; thudIn: number;
}

/** A dog of the pack: the lead (slot 0) is the boldest, the rest are spread about the pack's boldness. */
const newDog = (slot: number, pack: typeof temperament.pack, rand: (lo: number, hi: number) => number, random: () => number) =>
  dholeMind(pack, slot === 0 ? pack.boldness + B.lead : pack.boldness + (random() - 0.5) * B.spread, rand(...K.standoff));

/** The muntjac and the langur roost beside the path: a pack that crosses there sets off their alarms. */
const landmark = wildlifeSites.find(site => site.species === 'muntjac')!;

/**
 * Where the pack crosses the path, and which way. A pack that has turned up crosses a little ahead of you,
 * from one side to the other, at the landmark if that is ahead of you: you hear the deer first. A summoned
 * pack (a test, a preset) crosses straight ahead of where you look.
 */
function crossing(summoned: boolean, p: EncounterObservation, rand: (lo: number, hi: number) => number): Route {
  const look = Math.hypot(p.fx, p.fz) || 1;
  const path = Math.hypot(p.pathX, p.pathZ);
  // The path's way, turned to the way you are facing
  const sign = p.pathX * p.fx + p.pathZ * p.fz < 0 ? -1 : 1;
  const [fx, fz] = summoned || !path ? [p.fx / look, p.fz / look] : [p.pathX / path * sign, p.pathZ / path * sign];
  const along = (landmark.x - p.x) * fx + (landmark.z - p.z) * fz, lateral = (landmark.x - p.x) * -fz + (landmark.z - p.z) * fx;
  const atLandmark = !summoned && along > C.landmark[0] && along < C.landmark[1] && Math.abs(lateral) < 30;
  const ahead = summoned ? D.summonDist : rand(...C.ahead) + Math.min(C.walkAllowance, p.pace * C.reach / C.speed);
  const cx = atLandmark ? landmark.x : p.x + fx * ahead, cz = atLandmark ? landmark.z : p.z + fz * ahead;
  const side = rand(0, 1) < 0.5 ? -1 : 1;
  const dx = -fz * side, dz = fx * side;

  return { sx: cx - dx * C.reach, sz: cz - dz * C.reach, cx, cz, ex: cx + dx * C.reach, ez: cz + dz * C.reach, dx, dz };
}

/** Each member acts on the family warning. The calf follows instead of facing the disturbance. */
export function herdIntent(m: Danger, slot: number) {
  if (slot === 0 && m.charge) return m.charge.mock ? 'mock' : 'charge';

  if (m.retreat > 0) return 'retreat';

  if (m.warned && slot === 2) return 'follow';

  if (m.warned === 2 && slot === 0) return 'display';

  return m.warned ? 'alert' : 'feed';
}

const rangeDraw = (stream: RandomState, [lo, hi]: readonly [number, number]) => lo + draw(stream) * (hi - lo);

export function initialDanger(stream: RandomState, drives = temperament): Danger {
  return { temperament: drives, stream, said: [], pack: 'away', summoned: false, health: 1, hurtAt: -99, clock: 0,
    packIn: D.firstIn[0] + draw(stream) * (D.firstIn[1] - D.firstIn[0]), size: Number(D.size[0]),
    packTime: 0, whistleIn: 0, distantIn: rangeDraw(stream, D.distant.every), nerve: 0,
    route: null, hold: 0, paused: false, calm: 0,
    dogs: {}, herdX: 0, herdZ: 0, retreat: 0, answer: null, alarm: 0, displayedAt: 0, warned: 0, startled: 0,
    charge: null, thudIn: 0 };
}

export function damage(m: Danger, amount: number, vx: number, vz: number, facts: Fact[]) {
  m.health = Math.max(0, m.health - amount);
  m.hurtAt = m.clock;
  facts.push({ kind: 'shove', vx, vz });

  if (m.health > 0) return false;
  Object.assign(m, { health: P.afterDown, pack: 'away', summoned: false, nerve: 0, answer: null, alarm: 0, displayedAt: 0, warned: 0, charge: null, startled: 0, retreat: 0, dogs: {}, route: null, hold: 0 });
  m.packIn = D.afterDown[0] + draw(m.stream) * (D.afterDown[1] - D.afterDown[0]);
  facts.push({ kind: 'down' });

  return true;
}

export const isHidden = (p: Pick<EncounterObservation, 'safe' | 'cover' | 'crouching' | 'running'>) => p.safe || (p.cover && p.crouching && !p.running);

export function stepDanger(m: Danger, p: EncounterObservation, dt: number, facts: Fact[]) {
  const { pack, herd } = m.temperament;
  const random = () => draw(m.stream);
  const rand = (lo: number, hi: number) => lo + random() * (hi - lo);
  const randIn = (range: readonly [number, number]) => rand(...range);
  const at = (b: { x: number; z: number }, up = 0.6): V3 => [b.x, up, b.z];
  const mark = (event: StoryEvent) => facts.push({ kind: 'mark', event });
  const say = (text: string, seconds: number) => facts.push({ kind: 'say', text, seconds });
  const sound = (call: Call, at: V3, gain = 1) => facts.push({ kind: 'sound', call, at, gain });

  const once = (key: string, text: string, seconds: number) => {
    if (m.said.includes(key)) return;
    m.said.push(key);
    say(text, seconds);
  };

  let downed = false;

  const hit = (amount: number, x: number, z: number, push: number) => {
    const d = hypot2(p.x - x, p.z - z) || 1;
    downed = damage(m, amount, (p.x - x) * push / d, (p.z - z) * push / d, facts);
  };

  const { packAt } = p;

  m.clock += dt;
  // Pack contact and individual decisions.
  m.packTime += dt;

  if (m.answer && (m.answer.in -= dt) <= 0) {
    sound('whistle', m.answer.at, 0.7);
    m.answer = null;
  }

  m.calm = p.running ? 0 : m.calm + dt;

  if (m.hold > 0) m.hold -= dt;

  if (m.pack === 'away') {
    if (m.summoned || p.wild) m.packIn -= dt;

    // Between visits the pack is heard, far off: a whistle, sometimes answered from another side.
    if (p.wild && !p.safe && !m.summoned && m.packIn > 20 && (m.distantIn -= dt) < 0) {
      m.distantIn = randIn(D.distant.every);
      const a = random() * Math.PI * 2, b = a + rand(0.6, 1.4) * (random() < 0.5 ? -1 : 1);
      const [near, far] = [rand(...D.distant.range), rand(...D.distant.range)];
      sound('whistle', [p.x + Math.sin(a) * near, 1, p.z + Math.cos(a) * near], 0.55);

      if (random() < 0.6) m.answer = { in: rand(...D.answerIn), at: [p.x + Math.sin(b) * far, 1, p.z + Math.cos(b) * far] };
    }

    if (m.packIn < 0 && (m.summoned || !p.safe)) {
      m.dogs = {};
      m.size = random() < D.smallChance ? D.size[0] : D.size[1];
      m.route = crossing(m.summoned, p, rand);
      const r = m.route;
      m.summoned = false;
      m.hold = 0;
      m.paused = false;
      m.calm = 0;

      for (let i = 0; i < m.size; i++) {
        const back = i * C.file + rand(0, 1), side = rand(-1.2, 1.2);
        const x = r.sx - r.dx * back - r.dz * side, z = r.sz - r.dz * back + r.dx * side;
        m.dogs[i] = { ...newDog(i, pack, rand, random), x: p.x, z: p.z };
        facts.push({ kind: 'placeDhole', slot: i, x, z, yaw: Math.atan2(r.dx, r.dz), speed: C.speed });
      }

      // The lead whistles from the trees, and another answers close behind it.
      sound('whistle', [r.sx, 1, r.sz], 0.9);
      m.answer = { in: rand(...D.answerIn), at: [r.sx - r.dx * 6, 1, r.sz - r.dz * 6] };
      m.whistleIn = randIn(D.whistleEvery);
      say('A thin whistle from the trees. Another answers, close behind it.', 5);

      mark('pack');
      m.nerve = 0;
      m.pack = 'coming';
      m.packTime = 0;
    }
  } else {
    let retiring = 0, interested = 0, nearest = Infinity, fear = 0, lead = -1;
    const r = m.route;

    for (let i = 0; i < m.size; i++) {
      const pose = packAt[i]!;
      const dog = m.dogs[i] ??= { ...newDog(i, pack, rand, random), x: pose.x, z: pose.z };
      const senses = perceive(p, pose, false);
      decideDhole(dog, p, senses, dt, m.calm, !!r, pack);
      nearest = Math.min(nearest, senses.distance);
      fear = Math.max(fear, dog.fear);

      // On its way across: once past the end of the route it has nothing more to do here
      if (r && dog.intent === 'travel' && (pose.x - r.ex) * r.dx + (pose.z - r.ez) * r.dz > -4) dog.intent = 'withdraw';

      if (dog.intent === 'withdraw') retiring++;
      else {
        lead = lead < 0 ? i : lead;

        if (dog.intent === 'press' || dog.intent === 'circle') interested++;
      }
    }

    // The lead stops where the route meets the path, to look and to call
    if (r && !m.paused && lead >= 0 && (packAt[lead]!.x - r.cx) * r.dx + (packAt[lead]!.z - r.cz) * r.dz > -3) {
      m.paused = true;
      m.hold = randIn(C.pause);
      m.whistleIn = 0;
    }

    m.nerve = fear;
    m.whistleIn -= dt;

    // The lead whistles to keep the pack together, and a dog behind it answers
    if (m.whistleIn < 0 && lead >= 0) {
      m.whistleIn = randIn(D.whistleEvery);
      m.dogs[lead]!.callUntil = m.clock + 0.8;
      sound('whistle', at(packAt[lead]!), 0.6);
      const others = Object.keys(m.dogs).map(Number).filter(i => i !== lead && i < m.size && m.dogs[i]!.intent !== 'withdraw');

      if (others.length) {
        const follower = others[Math.floor(random() * others.length)]!;
        m.answer = { in: rand(...D.answerIn), at: at(packAt[follower]!) };
      }
    }

    if (retiring === m.size) {
      if (m.pack !== 'leaving') {
        if (fear > 0.2) mark('stood');
        else mark('hid');
      }

      m.pack = 'leaving';

      if (nearest > D.leaving.goneDist || m.packTime > D.encounterLimit) {
        m.pack = 'away';
        m.packIn = randIn(D.afterLeave);
      }
    } else if (interested) m.pack = 'watching';
    else if (m.packTime > 1) m.pack = 'searching';
  }

  if (p.gladeDistance < H.range) {
    const cow = p.herdAt[0]!;
    const cowSenses = perceive(p, cow, true, herd.disturbanceGain);
    const ed = cowSenses.distance;
    let evidence = cowSenses.evidence;

    for (let i = 1; i < p.herdAt.length; i++) evidence = Math.max(evidence, perceive(p, p.herdAt[i]!, true, herd.disturbanceGain).evidence * 0.8);

    const closeSurprise = ed < 3.5 && m.warned === 0;
    const defensive = closeSurprise || betweenCalf(p, herd.protectiveness);
    const located = defensive || evidence > 0.12 || m.startled > 0;

    if (located && !m.charge) { m.herdX = p.x; m.herdZ = p.z; }

    if (p.gladeDistance < H.warnDist) once('herd', 'Elephants feeding. There is a calf beside the second cow.', 6);

    if (!m.charge && m.retreat <= 0) {
      const rise = located ? evidence * herd.vigilance * 0.32 * (m.warned === 2 ? herd.displayGain : 1) : -H.settleRate;
      m.alarm = clamp(Math.max(m.startled, defensive ? 1 : 0, m.alarm + dt * rise), 0, 1);

      // A faint, persistent scent can merit attention without bringing the cow across the glade.
      if (!m.startled && !defensive && ed > 12 + 12 * herd.protectiveness) m.alarm = Math.min(m.alarm, HA.rumble + 0.05);
      m.startled = 0;

      if (cowSenses.scent > 0.3 && m.alarm > HA.alert && !m.said.includes('scent')) {
        mark('scented');
        once('scent', 'Her trunk lifts into the wind.', 4);
      }

      if (m.alarm >= HA.rumble && m.warned < 1) {
        m.warned = 1;
        m.displayedAt = m.clock;
        sound('rumble', at(cow, 2));
        say('The cow raises her head. A low rumble carries across the glade.', 4);
      }

      if (m.alarm >= HA.trumpet && m.warned < 2) {
        m.warned = 2;
        m.displayedAt = m.clock;
        sound('trumpet', at(cow, 3), 0);
      }

      if (!located && m.warned && m.alarm < HA.rumble) m.retreat = 4 * herd.patience;

      if (m.alarm < HA.calm) m.warned = 0;

      if (m.alarm >= HA.charge) {
        m.charge = { from: [cow.x, cow.z], mock: !defensive || p.aloft, t: 0 };
        mark('charge');
        sound('trumpet', at(cow, 3), 1);
      }
    } else if (m.retreat > 0) {
      m.retreat = Math.max(0, m.retreat - dt);
      m.alarm = Math.max(0, m.alarm - dt * 0.25);
      m.warned = 0;
    }

    if (m.charge) {
      const e = cow;
      m.charge.t += dt;
      const d = ed;

      if (p.aloft) m.charge.mock = true;
      m.thudIn -= dt;

      if (m.thudIn < 0) {
        m.thudIn = HC.thudEvery;
        sound('thud', at(e, 0.1), 1);
      }

      const far = hypot2(e.x - m.charge.from[0], e.z - m.charge.from[1]);

      if (p.aloft && d < HC.hitDist) {
        facts.push({ kind: 'creak', gain: 0.8 });
        sound('thud', at(cow, 1));
        m.charge = null;
        m.alarm = HC.afterStop;
        m.retreat = 8 * herd.patience;
      } else if (d < HC.hitDist && !m.charge.mock) {
        hit(HC.dmg, e.x, e.z, HC.push);
        mark('trampled');
        m.charge = null;

        if (!downed) {
          m.alarm = HC.afterHit;
          m.retreat = 8 * herd.patience;
        }
      } else if ((m.charge.mock && (far > HC.mockRun || (!p.aloft && d < HC.mockStop))) || far > HC.maxRun || m.charge.t > HC.maxT || (cow.stopped && m.charge.t > HC.blockedFor)) {
        // She stops short, shakes her head, and goes back to the others. A trunk or a wall in her way stops her as well as the distance
        m.charge = null;
        m.alarm = HC.afterStop;
        m.retreat = 8 * herd.patience;
        sound('trumpet', at(e, 3), 0);
      }
    }
  } else {
    // Far away (you went on, or woke at a shrine): they settle, and forget you
    m.alarm = Math.max(0, m.alarm - dt * H.settleRate);
    m.charge = null;
    m.retreat = m.startled = 0;
    m.warned = 0;
  }

  // ---- getting better, slowly; quicker by a lamp
  const calm = m.pack === 'away' || m.pack === 'leaving';

  // Sitting down up on a machan: out of reach, so you get your strength back whatever's below
  if (p.aloft && p.crouching && m.clock - m.hurtAt > P.aloftWait) m.health = Math.min(1, m.health + dt * P.healAloft);
  else if (calm && !m.charge && m.clock - m.hurtAt > P.wait) m.health = Math.min(1, m.health + dt * (p.safe ? P.healSafe : P.healWild));

}
