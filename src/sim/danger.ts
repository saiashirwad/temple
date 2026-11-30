// What can hurt you out there: a pack of dholes (red dogs, chennaya; the town calls them wolves)
// that comes hunting now and then, and the herd feeding in the glade beside the path. You can't
// fight either. Before the pack has found you, you can hide: crouch in cover. Once it has, hiding
// is no use; they hunt as dholes do, testing from the front and biting from behind, and what
// works is what works with real ones: don't run, turn to face them, light in their eyes, stand
// tall, put your back to a tree or a rock. Hold them like that and they lose heart and go. Or
// reach a shrine lamp, a machan, or the watcher. Past the elephants you creep: slow, low, torch
// off, and with the wind in your face, because they smell far better than they see.

import type { V3 } from '../render/geo.ts';
import { clamp, facingCos, hypot2 } from '../math/math.ts';
import { TUNING } from '../content/tuning.ts';

import { draw, type RandomState } from '../math/random.ts';
import type { Fact, Call } from './model.ts';
import type { StoryEvent } from '../content/narrative.ts';

const D = TUNING.dholes;
const DC = D.coming;
const DS = D.searching;
const DA = D.attack;
const DL = D.leaving;
const H = TUNING.herd;
const HS = H.sense;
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

export interface DholeObservation { x: number; z: number; lunge: number; feint: boolean }

export interface EncounterObservation extends Player {
  cover: boolean;
  safe: boolean;
  wild: boolean;
  herdDistance: number; gladeDistance: number; gladeRadius: number; forageDue: number;
  cow: { x: number; z: number };
  packAt: readonly DholeObservation[];
}

export interface Danger {
  stream: RandomState; said: string[]; pack: PackPhase; summoned: boolean; health: number; hurtAt: number; clock: number;
  packIn: number; size: number; packTime: number; growlIn: number; whistleIn: number; nextLunge: number;
  nerve: number; passX: number; passZ: number; answer: { in: number; at: V3 } | null; alarm: number;
  warned: number; startled: number; charge: { from: [number, number]; mock: boolean; t: number } | null; thudIn: number;
}

export function initialDanger(stream: RandomState): Danger {
  return { stream, said: [], pack: 'away', summoned: false, health: 1, hurtAt: -99, clock: 0,
    packIn: D.firstIn[0] + draw(stream) * (D.firstIn[1] - D.firstIn[0]), size: Number(D.size[0]),
    packTime: 0, growlIn: 0, whistleIn: 0, nextLunge: 0, nerve: 0, passX: 0, passZ: 0,
    answer: null, alarm: 0, warned: 0, startled: 0,
    charge: null, thudIn: 0 };
}

export function damage(m: Danger, amount: number, vx: number, vz: number, facts: Fact[]) {
  m.health = Math.max(0, m.health - amount);
  m.hurtAt = m.clock;
  facts.push({ kind: 'shove', vx, vz });

  if (m.health > 0) return false;
  Object.assign(m, { health: P.afterDown, pack: 'away', summoned: false, nerve: 0, nextLunge: 0, answer: null, alarm: 0, warned: 0, charge: null, startled: 0 });
  m.packIn = D.afterDown[0] + draw(m.stream) * (D.afterDown[1] - D.afterDown[0]);
  facts.push({ kind: 'down' });

  return true;
}

export const isHidden = (p: Pick<EncounterObservation, 'safe' | 'cover' | 'crouching' | 'running'>) => p.safe || (p.cover && p.crouching && !p.running);

export function stepDanger(m: Danger, p: EncounterObservation, dt: number, facts: Fact[]) {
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
  const hidden = isHidden(p);
  m.clock += dt;
  // ---- wolves
  m.packTime += dt;

  if (m.answer && (m.answer.in -= dt) <= 0) {
    sound('whistle', m.answer.at, 0.7);
    m.answer = null;
  }

  if (m.pack === 'away') {
    if (m.summoned || p.wild) m.packIn -= dt;

    if (m.packIn < 0 && (m.summoned || !p.safe)) {
      // A howl close by, then another answering: they've got your scent
      m.size = random() < D.smallChance ? D.size[0] : D.size[1];
      const a = m.summoned ? Math.atan2(p.fx, p.fz) : Math.atan2(-p.fx, -p.fz) + rand(-D.fromBehind, D.fromBehind);
      const cx = p.x + Math.sin(a) * (m.summoned ? D.summonDist : D.spawnDist);
      const cz = p.z + Math.cos(a) * (m.summoned ? D.summonDist : D.spawnDist);
      m.summoned = false;

      for (let i = 0; i < m.size; i++) {
        const x = cx + rand(-D.scatter, D.scatter) + i;
        const z = cz + rand(-D.scatter, D.scatter);
        facts.push({ kind: 'placeDhole', slot: i, x, z, yaw: Math.atan2(p.x - x, p.z - z), speed: 0 });
      }

      // Not a howl: whistles, the pack calling itself together, then another answering
      sound('whistle', [cx, 1, cz], 0.9);
      m.answer = { in: D.answerIn, at: [cx + D.answerOffset[0], 1, cz + D.answerOffset[1]] };
      say(
        m.said.includes('pack')
          ? 'Whistles. The red dogs. Hide now, before they find you.'
          : 'Whistling in the dark, close: red dogs, a pack, and they have your scent. Hide now: crouch (C) in cover, by a rock, a big tree or a thicket. If they find you, do not run.',
        m.said.includes('pack') ? 4 : 10,
      );

      if (!m.said.includes('pack')) m.said.push('pack');
      mark('pack');
      m.nerve = 0;
      m.pack = 'coming';
      m.packTime = 0;
    }
  } else {
    let cx = 0, cz = 0, nearest = Infinity;

    for (let i = 0; i < m.size; i++) {
      const w = packAt[i]!;
      cx += w.x / m.size;
      cz += w.z / m.size;
      nearest = Math.min(nearest, hypot2(w.x - p.x, w.z - p.z));
    }

    const dist = hypot2(cx - p.x, cz - p.z);
    m.growlIn -= dt;

    if (m.pack === 'coming') {
      m.whistleIn -= dt;

      if (m.whistleIn < 0) {
        m.whistleIn = randIn(DC.whistleEvery);
        sound('whistle', at(packAt[Math.floor(random() * m.size)]!, 0.6), 0.45);
      }

      if (dist < DC.noticeDist) {
        if (hidden) {
          // They haven't seen you: they'll pass by, a little off to one side, and sniff about
          const len = dist || 1;
          const ux = (p.x - cx) / len, uz = (p.z - cz) / len;
          const side = random() < 0.5 ? 1 : -1;
          m.passX = p.x + ux * DC.passBeyond - uz * side * DC.passSide;
          m.passZ = p.z + uz * DC.passBeyond + ux * side * DC.passSide;
          m.pack = 'searching';
          m.packTime = 0;
        } else {
          m.pack = 'attack';
          m.packTime = 0;
          m.nextLunge = DA.firstLunge;
          m.nerve = 0;
          sound('yap', at(packAt[0]!), 0.7);
          sound('growl', at(packAt[0]!), 0.6);
        }
      }

      if (m.packTime > DC.giveUp) m.pack = 'leaving';
    } else if (m.pack === 'searching') {
      if (m.growlIn < 0 && dist < DS.growlDist) {
        m.growlIn = randIn(DS.growlEvery);
        sound('growl', at(packAt[Math.floor(random() * m.size)]!), 0.35);
      }

      // Up and about while they're close: they see you
      if (!hidden && nearest < DS.seeDist) {
        m.pack = 'attack';
        m.packTime = 0;
        m.nextLunge = DA.firstLungeSeen;
        m.nerve = 0;
        sound('yap', at(packAt[0]!), 0.7);
      } else if (m.packTime > DS.giveUp) {
        m.pack = 'leaving';
        mark('hid');
      }
    } else if (m.pack === 'attack') {
      // They have you. Dholes hunt by wearing you down: they ring you, one tests you from the
      // front while another comes in from behind. Face one, the others work round.
      const inView = (w: DholeObservation) => facingCos(w.x - p.x, w.z - p.z, p.fx, p.fz) > DA.viewCos;
      const tall = !p.crouching && !p.running && p.pace < DA.tallPace;
      const facing = packAt.some((w, i) => i < m.size && inView(w));

      // Held off: standing tall, facing them, the light in their eyes; braver with your back to
      // a tree or a rock. Running undoes it at once: you're prey again.
      if (p.running) m.nerve = Math.max(0, m.nerve - dt * DA.nerveRun);
      else if (tall && facing && p.torch) m.nerve += dt * (p.cover ? DA.nerveTorchCover : DA.nerveTorch);
      else if (tall && facing) m.nerve += dt * DA.nerveDark;
      else m.nerve = Math.max(0, m.nerve - dt * DA.nerveDecay);
      m.nextLunge -= dt * (p.running ? DA.runHaste : 1);

      if (m.nextLunge < 0) {
        // The one coming in is one you're not looking at, if there is one
        let eligible = 0, behind = 0;

        for (let i = 0; i < m.size; i++) {
          if (packAt[i]!.lunge > 0) continue;
          eligible++;

          if (!inView(packAt[i]!)) behind++;
        }

        let pick = Math.floor(random() * (behind || eligible));

        for (let i = 0; i < m.size; i++) {
          const w = packAt[i]!;

          if (w.lunge > 0 || (behind && inView(w))) continue;

          if (pick-- !== 0) continue;
          facts.push({ kind: 'lunge', slot: i, feint: inView(w) && tall });
          sound('yap', at(w), 0.6);
          break;
        }

        m.nextLunge = randIn(DA.lungeEvery);
      }

      for (let i = 0; i < m.size; i++) {
        const w = packAt[i]!;

        if (w.lunge > 0) {
          const d = hypot2(w.x - p.x, w.z - p.z);

          if (w.feint && d < DA.feintAt) {
            // Stops short, snarls, wheels away
            sound('growl', at(w), 0.7);
            facts.push({ kind: 'retreat', slot: i, seconds: DA.backFeint });
          } else if (d < DA.reach) {
            // Seen coming, it's only a nip; from behind, it's a proper bite
            const seen = inView(w);
            sound('bite', [p.x, 0.8, p.z]);
            sound('growl', at(w), 0.7);
            hit(randIn(DA.bite) * (seen ? DA.seen : DA.behind), w.x, w.z, DA.push);

            if (downed) return;
            mark('bitten');
            m.nerve = Math.max(0, m.nerve - DA.nervePerBite);
            facts.push({ kind: 'retreat', slot: i, seconds: DA.backBite });
          } else if (w.lunge > DA.lungeFor) facts.push({ kind: 'retreat', slot: i, seconds: 0 });
        }
      }

      if (m.growlIn < 0) {
        m.growlIn = randIn(DA.growlEvery);
        const w = packAt[Math.floor(random() * m.size)]!;

        if (random() < 0.5) sound('growl', at(w), 0.6);
        else sound('whistle', at(w, 0.6), 0.5);
      }

      once('attacked', "They've found you. Don't run, and don't crouch. Turn and face them, torch in their eyes, stand tall. Back to a tree if you can. They bite what turns away.", 9);

      if (m.nerve > DA.hold) {
        m.pack = 'leaving';
        say('They break off, one by one, and melt into the dark.', 5);
        mark('stood');
      } else if (p.safe || m.packTime > DA.giveUp) m.pack = 'leaving';
    } else if (m.pack === 'leaving') {
      if (dist > DL.goneDist) {
        m.pack = 'away';
        m.packIn = randIn(D.afterLeave);
      }
    }
  }

  // ---- the herd
  const near = p.gladeDistance;

  if (near < H.range) {
    if (near < H.warnDist) once('herd', 'Elephants, feeding right by the path. Crouch (C), torch out (F), keep the wind in your face, and creep past.', 9);
    const cow = p.cow;
    const closest = p.herdDistance;
    // How much of you they notice: how close, how loud, how bright
    const noise = p.pace < HS.stillPace ? HS.still : p.running ? HS.run : p.crouching ? HS.crouch : HS.walk;
    // Toward the cow, from you
    const ex = cow.x - p.x;
    const ez = cow.z - p.z;
    const ed = hypot2(ex, ez) || 1;
    let lit = 0;

    if (p.torch) {
      if (facingCos(ex, ez, p.fx, p.fz) > HS.beamCos && ed < HS.beamDist) lit = HS.lit;
      else lit = HS.glow;
    }

    const reach = p.aloft ? 0 : clamp((HS.near - closest) / HS.span, 0, HS.reachMax);
    // The wind: carrying your scent to her if you're upwind, however quiet you are; carrying
    // your sounds away if you're downwind
    const along = facingCos(ex, ez, p.wx, p.wz);
    const scent = p.aloft ? 0 : Math.max(0, along - HS.scentCos) * Math.max(0, 1 - ed / HS.scentDist) * HS.scentGain;
    const carried = along < HS.downCos ? HS.downMuffle : 1;
    const rise = (noise * carried + lit) * reach * HS.gain + scent * HS.scentRate;

    if (scent > HS.scentTell && m.alarm > HS.scentAlarm) {
      if (!m.said.includes('scent')) mark('scented');
      once('scent', 'Her trunk is up, tasting the air. The wind is at your back: she can smell you. Get round so the wind is in your face.', 9);
    }

    m.alarm = clamp(m.alarm + (rise > HS.riseMin ? rise : -HS.decay) * dt, 0, 1);

    if (m.startled) {
      m.alarm = Math.max(m.alarm, m.startled);
      m.startled = 0;
    }

    if (!m.charge) {
      if (m.alarm > HA.rumble && m.warned < 1) {
        m.warned = 1;
        sound('rumble', at(cow, 2));
        // Something in the trees beyond her has seen you too
        sound('alarm', [cow.x + rand(-40, 40), 6, cow.z + rand(-40, 40)]);
        say('The big one has stopped feeding. She is facing you.', 5);
      }

      if (m.alarm > HA.trumpet && m.warned < 2) {
        m.warned = 2;
        sound('trumpet', at(cow, 3), 0);
        say('Back off. Slowly.', 4);
      }

      if (m.alarm < HA.calm) m.warned = 0;

      if (m.alarm >= HA.charge) {
        m.charge = { from: [cow.x, cow.z], mock: random() < HC.mockChance, t: 0 };
        mark('charge');
        sound('trumpet', at(cow, 3), 1);
        say('She is charging. Run!', 3);
      }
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

      if (d < HC.hitDist && !m.charge.mock) {
        hit(HC.dmg, e.x, e.z, HC.push);
        mark('trampled');
        m.charge = null;

        if (!downed) m.alarm = HC.afterHit;
      } else if ((m.charge.mock && (far > HC.mockRun || d < HC.mockStop)) || far > HC.maxRun || m.charge.t > HC.maxT) {
        // She stops short, shakes her head, and goes back to the others
        m.charge = null;
        m.alarm = HC.afterStop;
        sound('trumpet', at(e, 3), 0);
      }
    }
  } else {
    // Far away (you went on, or woke at a shrine): they settle, and forget you
    m.alarm = Math.max(0, m.alarm - dt * HS.decay);
    m.charge = null;
    m.warned = 0;
  }

  // ---- getting better, slowly; quicker by a lamp
  const calm = m.pack === 'away' || m.pack === 'leaving';

  // Sitting down up on a machan: out of reach, so you get your strength back whatever's below
  if (p.aloft && p.crouching && m.clock - m.hurtAt > P.aloftWait) m.health = Math.min(1, m.health + dt * P.healAloft);
  else if (calm && !m.charge && m.clock - m.hurtAt > P.wait) m.health = Math.min(1, m.health + dt * (p.safe ? P.healSafe : P.healWild));

}
