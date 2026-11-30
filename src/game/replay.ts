import { DEPARTURE_SCRIPT, initialDeparture, departureTick, type Tick } from '../sim/departure.ts';
import { TICK_SECONDS } from '../sim/model.ts';
import { sitting } from '../sim/story.ts';
import { SPOTS, spotAt } from '../content/viewpoints.ts';
import { checkpoint, paintedCheckpoint, wantsCheckpoint } from '../scenario/checkpoint.ts';
import type { Launch } from './launch.ts';
import { encounterFor, type Scene } from './presets.ts';

/** Drive browser replays through the production simulation and input handlers. */
export function gameReplay(launch: Launch) {
  const { bungalow: auto, tour: worldTour } = launch;
  let prepared = false;
  const replayBox = auto || worldTour || launch.departure ? document.createElement('pre') : null;

  if (replayBox) {
    replayBox.id = 'game-replay';
    replayBox.dataset.trace = '';
    replayBox.dataset.verdict = 'running';
    replayBox.hidden = true;
    document.body.append(replayBox);
  }

  type ReplayEntry = { at: number; event: string; detail?: string; departure?: Tick };

  const trace: ReplayEntry[] = [];
  const began = performance.now();
  let finished = false;
  let scene: Scene | undefined;

  const record = (event: string, detail?: string, departure?: Tick) => {
    const entry: ReplayEntry = { at: +((performance.now() - began) / 1000).toFixed(2), event };

    if (detail) entry.detail = detail;

    if (departure) entry.departure = departure;
    trace.push(entry);

    if (replayBox) replayBox.textContent = JSON.stringify(trace);
  };

  const finish = (ok: boolean, detail?: string) => {
    if (finished || !replayBox) return;
    finished = true;
    record(ok ? 'pass' : 'fail', detail);

    if (scene) replayBox.dataset.state = JSON.stringify(scene.inspect());
    replayBox.dataset.verdict = ok ? 'pass' : 'fail';
  };

  if (replayBox) {
    record('loading');
    setTimeout(() => finish(false, 'game replay timed out'), 120000);
  }

  async function captureStill(s: Scene, name: string) {
    if (!wantsCheckpoint(name)) return;
    const speed = s.test.timeScale;
    s.test.timeScale = 0;

    try {
      await checkpoint(name, s.inspect());
    } finally {
      s.test.timeScale = speed;
    }
  }

  async function departure(s: Scene) {
    const speed = s.test.timeScale;
    s.test.timeScale = 0;

    try {
      let state = initialDeparture();
      prepared = true;

      if (replayBox) replayBox.dataset.departure = JSON.stringify(state);
      await checkpoint('tick-0', state);

      for (const command of DEPARTURE_SCRIPT) {
        const facts = s.test.applyCommand({ kind: 'departure', command });
        s.test.stepJourney(TICK_SECONDS);
        const turn = departureTick(state, command, facts);
        state = turn.state;

        if (replayBox) replayBox.dataset.departure = JSON.stringify(state);
        record(command.kind, state.quest, turn);
        await checkpoint('tick-' + turn.tick, state);
      }

      finish(state.quest === 'departed' && state.inventory.length === 2 && state.equipped === 'torch');
    } catch (error) {
      finish(false, String(error));
    } finally {
      s.test.timeScale = speed;
    }
  }

  async function tour(s: Scene) {
    try {
      const preset = launch.preset;
      const encounter = preset ? encounterFor(preset) : undefined;

      if (encounter) {
        await encounter.start(s);
        prepared = true;
        await captureStill(s, 'encounter-start');
        const start = performance.now();
        let verdict: string | null = null;
        let lastReaction = '';

        while (encounter.judge && !verdict) {
          if (finished) return;
          await new Promise((done) => setTimeout(done, 50));
          const state = s.inspect();

          if (encounter.wildlife) {
            const d = state.danger;

            const reaction = encounter.wildlife === 'herd'
              ? d.charge ?? (d.retreat > 0 ? 'retreat' : ['feed', 'alert', 'display'][d.warned])
              : d.pack + ' ' + d.intents.join(' ');

            if (reaction && reaction !== lastReaction) {
              record('reaction', reaction);
              lastReaction = reaction;
            }
          }

          verdict = encounter.judge(state, (performance.now() - start) / 1000, s);
        }

        if (verdict?.startsWith('FAIL')) throw new Error(verdict);
        record('encounter', encounter.name);
        await checkpoint('encounter', s.inspect());
      } else {
        if (preset && !spotAt(preset)) throw new Error('Unknown view or encounter preset: ' + preset);
        const spots = launch.views;

        for (const spot of spots) {
          await s.test.prepareView(spot);
          s.send({ kind: 'hold', at: spot.at });
          s.test.stepJourney(0);
          s.view.jump();
          prepared = true;
          record('view', spot.shot);
          await paintedCheckpoint(spot.shot, async () => ({ ...s.inspect(), grassInstances: await s.test.grassCounts() }));
        }
      }

      finish(true);
    } catch (error) {
      finish(false, String(error));
    }
  }

  const replay = async (s: Scene) => {
    const waitFor = async (predicate: () => boolean, label: string, ms = 10000) => {
      const until = performance.now() + ms;

      while (!predicate()) {
        if (finished) throw new Error('replay stopped');

        if (performance.now() >= until) throw new Error(`timed out: ${label}`);
        await new Promise((done) => setTimeout(done, 50));
      }
    };

    const key = (type: 'keydown' | 'keyup', k: string) => window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
    let examined: string | undefined;
    let closed: string | undefined;
    const onExamined = (e: WindowEventMap['temple:examined']) => { examined = e.detail; record('examined', examined); };
    const onClosed = (e: WindowEventMap['temple:closed']) => { closed = e.detail; record('closed', closed); };

    addEventListener('temple:examined', onExamined);
    addEventListener('temple:closed', onClosed);

    try {
      const [x, z, yaw] = SPOTS['8']!.at;
      s.send({ kind: 'move', x, z, yaw, fresh: true });
      s.test.timeScale = 1;
      s.test.stepJourney(0);
      const from = launch.beat;
      const seated = from === 'seated' || from === 'guard-gone' || from === 'ending';

      if (from !== 'veranda') record('direct entry', from);
      const note = s.model.near;

      if (note?.id !== 'bungalow.note') throw new Error('Veranda entry did not reach the note');

      if (seated) {
        // Compose a later starting state through the same transitions as the real walk.
        s.send({ kind: 'examine' });
        s.send({ kind: 'close' });
        s.test.stepJourney(0.7);
      } else {
        record('placed at veranda');
        prepared = from === 'veranda';

        if (from === 'veranda') {
          if (wantsCheckpoint('veranda')) await captureStill(s, 'veranda');
          else await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
        }

        key('keydown', 'e'); key('keyup', 'e');
        await waitFor(() => examined === 'bungalow.note', 'note examination');
        prepared = true;
        await captureStill(s, 'reading-note');
        key('keydown', 's');

        try { await waitFor(() => closed === 'bungalow.note', 'putting down note', 5000); }
        finally { key('keyup', 's'); }

        record('walked to close note');

        if (s.model.near?.id !== 'bungalow.chair') {
          key('keydown', 'w');

          try { await waitFor(() => s.model.near?.id === 'bungalow.chair', 'chair', 5000); }
          finally { key('keyup', 'w'); }
        }
      }

      await waitFor(() => s.model.near?.id === 'bungalow.chair', 'chair');
      key('keydown', 'e'); key('keyup', 'e');

      if (seated) s.test.stepJourney(0);
      await waitFor(() => examined === 'bungalow.chair' && sitting(s.model.story) >= 0, 'chair examination');

      s.test.timeScale = 16;

      if (seated) s.view.jump();

      if (from === 'guard-gone' || from === 'ending') {
        s.test.rehearseSeated(from);

        if (from === 'ending' ? !s.model.ended : !s.test.guardGone) throw new Error('Finale checkpoint unavailable');
      }

      prepared = true;

      if (from !== 'guard-gone' && from !== 'ending') {
        record('sitting');
        await captureStill(s, 'seated');
      }

      if (from !== 'ending') {
        await waitFor(() => s.test.guardGone, 'guard departure', 15000);
        record('guard gone');
        await captureStill(s, 'guard-gone');
      }

      await waitFor(() => s.model.ended, 'ending', 15000);
      record('ended');
      await captureStill(s, 'ending');
      finish(true);
    } catch (error) { finish(false, String(error)); }
    finally {
      key('keyup', 's'); key('keyup', 'w');
      removeEventListener('temple:examined', onExamined);
      removeEventListener('temple:closed', onClosed);
    }
  };

  return {
    active: auto || worldTour || launch.departure,
    get prepared() { return prepared; },
    start(s: Scene) {
      scene = s;

      return launch.departure ? departure(s) : worldTour ? tour(s) : replay(s);
    },
  };
}
