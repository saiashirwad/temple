import { stepDanger, isHidden, type Player } from '../src/sim/danger.ts';
import { createModel, update, threat, hunting, type Fact, type Call, TICK_SECONDS } from '../src/sim/model.ts';
import { GLADE } from '../src/world/trail/jungle.ts';
import { dholePoses, dholesShown, placeDhole, steerDholes } from '../src/sim/dholes.ts';
import { herdDistance, herdPoses, placeHerd, steerHerd, stepHerdFree } from '../src/sim/herd.ts';
import { initialStory, program, storyDebug, storyInputs } from '../src/sim/story.ts';
import type { StoryEvent } from '../src/content/narrative.ts';

interface EncounterLog { marks: StoryEvent[]; sounds: Call[]; downs: number }

/** Isolate an encounter at fixed Ticks while feeding back its World observations. */
export function encounter(seed: number, cover = false) {
  const m = createModel(seed, undefined, GLADE);
  const log: EncounterLog = { marks: [], sounds: [], downs: 0 };
  let remainder = 0;

  const apply = (facts: Fact[]) => {
    for (const f of facts) {
      if (f.kind === 'placeDhole') placeDhole(m.dholes, f.slot, f.x, f.z, f.yaw, f.speed);

      if (f.kind === 'mark') log.marks.push(f.event);

      if (f.kind === 'sound') log.sounds.push(f.call);

      if (f.kind === 'down') log.downs++;
    }
  };

  return {
    log, debug: m.danger,
    /** The dholes that are out. */
    get wolves() { return dholePoses(m.dholes, dholesShown(m.danger)); },
    get hunting() { return hunting(m); }, get threat() { return threat(m); },
    get health() { return m.danger.health; },
    summon() { apply(update(m, { kind: 'summon' }, m.tick)); },
    hurt(amount: number) { apply(update(m, { kind: 'hurt', amount }, m.tick)); },
    startle(level: number) { apply(update(m, { kind: 'startle', level }, m.tick)); },
    update(dt: number, p: Player) {
      remainder += dt;

      while (remainder + 1e-10 >= TICK_SECONDS) {
        remainder -= TICK_SECONDS;
        const facts: Fact[] = [];
        stepDanger(m.danger, { ...p, herdAt: herdPoses(m.herd), herdDistance: herdDistance(m.herd, p.x, p.z), gladeRadius: m.herd.glade.r, packAt: dholePoses(m.dholes, m.danger.size), gladeDistance: Math.hypot(p.x - GLADE.x, p.z - GLADE.z), cover, safe: false, wild: true, pathX: p.fx, pathZ: p.fz }, TICK_SECONDS, facts);
        apply(facts);
        steerDholes(m.dholes, m.danger, TICK_SECONDS);
        steerHerd(m.herd, m.danger, p.x, p.z, TICK_SECONDS);
        placeHerd(m.herd, stepHerdFree(m.herd, TICK_SECONDS), TICK_SECONDS);
      }

      return { hidden: isHidden({ ...p, safe: false, cover }) };
    },
  };
}

export function rehearseStory() {
  const state = initialStory();
  const told: string[] = [];
  const flags = { gone: false, ended: false };

  let remainder = 0;

  const story = {
    sit() {
      program.dispatch(state, storyInputs.note, []);
      state.tick += 19;
      program.tick(state, false, []);
      program.dispatch(state, storyInputs.chair, []);
    },
    update(dt: number, input: { along: number; moving: boolean; busy: boolean }) {
      const facts: Fact[] = [];
      remainder += dt;

      while (remainder + 1e-10 >= TICK_SECONDS) {
        remainder -= TICK_SECONDS;
        state.tick++;
        state.along = input.along;

        if (input.moving) state.walked++;
        program.tick(state, input.busy, facts);
      }

      for (const f of facts) {
        if (f.kind === 'tell') told.push(f.text);

        if (f.kind === 'guardGone') flags.gone = true;

        if (f.kind === 'end') flags.ended = true;
      }
    },
    get debug() { return storyDebug(state); },
  };

  return { story, state, told, flags };
}

export const player = (over: Partial<Player> = {}): Player => ({
  x: 0, z: 0, crouching: false, running: false, pace: 0, voice: false, torch: true, aloft: false, fx: 0, fz: 1, wx: 1, wz: 0, ...over,
});

/** Steps `update` for `seconds` at 60 Hz; `each` may change the player between steps. */
export function run(update: (dt: number) => void, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) update(1 / 60);
}
