import { COOK_NOTE, DOWN_TEXT, GUARD_LINES, REST_TEXT, type StoryEvent } from '../content/narrative.ts';
import { TUNING } from '../content/tuning.ts';
import { smooth } from '../math/math.ts';
import { draw } from '../math/random.ts';
import type { Interest } from '../world/trail/jungle.ts';
import { damage, isHidden, initialDanger, stepDanger, type EncounterObservation } from './danger.ts';
import { initialStory, markStory, stepStory } from './story.ts';
import { initialUnease, stepUnease } from './unease.ts';

export const TICK_SECONDS = 1 / 30;

export type Mode = 'tour' | 'walk' | 'above' | 'held';

export type BungalowInteraction = 'bungalow.note' | 'bungalow.chair';

export type Call = 'whistle' | 'yap' | 'growl' | 'bite' | 'trumpet' | 'rumble' | 'thud' | 'alarm';

type V3 = [number, number, number];

type Placement = { x: number; z: number; yaw: number; speed: number };

export type Observation = Omit<EncounterObservation, 'torch' | 'wx' | 'wz' | 'wild' | 'safe'> & {
  along: number; distance: number; trailLength: number; gladeDistance: number; gladeAlong: number;
  bungalowDistance: number; atSteps: boolean; atNote: boolean; crossing: boolean; shrine: boolean;
  guardDistance: number; guardX: number; guardZ: number; spot: Interest | null;
  moving: boolean; bridge: boolean; ground: boolean;
};

export type Command =
  | { kind: 'observe'; world: Observation }
  | { kind: 'examine' | 'close' | 'summon' | 'touch' | 'jump' | 'crouch' | 'above' | 'releaseKeys' }
  | { kind: 'torch'; on?: boolean }
  | { kind: 'key'; key: string; pressed: boolean }
  | { kind: 'stick'; x: number; y: number }
  | { kind: 'hold'; at: readonly [number, number, number, number, number?] }
  | { kind: 'move'; x: number; z: number; yaw: number; fresh: boolean }
  | { kind: 'showPack'; at: readonly Placement[] }
  | { kind: 'startle'; level: number }
  | { kind: 'hurt'; amount: number };

export type Fact =
  | { kind: 'say' | 'tell'; text: string; seconds: number }
  | { kind: 'mark'; event: StoryEvent }
  | { kind: 'guardGone' | 'end' | 'arrive' | 'down' | 'wake' | 'sit' | 'land' | 'jump' | 'above' }
  | { kind: 'sound'; call: Call; at: V3; gain: number }
  | { kind: 'forestCall'; call: 'snap' | 'distantSnap' | 'bark' | 'rustle' }
  | { kind: 'hush'; seconds: number }
  | { kind: 'howl' | 'creak'; gain: number }
  | { kind: 'eyes'; count: number }
  | { kind: 'shove'; vx: number; vz: number }
  | { kind: 'examined'; spot: Interest }
  | { kind: 'closed'; id?: BungalowInteraction }
  | { kind: 'placeDhole'; slot: number } & Placement
  | { kind: 'lunge'; slot: number; feint: boolean }
  | { kind: 'retreat'; slot: number; seconds: number }
  | Extract<Command, { kind: 'hold' | 'move' }>;

interface PlayerMode {
  mode: Mode; keys: string[]; stickX: number; stickY: number; sneaking: boolean; crouching: boolean;
  stamina: number; winded: boolean; running: boolean; grounded: boolean;
}

interface Journey {
  near: Interest | null; reading: Interest | null; wind: [number, number];
}

export function createModel(seed = 0) {
  const player: PlayerMode = { mode: 'tour', keys: [], stickX: 0, stickY: 0, sneaking: false, crouching: false,
    stamina: 1, winded: false, running: false, grounded: true };

  const ambience = { seed: seed + 1 };
  const journey: Journey = { near: null, reading: null, wind: [0, 1] };

  return { tick: 0, player, danger: initialDanger({ seed }), story: initialStory(), unease: initialUnease(seed + 2),
    ambience, howlIn: 30 + draw(ambience) * 40, replyIn: -1, creakIn: 1,
    torchOff: false, torch: 0, furthest: 0, deep: 0, ...journey,
    arrived: false, arrivedAt: -99, ended: false, guardGone: false, guardTalks: 0, guardPeriod: -1,
    readAt: -1,
    noteAt: -1, noteRead: false, hidden: false, metHerd: false, darkFor: 0, alertUntil: 0,
    downs: 0, wakeAt: -1, tellDownAt: -1, huntingGround: false };
}

export type Model = ReturnType<typeof createModel>;

export const hunting = (m: Model) => ['coming', 'searching', 'attack'].includes(m.danger.pack);
export const threat = (m: Model) => m.danger.pack !== 'away' || m.danger.alarm > TUNING.herd.alarm.threat || !!m.danger.charge;
export const moving = (p: PlayerMode) => p.keys.length > 0 || !!p.stickX || !!p.stickY;
export const bungalowInteraction = (m: Model): BungalowInteraction | null => m.story.finaleAt >= 0 ? null : m.noteRead ? 'bungalow.chair' : 'bungalow.note';

function close(m: Model, facts: Fact[]) {
  if (!m.reading) return;
  facts.push({ kind: 'closed', id: m.reading.id });
  m.reading = null;
  m.player.crouching = m.player.sneaking;
}

function observe(m: Model, o: Observation, seconds: number, dt: number, facts: Fact[]) {
  const p = m.player;
  p.grounded = o.ground;

  if (p.mode === 'walk') {
    const forward = p.stickY + Number(p.keys.includes('w') || p.keys.includes('arrowup')) - Number(p.keys.includes('s') || p.keys.includes('arrowdown'));
    p.running = (p.keys.includes('shift') || Math.hypot(p.stickX, p.stickY) > 0.96) && forward > 0.2 && !p.sneaking && !p.winded;
    p.stamina = Math.max(0, Math.min(1, p.stamina + (p.running && o.pace > 2.6 ? -1 / 9 : o.pace < 0.3 ? 0.2 : 0.11) * dt));

    if (!p.stamina) p.winded = true;

    if (p.stamina >= 0.4) p.winded = false;
  }

  if (m.wakeAt >= 0 && seconds >= m.wakeAt) {
    m.wakeAt = -1;
    facts.push({ kind: 'wake' });
  }

  if (m.tellDownAt >= 0 && seconds >= m.tellDownAt) {
    m.tellDownAt = -1;
    m.story.showing = 8;
    m.story.gap = 0;
    facts.push({ kind: 'tell', text: DOWN_TEXT, seconds: 8 });
  }

  if (o.distance < 25) m.furthest = Math.max(m.furthest, o.along);
  const along = o.distance < 30 ? o.along : 0;
  const radius = Math.hypot(o.x, o.z);
  const goal = Math.max(smooth(90, 240, along) * (1 - smooth(o.trailLength - 40, o.trailLength - 5, along) * 0.6), smooth(130, 200, radius) * 0.5);
  m.deep += (goal - m.deep) * Math.min(1, dt * 0.5);
  m.huntingGround = m.deep > 0.5 && !m.arrived && o.along > 230 && o.along < o.trailLength - 50 && o.gladeDistance > 70;

  if (o.herdDistance < 26) {
    facts.push({ kind: 'hush', seconds: 1.5 });
    markStory(m.story, 'hush');
    m.metHerd = true;
  }

  if (m.metHerd && o.distance < 20 && o.along > o.gladeAlong + 45 && o.gladeDistance > 45) markStory(m.story, 'herdPassed');
  m.darkFor = m.torchOff && m.deep > 0.5 && o.pace > 0.4 ? m.darkFor + dt : 0;

  if (m.darkFor > 14) markStory(m.story, 'dark');
  const a = 0.8 + Math.sin(seconds * 0.011) * 1.6 + Math.sin(seconds * 0.037 + 2) * 0.5;
  m.wind[0] = Math.sin(a);
  m.wind[1] = Math.cos(a);
  stepStory(m.story, dt, { along: m.furthest, moving: o.moving || o.pace > 0.3, busy: hunting(m) || m.danger.alarm > 0.45 || !!m.reading || seconds < m.alertUntil || seconds - m.arrivedAt < 9 }, facts);

  if (o.bridge && o.pace > 0.4 && (m.creakIn -= dt * o.pace) < 0) {
    facts.push({ kind: 'creak', gain: 0.12 + draw(m.ambience) * 0.12 });
    m.creakIn = 1.2 + draw(m.ambience) * 2.4;
  }

  if (m.deep > 0.35 && !m.arrived) {
    if ((m.howlIn -= dt) < 0) {
      facts.push({ kind: 'howl', gain: 0.55 + draw(m.ambience) * 0.25 });
      markStory(m.story, 'howl');
      m.howlIn = 55 + draw(m.ambience) * 95;

      if (draw(m.ambience) < 0.35) m.replyIn = 4 + draw(m.ambience) * 5;
    }

    if (m.replyIn > 0 && (m.replyIn -= dt) <= 0) facts.push({ kind: 'howl', gain: 0.4 + draw(m.ambience) * 0.2 });
  }

  m.near = o.spot;

  if (!m.guardGone && o.guardDistance < 3.2) {
    const period = Math.floor(seconds / 40);

    if (m.guardPeriod !== period) { m.guardPeriod = period; m.guardTalks++; }

    m.near = { x: o.guardX, z: o.guardZ, r: 3.2, low: false, label: 'Talk', text: GUARD_LINES[(m.guardTalks - 1) % GUARD_LINES.length]! };
  }

  if (o.aloft) m.near = { x: o.x, z: o.z, r: 3, low: false, sit: true, label: 'Sit and rest', text: REST_TEXT };

  if (m.noteAt >= 0 && seconds - m.noteAt > 0.6 && !m.reading) m.noteRead = true;
  const id = bungalowInteraction(m);

  if (o.atNote && id) {
    const chair = id === 'bungalow.chair';
    m.near = { id, x: o.x, z: o.z, r: 2.2, low: false, sit: chair, label: chair ? 'Sit in his chair' : 'Read the note', text: chair ? ' ' : COOK_NOTE };
  }

  if (m.reading && ((o.moving && seconds - m.readAt > 0.6) || m.near?.text !== m.reading.text)) close(m, facts);
  const want = p.mode !== 'above' && !m.torchOff ? smooth(0.25, 0.6, m.deep) : 0;
  m.torch += (want - m.torch) * Math.min(1, dt * 2);
  stepUnease(m, o, seconds, dt, facts);
  const safe = o.shrine || o.aloft || (!m.guardGone && o.guardDistance < 9) || radius < 130 || o.bungalowDistance < 30;
  m.hidden = isHidden({ ...o, safe });

  if (p.mode === 'walk' && m.wakeAt < 0 && dt) stepDanger(m.danger, { ...o, safe, wild: m.huntingGround, torch: m.torch > 0.3, wx: m.wind[0], wz: m.wind[1] }, dt, facts);

  if (!m.arrived && o.atSteps) {
    m.arrived = true;
    m.arrivedAt = seconds;
    facts.push({ kind: 'arrive' });
  }
}

export function update(m: Model, c: Command, tick: number): Fact[] {
  const facts: Fact[] = [];
  const p = m.player;
  const seconds = tick * TICK_SECONDS;

  const touch = () => {
    if (p.mode !== 'held' && p.mode !== 'tour') return;
    p.mode = 'walk';
    facts.push({ kind: 'land' });
  };

  switch (c.kind) {
    case 'observe': {
      if (tick !== m.tick && tick !== m.tick + 1) throw new Error('A World observation must advance at most one Tick');
      observe(m, c.world, seconds, (tick - m.tick) * TICK_SECONDS, facts);
      m.tick = tick;
      break;
    }

    case 'torch': m.torchOff = c.on === undefined ? !m.torchOff : !c.on; break;
    case 'key': {
      const i = p.keys.indexOf(c.key);

      if (c.pressed && i < 0) p.keys.push(c.key);

      if (!c.pressed && i >= 0) p.keys.splice(i, 1);

      if (c.pressed) touch();
      break;
    }

    case 'releaseKeys': p.keys.length = 0; break;
    case 'stick': p.stickX = c.x; p.stickY = c.y;

 if (moving(p)) touch(); break;
    case 'touch': touch(); break;
    case 'jump':
      touch();

      if (p.mode === 'walk' && p.grounded && p.stamina >= 0.15) {
        p.stamina -= 0.12;
        p.grounded = false;

        if (p.sneaking) p.crouching = p.sneaking = false;
        facts.push({ kind: 'jump' });
      }

      break;
    case 'crouch': touch(); p.crouching = p.sneaking = !p.sneaking; break;
    case 'above':
      p.mode = p.mode === 'above' ? 'walk' : 'above';
      facts.push({ kind: p.mode === 'above' ? 'above' : 'land' });
      break;
    case 'hold': p.mode = 'held'; facts.push(c); break;
    case 'move':
      p.mode = 'walk';

      if (c.fresh) Object.assign(p, { sneaking: false, crouching: false, winded: false, stamina: 1 });
      facts.push(c);
      break;
    case 'examine':
      if (m.near) {
        touch();
        const spot = m.near;
        m.reading = spot;
        m.readAt = seconds;

        if (spot.low || spot.sit) p.crouching = true;

        if (spot.id === 'bungalow.note') m.noteAt = seconds;
        else if (spot.id === 'bungalow.chair' && m.story.finaleAt < 0) {
          m.story.finaleAt = m.story.clock;
          facts.push({ kind: 'sit' });
        } else if (spot.text === REST_TEXT) markStory(m.story, 'rested');
        facts.push({ kind: 'examined', spot });
      }

      break;
    case 'close': close(m, facts); break;
    case 'summon': Object.assign(m.danger, { summoned: true, pack: 'away', packIn: 0 }); break;
    case 'startle': m.danger.startled = c.level; break;
    case 'showPack':
      m.danger.pack = c.at.length ? 'searching' : 'away';
      m.danger.size = Math.min(c.at.length, TUNING.dholes.size[1]);

      for (let slot = 0; slot < m.danger.size; slot++) facts.push({ kind: 'placeDhole', slot, ...c.at[slot]! });
      break;
    case 'hurt': damage(m.danger, c.amount, 0, 0, facts); break;
  }

  for (const f of facts) {
    if (f.kind === 'guardGone') m.guardGone = true;

    if (f.kind === 'end') m.ended = true;

    if (f.kind === 'mark') markStory(m.story, f.event);

    if (f.kind === 'say') m.alertUntil = seconds + f.seconds;

    if (f.kind === 'down') { m.downs++; m.wakeAt = seconds + 1.4; m.tellDownAt = seconds + 3.4; }
  }

  return facts;
}
