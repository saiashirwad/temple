// One quality tier for the whole game, chosen once at start-up: a phone (touch screen, or the
// `phone` boot switch) gets shorter draw distances, fewer samples and smaller particle pools; a
// desktop keeps everything as it was tuned. `desktop` forces the desktop tier on a touch device.
// None of the knobs costs mesh-pool slots or changes the forest layout (RNG order).

import { GROUND_GRID } from '../world/ground-grid.ts';
import { boot } from '../game/boot.ts';

const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
export const phone = boot.has('phone') || (!boot.has('desktop') && coarse);

const DESKTOP = {
  /** ground.ts: cells across the terrain grid. */
  groundN: GROUND_GRID.desktop,
  /** scene.ts: grass reach and its fade, metres. */
  grassTo: 38,
  grassFade: 10,
  /** scene.ts: undergrowth reach and its fade, metres. */
  underTo: 24,
  underFade: 6,
  /** scene.ts: distance where trees swap mesh for card. */
  lod: 22,
  lodFade: 16,
  /** scene.ts: extra mesh reach per metre of tree height. A tall crown fills more of the
   * screen, so its portrait would be magnified sooner: it keeps its mesh further out. */
  lodPerMetre: 0.8,
  /** scene.ts: distance where a merged grove takes over from its individual crowns. */
  clusterTo: 160,
  /** scene.ts: moon shadow cascade reach. */
  shadowFar: 70,
  /** atmosphere.ts: moon-shaft march steps and lamp halos. */
  steps: 12,
  halos: 12,
  /** pond.ts: the mirror pass's resolution scale. */
  mirrorScale: 0.4,
  /** tex.ts: sampler anisotropy. */
  anisotropy: 8,
  /** air.ts: particle capacities and stream rates, as a share of the desktop ones. */
  air: 1,
};

const PHONE: typeof DESKTOP = {
  groundN: GROUND_GRID.phone,
  grassTo: 24,
  grassFade: 6,
  underTo: 18,
  underFade: 5,
  lod: 19,
  lodFade: 16,
  lodPerMetre: 0.4,
  clusterTo: 106,
  shadowFar: 50,
  steps: 5,
  halos: 6,
  mirrorScale: 0.25,
  anisotropy: 4,
  air: 0.5,
};

export const Q: Readonly<typeof DESKTOP> = phone ? PHONE : DESKTOP;
