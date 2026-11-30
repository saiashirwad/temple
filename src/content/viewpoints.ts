import { NOTE_AT } from '../world/trail/bungalow.ts';

/** x, z, yaw, pitch, eye height above the ground. Yaw π faces +z, 0 faces -z. */
export type Spot = readonly [number, number, number, number, number];

export interface Viewpoint { name: string; shot: string; at: Spot }

export const SPOTS = {
  tea: { shot: 'tea-shop', name: 'the tea seller', at: [7.0, 32.55, 2.12, 0.18, 1.62] },
  scooter: { shot: 'parked-scooter', name: 'scooter at the tea shop', at: [1.55, 32.1, 2.29, 0.25, 1.3] },
  bicycle: { shot: 'roadster', name: 'bicycle at the bus shelter', at: [-7.0, 31.8, 2.50, 0.25, 1.35] },
  mosque: { shot: 'mosque-gate', name: 'through the mosque gate', at: [-94.2, 29.6, 2.91, -0.16, 1.6] },
  'town-window': { shot: 'town-window', name: 'road beside a concrete sit-out', at: [-29.7, 27.8, 2.78, 0.03, 1.62] },
  'town-soil': { shot: 'town-soil', name: 'packed earth at the temple gate', at: [0.15, 25.2, -0.08, 0.63, 1.62] },
  'trail-soil': { shot: 'trail-soil', name: 'torchlit laterite trail', at: [-8.53, -154.39, 1.73, 0.65, 1.62] },
  'compound-wall': { shot: 'compound-wall', name: 'laterite wall below the tile coping', at: [11.4, 7.85, -1.40, 0.075, 1.62] },
  'temple-steps': { shot: 'temple-steps', name: 'steps at the temple gate', at: [1.9, 24.7, 0.25, 0.29, 1.62] },
  'cut-bank': { shot: 'cut-bank', name: 'laterite cutting on the uphill verge', at: [-175.88, -239.52, 0.634, -0.51, 1.62] },
  outcrop: { shot: 'outcrop', name: 'granite shoulder beside the path', at: [92.85, -137.87, 0.16, 0.10, 1.62] },
  'forest-trail': { shot: 'forest-trail', name: 'under the canopy on the trail', at: [-8.53, -154.39, 1.73, 0.08, 1.62] },
  'forest-hills': { shot: 'forest-hills', name: 'hills above the town', at: [122.8, -128.1, 2.41, 0.16, 48] },
  'forest-soil': { shot: 'forest-soil', name: 'leaf litter under the canopy', at: [-140.4, -115.15, 2.55, 0.91, 1.62] },
  'brook-crossing': { shot: 'brook-crossing', name: 'forest brook crossing', at: [34, -153, 1.25, 0.36, 3.4] },
  'bridge-deck': { shot: 'bridge-deck', name: 'downstream from the bridge deck', at: [-180.08, -115.79, 2.12, 0.78, 10.15] },
  'meadow-edge': { shot: 'meadow-edge', name: 'meadow beside the forest road', at: [-49, -54, 1.25, 0.28, 1.62] },
  'river-strand': { shot: 'river-strand', name: 'from the gravel bar below the bridge', at: [-195.455, -112.333, -1.471, 0.17, 1.62] },
  riverbank: { shot: 'riverbank', name: 'damp riverbank', at: [-175.31, -125.67, 2.14, 0.82, 1.62] },
  rickshaw: { shot: 'parked-rickshaw', name: 'auto outside the shops', at: [10.3, 31.65, 2.24, 0.14, 1.45] },
  nandi: { shot: 'nandi', name: 'Nandi in the prayer pavilion', at: [0.14, -0.26, 3.065, 0.14, 1.91] },
  'trail-wildlife': { shot: 'trail-wildlife', name: 'muntjac on the trail verge', at: [-162.6, -110.8, 0.72, 0.19, 1.10] },
  'river-wildlife': { shot: 'river-wildlife', name: 'riverbank below the bridge', at: [-175.99, -117.92, -2.90, 0.09, 1.5] },
  'town-wildlife': { shot: 'town-wildlife', name: 'ghat parapet at night', at: [18.7, 4.0, -1.17, 0.15, 0.9] },
  'tree-overlook': { shot: 'tree-overlook', name: 'hilltop above town', at: [122.8,-128.1,2.69,0.41,35] },
  'tree-roots': { shot: 'tree-roots', name: 'torch at the bridge banyan', at: [-160.3939, -105.81, 3.14, -0.18, 1.9725] },
  'tree-leaves': { shot: 'tree-leaves', name: 'outer banyan shoot', at: [-159.2788, -112.2148, 2.715, 0.924, 13.9188] },
  'tree-mango': { shot: 'tree-mango', name: 'scanned mango', at: [-185.365, -114.7608, 1.57, -0.2, 4.7866] },
  'tree-coconut': { shot: 'tree-coconut', name: 'scanned coconut', at: [111.4092, -97.1963, 2.5, -0.45, 3.4586] },
  'tree-walk': { shot: 'tree-walk', name: 'walk toward the bridge mango', at: [-150,-114.7,1.57,0.04,1.62] },
  '1': { shot: 'town', name: 'town view', at: [122.8, -128.1, 2.41, 0.06, 1.62] },
  '2': { shot: 'bridge-path', name: 'path before the bridge', at: [-160.5, -113.5, 1.55, 0.18, 1.62] },
  '3': { shot: 'bridge', name: 'bridge', at: [-169.73, -108.86, 0.981, 0.22, 1.62] },
  '4': { shot: 'dung', name: 'dung by the path', at: [-69.66, -139.88, 2.458, 0.45, 1.62] },
  '5': { shot: 'machan', name: 'machan stair', at: [-17.44, -159.78, 0.421, 0.1, 3.8] },
  '6': { shot: 'herd-glade', name: 'herd glade', at: [-114.55, -258.42, -2.05, 0.08, 1.62] },
  '7': { shot: 'herd-close', name: 'herd glade, close', at: [-110.2, -256.1, -2.05, 0.12, 1.62] },
  '8': { shot: 'veranda', name: 'veranda, the note', at: [NOTE_AT.x, NOTE_AT.z + 1.2, 0.186, 0.75, 3.5] },
  '9': { shot: 'chair', name: 'his chair, looking out', at: [20.61, -396.33, 2.792, 0.07, 2.63] },
} satisfies Record<string, Viewpoint>;

function isSpotKey(key: string): key is keyof typeof SPOTS {
  return Object.hasOwn(SPOTS, key);
}

export function spotAt(key: string): Viewpoint | undefined {
  return isSpotKey(key) ? SPOTS[key] : undefined;
}

export function hasTownResidents(shot?: string) {
  return !!shot?.startsWith('town') || shot === 'parked-rickshaw' || shot === 'parked-scooter' || shot === 'tea-shop';
}
