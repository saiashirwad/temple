import { wildlifeSites, type Species } from '../content/ambient-wildlife.ts';
import { GROUND } from '../content/world.ts';
import { rng } from '../math/random.ts';
import { Builder, type V3 } from '../render/geo.ts';
import { behaviour, type HabitatObservation } from '../sim/ambient-wildlife.ts';
import type { Model } from '../sim/model.ts';
import { animalPieces } from './ambient-meshes.ts';
import { heightAt } from './terrain.ts';
import { riverLevel, riverLocal } from './trail/river.ts';

type Transform = { position: V3; rotation: [number, number, number, number] };

export function createAmbientWorld(seed: number, trees: readonly { at: V3; trunk: number; scale: number }[]) {
  const random = rng(seed + 301);
  const n = wildlifeSites.length;
  const column = () => new Float64Array(n);
  const x = column(), y = column(), z = column(), yaw = column(), phase = column(), lift = column();

  const pieces = wildlifeSites.flatMap((site, i) => {
    x[i] = site.x + (random() - 0.5) * 0.35;
    z[i] = site.z + (random() - 0.5) * 0.2;
    y[i] = heightAt(x[i]!, z[i]!);
    yaw[i] = site.yaw + random() * 0.24;
    phase[i] = random() * Math.PI * 2;

    if (site.species === 'owlet') y[i] = GROUND + 0.55;

    if (site.species === 'langur') {
      let nearest = Infinity;

      for (const t of trees) {
        const d = Math.hypot(site.x - t.at[0], site.z - t.at[2]);

        if (d >= nearest || t.trunk < 0.13) continue;
        nearest = d;
        x[i] = t.at[0] + t.trunk * t.scale;
        z[i] = t.at[2];
        y[i] = t.at[1] + 3.1 * t.scale;
      }
    }

    return animalPieces(site.species).map(piece => {
      const b = new Builder(true);
      piece.draw(b);
      const transform: Transform = { position: [0, 0, 0], rotation: [0, 0, 0, 1] };

      return { i, joint: piece.joint, pivot: piece.pivot, mesh: b.model(), transform };
    });
  });

  const homeX = x.slice(), homeZ = z.slice(), offset = column(), gait = column();

  function move(m: Model, dt: number) {
    for (const [i, site] of wildlifeSites.entries()) {
      if ('retreat' in site) {
        const withdrawing = behaviour(m.wildlife, i) === 'withdraw';
        const goal = withdrawing ? 1 : 0;
        const delta = Math.sign(goal - offset[i]!) * Math.min(Math.abs(goal - offset[i]!), dt * (withdrawing ? 0.56 : 0.2));
        gait[i] = 0;

        if (!delta) continue;
        const [dx, dz] = site.retreat;
        offset[i] += delta;
        x[i] = homeX[i]! + dx * offset[i]!;
        z[i] = homeZ[i]! + dz * offset[i]!;
        y[i] = heightAt(x[i]!, z[i]!);
        const heading = Math.atan2(dx * delta, dz * delta);
        yaw[i] += Math.atan2(Math.sin(heading - yaw[i]!), Math.cos(heading - yaw[i]!)) * Math.min(1, dt * 12);
        gait[i] = Math.sin(offset[i]! * 30) * 0.55;
        continue;
      }

      if (site.species !== 'flying-fox') continue;
      const angle = phase[i]! + m.tick * 0.016;
      lift[i] += ((behaviour(m.wildlife, i) === 'climb' ? 2.5 : 0) - lift[i]!) * Math.min(1, dt * 1.4);
      x[i] = site.x + Math.sin(angle) * 4.4;
      z[i] = site.z + Math.cos(angle) * 3;
      y[i] = riverLevel(riverLocal(x[i]!, z[i]!).s) + 4.8 + lift[i]! + Math.sin(angle * 2) * 0.4;
      yaw[i] = Math.atan2(4.4 * Math.cos(angle), -3 * Math.sin(angle));
    }
  }

  const senses: HabitatObservation = { intruding: 0, clear: 0, close: 0, audible: 0, deerPack: 9999, langurPack: 9999 };

  function observe(px: number, pz: number, pack: readonly { on: boolean; x: number; z: number }[]) {
    senses.intruding = senses.clear = senses.close = senses.audible = 0;

    for (const [i, site] of wildlifeSites.entries()) {
      const d = Math.hypot(x[i]! - px, z[i]! - pz);

      if ('retreat' in site) {
        if (d < 1.6) senses.intruding |= 1 << i;

        if (Math.hypot(homeX[i]! - px, homeZ[i]! - pz) > 7) senses.clear |= 1 << i;
      }

      if (d < site.wariness) senses.close |= 1 << i;

      if (d < 40) senses.audible |= 1 << i;

      if (site.species !== 'muntjac' && site.species !== 'langur') continue;
      let nearest = 9999;

      for (const dog of pack) if (dog.on) nearest = Math.min(nearest, Math.hypot(dog.x - x[i]!, dog.z - z[i]!));

      if (site.species === 'muntjac') senses.deerPack = nearest;
      else senses.langurPack = nearest;
    }

    return senses;
  }

  function pose(m: Model, time: number, px: number, pz: number, write: (row: number, value: Transform) => void) {
    for (let row = 0; row < pieces.length; row++) {
      const { i, joint, pivot, transform } = pieces[row]!;

      if (Math.abs(x[i]! - px) > 65 || Math.abs(z[i]! - pz) > 65) continue;
      const state = behaviour(m.wildlife, i), a = phase[i]! + time;
      let pitch = 0, roll = 0, turn = yaw[i]!;

      if (joint === 'strideA') pitch = gait[i]!;

      if (joint === 'strideB') pitch = -gait[i]!;

      if (joint === 'neck') {
        if (state === 'browse') pitch = 0.85 + 0.35 * Math.sin(a);

        if (state === 'sniff' || state === 'probe') pitch = 0.42 + 0.32 * Math.sin(a * 2.2);

        if (state === 'watch' || state === 'alert') turn += 0.42 * Math.sin(a * 1.2);

        if (state === 'roost') pitch = 0.24 + 0.06 * Math.sin(a);
      }

      if (joint === 'tail' && state !== 'freeze') turn += 0.12 * Math.sin(a * 1.6);

      if (joint === 'left' || joint === 'right') roll = (joint === 'left' ? -1 : 1) * (0.18 + 0.62 * Math.sin(a * 14));
      const s = Math.sin(yaw[i]!), c = Math.cos(yaw[i]!);
      const p = transform.position, q = transform.rotation;
      p[0] = x[i]! + c * pivot[0] + s * pivot[2];
      p[1] = y[i]! + pivot[1];
      p[2] = z[i]! - s * pivot[0] + c * pivot[2];
      // Yaw followed by local pitch (head) or roll (wing).
      const sy = Math.sin(turn / 2), cy = Math.cos(turn / 2);
      const sp = Math.sin(pitch / 2), sr = Math.sin(roll / 2), cw = Math.cos((pitch + roll) / 2);
      q[0] = cy * sp + sy * sr;
      q[1] = sy * cw;
      q[2] = cy * sr - sy * sp;
      q[3] = cy * cw;
      write(row, transform);
    }
  }

  function position(id: Species): V3 {
    const i = wildlifeSites.findIndex(site => site.species === id);

    return [x[i]!, y[i]!, z[i]!];
  }

  return { pieces, move, observe, pose, position,
    inspect(m: Model) { return wildlifeSites.map(({ species }, i) => ({ species, at: position(species), behaviour: behaviour(m.wildlife, i) })); } };
}
