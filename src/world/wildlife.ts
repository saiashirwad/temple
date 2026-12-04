import { TUNING } from '../content/tuning.ts';
import { approach, wrap } from '../math/math.ts';
import { steer as steerBody } from '../sim/steering.ts';
import { rng } from '../math/random.ts';
import { herdIntent, type Danger } from '../sim/danger.ts';
import type { Fact } from '../sim/model.ts';
import { GLADE } from './trail/jungle.ts';

const D = TUNING.dholes, H = TUNING.herd;

/** Columns used by steering, with stable read-only rows for the renderers. */
function bodies(count: number) {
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
    get x() { return lastX[i]! + (row.x - lastX[i]!) * alpha; },
    get z() { return lastZ[i]! + (row.z - lastZ[i]!) * alpha; },
    get yaw() { return lastYaw[i]! + (row.yaw - lastYaw[i]!) * alpha; },
    get speed() { return row.speed; }, get on() { return row.on; }, get size() { return row.size; },
    get phase() { return row.phase; }, get alert() { return row.alert; },
  }));

  function remember() { lastX.set(x); lastZ.set(z); lastYaw.set(yaw); }

  const steered = { x, z, yaw, speed };

  function steer(i: number, tx: number, tz: number, pace: number, dt: number, turn?: number) { steerBody(steered, i, tx, tz, pace, dt, turn); }

  return { x, z, yaw, speed, phase, alert, size, on, rows, steer, remember, poses, interpolate(fraction: number) { alpha = fraction; } };
}

export function createWildlife(seed: number) {
  const herd = bodies(H.sizes.length);
  const random = rng(seed);

  // The Model's pack takes the first draws of this seed for its gait phases; the herd's follow them, as they always have.
  for (let i = 0; i < D.size[1]; i++) random();
  const range = (lo: number, hi: number) => lo + random() * (hi - lo);

  const wait = new Float64Array(herd.rows.length), goalX = wait.slice(), goalZ = wait.slice();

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
    if (f.kind === 'forage') {
      const calf = f.slot === 2;
      goalX[f.slot] = (calf ? herd.x[0]! : GLADE.x) + f.dx;
      goalZ[f.slot] = (calf ? herd.z[0]! : GLADE.z) + f.dz;
      wait[f.slot] = f.wait;
    }
  }

  function step(m: Danger, x: number, z: number, dt: number) {
    herd.remember();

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

    return { herdAt: herd.rows, herdDistance, forageDue, gladeRadius: GLADE.r };
  }

  return { herd: herd.rows, herdPose: herd.poses, step, apply, observe, interpolate: herd.interpolate };
}
