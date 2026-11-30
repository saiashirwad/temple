import { initialAmbientWildlife, observeHabitat, type HabitatObservation, type WildlifeCall } from './ambient-wildlife.ts';
import { type StoryEvent } from '../content/narrative.ts';
import { TUNING } from '../content/tuning.ts';
import { closeReading, observeJourney } from './journey.ts';
import { draw, type RandomState } from '../math/random.ts';
import type { Interest } from '../world/trail/jungle.ts';
import { damage, initialDanger, type Danger, type EncounterObservation } from './danger.ts';
import { chairReady, initialStory, markStory, program, seatedAt, storyInputs } from './story.ts';
import { requestDeparture, type Command as DepartureCommand } from './departure.ts';
import { initialUnease } from './unease.ts';

export const TICK_SECONDS = 1 / 30;

export type Mode = 'tour' | 'walk' | 'above' | 'held';

export type BungalowInteraction = 'bungalow.note' | 'bungalow.chair';

export type Call = 'whistle' | 'yap' | 'growl' | 'bite' | 'trumpet' | 'rumble' | 'thud';

type V3 = [number, number, number];

type Placement = { x: number; z: number; yaw: number; speed: number };

export type Observation = Omit<EncounterObservation, 'torch' | 'wild' | 'safe'> & {
  along: number; distance: number; trailLength: number; gladeDistance: number; gladeAlong: number;
  bungalowDistance: number; atSteps: boolean; atNote: boolean; crossing: boolean; shrine: boolean;
  habitat?: HabitatObservation;
  guardDistance: number; guardX: number; guardZ: number; spot: Interest | null;
  moving: boolean; bridge: boolean; ground: boolean; stepHeight: number | null;
};

export type Command =
  | { kind: 'observe'; world: Observation }
  | { kind: 'departure'; command: DepartureCommand }
  | { kind: 'examine' | 'close' | 'summon' | 'touch' | 'jump' | 'crouch' | 'above' | 'releaseKeys' }
  | { kind: 'lostEyes'; from: V3; to: V3 }
  | { kind: 'torch'; on?: boolean }
  | { kind: 'walkForward'; seconds: number }
  | { kind: 'key'; key: string; pressed: boolean }
  | { kind: 'stick'; x: number; y: number }
  | { kind: 'hold'; at: readonly [number, number, number, number, number?] }
  | { kind: 'move'; x: number; z: number; yaw: number; fresh: boolean }
  | { kind: 'showPack'; at: readonly Placement[] }
  | { kind: 'startle'; level: number }
  | { kind: 'hurt'; amount: number };

export type Fact =
  | WildlifeCall
  | import('./departure.ts').Fact
  | { kind: 'say' | 'tell'; text: string; seconds: number }
  | { kind: 'mark'; event: StoryEvent }
  | { kind: 'guardGone' | 'end' | 'arrive' | 'down' | 'sit' | 'steered' | 'land' | 'jump' | 'above' }
  | { kind: 'step'; x: number; z: number; pace: number; foot: number; crouching: boolean }
  | { kind: 'eyesGone'; from: V3; to: V3 }
  | { kind: 'sound'; call: Call; at: V3; gain: number }
  | { kind: 'forestCall'; call: 'snap' | 'distantSnap' | 'rustle' }
  | { kind: 'wake'; along: number }
  | { kind: 'hush'; seconds: number }
  | { kind: 'howl' | 'creak'; gain: number }
  | { kind: 'eyes'; count: number }
  | { kind: 'shove'; vx: number; vz: number }
  | { kind: 'examined'; spot: Interest }
  | { kind: 'closed'; id?: BungalowInteraction }
  | { kind: 'placeDhole'; slot: number } & Placement
  | { kind: 'forage'; slot: number; dx: number; dz: number; wait: number }
  | Extract<Command, { kind: 'hold' | 'move' }>;

interface PlayerMode {
  mode: Mode; keys: string[]; stickX: number; stickY: number; sneaking: boolean; crouching: boolean;
  stamina: number; winded: boolean; running: boolean; grounded: boolean;
}

/** The complete snapshot at a Tick. Actor poses, physics bodies and drawing resources live in the World. */
export interface Model {
  tick: number;
  player: PlayerMode;
  danger: Danger;
  story: ReturnType<typeof initialStory>;
  unease: ReturnType<typeof initialUnease>;
  wildlife: ReturnType<typeof initialAmbientWildlife>;
  ambience: RandomState;
  howlIn: number; replyIn: number; creakIn: number;
  near: Interest | null; reading: Interest | null; readAt: number;
  wind: [number, number]; deep: number; furthest: number;
  torchOff: boolean; torch: number; darkFor: number;
  arrived: boolean; arrivedAt: number; ended: boolean;
  guardGone: boolean; guardPeriod: number;
  metHerd: boolean; hidden: boolean;
  downs: number; lastAlong: number; wakeAlong: number; wakeAt: number;
  huntingGround: boolean; alertUntil: number; releaseForwardAt: number;
}

export function createModel(seed = 0, temperament?: Danger['temperament']): Model {
  const player: PlayerMode = { mode: 'tour', keys: [], stickX: 0, stickY: 0, sneaking: false, crouching: false,
    stamina: 1, winded: false, running: false, grounded: true };

  const ambience = { seed: seed + 1 };

  return { tick: 0, wildlife: initialAmbientWildlife(seed), player, danger: initialDanger({ seed }, temperament), story: initialStory(), unease: initialUnease(seed + 2),
    ambience, howlIn: 30 + draw(ambience) * 40, replyIn: -1, creakIn: 1,
    torchOff: false, torch: 0, furthest: 0, deep: 0, near: null, reading: null, wind: [0, 1],
    arrived: false, arrivedAt: -99, ended: false, guardGone: false, guardPeriod: -1,
    readAt: -1,
    hidden: false, metHerd: false, darkFor: 0, alertUntil: 0,
    downs: 0, lastAlong: 0, wakeAlong: 0, releaseForwardAt: -1, wakeAt: -1, huntingGround: false };
}


export const hunting = (m: Model) => m.danger.pack !== 'away' && m.danger.pack !== 'leaving';
export const threat = (m: Model) => m.danger.pack !== 'away' || m.danger.alarm > TUNING.herd.alarm.threat || !!m.danger.charge;
export const moving = (p: PlayerMode) => p.keys.length > 0 || !!p.stickX || !!p.stickY;
export const bungalowInteraction = (m: Model): BungalowInteraction | null => seatedAt(m.story) >= 0 ? null : chairReady(m.story) >= 0 ? 'bungalow.chair' : 'bungalow.note';

export function update(m: Model, c: Command, tick: number): Fact[] {
  const facts: Fact[] = [];

  if (tick > m.story.tick) {
    m.story.tick = tick;
    const deferred = m.story.deferred;
    const count = deferred.length;

    for (let i = 0; i < count; i++) facts.push(...update(m, deferred[i]!, tick));

    if (count) {
      deferred.copyWithin(0, count);
      deferred.length -= count;
    }
  }

  const first = facts.length;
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

      if (c.world.habitat) observeHabitat(m.wildlife, c.world.habitat, tick, facts);
      observeJourney(m, c.world, seconds, (tick - m.tick) * TICK_SECONDS, facts);
      m.tick = tick;
      break;
    }

    case 'departure': requestDeparture(m.story, c.command, facts); break;
    case 'torch': m.torchOff = c.on === undefined ? !m.torchOff : !c.on; break;
    case 'key': {
      const i = p.keys.indexOf(c.key);

      if (c.pressed && i < 0) p.keys.push(c.key);

      if (!c.pressed && i >= 0) p.keys.splice(i, 1);

      if (c.pressed) touch();
      break;
    }

    case 'walkForward':
      touch();

      if (!p.keys.includes('w')) p.keys.push('w');
      m.releaseForwardAt = seconds + c.seconds;
      break;
    case 'releaseKeys': p.keys.length = 0; break;
    case 'stick':
      p.stickX = c.x;
      p.stickY = c.y;

      if (moving(p)) touch();
      break;
    case 'lostEyes':
      if (draw(m.unease.stream) < 0.5) facts.push({ kind: 'eyesGone', from: c.from, to: c.to });
      break;
    case 'touch': touch(); facts.push({ kind: 'steered' }); break;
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
      if (m.near && (!m.near.id || m.near.id === bungalowInteraction(m))) {
        if (m.near.slot !== undefined && !program.caption(m.story, m.near.slot, m.near.input!)) break;
        touch();
        let spot = m.near;
        const input = spot.id === 'bungalow.note' ? storyInputs.note : spot.id === 'bungalow.chair' ? storyInputs.chair : spot.input;

        if (input !== undefined) {
          m.story.caption = '';
          program.dispatch(m.story, input, facts);

          if (m.story.caption && m.story.caption !== spot.text) spot = { ...spot, text: m.story.caption };
        }

        m.reading = spot;
        m.readAt = seconds;

        if (spot.low || spot.sit) p.crouching = true;

        facts.push({ kind: 'examined', spot });
      }

      break;
    case 'close': closeReading(m, facts); break;
    case 'summon': Object.assign(m.danger, { summoned: true, pack: 'away', packIn: 0 }); break;
    case 'startle': m.danger.startled = c.level; break;
    case 'showPack':
      m.danger.dogs = {};
      m.danger.packTime = 0;
      m.danger.pack = c.at.length ? 'searching' : 'away';
      m.danger.size = Math.min(c.at.length, TUNING.dholes.size[1]);

      for (let slot = 0; slot < m.danger.size; slot++) facts.push({ kind: 'placeDhole', slot, ...c.at[slot]! });
      break;
    case 'hurt': damage(m.danger, c.amount, 0, 0, facts); break;
  }

  for (let i = first; i < facts.length; i++) {
    const f = facts[i]!;

    if (f.kind === 'guardGone') m.guardGone = true;

    if (f.kind === 'end') m.ended = true;

    if (f.kind === 'mark') markStory(m.story, f.event, facts);

    if (f.kind === 'say') m.alertUntil = seconds + f.seconds;

    if (f.kind === 'down') {
      m.downs++;
      m.wakeAlong = m.lastAlong;
      m.wakeAt = seconds + 1.4;
      program.dispatch(m.story, storyInputs.down, facts);
    }
  }

  return facts;
}
