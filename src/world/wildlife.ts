import { TUNING } from '../content/tuning.ts';
import { approach, wrap } from '../math/math.ts';
import { rng } from '../math/random.ts';
import type { Danger, DholeObservation } from '../sim/danger.ts';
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
  const pack = bodies(D.size[1]), herd = bodies(H.sizes.length);
  const random = rng(seed);
  const range = (lo: number, hi: number) => lo + random() * (hi - lo);
  const lunge = new Float64Array(pack.rows.length), back = lunge.slice(), feint = new Uint8Array(lunge.length);
  const wait = new Float64Array(herd.rows.length), goalX = wait.slice(), goalZ = wait.slice();
  const packAt: DholeObservation[] = pack.rows.map(() => ({ x: 0, z: 0, lunge: 0, feint: false }));
  const cow = { x: 0, z: 0 };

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
      lunge[i] = back[i] = feint[i] = 0;
    } else if (f.kind === 'forage') {
      const calf = f.slot === 2;
      goalX[f.slot] = (calf ? herd.x[0]! : GLADE.x) + f.dx;
      goalZ[f.slot] = (calf ? herd.z[0]! : GLADE.z) + f.dz;
      wait[f.slot] = f.wait;
    } else if (f.kind === 'lunge') {
      lunge[f.slot] = 0.01;
      feint[f.slot] = Number(f.feint);
    } else if (f.kind === 'retreat') {
      lunge[f.slot] = 0;
      back[f.slot] = f.seconds;
    }
  }

  function step(m: Danger, x: number, z: number, dt: number) {
    pack.remember();
    herd.remember();
    let cx = 0, cz = 0;

    for (let i = 0; i < m.size; i++) { cx += pack.x[i]! / m.size; cz += pack.z[i]! / m.size; }

    const stalk = Math.hypot(cx - x, cz - z) < D.coming.stalkDist;

    for (let i = 0; i < pack.rows.length; i++) {
      pack.on[i] = Number(m.pack !== 'away' && i < m.size);

      if (!pack.on[i] || !dt) continue;
      const w = pack.rows[i]!;
      const dx = x - w.x, dz = z - w.z, len = Math.hypot(dx, dz) || 1;

      if (m.pack === 'coming') {
        const side = (i - (m.size - 1) / 2) * (stalk ? D.coming.spacingStalk : D.coming.spacingTrot);
        pack.steer(i, x - dz / len * side, z + dx / len * side, stalk ? D.coming.stalk : D.coming.trot, dt);
      } else if (m.pack === 'searching') {
        const sniff = Math.sin(m.clock * D.searching.sniffRate + i * D.searching.sniffPhase) * D.searching.sniffAmp;
        pack.steer(i, m.passX + sniff + i * D.searching.spacing, m.passZ - sniff, D.searching.speed, dt, D.searching.turn);
      } else if (m.pack === 'leaving') {
        pack.steer(i, w.x - dx / len * D.leaving.ahead, w.z - dz / len * D.leaving.ahead, D.leaving.speed, dt, D.leaving.turn);
      } else if (lunge[i]! > 0) {
        lunge[i] += dt;
        pack.steer(i, x, z, D.attack.lungeSpeed, dt, D.attack.lungeTurn);
      } else {
        back[i] -= dt;
        const r = back[i]! > 0 ? D.attack.backRing : D.attack.ring + Math.min(m.nerve, D.attack.hold) * D.attack.ringPerNerve;
        const a = m.clock * D.attack.ringSpin * (i % 2 ? 1 : -1) + i / m.size * Math.PI * 2;
        pack.steer(i, x + Math.sin(a) * r, z + Math.cos(a) * r, back[i]! > 0 ? D.attack.backSpeed : D.attack.ringSpeed, dt, D.attack.ringTurn);
      }

      pack.phase[i] += w.speed / D.stride * Math.PI * 2 * dt;
    }

    if (!dt || Math.hypot(x - GLADE.x, z - GLADE.z) >= H.range) return;
    herd.rows.forEach((e, i) => {
      herd.alert[i] = approach(e.alert, m.alarm > H.alarm.alert || (i === 0 && m.charge) ? 1 : 0, H.alarm.alertRate, dt);

      if (i === 0 && m.charge) herd.steer(i, x, z, m.charge.mock ? H.charge.mockSpeed : H.charge.speed, dt, H.charge.turn);
      else if (e.alert > 0.5) {
        const mother = herd.rows[0]!;
        herd.steer(i, i === 2 ? mother.x - Math.sin(mother.yaw) * H.alert.calfBehind : e.x, i === 2 ? mother.z - Math.cos(mother.yaw) * H.alert.calfBehind : e.z, H.alert.speed, dt, H.alert.turn);
        herd.yaw[i] += wrap(Math.atan2(x - e.x, z - e.z) - e.yaw) * Math.min(1, dt * H.alert.face);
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
    cow.x = herd.x[0]!;
    cow.z = herd.z[0]!;
    packAt.forEach((w, i) => {
      w.x = pack.x[i]!;
      w.z = pack.z[i]!;
      w.lunge = lunge[i]!;
      w.feint = !!feint[i];
    });

    return { cow, packAt, herdDistance, forageDue, gladeRadius: GLADE.r };
  }

  return { pack: pack.rows, herd: herd.rows, packPose: pack.poses, herdPose: herd.poses, step, apply, observe,
    interpolate(fraction: number) { pack.interpolate(fraction); herd.interpolate(fraction); } };
}
