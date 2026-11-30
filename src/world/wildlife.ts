import type { DholeClip } from '../content/dholes.ts';
import { TUNING } from '../content/tuning.ts';
import { approach, wrap } from '../math/math.ts';
import { rng } from '../math/random.ts';
import { herdIntent, type Danger } from '../sim/danger.ts';
import type { Fact } from '../sim/model.ts';
import { GLADE } from './trail/jungle.ts';

const D = TUNING.dholes, H = TUNING.herd;

/** Project a Model decision onto the pose. The clip renderer matches its gait to ground speed. */
function dholeClip(m: Danger, slot: number, speed: number): DholeClip | undefined {
  const dog = m.dogs[slot];

  if (!dog) return undefined;

  if (m.clock < dog.callUntil && speed < 0.45) return 'whistle';

  switch (dog.intent) {
    case 'wait': return speed < 0.25 ? 'sniff' : 'walk';
    case 'withdraw': return speed > 3.7 ? 'flee' : 'trot';
    case 'circle': return speed < 0.12 ? 'look' : 'circle';
    case 'press': return speed > 3.7 ? 'gallop' : 'trot';
    case 'travel': return speed < 0.12 ? 'alert' : speed < 1.55 ? 'walk' : 'trot';
  }
}

/** Columns used by steering, with stable read-only rows for the renderers. */
function bodies(count: number, clip?: (slot: number, speed: number) => DholeClip | undefined) {
  const column = () => new Float64Array(count);
  const x = column(), z = column(), yaw = column(), speed = column(), phase = column(), alert = column(), size = column();
  const on = new Uint8Array(count);

  const rows = Array.from({ length: count }, (_, i) => ({
    get x() { return x[i]!; }, get z() { return z[i]!; }, get yaw() { return yaw[i]!; },
    get speed() { return speed[i]!; }, get phase() { return phase[i]!; }, get alert() { return alert[i]!; },
    get size() { return size[i]!; }, get on() { return !!on[i]; },
  }));

  const lastX = column(), lastZ = column(), lastYaw = column();
  let alpha = 1;

  const poses = rows.map((row, i) => ({
    get clip() { return clip?.(i, row.speed); },
    get x() { return lastX[i]! + (row.x - lastX[i]!) * alpha; },
    get z() { return lastZ[i]! + (row.z - lastZ[i]!) * alpha; },
    get yaw() { return lastYaw[i]! + (row.yaw - lastYaw[i]!) * alpha; },
    get speed() { return row.speed; }, get on() { return row.on; }, get size() { return row.size; },
    get phase() { return row.phase; }, get alert() { return row.alert; },
  }));

  function remember() { lastX.set(x); lastZ.set(z); lastYaw.set(yaw); }

  function steer(i: number, tx: number, tz: number, pace: number, dt: number, turn: number = TUNING.move.turn) {
    const dx = tx - x[i]!, dz = tz - z[i]!;
    const d = Math.hypot(dx, dz);
    speed[i] = approach(speed[i]!, d > TUNING.move.arrive ? Math.min(pace, d * TUNING.move.brake) : 0, TUNING.move.accel, dt);

    if (d > TUNING.move.arrive) yaw[i] += wrap(Math.atan2(dx, dz) - yaw[i]!) * Math.min(1, dt * turn);
    x[i] += Math.sin(yaw[i]!) * speed[i]! * dt;
    z[i] += Math.cos(yaw[i]!) * speed[i]! * dt;
  }

  return { x, z, yaw, speed, phase, alert, size, on, rows, steer, remember, poses, interpolate(fraction: number) { alpha = fraction; } };
}

export function createWildlife(seed: number) {
  let encounter: Danger | undefined;
  const pack = bodies(D.size[1], (i, speed) => encounter && dholeClip(encounter, i, speed));
  const herd = bodies(H.sizes.length);
  const random = rng(seed);
  const range = (lo: number, hi: number) => lo + random() * (hi - lo);

  const wait = new Float64Array(herd.rows.length), goalX = wait.slice(), goalZ = wait.slice();

  for (let i = 0; i < pack.rows.length; i++) pack.phase[i] = random() * 6;
  H.sizes.forEach((size, i) => {
    const a = GLADE.facing + Math.PI + (i - 1) * H.spreadAngle;
    goalX[i] = herd.x[i] = GLADE.x + Math.sin(a) * H.spacing * i;
    goalZ[i] = herd.z[i] = GLADE.z + Math.cos(a) * H.spacing * i;
    herd.yaw[i] = GLADE.facing + range(-H.startYaw, H.startYaw);
    herd.on[i] = 1;
    herd.size[i] = size;
    wait[i] = range(...H.firstWait);
  });

  herd.remember();

  function apply(f: Fact) {
    if (f.kind === 'placeDhole') {
      const i = f.slot;
      pack.x[i] = f.x;
      pack.z[i] = f.z;
      pack.yaw[i] = f.yaw;
      pack.speed[i] = f.speed;
    } else if (f.kind === 'forage') {
      const calf = f.slot === 2;
      goalX[f.slot] = (calf ? herd.x[0]! : GLADE.x) + f.dx;
      goalZ[f.slot] = (calf ? herd.z[0]! : GLADE.z) + f.dz;
      wait[f.slot] = f.wait;
    }
  }

  function step(m: Danger, x: number, z: number, dt: number) {
    encounter = m;
    pack.remember();
    herd.remember();

    for (let i = 0; i < pack.rows.length; i++) {
      pack.on[i] = Number(m.pack !== 'away' && i < m.size);

      if (!pack.on[i] || !dt) continue;
      const w = pack.rows[i]!;
      const dog = m.dogs[i];

      if (!dog) continue;
      const dx = dog.x - w.x, dz = dog.z - w.z, len = Math.hypot(dx, dz) || 1;
      const side = i - (m.size - 1) / 2;

      if (m.clock < dog.callUntil && dog.intent !== 'withdraw') pack.steer(i, w.x, w.z, 0, dt);
      else if (dog.intent === 'withdraw') {
        pack.steer(i, w.x - dx / len * D.leaving.ahead, w.z - dz / len * D.leaving.ahead, D.leaving.speed, dt);
      } else if (dog.intent === 'wait') {
        pack.steer(i, dog.x - dx / len * 4, dog.z - dz / len * 4, D.investigateSpeed, dt);
      } else if (dog.intent === 'circle' || dog.intent === 'press') {
        const radius = dog.intent === 'press' ? 3.8 : 7 + dog.fear * 4;
        const angle = Math.atan2(-dx, -dz) + (side < 0 ? -1 : 1) * 0.32;
        pack.steer(i, dog.x + Math.sin(angle) * radius, dog.z + Math.cos(angle) * radius, dog.intent === 'press' ? D.trot : D.investigateSpeed, dt);
      } else {
        pack.steer(i, dog.x - dz / len * side, dog.z + dx / len * side, D.trot, dt);
      }

      pack.phase[i] += w.speed / D.stride * Math.PI * 2 * dt;
    }

    if (!dt || Math.hypot(x - GLADE.x, z - GLADE.z) >= H.range) return;
    herd.rows.forEach((e, i) => {
      herd.alert[i] = approach(e.alert, m.alarm > H.alarm.alert || (i === 0 && m.charge) ? 1 : 0, H.alarm.alertRate, dt);

      const intent = herdIntent(m, i);

      if (intent === 'mock' || intent === 'charge') herd.steer(i, m.herdX, m.herdZ, intent === 'mock' ? H.charge.mockSpeed : H.charge.speed, dt, H.charge.turn);
      else if (intent === 'retreat') {
        const dx = herd.x[0]! - m.herdX, dz = herd.z[0]! - m.herdZ;
        const len = Math.hypot(dx, dz) || 1;
        herd.steer(i, herd.x[0]! + dx / len * 5 + i, herd.z[0]! + dz / len * 5, H.alert.speed, dt);
      } else if (intent === 'follow') {
        const mother = herd.rows[0]!;
        herd.steer(i, mother.x - Math.sin(mother.yaw) * H.alert.calfBehind, mother.z - Math.cos(mother.yaw) * H.alert.calfBehind, H.alert.speed, dt, H.alert.turn);
      } else if (intent !== 'feed') {
        herd.steer(i, e.x, e.z, 0, dt);
        herd.yaw[i] += wrap(Math.atan2(m.herdX - e.x, m.herdZ - e.z) - e.yaw) * Math.min(1, dt * H.alert.face);
      } else {
        wait[i] -= dt;

        herd.steer(i, goalX[i]!, goalZ[i]!, i === 2 ? H.feed.calfSpeed : H.feed.speed, dt, H.feed.turn);
      }

      herd.phase[i] += e.speed / (H.stride * e.size) * Math.PI * 2 * dt;
    });
  }

  function observe(x: number, z: number) {
    let herdDistance = Infinity;
    let forageDue = 0;

    for (let i = 0; i < herd.rows.length; i++) {
      if (wait[i]! <= 0 && herd.alert[i]! <= 0.5) forageDue |= 1 << i;
    }

    for (const e of herd.rows) herdDistance = Math.min(herdDistance, Math.hypot(e.x - x, e.z - z));

    return { herdAt: herd.rows, packAt: pack.rows, herdDistance, forageDue, gladeRadius: GLADE.r };
  }

  return { pack: pack.rows, herd: herd.rows, packPose: pack.poses, herdPose: herd.poses, step, apply, observe,
    interpolate(fraction: number) { pack.interpolate(fraction); herd.interpolate(fraction); } };
}
