declare global {
  interface WindowEventMap {
    'temple:view': CustomEvent<string>;
    'temple:examined': CustomEvent<string | undefined>;
    'temple:closed': CustomEvent<string | undefined>;
  }
}

import { spotAt } from '../content/viewpoints.ts';
import { footAt } from '../sim/character.ts';
// Test scenarios, run by a key chord so a test browser that can only open the bare address,
// press keys and take screenshots can still set up any situation: press ` (backquote), then a
// key. Keys pressed while the scene is still loading are kept and run once it's ready.
//
// A scenario puts you somewhere, starts something, and may judge itself: the readout in the
// top-left corner (`#state`) shows its name, PASS / FAIL / waiting, and the game's state as
// text, so one screenshot says what happened.
//
//   1-9  stand at a named spot (SPOTS), held still: a view to look at
//   T O N P  people at home at 7 PM: tharavad door lamp, tharavad dining table, old man by the radio, Mary's candles
//   q e r y u i a  close views: tea shop, concrete house, temple steps, forest trail, brook, bridge deck, trail steps, temple arch (l), hut door (s), banyan (v), river strand (z), river approach (R), paddy edge (F)
//   G S  the temple tank's bathing steps at night, from their head; the serpent grove through its gap
//   J B E  the junction: from the lane mouth up the road to the bus stop; the bakery, shutter half down; the slogan wall
//   A Y L I V Z Q U  beside the forest path: old watchtower, elephant warning board, salt lick, shrine in the strangler fig, bear claw marks, fallen hunter's hide, glowing log, falls pool
//   c o  the forest bungalow's compound: the back yard with the cook's kitchen and the well; the gate from the path
//   (no chord; ?scenario=world.walk&shot=…) the season on the houses: town-karthika-old, town-karthika-concrete (clay lamps; a TV-lit room),
//        town-cooker-steam (steam from a kitchen window, the Sabarimala mundu on the line), town-advent-star, town-temple-horn
//        the school and the church yard: town-school-yard (from the gate), town-school-class (in at class I's open door),
//        town-cemetery (candles on the graves), town-kalkurishu (candles and wax at the granite cross)
//   w    the red dogs come at you now, from ahead (at the bridge path if you're in town)
//   W    the same, and stand your ground facing them with the torch on: they should give up
//   D    the pack held still in view at the path (no physics): standing, stalking, trotting, galloping
//   h    at the herd, downwind; the herd is startled into a charge
//   f    the ending: in his chair with the note read, at 16x speed, through to the last card
//   n    on the veranda by the note, the note not yet read
//   d    you go down (health to nothing), to see the fall and waking again
//   g    walk forward 3 s from where you are (hold W), for checking collisions
//   t    the night's clock at 1x / 4x / 10x
//   j    the readout on or off
//   p    reload with stage timings (probe);  m  reload with GPU timings (profile)
//   c    reload with the phone layout;  0  reload clean

import { boot, RELOAD_PRESETS, isReloadPreset } from './boot.ts';
import type { Launch } from './launch.ts';
import { encounterFor, type Run, type Scene } from './presets.ts';
import { gameReplay } from './replay.ts';

/** `clock` tells the judges how long a scenario has run; the stage hands it the game's own seconds. */
export function scenarios(stateBox: HTMLPreElement, launch: Launch, clock = () => performance.now() / 1000) {
  const queued: string[] = [];
  let chord = false;
  let scene: Scene | null = null;
  let current: { run: Run; t0: number; from: readonly [number, number]; verdict: string | null; ready: boolean } | null = null;
  let shown = boot.has('state');
  const replay = gameReplay(launch);
  let pendingView: string | null = null;
  let prepared = !launch.preset;
  const palette = document.querySelector<HTMLDialogElement>('#palette')!;
  palette.addEventListener('focusin', () => { chord = false; });
  addEventListener(
    'keydown',
    (e) => {
      if (palette.open) {
        if (!(e.target instanceof Node && palette.contains(e.target))) e.stopImmediatePropagation();

        return;
      }

      if (import.meta.env.DEV && e.target instanceof Element && e.target.closest('#workspace')) return;

      if (e.key === '`') {
        chord = true;
        e.preventDefault();
        e.stopImmediatePropagation();

        return;
      }

      // A Shift (for an upper-case chord key) arrives first: let it through without ending the chord
      if (!chord || e.key === 'Shift') return;
      chord = false;
      e.preventDefault();
      e.stopImmediatePropagation();

      if (scene) run(e.key, scene);
      else queued.push(e.key);
    },
    { capture: true },
  );

  const run = async (key: string, s: Scene) => {
    if (isReloadPreset(key)) {
      const url = new URL(location.href);
      url.hash = '';

      if (key === '0') url.search = '';
      else {
        for (const option of Object.values(RELOAD_PRESETS).flat()) url.searchParams.delete(option);

        if (isReloadPreset(url.searchParams.get('preset') ?? '')) url.searchParams.delete('preset');

        for (const option of RELOAD_PRESETS[key]) url.searchParams.set(option, '');
      }

      location.assign(url.href);

      return;
    }

    if (key === 'j') {
      shown = !shown;

      return;
    }

    if (key === 'b' || key === 'x' || key === 'X' || key === 't') {
      shown = true;

      if (key === 'b') s.test.bench();
      else if (key === 't') s.test.timeScale = s.test.timeScale === 1 ? 4 : s.test.timeScale === 4 ? 10 : 1;
      else s.test.skip += key === 'X' ? 5 : 1;

      return;
    }

    return play(key, s, true);
  };

  // Resolve catalogue keys directly, not as shortcuts (e.g. b benchmarks, but bus-yields also uses b).
  const play = async (key: string, s: Scene, readout: boolean) => {
    shown = readout;
    stateBox.hidden = !shown;
    const spot = spotAt(key);
    const encounter = encounterFor(key);
    const r: Run | undefined = spot ? { name: spot.name, start(sc) { sc.send({ kind: 'hold', at: spot.at }); sc.test.stepJourney(0); sc.view.jump(); } } : encounter;

    if (!r) return;
    delete stateBox.dataset.error;
    const active: NonNullable<typeof current> = { run: r, t0: clock(), from: footAt(s.model.player), verdict: null, ready: false };
    current = active;

    try {
      const view = spot ?? spotAt(encounter?.spot ?? '');

      if (view) await s.test.prepareView(view);

      if (current !== active) return;
      await r.start(s);

      if (current !== active) return;

      if (spot) pendingView = key;
      active.t0 = clock();
      active.from = footAt(s.model.player);
    } catch (error) {
      active.verdict = `FAIL: ${String(error)}`;

      if (current === active) stateBox.dataset.error = active.verdict;
    }

    active.ready = true;

    return current === active && !active.verdict;
  };

  // Same-origin workbench switches views without recreating the device or downloading assets.
  addEventListener('temple:view', async event => {
    const key = event.detail;
    const spot = spotAt(key);

    if (!scene || !spot) return;

    if (await run(key, scene)) {
      const url = new URL(location.href);
      url.searchParams.set('preset', key);
      history.replaceState(null, '', url);
    }
  });

  let lastText = '';

  /** Judges the running scenario and redraws the readout. Runs on a timer, and by hand where time is stepped. */
  const refresh = () => {
    stateBox.hidden = !shown;

    if (!shown || !scene) return;
    const st = scene.inspect();
    let head = 'no scenario';

    if (current) {
      const t = clock() - current.t0;

      if (current.ready && !current.verdict && current.run.judge) current.verdict = current.run.judge(st, t, scene);
      const moved = Math.hypot(st.at[0]! - current.from[0], st.at[1]! - current.from[1]);
      head = `${current.run.name} · ${current.verdict ?? (!current.ready ? 'setting up' : current.run.judge ? 'waiting' : 'running')} · ${t.toFixed(0)}s · moved ${moved.toFixed(1)}m`;
    }

    const fields = Object.entries(st).map(([key, value]) => `${key}  ${JSON.stringify(value)}`);
    const text = [head, `clock ×${scene.test.timeScale}`, ...fields].join('\n');

    if (text !== lastText) stateBox.textContent = lastText = text;
  };

  setInterval(refresh, 250);

  return {
    refresh,
    /** The running scenario's verdict so far: PASS, FAIL: why, or null while it waits or has none. */
    verdict: () => current?.verdict ?? null,
    /** Runs a chord's scenario (a viewpoint key, or an encounter's key) as if its key were pressed. */
    enter: (key: string, s: Scene) => run(key, s),
    visit: (key: string, s: Scene) => play(key, s, false),
    get prepared() { return replay.active ? replay.prepared : prepared; },
    takeViewChange() {
      const key = pendingView;
      pendingView = null;

      return key;
    },
    attach(s: Scene) {
      scene = s;

      if (replay.active) void replay.start(s);
      else if (launch.preset) void run(launch.preset, s).then(() => { prepared = true; });

      for (const key of queued.splice(0)) void run(key, s);
    },
  };
}
