// The houses of the town, five kinds as a Kerala village has them side by side:
//  - old: limewashed walls on a laterite plinth, a hipped clay-tile roof run out over a veranda
//    of wooden posts with a sloping wooden seat (charupady) between them;
//  - tharavad: the old family house, a high laterite plinth, a pillared porch with its own gable,
//    a wooden upper floor under a second, steeper roof with lattice gables, and a gatehouse
//    (padippura) in its wall;
//  - concrete: a newer flat-roofed house in a bright paint, sunshades over grilled windows, a
//    little tiled roof over the sit-out and a black water tank on the terrace;
//  - storey: two floors, a balcony, a sloped roof of Mangalore tiles with a gable to the front;
//  - hut: bare laterite blocks under a rusting tin roof.
// Each stands in its own swept yard behind a laterite wall, with a well, a clothesline, a tulsi
// pedestal or a cross by the door, firewood and coconut husks round the back. Up on the far
// hills, houses are only roofs and a lit window or two through the trees.

import { Builder, hex, type V3 } from '../../../render/geo.ts';
import { rng } from '../../../math/random.ts';
import type { Lamp } from '../temple.ts';
import { M } from '../../../content/world.ts';
import { SEASON } from '../../../content/interiors.ts';
import { heightAt, onRoad, pondQ } from '../../terrain.ts';
import { CHURCH, MOSQUE, type Plot, plotPoint, PLOTS, yardBounds } from '../town.ts';
import { buildChurch } from '../church.ts';
import { buildSchool } from '../school.ts';
import { buildMosque } from '../mosque.ts';
import { buildBungalow } from '../../trail/bungalow.ts';
import { buildRiver } from '../../trail/bridge.ts';
import { buildJungle } from '../../trail/jungle.ts';
import { buildTrailSites } from '../../trail/trail-sites.ts';
import { buildMachans } from '../../trail/machan.ts';
import { buildPaddy } from '../paddy.ts';
import { trailDistance } from '../../trail/trail.ts';
import { BRIGHT, BULB, CFL, type Ctx, type DoorLamp, H, OLD_WALLS, plotDice, type RoomRec, type Seat, SHUTTERS, type Steam, TRIM, TUBE_WINDOW, weathered, WINDOW, world } from './shared.ts';
import { gatePosts, yard, yardWall } from './yard.ts';
import { oldHouse } from './old.ts';
import { gatehouse, tharavad } from './tharavad.ts';
import { concrete } from './concrete.ts';
import { storey } from './storey.ts';
import { hut } from './hut.ts';
import { christmasStar, karthika } from './festival.ts';
import { lanePower, serviceWires, templeHorns } from './power.ts';

export type { RoomRec, Seat, DoorLamp } from './shared.ts';

/** Where the service wire from the pole is tied on a house, at its two front corners (local). */
function serviceHooks(p: Plot): [number, number, number][] {
  const { w, d } = p;
  const at = (x: number, y: number, z: number): [number, number, number][] => [[-x, y, z], [x, y, z]];

  if (p.kind === 'old') return at(w + 0.6, 2.72, d + 1.9 + 0.6);

  if (p.kind === 'concrete') return at(w + 0.3, 3.9, d + 0.5);

  if (p.kind === 'storey') return at(w + 0.6, 5.95, d + 0.6);

  if (p.kind === 'hut') return at(w, 2.8, d + 1.2);

  return [];
}

function plotHouse(b: Builder, r: () => number, p: Plot, lamps: Lamp[], tulsi: V3[], chimneys: V3[], steam: Steam[], seats: Seat[], hooks: V3[][], rooms: RoomRec[], doorLamps: DoorLamp[]) {
  // The floor sits just above the highest ground under the house
  let top = -Infinity;

  for (const lx of [-p.w, 0, p.w]) for (const lz of [-p.d, 0, p.d]) {
    const [x, z] = plotPoint(p, lx, lz);
    top = Math.max(top, heightAt(x, z));
  }

  // Plinths as people build them: a hut barely off the ground, an old house 0.45-0.8 m up on
  // laterite against the monsoon, newer concrete houses 0.3-0.6 m (dice from the plot, so the
  // rest of the village stays as it was)
  const h = Math.abs(Math.sin(p.x * 41.37 + p.z * 17.91) * 24634.6345) % 1;
  const F = top + (p.kind === 'hut' ? 0.2 : p.kind === 'old' ? 0.45 + h * 0.35 : p.kind === 'tharavad' ? 0.45 : 0.3 + h * 0.3);
  // Old houses keep their teak or jackwood bare and oiled; newer ones as often paint it
  const modernDoor = p.kind === 'concrete' || p.kind === 'storey';
  const door = weathered(modernDoor && r() < 0.4 ? { ...M.teak, color: hex(r() < 0.5 ? 0x6a3a20 : 0x3a2a22) } : M.teak, r, 0.8);
  const c: Ctx = { b, r, p, F, lamps, tulsi, chimneys, steam, seats, doorLamps, rooms, shutter: weathered(SHUTTERS[Math.floor(r() * SHUTTERS.length)]!, r), door, grille: Math.floor(plotDice(p, 9) * 5), flights: [] };
  const { hw, front, back } = yardBounds(p);
  b.with({ at: [p.x, F, p.z], yaw: p.yaw }, () => {
    if (p.kind === 'old') oldHouse(c);
    else if (p.kind === 'tharavad') tharavad(c);
    else if (p.kind === 'concrete') concrete(c);
    else if (p.kind === 'storey') storey(c);
    else hut(c);
    const modern = p.kind === 'concrete' || p.kind === 'storey';

    let wall: { gate: number; top: number } | null = null;

    if (p.kind !== 'hut' || r() < 0.4) {
      const gate = p.kind === 'tharavad' ? 3.2 : 2.6;
      // Compound walls 1.0-1.8 m: chest high on the old and poor, higher round the newer houses
      const wallTop = p.kind === 'tharavad' ? 1.6 : modern ? 1.3 + h * 0.5 : 1.0 + h * 0.5;
      yardWall(c, hw, front, back, gate, modern && r() < 0.7 ? weathered(BRIGHT[Math.floor(r() * BRIGHT.length)]!, r) : null, wallTop);

      if (p.kind === 'tharavad') gatehouse(c, front);
      else gatePosts(c, front, gate, modern, modern ? TRIM : M.laterite, wallTop);
      wall = { gate, top: wallTop };
    }

    yard(c, hw, front, back);

    if (p.lit && p.faith === 'hindu' && plotDice(p, 72) < SEASON.karthika.odds) karthika(c, hw, front, wall, !modern && p.kind !== 'tharavad');

    if (p.lit && p.faith === 'christian' && plotDice(p, 62) < SEASON.christmasStar.odds) christmasStar(c);
  });

  if (p.lit) hooks.push(serviceHooks(p).map(([x, y, z]) => world(c, x, y, z)));
}

/** A far house up on the hills: walls, a roof and a lit window, seen through the trees. */
function farHouse(b: Builder, r: () => number, at: V3, yaw: number, lit: boolean) {
  const W = 3.2 + r() * 1.2;
  const D = 2.6 + r() * 0.8;
  const modern = r() < 0.4;
  const wall = modern ? BRIGHT[Math.floor(r() * BRIGHT.length)]! : OLD_WALLS[Math.floor(r() * OLD_WALLS.length)]!;
  b.with({ at, yaw }, () => {
    b.box(M.laterite, [0, -0.6, 0.6], [W + 0.4, 1.1, D + 1.6], 'y-');
    b.box(wall, [0, 0.5 + 1.4, 0], [W, 1.4, D], 'y-');

    for (const s of [-1, 1]) b.seeded(r() * 0.45, () => b.box(lit && r() < 0.7 ? (r() < 0.4 ? TUBE_WINDOW : WINDOW) : M.dark, [s * W * 0.6, 0.5 + 1.45, D + 0.02], [0.45, 0.45, 0.03]));

    if (modern) {
      b.box(TRIM, [0, 3.35, 0], [W + 0.3, 0.08, D + 0.3]);
      b.box(wall, [0, 3.7, 0], [W + 0.25, 0.3, D + 0.25]);
      b.lathe(H.tank, [W * 0.5, 3.45, -D * 0.4], [[0, 0], [0.55, 0], [0.55, 1.0], [0, 1.1]], 8);
    } else {
      b.roof(r() < 0.5 ? M.tile : M.mtile, [0, 0, 0.8], [W + 0.7, D + 1.6 + 0.7], [W * 0.45, 0.12], 0.5 + 2.75, 0.5 + 4.9, { sag: 0.1, rows: 2 });
    }

    if (lit) b.blob(modern ? CFL : BULB, [0, 0.5 + 2.55, D + 1.1], [0.05, 0.07, 0.05], 6, 4);
  });
}

export function buildVillage() {
  const b = new Builder(true);
  const lamps: Lamp[] = [];
  const tulsi: V3[] = [];
  const chimneys: V3[] = [];
  const steam: Steam[] = [];
  const seats: Seat[] = [];
  const doorLamps: DoorLamp[] = [];
  const rooms: RoomRec[] = [];
  const r = rng(41);
  const homes: V3[] = [];

  const hooks: V3[][] = [];

  for (const p of PLOTS) {
    plotHouse(b, r, p, lamps, tulsi, chimneys, steam, seats, hooks, rooms, doorLamps);
    homes.push([p.x, heightAt(p.x, p.z), p.z]);
  }

  serviceWires(b, lanePower(b, lamps), hooks);
  templeHorns(b);

  const church = buildChurch(b);
  const mosque = buildMosque(b);
  const school = buildSchool(b);
  const bungalow = buildBungalow(b);
  buildRiver(b);
  const jungle = buildJungle(b);
  lamps.push(...jungle.lamps, ...buildMachans(b).lamps);
  buildTrailSites(b);
  lamps.push(...church.lamps, ...mosque.lamps, ...school.lamps, ...bungalow.lamps);
  lamps.push(...buildPaddy(b).lamps);

  // Far houses up on the hills, seen through the trees as a roof and a lit window
  for (let i = 0; i < 500 && homes.length < PLOTS.length + 40; i++) {
    const a = r() * Math.PI * 2;
    const d = 150 + r() * 200;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;

    if (onRoad(x, z, 10) || pondQ(x, z) < 1.4) continue;

    if (homes.some((h) => Math.hypot(h[0] - x, h[2] - z) < 25)) continue;

    // Not on the forest path, and none in the forest: only the bungalow is up there
    if (trailDistance(x, z, 60) < 60) continue;
    const at: V3 = [x, heightAt(x, z), z];
    farHouse(b, r, at, r() * Math.PI * 2, r() < 0.8);
    homes.push(at);
  }

  // Each room as a box in the world (centre x z, half sizes, the house's turn, floor and ceiling),
  // so the moonlit sky's light can be kept out of the rooms where walls and roof keep it out
  const indoors: number[] = [];

  for (const q of rooms) {
    const p = PLOTS[q.plot]!;
    const [x, z] = plotPoint(p, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2);
    indoors.push(+x.toFixed(2), +z.toFixed(2), +((q.x1 - q.x0) / 2).toFixed(2), +((q.z1 - q.z0) / 2).toFixed(2), +p.yaw.toFixed(4), +q.floor.toFixed(2), +(q.floor + 3.3).toFixed(2));
  }

  // The church's nave and aisles under one roof, and the mosque's prayer hall
  indoors.push(CHURCH.x, +(CHURCH.z - 3).toFixed(2), 7.6, 11, 0, +church.floor.toFixed(2), +(church.floor + 9).toFixed(2));
  {
    const c = Math.cos(MOSQUE.yaw), s = Math.sin(MOSQUE.yaw);
    indoors.push(+(MOSQUE.x - 1.5 * s).toFixed(2), +(MOSQUE.z - 1.5 * c).toFixed(2), 7, 6, +MOSQUE.yaw.toFixed(4), +mosque.floor.toFixed(2), +(mosque.floor + 7).toFixed(2));
  }

  // The school's five rooms under their one roof (the veranda stays under the sky)
  indoors.push(...school.indoors);

  return { model: b.model(), lamps, homes, tulsi, chimneys, steam, seats, doorLamps, rooms, indoors, worshipFloors: { church: church.floor, mosque: mosque.floor }, props: b.props, solids: b.solids };
}
