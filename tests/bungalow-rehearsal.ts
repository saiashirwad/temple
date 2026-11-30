import { bungalowInteraction, createModel, update, TICK_SECONDS, type BungalowInteraction, type Command } from '../src/sim/model.ts';
import { observeWorld, type WorldPose } from '../src/world/journey.ts';
import { createWildlife } from '../src/world/wildlife.ts';
import { createCover, bakeCover } from '../src/sim/cover.ts';
import { NOTE_AT } from '../src/world/trail/bungalow.ts';

export type Trace = { at: number; event: string; detail?: string };

/** CPU-only rehearsal using the game's interaction state and story clock. */
export function rehearseBungalow() {
  const trace: Trace[] = [];
  let time = 0;

  const add = (event: string, detail?: string) => {
    const entry: Trace = { at: +time.toFixed(2), event };

    if (detail !== undefined) entry.detail = detail;
    trace.push(entry);
  };

  const m = createModel(42);
  const world = createWildlife(42);
  const cover = createCover(bakeCover([], []));
  const pose: WorldPose = { x: NOTE_AT.x, z: NOTE_AT.z, eye: [NOTE_AT.x, 0, NOTE_AT.z], fwd: [0, 0, -1], yaw: 0 };
  const observe = (tick: number) => send({ kind: 'observe', world: observeWorld(m, pose, { grounded: true, pace: 0, stepHeight: null }, cover, [0, 0, 0], world) }, tick);

  function send(c: Command, tick = m.tick) {
    for (const fact of update(m, c, tick)) {
      if (fact.kind === 'tell') add('line', fact.text);

      if (fact.kind === 'sit') add('sit');

      if (fact.kind === 'guardGone') add('guard gone');

      if (fact.kind === 'end') add('end');
    }
  }

  observe(0);

  const step = (dt: number, reading = false) => {
    if (!reading) send({ kind: 'close' });
    time += dt;
    const until = Math.round(time / TICK_SECONDS);

    while (m.tick < until) observe(m.tick + 1);
  };

  const examine = (id: BungalowInteraction) => {
    const accepted = id === bungalowInteraction(m) && id === m.near?.id;

    if (accepted) send({ kind: 'examine' });
    add(accepted ? 'examine' : 'rejected', id);

    return accepted;
  };

  return { trace, step, examine, get interaction() { return bungalowInteraction(m); }, get sitting() { return bungalowInteraction(m) === null; } };
}

/** Replays the same deterministic sequence each time, without WebGPU. */
export function replayBungalow() {
  const run = rehearseBungalow();
  run.examine('bungalow.note');
  run.step(1, true);
  run.step(0.1);
  run.examine('bungalow.chair');

  for (let i = 0; i < 440; i++) run.step(0.1);

  return run;
}
