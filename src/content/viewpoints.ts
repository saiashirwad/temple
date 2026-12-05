import { NOTE_AT } from '../world/trail/bungalow.ts';

/** x, z, yaw, pitch, eye height above the ground. Yaw π faces +z, 0 faces -z. */
export type Spot = readonly [number, number, number, number, number];

interface Viewpoint { name: string; shot: string; at: Spot }

export const SPOTS = {
  tea: { shot: 'tea-shop', name: 'the tea seller', at: [7.0, 32.55, 2.12, 0.18, 1.62] },
  scooter: { shot: 'parked-scooter', name: 'scooter at the tea shop', at: [1.55, 32.1, 2.29, 0.25, 1.3] },
  bicycle: { shot: 'roadster', name: 'bicycle at the bus shelter', at: [-7.0, 31.8, 2.50, 0.25, 1.35] },
  // Standing in the bus's lane at the temple end of the shops, facing back along the road the bus comes by
  'town-road': { shot: 'town-road', name: 'standing in the road, the bus coming', at: [-8, 27.75, 1.5708, 0.04, 1.62] },
  // The two places of worship from the road at night, the town loaded round them (a shot named
  // town-* loads its residents): ?preset=mosque and ?preset=church. The mosque through its gate arch;
  // the church straight on from the far lane, its gate arch framing the granite cross and candles,
  // the wayside shrine lit beside it and the facade's door lamp above
  mosque: { shot: 'town-mosque', name: 'through the mosque gate', at: [-94.2, 29.6, 2.91, -0.16, 1.6] },
  church: { shot: 'town-church', name: 'the church from the road', at: [88, 42, 0, -0.1, 1.62] },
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
  // Letter keys for close views a test browser can reach with one chord (` then the letter)
  q: { shot: 'tea-shop', name: 'the tea seller', at: [7.0, 32.55, 2.12, 0.18, 1.62] },
  e: { shot: 'town-window', name: 'road beside a concrete sit-out', at: [-29.7, 27.8, 2.78, 0.03, 1.62] },
  r: { shot: 'temple-steps', name: 'steps at the temple gate', at: [1.9, 24.7, 0.25, 0.29, 1.62] },
  y: { shot: 'forest-trail', name: 'under the canopy on the trail', at: [-8.53, -154.39, 1.73, 0.08, 1.62] },
  u: { shot: 'brook-crossing', name: 'forest brook crossing', at: [34, -153, 1.25, 0.36, 3.4] },
  a: { shot: 'trail-steps', name: 'laterite steps on the climb below the outcrop', at: [96.34, -137.63, 1.485, 0.42, 1.62] },
  l: { shot: 'temple-arch', name: 'the temple arch from the road', at: [1.2, 36.5, 0.03, -0.12, 1.62] },
  s: { shot: 'hut-door', name: 'a laterite hut, its curtained door', at: [-35.45, 18.48, 6.273, 0.1, 1.62] },
  v: { shot: 'banyan-bark', name: 'the temple banyan, close', at: [-17.0, 24.5, 0.494, -0.05, 1.62] },
  z: { shot: 'river-strand', name: 'from the gravel bar below the bridge', at: [-195.455, -112.333, -1.471, 0.17, 1.62] },
  // Just inside the front doors of a lit old (Christian) house and a lit concrete (Hindu) house, looking in
  H: { shot: 'old-house-in', name: 'inside an old tiled house', at: [-50.4, 7.4, -0.02, 0.12, 2.1] },
  K: { shot: 'concrete-house-in', name: 'inside a concrete house', at: [-68.8, 11.5, 0.01, 0.12, 2.1] },
  // Inside the church's great door looking up the nave to the altar (yaw 0 faces -z), and inside
  // the mosque hall from its east end looking west to the mihrab (Kerala's qibla is west; yaw pi/2 faces -x)
  C: { shot: 'church-nave', name: 'inside the church', at: [88, 15.5, 0, 0.06, 1.62] },
  M: { shot: 'mosque-hall', name: 'inside the mosque', at: [-91.6, 48.6, 1.5708, 0.04, 1.62] },
  R: { shot: 'river-approach', name: 'the path down to the river', at: [-163.5, -113.54, 1.561, 0.12, 1.62] },
  // People at home at 7 PM (npc-homes.ts): a woman crouched at the nilavilakku by the tharavad's
  // door; inside it, two at the dining table under the tube; an old man by the radio in a
  // Christian front room; a woman at Mary's candles in the church's left aisle
  T: { shot: 'town-door-lamp', name: 'the lamp at the tharavad door', at: [-36.27, -16.6, 1.845, 0.12, 3.1] },
  O: { shot: 'town-dining', name: 'at the tharavad dining table', at: [-45.11, -15.89, 2.6, 0.2, 3.12] },
  N: { shot: 'town-radio', name: 'the old man by the radio', at: [77.71, 67.75, -1.897, 0.15, 2.47] },
  P: { shot: 'town-church-candles', name: "at Mary's candles", at: [84.4, 1.1, 0.559, 0.1, 3.4] },
  // From the road bank at the paddy's edge, looking north-west over the flooded plots to the pump
  // house's bulb, the scarecrow and the main bund's log bridge
  F: { shot: 'paddy-edge', name: 'the paddy from the road bank', at: [-150, 30, 0.53, 0.15, 1.62] },
  // The temple tank at night: from the head of the bathing steps down to the little lamp left
  // burning on the lowest dry step, the kindi and soap by the water, the towel on the top tread
  G: { shot: 'town-ghat', name: 'the bathing steps at night', at: [22.2, -0.8, -2.0, 0.5, 1.62] },
  // The serpent grove from the lane, through the gap in its wall: the naga stones on their thara
  // under the dark trees, the one stone lamp burning before them
  S: { shot: 'town-kavu', name: 'the serpent grove through its gap', at: [-31.1, -9.3, -1.41, 0.12, 1.62] },
  // The junction from the tharavad lane's mouth, looking east up the road: the flags at the
  // corners, the paper flags strung across, the slogan wall, the bus shed's dying tube, the PCO
  // booth and the bakery's night bulb beyond (junction.ts)
  J: { shot: 'town-junction', name: 'the junction and its bus stop', at: [-31, 25.0, 4.124, 0.0, 1.62] },
  // Close in front of the bakery, shutter half down, its jars and cake case under the night
  // bulb, the shut PCO booth to its left
  B: { shot: 'town-bakery', name: 'the bakery, shutter half down', at: [-11.2, 31.0, 2.993, 0.1, 1.62] },
  // Across the road from the compound wall: this year's party panel over last election's
  E: { shot: 'town-slogans', name: 'the slogan wall at the junction', at: [-24.85, 26.8, 3.1416, 0.05, 1.62] },
  // The forest bungalow's back yard from beside the house: the cook's outhouse kitchen, smoke from
  // its chimney and the embers' glow through the door, the well and its pulley, the washing line
  c: { shot: 'bungalow-yard', name: "the cook's kitchen and the well", at: [33.66, -397.14, -0.199, 0.1, 1.62] },
  // Coming up the last of the path to the bungalow's bamboo gate: the barbed-wire fence, the
  // Department's board, the old jeep in the yard, the veranda lantern beyond
  o: { shot: 'bungalow-gate', name: 'the bungalow gate from the path', at: [20.51, -384.36, -0.573, 0.06, 1.62] },
  i: { shot: 'bridge-deck', name: 'downstream from the bridge deck', at: [-180.08, -115.79, 2.12, 0.78, 10.15] },
  // Places beside the forest path (world/trail/trail-sites.ts), each from the path or its edge
  A: { shot: 'trail-watchtower', name: 'the old steel watchtower above the path', at: [119.078, -136.274, 0.334, -0.507, 1.62] },
  Y: { shot: 'trail-warning-board', name: 'the elephant warning board', at: [-45.06, -141.292, 2.077, 0.011, 1.62] },
  L: { shot: 'trail-salt-lick', name: 'the salt lick of pawed red earth', at: [-111.686, -125.523, -2.749, 0.256, 1.62] },
  I: { shot: 'trail-fig-shrine', name: 'the shrine inside the strangler fig', at: [-218.657, -188.967, 2.22, 0.051, 1.62] },
  V: { shot: 'trail-claw-marks', name: 'sloth bear claw marks on a fig', at: [-187.49, -226.207, -2.424, 0.367, 1.62] },
  Z: { shot: 'trail-hunter-hide', name: 'the fallen hunter\'s hide in its tree', at: [-62.164, -244.56, -2.873, -0.125, 1.62] },
  Q: { shot: 'trail-glow-log', name: 'the log with glowing fungus', at: [-5.019, -318.661, 1.507, 0.189, 1.1] },
  U: { shot: 'trail-falls', name: 'the falls pool below the last brook', at: [-8.973, -339.616, -1.04, 0.124, 1.62] },
  'torn-bamboo': { shot: 'trail-torn-bamboo', name: 'bamboo the herd tore into', at: [-87.033, -135.936, 1.005, 0.154, 1.62] },
  'tusk-tree': { shot: 'trail-tusk-tree', name: 'bark stripped by tusks', at: [-94.912, -129.087, -2.965, 0.105, 1.62] },
  // The season on the houses (village.ts), named only (every chord key is taken): reached with
  // ?scenario=world.walk&shot=<shot>. Thrikarthika's clay lamps on an old house's wall, gate posts
  // and steps, and on a concrete house's (its TV-lit front room behind the steps); the cooker's
  // steam puffing from a kitchen window, the Sabarimala black mundu on the line beside it; a
  // paper star on a Christian sit-out, its front room lit blue by the TV; the temple loudspeaker
  'karthika-old': { shot: 'town-karthika-old', name: 'Karthika lamps on an old house', at: [130.4, 19.97, -0.096, 0.1, 1.62] },
  'karthika-concrete': { shot: 'town-karthika-concrete', name: 'Karthika lamps and a TV-lit room', at: [-104.2, 21.9, 0.064, 0.1, 1.62] },
  'cooker-steam': { shot: 'town-cooker-steam', name: 'steam from a kitchen window, the pilgrim\'s mundu', at: [-74.0, 12.5, -0.165, -0.05, 1.62] },
  'advent-star': { shot: 'town-advent-star', name: 'a paper star on a Christian sit-out', at: [116.12, 24.64, 0.019, 0.0, 1.62] },
  'temple-horn': { shot: 'town-temple-horn', name: 'the temple loudspeaker on its pole', at: [10.0, 26.0, -0.365, -0.45, 1.62] },
  // The school south of the temple (school.ts) and the church's yard and cemetery (church.ts), named
  // only (no chord key is free): from inside the school gate across the red-earth yard, the flagpole
  // and the name board to the veranda under its one bulb; from the veranda in at class I's open door
  // (benches and desks, the board, the map, Gandhi); down the cemetery's rows from its north end,
  // candles lit on three graves, the fresh ones with their wreaths; close over the candles and the
  // pooled wax at the foot of the granite cross
  'school-yard': { shot: 'town-school-yard', name: 'the L.P. school from its gate', at: [-10, -50, -0.876, 0.04, 1.62] },
  'school-class': { shot: 'town-school-class', name: 'in at the open door of class I', at: [0.6, -54.45, -1.5708, 0.1, 2.31] },
  cemetery: { shot: 'town-cemetery', name: 'the church cemetery, candles on the graves', at: [78.62, 5.7, 0, 0.22, 1.62] },
  kalkurishu: { shot: 'town-kalkurishu', name: 'candles and wax at the foot of the granite cross', at: [88.6, 27.9, 0, 0.5, 1.62] },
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
