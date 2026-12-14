// The continuous mix along the walk.
import { bedLevels, soundscape } from '../content/soundscape.ts';
import type { TimeOfDay } from '../content/time.ts';
import { GATE, PADDY } from '../content/world.ts';
import { onRoad } from '../world/terrain.ts';
import { RIVER, riverLocal, riverPoint, riverLevel } from '../world/trail/river.ts';
import type { V3 } from '../render/geo.ts';

type Bed = Exclude<keyof typeof bedLevels, 'canopy'>;

type Loop = (name: Bed, gain: number, at: PannerNode | null) => { g: GainNode } | null;

/** Persistent loops, panners and scratch coordinates. Only their parameters change on the walk. */
export function createAmbience(c: AudioContext, master: GainNode, noise: AudioBuffer, loop: Loop,
  panner: (ref: number) => PannerNode, homes: V3[]) {
  const fixed = (ref: number, x: number, y: number, z: number) => {
    const p = panner(ref);
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;

    return p;
  };

  const bank = panner(5), window = panner(7);

  const gains = {
    bed: loop('bed', 0, null), forest: loop('forest', 0, null), town: loop('town', 0, null),
    bamboo: loop('bamboo', 0, null), river: loop('river', 0, bank), frogs: loop('frogs', 0, null), drops: loop('drops', 0, null),
    temple: loop('temple', 0, fixed(12, GATE[0], GATE[1] + 5, GATE[2])),
    dogs: loop('dogs', 0, fixed(14, -16, GATE[1] + 1, GATE[2] + 22)),
    window: loop('window', 0, window),
  };

  // Keep a low water rush at the bank if the river recording cannot be decoded.
  if (!gains.river) {
    const rush = c.createBufferSource(), low = c.createBiquadFilter(), g = c.createGain();
    rush.buffer = noise;
    rush.loop = true;
    low.frequency.value = 520;
    g.gain.value = 0;
    rush.connect(low).connect(g).connect(bank).connect(master);
    rush.start();
    gains.river = { g };
  }

  const wind = c.createBufferSource(), leaves = c.createBiquadFilter(), canopy = c.createGain();
  wind.buffer = noise;
  wind.loop = true;
  leaves.type = 'bandpass';
  leaves.Q.value = 0.65;
  canopy.gain.value = 0;
  wind.connect(leaves).connect(canopy).connect(master);
  wind.start();

  const local = { s: 0, v: 0 }, point: [number, number] = [0, 0];

  const set = (bed: Bed, amount: number, t: number, fade = 1.5) =>
    gains[bed]?.g.gain.setTargetAtTime(bedLevels[bed] * amount, t, fade);

  function update(eye: V3, deep: number, quiet: number, t: number, night: number, period: TimeOfDay) {
    const profile = soundscape[period];
    const [x, , z] = eye;
    riverLocal(x, z, local);
    const s = Math.min(RIVER.length, Math.max(-RIVER.length, local.s));
    riverPoint(s, 0, point);
    const water = Math.max(0, 1 - Math.hypot(x - point[0], z - point[1]) / 75);
    bank.positionX.setTargetAtTime(point[0], t, 0.15);
    bank.positionY.setTargetAtTime(riverLevel(s) + 0.3, t, 0.15);
    bank.positionZ.setTargetAtTime(point[1], t, 0.15);
    const paddy = Math.min(1, Math.max(0, 2 - Math.hypot((x - PADDY.x) / PADDY.rx, (z - PADDY.z) / PADDY.rz)));
    const town = (1 - deep) ** 2 * (1 - 0.8 * paddy);
    const alive = 1 - quiet * 0.98, fade = quiet > 0.1 ? 0.35 : 2.5;
    const insects = profile.insects * alive;
    set('bed', (onRoad(x, z, 4) ? 0.68 : 1) * (1 - deep * 0.65) * insects, t, insects ? fade : 0.12);
    set('forest', deep * (1 - paddy) * insects, t, insects ? fade : 0.12);
    set('frogs', Math.max(water, paddy) * alive * profile.frogs, t, profile.frogs ? fade : 0.12);
    set('river', water, t);
    set('town', town, t);
    // Domestic sound grows sparse late at night. The clock follows the Model through pauses and replays.
    const late = period === 'Night' ? Math.min(1, night / 600) : 0;
    set('dogs', town * Math.max(0, Math.cos(night * 0.18 - 0.5)), t);
    set('temple', profile.temple * town * (1 - 0.85 * late) * (0.5 + 0.5 * Math.cos(night * 0.052)), t);

    let house: V3 | undefined;
    let nearest = 34;

    for (const h of homes) {
      const d = Math.hypot(h[0] - x, h[2] - z);

      if (d < nearest) { house = h; nearest = d; }
    }

    if (house) {
      window.positionX.setTargetAtTime(house[0], t, 0.25);
      window.positionY.setTargetAtTime(house[1] + 1.7, t, 0.25);
      window.positionZ.setTargetAtTime(house[2], t, 0.25);
    }

    set('window', town * (1 - late * 0.7) * (1 - nearest / 34), t);
    const swell = 0.55 + 0.45 * Math.sin(t * 0.11) * Math.sin(t * 0.047 + 1.3);
    set('bamboo', deep * (1 - paddy) * swell ** 2, t);
    set('drops', deep * (1 - paddy) * (1 - 0.4 * swell), t);
    canopy.gain.setTargetAtTime(bedLevels.canopy * (deep + profile.breeze) * swell, t, 1.5);
    leaves.frequency.setTargetAtTime(320 + swell * 260, t, 2);
  }

  function levels() {
    return Object.fromEntries(Object.entries(gains).map(([id, bed]) => [id, +(bed?.g.gain.value ?? 0).toFixed(3)]));
  }

  return { update, levels };
}
