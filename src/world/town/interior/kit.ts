// The interior kit itself: every builder with its footprint and light, placing a prop with its
// lamp, and rolling what a room holds tonight from src/content/interiors.ts.

import type { Builder, V3 } from '../../../render/geo.ts';
import type { Lamp } from '../../../render/flicker.ts';
import { INTERIOR_LIGHTS, type InteriorProp, type LightId, type Place, ROOM_DRESS, type RoomKind } from '../../../content/interiors.ts';
import type { Faith, HouseKind } from '../town.ts';
import { flag, num, type Opts, type PropFn } from './shared.ts';
import { almirah, bench, cot, diningTable, easyChair, pathayam, plasticChair, rexineSofa, ropeCot, sewingMachine, showcase, studyTable, teakSofa, teapoy, trunk, tvStand, wallShelf, woodChair } from './furniture.ts';
import { aduppu, ammikkallu, broom, bucketMug, chembu, chirava, coconutHeap, firewood, gasSlab, kalam, mixie, riceSack, threeStoneHearth, ural, uruli, vesselRack, waterPot, wetGrinder } from './kitchen.ts';
import { calligraphy, crucifix, kindi, nilavilakku, poojaShelf, prayerMatRolled, rehalQuran, sacredHeart, wickHeight } from './prayer.ts';
import { calendar, ceilingFan, clothesLine, familyPhotos, mirrorShelf, pendantBulb, pendulumClock, switchBoard, tubeLight, umbrellaNail, wallBulb, wallClock } from './walls.ts';
import { bharani, cassettePlayer, chimmini, invitations, mosquitoCoil, newspaperOn, payaRolled, radio, schoolBagDown, sleepingMat, slippers, teaGlassOn, towelChair } from './signs-of-life.ts';

export interface PropSpec {
  build: PropFn;
  /** The footprint in the prop's own frame (yaw 0, `at` at the origin), metres. */
  min: V3;
  max: V3;
  /** The light it carries, if it is lit, and where (its own frame), for `propLamp`. */
  lamp?: (o: Opts) => { light: LightId; at: V3; seed: number } | null;
}

const lit = (o: Opts, dflt: boolean) => flag(o, 'lit', dflt);

/** Every builder with its footprint, by the names `src/content/interiors.ts` uses. */
export const INTERIOR_KIT: Record<InteriorProp, PropSpec> = {
  cot: { build: cot, min: [-0.97, 0, -0.69], max: [0.97, 1.96, 0.69] },
  ropeCot: { build: ropeCot, min: [-0.94, 0, -0.42], max: [0.94, 0.5, 0.42] },
  almirah: { build: almirah, min: [-0.46, 0, -0.27], max: [0.46, 2.3, 0.3] },
  trunk: { build: trunk, min: [-0.38, 0, -0.22], max: [0.38, 0.37, 0.24] },
  teakSofa: { build: teakSofa, min: [-1.0, 0, -0.4], max: [1.0, 0.88, 0.4] },
  rexineSofa: { build: rexineSofa, min: [-1.0, 0, -0.4], max: [1.0, 0.85, 0.4] },
  easyChair: { build: easyChair, min: [-0.32, 0, -0.62], max: [0.32, 0.98, 0.64] },
  bench: { build: bench, min: [-0.76, 0, -0.16], max: [0.76, 0.46, 0.16] },
  woodChair: { build: woodChair, min: [-0.24, 0, -0.26], max: [0.24, 0.94, 0.25] },
  plasticChair: { build: plasticChair, min: [-0.3, 0, -0.3], max: [0.3, 0.85, 0.3] },
  teapoy: { build: teapoy, min: [-0.38, 0, -0.23], max: [0.38, 0.43, 0.23] },
  diningTable: { build: diningTable, min: [-0.64, 0, -0.92], max: [0.64, 0.97, 0.92] },
  studyTable: { build: studyTable, min: [-0.46, 0, -0.26], max: [0.46, 0.95, 0.26] },
  showcase: { build: showcase, min: [-0.62, 0, -0.21], max: [0.62, 1.71, 0.22] },
  tvStand: { build: tvStand, min: [-0.41, 0, -0.23], max: [0.41, 1.21, 0.23], lamp: (o) => (flag(o, 'on') ? { light: 'tv', at: [0, 0.85, 0.45], seed: num(o, 'seed', 0.07) } : null) },
  sewingMachine: { build: sewingMachine, min: [-0.46, 0, -0.23], max: [0.46, 1.1, 0.23] },
  pathayam: { build: pathayam, min: [-1.02, 0, -0.47], max: [1.02, 1.16, 0.48] },
  wallShelf: { build: wallShelf, min: [-0.41, 1.3, 0], max: [0.41, 1.75, 0.23] },
  aduppu: { build: aduppu, min: [-0.96, 0, -0.33], max: [0.96, 2.96, 0.8], lamp: (o) => (flag(o, 'fire') ? { light: 'chimmini', at: [-0.32, 0.45, 0.45], seed: num(o, 'seed', 0.21) } : null) },
  threeStoneHearth: { build: threeStoneHearth, min: [-0.3, 0, -0.27], max: [0.3, 0.5, 0.4], lamp: (o) => (flag(o, 'fire') ? { light: 'chimmini', at: [0, 0.2, 0.15], seed: num(o, 'seed', 0.24) } : null) },
  gasSlab: { build: gasSlab, min: [-0.76, 0, -0.31], max: [0.76, 1.42, 0.31] },
  vesselRack: { build: vesselRack, min: [-0.47, 0.9, 0], max: [0.47, 1.8, 0.25] },
  ammikkallu: { build: ammikkallu, min: [-0.26, 0, -0.16], max: [0.26, 0.2, 0.16] },
  ural: { build: ural, min: [-0.18, 0, -0.23], max: [0.33, 1.6, 0.18] },
  chirava: { build: chirava, min: [-0.27, 0, -0.12], max: [0.4, 0.23, 0.25] },
  wetGrinder: { build: wetGrinder, min: [-0.19, 0, -0.17], max: [0.19, 0.42, 0.18] },
  mixie: { build: mixie, min: [-0.12, 0, -0.09], max: [0.13, 0.41, 0.1] },
  uruli: { build: uruli, min: [-0.34, 0, -0.3], max: [0.34, 0.14, 0.3] },
  chembu: { build: chembu, min: [-0.13, 0, -0.13], max: [0.13, 0.24, 0.13] },
  kalam: { build: kalam, min: [-0.2, 0, -0.2], max: [0.2, 0.37, 0.2] },
  waterPot: { build: waterPot, min: [-0.16, 0, -0.16], max: [0.16, 0.43, 0.16] },
  bucketMug: { build: bucketMug, min: [-0.17, 0, -0.17], max: [0.33, 0.39, 0.17] },
  broom: { build: broom, min: [-0.16, 0, 0], max: [0.16, 0.76, 0.2] },
  firewood: { build: firewood, min: [-0.5, 0, -0.27], max: [0.5, 0.43, 0.27] },
  riceSack: { build: riceSack, min: [-0.5, 0, -0.25], max: [0.5, 0.73, 0.25] },
  coconutHeap: { build: coconutHeap, min: [-0.56, 0, -0.56], max: [0.56, 0.5, 0.56] },
  nilavilakku: { build: nilavilakku, min: [-0.17, 0, -0.17], max: [0.17, 1.1, 0.17], lamp: (o) => (lit(o, false) ? { light: 'nilavilakku', at: [0, 0.03 + wickHeight(num(o, 'height', 0.6)), 0], seed: num(o, 'seed', 0.31) } : null) },
  poojaShelf: { build: poojaShelf, min: [-0.36, 0.95, 0], max: [0.36, 1.62, 0.26], lamp: (o) => (lit(o, false) ? { light: 'nilavilakku', at: [0.24, num(o, 'y', 1.15) + 0.015 + wickHeight(0.3), 0.17], seed: num(o, 'seed', 0.29) } : null) },
  kindi: { build: kindi, min: [-0.08, 0, -0.08], max: [0.13, 0.21, 0.08] },
  sacredHeart: { build: sacredHeart, min: [-0.22, 1.45, 0], max: [0.27, 2.19, 0.12], lamp: (o) => ({ light: 'sacredHeart', at: [0, num(o, 'y', 1.85) - 0.32, 0.08], seed: num(o, 'seed', 0.05) }) },
  crucifix: { build: crucifix, min: [-0.1, 1.55, 0], max: [0.12, 1.91, 0.04] },
  calligraphy: { build: calligraphy, min: [-0.28, 1.6, 0], max: [0.28, 2.1, 0.06] },
  rehalQuran: { build: rehalQuran, min: [-0.16, 0, -0.12], max: [0.16, 0.21, 0.12] },
  prayerMatRolled: { build: prayerMatRolled, min: [-0.35, 0, -0.13], max: [0.35, 0.69, 0.06] },
  calendar: { build: calendar, min: [-0.22, 1.25, 0], max: [0.22, 1.98, 0.04] },
  wallClock: { build: wallClock, min: [-0.16, 1.94, 0], max: [0.16, 2.26, 0.05] },
  pendulumClock: { build: pendulumClock, min: [-0.18, 1.5, 0], max: [0.18, 2.3, 0.14] },
  familyPhotos: { build: familyPhotos, min: [-0.55, 1.75, 0], max: [0.55, 2.3, 0.12] },
  mirrorShelf: { build: mirrorShelf, min: [-0.21, 1.25, 0], max: [0.21, 1.77, 0.13] },
  tubeLight: { build: tubeLight, min: [-0.71, 2.36, 0], max: [0.63, 2.45, 0.07], lamp: (o) => (lit(o, true) ? { light: 'tube', at: [0, num(o, 'y', 2.4) - 0.1, 0.25], seed: num(o, 'seed', 0.13) } : null) },
  wallBulb: { build: wallBulb, min: [-0.06, 2.22, 0], max: [0.06, 2.37, 0.16], lamp: (o) => (lit(o, true) ? { light: flag(o, 'zero') ? 'zero' : 'bulb', at: [0, num(o, 'y', 2.3) - 0.08, 0.22], seed: num(o, 'seed', 0.17) } : null) },
  pendantBulb: { build: pendantBulb, min: [-0.05, -0.59, -0.05], max: [0.05, 0, 0.05], lamp: (o) => (lit(o, true) ? { light: 'bulb', at: [0, -num(o, 'drop', 0.45) - 0.15, 0], seed: num(o, 'seed', 0.19) } : null) },
  ceilingFan: { build: ceilingFan, min: [-0.61, -0.52, -0.61], max: [0.61, 0, 0.61] },
  switchBoard: { build: switchBoard, min: [-0.14, 1.27, 0], max: [0.14, 2.7, 0.06] },
  umbrella: { build: umbrellaNail, min: [-0.08, 0.75, 0], max: [0.08, 1.75, 0.13] },
  clothesLine: { build: clothesLine, min: [-1.2, 0.95, 0.27], max: [1.2, 1.98, 0.43] },
  teaGlass: { build: teaGlassOn, min: [-0.07, 0, -0.07], max: [0.07, 0.13, 0.07] },
  newspaper: { build: newspaperOn, min: [-0.24, 0, -0.24], max: [0.24, 0.02, 0.24] },
  radio: { build: radio, min: [-0.14, 0, -0.06], max: [0.23, 0.43, 0.06] },
  cassettePlayer: { build: cassettePlayer, min: [-0.22, 0, -0.06], max: [0.33, 0.43, 0.06] },
  invitations: { build: invitations, min: [-0.33, 1.7, 0], max: [0.33, 1.98, 0.07] },
  schoolBag: { build: schoolBagDown, min: [-0.17, 0, -0.07], max: [0.24, 0.41, 0.14] },
  slippers: { build: slippers, min: [-0.75, 0, -0.2], max: [0.75, 0.04, 0.5] },
  towelChair: { build: towelChair, min: [-0.26, 0, -0.29], max: [0.26, 0.95, 0.25] },
  payaRolled: { build: payaRolled, min: [-0.24, 0, 0], max: [0.24, 0.92, 0.26] },
  sleepingMat: { build: sleepingMat, min: [-0.95, 0, -0.52], max: [0.95, 0.1, 0.52] },
  mosquitoCoil: { build: mosquitoCoil, min: [-0.065, 0, -0.065], max: [0.065, 0.02, 0.065] },
  bharani: { build: bharani, min: [-0.17, 0, -0.17], max: [0.17, 0.43, 0.17] },
  chimmini: { build: chimmini, min: [-0.05, 0, -0.05], max: [0.05, 0.2, 0.05], lamp: (o) => (lit(o, true) ? { light: 'chimmini', at: [0, 0.12, 0], seed: num(o, 'seed', 0.27) } : null) },
};

/**
 * A lamp for the scene's light table, from a light in src/content/interiors.ts, at `at` in the
 * builder's current frame (inside a house's or a prop's `with`). `seed` matches the glowing
 * surface's flicker seed.
 */
export function interiorLamp(b: Builder, light: LightId, at: V3, seed = 0): Lamp {
  const l = INTERIOR_LIGHTS[light];

  return { position: b.worldPoint(at), color: [l.color[0], l.color[1], l.color[2]], intensity: l.intensity, range: l.range, kind: l.kind, seed };
}

/**
 * Builds prop `name` at `at`, `yaw` and returns its lamp, if it carries a lit one, placed where
 * its flame or bulb is: the one call the house shells need for a lit thing.
 */
export function placeProp(b: Builder, r: () => number, name: InteriorProp, at: V3, yaw: number, opts: Opts = {}): Lamp | null {
  const spec = INTERIOR_KIT[name];
  spec.build(b, r, at, yaw, opts);
  const l = spec.lamp?.(opts);

  if (!l) return null;
  let lamp: Lamp | null = null;
  b.with({ at, yaw }, () => {
    lamp = interiorLamp(b, l.light, l.at, l.seed);
  });

  return lamp;
}

/** One thing a room holds, rolled from its inventory: what, where, with which options. */
export interface Rolled {
  prop: InteriorProp;
  place: Place;
  opts: Opts;
}

/**
 * What a room of `kind` in a `house` of a `faith` household holds tonight, rolled from
 * ROOM_DRESS with the plot's own dice `r`: faith and kind filters applied, counts expanded, one
 * of each group. The shells place the result; the order is the inventory's (big things first).
 */
export function rollRoom(kind: RoomKind, house: HouseKind, faith: Faith, r: () => number): Rolled[] {
  const out: Rolled[] = [];
  const taken = new Set<string>();

  for (const it of ROOM_DRESS[kind].items) {
    if (it.faith && !it.faith.includes(faith)) continue;

    if (it.kinds && !it.kinds.includes(house)) continue;

    if (it.group && taken.has(it.group)) continue;

    if (r() >= it.p) continue;

    if (it.group) taken.add(it.group);
    const [lo, hi] = it.count ?? [1, 1];
    const n = lo + Math.floor(r() * (hi - lo + 1));

    for (let i = 0; i < n; i++) out.push({ prop: it.prop, place: it.place, opts: { ...it.opts, seed: Math.round(r() * 45) / 100 } });
  }

  return out;
}

/** The light a room has on at 7 PM, the first of its lights that rolls true, or none. */
export function rollRoomLight(kind: RoomKind, house: HouseKind, r: () => number) {
  for (const l of ROOM_DRESS[kind].lights) if ((!l.kinds || l.kinds.includes(house)) && r() < l.p) return l;

  return null;
}
