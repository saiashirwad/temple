import type { V3 } from '../render/geo.ts';
import { clamp, hypot2 } from '../math/math.ts';
import { TUNING } from '../content/tuning.ts';
import { temperament } from '../content/wildlife.ts';
import { betweenCalf, decideDhole, dholeMind, perceive, type AnimalPose } from './perception.ts';
import { draw, type RandomState } from '../math/random.ts';
import type { Fact, Call } from './model.ts';
import type { StoryEvent } from '../content/narrative.ts';

const D = TUNING.dholes;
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

export interface Beast {
  x: number;
  z: number;
  yaw: number;
  /** How fast it's moving, for the gait. */
  speed: number;
  /** How far through its stride. */
  phase: number;
  /** Shown in the world. */
  on: boolean;
  /** For an elephant: how high its head is up, 0 feeding to 1 alert. */
  alert: number;
}

export type PackPhase = 'away' | 'coming' | 'searching' | 'attack' | 'leaving';

export type DholeObservation = AnimalPose;

export interface EncounterObservation extends Player {
  cover: boolean;
  safe: boolean;
  wild: boolean;
  herdDistance: number; gladeDistance: number; gladeRadius: number; forageDue: number;
  herdAt: readonly AnimalPose[];
  packAt: readonly DholeObservation[];
}

export interface Danger {
  temperament: typeof temperament;
  stream: RandomState; said: string[]; pack: PackPhase; summoned: boolean; health: number; hurtAt: number; clock: number;
  packIn: number; size: number; packTime: number; whistleIn: number;
  nerve: number; answer: { in: number; at: V3 } | null; alarm: number;
  dogs: Record<number, ReturnType<typeof dholeMind>>;
  herdX: number; herdZ: number; retreat: number;
  displayedAt: number; warned: number; startled: number; charge: { from: [number, number]; mock: boolean; t: number } | null; thudIn: number;
}

/** Each member acts on the family warning. The calf follows instead of facing the disturbance. */
export function herdIntent(m: Danger, slot: number) {
  if (slot === 0 && m.charge) return m.charge.mock ? 'mock' : 'charge';

  if (m.retreat > 0) return 'retreat';

  if (m.warned && slot === 2) return 'follow';

  if (m.warned === 2 && slot === 0) return 'display';

  return m.warned ? 'alert' : 'feed';
}

export function initialDanger(stream: RandomState, drives = temperament): Danger {
  return { temperament: drives, stream, said: [], pack: 'away', summoned: false, health: 1, hurtAt: -99, clock: 0,
    packIn: D.firstIn[0] + draw(stream) * (D.firstIn[1] - D.firstIn[0]), size: Number(D.size[0]),
    packTime: 0, whistleIn: 0, nerve: 0,
    dogs: {}, herdX: 0, herdZ: 0, retreat: 0, answer: null, alarm: 0, displayedAt: 0, warned: 0, startled: 0,
    charge: null, thudIn: 0 };
}

export function damage(m: Danger, amount: number, vx: number, vz: number, facts: Fact[]) {
  m.health = Math.max(0, m.health - amount);
  m.hurtAt = m.clock;
  facts.push({ kind: 'shove', vx, vz });

  if (m.health > 0) return false;
  Object.assign(m, { health: P.afterDown, pack: 'away', summoned: false, nerve: 0, answer: null, alarm: 0, displayedAt: 0, warned: 0, charge: null, startled: 0, retreat: 0, dogs: {} });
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

  if (m.pack === 'away') {
    if (m.summoned || p.wild) m.packIn -= dt;

    if (m.packIn < 0 && (m.summoned || !p.safe)) {
      m.dogs = {};
      m.size = random() < D.smallChance ? D.size[0] : D.size[1];
      const a = m.summoned ? Math.atan2(p.fx, p.fz) : Math.atan2(-p.fx, -p.fz) + rand(-D.fromBehind, D.fromBehind);
      const cx = p.x + Math.sin(a) * (m.summoned ? D.summonDist : D.spawnDist);
      const cz = p.z + Math.cos(a) * (m.summoned ? D.summonDist : D.spawnDist);
      m.summoned = false;

      for (let i = 0; i < m.size; i++) {
        const x = cx + rand(-D.scatter, D.scatter) + i;
        const z = cz + rand(-D.scatter, D.scatter);
        m.dogs[i] = { ...dholeMind(pack), x: p.x + (p.x - cx) * 0.5, z: p.z + (p.z - cz) * 0.5 };
        facts.push({ kind: 'placeDhole', slot: i, x, z, yaw: Math.atan2(p.x - x, p.z - z), speed: 0 });
      }

      // A contact whistle is answered from the far side of the trail.
      sound('whistle', [cx, 1, cz], 0.9);
      m.answer = { in: D.answerIn, at: [cx + D.answerOffset[0], 1, cz + D.answerOffset[1]] };
      say('A thin whistle from the trees. Another answers across the path.', 5);

      mark('pack');
      m.nerve = 0;
      m.pack = 'coming';
      m.packTime = 0;
    }
  } else {
    let retiring = 0, interested = 0, nearest = Infinity, fear = 0;

    for (let i = 0; i < m.size; i++) {
      const pose = packAt[i]!;
      const dog = m.dogs[i] ??= { ...dholeMind(pack), x: pose.x, z: pose.z };
      const senses = perceive(p, pose, false);
      decideDhole(dog, p, senses, m.size, dt, pack);
      nearest = Math.min(nearest, senses.distance);
      fear = Math.max(fear, dog.fear);

      if (!p.safe && !p.aloft && p.running && dog.intent === 'press' && senses.distance < D.contact.reach && m.clock - m.hurtAt > D.contact.recovery) {
        sound('bite', at(pose));
        hit(D.contact.damage, pose.x, pose.z, D.contact.push);
        mark('bitten');

        if (downed) return;
        dog.intent = 'withdraw';
      }

      if (dog.intent === 'withdraw') retiring++;
      else if (dog.intent === 'press' || dog.intent === 'circle') interested++;
    }

    m.nerve = fear;
    m.whistleIn -= dt;

    if (m.whistleIn < 0 && interested) {
      m.whistleIn = randIn(D.whistleEvery);
      const slot = Math.floor(random() * m.size);
      const caller = m.dogs[slot]!;

      if (caller.intent !== 'withdraw') {
        caller.callUntil = m.clock + 0.8;
        sound('whistle', at(packAt[slot]!), 0.45);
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
    } else if (interested) m.pack = 'attack';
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

    for (let i = 0; i < H.sizes.length; i++) {
      if (!(p.forageDue & (1 << i)) || (i === 0 && m.charge)) continue;
      const wait = randIn(H.feed.wait);
      const a = random() * Math.PI * 2, r = random() * p.gladeRadius * H.feed.roam;
      const dx = i === 2 ? rand(-H.feed.calfNear, H.feed.calfNear) : Math.sin(a) * r;
      const dz = i === 2 ? rand(-H.feed.calfNear, H.feed.calfNear) : Math.cos(a) * r;
      facts.push({ kind: 'forage', slot: i, dx, dz, wait });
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
      } else if ((m.charge.mock && (far > HC.mockRun || (!p.aloft && d < HC.mockStop))) || far > HC.maxRun || m.charge.t > HC.maxT) {
        // She stops short, shakes her head, and goes back to the others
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
