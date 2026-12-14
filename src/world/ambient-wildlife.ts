// Seeded sites, habitat observations and poses for ambient animals.
import { ROW_WORDS, type Placements } from './layout.ts';
import { langurScanRate, wildlifeSites, type Species } from '../content/ambient-wildlife.ts';
import { GROUND } from '../content/world.ts';
import { rng } from '../math/random.ts';
import type { V3 } from '../render/geo.ts';
import { behaviour, type HabitatObservation, type WildlifeBehaviour } from '../sim/ambient-wildlife.ts';
import type { Dholes } from '../sim/dholes.ts';
import type { Model } from '../sim/model.ts';
import { ambientPace } from '../content/ambient-skins.ts';
import { heightAt } from './terrain.ts';
import { riverLevel, riverLocal } from './trail/river.ts';

export type AmbientPose = {
  position: V3; rotation: [number, number, number, number]; near: boolean; clip: Exclude<WildlifeBehaviour, 'away' | 'scan'>; rate: number;
};

export function createAmbientWorld(seed: number, { rows: planted, trunks, radii }: Pick<Placements, 'trunks' | 'radii' | 'rows'>) {
  const random = rng(seed + 301);
  const n = wildlifeSites.length;
  const column = () => new Float64Array(n);
  const x = column(), y = column(), z = column(), yaw = column(), phase = column(), lift = column();

  wildlifeSites.forEach((site, i) => {
    x[i] = site.x + (random() - 0.5) * 0.35;
    z[i] = site.z + (random() - 0.5) * 0.2;
    y[i] = heightAt(x[i]!, z[i]!);
    yaw[i] = site.yaw + random() * 0.24;
    phase[i] = random() * Math.PI * 2;

    if (site.species === 'owlet') y[i] = GROUND + 0.55;

    if (site.species === 'langur') {
      let nearest = Infinity;

      for (let j = 0; j < trunks.length; j++) {
        const r = trunks[j] * ROW_WORDS;
        const d = Math.hypot(site.x - planted[r], site.z - planted[r + 2]);

        if (d >= nearest || radii[j] < 0.13) continue;
        nearest = d;
        x[i] = planted[r] + radii[j] * planted[r + 3];
        z[i] = planted[r + 2];
        y[i] = planted[r + 1] + 3.1 * planted[r + 3];
      }
    }
  });

  const homeX = x.slice(), homeZ = z.slice(), offset = column(), speed = column();

  function move(m: Model, dt: number) {
    for (const [i, site] of wildlifeSites.entries()) {
      if ('retreat' in site) {
        const withdrawing = behaviour(m, i) === 'withdraw';
        const goal = withdrawing ? 1 : 0;
        const delta = Math.sign(goal - offset[i]!) * Math.min(Math.abs(goal - offset[i]!), dt * (withdrawing ? 0.56 : 0.2));
        speed[i] = 0;

        if (!delta) continue;
        const [dx, dz] = site.retreat;
        offset[i] += delta;
        x[i] = homeX[i]! + dx * offset[i]!;
        z[i] = homeZ[i]! + dz * offset[i]!;
        y[i] = heightAt(x[i]!, z[i]!);
        const heading = Math.atan2(dx * delta, dz * delta);
        yaw[i] += Math.atan2(Math.sin(heading - yaw[i]!), Math.cos(heading - yaw[i]!)) * Math.min(1, dt * 12);
        speed[i] = Math.hypot(dx, dz) * Math.abs(delta) / dt;
        continue;
      }

      if (site.species !== 'flying-fox') continue;
      const angle = phase[i]! + m.tick * 0.016;
      lift[i] += ((behaviour(m, i) === 'climb' ? 2.5 : 0) - lift[i]!) * Math.min(1, dt * 1.4);
      x[i] = site.x + Math.sin(angle) * 4.4;
      z[i] = site.z + Math.cos(angle) * 3;
      y[i] = riverLevel(riverLocal(x[i]!, z[i]!).s) + 4.8 + lift[i]! + Math.sin(angle * 2) * 0.4;
      yaw[i] = Math.atan2(4.4 * Math.cos(angle), -3 * Math.sin(angle));
    }
  }

  const senses: HabitatObservation = { intruding: 0, clear: 0, close: 0, audible: 0, deerPack: 9999, langurPack: 9999 };

  function observe(px: number, pz: number, pack: Dholes, shown: number) {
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

      for (let dog = 0; dog < shown; dog++) nearest = Math.min(nearest, Math.hypot(pack.x[dog]! - x[i]!, pack.z[dog]! - z[i]!));

      if (site.species === 'muntjac') senses.deerPack = nearest;
      else senses.langurPack = nearest;
    }

    return senses;
  }

  const visible = (state: WildlifeBehaviour, i: number, px: number, pz: number) =>
    state !== 'away' && Math.abs(x[i]! - px) <= 65 && Math.abs(z[i]! - pz) <= 65;

  const near = (m: Model, i: number, px: number, pz: number) => visible(behaviour(m, i), i, px, pz);

  const rows = wildlifeSites.map(({ routine }): AmbientPose => ({
    position: [0, 0, 0], rotation: [0, 0, 0, 1], clip: routine, rate: 1, near: false,
  }));

  function pose(m: Model, i: number, px: number, pz: number) {
    const row = rows[i]!, { species } = wildlifeSites[i]!;
    const state = behaviour(m, i);
    row.near = visible(state, i, px, pz);

    if (state === 'away') return row;
    row.position[0] = x[i]!;
    row.position[1] = y[i]!;
    row.position[2] = z[i]!;
    row.rotation[1] = Math.sin(yaw[i]! / 2);
    row.rotation[3] = Math.cos(yaw[i]! / 2);
    row.clip = state === 'withdraw' ? 'freeze' : state === 'scan' ? 'alert' : state;
    row.rate = state === 'scan' ? langurScanRate : 1;

    if (speed[i]! > 0 && (species === 'muntjac' || species === 'civet')) {
      row.clip = 'withdraw';
      row.rate = speed[i]! / ambientPace[species];
    }

    return row;
  }

  function position(id: Species): V3 {
    const i = wildlifeSites.findIndex(site => site.species === id);

    return [x[i]!, y[i]!, z[i]!];
  }

  return { phase, near, move, observe, pose, position,
    inspect(m: Model) { return wildlifeSites.map(({ species }, i) => ({ species, at: position(species), behaviour: behaviour(m, i) })); } };
}
