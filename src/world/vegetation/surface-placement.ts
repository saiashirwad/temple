import { excludedGround } from './exclusions.ts';
import VEGETATION from '../../content/vegetation.json';
import dressing from '../../content/surface-dressing.json';
import { authored, CELL } from '../authored-ground.ts';
import { COMPOUND } from '../../content/world.ts';
import { Builder, P, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { heightAt, onRoad, pondQ, riverCut, roadZ } from '../terrain.ts';
import { roadPoles, poleOffset } from '../town/street.ts';
import { inPaddy, inYard, onLane } from '../town/town.ts';
import { onBridge } from '../trail/bridge.ts';
import { inRiver } from '../trail/river.ts';
import { plantFree } from '../trail/jungle.ts';
import { trailAt, trailNear, TRAIL_LENGTH } from '../trail/trail.ts';
import { add, crs, len, nrm, sc, sub } from './foliage.ts';
import { inPlantingDensity, type plantAll, type Planted } from './planting.ts';
import { specimens, type Specimen } from './specimens.ts';

type Mesh = ReturnType<Builder['model']>['meshes'][number];

const masonry = new Set<number>([P.LATERITE, P.GRANITE, P.CONCRETE, P.PLASTER, P.PAINT, P.MARBLE, P.WATERSTONE, P.OUTCROP]);
const roof = new Set<number>([P.TILE, P.MTILE]);
const vertex = (mesh: Mesh, i: number): V3 => [mesh.positions[i * 3]!, mesh.positions[i * 3 + 1]!, mesh.positions[i * 3 + 2]!];
const cell = (x: number, z: number) => Math.floor(x) * 4099 + Math.floor(z);

/** Collect drip lines along the eaves and the exposed edges of stone copings.
 * Nearby joints below these edges receive more water than open, painted faces. */
function dripHeights(meshes: readonly Mesh[]) {
  const drips = new Map<number, number>();

  for (const mesh of meshes) {
    const patterns = mesh.extra!.pat!;

    for (let i = 0; i < mesh.indices.length; i += 3) {
      const ids = mesh.indices.subarray(i, i + 3);
      const id = ids[0]!, pat = Math.round(patterns[id]!);
      const tile = roof.has(pat);

      if (!tile && (!masonry.has(pat) || mesh.normals[id * 3 + 1]! < 0.96)) continue;

      for (let j = 0; j < 3; j++) {
        const from = ids[j]!, to = ids[(j + 1) % 3]!;

        if (tile && (mesh.uvs[from * 2 + 1]! > 0.02 || mesh.uvs[to * 2 + 1]! > 0.02)) continue;
        const a = vertex(mesh, from), b = vertex(mesh, to);
        const span = Math.hypot(a[0] - b[0], a[2] - b[2]);

        if (span < 0.5 || span > 40 || Math.abs(a[1] - b[1]) > 0.05) continue;

        for (let k = 0; k <= Math.ceil(span); k++) {
          const t = k / Math.ceil(span);
          const key = cell(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
          drips.set(key, Math.max(drips.get(key) ?? -Infinity, a[1]));
        }
      }
    }
  }

  return drips;
}

export function surfacePlanting(meshes: readonly Mesh[], options: Parameters<typeof plantAll>[3] & { excluded?: typeof excludedGround } = {}, ground = heightAt) {
  const { seed = VEGETATION.seed, density = VEGETATION.density, masks = authored.masks } = options;
  let r = rng(seed + 7525);
  const plants: Planted[] = [];

  const put = (list: Specimen[], at: V3, scale: number, yaw = r() * 2 * Math.PI) => {
    const specimen = list[Math.floor(r() * list.length)]!;

    // A positive brush fills unused host sites, while a negative brush thins
    // the same sites. Filtering after sampling keeps adjoining cells stable.
    const group = list === specimens.jointFerns || list === specimens.ferns ? 'ferns' : 'understory';
    const brush = masks[group][Math.floor(at[0] / CELL) + ',' + Math.floor(at[2] / CELL)] ?? 0;
    const occupied = brush < 0 ? 0.8 * (1 + brush) : 0.8 + brush * 0.2;

    if (list === specimens.cutBanks || inPlantingDensity(at, density * occupied)) plants.push({ specimen, at, scale, yaw, cover: false, stiff: list === specimens.cutBanks ? -1 : 11 });
  };

  const drip = dripHeights(meshes);

  for (const { px } of roadPoles) {
    const z = roadZ(px) + poleOffset;

    if (r() < 0.55) put(specimens.polePepper, [px, heightAt(px, z), z], 1.18 + r() * 0.2);
  }

  for (const mesh of meshes) {
    const patterns = mesh.extra!.pat!;

    for (let i = 0; i < mesh.indices.length; i += 3) {
      const ia = mesh.indices[i]!, ib = mesh.indices[i + 1]!, ic = mesh.indices[i + 2]!;
      const pat = Math.round(patterns[ia]!);
      const tile = roof.has(pat);

      if (!masonry.has(pat) && !tile) continue;
      const a = vertex(mesh, ia), ab = sub(vertex(mesh, ib), a), ac = sub(vertex(mesh, ic), a);
      const cross = crs(ab, ac);
      const area = len(cross) * 0.5;
      const normal = nrm(cross);

      // Some primitive generators wind both ways. Use the authored outward face.
      if (normal[0] * mesh.normals[ia * 3]! + normal[1] * mesh.normals[ia * 3 + 1]! + normal[2] * mesh.normals[ia * 3 + 2]! < 0) {
        for (let d = 0; d < 3; d++) normal[d] *= -1;
      }

      if (normal[1] < -0.18) continue;

      const age = pat === P.PAINT || pat === P.MARBLE ? 0.32 : pat === P.PLASTER || tile ? 0.56 : 1;
      const gateSteps = Math.abs(a[0]) <= 2 && Math.abs(a[2] - COMPOUND.z1) < 4.5 && pat === P.GRANITE;
      const pores = pat === P.OUTCROP ? 9 : gateSteps ? 16 : pat === P.LATERITE ? 2 : 1;
      const count = Math.floor(area * dressing.growthPerSquareMetre * age * pores + r());

      for (let k = 0; k < count; k++) {
        const u = Math.sqrt(r()), v = u * r();
        const p = add(a, add(sc(ab, u - v), sc(ac, v)));
        const [x, y, z] = p, h = y - heightAt(x, z);

        if (h < 0.025 || h > 12 || inRiver(x, z, 18) || onBridge(x, z, 7)) continue;

        if (tile && mesh.uvs[ia * 2 + 1]! * (1 - u) + mesh.uvs[ib * 2 + 1]! * (u - v) + mesh.uvs[ic * 2 + 1]! * v > 0.42) continue;
        const above = (drip.get(cell(x, z)) ?? -Infinity) - y;
        const wet = 0.34 + normal[2] * 0.16 + normal[1] * 0.15 + (above > 0 && above < 3 ? 0.31 : 0) + (h < 0.55 ? 0.2 : 0);

        if (r() > wet) continue;

        // The centre of the gateway and its stair treads are swept and walked.
        if (Math.abs(x) < 1.28 && Math.abs(z - COMPOUND.z1) < 5) continue;
        const yaw = Math.atan2(normal[0], normal[2]);
        const scale = (0.45 + r() * 0.68) * (tile ? 0.64 : 1);

        if (normal[1] > 0.45) {
          const choice = r();
          const list = choice < 0.63 ? specimens.spikeMoss : choice < 0.93 ? specimens.ferns : specimens.peepalShoots;
          put(list, p, list === specimens.ferns ? scale * 0.36 : scale);
        } else if (pat === P.OUTCROP || normal[1] > 0.13) {
          put(specimens.jointFerns, p, scale * 0.86, yaw);
        } else if (h < 0.55 && Math.max(Math.abs(ab[1]), Math.abs(ac[1])) > scale * 1.45 && r() < 0.38) {
          put(specimens.pothos, p, scale * 0.65, yaw);
        } else {
          put(r() < 0.34 ? specimens.jointFerns : specimens.wallRunners, p, Math.min(scale, h + 0.12), yaw);
        }
      }
    }
  }

  // Uphill verges expose short lenses of laterite. Sample across the trail:
  // a rise on the downhill side must never produce a freestanding wall.
  r = rng(seed + 3577);

  for (let s = 62; s < TRAIL_LENGTH - 25; s += 3.25) {
    const at = trailAt(s);

    for (const side of [-1, 1]) {
      const dx = side * Math.cos(at.heading), dz = -side * Math.sin(at.heading);
      const offset = 3.55 + r() * 0.65;
      const x = at.x + dx * offset, z = at.z + dz * offset;

      if (riverCut(x, z) > 0.1 || inRiver(x, z, 18) || !plantFree(x, z) || trailNear(x, z, 5).distance < 3) continue;
      const slope = (ground(x + dx, z + dz) - ground(x - dx, z - dz)) / 2;

      if (slope < 0.36 || r() > dressing.groundCoverDensity) continue;
      const y = ground(x, z);
      put(specimens.cutBanks, [x, y, z], 0.8 + r() * 0.36, Math.atan2(-dx, -dz));
      put(specimens.ferns, [x + dx * 0.45, ground(x + dx * 0.45, z + dz * 0.45), z + dz * 0.45], 0.39 + r() * 0.32);
    }
  }

  const groundClear = (x: number, z: number) => !(onRoad(x, z, 0.8) || onLane(x, z, 0.8) || inYard(x, z, 2) || inPaddy(x, z, 1) || pondQ(x, z) < 1.18 || inRiver(x, z, 18) || trailNear(x, z, 4).distance < 2.4);

  for (let i = 0; i < 3800; i++) {
    const x = r() * 280 - 140, z = r() * 210 - 148;

    if (r() > dressing.groundCoverDensity || Math.abs(x) < COMPOUND.x + 1 && z > COMPOUND.z0 - 1 && z < COMPOUND.z1 + 2) continue;

    if (!groundClear(x, z)) continue;
    const size = 0.55 + r() * 0.65;
    put(r() < 0.84 ? specimens.spikeMoss : specimens.peepalShoots, [x, ground(x, z) - 0.012, z], size);
    const seep = ground(x + 2, z) + ground(x - 2, z) + ground(x, z + 2) + ground(x, z - 2) - 4 * ground(x, z);
    const shoots = seep > 0 ? 6 : 2;

    for (let k = 0; k < shoots; k++) {
      const px = x + (r() - 0.5) * 2.2, pz = z + (r() - 0.5) * 2.2;

      if (groundClear(px, pz)) put(specimens.pennywort, [px, ground(px, pz), pz], size * (0.86 + r() * 0.65));
    }
  }

  const excluded = options.excluded ?? excludedGround;

  return plants.filter(p => !excluded(p.at[0], p.at[2]));
}
