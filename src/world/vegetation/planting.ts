// Where everything grows. Near the temple every tree and plant is a full mesh; beyond NEAR the
// woods go on as cards (impostors) over the hills to the horizon. Coconut palms lean out over
// the road and the pond, areca stands in groves, flowering bushes line the compound wall, grass
// pushes up between the slabs.
//
// Town and near woods: coconut, areca, mango, a few jack, tamarind, cashew, teak, gulmohar
// (some over the road), ezhilampala, peepal, drumstick and papaya by the kitchens, banana, and
// hedges of shoe-flower, croton and chethi. The serpent grove: wild fig, ezhilampala, irul,
// maruthu, peepal. The forest: teak, irul, silk cotton, rubber gone wild and cashew lower down,
// maruthu, wild fig, ezhilampala, wild mango and the odd jack higher up, bamboo by the lower path;
// under them ferns, lantana and communist pacha on the open edges, wild ginger and turmeric,
// cane. By the river and the brooks: screwpine, wild plantain, cane.

import { plantingExclusion } from './exclusions.ts';
import { hillMix, jungle } from '../../content/jungle.ts';
import { densityCandidates, keepPlacement, masks as authoredMasks } from './density-mask.ts';
import type { V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { heightAt, onRoad, pondQ, riverCut, roadZ } from '../terrain.ts';
import { inRiver, RIVER, riverLevel, riverPoint, WATER_HALF } from '../trail/river.ts';
import { bankPlanting, bedrockShelves, bigBoulders, bridgeBamboo, crossingBars, riversideTrees } from '../../content/river.ts';
import { riversideTreeAt } from '../trail/river-stones.ts';
import { SPOTS } from '../../content/viewpoints.ts';
import { BUND_PALMS, fieldToWorld } from '../../content/paddy.ts';
import { BRIDGE, onBridge } from '../trail/bridge.ts';
import { BROOK_HALF, BROOKS, GLADE, VIEWS, plantFree as trailPlantFree, treeFree as trailTreeFree } from '../trail/jungle.ts';
import { siteFree } from '../trail/trail-sites.ts';
import { BALIKKAL, BANYAN, banyanPlanting, CLOISTER, COMPOUND, GANAPATHI, GROUND, KOOTH, POND, ROAD, TOUR } from '../../content/world.ts';
import { kavuOpen, kavuPoint, kavuRadius, OUTER, SERPENT_GROVE, TULSI } from '../town/grounds.ts';
import { KAVU_FLOOR } from '../../content/grove.ts';
import { CLEARING, TRAIL_LENGTH, trailAt as trailAtLocal, trailNear, trailWidth } from '../trail/trail.ts';
import { specimens, type Specimen } from './specimens.ts';
import { homesteadRows, plantSpread } from '../../content/plants.ts';
import dressing from '../../content/surface-dressing.json';
import VEGETATION from '../../content/vegetation.json';
import { inCompound, GROVES, groveAt, groveTrees, inPaddy, inYard, onLane, PADDY, PLOTS, plotPoint } from '../town/town.ts';

/** The kinds of tree that go on as cards in the distance, each with its own atlas. */
export type FarKind = 'palm' | 'broad' | 'areca' | 'rubber';

export interface Planted {
  specimen: Specimen;
  at: V3;
  yaw: number;
  scale: number;
  stiff: number;
  /** Low surface dressing cannot conceal the player. */
  cover?: false;
  /** A colour multiplier near white, so no two trees of a kind are quite the same shade. */
  tint?: V3;
}

/** A far tree: a card of its kind's atlas from afar, `specimen` (or the kind's own) up close. */
export interface FarTree {
  kind: FarKind;
  /** Width multiplier at the last LOD. Zero hands the crown to its neighbour. */
  canopyWidth?: number;
  at: V3;
  yaw: number;
  scale: number;
  specimen?: Specimen;
  tint?: V3;
}

/** A shade near white: brighter or darker, a little warmer (yellower) or cooler (bluer). */
const tintOf = (t: () => number, k = 1): V3 => {
  const v = 1 + (t() - 0.5) * 0.26 * k;
  const h = (t() - 0.5) * 0.14 * k;

  return [v * (1 + h * 0.8), v * (1 + h * 0.25), v * (1 - h * 1.4)];
};

/** Full meshes inside this distance of the temple, cards beyond it. */
export const NEAR = 62;
const FAR = 430;

class Spacing {
  private maxRadius = 0;
  private cells = new Map<number, [number, number, number][]>();
  private key = (i: number, j: number) => i * 100003 + j;
  constructor(private size: number) {}
  ok(x: number, z: number, r: number) {
    const reach = Math.max(r, this.maxRadius);
    const i1 = Math.floor((x + reach) / this.size);
    const j1 = Math.floor((z + reach) / this.size);

    for (let i = Math.floor((x - reach) / this.size); i <= i1; i++) {
      for (let j = Math.floor((z - reach) / this.size); j <= j1; j++) {
        const list = this.cells.get(this.key(i, j));

        if (!list) continue;

        for (let k = 0; k < list.length; k++) {
          const p = list[k]!;
          const dx = p[0] - x;
          const dz = p[1] - z;
          const m = p[2] > r ? p[2] : r;

          if (dx * dx + dz * dz < m * m) return false;
        }
      }
    }

    return true;
  }
  put(x: number, z: number, r: number) {
    this.maxRadius = Math.max(this.maxRadius, r);
    const k = this.key(Math.floor(x / this.size), Math.floor(z / this.size));
    const list = this.cells.get(k) ?? [];
    list.push([x, z, r]);
    this.cells.set(k, list);
  }
}

export const tourDistance = (x: number, z: number) => {
  let best = Infinity;

  for (let i = 0; i < TOUR.length; i++) {
    const [ax, az] = TOUR[i]!;
    const [bx, bz] = TOUR[(i + 1) % TOUR.length]!;
    const vx = bx - ax;
    const vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(ax + vx * t - x, az + vz * t - z));
  }

  return best;
};

/** Trees and plants also leave the places beside the path (trail-sites.ts) to be seen. */
const treeFree = (x: number, z: number) => trailTreeFree(x, z) && siteFree(x, z);
const plantFree = (x: number, z: number, margin = 0, low = false) => trailPlantFree(x, z, margin, low) && siteFree(x, z, 0, true);

const inShops = (x: number, z: number) => x > -20 && x < 12 && z > ROAD.z + ROAD.half && z < ROAD.z + ROAD.half + 11;

/** Deterministic thinning used by production placement and its distribution workbench. */
export function inPlantingDensity(at: readonly number[], density: number) {
  const n = Math.sin(at[0]! * 12.9898 + at[2]! * 78.233) * 43758.5453;

  return n - Math.floor(n) < Math.max(0, Math.min(1, density));
}

export function plantAll(homes: V3[], gaps: V3[], tulsiSpots: V3[] = [], options: { seed?: number; density?: number; masks?: typeof authoredMasks } = {}) {
  const excluded = plantingExclusion(homes);
  const masks = options.masks ?? authoredMasks;
  const seed = options.seed ?? VEGETATION.seed;
  const r = rng(seed);
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]!;

  const { palms, arecas, mangos, jacks, banyans, rubbers, tufts, ferns, chethi, hibiscus, jasmine,
    crotons, bananas, tulsis, teaks, rosewoods, saplings, logs, laurels, iruls, figs, peepals, silks, alstonias, cashews,
    tamarinds, gulmohars, drumsticks, papayas, screwpines, lantanas, chromolaenas, gingers, rattans, bamboos, snags, venteaks, grewias } = specimens;

  /** A tree for a yard or the near woods by weight: mostly mango, jack kept rare. */
  const yardTrees = [
    { w: 0.4, list: mangos, room: 5, stiff: 3 },
    { w: 0.09, list: jacks, room: 5, stiff: 3 },
    { w: 0.1, list: tamarinds, room: 6, stiff: 4 },
    { w: 0.1, list: cashews, room: 5, stiff: 3 },
    { w: 0.12, list: teaks, room: 4.5, stiff: 2.5 },
    { w: 0.08, list: gulmohars, room: 6, stiff: 3 },
    { w: 0.05, list: alstonias, room: 4.5, stiff: 3 },
    { w: 0.06, list: peepals, room: 6, stiff: 4 },
  ];

  const yardTree = (q: number) => {
    let acc = 0;

    for (const t of yardTrees) if (q < (acc += t.w)) return t;

    return yardTrees[0]!;
  };

  const trees: Planted[] = [];
  const plants: Planted[] = [];
  /** Far trees: a card of their kind's atlas from afar, `specimen` (or the kind's own) up close. */
  const far: FarTree[] = [];
  const spacing = new Spacing(6);
  const understory = new Spacing(2);
  const understoryRandom = rng(seed + 379);
  const variety = (list: Specimen[]) => list[Math.floor(understoryRandom() * list.length)]!;

  const blocked = (x: number, z: number, m: number) =>
    onRoad(x, z, m * 0.5 + 0.8) ||
    pondQ(x, z) < 1.08 ||
    inShops(x, z) ||
    Math.hypot(x - BANYAN[0], z - BANYAN[2]) < 6 + m ||
    homes.some(h => (h[0] - x) ** 2 + (h[2] - z) ** 2 < (7 + m) ** 2) ||
    onLane(x, z, m * 0.5 + 0.6) ||
    inPaddy(x, z, -1) ||
    groveAt(x, z, 1) !== null ||
    inKavu(x, z, 0.6 + m) ||
    (Math.abs(x) < 2.4 && z > COMPOUND.z1 && z < ROAD.z);

  /** Inside the serpent grove's wall (and `m` beyond it), where nothing of the yards is planted. */
  const inKavu = (x: number, z: number, m: number) => {
    const d = Math.hypot(x - SERPENT_GROVE[0], z - SERPENT_GROVE[2]);

    return d < 9 + m && d < kavuRadius(Math.atan2(z - SERPENT_GROVE[2], x - SERPENT_GROVE[0])) + m;
  };

  /** Trees stand clear of the river's ravine and its bridge; small plants only stay out of the water. */
  const ravine = (x: number, z: number) => riverCut(x, z) > 0.5 || inRiver(x, z, 1.5) || onBridge(x, z, 4.0) || !treeFree(x, z);
  const wet = (x: number, z: number, low = false) => inRiver(x, z, 0.4) || onBridge(x, z, 0.4) || !plantFree(x, z, 0.9, low);

  const tree = (specimen: Specimen, x: number, z: number, scale: number, stiff: number, room: number, yaw = r() * Math.PI * 2) => {
    if (!spacing.ok(x, z, room) || trailNear(x, z, 6).distance < 3 || ravine(x, z)) return false;
    spacing.put(x, z, room);
    trees.push({ specimen, at: [x, heightAt(x, z) - 0.05, z], yaw, scale, stiff });

    return true;
  };

  const plant = (specimen: Specimen, x: number, z: number, scale: number, stiff = 0.3, y?: number, clearance?: number) => {
    // Nothing grows on the worn path itself
    if (trailNear(x, z, 4).distance < 1.55 || wet(x, z, specimen.species === 'fern' || specimen.species === 'litter')) return false;
    let yaw = r() * Math.PI * 2;

    if (specimen.species === 'fallen-log') {
      // Lie along the contour. Reject a convex shoulder or a bend of the trail
      // that would leave the far end floating or obstruct the tread.
      const dx = heightAt(x + 0.5, z) - heightAt(x - 0.5, z);
      const dz = heightAt(x, z + 0.5) - heightAt(x, z - 0.5);
      yaw = Math.atan2(dz, -dx) + (yaw < Math.PI ? 0 : Math.PI);

      for (let step = 1; step <= 6 * scale; step++) {
        const ex = x + Math.sin(yaw) * step, ez = z + Math.cos(yaw) * step;

        if (excluded(ex, ez) || Math.abs(heightAt(ex, ez) - heightAt(x, z)) > 0.26 || trailNear(ex, ez, 5).distance < 2.8) return false;
      }
    }

    const room = clearance ?? scale * plantSpread(specimen.species);

    if (!understory.ok(x, z, room)) return false;
    understory.put(x, z, room);
    plants.push({ specimen, at: [x, y ?? heightAt(x, z) - 0.02, z], yaw, scale, stiff: specimen.species === 'litter' ? -1 : stiff });

    return true;
  };

  // A planted banana is a mat: the fruiting stem, and one to three suckers of the next
  // crops round its foot, a half to two-thirds its height. A seed of their own.
  const suckers = rng(seed + 4421);

  const bananaMat = (specimen: Specimen, x: number, z: number, scale: number, clearance?: number) => {
    if (!plant(specimen, x, z, scale, 0.5, undefined, clearance)) return;

    for (let k = 1 + Math.floor(suckers() * 3); k > 0; k--) {
      const a = suckers() * Math.PI * 2, d = (0.45 + suckers() * 0.4) * scale;
      const sx = x + Math.cos(a) * d, sz = z + Math.sin(a) * d;
      const sucker = bananas[Math.floor(suckers() * bananas.length)]!;
      const size = scale * (0.4 + suckers() * 0.3);

      if (onRoad(sx, sz, 0.5) || trailNear(sx, sz, 4).distance < 1.55 || wet(sx, sz)) continue;
      plants.push({ specimen: sucker, at: [sx, heightAt(sx, sz) - 0.02, sz], yaw: suckers() * Math.PI * 2, scale: size, stiff: 0.5 });
    }
  };

  // Planted rows: each stem a step along the row with a hand's width of wander off the line,
  // and now and then a gap where one died or was cut. A seed of their own.
  const rowRandom = rng(seed + 6173);

  const plantRow = (kind: keyof typeof homesteadRows, x: number, z: number, along: number, put: (x: number, z: number, i: number) => void, count?: number) => {
    const { spacing: step, jitter, count: [least, most] } = homesteadRows[kind];
    const n = count ?? least + Math.floor(rowRandom() * (most - least + 1));
    const ax = Math.cos(along), az = Math.sin(along);

    for (let i = 0, t = 0; i < n; i++, t += step + (rowRandom() - 0.5) * jitter) {
      const off = (rowRandom() - 0.5) * 0.3;

      if (i > 0 && rowRandom() < 0.1) continue;
      put(x + ax * t - az * off, z + az * t + ax * off, i);
    }
  };

  const rowPick = <T,>(list: T[]) => list[Math.floor(rowRandom() * list.length)]!;

  /** A short row of areca, pepper trained up some of the stems. */
  const arecaRow = (x: number, z: number, along: number, count?: number) => plantRow('areca', x, z, along, (ax, az) => {
    if (blocked(ax, az, 0) || inCompound(ax, az, 2) || tourDistance(ax, az) < 2.5) return;

    if (tree(rowPick(arecas), ax, az, 0.88 + rowRandom() * 0.24, 0.8, 2.4, rowRandom() * Math.PI * 2) && understoryRandom() < 0.35) {
      plants.push({ specimen: specimens.polePepper[0]!, at: [ax, heightAt(ax, az) - 0.02, az], yaw: understoryRandom() * Math.PI * 2, scale: 0.95 + understoryRandom() * 0.2, stiff: 8 });
    }
  }, count);

  /** A short row of banana mats, all of one kind as a family plants them. */
  const bananaRow = (x: number, z: number, along: number, okAt: (x: number, z: number) => boolean, count?: number) => {
    const kind = rowPick(bananas);

    plantRow('banana', x, z, along, (bx, bz) => {
      if (okAt(bx, bz)) bananaMat(rowRandom() < 0.8 ? kind : rowPick(bananas), bx, bz, 0.88 + rowRandom() * 0.17, homesteadRows.banana.room);
    }, count);
  };

  trees.push({ specimen: banyans[0], at: BANYAN, ...banyanPlanting, stiff: 6 });
  spacing.put(BANYAN[0], BANYAN[2], 9);

  // ---- inside the compound: a few palms and a flowering tree in the corners
  tree(palms[2]!, -13.2, -15.2, 1, 1, 3, 2.4);
  tree(palms[4]!, 13.4, 15.0, 1, 1, 3, -2.4);
  tree(palms[1]!, -13.5, 6.5, 0.95, 1, 3, -1.6);
  tree(mangos[0]!, 12.8, -3.5, 0.75, 3, 4);
  plant(variety(tulsis), TULSI[0], TULSI[2], 1, 0.4, GROUND + 0.93);
  // Chethi and jasmine along the inside of the wall
  const wallIn = COMPOUND.x - 0.9;

  for (let z = COMPOUND.z0 + 1.2; z < COMPOUND.z1 - 1; z += 1.6 + r() * 1.6) {
    for (const s of [-1, 1]) if (r() < 0.75) plant(r() < 0.7 ? pick(chethi) : variety(jasmine), s * wallIn, z, 0.8 + r() * 0.4);
  }

  for (let x = -COMPOUND.x + 1.5; x < COMPOUND.x - 1.5; x += 1.6 + r() * 1.6) {
    if (Math.abs(x - 12.9) < 1.6) continue;

    if (r() < 0.7) plant(pick(chethi), x, COMPOUND.z0 + 0.9, 0.8 + r() * 0.4);

    if (Math.abs(x) > 4.8 && r() < 0.7) plant(pick(chethi), x, COMPOUND.z1 - 0.9, 0.8 + r() * 0.4);
  }

  // Grass in the slab gaps and in tufts over the sand, thicker by the walls
  for (const g of gaps) plant(pick(tufts), g[0], g[2], 0.5 + r() * 0.4, 0.2, GROUND);

  for (let i = 0; i < 900; i++) {
    const x = (r() * 2 - 1) * (COMPOUND.x - 0.3);
    const z = COMPOUND.z0 + 0.3 + r() * (COMPOUND.z1 - COMPOUND.z0 - 0.6);
    const edge = Math.min(COMPOUND.x - Math.abs(x), z - COMPOUND.z0, COMPOUND.z1 - z);

    if (r() > 0.25 + 0.75 * Math.exp(-edge * 0.8)) continue;

    if (Math.abs(x) < CLOISTER.x + 0.3 && z > CLOISTER.z0 - 0.3 && z < CLOISTER.z1 + 0.3) continue;

    if (Math.abs(x) < 4.5 && z > COMPOUND.z1 - 3.2) continue;

    if (Math.abs(Math.abs(x) - OUTER.x) < 0.9 || Math.abs(z - OUTER.z0) < 0.9 || Math.abs(z - OUTER.z1) < 0.9) continue;

    if (Math.abs(x) < 2.5 && z > 5 && z < 13) continue;

    if (x > KOOTH[0] - 3.3 && x < KOOTH[0] + 3.4 && Math.abs(z - KOOTH[2]) < 3.9) continue;

    if (Math.abs(x - GANAPATHI[0]) < 1.4 && Math.abs(z - GANAPATHI[2]) < 1.6) continue;

    if (Math.abs(x) < 2.1 && Math.abs(z - BALIKKAL[2]) < 2.1) continue;
    plant(pick(tufts), x, z, 0.4 + r() * 0.5, 0.2, GROUND);
  }

  // Inside the cloister's courtyard, a little grass at the foot of the walls
  for (let i = 0; i < 60; i++) {
    const s = r() < 0.5 ? -1 : 1;
    plant(pick(tufts), s * (CLOISTER.x - CLOISTER.depth - 0.25), -6 + r() * 9, 0.35 + r() * 0.3, 0.2, GROUND);
  }

  // ---- the serpent grove: a dark knot of old trees round the naga stones, inside its wall
  const kavuTrees: Planted[] = [];

  const groveTree = (specimen: Specimen, x: number, z: number, scale: number, room: number, yaw?: number) => {
    if (tree(specimen, x, z, scale, 3, room, yaw)) kavuTrees.push(trees.at(-1)!);
  };

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    // Never felled: the big ones are as old as the tharavad, crowns meeting overhead
    const d = Math.min(4 + r() * 3, kavuRadius(a) - 1.2);
    // A sacred grove is a scrap of the old forest: wild figs, ezhilampala, irul, maruthu
    const grove = [figs, alstonias, iruls, mangos, laurels, alstonias, peepals, iruls, figs][i]!;
    groveTree(pick(grove), SERPENT_GROVE[0] + Math.cos(a) * d, SERPENT_GROVE[2] + Math.sin(a) * d, 1.0 + r() * 0.4, 3.2);
  }

  for (let i = 0; i < 40; i++) {
    const a = r() * 6.3;
    const d = Math.min(2.5 + r() * 7, kavuRadius(a) - 0.4);
    const k = r();
    plant(k < 0.45 ? pick(ferns) : k < 0.75 ? pick(chethi) : pick(gingers), SERPENT_GROVE[0] + Math.cos(a) * d, SERPENT_GROVE[2] + Math.sin(a) * d, 0.8 + r() * 0.6);
  }

  // Younger trees of the same old kinds crowding between them, the thick shrub layer of a grove
  // no one cuts, climbers slung between the crowns and the litter of years. Its own stream, so
  // nothing outside the grove moves.
  {
    const kavu = rng(seed + 2207);
    const pickK = <T,>(list: T[]) => list[Math.floor(kavu() * list.length)]!;

    const inside = (k: number): [number, number] | null => {
      const a = kavu() * Math.PI * 2;
      const [x, z] = kavuPoint(a, k);

      return kavuOpen(x, z, 0.5) ? null : [x, z];
    };

    const young = [figs, iruls, laurels, alstonias, saplings, saplings, figs, peepals, laurels, iruls];

    // They come up under the old crowns, closer than the open-ground spacing allows, so are set
    // by hand: clear of the old trunks and of each other
    for (let i = 0, tries = 0; i < KAVU_FLOOR.trees && tries < 60; tries++) {
      const at = inside(0.3 + kavu() * 0.6);
      const scale = 0.6 + kavu() * 0.45;

      if (!at || kavuTrees.some(t => Math.hypot(t.at[0] - at[0], t.at[2] - at[1]) < (t.scale > 0.95 ? 2.4 : 1.7))) continue;
      const specimen = pickK(young[i % young.length]!);
      trees.push({ specimen, at: [at[0], heightAt(at[0], at[1]) - 0.05, at[1]], yaw: kavu() * Math.PI * 2, scale, stiff: 3 });
      kavuTrees.push(trees.at(-1)!);
      i++;
    }

    // Ferns, chethi and wild ginger, a screwpine by the wall (folk say its scent draws snakes)
    for (let i = 0; i < KAVU_FLOOR.plants; i++) {
      const at = inside(0.3 + Math.sqrt(kavu()) * 0.65);
      const k = kavu();
      const specimen = i === 0 ? pickK(screwpines) : k < 0.5 ? pickK(ferns) : k < 0.72 ? pickK(chethi) : k < 0.9 ? pickK(gingers) : pickK(saplings);

      if (at && !wet(at[0], at[1])) plants.push({ specimen, at: [at[0], heightAt(at[0], at[1]) - 0.02, at[1]], yaw: kavu() * Math.PI * 2, scale: (specimen.species === 'sapling' ? 0.4 : 0.8) + kavu() * 0.55, stiff: 0.3 });
    }

    for (let i = 0; i < KAVU_FLOOR.litter; i++) {
      const a = kavu() * Math.PI * 2;
      const [x, z] = kavuPoint(a, Math.sqrt(kavu()) * 0.92);
      plants.push({ specimen: pickK(specimens.litter), at: [x, heightAt(x, z) - 0.018, z], yaw: kavu() * 6.28, scale: 0.7 + kavu() * 0.45, stiff: -1, cover: false });
    }

    // Lianas from crown to crown between the nearest pairs of the old trees
    const slung = new Set<Planted>();

    for (let i = 0; i < KAVU_FLOOR.lianas; i++) {
      let best: [Planted, Planted, number] | null = null;

      for (const p of kavuTrees) {
        for (const q of kavuTrees) {
          if (p === q || slung.has(p) || p.scale < 0.95) continue;
          const span = Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]);

          if (span > 3 && span < 8.5 && (!best || span < best[2])) best = [p, q, span];
        }
      }

      if (!best) break;
      const [p, q, span] = best;
      slung.add(p);
      plants.push({ cover: false, specimen: pickK(specimens.lianas), at: [p.at[0], Math.max(p.at[1], q.at[1]) + 3.4 + p.scale * 0.6, p.at[2]], yaw: Math.atan2(q.at[0] - p.at[0], q.at[2] - p.at[2]), scale: span / 6, stiff: 30 });
    }
  }

  // ---- coconut palms round the pond, leaning out over the water
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.15;
    const x = POND.x + Math.cos(a) * POND.r * (1.2 + r() * 0.35);
    const z = POND.z + Math.sin(a) * POND.r * (1.2 + r() * 0.35);

    if (blocked(x, z, 0) || inCompound(x, z, 2) || tourDistance(x, z) < 1.6) continue;
    tree(pick(palms), x, z, 0.85 + r() * 0.35, 1, 3, Math.atan2(POND.x - x, POND.z - z) + (r() - 0.5) * 0.6);
  }

  // ---- palms along the road, leaning over it
  for (let x = -NEAR; x < NEAR; x += 4 + r() * 6) {
    for (const s of [-1, 1]) {
      const z = roadZ(x) + s * (ROAD.half + 1.6 + r() * 3);

      if (blocked(x, z, -1.5) || inCompound(x, z, 1.5) || tourDistance(x, z) < 1.6) continue;

      // Now and then a gulmohar spreading over the road instead, as they're planted along it
      if (r() < 0.22 && tree(pick(gulmohars), x, z + s * 1.5, 0.85 + r() * 0.3, 3, 3.2)) continue;
      tree(pick(palms), x, z, 0.9 + r() * 0.3, 1, 3, Math.atan2(0, -s) + (r() - 0.5) * 0.9);
    }
  }

  // ---- the rest of the near woods, and the undergrowth beneath
  for (let i = 0; i < 5000; i++) {
    const x = (r() * 2 - 1) * NEAR;
    const z = (r() * 2 - 1) * NEAR;
    const d = Math.hypot(x, z);

    if (d > NEAR || inCompound(x, z, 2.5) || blocked(x, z, 0.5) || tourDistance(x, z) < 2.5) continue;
    const p = r();

    // Areca goes in as a row of a few stems, not one by one; the share it had is mostly palms
    if (p < 0.5 || (p >= 0.55 && p < 0.66)) tree(pick(palms), x, z, 0.85 + r() * 0.35, 1, 4.5);
    else if (p < 0.55) arecaRow(x, z, r() * Math.PI);
    else if (p < 0.69) tree(pick(drumsticks), x, z, 0.85 + r() * 0.3, 1.2, 3);
    else if (p < 0.72) tree(pick(papayas), x, z, 0.85 + r() * 0.3, 0.9, 2.2);
    else {
      const t = yardTree((p - 0.72) / 0.28);
      tree(pick(t.list), x, z, 0.85 + r() * 0.35, t.stiff, t.room + 1.5);
    }
  }

  // A banana patch either side of the path outside the gate, where everyone walks past it
  for (const [x, z, k] of [[-4.6, 20.4, 0], [-6.3, 21.8, 1], [-5.0, 23.3, 2], [-7.6, 20.2, 1], [5.2, 21.0, 0], [6.8, 22.6, 2], [4.9, 23.6, 1]] as const) {
    bananaMat(bananas[k]!, x, z, 0.95 + r() * 0.2);
  }

  // Bananas round the houses, in a row or two beside each, running round the house
  for (const h of homes) {
    if (Math.hypot(h[0], h[2]) > NEAR + 30) continue;

    for (let k = 1 + Number(r() < 0.5); k > 0; k--) {
      const a = r() * 6.3, d = 7.5 + r() * 2.5;
      bananaRow(h[0] + Math.cos(a) * d, h[2] + Math.sin(a) * d, a + Math.PI / 2, (x, z) => !onRoad(x, z, 1));
    }
  }

  for (let i = 0; i < 2600; i++) {
    const x = (r() * 2 - 1) * NEAR;
    const z = (r() * 2 - 1) * NEAR;

    if (Math.hypot(x, z) > NEAR || inCompound(x, z, 0.4) || inShops(x, z) || onRoad(x, z, 0.2) || pondQ(x, z) < 0.98) continue;

    if (Math.abs(x) < 1.8 && z > COMPOUND.z1 && z < ROAD.z) continue;
    const onTour = tourDistance(x, z) < 1.2;
    const p = r();

    if (p < 0.62) plant(pick(tufts), x, z, 0.6 + r() * 0.7, 0.2);
    else if (onTour) continue;
    else if (p < 0.7) plant(pick(ferns), x, z, 0.8 + r() * 0.6);
    else if (p < 0.78) plant(pick(chethi), x, z, 0.9 + r() * 0.6);
    else if (p < 0.83) plant(pick(crotons), x, z, 0.9 + r() * 0.5);
    else if (p < 0.88) plant(variety(hibiscus), x, z, 0.8 + r() * 0.4);
    else if (p < 0.91) plant(pick(lantanas), x, z, 0.8 + r() * 0.4);
    else if (p < 0.95) plant(pick(gingers), x, z, 0.8 + r() * 0.5);
    else if (!blocked(x, z, 0)) plant(pick(bananas), x, z, 0.9 + r() * 0.3, 0.5);
  }

  // Bushes along the outside of the compound wall
  for (let z = COMPOUND.z0 - 1; z < COMPOUND.z1; z += 1.5 + r() * 2) {
    for (const s of [-1, 1]) if (r() < 0.6) plant(r() < 0.6 ? pick(chethi) : pick(crotons), s * (COMPOUND.x + 1.1), z, 0.9 + r() * 0.5);
  }

  // ---- the town: every yard planted the way people plant them, groves in rows, the paddy
  const farSpacing = new Spacing(8);

  /** Near the temple a full tree; out in the town a tree that turns to a card far from the eye. */
  const townTree = (kind: FarKind, specimen: Specimen, x: number, z: number, scale: number, stiff: number, room: number, yaw = r() * Math.PI * 2) => {
    if (Math.hypot(x, z) < NEAR) return tree(specimen, x, z, scale, stiff, room, yaw);

    if (!spacing.ok(x, z, room) || trailNear(x, z, 6).distance < 3 || ravine(x, z)) return false;
    spacing.put(x, z, room);
    farSpacing.put(x, z, room);
    far.push({ kind, at: [x, heightAt(x, z) - 0.05, z], yaw, scale, specimen });

    return true;
  };

  for (const p of PLOTS) {
    const yardOK = (lx: number, lz: number) => {
      const [x, z] = plotPoint(p, lx, lz);

      return !onRoad(x, z, 1.5) && !onLane(x, z, 1.2) && pondQ(x, z) > 1.1 ? ([x, z] as const) : null;
    };

    const hw = p.w + 2.6;

    // Coconut palms in the corners and along the back, leaning out of the yard
    for (const [lx, lz] of [[-hw + 0.8, p.d + 4.5], [hw - 0.8, -p.d - 1.2], [-hw + 1, -p.d - 1.4], [hw + 2.5, p.d + 2]] as const) {
      if (r() < 0.08) continue;
      const at = yardOK(lx, lz);

      if (at) townTree('palm', pick(palms), at[0], at[1], 0.85 + r() * 0.35, 1, 3, p.yaw + Math.atan2(lx, lz) + (r() - 0.5) * 0.8);
    }

    // A mango or a jack behind the house, an areca or two by the well
    {
      const at = yardOK((r() - 0.5) * hw, -p.d - 5 - r() * 3);
      // Mostly mango, then jack, a teak or a cashew raised for the family, now and then a tamarind
      const q = r();
      const t = q < 0.6 ? yardTrees[0]! : q < 0.74 ? yardTrees[1]! : q < 0.84 ? yardTrees[4]! : q < 0.93 ? yardTrees[3]! : yardTrees[2]!;

      if (at) townTree('broad', pick(t.list), at[0], at[1], 0.75 + r() * 0.3, t.stiff, t.room);
    }

    // By the kitchen, a papaya or a drumstick tree, the curry's own
    if (r() < 0.7) {
      const at = yardOK((r() < 0.5 ? -1 : 1) * (hw - 1 - r() * 2), -p.d - 1.5 - r() * 2);
      const near = at && Math.hypot(at[0], at[1]) < NEAR + 40;

      if (at && r() < 0.55) plant(pick(papayas), at[0], at[1], 0.85 + r() * 0.3, 0.9);
      else if (near) plant(pick(drumsticks), at[0], at[1], 0.8 + r() * 0.25, 1.2);
    }

    // A short row of areca down one side of the yard, beyond the bananas
    const arecaSide = r() < 0.5 ? -1 : 1;
    const arecaX = arecaSide * (hw + 1 + r() * 1.5);
    const arecaZ = -p.d + r() * 2;

    plantRow('areca', 0, 0, 0, (lz, wander) => {
      const at = yardOK(arecaX + wander, arecaZ + lz);
      const placed = at && townTree('areca', rowPick(arecas), at[0], at[1], 0.85 + rowRandom() * 0.3, 0.8, 2.4);

      // Black pepper trained up the areca's stem, as in every homestead garden
      if (placed && understoryRandom() < 0.45) {
        plants.push({ specimen: specimens.polePepper[0]!, at: [at[0], heightAt(at[0], at[1]) - 0.02, at[1]], yaw: understoryRandom() * Math.PI * 2, scale: 0.95 + understoryRandom() * 0.2, stiff: 8 });
      }
    }, 2 + Math.floor(r() * 4));

    if (p.kind !== 'hut' && understoryRandom() < 0.6) {
      const at = yardOK(hw + 0.8, -p.d - 0.8);

      if (at) plant(variety(specimens.peppers), at[0], at[1], 0.86 + understoryRandom() * 0.22, 3);
    }

    // Bananas in a row down the side (the other side from the areca as often as not), a mat or
    // two by the kitchen; hibiscus and crotons and ixora along the front wall
    {
      const side = r() < 0.6 ? -arecaSide : arecaSide;
      const length = p.d * 2 + 3;
      const start = r() * Math.max(0, length - 9);
      const kind = rowPick(bananas);

      plantRow('banana', 0, 0, 0, (lz, wander) => {
        const at = start + lz < length ? yardOK(side * (hw - 0.9) + wander, -p.d + start + lz) : null;

        if (at) bananaMat(rowRandom() < 0.8 ? kind : rowPick(bananas), at[0], at[1], 0.85 + rowRandom() * 0.2, homesteadRows.banana.room);
      });

      for (let k = Math.floor(r() * 3); k > 0; k--) {
        const at = yardOK(-side * (hw - 0.9 - r() * 2), -p.d - 1 - r() * 2);

        if (at) bananaMat(pick(bananas), at[0], at[1], 0.85 + r() * 0.3);
      }
    }

    for (let lx = -hw + 0.6; lx < hw - 0.5; lx += 0.95 + r() * 0.5) {
      if (Math.abs(lx) < 1.8) continue;
      const at = yardOK(lx, p.d + 6.2);

      if (!at) continue;
      const q = r();
      // A shoe-flower hedge as often as not, crotons and chethi between
      plant(q < 0.42 ? variety(hibiscus) : q < 0.66 ? pick(crotons) : q < 0.9 ? pick(chethi) : variety(jasmine), at[0], at[1], 0.6 + r() * 0.4, 0.3);
    }

    // A row of cassava cuttings outside the kitchen wall.
    for (let lx = -hw + 1; lx < hw - 1; lx += 1.1) {
      const at = yardOK(lx, -p.d - 3.1);

      if (at) plant(variety(specimens.cassavas), at[0], at[1], 0.8 + understoryRandom() * 0.3);
    }

    // Grass and ferns at the foot of the wall, outside
    for (let k = 0; k < 14; k++) {
      const a = r() * Math.PI * 2;
      const at = yardOK(Math.cos(a) * (hw + 0.4 + r()), Math.sin(a) * (p.d + 4) + 1.5);

      if (at) plant(r() < 0.7 ? pick(tufts) : pick(ferns), at[0], at[1], 0.6 + r() * 0.6, 0.2);
    }
  }

  for (const t of tulsiSpots) plant(variety(tulsis), t[0], t[2], 0.85, 0.4, t[1]);

  // Groves in their rows
  for (const g of GROVES) {
    const kind: FarKind = g.kind === 'coconut' ? 'palm' : g.kind;

    for (const [x, z] of groveTrees(g, r)) {
      if (onRoad(x, z, 1.5) || onLane(x, z, 1.2) || inYard(x, z, 0.5) || pondQ(x, z) < 1.1) continue;

      // A patch felled for replanting, where the hill path looks down over the town
      if (!treeFree(x, z) || trailNear(x, z, 4).distance < 3.2) continue;
      const specimen = g.kind === 'coconut' ? pick(palms) : g.kind === 'areca' ? pick(arecas) : pick(rubbers);

      if (Math.hypot(x, z) < NEAR) {
        // Trees inside the near ring are full meshes always
        trees.push({ specimen, at: [x, heightAt(x, z) - 0.05, z], yaw: r() * Math.PI * 2, scale: 0.9 + r() * 0.25, stiff: g.kind === 'rubber' ? 2 : 1 });
        spacing.put(x, z, 2);
      } else {
        far.push({ kind, at: [x, heightAt(x, z) - 0.05, z], yaw: r() * Math.PI * 2, scale: 0.9 + r() * 0.25, specimen });
        spacing.put(x, z, 2);
        farSpacing.put(x, z, 2);
      }

      if (g.kind !== 'coconut' && r() < 0.5) plant(r() < 0.6 ? pick(ferns) : pick(tufts), x + (r() - 0.5) * 2, z + (r() - 0.5) * 2, 0.7 + r() * 0.5, 0.2);
    }
  }

  // Coconut palms along the paddy's bunds and round its edge
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const q = 0.97 + r() * 0.12;
    const x = PADDY.x + Math.cos(a) * PADDY.rx * q;
    const z = PADDY.z + Math.sin(a) * PADDY.rz * q;

    if (onRoad(x, z, 2) || !farSpacing.ok(x, z, 4)) continue;
    farSpacing.put(x, z, 4);
    far.push({ kind: 'palm', specimen: palms[i % palms.length], at: [x, heightAt(x, z) - 0.05, z], yaw: r() * 6.3, scale: 0.9 + r() * 0.35 });
  }

  // A few palms out on the paddy's wider bunds (content/paddy.ts), near enough to be trees, not cards
  BUND_PALMS.forEach(([u, v], i) => {
    const [x, z] = fieldToWorld(u, v);
    tree(palms[(i * 3 + 1) % palms.length]!, x, z, 0.88 + ((i * 0.37) % 0.3), 1, 3, i * 2.39);
  });

  // ---- the forest along the path up the hill: big trees well apart, as in old forest, their
  // crowns meeting over the path further in; ferns and shrubs crowding its edges. A seed of its
  // own, so the town's planting stays as it was.
  {
    const f = rng(77 + seed - 5);
    const pickF = <T,>(list: T[]) => list[Math.floor(f() * list.length)]!;

    // Lower down, moist deciduous forest: teak, irul, silk cotton, an old rubber estate gone
    // wild, cashew at its edge; higher up, evergreen: maruthu, wild fig, ezhilampala, wild mango
    // and the odd jack
    const forestSpecies = [
      { baseWeight: 0.20, depthDelta: -0.12, list: teaks, kind: 'broad' },
      { baseWeight: 0.12, depthDelta: 0.02, list: rosewoods, kind: 'broad' },
      { baseWeight: 0.09, depthDelta: -0.02, list: iruls, kind: 'broad' },
      { baseWeight: 0.07, depthDelta: 0, list: silks, kind: 'broad' },
      { baseWeight: 0.10, depthDelta: -0.07, list: rubbers, kind: 'rubber' },
      { baseWeight: 0.05, depthDelta: -0.05, list: cashews, kind: 'broad' },
      { baseWeight: 0.10, depthDelta: 0.12, list: laurels, kind: 'broad' },
      { baseWeight: 0.06, depthDelta: 0.06, list: figs, kind: 'broad' },
      { baseWeight: 0.07, depthDelta: 0.06, list: alstonias, kind: 'broad' },
      { baseWeight: 0.12, depthDelta: 0.04, list: mangos, kind: 'broad' },
      { baseWeight: 0.05, depthDelta: 0.02, list: jacks, kind: 'broad' },
      // Venteak and chadachi, the commonest associates of teak in the moist deciduous belt
      { baseWeight: 0.07, depthDelta: -0.03, list: venteaks, kind: 'broad' },
      { baseWeight: 0.05, depthDelta: -0.02, list: grewias, kind: 'broad' },
    ] as const;

    const cumulativeWeights = new Float64Array(forestSpecies.length);

    const wildTree = (q: number, depth: number) => {
      let total = 0;

      for (let i = 0; i < forestSpecies.length; i++) {
        const species = forestSpecies[i]!;
        total += species.baseWeight + depth * species.depthDelta;
        cumulativeWeights[i] = total;
      }

      const roll = q * total;

      for (let i = 0; i < forestSpecies.length; i++) {
        if (roll < cumulativeWeights[i]!) return forestSpecies[i]!;
      }

      return forestSpecies[0];
    };

    const forestSpacing = new Spacing(8);
    /** A fixed share of the tree spots by the lower path go to bamboo, without a draw from `f`. */
    const bambooHere = (x: number, z: number, along: number) => ((((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1) < (along < 480 ? 0.22 : 0.07);

    for (let i = 0; i < jungle.canopyAttempts; i++) {
      // Scattered near the path, thinning out to 46 m either side
      const along = f() * 1030;
      const at = trailAtLocal(along);
      const side = (f() < 0.5 ? -1 : 1) * (2.6 + Math.pow(f(), 1.4) * 44);
      const x = at.x + Math.cos(at.heading) * side + (f() - 0.5) * 3;
      const z = at.z - Math.sin(at.heading) * side + (f() - 0.5) * 3;
      const deepish = Math.min(1, Math.max(0, (along - 50) / 120));
      const keep = f();
      const opening = Math.sin(x * 0.085 + seed) * Math.cos(z * 0.071 - seed);
      const room = jungle.canopySpacing + f() * 0.9 + Math.max(0, opening) * jungle.openingSpacing;

      if (deepish <= 0 || keep > deepish || !forestSpacing.ok(x, z, room)) continue;

      if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < 22 || pondQ(x, z) < 1.2) continue;

      // Where the path doubles back, a tree set beside one stretch may stand on another
      if (trailNear(x, z, 4).distance < 3.2 || inYard(x, z, 2) || ravine(x, z)) continue;
      forestSpacing.put(x, z, room);
      farSpacing.put(x, z, room);
      const t = wildTree(f(), Math.min(1, Math.max(0, (along - 380) / 300)));
      const clearingEdge = Math.hypot(x - CLEARING.x, z - CLEARING.z) < 42;
      const bamboo = !clearingEdge && bambooHere(x, z, along);
      // On a slope a tree leans out over the fall line, toward the open light of the valley.
      // Each specimen leans along its own +x, so turn that downhill, within forty degrees.
      const gx = heightAt(x + 1, z) - heightAt(x - 1, z), gz = heightAt(x, z + 1) - heightAt(x, z - 1);
      const spin = f();
      const yaw = Math.hypot(gx, gz) > 0.5 ? Math.atan2(gz, -gx) + (spin - 0.5) * 1.4 : spin * Math.PI * 2;
      const emergent = t.list === silks || t.list === figs;
      // Many poles and middling trees, few giants (an inverse-J of girths), at the old mean.
      // Emergent silk cotton and figs top out near 40 m, as the tallest Bombax in the Ghats.
      const scale = emergent ? 1.45 + f() * 0.6 : 0.92 + f() ** 1.6 * 1.0;

      if (clearingEdge) {
        const garden = f();
        const group = garden < 0.38 ? palms : garden < 0.62 ? arecas : jacks;
        far.push({ kind: group === palms ? 'palm' : group === arecas ? 'areca' : 'broad', at: [x, heightAt(x, z) - 0.05, z], yaw, scale, specimen: pickF(group) });
      } else if (trailNear(x, z, 8).distance < 7 && (t.list === jacks || t.list === mangos || t.list === figs)) {
        // Straight, high-crowned poles beside the tread. The wide, low fruit
        // crowns occupy the next rank, where their outer boughs can spread.
        far.push({ kind: 'broad', at: [x, heightAt(x, z) - 0.05, z], yaw, scale, specimen: pickF(alstonias) });
      } else if (bamboo) far.push({ kind: 'areca', at: [x, heightAt(x, z) - 0.05, z], yaw, scale: scale * 0.8, specimen: pickF(bamboos) });
      else far.push({ kind: t.kind, at: [x, heightAt(x, z) - 0.1, z], yaw, scale, specimen: pickF(t.list) });
    }

    // Rhizomes spread in colonies on the light-facing shoulders. Put the broad
    // leaves down first, with mossy litter and smaller herbs growing between.
    for (let along = 55; along < 995; along += 2 + f() * 2.8) {
      const at = trailAtLocal(along);

      for (const side of [-1, 1]) {
        const colony = f() < 0.58 ? specimens.taros : gingers;

        for (let n = 0; n < 15; n++) {
          const offset = side * (2.35 + f() * 9);
          const x = at.x + Math.cos(at.heading) * offset + (f() - 0.5) * 5;
          const z = at.z - Math.sin(at.heading) * offset + (f() - 0.5) * 5;

          if (riverCut(x, z) > 0.5 || inYard(x, z, 1) || inPaddy(x, z, 1) || inCompound(x, z, 1) || onLane(x, z, 1) || onRoad(x, z, 1)) continue;

          const tread = trailNear(x, z, 7).distance;

          if (tread < 2.3) continue;
          const stand = tread > 5.5 && n < 2 ? bananas : colony;
          plant(pickF(stand), x, z, 1.05 + f() * 0.56, 0.5);
        }
      }
    }

    const sunnyVerge = [lantanas, chromolaenas, specimens.taros, gingers];
    const shadedVerge = [ferns, specimens.litter, specimens.mimosas];
    const openFloor = [gingers, ferns, lantanas, chromolaenas];
    // Strobilanthes stands fill the deep shade of the floor in patches of their own
    const shadedFloor = [gingers, specimens.turmerics, ferns, specimens.strobilanthes, ferns, specimens.nests, rattans];

    // The undergrowth: thick along the path's edges, sparse between the trunks
    for (let i = 0; i < jungle.forestFloorAttempts; i++) {
      const along = 40 + f() * 990;
      const at = trailAtLocal(along);
      const side = (f() < 0.5 ? -1 : 1) * (1.9 + Math.pow(f(), 1.6) * 22);
      const x = at.x + Math.cos(at.heading) * side;
      const z = at.z - Math.sin(at.heading) * side;

      if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < 9) continue;

      if (trailNear(x, z, 3).distance < 1.75 || pondQ(x, z) < 1.1) continue;
      // Gaps follow the same low-frequency field as the patches. Tall plants sit back
      // from the path. Neighbouring shoots on each side share light and moisture.
      const light = Math.sin(along * 0.091 + Math.sign(side) * 2.7) + Math.cos(x * 0.16 + z * 0.07);
      const k = f();
      const scale = 0.92 + f() * 0.77;

      if (light < -0.68 && k < 0.18) continue;
      const edge = Math.abs(side) < 5.5;

      const pool = edge ? (light > 0.78 ? sunnyVerge : shadedVerge)
        : light > 0.55 ? openFloor : shadedFloor;

      const patch = Math.floor(along * 0.23 + Math.abs(side) * 0.37);
      const patchPlants = pool[(patch + (k > 0.69 ? 1 : 0)) % pool.length]!;
      // Deadwood hosts are occasional breaks in continuous fern and ginger patches.
      const list = patchPlants === specimens.nests && k > 0.16 ? ferns : patchPlants;
      const clearance = scale * plantSpread(list[0]!.species) * 0.65;

      if (trailNear(x, z, 5).distance < 1.75 + clearance) continue;
      plant(pickF(list), x, z, scale, 0.45);
    }

    // Regeneration outside the tread and windfalls well clear of the route.
    for (let i = 0; i < jungle.recruitAttempts; i++) {
      const at = trailAtLocal(65 + f() * 900);
      const side = (f() < 0.5 ? -1 : 1) * (3.5 + f() * 16);
      const x = at.x + Math.cos(at.heading) * side, z = at.z - Math.sin(at.heading) * side;

      if (ravine(x, z) || inYard(x, z, 2) || trailNear(x, z, 7).distance < 6) continue;
      const log = f() < 0.14;
      // Some of the stems among the saplings stand dead, as snags (hashed, so the draws keep the layout)
      const standing = !log && Math.abs(Math.sin(x * 7.13 + z * 3.71) * 9157.31) % 1 < 0.06;

      if (log || f() < 0.68) plant(pickF(log ? logs : standing ? snags : saplings), x, z, 0.92 + f() * (standing ? 0.4 : 0.85), log || standing ? 30 : 0.8);
      else if (forestSpacing.ok(x, z, 1.4)) {
        forestSpacing.put(x, z, 1.4);
        far.push({ kind: 'areca', specimen: pickF(f() < 0.53 ? arecas : laurels), at: [x, heightAt(x, z), z], yaw: f() * 6.28, scale: 0.42 + f() * 0.33 });
      }
    }

    // Bamboo: thickets of it crowding the path in the lower forest, clumps between the trees above
    const bambooSpacing = new Spacing(6);

    for (let i = 0; i < 4000; i++) {
      const along = 60 + f() * 900;
      const at = trailAtLocal(along);
      const side = (f() < 0.5 ? -1 : 1) * (3.2 + Math.pow(f(), 1.3) * 30);
      const x = at.x + Math.cos(at.heading) * side;
      const z = at.z - Math.sin(at.heading) * side;
      const thick = along < 480 ? 0.55 : 0.25;

      if (f() > thick || !bambooSpacing.ok(x, z, 4.5) || !forestSpacing.ok(x, z, 2.5)) continue;

      if (trailNear(x, z, 4).distance < 3 || ravine(x, z) || inYard(x, z, 2) || pondQ(x, z) < 1.2) continue;
      bambooSpacing.put(x, z, 4.5);
      forestSpacing.put(x, z, 2.5);
      far.push({ kind: 'areca', at: [x, heightAt(x, z) - 0.05, z], yaw: f() * Math.PI * 2, scale: 0.85 + f() * 0.3, specimen: pickF(bamboos) });
    }
  }

  // ---- by the water: screwpine leaning out over the river and the brooks, wild plantain and
  // cane in the wet ground beside them. A seed of their own, so nothing else moves.
  {
    const w = rng(91 + seed - 5);
    const pickW = <T,>(list: T[]) => list[Math.floor(w() * list.length)]!;

    /**
     * The reach either side of the crossing dressed as a Ghats stream bank (content/river.ts
     * bankPlanting): screwpine thickets standing on their stilts in the shallows, reed bamboo
     * up the bank, wild cane on the lip, Homonoia rooted in the bars, the shelves and the lee of
     * boulders. A seed of its own. Screwpine and bamboo lean out over the water, as they do
     * toward the light the open channel gives them.
     */
    function riparian() {
      const q = rng(seed + 7717);
      const pickQ = <T,>(list: T[]) => list[Math.floor(q() * list.length)]!;
      const within = (range: readonly [number, number]) => range[0] + q() * (range[1] - range[0]);
      const { reach, screwpine, reedBamboo, cane, homonoia } = bankPlanting;

      // The angle a specimen's own lean points before it is turned: its `draw`-th draw from its seed
      const leanOf = (specimen: Specimen, draw: number) => {
        const d = rng(specimen.seed);
        let a = 0;

        for (let i = 0; i < draw; i++) a = d();

        return a * Math.PI * 2;
      };

      const toWater = (x: number, z: number, s: number) => {
        const [cx, cz] = riverPoint(s, 0);

        return Math.atan2(cx - x, cz - z);
      };

      // The named river views keep a few metres in front of the eye clear
      const views = [SPOTS['river-strand'], SPOTS.riverbank, SPOTS['river-wildlife']].map(v => v.at);
      const inView = (x: number, z: number) => views.some(([vx, vz]) => Math.hypot(x - vx, z - vz) < 3.5);

      const shrub = (x: number, z: number, y: number, scale: number) => {
        if (onBridge(x, z, 1.5) || inView(x, z) || !understory.ok(x, z, 0.5 * scale)) return;
        understory.put(x, z, 0.5 * scale);
        plants.push({ specimen: pickQ(specimens.strobilanthes), at: [x, y - 0.05, z], yaw: q() * Math.PI * 2, scale, stiff: 0.7 });
      };

      for (let s = -reach; s < reach; s += screwpine.gap * (0.5 + q())) {
        const side = q() < 0.5 ? -1 : 1;
        const level = riverLevel(s);
        // From the water's edge (the planting keeps out of the water itself) up to firm ground
        let v = WATER_HALF + 0.05;

        while (v < 9 && heightAt(...riverPoint(s, side * v)) < level - 0.25) v += 0.1;

        for (let k = 0, n = 2 + Math.floor(q() * 3); k < n; k++) {
          const [x, z] = riverPoint(s + (q() - 0.5) * 3.2, side * (v + k * (0.5 + q() * 0.9)));
          const g = heightAt(x, z);

          if (g < level - 0.3 || g > level + 1.6 || onBridge(x, z, 2) || inView(x, z) || trailNear(x, z, 5).distance < 3 || !understory.ok(x, z, 1.3)) continue;
          understory.put(x, z, 1.3);
          const specimen = pickQ(screwpines);
          // On its stilts: the crown's foot kept just above the water, the roots down into it
          plants.push({ specimen, at: [x, Math.max(g, level + 0.05), z], yaw: toWater(x, z, s) - leanOf(specimen, 1) + (q() - 0.5) * 0.9, scale: within(screwpine.scale), stiff: 0.6 });
        }
      }

      for (let s = -reach; s < reach; s += reedBamboo.gap * (0.5 + q())) {
        const side = q() < 0.5 ? -1 : 1;
        const [x, z] = riverPoint(s, side * (WATER_HALF + 1 + q() * 5));
        const rise = heightAt(x, z) - riverLevel(s);

        if (rise < reedBamboo.rise[0] || rise > reedBamboo.rise[1] || onBridge(x, z, 3) || inView(x, z) || !treeFree(x, z) || trailNear(x, z, 5).distance < 4) continue;
        const specimen = pickQ(bamboos);
        far.push({ kind: 'areca', specimen, at: [x, heightAt(x, z) - 0.1, z], scale: within(reedBamboo.scale), yaw: toWater(x, z, s) - leanOf(specimen, 2) });
      }

      for (let s = -reach; s < reach; s += cane.gap * (0.5 + q())) {
        const side = q() < 0.5 ? -1 : 1;
        const [x, z] = riverPoint(s, side * (WATER_HALF + 2 + q() * 7));
        const rise = heightAt(x, z) - riverLevel(s);

        if (rise < cane.rise[0] || rise > cane.rise[1] || onBridge(x, z, 2) || inView(x, z) || trailNear(x, z, 5).distance < 2.5) continue;

        // A thicket: a few crowns of the clustering cane together
        for (let k = 0; k < 3; k++) {
          const px = x + (q() - 0.5) * 2.4, pz = z + (q() - 0.5) * 2.4;
          const scale = within(cane.scale);

          if (!understory.ok(px, pz, 0.9 * scale) || trailNear(px, pz, 5).distance < 2.5) continue;
          understory.put(px, pz, 0.9 * scale);
          plants.push({ specimen: pickQ(rattans), at: [px, heightAt(px, pz) - 0.05, pz], yaw: q() * Math.PI * 2, scale, stiff: 0.4 });
        }
      }

      // The big trees on the rim whose roots grip the boulders below (river-stones.ts draws the roots)
      for (const tree of riversideTrees) {
        const at = riversideTreeAt(tree);
        const list = specimens[tree.kind];

        // Room for its crown: the forest's own trees that stood here make way
        for (let i = far.length; i--;) {
          if (Math.hypot(far[i]!.at[0] - at.x, far[i]!.at[2] - at.z) < 4.5 * tree.scale) far.splice(i, 1);
        }

        far.push({ kind: 'broad', specimen: list[Math.floor(q() * list.length)]!, at: [at.x, at.y - 0.05, at.z], scale: tree.scale, yaw: q() * Math.PI * 2 });
        spacing.put(at.x, at.z, 4.5);
      }

      // Homonoia: in the bars' gravel, in the shelves' landward joints, in the lee of boulders
      for (const bar of crossingBars) {
        for (let k = 0; k < homonoia.perBar; k++) {
          const s = bar.s + (q() - 0.5) * bar.length * 1.3;
          const [x, z] = riverPoint(s, bar.v + (q() - 0.5) * bar.width);
          const g = heightAt(x, z);

          if (g > riverLevel(s) + 0.1) shrub(x, z, g, within(homonoia.scale));
        }
      }

      // Where a shelf or a boulder meets the bank, rooted in the joint between them
      const landward = (v: number, reach: number) => Math.sign(v) * Math.max(Math.abs(v) + reach, WATER_HALF + 0.1);

      for (const shelf of bedrockShelves) {
        const s = shelf.s + (q() - 0.5) * shelf.along;
        const [x, z] = riverPoint(s, landward(shelf.v, shelf.across * 0.85));
        shrub(x, z, Math.max(heightAt(x, z), riverLevel(s) + shelf.top), within(homonoia.scale) * 0.8);
      }

      for (const boulder of bigBoulders) {
        const s = boulder.s + boulder.size * (0.3 + q() * 0.3);
        const [x, z] = riverPoint(s, landward(boulder.v, boulder.size * 0.5));
        const g = heightAt(x, z);

        if (g > riverLevel(s) - 0.2) shrub(x, z, Math.max(g, riverLevel(s) + 0.05), within(homonoia.scale) * 0.9);
      }
    }

    const wetEdge = (x: number, z: number) => {
      const k = w();

      if (k < 0.08 && treeFree(x, z) && trailNear(x, z, 5).distance > 4) far.push({ kind: 'areca', specimen: pickW(bamboos), at: [x, heightAt(x,z), z], scale: 0.7 + w() * 0.35, yaw: w() * 6.28 });
      else if (k < 0.23) plant(pickW(screwpines), x, z, 0.85 + w() * 0.4, 0.6);
      else if (k < 0.44) plant(pickW(bananas), x, z, 1.1 + w() * 0.3, 0.5);
      else if (k < 0.65) plant(pickW(specimens.taros), x, z, 0.85 + w() * 0.4);
      else if (k < 0.81) plant(pickW(specimens.sedges), x, z, 0.8 + w() * 0.3);
      else if (k < 0.9) plant(pickW(rattans), x, z, 0.9 + w() * 0.4, 0.4);
      else plant(pickW(gingers), x, z, 0.9 + w() * 0.4, 0.3);
    };

    // The crossing's reach first, so its thickets and cane get their ground before the herbs
    riparian();

    for (let s = -RIVER.length + 10; s < RIVER.length - 10; s += 5 + w() * 6) {
      for (const side of [-1, 1]) {
        if (w() < 0.45) continue;
        const [x, z] = riverPoint(s, side * (WATER_HALF + 0.7 + w() * 1.6));
        wetEdge(x, z);
      }
    }

    // Sedge colonies at the strand, broad leaves on benches, bamboo rooted
    // above flood level. Cluster around nurse plants with open water between.
    for (let s = -149; s < 149; s += 0.66 + w() * 0.92) {
      for (const side of [-1, 1]) {
        const offset = WATER_HALF + w() * 7;
        const [x, z] = riverPoint(s, side * offset);
        const rise = heightAt(x, z) - riverLevel(s);

        if (rise < 0.08 || onBridge(x, z, 1.1)) continue;
        const slope = Math.hypot(heightAt(x + 0.5, z) - heightAt(x, z), heightAt(x, z + 0.5) - heightAt(x, z)) * 2;

        if (rise > 1.2 && slope < 1.6 && Math.abs(s) > 5 && w() < 0.105 && treeFree(x, z) && trailNear(x, z, 5).distance > 4) {
          far.push({ kind: 'areca', specimen: pickW(bamboos), at: [x, heightAt(x, z) - 0.10, z], scale: 0.66 + w() * 0.37, yaw: w() * 6.28 });
          continue;
        }

        // Up the wall, Pteris and Christella ferns and drifts of leaf litter more than ginger
        const upper = w();
        const colony = rise < 0.86 ? specimens.sedges : rise < 2 && slope < 1.3 ? specimens.taros : upper < 0.58 ? ferns : upper < 0.76 ? specimens.litter : gingers;

        for (let i = 0; i < 5; i++) {
          const [px, pz] = riverPoint(s + (w() - 0.5) * 3.6, side * (offset + (w() - 0.5) * 1.6));

          const y = heightAt(px, pz);
          const scale = 0.76 + w() * 0.85;

          if (y <= riverLevel(s) + 0.03 || trailNear(px, pz, 4).distance < 1.65 || !understory.ok(px, pz, 0.42 * scale)) continue;
          understory.put(px, pz, 0.42 * scale);
          plants.push({ specimen: pickW(colony), at: [px, y - 0.08, pz], yaw: w() * Math.PI * 2, scale, stiff: 0.35 });
        }
      }
    }

    for (const [s, v, scale] of bridgeBamboo) {
      const [x, z] = riverPoint(s, v);

      if (trailNear(x, z, 5).distance > 3.2) far.push({ kind: 'areca', specimen: pickW(bamboos), at: [x, heightAt(x, z) - 0.12, z], scale, yaw: w() * 6.28 });
    }

    // Pockets of soil behind exposed ribs carry a second storey above the strand.
    const bank = rng(4145 + seed);

    for (let s = -38; s < 38; s += 1.1 + bank() * 1.9) {
      for (const side of [-1, 1]) {
        const lip = 8.3 + 7.2 * bank();
        // The ravine's upper wall: ferns, cane, leaf litter, some ginger, the odd screwpine
        const kind = bank();
        const colony = kind < 0.12 ? screwpines : kind < 0.26 ? rattans : kind < 0.42 ? gingers : kind < 0.56 ? specimens.litter : ferns;

        for (let k = 0; k < 7; k++) {
          const [x, z] = riverPoint(s + (bank() - 0.5) * 4.5, side * (lip + (bank() - 0.5) * 2.1));

          const path = trailNear(x, z, 10).distance;
          const patch = colony === screwpines && path < 8 ? ferns : colony;
          const radius = patch === screwpines ? 2.1 : 0.6;

          if (onBridge(x, z, 1.3) || path < 1.95 || !understory.ok(x, z, radius)) continue;
          understory.put(x, z, radius);
          plants.push({ specimen: patch[Math.floor(bank() * patch.length)]!, at: [x, heightAt(x, z) - 0.12, z],
            yaw: bank() * Math.PI * 2, scale: (patch === ferns ? 1.24 : 0.89) + bank() * 0.57, stiff: patch === specimens.litter ? -1 : 0.5 });
        }
      }
    }

    const across = [Math.cos(BRIDGE.heading), -Math.sin(BRIDGE.heading)] as const;

    for (const [t, y, side] of [[-BRIDGE.a + 0.6, BRIDGE.ya, -1], [BRIDGE.b - 0.6, BRIDGE.yb, 1]]) {
      const width = side * (BRIDGE.half + 0.32);
      plants.push({ specimen: pickW(specimens.pothos), at: [BRIDGE.x - t * across[1] + width * across[0], y, BRIDGE.z + t * across[0] + width * across[1]], yaw: BRIDGE.heading + side * Math.PI / 2, scale: 0.94, stiff: 8 });
    }

    for (const br of BROOKS) {
      for (let i = 2; i + 1 < br.pts.length; i += 2 + Math.floor(w() * 2)) {
        const [ax, az] = br.pts[i]!;
        const [bx, bz] = br.pts[i + 1]!;
        const l = Math.hypot(bx - ax, bz - az) || 1;
        const side = w() < 0.5 ? -1 : 1;
        const o = 1.7 + w() * 2;
        wetEdge(ax - ((bz - az) / l) * o * side, az + ((bx - ax) / l) * o * side);
      }
    }
  }

  // ---- ferns crowding both banks of every brook, in the spray and the shade just above the
  // water, now and then a bird's-nest fern or a taro among them. A seed of their own.
  {
    const bank = rng(seed + 5531);

    for (const br of BROOKS) {
      for (let i = 0; i + 1 < br.pts.length; i++) {
        const [ax, az] = br.pts[i]!;
        const [bx, bz] = br.pts[i + 1]!;
        const l = Math.hypot(bx - ax, bz - az) || 1;

        for (const side of [-1, 1]) {
          if (bank() < 0.25) continue;

          for (let k = 1 + Math.floor(bank() * 3); k > 0; k--) {
            const t = bank(), o = BROOK_HALF + 1.15 + bank() ** 1.5 * 1.8;
            const x = ax + (bx - ax) * t - ((bz - az) / l) * o * side;
            const z = az + (bz - az) * t + ((bx - ax) / l) * o * side;
            const q = bank();
            const list = q < 0.8 ? ferns : q < 0.9 ? specimens.nests : specimens.taros;

            plant(list[Math.floor(bank() * list.length)]!, x, z, 0.95 + bank() * 0.6, 0.4);
          }
        }
      }
    }
  }

  // ---- thickets on the forest's sunny edges: where the trail leaves the town and round the
  // bungalow clearing, lantana and communist pacha (Chromolaena) grow into head-high tangles,
  // each a patch of one kind as they spread. A seed of their own.
  {
    const edge = rng(seed + 5807);

    const thicket = (x: number, z: number) => {
      const list = edge() < 0.6 ? lantanas : chromolaenas;

      for (let k = 4 + Math.floor(edge() * 5); k > 0; k--) {
        const a = edge() * Math.PI * 2, d = Math.sqrt(edge()) * 3.4;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;

        if (trailNear(px, pz, 5).distance < 2.6 || inYard(px, pz, 1) || onLane(px, pz, 1) || onRoad(px, pz, 1) || ravine(px, pz)) continue;
        plant(list[Math.floor(edge() * list.length)]!, px, pz, 1.15 + edge() * 0.6, 0.5);
      }
    };

    for (let along = 30; along < 170; along += 9 + edge() * 10) {
      const at = trailAtLocal(along);
      const side = (edge() < 0.5 ? -1 : 1) * (5 + edge() * 8);
      thicket(at.x + Math.cos(at.heading) * side, at.z - Math.sin(at.heading) * side);
    }

    for (let n = 0; n < 9; n++) {
      const a = edge() * Math.PI * 2, d = 24 + edge() * 8;
      thicket(CLEARING.x + Math.cos(a) * d, CLEARING.z + Math.sin(a) * d);
    }
  }

  // ---- beyond: the woods as cards over the hills, out to the horizon, palms round the town
  // giving way to the forest on the far hills
  const step = jungle.hillStep;
  const hillLists = new Map<string, Specimen[]>([['mango', mangos], ['jack', jacks], ['cashew', cashews], ['teak', teaks], ['tamarind', tamarinds], ['alstonia', alstonias], ['laurel', laurels], ['irul', iruls], ['rosewood', rosewoods], ['silk-cotton', silks], ['fig', figs], ['venteak', venteaks], ['grewia', grewias]]);

  /** A far broadleaf by the zone's mix, hashed from its spot so the draws from `r` keep the layout. */
  const hillTree = (forest: number, local: number, x: number, z: number) => {
    if (forest >= 0.4 && local < hillMix.plantation) return teaks;
    const mix: Record<string, number> = forest < 0.4 ? hillMix.homestead : hillMix.forest;
    const total = Object.values(mix).reduce((a, b) => a + b, 0);
    let q = (Math.abs(Math.sin(x * 41.17 + z * 17.31) * 24634.6345) % 1) * total;

    for (const [name, w] of Object.entries(mix)) if ((q -= w) < 0) return hillLists.get(name)!;

    return laurels;
  };

  for (let iz = -FAR; iz < FAR; iz += step) for (let ix = -FAR; ix < FAR; ix += step) {
    const x = ix + r() * step, z = iz + r() * step;
    const d = Math.hypot(x, z);

    if (d < NEAR || d > FAR) continue;

    // Cheapest tests first (all pure, none draws from `r`, so the order keeps the layout)
    if (onRoad(x, z, 2.5) || pondQ(x, z) < 1.1 || inPaddy(x, z, 1) || Math.hypot(x - CLEARING.x, z - CLEARING.z) < 26) continue;

    if (onLane(x, z, 1.5) || groveAt(x, z, 2) || inYard(x, z, 1)) continue;

    if (homes.some(h => (h[0] - x) ** 2 + (h[2] - z) ** 2 < 49) || trailNear(x, z, 12).distance < 12 || ravine(x, z)) continue;
    const forest = Math.min(Math.max((d - 150) / 90, 0), 1);
    const palm = r() < 0.62 - forest * 0.5;
    const kind: FarKind = palm ? 'palm' : forest < 0.5 && r() < 0.12 ? 'areca' : 'broad';
    const room = palm ? 2.8 : 3.4;

    if (!farSpacing.ok(x, z, room) || !spacing.ok(x, z, 3)) continue;
    farSpacing.put(x, z, room);
    const local = Math.sin(x * 0.065 + seed) + Math.cos(z * 0.09);
    const group = palm ? palms : kind === 'areca' ? arecas : hillTree(forest, local, x, z);
    const specimen = pick(group), spin = r(), size = r();
    const gx = heightAt(x + 1, z) - heightAt(x - 1, z), gz = heightAt(x, z + 1) - heightAt(x, z - 1);
    const yaw = !palm && Math.hypot(gx, gz) > 0.5 ? Math.atan2(gz, -gx) + (spin - 0.5) * 1.4 : spin * Math.PI * 2;
    far.push({ kind, specimen, at: [x, heightAt(x, z) - 0.1, z], yaw, scale: kind === 'broad' ? 1.1 + forest * 0.45 + size ** 1.7 * 0.8 : 0.95 + size * 0.4 });
  }

  // Roots sit on the face of the compound wall, between the buttresses. The
  // lowest stem nodes step across the wider plinth in the specimen's local +z.
  const face = COMPOUND.thick / 2;

  for (const x of [-11.7, -7.2, 7.4, 10.5, 13.5]) {
    plants.push({ specimen: variety(specimens.pothos), at: [x, GROUND, COMPOUND.z1 + face], yaw: 0, scale: 1, stiff: 8 });
  }

  for (const z of [-11.8, -5, 2, 6.9, 12]) {
    plants.push({ specimen: variety(specimens.pothos), at: [COMPOUND.x - face, GROUND, z], yaw: -Math.PI / 2, scale: 1, stiff: 8 });
  }

  for (const group of ['trees', 'ferns', 'understory'] as const) {
    const list = group === 'trees' ? teaks : group === 'ferns' ? ferns : gingers;

    for (const p of densityCandidates(masks[group], seed + list[0].seed, group === 'trees' ? 0.09 : 1)) {
      if (blocked(p.x, p.z, 0) || inCompound(p.x, p.z, 1) || inYard(p.x, p.z, 0)) continue;
      const specimen = list[Math.floor(p.variant * list.length)]!;

      if (group === 'trees') townTree('broad', specimen, p.x, p.z, 1, 2, 2, p.yaw);
      else plant(specimen, p.x, p.z, 0.85 + p.variant * 0.3);
    }
  }

  // A shade of its own for every tree and plant, from a seed of its own
  const t = rng(13);

  for (const list of [trees, plants, far]) for (const p of list) p.tint = tintOf(t, list === plants ? 0.7 : 1);

  // Litter catches in pockets beneath crowns. Skip the swept town, paths and
  // steep banks. Keep an independent stream so leaf fall never moves a tree.
  const fall = rng(seed + 2821);

  for (const host of [...trees, ...far]) {
    if (fall() >= dressing.litterDensity) continue;
    const [cx, , cz] = host.at;

    if (trailNear(cx, cz, 16).distance > 16) continue;
    const direction = fall() * Math.PI * 2;
    const x = cx + Math.cos(direction) * (1 + fall() * 2);
    const z = cz + Math.sin(direction) * (1 + fall() * 2);

    if (inYard(x, z, 1) || onRoad(x, z, 1) || onLane(x, z, 1) || inPaddy(x, z, 1) || wet(x, z)) continue;
    const y = heightAt(x, z);
    const rim = (heightAt(x-2, z) + heightAt(x+2, z) + heightAt(x, z-2) + heightAt(x, z+2)) / 4;
    const count = rim > y ? 5 : 2;

    for (let i = 0; i < count; i++) {
      const px = x + (fall() - 0.5) * 2, pz = z + (fall() - 0.5) * 2;

      if (trailNear(px, pz, 4).distance < 2.2 || Math.hypot(heightAt(px+1,pz)-heightAt(px-1,pz), heightAt(px,pz+1)-heightAt(px,pz-1)) > 0.42) continue;
      plants.push({ specimen: specimens.litter[Math.floor(fall() * specimens.litter.length)]!, at: [px, heightAt(px, pz) - 0.018, pz], yaw: fall() * 6.28, scale: 0.7 + fall() * 0.45, stiff: -1, cover: false, tint: tintOf(t, 0.7) });
    }
  }

  // Feet sweep the tread bare and push the fall aside: a drift of leaves along both edges of the
  // forest trail, thickest where the path is little used, on its own stream so nothing else moves
  const drift = rng(seed + 4093);

  for (let s = 8; s < TRAIL_LENGTH - 6; s += 1.1 + drift() * 1.2) {
    const p = trailAtLocal(s);

    for (const side of [-1, 1]) {
      if (drift() < 0.25) continue;
      const out = trailWidth(s) / 2 + 0.15 + drift() * 0.55;
      const x = p.x + Math.cos(p.heading) * out * side + (drift() - 0.5) * 0.4;
      const z = p.z - Math.sin(p.heading) * out * side + (drift() - 0.5) * 0.4;

      if (onBridge(x, z, 3) || riverCut(x, z) > 0.1 || wet(x, z) || excluded(x, z, 0) ||
          trailNear(x, z, 4).distance < trailWidth(s) / 2 + 0.05 ||
          Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) > 0.5) continue;
      plants.push({ specimen: specimens.litter[Math.floor(drift() * specimens.litter.length)]!, at: [x, heightAt(x, z) - 0.018, z], yaw: drift() * 6.28, scale: 0.55 + drift() * 0.4, stiff: -1, cover: false, tint: tintOf(t, 0.7) });
    }
  }

  // Clear mature crowns from the deck and its two approaches after planting.
  // Taking out these trees leaves the rest of the seeded forest in place.
  const density = options.density ?? VEGETATION.density;
  const keep = (group: keyof typeof masks, at: V3, mounted = false) => !excluded(at[0], at[2], 0, mounted) && keepPlacement(masks[group], at) && inPlantingDensity(at, density);
  // The lookout is measured at eye height. Protect the central view from
  // overhanging crowns, including a trunk that stands just behind the eye.
  const lookout = VIEWS[0]!;

  const framesTown = (t: FarTree) => {
    const dx = t.at[0] - lookout.at[0], dz = t.at[2] - lookout.at[1];
    const along = dx * lookout.d[0] + dz * lookout.d[1];
    const across = Math.abs(dx * lookout.d[1] - dz * lookout.d[0]);
    const crown = (t.kind === 'broad' ? 11 : 6) * t.scale;

    return along < -crown || along > 55 || across > crown + 1.8 + Math.max(along, 0) * 0.08;
  };

  const unmaskedCanopy = far.filter(t => !onBridge(t.at[0], t.at[2], t.specimen?.species === 'bamboo' ? 4 : 11));
  const canopy = unmaskedCanopy.filter(t => framesTown(t) && keep('trees', t.at));

  const floor = plants.filter(p => {
    const group = p.specimen.id.startsWith('tree/') ? 'trees' : p.specimen.species === 'fern' ? 'ferns' : 'understory';
    const mounted = p.specimen.species === 'tulsi' || p.specimen.species === 'pothos';

    return keep(group, p.at, mounted);
  });

  // Low leaves can overlap a shrub or a crown. Give this layer its own
  // spacing and seed so the fern carpet never displaces larger plants.
  const runners = rng(seed + 859);
  const floorSpacing = new Spacing(2);

  const softFloor = (x: number, z: number) => {
    if (!floorSpacing.ok(x, z, 1.25)) return;

    if (inYard(x, z, 0) || inPaddy(x, z, 0) || onRoad(x, z, 0.4) || onLane(x, z, 0.2) || inCompound(x, z, 1) || pondQ(x, z) < 1.08) return;

    if (trailNear(x, z, 4).distance < 2.45 || wet(x, z, true) || riverCut(x, z) > 0.5) return;
    floorSpacing.put(x, z, 1.25);
    const row: Planted = { cover: false, specimen: variety(specimens.floor), at: [x, heightAt(x, z), z], scale: 0.85 + runners() * 0.52, yaw: runners() * 6.28, stiff: 1.5, tint: tintOf(runners, 0.65) };

    if (keep('understory', row.at)) floor.push(row);
  };

  for (const host of unmaskedCanopy) {
    const [x, , z] = host.at;

    if (trailNear(x, z, 60).distance > 56 && Math.hypot(x, z) > 140) continue;

    for (let n = 0; n < 8; n++) softFloor(x + (runners() - 0.5) * 9, z + (runners() - 0.5) * 9);
  }

  // Sunlit ground cover continues under the town view and around the glade
  // where tall stems give way to the sightline.
  for (let along = 70; along < 990; along += 0.8) {
    const at = trailAtLocal(along);

    for (const sign of [-1, 1]) {
      const side = sign * (2.5 + runners() * 7);
      softFloor(at.x + Math.cos(at.heading) * side, at.z - Math.sin(at.heading) * side);
    }
  }

  for (let n = 0; n < 480; n++) {
    const a = runners() * 6.28, offset = GLADE.r + runners() * 4;
    softFloor(GLADE.x + Math.cos(a) * offset, GLADE.z + Math.sin(a) * offset);
  }

  // Waist-high regeneration on the open slope beneath the town lookout.
  // The occasional young fruit tree carries a small crown into the middle distance.
  const regrowth = rng(seed + 1209);

  for (let n = 0; n < jungle.townView.regrowth; n++) {
    const along = 15 + regrowth() * 58, off = (regrowth() - 0.5) * (15 + along * 0.45);
    const x = lookout.at[0] + along * lookout.d[0] + off * lookout.d[1];
    const z = lookout.at[1] + along * lookout.d[1] - off * lookout.d[0];

    if (blocked(x, z, 0) || riverCut(x, z) > 0.5 || wet(x, z, true) || trailNear(x, z, 5).distance < 3) continue;
    const at: V3 = [x, heightAt(x, z), z];

    const fruit = regrowth() > 0.38;
    const specimen = fruit ? cashews[n % 2]! : saplings[n % 2]!;
    const row = { specimen, at, scale: (fruit ? 0.21 : 0.46) * (0.8 + regrowth() * 0.65), yaw: regrowth() * 2 * Math.PI, stiff: 1.5, tint: tintOf(regrowth, 0.7) };

    if (keep('trees', at)) floor.push(row);
  }

  // Pair neighbouring mature trunks after thinning so vines retain both hosts.
  const hosts = new Map<string, FarTree>();

  for (const host of canopy) {
    if (host.kind !== 'broad' || host.scale < 1.15 || trailNear(host.at[0], host.at[2], 35).distance > 32) continue;
    const [x, y, z] = host.at;
    const key = Math.floor(x / 9) + ',' + Math.floor(z / 9);
    const other = hosts.get(key);

    if (!other) { hosts.set(key, host); continue; }

    const dx = other.at[0] - x, dz = other.at[2] - z, span = Math.hypot(dx, dz);

    if (span < 3 || span > 9 || Math.abs(y - other.at[1]) > 1.8 || !keep('understory', host.at)) continue;
    const lift = Math.max(y, other.at[1]) + 4.3;
    floor.push({ cover: false, specimen: variety(specimens.lianas), at: [x, lift, z], yaw: Math.atan2(dx, dz), scale: span / 6, stiff: 30, tint: host.tint });
    // The fern clings to one side of the bole where a branch once broke, not skewered on its axis
    const side = host.yaw * 2.3, off = 0.45 * host.scale;
    floor.push({ specimen: variety(specimens.nests), at: [x + Math.sin(side) * off, y + 2.4 + (host.scale - 1.15) * 2, z + Math.cos(side) * off], yaw: side, scale: 0.82, stiff: 30, tint: host.tint });
    hosts.delete(key);
  }

  // A dominant mature crown carries its close neighbours on the distant ridge.
  // Keep palms separate so their fronds still break up the canopy silhouette.
  const crowns = new Map<string, FarTree[]>();

  for (const host of canopy) {
    if (host.kind !== 'broad') continue;
    const [x, y, z] = host.at;
    const key = Math.floor(x / 9) + ',' + Math.floor(z / 9) + ',' + Math.floor(y / 5);
    const group = crowns.get(key);

    if (group) group.push(host);
    else crowns.set(key, [host]);
  }

  for (const group of crowns.values()) {
    if (group.length < 2) continue;
    const tallest = group.reduce((a, b) => a.scale > b.scale ? a : b);

    for (const host of group) host.canopyWidth = host === tallest ? Math.min(1.85, Math.sqrt(group.length)) : 0;
  }

  return { excluded, trees: trees.filter(t => keep('trees', t.at)), plants: floor, far: canopy, walked: tourDistance };
}
