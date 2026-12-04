// The furnishing kit for the insides of the town's houses (docs/research/kerala-house-interiors.md,
// src/content/interiors.ts): one builder per thing a Palakkad village house had around 2005, at
// its real size in metres, low in polygons but shaped and worn so it holds up at 2 m under a tube
// light. Built at bake time into the houses' own builders; every variation (colours, wear, what
// is left on top) comes from the plot's seeded dice `r`, never at play.
//
// Every builder is `(b, r, at, yaw, opts)` and draws in its own frame at `at` turned by `yaw`:
// the back (the side that goes to a wall) toward -z, the front +z, y up from where it is mounted
// (`PROP_MOUNT`: the floor, the foot of a wall with the wall at z = 0, a ceiling point with the
// thing hanging below, or a table top). Big furniture is solid; small things are built `open`,
// for the walker to step over or ignore. `INTERIOR_KIT` lists each with its footprint.

export type { Opts, PropFn } from './shared.ts';

export { cot, ropeCot, almirah, trunk, teakSofa, rexineSofa, easyChair, bench, woodChair, plasticChair, teapoy, diningTable, studyTable, showcase, tvStand, sewingMachine, pathayam, wallShelf } from './furniture.ts';

export { aduppu, threeStoneHearth, gasSlab, vesselRack, ammikkallu, ural, chirava, wetGrinder, mixie, uruli, chembu, kalam, waterPot, bucketMug, broom, firewood, riceSack, coconutHeap } from './kitchen.ts';

export { wickHeight, nilavilakku, kindi, poojaShelf, sacredHeart, crucifix, calligraphy, rehalQuran, prayerMatRolled } from './prayer.ts';

export { calendar, wallClock, pendulumClock, familyPhotos, mirrorShelf, tubeLight, wallBulb, pendantBulb, ceilingFan, switchBoard, umbrellaNail, clothesLine } from './walls.ts';

export { teaGlassOn, newspaperOn, radio, cassettePlayer, invitations, schoolBagDown, slippers, towelChair, payaRolled, sleepingMat, chimmini, mosquitoCoil, bharani } from './signs-of-life.ts';

export { dampFoot, sootAbove } from './wear.ts';

export { type PropSpec, INTERIOR_KIT, interiorLamp, placeProp, type Rolled, rollRoom, rollRoomLight } from './kit.ts';
