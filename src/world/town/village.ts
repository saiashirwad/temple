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

import { Builder, hex, mapV3, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp } from './temple.ts';
import { M } from '../../content/world.ts';
import { INTERIOR_CEILINGS, INTERIOR_WALLS, ROOM_DRESS, SEASON, type InteriorProp } from '../../content/interiors.ts';
import { placeProp } from './interior-props.ts';
import { heightAt, onRoad, pondQ, roadZ } from '../terrain.ts';
import { CHURCH, inYard, LANES, MOSQUE, PLOTS, yardBounds, porchDepth, plotPoint, type Plot } from './town.ts';
import { poleOffset, roadPoles } from './street.ts';
import { buildChurch } from './church.ts';
import { buildSchool } from './school.ts';
import { slipperPairs } from './clutter.ts';
import { buildMosque } from './mosque.ts';
import { buildBungalow } from '../trail/bungalow.ts';
import { buildRiver } from '../trail/bridge.ts';
import { buildJungle } from '../trail/jungle.ts';
import { buildTrailSites } from '../trail/trail-sites.ts';
import { buildMachans } from '../trail/machan.ts';
import { buildPaddy } from './paddy.ts';
import { trailDistance } from '../trail/trail.ts';
import { houseShell, roofUnder, roofUnderY, wallToRoof, type ShellSpec, type WinIn, type WinState } from './house-shell.ts';

const WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [2.6, 1.5, 0.55], pattern: P.BULB };
const TUBE_WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [1.6, 2.1, 2.2], pattern: P.TUBE };
const TV_WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [1.1, 1.3, 1.7], pattern: P.TV };
const BULB: Mat = { color: [0, 0, 0], roughness: 1, emission: [12, 7, 2.6], pattern: P.BULB };
const CFL: Mat = { color: [0, 0, 0], roughness: 1, emission: [7, 8, 8.5], pattern: P.TUBE };
const GLOBE: Mat = { color: [0, 0, 0], roughness: 1, emission: [4.5, 3.6, 2.4], pattern: P.BULB };
const ROOM: Mat = { color: hex(0x0a0806), roughness: 1, pattern: P.PLAIN };
const scaled = (m: Mat, k: number): Mat => ({ ...m, emission: [m.emission![0] * k, m.emission![1] * k, m.emission![2] * k] });
const paint = (h: number): Mat => ({ color: hex(h), roughness: 0.8, pattern: P.PAINT });

export const H = {
  oxide: { color: hex(0x6a2216), roughness: 0.3, pattern: P.PLAIN },
  ceramic: { color: hex(0xb8ae9c), roughness: 0.2, pattern: P.PLAIN },
  glass: { color: hex(0x0b0d10), roughness: 0.08, pattern: P.GLASS },
  grill: { color: hex(0x1c1e20), roughness: 0.5, metallic: 0.6, pattern: P.STEEL },
  tank: { color: hex(0x121212), roughness: 0.45, pattern: P.PLAIN },
  rust: { color: hex(0x6a4a36), roughness: 0.6, metallic: 0.45, pattern: P.TIN },
  asbestos: { color: hex(0x7c7a74), roughness: 0.85, pattern: P.TIN },
  shutterBlue: { color: hex(0x2a5068), roughness: 0.6, pattern: P.WOOD },
  shutterGreen: { color: hex(0x2e5a3a), roughness: 0.6, pattern: P.WOOD },
  husk: { color: hex(0x4a3020), roughness: 0.95, pattern: P.CLOTH },
  firewood: { color: hex(0x4a3828), roughness: 0.9, pattern: P.WOOD },
  rope: { color: hex(0x5a4a34), roughness: 0.9, pattern: P.CLOTH },
  sheet: { color: hex(0xa88a5a), roughness: 0.55, pattern: P.CLOTH, doubleSided: true },
  tulsiThara: { color: hex(0xd8cfc0), roughness: 0.85, pattern: P.PLASTER },
  broom: { color: hex(0x9a8458), roughness: 0.9, pattern: P.WOOD },
} satisfies Record<string, Mat>;

const CLOTHS: Mat[] = [0xb8261b, 0x2a5a9a, 0xd8d2c4, 0xc89a2a, 0x3a7a4a, 0x8a2a6a, 0xd87a3a].map((h) => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true }));
const lime = (h: number): Mat => ({ color: hex(h), roughness: 0.85, pattern: P.PLASTER });

// Old houses as a Palakkad village has them: mostly limewash (fresh white, gone grey, or blued
// with neelam), a pale green or a yellow-ochre wash, and some never plastered at all
const OLD_WALLS: Mat[] = [M.plaster, lime(0xe2dccb), lime(0xd2cab6), lime(0xcdd8dc), lime(0xc2cfb0), M.ochre, lime(0xdcc088), paint(0xd8c8a0), paint(0xb8c8b0), M.laterite];
const BRIGHT: Mat[] = [paint(0xe8b48a), paint(0xa8d0b0), paint(0x9cc4d8), paint(0xe0a8b8), paint(0xe8d870), paint(0xb8a8d0), paint(0xe8e4da), paint(0xf0c890)];
const GREENS: Mat[] = [paint(0x7ab08a), paint(0x9ad0a0), paint(0xe8e4da)];
const TRIM = paint(0xece8de);
const POLE: Mat = { color: hex(0x8c8a84), roughness: 0.9, pattern: P.CONCRETE };
const INSULATOR: Mat = { color: hex(0xd8d4c8), roughness: 0.3, pattern: P.PLAIN };

/**
 * A wall or roof colour as years of sun and monsoon leave it: a little darker or faded toward
 * grey, every house its own way (the colour goes per vertex, so no new mesh).
 */
const weathered = (m: Mat, r: () => number, by = 1): Mat => {
  const dark = 1 - r() * 0.14 * by;
  const fade = r() * 0.28 * by;
  const g = (m.color[0] + m.color[1] + m.color[2]) / 3;

  return { ...m, color: mapV3(m.color, (v) => (v * (1 - fade) + g * 0.92 * fade) * dark) };
};

/** The black-green mould the monsoon leaves on a wall: the wall's own colour, gone dark. */
const mould = (m: Mat): Mat => ({ ...m, color: [m.color[0] * 0.42, m.color[1] * 0.46, m.color[2] * 0.38] });

interface Ctx {
  b: Builder;
  r: () => number;
  p: Plot;
  /** Floor level of the house in world space. */
  F: number;
  lamps: Lamp[];
  tulsi: V3[];
  chimneys: V3[];
  /** Kitchen windows a pressure cooker's steam puffs out of now and then (render/air.ts). */
  steam: Steam[];
  seats: Seat[];
  doorLamps: DoorLamp[];
  /** The rooms built inside, in the plot's frame, for the checks in tests/house-shell.test.ts. */
  rooms: RoomRec[];
  /** The house's own woodwork: one paint for all its shutters, one finish for its doors. */
  shutter: Mat;
  door: Mat;
  /** The pattern the fabricator welded for all its window grilles (see `grille`). */
  grille: number;
  /** The front steps as built: the flight's x, half width, top z and floor, each tread's top y and centre z. */
  flights: { x: number; w: number; z: number; top: number; treads: [number, number][] }[];
  /** The tulsi thara's foot in the plot's frame, when the yard has one. */
  tulsiAt?: V3;
  /** The veranda light's fitting in the plot's frame, the first `bulb` hung. */
  porch?: V3;
}

/** Shutter paints a house keeps for all its windows: blue, green, teal, oxide red, plain teak. */
const SHUTTERS: Mat[] = [H.shutterBlue, H.shutterGreen, { ...H.shutterBlue, color: hex(0x2e6a66) }, { ...H.shutterGreen, color: hex(0x5a2418) }, M.teak, M.teak];

/** A room a house was built with: which, what kind, its rect (centre lines) and floor, plot frame. */
export interface RoomRec {
  plot: number;
  id: string;
  kind: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
  /** The floor's height in the world. */
  floor: number;
  closed: boolean;
  /** Has a doorway that is not a shut door. */
  entered: boolean;
  lit: boolean;
  /** Its furniture and the things on it: name, place (y above the floor) and turn, plot frame. */
  things: { name: InteriorProp; at: V3; yaw: number }[];
  /** The floor kept clear in its doorways, plot frame. */
  doorways: { x0: number; x1: number; z0: number; z1: number }[];
}

/** Where a kitchen window lets out the cooker's steam: just outside it, and its outward way (world x, z). */
export interface Steam {
  at: V3;
  out: [number, number];
}

/** A veranda chair someone could sit out in: where it stands and which way it faces. */
export interface Seat {
  at: V3;
  yaw: number;
}

/** A lit nilavilakku set out by a front door: its foot, the middle of the doorway (world x z), the
 * house's turn and kind (a hut's door is off to one side, the others' where the shell says). */
export interface DoorLamp {
  at: V3;
  door: [number, number];
  yaw: number;
  kind: ShellSpec['kind'];
}

/** A house's own fixed dice `k`, from where its plot is, so the shared stream isn't disturbed. */
const plotDice = (p: Plot, k: number) => Math.abs(Math.sin(p.x * 41.37 + p.z * 17.91 + k * 7.31) * 24634.6345) % 1;

/** A house's own dice for its insides, so the village's stream is not disturbed. */
const interiorDice = (p: Plot, k = 0) => rng(Math.floor(plotDice(p, 40 + k) * 1e6) + 1);

const dim = (m: Mat, k: number): Mat => ({ ...m, color: [m.color[0] * k, m.color[1] * k, m.color[2] * k] });

/**
 * Builds a house's shell and furniture (house-shell.ts) and then its windows on the outside,
 * open, half or shut over the room behind, with the dice each rolled from the village's stream.
 */
function dressShell(c: Ctx, spec: ShellSpec, dice: WinDice[], style: 'wood' | 'modern') {
  const upper = (spec.level ?? 0) > 0;
  const out = houseShell(c.b, interiorDice(c.p, upper ? 3 : 0), spec);
  c.lamps.push(...out.lamps);
  record(c, out.rooms, spec.y0, 0, 0, upper);
  // The big nilavilakku lit at dusk (sandhya deepam) and set out by the front door, still
  // burning at 7 PM in about half the Hindu houses that are up (ROOM_DRESS.sitout)
  const dr = interiorDice(c.p, 2);
  const lamp = ROOM_DRESS.sitout.items.find((it) => it.prop === 'nilavilakku')!;

  if (!upper && c.p.lit && c.p.faith === 'hindu' && dr() < lamp.p) {
    const x = (spec.frontX ?? 0) + (dr() < 0.5 ? -1 : 1) * (0.85 + dr() * 0.15);
    const z = spec.d + 0.4 + dr() * 0.15;
    const l = placeProp(c.b, dr, 'nilavilakku', [x, spec.y0 + 0.012, z], dr() * 6, { lit: true, height: 0.45 + dr() * 0.25, seed: Math.round(dr() * 45) / 100 });

    if (l) {
      c.lamps.push(l);
      c.doorLamps.push({ at: world(c, x, spec.y0 + 0.012, z), door: plotPoint(c.p, spec.frontX ?? 0, spec.d), yaw: c.p.yaw, kind: spec.kind });
    }
  }

  out.windows.forEach((win, i) => windowDraw(c, win.at, win.yaw, win.hw, win.hh, style, false, dice[i]!, win.state, win.lit));

  // Supper's rice in a pressure cooker on the stove: its whistle's steam out of the kitchen window
  const vent = out.windows.find((win) => win.room === 'kitchen' && win.lit && win.state !== 'shut');

  if (vent && !upper && plotDice(c.p, 64) < SEASON.steam.odds) {
    const ox = Math.sin(vent.yaw);
    const oz = Math.cos(vent.yaw);
    const at = world(c, vent.at[0] + ox * 0.12, vent.at[1] + vent.hh * 0.4, vent.at[2] + oz * 0.12);
    const [wx, wz] = plotPoint(c.p, vent.at[0] + ox, vent.at[2] + oz);
    const [vx, vz] = plotPoint(c.p, vent.at[0], vent.at[2]);
    c.steam.push({ at, out: [wx - vx, wz - vz] });
  }
}

/** Notes the rooms a shell built, shifted from its frame into the plot's by `dx, dz`. */
function record(c: Ctx, rooms: ReturnType<typeof houseShell>['rooms'], y: number, dx = 0, dz = 0, upper = false) {
  const plot = PLOTS.indexOf(c.p);

  // Upstairs is seen from the street but not walked to: there is no stair built yet
  for (const q of rooms) {
    const things = (q.things ?? []).map((t) => ({ name: t.name, at: [t.at[0] + dx, t.at[1], t.at[2] + dz] satisfies V3, yaw: t.yaw }));
    const doorways = (q.doorways ?? []).map((e) => ({ x0: e.x0 + dx, x1: e.x1 + dx, z0: e.z0 + dz, z1: e.z1 + dz }));
    c.rooms.push({ plot, id: q.id, kind: q.kind, x0: q.x0 + dx, x1: q.x1 + dx, z0: q.z0 + dz, z1: q.z1 + dz, y, floor: c.F + y, closed: q.closed, entered: q.entered && !upper, lit: !!q.light, things, doorways });
  }
}

/** The ground in the plot's frame, relative to the floor. */
const gy = (c: Ctx, lx: number, lz: number) => {
  const [x, z] = plotPoint(c.p, lx, lz);

  return heightAt(x, z) - c.F;
};

const world = (c: Ctx, lx: number, ly: number, lz: number): V3 => {
  const [x, z] = plotPoint(c.p, lx, lz);

  return [x, c.F + ly, z];
};

/** The dice a window rolls from the village's stream, in the order it always has. */
interface WinDice {
  kind: number;
  seed: number;
  curtain: { cl: number; s: number } | null;
}

function windowDice(c: Ctx, glow: boolean): WinDice {
  const { r } = c;
  const kind = r();
  const seed = r();
  const curtain = glow && r() < 0.6 ? { cl: r(), s: r() } : null;

  return { kind, seed, curtain };
}

/**
 * A window drawn from its dice. With `state` there is a real room behind the opening (see
 * house-shell.ts): no painted pane, but glass or plank shutters shut in the opening, or nothing
 * between the bars and the room, and the half-curtain hangs inside, lit from the room when
 * `roomLit`. Without it (a window on no room) the room is a painted pane, as the far houses have.
 */
function windowDraw(c: Ctx, at: V3, yaw: number, w: number, h: number, style: 'wood' | 'modern', glow: boolean, dice: WinDice, state?: WinState, roomLit = false) {
  const { b } = c;
  b.with({ at, yaw }, () => {
    const kind = dice.kind;
    const pane: Mat = !glow ? H.glass : kind < 0.2 ? TV_WINDOW : kind < 0.5 ? TUBE_WINDOW : WINDOW;
    const seed = dice.seed;
    // Its own fixed dice, from where it stands, so the rest of the village stays as it was
    let hs = Math.abs(Math.sin(at[0] * 12.9898 + at[2] * 78.233 + at[1] * 37.719 + yaw) * 43758.5453) % 1;
    const roll = () => (hs = (hs * 9301 + 0.49297) % 1);
    // Which leaves stand shut in the opening (-1 left, +1 right), 6-8 cm inside the outer face
    const shut = state === 'shut' ? [-1, 1] : state === 'half' ? [roll() < 0.5 ? -1 : 1] : [];

    if (state) {
      for (const sd of shut) {
        if (style === 'wood') plankShutter(c, [sd * w * 0.5, 0, -0.075], w * 0.5, h, c.shutter, sd);
        else {
          // A glazed leaf: the teak or painted frame round a pane of glass
          b.box(TRIM, [sd * w * 0.5, 0, -0.07], [w * 0.5, h, 0.018], 'z-');
          b.box(H.glass, [sd * w * 0.5, 0, -0.05], [w * 0.5 - 0.035, h - 0.035, 0.002]);
        }
      }
    } else if (!glow) b.seeded(seed, () => b.box(pane, [0, 0, 0.01], [w, h, 0.02]));
    else {
      // The room seen through the bars: the wall and ceiling near the lamp brightest, falling
      // off below, and the dark shape of whatever stands against the far wall
      const dim = scaled(pane, 0.42);
      b.seeded(seed, () => {
        b.box(pane, [0, h * 0.35, 0.01], [w, h * 0.65, 0.02]);
        b.box(dim, [0, -h * 0.65, 0.01], [w, h * 0.35, 0.02]);
      });
      const what = roll();
      const sx = (roll() - 0.5) * w;

      if (what < 0.3) b.box(ROOM, [sx, -h * 0.25, 0.024], [w * 0.32, h * 0.75, 0.004]); // an almirah
      else if (what < 0.5) b.box(ROOM, [sx, h * 0.15, 0.024], [w * 0.16, h * 0.4, 0.004]); // a shirt on a hook
      else if (what < 0.65) b.box(ROOM, [sx, -h * 0.75, 0.024], [w * 0.45, h * 0.25, 0.004]); // a cot's end
    }

    if (dice.curtain && (!state || (state !== 'shut' && roomLit))) {
      // A thin cotton curtain drawn half across, glowing in its own colour with the light behind
      // it; on a real room, hung on its string inside, over the open side
      const cl = CLOTHS[Math.floor(dice.curtain.cl * CLOTHS.length)]!;
      const s = shut.length === 1 ? -shut[0]! : dice.curtain.s < 0.5 ? -1 : 1;
      // (one glow per kind of light, so the curtains share a handful of parts)
      const e = pane.emission ?? [0, 0, 0];
      const lit: Mat = { ...cl, emission: [e[0] * 0.16, e[1] * 0.16, e[2] * 0.16] };
      b.open(() => b.box(state ? cl : lit, [s * w * 0.5, state ? 0.05 : 0, state ? -0.26 : 0.035], [w * 0.5, h * (state ? 0.75 : 0.98), 0.008]));
    }

    if (style === 'wood') {
      b.box(M.teak, [0, h + 0.04, 0.03], [w + 0.08, 0.04, 0.05]);
      b.box(M.teak, [0, -h - 0.04, 0.05], [w + 0.1, 0.04, 0.08]);

      for (let k = -2; k <= 2; k++) b.bar(M.dark, [(k * w) / 2.6, -h, 0.05], [(k * w) / 2.6, h, 0.05], 0.012 * Math.SQRT2);

      // Shutters folded back against the wall, those not shut in the opening
      for (const s of [-1, 1]) if (!shut.includes(s)) plankShutter(c, [s * (w * 1.5 + 0.05), 0, 0.03], w * 0.5, h, c.shutter, -s);
    } else {
      b.box(TRIM, [0, h + 0.03, 0.02], [w + 0.05, 0.03, 0.03]);
      b.box(TRIM, [0, -h - 0.03, 0.04], [w + 0.08, 0.03, 0.06]);

      // Grill of bars and a sunshade slab above
      grille(c, w, h, c.grille);
      b.box(TRIM, [0, h + 0.18, 0.28], [w + 0.25, 0.04, 0.3]);
    }
  });
}

/**
 * A window grille in a w by h (half sizes) opening, one of the patterns a village welder makes:
 * 0 plain uprights and a mid rail, 1 a square mesh, 2 a diamond lattice, 3 flat horizontal bars
 * between two uprights, 4 a rising-sun fan from the sill's middle (a 1980s-90s favourite).
 */
function grille(c: Ctx, w: number, h: number, kind: number) {
  const { b } = c;
  const z = 0.06;
  const rod = 0.008 * Math.SQRT2;
  // The frame of flat bar round the opening, which every pattern is welded to
  b.box(H.grill, [0, h - 0.008, z], [w, 0.008, 0.008]);
  b.box(H.grill, [0, -h + 0.008, z], [w, 0.008, 0.008]);

  for (const s of [-1, 1]) b.box(H.grill, [s * (w - 0.008), 0, z], [0.008, h, 0.008]);

  if (kind === 0 || kind === 1) {
    const n = Math.max(3, Math.round((w * 2) / 0.12));

    for (let k = 1; k < n; k++) {
      const x = -w + (k * 2 * w) / n;
      b.bar(H.grill, [x, -h, z], [x, h, z], rod);
    }

    const rails = kind === 0 ? [0] : [-h / 2, 0, h / 2];

    for (const y of rails) b.box(H.grill, [0, y, z], [w, 0.008, 0.008]);
  } else if (kind === 2) {
    // Diagonals both ways 0.16 m apart, clipped to the opening
    const step = 0.16;

    for (const dir of [1, -1]) {
      for (let c0 = -w - h + step / 2; c0 < w + h; c0 += step) {
        // The line x = c0 + dir * y, from y = -h to h, cut to |x| <= w
        const ya = (-w - c0) * dir;
        const yb = (w - c0) * dir;
        const y0 = Math.max(-h, Math.min(ya, yb));
        const y1 = Math.min(h, Math.max(ya, yb));

        if (y1 - y0 < 0.02) continue;
        b.bar(H.grill, [c0 + dir * y0, y0, z], [c0 + dir * y1, y1, z], rod);
      }
    }
  } else if (kind === 3) {
    for (let y = -h + 0.1; y < h - 0.05; y += 0.1) b.box(H.grill, [0, y, z], [w, 0.012, 0.004]);

    for (const x of [-w / 3, w / 3]) b.bar(H.grill, [x, -h, z], [x, h, z], rod);
  } else {
    // Rays from a half-round hub on the sill out to the frame
    const hub: V3 = [0, -h, z];
    const rays = 9;

    for (let k = 0; k < rays; k++) {
      const a = (Math.PI * (k + 0.5)) / rays;
      const dx = -Math.cos(a);
      const dy = Math.sin(a);
      const t = Math.min(Math.abs(dx) > 1e-3 ? w / Math.abs(dx) : Infinity, (2 * h) / dy);
      b.bar(H.grill, [0, -h + 0.1 * dy, z], [dx * t, -h + dy * t, z], rod);
    }

    for (let k = 0; k < 6; k++) {
      const a0 = (Math.PI * k) / 6;
      const a1 = (Math.PI * (k + 1)) / 6;
      b.bar(H.grill, [hub[0] + Math.cos(a0) * 0.1, hub[1] + Math.sin(a0) * 0.1, z], [hub[0] + Math.cos(a1) * 0.1, hub[1] + Math.sin(a1) * 0.1, z], rod);
    }

    b.box(H.grill, [0, h * 0.2, z], [w, 0.008, 0.008]);
  }
}

/**
 * A panelled door facing +z at `at`. With `shell` the house's shell has built the doorway, its
 * frame, sill and leaves (house-shell.ts); this only lays the teak architrave round it outside.
 */
function doorAt(c: Ctx, at: V3, w: number, h: number, mat: Mat, open = false, shell = false) {
  const { b } = c;
  b.with({ at, yaw: 0 }, () => {
    if (shell) {
      for (const s of [-1, 1]) b.box(M.teak, [s * (w / 2 + 0.1), h / 2 + 0.04, 0.012], [0.05, h / 2 + 0.06, 0.012]);
      b.box(M.teak, [0, h + 0.13, 0.012], [w / 2 + 0.15, 0.05, 0.012]);

      return;
    }

    b.box(M.teak, [0, h / 2 + 0.04, 0.03], [w / 2 + 0.08, h / 2 + 0.06, 0.03]);

    if (open) b.box(M.dark, [0, h / 2, 0.045], [w / 2, h / 2, 0.01]);
    else {
      for (const s of [-1, 1]) {
        b.box(mat, [(s * w) / 4, h / 2, 0.06], [w / 4 - 0.01, h / 2, 0.02]);
        b.box(mat, [(s * w) / 4, h * 0.72, 0.08], [w / 6, h * 0.14, 0.01]);
        b.box(mat, [(s * w) / 4, h * 0.3, 0.08], [w / 6, h * 0.18, 0.01]);
      }
    }
  });
}

/**
 * Rain streaks down a wall facing +z from `top`: where water runs off a parapet, a sunshade or a
 * sill, the monsoon leaves dark tongues of mould, longest under the corners. Thin plates just
 * proud of the wall, a few per face.
 */
function streaks(c: Ctx, x0: number, x1: number, top: number, z: number, wall: Mat, n: number, reach = 1.2) {
  const { b, r } = c;
  const m = mould(wall);

  // Only paint on the wall: nothing to bump into
  b.open(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * (n === 1 ? r() : (i + r() * 0.8) / n);
      const len = reach * (0.3 + r() * 0.7);
      const w = 0.04 + r() * 0.14;
      // Wide where it leaves the edge, a narrow tail below
      b.box(m, [x, top - len * 0.3, z + 0.006], [w, len * 0.3, 0.004]);
      b.box(m, [x + (r() - 0.5) * w * 0.4, top - len * 0.75, z + 0.006], [w * 0.45, len * 0.25, 0.004]);
    }
  });
}

/**
 * The foot of a limewashed wall facing +z, `half` wide: a band gone dark with rising damp, and
 * a few places where the plaster has blown and the laterite behind shows.
 */
function damp(c: Ctx, half: number, wall: Mat) {
  const { b, r } = c;
  const wet: Mat = { ...wall, color: [wall.color[0] * 0.7, wall.color[1] * 0.72, wall.color[2] * 0.62] };
  const h = 0.12 + r() * 0.25;

  b.open(() => {
    b.box(wet, [0, 0.24 + h / 2, 0.006], [half, h / 2, 0.004]);

    for (let i = Math.floor(r() * 3); i > 0; i--) {
      const pw = 0.12 + r() * 0.3;
      const ph = 0.08 + r() * 0.2;
      b.box(M.laterite, [(r() - 0.5) * (half * 2 - pw * 2 - 0.2), 0.3 + r() * 0.4, 0.007], [pw, ph, 0.004]);
    }
  });
}

/** Slippers left at a door, toes to the step, the way everyone takes them off before going in. */
function slippers(c: Ctx, x: number, y: number, z: number, pairs: number) {
  slipperPairs(c.b, c.r, [x, y, z + 0.2], 0, pairs, 0.34);
}

/** A coconut-rib broom (choolu) stood against a wall facing +z, its tied end up. */
function broom(c: Ctx, x: number, y: number, z: number) {
  const { b, r } = c;
  const lean = 0.18 + r() * 0.1;
  const top: V3 = [x, y + 0.75, z + 0.05];

  for (let k = -4; k <= 4; k++) b.bar(H.broom, top, [x + k * 0.025 + (r() - 0.5) * 0.02, y, z + lean + (r() - 0.5) * 0.03], 0.004);
  b.box(H.rope, [x, y + 0.62, z + 0.05 + lean * 0.17], [0.03, 0.03, 0.03]);
}

/** A plinth under a footprint, deep enough to reach the ground everywhere under it. */
function plinth(c: Ctx, mat: Mat, x0: number, x1: number, z0: number, z1: number, top = 0) {
  let low = Infinity;

  for (const lx of [x0, (x0 + x1) / 2, x1]) for (const lz of [z0, (z0 + z1) / 2, z1]) low = Math.min(low, gy(c, lx, lz));
  const y0 = Math.min(low - 0.3, top - 0.3);
  c.b.box(mat, [(x0 + x1) / 2, (y0 + top) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (top - y0) / 2, (z1 - z0) / 2], 'y-');
}

/** Steps down from the floor at `top` to the yard in front of `z`. */
function steps(c: Ctx, x: number, z: number, w: number, mat: Mat, top = 0) {
  // The ground where the flight ends, which on a slope is lower than at its top: settle it twice
  let g = gy(c, x, z + 0.6);

  for (let k = 0; k < 2; k++) {
    const out = z + 0.3 + Math.max(1, Math.round((top - g) / 0.18)) * 0.3;
    g = Math.min(gy(c, x - w, out), gy(c, x, out), gy(c, x + w, out), gy(c, x, z + 0.6));
  }

  const drop = top - g;

  if (drop < 0.08) return;
  const n = Math.max(1, Math.round(drop / 0.18));
  const treads: [number, number][] = [];

  for (let i = 0; i < n; i++) {
    const y = top - ((i + 1) * drop) / (n + 1);
    c.b.box(mat, [x, (g - 0.15 + y) / 2, z + 0.15 + i * 0.3], [w, (y - g + 0.15) / 2, 0.15]);
    treads.push([y, z + 0.15 + i * 0.3]);
  }

  c.flights.push({ x, w, z, top, treads });
}

/** A laterite wall round the yard, stepping with the ground, its gate on the front. */
function yardWall(c: Ctx, hw: number, front: number, back: number, gate: number, plastered: Mat | null, top: number) {
  const { b, r } = c;
  const mat = plastered ?? M.laterite;

  const run = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 2.2));

    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const mx = ax + (bx - ax) * (t0 + t1) / 2;
      const mz = az + (bz - az) * (t0 + t1) / 2;

      if (Math.abs(mz - front) < 0.01 && Math.abs(mx) < gate / 2 + 0.2) continue;
      const g = gy(c, mx, mz);
      const along = Math.abs(bx - ax) > Math.abs(bz - az);
      const half = (len / n) / 2 + 0.02;
      const hx = along ? half : 0.14;
      const hz = along ? 0.14 : half;
      b.box(mat, [mx, g + (top - 0.4) / 2, mz], [hx, (top + 0.4) / 2, hz]);
      b.box(plastered ? TRIM : M.plaster, [mx, g + top + 0.04, mz], [hx + 0.03, 0.04, hz + 0.03]);

      // A gap broken in an old wall now and then, moss on the coping
      if (!plastered && r() < 0.05) b.box(M.lateriteDark, [mx, g + top + 0.1, mz], [hx * 0.6, 0.06, hz + 0.02]);
    }
  };

  run(-hw, front, hw, front);
  run(hw, front, hw, -back);
  run(hw, -back, -hw, -back);
  run(-hw, -back, -hw, front);
}

/** Gate pillars on the front wall, with globe lamps on the newer houses, and a steel gate. */
function gatePosts(c: Ctx, front: number, gate: number, globes: boolean, mat: Mat, wallTop: number) {
  const { b, r } = c;
  // The pillars stand a little above the wall either side of them
  const top = Math.max(1.7, wallTop + 0.3);

  for (const s of [-1, 1]) {
    const x = (s * gate) / 2 + s * 0.2;
    const g = gy(c, x, front);
    b.box(mat, [x, g + (top - 0.3) / 2, front], [0.22, (top + 0.3) / 2, 0.22]);
    b.box(TRIM, [x, g + top + 0.04, front], [0.27, 0.05, 0.27]);

    if (globes) b.seeded(r() * 0.45, () => b.blob(GLOBE, [x, g + top + 0.25, front], [0.13, 0.15, 0.13], 8, 6));
  }

  // The gate standing open for the evening, one leaf pushed back further than the other
  const g = gy(c, 0, front);

  for (const s of [-1, 1]) {
    const open = s > 0 ? 1.4 : 1.05 + (c.p.seed % 0.1) * 1.5;
    b.with({ at: [(s * gate) / 2, g, front], yaw: s * open }, () => {
      const w = gate / 2 - 0.05;
      b.box(H.grill, [-s * w / 2, 0.08, 0], [w / 2, 0.02, 0.02]);
      b.box(H.grill, [-s * w / 2, 1.2, 0], [w / 2, 0.02, 0.02]);

      for (let k = 0; k <= 8; k++) b.bar(H.grill, [-s * (k / 8) * w, 0.08, 0], [-s * (k / 8) * w, 1.2, 0], 0.01 * Math.SQRT2);
    });
  }
}

/** The yard's life: a well, a clothesline, firewood and husks, a tulsi pedestal or a cross. */
function yard(c: Ctx, hw: number, front: number, back: number) {
  const { b, r, p } = c;
  // The well, in a back corner, its pulley on a frame
  const wx = (r() < 0.5 ? -1 : 1) * (hw - 1.6);
  const wz = -back + 1.6;
  const g = gy(c, wx, wz);
  b.with({ at: [wx, g, wz], yaw: 0 }, () => {
    b.lathe(r() < 0.5 ? M.laterite : M.concrete, [0, 0, 0], [[0.82, -0.1], [0.82, 0.85], [0.9, 0.85], [0.9, 0.92], [0.68, 0.92], [0.68, -0.1]], 16);
    b.disc(M.dark, [0, 0.4, 0], 0.68, 16, 1);

    for (const s of [-1, 1]) b.box(M.wood, [s * 0.86, 1.4, 0], [0.05, 0.55, 0.05]);
    b.box(M.wood, [0, 1.95, 0], [0.95, 0.04, 0.04]);
    b.box(H.grill, [0.1, 1.82, 0], [0.03, 0.1, 0.1]);
    b.bar(H.rope, [0.1, 1.72, 0], [0.1, 0.95, 0], 0.006);

    if (r() < 0.5) b.roof(M.tile, [0, 0, 0], [1.15, 0.8], [1.1, 0.05], 2.0, 2.5, { rows: 1 });
  });

  if (r() < 0.8) b.prop('bucket', [wx + 1.1, gy(c, wx + 1.1, wz), wz], r() * 6, 0.8);
  // The clothesline across the side yard, a few clothes left out
  const cx = -Math.sign(wx) * (hw - 0.8);
  const cz0 = -back + 1;
  const cz1 = front - 3.5;
  const h = 1.85;

  for (const z of [cz0, cz1]) b.box(M.wood, [cx, gy(c, cx, z) + h / 2, z], [0.035, h / 2, 0.035]);
  const gl = (gy(c, cx, cz0) + gy(c, cx, cz1)) / 2;
  b.bar(H.rope, [cx, gy(c, cx, cz0) + h, cz0], [cx, gy(c, cx, cz1) + h, cz1], 0.006);
  const rubber = p.x > 60 && r() < 0.6;

  for (let z = cz0 + 0.6; z < cz1 - 0.4; z += 0.5 + r() * 0.9) {
    if (r() < 0.35) continue;
    const t = (z - cz0) / (cz1 - cz0);
    const y = gy(c, cx, cz0) * (1 - t) + gy(c, cx, cz1) * t + h - 0.03;

    if (rubber) b.box(H.sheet, [cx, y - 0.4, z], [0.006, 0.4, 0.28]);
    else {
      const len = 0.4 + r() * 0.6;
      b.box(CLOTHS[Math.floor(r() * CLOTHS.length)]!, [cx, y - len / 2, z], [0.006, len / 2, 0.22 + r() * 0.15]);
    }
  }

  void gl;

  // A man of the house under the 41-day Sabarimala vow: his black mundu folded over the line, his
  // black shirt hung by its shoulders, the saffron or black thorthu, washed at dusk for the morning
  if (p.faith === 'hindu' && p.lit && plotDice(p, 70) < SEASON.sabarimala.odds) {
    const sd = interiorDice(p, 10);
    const S = SEASON.sabarimala;
    const black = (hs: readonly number[]): Mat => ({ color: hex(hs[Math.floor(sd() * hs.length)]!), roughness: 0.95, pattern: P.CLOTH, doubleSided: true });

    const lineY = (z: number) => {
      const t = (z - cz0) / (cz1 - cz0);

      return gy(c, cx, cz0) * (1 - t) + gy(c, cx, cz1) * t + h - 0.01;
    };

    const zm = cz0 + (cz1 - cz0) * (0.35 + sd() * 0.2);
    // The mundu, 1.8 x 1.1 m, folded once and laid over: 0.9 m along the line, 0.55 m down each side
    const mundu = black(S.mundu);
    const ym = lineY(zm);

    for (const s of [-1, 1]) b.box(mundu, [cx + s * 0.018, ym - 0.28, zm], [0.004, 0.27, 0.45]);
    // The shirt beside it: body 0.7 m, shoulders 0.46 m, the half sleeves out to the sides
    const zs = zm + 0.75;

    if (zs < cz1 - 0.3) {
      const shirt = black(S.mundu);
      const ys = lineY(zs);
      b.box(shirt, [cx + 0.03, ys - 0.36, zs], [0.005, 0.34, 0.24]);

      for (const s of [-1, 1]) b.box(shirt, [cx + 0.03, ys - 0.12, zs + s * 0.3], [0.004, 0.1, 0.08]);
    }

    // The thorthu, 0.75 x 1.5 m, hung doubled over
    const zt = zm - 0.75;

    if (zt > cz0 + 0.3) b.box(black(S.towel), [cx - 0.025, lineY(zt) - 0.36, zt], [0.004, 0.36, 0.3]);
  }

  // Firewood under the back eave, coconut husks heaped beside it
  const fx = Math.sign(wx) * -1 * (hw * 0.3);
  const fz = -c.p.d - 0.7;
  const fg = gy(c, fx, fz);

  for (let i = 0; i < 6; i++) b.box(H.firewood, [fx + (r() - 0.5) * 0.15, fg + 0.06 + (i % 3) * 0.11, fz + (r() - 0.5) * 0.1], [0.5 + r() * 0.15, 0.05, 0.05]);

  for (let i = 0; i < 9; i++) b.blob(H.husk, [fx + 1.3 + (r() - 0.5) * 0.7, fg + 0.08 + r() * 0.12, fz + (r() - 0.5) * 0.6], [0.12, 0.09, 0.16], 6, 4, 0.2);

  // A clay pot by the back door for the kitchen water or soaking rice
  if (r() < 0.45) b.prop('claypot', [fx - 0.9, fg, fz + 0.1], r() * 6, 0.8 + r() * 0.3);

  // The household's bicycle, stood in the yard by the side of the house
  if (p.kind !== 'tharavad' && r() < 0.3) {
    const sx = (r() < 0.5 ? -1 : 1) * (p.w + 1.0);
    const sz = p.d - 0.6 - r() * 1.5;
    b.prop('roadster', [sx, gy(c, sx, sz), sz], (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.3);
  }

  // Faith at the front: a tulsi pedestal in the front yard, or a cross over the door
  if (p.faith === 'hindu') {
    const tz = front - 2.6 - (c.p.kind === 'tharavad' ? 1 : 0);
    // In a shallow yard it would stand on the front steps: off to one side of the path instead
    const tx = tz < c.p.d + 4.4 ? 2.0 * (c.p.seed > 0.5 ? 1 : -1) : 0;
    const tg = gy(c, tx, tz);
    b.with({ at: [tx, tg, tz], yaw: 0 }, () => {
      b.box(M.laterite, [0, 0.08, 0], [0.42, 0.1, 0.42]);
      b.frustum(H.tulsiThara, [0, 0, 0], [0.3, 0.3], [0.24, 0.24], 0.16, 0.75, 'top');
      b.box(H.tulsiThara, [0, 0.8, 0], [0.32, 0.05, 0.32]);

      // A little lamp left on its ledge at dusk, still burning
      if (r() < 0.5) {
        b.lathe(M.brass, [0, 0.38, 0.33], [[0, 0], [0.03, 0.01], [0.035, 0.03], [0, 0.025]], 8);
        b.seeded(r() * 0.45, () => b.flame(M.flame, [0, 0.42, 0.33], 0.045));
        const at = world(c, tx, tg + 0.5, tz + 0.4);
        c.lamps.push({ position: at, color: [1, 0.62, 0.28], intensity: 0.35, range: 3, kind: 'oil', seed: 0.2 });
      }
    });
    c.tulsi.push(world(c, tx, tg + 0.85, tz));
    c.tulsiAt = [tx, tg, tz];
  }
}

// ---------------------------------------------------------------- the house kinds

function oldHouse(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const base = OLD_WALLS[Math.floor(r() * OLD_WALLS.length)]!;
  const wall = weathered(base, r);
  const V = 1.9;
  plinth(c, M.laterite, -w - 0.3, w + 0.3, -d - 0.3, d + V + 0.1);
  b.box(H.oxide, [0, 0.01, d + V / 2], [w + 0.2, 0.012, V / 2]);
  steps(c, 0, d + V + 0.1, 0.7, M.granite);
  // Veranda posts, and the sloping wooden seat between them at either end
  const posts = [-w + 0.15, -w / 3, w / 3, w - 0.15];

  for (const x of posts) {
    b.tube(M.teak, [x, 0, d + V - 0.1], 0.08, 0.07, 2.75, 8, { rings: 1 });
    b.box(M.granite, [x, 0.06, d + V - 0.1], [0.12, 0.06, 0.12]);
  }

  for (const s of [-1, 1]) {
    const x0 = s > 0 ? w / 3 + 0.1 : -w + 0.25;
    const x1 = s > 0 ? w - 0.25 : -w / 3 - 0.1;
    const mx = (x0 + x1) / 2;
    const hx = (x1 - x0) / 2;
    b.box(wall, [mx, 0.25, d + V - 0.1], [hx, 0.25, 0.12]);
    b.box(M.teak, [mx, 0.52, d + V - 0.25], [hx, 0.025, 0.2]);
    // The charupady's backrest leaning out
    b.with({ at: [mx, 0.85, d + V - 0.02], yaw: 0 }, () => {
      b.box(M.teak, [0, 0.3, 0.06], [hx, 0.03, 0.03]);

      for (let x = -hx + 0.1; x <= hx - 0.05; x += 0.22) b.bar(M.teak, [x, -0.3, -0.02], [x, 0.3, 0.08], 0.018);
    });
  }

  doorAt(c, [0, 0, d], 1.0, 2.05, c.door, r() < 0.3, true);

  const wins: WinIn[] = [
    ...[-1, 1].map((s): WinIn => ({ at: [s * w * 0.62, 1.45, d], yaw: 0, hw: 0.42, hh: 0.5 })),
    ...[-1, 1].map((s): WinIn => ({ at: [s * w, 1.45, -d * 0.3], yaw: (s * Math.PI) / 2, hw: 0.38, hh: 0.45 })),
  ];

  const dice = wins.map((_, i) => windowDice(c, p.lit && r() < (i < 2 ? 0.7 : 0.4)));

  // Damp rising from the ground darkens the foot of the limewash, and where the plaster has
  // blown off it the laterite shows through (sides and back, out from under the veranda)
  if (base !== M.laterite) {
    for (const [x, z, yaw, half] of [[w, 0, Math.PI / 2, d], [-w, 0, -Math.PI / 2, d], [0, -d, Math.PI, w]] as const) {
      b.with({ at: [x, 0, z], yaw }, () => damp(c, half, wall));
    }
  }

  // The hipped roof running out over the veranda, ridge tiles and finials
  // Tiles a shade apart from house to house: new orange, weathered brown, black with lichen
  const tile = weathered(r() < 0.55 ? M.tile : M.mtile, r, 1.6);
  const zc = V / 2;
  // 24-30 degrees, as Mangalore tiles are laid; the eaves 0.75 m out over the walls
  const ridge = 4.65 + r() * 0.55;
  b.roof(tile, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, { sag: 0.1, rows: 5 });
  roofPatches(c, 0, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, 0.1, 5);
  b.frustum(M.wood, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w + 0.68, d + V / 2 + 0.68], 2.7, 2.78, 'bottom');
  b.box(tile, [0, ridge + 0.05, zc], [w * 0.42 + 0.06, 0.06, 0.1]);

  for (const s of [-1, 1]) b.lathe(M.tile, [s * (w * 0.42 + 0.05), ridge + 0.05, zc], [[0.06, 0], [0.04, 0.12], [0.07, 0.2], [0, 0.3]], 6);
  // From inside and under the veranda: the tiles from below on their rafters and reapers, and
  // the wall plate the rafters sit on, along the top of the walls
  const ceil = INTERIOR_CEILINGS.tileRafters;
  roofUnder(b, ceil.underside, ceil.timber, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, 0.1, 5);
  // The walls carried up to the tiles over them, so the rooms are closed under the roof
  const inner = INTERIOR_WALLS.lime;
  wallToRoof(b, wall, inner, w, d, 3.0, (x, z) => roofUnderY([0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, 0.1, x, z) - 0.06);
  b.open(() => {
    for (const s of [-1, 1]) {
      b.box(ceil.timber, [0, 3.06, s * (d - 0.15)], [w - 0.08, 0.07, 0.07]);
      b.box(ceil.timber, [s * (w - 0.15), 3.06, 0], [0.07, 0.07, d - 0.08]);
    }
  });
  const shell: ShellSpec = { kind: 'old', faith: p.faith, lit: p.lit, w, d, y0: 0, top: 3.0, outer: wall, leaf: c.door, windows: wins, fanY: 3.0, ties: true, band: { mat: M.lateriteDark, y1: 0.24 } };

  // A kitchen wing behind with its own lean-to roof and a smoke-blackened chimney
  if (r() < 0.7) {
    const kw = w * 0.55;
    const kx = (r() < 0.5 ? -1 : 1) * (w - kw);
    plinth(c, M.laterite, kx - kw, kx + kw, -d - 2.2, -d, -0.1);
    // The kitchen is out here and the room it would have been inside is the store; the way
    // through is from the back hall where the wing is behind it, else from the store
    const T = 0.22;
    const lo = kx - kw + T + 0.15;
    const hi = kx + kw - T - 0.15;
    const hallLo = -0.2 * w + 0.075 + 0.5;
    const ux = hi > hallLo + 0.1 ? Math.max(lo + 0.45, Math.min(hi - 0.45, Math.max(hallLo, (lo + hi) / 2))) : Math.max(lo + 0.45, Math.min(-0.2 * w - 0.6, (lo + hi) / 2));
    const via = ux > -0.2 * w ? 'hall' : 'kitchen';
    Object.assign(shell, { rename: { kitchen: 'store' }, dropDoors: ['kitchen-out'], addDoors: [{ a: via, b: 'out', at: [ux / w, -1], along: 'x', width: 0.8, height: 1.95, kind: 'opening', open: 1 }] });
    b.with({ at: [kx, 0, -d - 1.1], yaw: 0 }, () => {
      b.plane(tile, [-kw - 0.4, 2.5, 0.3], [kw + 0.4, 2.5, 0.3], [kw + 0.4, 2.0, -1.6], [-kw - 0.4, 2.0, -1.6], [0, 1, -0.3]);
      b.box(M.lateriteDark, [kw * 0.5, 2.7, -0.5], [0.18, 0.5, 0.18]);
      // The lean-to from below, sooted, on three rafters
      b.open(() => {
        b.plane(dim(ceil.underside, 0.55), [-kw, 2.47, 0.3], [kw, 2.47, 0.3], [kw, 1.97, -1.6], [-kw, 1.97, -1.6], [0, -1, -0.3]);

        for (const x of [-kw * 0.66, 0, kw * 0.66]) b.bar(ceil.timber, [x, 2.42, 0.3], [x, 1.92, -1.6], 0.035);
      });
    });
    // Its own shell, open to the house through the back wall, its door out to the yard
    const wd = 1.1 + T / 2;
    b.with({ at: [kx, 0, -d - 2.2 + wd], yaw: 0 }, () => {
      const wing = houseShell(b, interiorDice(p, 1), { ...shell, w: kw, d: wd, y0: -0.1, top: 2.08, windows: [], fanY: 2.08, ties: false, band: undefined, rename: undefined, dropDoors: undefined, skip: ['front'],
        rooms: [{ id: 'kitchen', kind: 'kitchen', x: [-kw, kw], z: [-wd, wd] }],
        addDoors: [
          { a: 'kitchen', b: 'out', at: [-Math.sign(kx) * 0.45, -1], along: 'x', width: 0.8, height: 1.95, kind: 'door', open: 0.6 },
          // The way through from the house, kept clear (its hole is in the house's back wall)
          { a: 'kitchen', b: 'out', at: [(ux - kx) / kw, 1], along: 'x', width: 0.8, height: 1.95, kind: 'opening', open: 1 },
        ] });

      c.lamps.push(...wing.lamps);
      record(c, wing.rooms, -0.1, kx, -d - 2.2 + wd);
    });
    // Supper cooked late on a wood fire in some kitchens: chosen by the plot, not the dice, so
    // the rest of the village stays as it was
    const pick = Math.abs(Math.sin(c.p.x * 12.9898 + c.p.z * 78.233) * 43758.5453) % 1;

    if (p.lit && pick < 0.45) c.chimneys.push(world(c, kx + kw * 0.5, 3.22, -d - 1.6));
  }

  bulb(c, [0, 2.55, d + V * 0.6], 'bulb');
  slippers(c, 0, 0.022, d, 1 + Math.floor(r() * 4));

  if (r() < 0.6) broom(c, -w + 0.45, 0.022, d);
  dressShell(c, shell, dice, 'wood');
  props(c, d + V * 0.5, wall);
}

const vsub = (a: V3, q: V3): V3 => [a[0] - q[0], a[1] - q[1], a[2] - q[2]];
const vcross = (a: V3, q: V3): V3 => [a[1] * q[2] - a[2] * q[1], a[2] * q[0] - a[0] * q[2], a[0] * q[1] - a[1] * q[0]];

const vnorm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;

  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * Where a branch came down or a monkey ran across, the owner had a few courses relaid: patches of
 * new orange tiles, or odd salvaged ones a shade apart, on an old weathered roof. Laid 1.5 cm proud
 * of a `b.roof` slope with the same arguments, in strips that follow its sag, tile courses running
 * with the roof's own (u across, v up the slope in metres). Own dice per plot.
 */
function roofPatches(c: Ctx, k: number, cc: V3, eave: [number, number], top: [number, number], y0: number, y1: number, sag: number, rows: number) {
  const { b, p } = c;
  const pr = rng(Math.floor(plotDice(p, 20 + k) * 1e6) + 1);

  if (pr() > 0.6) return;
  const corners: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const count = 1 + Math.floor(pr() * 3);

  for (let n = 0; n < count; n++) {
    const side = Math.floor(pr() * 4);
    const [ax, az] = corners[side]!;
    const [bx, bz] = corners[(side + 1) % 4]!;
    const out: V3 = [(ax + bx) / 2, 0, (az + bz) / 2];

    // The same surface as Builder.roof
    const at = (u: number, v: number): V3 => {
      const x0 = (ax + (bx - ax) * u) * eave[0];
      const z0 = (az + (bz - az) * u) * eave[1];
      const x1 = (ax + (bx - ax) * u) * top[0];
      const z1 = (az + (bz - az) * u) * top[1];
      const y = y0 + (y1 - y0) * v - sag * (y1 - y0) * v * (1 - v) * 4 * 0.5;

      return [cc[0] + x0 + (x1 - x0) * v, y, cc[2] + z0 + (z1 - z0) * v];
    };

    // Distance up the slope, as the roof's UVs measure it (straight between its rows)
    const vs: number[] = [0];

    for (let j = 1; j <= rows; j++) vs.push(vs[j - 1]! + Math.hypot(...vsub(at(0.5, j / rows), at(0.5, (j - 1) / rows))));

    const vm = (v: number) => {
      const f = Math.min(v * rows, rows - 1e-6);
      const j = Math.floor(f);

      return vs[j]! + (vs[j + 1]! - vs[j]!) * (f - j);
    };

    const width = Math.hypot(...vsub(at(1, 0), at(0, 0)));
    const slope = vs[rows]!;
    // 0.6-1.6 m across, 3-6 courses (~0.33 m each) high, kept off the hips and the ridge
    const ds = Math.min(0.5, (0.6 + pr() * 1.0) / width);
    const s0 = 0.2 + pr() * (0.6 - ds);
    const dv = Math.min(0.45, ((3 + Math.floor(pr() * 4)) * 0.33) / slope);
    const v0 = pr() * (0.75 - dv);
    const fresh = pr() < 0.6;
    const tile: Mat = { ...(pr() < 0.5 ? M.tile : M.mtile), color: fresh ? hex(pr() < 0.5 ? 0xb85a30 : 0xa8482a) : hex(pr() < 0.5 ? 0x6a3424 : 0x8a5a40) };
    const strips = 2 + Math.ceil(dv * rows * 2);

    for (let i = 0; i < strips; i++) {
      const va = v0 + (dv * i) / strips;
      const vb = v0 + (dv * (i + 1)) / strips;
      let nrm = vnorm(vcross(vsub(at(s0 + ds, (va + vb) / 2), at(s0, (va + vb) / 2)), vsub(at(s0 + ds / 2, vb), at(s0 + ds / 2, va))));

      if (nrm[0] * out[0] + nrm[2] * out[2] < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]];
      const lift = (q: V3): V3 => [q[0] + nrm[0] * 0.015, q[1] + nrm[1] * 0.015, q[2] + nrm[2] * 0.015];
      const A = lift(at(s0, vb));
      const B = lift(at(s0 + ds, vb));
      const C = lift(at(s0 + ds, va));
      const D = lift(at(s0, va));
      const u0 = (s0 - 0.5) * width;
      const u1 = (s0 + ds - 0.5) * width;
      const facing = vcross(vsub(B, A), vsub(C, A));

      // Builder.card winds a, b, c clockwise seen from the front
      if (facing[0] * nrm[0] + facing[1] * nrm[1] + facing[2] * nrm[2] < 0) b.card(tile, A, B, C, D, nrm, [u0, vm(vb), u1, vm(va)]);
      else b.card(tile, B, A, D, C, nrm, [u1, vm(vb), u0, vm(va)]);
    }
  }
}

function tharavad(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const pl = 0.9;
  const tile = weathered(M.tile, r, 1.4);
  const lime = weathered(M.plaster, r, 0.6);
  // The high plinth with its moulded granite edge
  plinth(c, M.laterite, -w - 0.4, w + 0.4, -d - 0.4, d + 2.4, pl);
  b.box(M.granite, [0, pl + 0.04, d / 2 + 1], [w + 0.5, 0.05, d + 1.5]);
  b.box(H.oxide, [0, pl + 0.1, d + 1.2], [w + 0.2, 0.02, 1.15]);
  // Ground floor: thick white walls round the rooms of the plan, on a red oxide floor laid over
  // the plinth, under a ceiling of teak planks on joists (thattu) that carries the upper floor
  doorAt(c, [0, pl + 0.1, d], 1.3, 2.3, c.door, false, true);
  slippers(c, 0, pl + 0.12, d, 2 + Math.floor(r() * 4));

  const wins: WinIn[] = [
    ...[-w * 0.7, -w * 0.35, w * 0.35, w * 0.7].map((x): WinIn => ({ at: [x, pl + 1.6, d], yaw: 0, hw: 0.42, hh: 0.55 })),
    ...[-1, 1].flatMap((s) => [-d * 0.5, d * 0.3].map((z): WinIn => ({ at: [s * w, pl + 1.6, z], yaw: (s * Math.PI) / 2, hw: 0.42, hh: 0.55 }))),
  ];

  const dice = wins.map((_, i) => windowDice(c, p.lit && r() < (i < 4 ? 0.45 : 0.3)));
  b.box(H.oxide, [0, pl + 0.05, 0], [w - 0.1, 0.05, d - 0.1], 'y-');
  const thattu = INTERIOR_CEILINGS.thattu;
  b.open(() => {
    b.plane(thattu.underside, [-w, pl + 3.24, -d], [w, pl + 3.24, -d], [w, pl + 3.24, d], [-w, pl + 3.24, d], [0, -1, 0]);

    for (let x = -w + 0.5; x < w - 0.3; x += 0.6) b.box(thattu.timber, [x, pl + 3.17, 0], [0.05, 0.07, d - 0.2]);
  });
  dressShell(c, { kind: 'tharavad', faith: p.faith, lit: p.lit, w, d, y0: pl + 0.1, top: pl + 3.25, outer: lime, leaf: c.door, windows: wins, fanY: pl + 3.24 }, dice, 'wood');

  // The long veranda of round posts, the lower roof skirting the whole house
  for (let i = 0; i <= 8; i++) {
    const x = -w + 0.1 + (i / 8) * (w * 2 - 0.2);
    b.tube(M.teak, [x, pl + 0.1, d + 2.2], 0.09, 0.08, 2.75, 10, { rings: 1 });
    b.lathe(M.granite, [x, pl + 0.1, d + 2.2], [[0.15, 0], [0.15, 0.12], [0.1, 0.16], [0, 0.16]], 8);
  }

  b.roof(tile, [0, 0, 1.1], [w + 0.9, d + 2.0], [w - 0.2, d - 0.9], pl + 2.9, pl + 4.3, { sag: 0.08, rows: 4 });
  roofPatches(c, 1, [0, 0, 1.1], [w + 0.9, d + 2.0], [w - 0.2, d - 0.9], pl + 2.9, pl + 4.3, 0.08, 4);
  b.frustum(M.wood, [0, 0, 1.1], [w + 0.9, d + 2.0], [w + 0.82, d + 1.92], pl + 2.82, pl + 2.9, 'bottom');
  // The veranda's roof from below, on its rafters
  roofUnder(b, INTERIOR_CEILINGS.tileRafters.underside, INTERIOR_CEILINGS.tileRafters.timber, [0, 0, 1.1], [w + 0.9, d + 2.0], [w - 0.2, d - 0.9], pl + 2.9, pl + 4.3, 0.08, 4);
  // The upper floor: teak walls with lattice windows, set in from the lower walls
  const uw = w - 0.4;
  const ud = d - 1.0;
  b.box(M.teak, [0, pl + 4.4, -0.2], [uw, 1.15, ud], 'y-');

  for (let x = -uw + 0.8; x < uw - 0.5; x += 1.25) {
    const glow = p.lit && r() < 0.3;
    b.seeded(r() * 0.45, () => b.box(glow ? WINDOW : M.dark, [x, pl + 4.45, ud - 0.18], [0.35, 0.45, 0.01]));

    for (let k = -3; k <= 3; k++) b.box(M.wood, [x + k * 0.1, pl + 4.45, ud - 0.16], [0.012, 0.45, 0.012]);

    for (let k = -2; k <= 2; k++) b.box(M.wood, [x, pl + 4.45 + k * 0.18, ud - 0.16], [0.35, 0.012, 0.012]);
  }

  // The upper roof, steep, its gables at either end in carved lattice with brass finials
  const y0 = pl + 5.5;
  const y1 = pl + 8.2;
  b.roof(tile, [0, 0, -0.2], [uw + 1.0, ud + 1.0], [uw * 0.55, 0.12], y0, y1, { sag: 0.14, rows: 6 });
  b.frustum(M.wood, [0, 0, -0.2], [uw + 1.0, ud + 1.0], [uw + 0.92, ud + 0.92], y0 - 0.08, y0, 'bottom');

  for (const s of [-1, 1]) {
    const gx = s * uw * 0.55;
    b.with({ at: [gx, 0, -0.2], yaw: (s * Math.PI) / 2 }, () => {
      const gh = (y1 - y0) * 0.55;
      b.tri(M.woodRed, [-0.9, y1 - gh, 0.02], [0.9, y1 - gh, 0.02], [0, y1, 0.02], [0, 0, 1]);

      for (let k = -3; k <= 3; k++) b.box(M.gold, [k * 0.2, y1 - gh * 0.55, 0.04], [0.01, gh * 0.35 * (1 - Math.abs(k) / 4.5), 0.01]);
      b.bar(M.wood, [-1.0, y1 - gh - 0.05, 0.05], [0, y1 + 0.05, 0.05], 0.04);
      b.bar(M.wood, [1.0, y1 - gh - 0.05, 0.05], [0, y1 + 0.05, 0.05], 0.04);
    });
    b.lathe(M.brass, [gx, y1, -0.2], [[0.08, 0], [0.05, 0.12], [0.09, 0.24], [0.03, 0.38], [0, 0.5]], 8);
  }

  b.box(tile, [0, y1 + 0.04, -0.2], [uw * 0.55, 0.06, 0.1]);
  // The front porch (poomukham) out in front, with its own gable to the yard
  const pz = d + 2.2;
  b.box(H.oxide, [0, pl + 0.12, pz + 1.2], [2.0, 0.02, 1.2]);
  plinth(c, M.laterite, -2.1, 2.1, pz, pz + 2.6, pl + 0.1);

  for (const s of [-1, 1]) for (const z of [pz + 0.2, pz + 2.35]) {
    b.tube(M.teak, [s * 1.85, pl + 0.12, z], 0.1, 0.09, 2.6, 10, { rings: 1 });
  }

  b.with({ at: [0, 0, pz + 1.3], yaw: 0 }, () => {
    b.roof(tile, [0, 0, 0], [2.4, 1.7], [0.1, 1.6], pl + 2.75, pl + 4.4, { rows: 3, sides: [1, 3] });
    b.tri(M.woodRed, [-2.3, pl + 2.75, 1.62], [2.3, pl + 2.75, 1.62], [0, pl + 4.4, 1.62], [0, 0, 1]);

    for (let k = -5; k <= 5; k++) b.box(M.gold, [k * 0.36, pl + 3.05 + (1 - Math.abs(k) / 6) * 0.5, 1.66], [0.012, (1 - Math.abs(k) / 6) * 0.45, 0.012]);
    b.lathe(M.brass, [0, pl + 4.4, 1.62], [[0.07, 0], [0.04, 0.1], [0.07, 0.2], [0, 0.4]], 8);
  });
  steps(c, 0, pz + 2.6, 0.9, M.granite, pl + 0.1);
  // A brass lamp hanging in the porch, lit
  b.bar(M.brass, [0, pl + 2.75, pz + 1.3], [0, pl + 2.2, pz + 1.3], 0.006);
  b.lathe(M.brass, [0, pl + 2.0, pz + 1.3], [[0, 0], [0.1, 0.02], [0.14, 0.08], [0.1, 0.1], [0.03, 0.12], [0.03, 0.2], [0, 0.22]], 10);
  b.seeded(0.33, () => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.flame(M.flame, [Math.sin(a) * 0.12, pl + 2.1, pz + 1.3 + Math.cos(a) * 0.12], 0.05);
    }
  });
  c.lamps.push({ position: world(c, 0, pl + 2.2, pz + 1.3), color: [1, 0.6, 0.26], intensity: 1.6, range: 7, kind: 'oil', seed: 0.33 });
  props(c, d + 1.2, lime, pl + 0.1);
}

function gatehouse(c: Ctx, front: number) {
  // The padippura: a gate passage in the wall under its own tiled roof, a lamp burning in it
  const { b } = c;
  const g = gy(c, 0, front);
  b.with({ at: [0, g, front], yaw: 0 }, () => {
    for (const s of [-1, 1]) {
      b.box(M.laterite, [s * 1.45, 0.9, 0], [0.75, 0.9, 0.9]);
      b.box(M.plaster, [s * 1.45, 1.84, 0], [0.78, 0.04, 0.93]);
    }

    b.box(M.granite, [0, 0.05, 0], [0.7, 0.05, 0.9]);

    for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) b.box(M.teak, [s * 0.72, 2.2, z], [0.06, 0.4, 0.06]);
    b.roof(M.tile, [0, 0, 0], [2.6, 1.6], [1.0, 0.1], 2.55, 3.9, { rows: 3 });
    b.frustum(M.wood, [0, 0, 0], [2.6, 1.6], [2.52, 1.52], 2.48, 2.55, 'bottom');
    b.box(M.teak, [0, 2.5, 0], [1.4, 0.06, 1.0]);
    // A wick lamp in a niche of the gate wall
    b.box(M.dark, [-0.72, 1.3, 0.4], [0.03, 0.18, 0.12]);
    b.lathe(M.brass, [-0.69, 1.14, 0.4], [[0, 0], [0.04, 0.01], [0.04, 0.03], [0, 0.03]], 8);
    b.seeded(0.18, () => b.flame(M.flame, [-0.67, 1.18, 0.4], 0.05));
  });
  c.lamps.push({ position: world(c, -0.5, g + 1.3, front + 0.4), color: [1, 0.6, 0.26], intensity: 0.7, range: 4.5, kind: 'oil', seed: 0.18 });
}

function concrete(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const wall = weathered(p.faith === 'muslim' && r() < 0.5 ? GREENS[Math.floor(r() * GREENS.length)]! : BRIGHT[Math.floor(r() * BRIGHT.length)]!, r);
  const S = porchDepth.concrete;
  // No two built alike (own dice, so the rest of the village stays as it was): the plan drawn
  // either hand, the sit-out near the middle or out at a corner, and the windows the owner could
  // afford: a 1.0, 1.3 or 1.6 m main window, a narrower one by the sit-out, 0.9-1.2 m at the sides
  const m = plotDice(p, 1) < 0.5 ? 1 : -1;
  const corner = plotDice(p, 2) < 0.45;
  const sx = m * (corner ? -w * 0.4 : -w * 0.15);
  const sh = corner ? w * 0.55 : w * 0.62;
  const k = sh / (w * 0.62);
  const mainW = [0.5, 0.65, 0.8][Math.floor(plotDice(p, 3) * 3)]!;
  const smallW = plotDice(p, 4) < 0.5 ? 0.3 : 0.4;
  const sideW = plotDice(p, 5) < 0.5 ? 0.45 : 0.6;
  plinth(c, M.concrete, -w - 0.15, w + 0.15, -d - 0.15, d + S + 0.1, 0.05);
  b.box(H.ceramic, [sx, 0.06, d + S / 2], [sh - 0.05, 0.012, S / 2]);
  steps(c, sx, d + S + 0.1, 0.8, H.ceramic);
  // The roof slab, its overhang, the parapet round the terrace
  b.box(TRIM, [0, 3.22, 0.1], [w + 0.4, 0.08, d + 0.5]);

  for (const [x, z, hx, hz] of [[0, d + 0.55, w + 0.4, 0.06], [0, -d - 0.35, w + 0.4, 0.06], [w + 0.35, 0.1, 0.06, d + 0.45], [-w - 0.35, 0.1, 0.06, d + 0.45]] as const) {
    b.box(wall, [x, 3.62, z], [hx, 0.32, hz]);
    b.box(TRIM, [x, 3.96, z], [hx + 0.02, 0.03, hz + 0.02]);
  }

  // A few monsoons on: black streaks run down from the coping, and down the bare side walls
  // from under the slab's drip edge
  streaks(c, -w - 0.3, w + 0.3, 3.92, d + 0.61, wall, 2 + Math.floor(r() * 4), 0.62);

  for (const s of [-1, 1]) {
    b.with({ at: [s * (w + 0.41), 0, 0.1], yaw: (s * Math.PI) / 2 }, () => streaks(c, -d - 0.3, d + 0.3, 3.92, 0, wall, 1 + Math.floor(r() * 3), 0.62));
    b.with({ at: [s * w, 0, 0], yaw: (s * Math.PI) / 2 }, () => streaks(c, -d + 0.2, d - 0.2, 3.13, 0, wall, Math.floor(r() * 4), 0.9));
  }

  // The sit-out: a slab on two square pillars under a little tiled roof
  b.box(TRIM, [sx, 3.0, d + S / 2 + 0.1], [sh, 0.08, S / 2 + 0.2]);

  for (const s of [-1, 1]) b.box(wall, [sx + s * sh * 0.887, 1.5, d + S - 0.05], [0.14, 1.45, 0.14]);
  b.box(wall, [sx - m * (sh * 0.887 - 0.6), 0.45, d + S - 0.05], [0.5, 0.4, 0.08]);
  b.with({ at: [sx, 0, d + S / 2 + 0.2], yaw: 0 }, () => {
    b.roof(M.mtile, [0, 0, 0], [w * 0.72 * k, S / 2 + 0.5], [0.15, S / 2 + 0.35], 3.1, 4.15, { rows: 2, sides: [1, 3] });
    b.tri(wall, [-w * 0.7 * k, 3.1, S / 2 + 0.36], [w * 0.7 * k, 3.1, S / 2 + 0.36], [0, 4.15, S / 2 + 0.36], [0, 0, 1]);
    b.box(H.glass, [0, 3.5, S / 2 + 0.38], [0.2, 0.2, 0.01]);
  });
  doorAt(c, [sx, 0.05, d], 1.0, 2.1, c.door, false, true);
  slippers(c, sx, 0.072, d, 1 + Math.floor(r() * 4));

  const wins: WinIn[] = [
    { at: [m * (w - mainW - 0.35), 1.55, d], yaw: 0, hw: mainW, hh: 0.6 },
    { at: [sx - m * sh * 0.5, 1.55, d], yaw: 0, hw: smallW, hh: 0.6 },
    ...[-1, 1].map((s): WinIn => ({ at: [s * w, 1.55, -d * 0.35], yaw: (s * Math.PI) / 2, hw: sideW, hh: 0.6 })),
  ];

  const dice = wins.map((_, i) => windowDice(c, p.lit && r() < [0.7, 0.4, 0.45, 0.45][i]!));
  // The rooms under the slab, the plan drawn the hand the sit-out is on
  dressShell(c, { kind: 'concrete', faith: p.faith, lit: p.lit, w, d, y0: 0.05, top: 3.15, outer: wall, leaf: c.door, windows: wins, fanY: 3.14, frontX: sx, mirror: m < 0, band: { mat: TRIM, y1: 0.35 } }, dice, 'modern');
  // The bathroom's ventilator high up at the back of one side, louvred glass
  b.with({ at: [m * w, 2.25, -d * 0.75], yaw: (m * Math.PI) / 2 }, () => {
    b.box(TRIM, [0, 0, 0.02], [0.28, 0.22, 0.03]);
    b.box(H.glass, [0, 0, 0.035], [0.22, 0.16, 0.01]);

    for (let j = -2; j <= 2; j++) b.box(H.grill, [0, j * 0.065, 0.05], [0.22, 0.008, 0.012]);
  });
  // On the terrace: the stair room and the black water tank on its stand
  const tx = m * w * 0.45;
  const tz = -d * 0.45;

  if (r() < 0.6) {
    b.box(wall, [-m * w * 0.5, 4.4, -d * 0.5], [1.0, 1.15, 1.2], 'y-');
    b.box(TRIM, [-m * w * 0.5, 5.6, -d * 0.5], [1.15, 0.06, 1.35]);
  }

  b.box(M.concrete, [tx, 3.45, tz], [0.5, 0.15, 0.5]);
  b.lathe(H.tank, [tx, 3.6, tz], [[0, 0], [0.55, 0], [0.58, 0.1], [0.58, 1.0], [0.5, 1.12], [0.2, 1.18], [0.2, 1.25], [0, 1.25]], 14);
  bulb(c, [sx, 2.92, d + S * 0.5], 'tube');

  // The DTH dish clamped inside the back parapet, at the corner away from the stair room
  if (plotDice(p, 6) < 0.6) {
    b.box(M.concrete, [m * (w + 0.05), 3.42, -d - 0.05], [0.13, 0.12, 0.13]);
    dish(c, [m * (w + 0.05), 3.54, -d - 0.05], 0);
  }

  props(c, d + S * 0.5, wall, 0.06, sx + m * sh * 0.7, sx, sx + m * (sh * 0.7 - 0.7));
}

/**
 * The DTH dish every second newer house has: a 60 cm offset dish on a GI mast, its LNB on an arm.
 * All of them look at the same satellite (GSAT over 93.5 deg E, high in the south-south-east from
 * Kerala; north is +z), so every dish in the village turns the same world way.
 */
const DISH_YAW = 2.75;

function dish(c: Ctx, at: V3, k: number) {
  const { b, p } = c;
  const fade = plotDice(p, 30 + k);
  const face: Mat = { ...paint(0xd6d6d0), color: mapV3(hex(0xd6d6d0), (v) => v * (1 - fade * 0.3)) };
  b.open(() => b.with({ at, yaw: DISH_YAW - p.yaw }, () => {
    b.tube(M.steel, [0, 0, 0], 0.02, 0.02, 0.78, 6, { lean: () => [0, 0], cap: true });
    b.bar(M.steel, [0, 0.66, 0], [0, 0.7, 0.1], 0.012);
    b.blob(face, [0, 0.72, 0.12], [0.3, 0.27, 0.03], 10, 4);
    b.bar(M.steel, [0, 0.5, 0.13], [0, 0.44, 0.46], 0.008);
    b.box(H.tank, [0, 0.45, 0.48], [0.028, 0.03, 0.05]);
  }));
}

function storey(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const wall = weathered(BRIGHT[Math.floor(r() * BRIGHT.length)]!, r);
  const accent = weathered(BRIGHT[Math.floor(r() * BRIGHT.length)]!, r);
  const S = porchDepth.storey;
  plinth(c, M.concrete, -w - 0.15, w + 0.15, -d - 0.15, d + S + 0.1, 0.05);
  b.box(H.ceramic, [0, 0.06, d + S / 2], [w, 0.012, S / 2]);
  steps(c, 0, d + S + 0.1, 0.9, H.ceramic);
  b.box(accent, [0, 3.12, 0.05], [w + 0.08, 0.12, d + 0.1]);
  // The roof slab's painted underside over the upper rooms
  b.open(() => b.plane(TRIM, [-w, 6.03, -d], [w, 6.03, -d], [w, 6.03, d], [-w, 6.03, d], [0, -1, 0]));
  // The balcony on the first floor, over the sit-out, on round pillars, a baluster rail
  b.box(TRIM, [0, 3.05, d + S / 2], [w, 0.1, S / 2]);

  for (const s of [-1, 1]) b.tube(TRIM, [s * (w - 0.25), 0, d + S - 0.2], 0.14, 0.14, 2.95, 12, { rings: 1 });

  for (let x = -w + 0.1; x <= w - 0.1; x += 0.18) b.lathe(TRIM, [x, 3.15, d + S - 0.08], [[0.04, 0], [0.025, 0.2], [0.045, 0.45], [0.025, 0.7], [0.04, 0.8], [0, 0.8]], 6);
  b.box(TRIM, [0, 3.98, d + S - 0.08], [w, 0.04, 0.09]);
  doorAt(c, [0, 0.05, d], 1.1, 2.1, c.door, false, true);
  doorAt(c, [0, 3.24, d], 0.9, 2.0, c.door, p.lit && r() < 0.3, true);
  slippers(c, 0.3, 0.072, d, 1 + Math.floor(r() * 4));

  // Water off the floor band and the eaves leaves its marks down the side walls
  for (const s of [-1, 1]) {
    b.with({ at: [s * w, 0, 0], yaw: (s * Math.PI) / 2 }, () => {
      streaks(c, -d + 0.2, d - 0.2, 3.0, 0, wall, Math.floor(r() * 4), 0.9);
      streaks(c, -d + 0.2, d - 0.2, 6.02, 0, wall, Math.floor(r() * 3), 0.5);
    });
  }

  // Window sizes the owner chose (own dice): 1.0-1.4 m in front, the bedrooms upstairs 0.9-1.3 m,
  // and the side windows taller or squatter
  const front = [0.5, 0.6, 0.7][Math.floor(plotDice(p, 3) * 3)]!;
  const upper = plotDice(p, 4) < 0.5 ? 0.45 : 0.65;
  const side = plotDice(p, 5) < 0.5 ? [0.45, 0.6] : [0.6, 0.5];

  // Downstairs the windows open on real rooms (house-shell.ts); upstairs is still solid
  const wins: WinIn[] = [];
  const dice: WinDice[] = [];
  const winsUp: WinIn[] = [];
  const diceUp: WinDice[] = [];

  for (const s of [-1, 1]) {
    wins.push({ at: [s * Math.min(w * 0.62, w - front - 0.3), 1.5, d], yaw: 0, hw: front, hh: 0.6 });
    dice.push(windowDice(c, p.lit && r() < 0.6));
    winsUp.push({ at: [s * Math.min(w * 0.62, w - upper - 0.3), 4.6, d], yaw: 0, hw: upper, hh: 0.6 });
    diceUp.push(windowDice(c, p.lit && r() < 0.5));
    wins.push({ at: [s * w, 1.5, 0], yaw: (s * Math.PI) / 2, hw: side[0]!, hh: side[1]! });
    dice.push(windowDice(c, p.lit && r() < 0.3));
    winsUp.push({ at: [s * w, 4.6, 0], yaw: (s * Math.PI) / 2, hw: side[0]!, hh: side[1]! });
    diceUp.push(windowDice(c, p.lit && r() < 0.3));
  }

  const shell: ShellSpec = { kind: 'storey', faith: p.faith, lit: p.lit, w, d, y0: 0.05, top: 3.0, outer: wall, leaf: c.door, windows: wins, fanY: 3.0, band: { mat: accent, y1: 0.2 } };
  dressShell(c, shell, dice, 'modern');
  // Upstairs on the floor band's slab: the balcony room behind its door, a bedroom either side
  dressShell(c, { ...shell, level: 1, y0: 3.24, top: 6.05, windows: winsUp, fanY: 6.03, band: undefined }, diceUp, 'modern');

  // The sloped concrete roof under Mangalore tiles, a gable to the front
  // ~25 degrees, as a tiled slab roof is cast (it was ~21, flatter than tiles shed water)
  const tile = weathered(M.mtile, r, 1.2);
  b.roof(tile, [0, 0, 0], [w + 0.7, d + 0.7], [w * 0.4, 0.1], 6.05, 6.05 + (d + 0.6) * 0.47, { sag: 0.05, rows: 4 });
  b.frustum(TRIM, [0, 0, 0], [w + 0.7, d + 0.7], [w + 0.66, d + 0.66], 5.98, 6.05, 'bottom');
  b.with({ at: [0, 0, d * 0.4], yaw: 0 }, () => {
    b.roof(tile, [0, 0, 0.3], [2.2, d * 0.6 + 1.0], [0.1, d * 0.6 + 0.9], 6.05, 7.7, { rows: 3, sides: [1, 3] });
    b.tri(accent, [-2.1, 6.05, d * 0.6 + 1.2], [2.1, 6.05, d * 0.6 + 1.2], [0, 7.7, d * 0.6 + 1.2], [0, 0, 1]);

    for (let k = -2; k <= 2; k++) b.box(H.grill, [k * 0.14, 6.6, d * 0.6 + 1.23], [0.04, 0.22, 0.01]);
  });
  bulb(c, [0, 2.9, d + S * 0.5], 'tube');

  if (r() < 0.5) bulb(c, [w * 0.6, 5.8, d + S * 0.5], 'bulb', false);

  // The DTH dish on a bracket off a side wall, under the eave
  if (plotDice(p, 6) < 0.5) {
    const s = plotDice(p, 7) < 0.5 ? 1 : -1;

    for (const y of [4.85, 5.25]) b.box(M.steel, [s * (w + 0.2), y, d - 0.7], [0.2, 0.015, 0.015]);
    dish(c, [s * (w + 0.4), 4.75, d - 0.7], 1);
  }

  props(c, d + S * 0.5, wall, 0.06);
}

/** Cement screed on a hut's floor and sit-out: grey gone brown with the yard's dust, or red oxide. */
const SCREED: Mat[] = [0x6e6456, 0x5e564a, 0x6a3426].map((h) => ({ color: hex(h), roughness: 0.8, pattern: P.CONCRETE }));

/** A cloth faded by sun and washing: pulled toward a dusty grey. */
const faded = (m: Mat, k: number): Mat => ({ ...m, color: [m.color[0] * (1 - k) + 0.32 * k, m.color[1] * (1 - k) + 0.29 * k, m.color[2] * (1 - k) + 0.25 * k] });

/**
 * A hut's doorway facing +z, `w` by `h` at the floor `at`: a teak frame round the opening into
 * the room (house-shell.ts), a raised sill, and a curtain on a string across it, hanging in folds a hand short of the floor,
 * now and then caught back to one side.
 */
function hutDoor(c: Ctx, at: V3, w: number, h: number) {
  const { b, r } = c;
  const cloth = faded(CLOTHS[Math.floor(r() * CLOTHS.length)]!, 0.25 + r() * 0.35);
  b.with({ at, yaw: 0 }, () => {
    // Jambs, lintel and a worn sill a few cm proud
    for (const s of [-1, 1]) b.box(M.teak, [s * (w / 2 + 0.04), h / 2 + 0.03, 0.01], [0.045, h / 2 + 0.03, 0.07]);
    b.box(M.teak, [0, h + 0.07, 0.01], [w / 2 + 0.09, 0.05, 0.075]);
    b.box(M.teak, [0, 0.025, 0.02], [w / 2 + 0.02, 0.025, 0.08]);
    // The string, and the folds: narrow strips at alternating depth and a slight turn, so the
    // light catches one side of each fold
    b.bar(M.dark, [-w / 2, h - 0.04, 0.085], [w / 2, h - 0.04, 0.085], 0.004);
    const tied = r() < 0.35;
    const folds = 9;
    const hem = 0.12 + r() * 0.1;

    for (let i = 0; i < folds; i++) {
      const t = (i + 0.5) / folds;
      // Caught back: the folds bunch toward the jamb and the free edge lifts, showing the dark room
      const u = tied ? -w / 2 + t * w * 0.55 : -w / 2 + t * w;
      const fw = (tied ? w * 0.55 : w) / folds / 2 + 0.006;
      const lift = tied ? t * t * 0.5 : (r() - 0.5) * 0.03;
      const len = h - 0.04 - hem - lift;
      b.with({ at: [u, h - 0.04 - len / 2, 0.075 + (i % 2) * 0.014 + r() * 0.006], yaw: (i % 2 ? 1 : -1) * (0.12 + r() * 0.1) }, () =>
        b.box(cloth, [0, 0, 0], [fw, len / 2, 0.003]));
    }
  });
}

/**
 * A window shutter folded back against a wall facing +z, its centre at `at`, half sizes `sw` by
 * `sh`: vertical planks a shade apart in depth, two cross battens and a diagonal brace, an iron
 * hinge strap at each batten on the side by the window, hung a hair off the wall.
 */
function plankShutter(c: Ctx, at: V3, sw: number, sh: number, mat: Mat, hingeSide: number) {
  const { b } = c;
  const planks = Math.max(2, Math.round((sw * 2) / 0.13));
  const pw = sw / planks;
  b.with({ at, yaw: hingeSide * 0.06 }, () => {
    for (let k = 0; k < planks; k++) {
      const x = -sw + pw * (2 * k + 1);
      b.box(mat, [x, ((k * 37) % 5) * 0.004 - 0.008, ((k * 13) % 3) * 0.003], [pw - 0.004, sh - ((k * 7) % 3) * 0.004, 0.011]);
    }

    for (const y of [-sh * 0.62, sh * 0.62]) {
      b.box(mat, [0, y, 0.016], [sw - 0.02, 0.035, 0.008]);
      b.box(M.dark, [hingeSide * (sw - 0.06), y, 0.026], [0.07, 0.012, 0.003]);
    }

    // The brace rising away from the hinge side, so it props the free edge
    b.bar(mat, [hingeSide * (sw - 0.05), -sh * 0.62 + 0.03, 0.016], [-hingeSide * (sw - 0.05), sh * 0.62 - 0.03, 0.016], 0.016);
  });
}

function hut(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  plinth(c, M.lateriteDark, -w - 0.1, w + 0.1, -d - 0.1, d + 1.2, 0);
  // Bare laterite blocks, or the blocks rendered over in mud gone the colour of the yard
  const wall = weathered(r() < 0.3 ? lime(0x9a7050) : M.laterite, r);
  // The sit-out and floor: cement screed over the blocks, gone dull and patchy, not the bare stone
  b.open(() => b.box(SCREED[Math.floor(r() * SCREED.length)]!, [0, 0.006, d + 0.55], [w + 0.08, 0.006, 0.62]));
  // Door with a cloth hung over it, a single window
  hutDoor(c, [-w * 0.3, 0, d], 0.82, 1.95);
  const wins: WinIn[] = [{ at: [w * 0.5, 1.4, d], yaw: 0, hw: 0.3, hh: 0.35 }];
  const dice = [windowDice(c, p.lit && r() < 0.6)];
  dressShell(c, { kind: 'hut', faith: p.faith, lit: p.lit, w, d, y0: 0, top: 2.4, outer: wall, leaf: c.door, windows: wins, fanY: 2.35, frontDressed: true }, dice, 'wood');
  slippers(c, -w * 0.3, 0, d + 0.1, 1 + Math.floor(r() * 2));
  // The tin roof, one slope, rusting, held down with stones: ~6 degrees, as shallow as sheets
  // are laid on a lean-to, front 0.6 m above the back
  const roof = weathered(r() < 0.6 ? H.rust : H.asbestos, r, 1.5);
  const yf = 2.95;
  const yb = 2.35;
  const roofY = (lz: number) => yb + ((lz + d + 0.5) / (2 * d + 1.8)) * (yf - yb);
  b.plane(roof, [-w - 0.5, yf, d + 1.3], [w + 0.5, yf, d + 1.3], [w + 0.5, yb, -d - 0.5], [-w - 0.5, yb, -d - 0.5], [0, 1, 0.2]);
  b.plane(roof, [-w - 0.5, yf - 0.01, d + 1.3], [w + 0.5, yf - 0.01, d + 1.3], [w + 0.5, yb - 0.01, -d - 0.5], [-w - 0.5, yb - 0.01, -d - 0.5], [0, -1, -0.2]);
  b.box(wall, [0, (2.4 + roofY(d)) / 2, d], [w, (roofY(d) - 2.4) / 2 + 0.02, 0.1]);

  for (const s of [-1, 1]) b.box(M.wood, [s * w, roofY(d + 1.2) / 2, d + 1.2], [0.05, roofY(d + 1.2) / 2, 0.05]);

  for (let i = 0; i < 4; i++) {
    const lz = (r() - 0.5) * d * 1.4;
    b.blob(M.granite, [(r() - 0.5) * w * 1.6, roofY(lz) + 0.04 + r() * 0.02, lz], [0.14, 0.08, 0.12], 6, 3, 0.3);
  }

  if (p.lit) bulb(c, [0, 2.3, d + 0.6], 'bulb');

  // A short clay pipe at the back of the roof, over the hearth, its smoke rising into the night
  if (p.lit) {
    b.lathe(M.lateriteDark, [w * 0.55, 2.3, -d * 0.6], [[0.1, 0], [0.09, 0.45], [0.11, 0.5], [0, 0.5]], 8);
    c.chimneys.push(world(c, w * 0.55, 2.85, -d * 0.6));
  }
}

/** A veranda light: a warm bulb in older houses, a white CFL tube in newer ones. */
function bulb(c: Ctx, at: V3, kind: 'bulb' | 'tube', lit = true) {
  const { b, p } = c;

  if (!p.lit) return;
  c.porch ??= at;

  if (kind === 'tube') b.box(CFL, at, [0.3, 0.02, 0.02]);
  else b.blob(BULB, at, [0.05, 0.07, 0.05], 6, 4);

  if (lit) {
    c.lamps.push({ position: world(c, at[0], at[1] - 0.1, at[2]), color: kind === 'tube' ? [0.85, 0.95, 1] : [1, 0.68, 0.32], intensity: kind === 'tube' ? 2.2 : 2.4, range: 9, kind: kind === 'tube' ? 'tube' : 'bulb', seed: p.seed * 0.45 });
  }
}

/** Chairs on the veranda, pots on its edge, anthuriums in the yard, a cross over the door. */
function props(c: Ctx, vz: number, wall: Mat, floor = 0, chairX = c.p.w * 0.45, doorX = 0, chair2X = c.p.w * 0.1) {
  const { b, r, p } = c;
  const j = (r() - 0.5) * 0.8;

  if (p.lit) c.seats.push({ at: world(c, chairX, floor, vz), yaw: p.yaw + j });
  b.prop('monobloc', [chairX, floor, vz], j, 1, r() < 0.5 ? [0.85, 0.83, 0.78] : r() < 0.5 ? [0.08, 0.2, 0.12] : [0.5, 0.08, 0.06]);

  if (r() < 0.5) b.prop('monobloc', [chair2X, floor, vz + 0.2], (r() - 0.5) * 0.8, 1, [0.85, 0.83, 0.78]);

  for (const s of [-1, 1]) if (r() < 0.7) b.prop('planter', [s * (p.w - 0.1), floor, vz + 0.8], r() * 6);
  const g1 = gy(c, -p.w - 0.9, p.d + 2.9);
  const g2 = gy(c, p.w + 1.0, p.d + 2.4);
  b.prop('anthurium', [-p.w - 0.9, g1, p.d + 2.9], r() * 6, 0.55);
  b.prop('anthurium', [p.w + 1.0, g2, p.d + 2.4], r() * 6, 0.45);

  if (p.faith === 'christian') {
    // A wooden cross over the door
    b.box(M.wood, [doorX, 2.55 + floor, p.d + 0.04], [0.025, 0.2, 0.02]);
    b.box(M.wood, [doorX, 2.62 + floor, p.d + 0.04], [0.11, 0.025, 0.02]);
  }

  void wall;
}

const CHIRATH: Mat = { color: hex(0x8a4226), roughness: 0.9, pattern: P.PLAIN };

/** Oil-soaked and sooted at the lip where the wick lies. */
const CHIRATH_OLD: Mat = { color: hex(0x4a2a1c), roughness: 0.7, pattern: P.PLAIN };

/**
 * Thrikarthika: rows of clay lamps (chirath) lit at dusk along the front compound wall's coping
 * (either side of the gate), on the gate posts of an old house, at both ends of every front
 * step and along the veranda's edge by the steps, and at the corners of the tulsi thara. Each is
 * a pressed terracotta saucer with a pinched spout and a cotton wick in coconut oil; a few have
 * gone out. Three lights at most: one per half wall, one for the steps and veranda.
 */
function karthika(c: Ctx, hw: number, front: number, wall: { gate: number; top: number } | null, posts: boolean) {
  const { b, p } = c;
  const K = SEASON.karthika;
  const dr = interiorDice(p, 9);
  const L = K.light;

  const chirath = (x: number, y: number, z: number) => {
    const yaw = dr() * 6.28;
    const out = dr() < 0.08;
    const sx = Math.sin(yaw) * K.radius * 0.75;
    const sz = Math.cos(yaw) * K.radius * 0.75;
    const rr = K.radius * (0.85 + dr() * 0.3);
    b.lathe(dr() < 0.4 ? CHIRATH_OLD : CHIRATH, [x, y, z], [[0, 0], [rr * 0.55, 0.002], [rr, 0.018], [rr * 0.94, 0.024], [rr * 0.6, 0.014], [0, 0.014]], 6);

    if (!out) b.seeded(dr() * 0.45, () => b.flame(M.flame, [x + sx, y + 0.02, z + sz], K.flame[0] + dr() * (K.flame[1] - K.flame[0])));
  };

  const light = (pts: V3[]) => {
    if (!pts.length) return;
    const m = pts.reduce<V3>((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length, a[2] + q[2] / pts.length], [0, 0, 0]);
    c.lamps.push({ position: world(c, m[0], m[1] + 0.12, m[2]), color: [L.color[0], L.color[1], L.color[2]], intensity: L.intensity, range: L.range, kind: 'oil', seed: Math.round(dr() * 45) / 100 });
  };

  b.open(() => {
    // Along the front wall's coping, segment by segment as yardWall laid it, clear of the posts
    if (wall) {
      const n = Math.max(1, Math.round((2 * hw) / 2.2));
      const half = hw / n;

      for (const s of [-1, 1]) {
        const pts: V3[] = [];

        for (let i = 0; i < n; i++) {
          const mx = -hw + (2 * i + 1) * half;

          if (Math.sign(mx) !== s || Math.abs(mx) < wall.gate / 2 + 0.2) continue;
          const top = gy(c, mx, front) + wall.top + 0.08;

          for (let x = mx - half + K.spacing / 2; x < mx + half; x += K.spacing) {
            if (Math.abs(x) < wall.gate / 2 + 0.5 || Math.abs(x) > hw - 0.15) continue;
            chirath(x, top, front);
            pts.push([x, top, front]);
          }
        }

        if (posts) {
          const x = s * (wall.gate / 2 + 0.2);
          const g = gy(c, x, front) + Math.max(1.7, wall.top + 0.3) + 0.09;
          chirath(x, g, front);
        }

        light(pts);
      }
    }

    // Both ends of each front step, and a row along the veranda's edge either side of the flight
    const pts: V3[] = [];

    for (const f of c.flights) {
      for (const [y, z] of f.treads) for (const s of [-1, 1]) {
        chirath(f.x + s * (f.w - 0.09), y, z + 0.05);
        pts.push([f.x, y, z]);
      }

      // (a concrete house's plinth stands 5 cm above the top its steps were drawn to)
      const lip = p.kind === 'concrete' || p.kind === 'storey' ? 0.05 : 0;

      for (let x = f.x - f.w - K.reach; x <= f.x + f.w + K.reach + 1e-3; x += K.spacing) chirath(x, f.top + lip, f.z - 0.06);
      pts.push([f.x, f.top, f.z]);
    }

    light(pts);

    // The tulsi thara's four corners
    const t = c.tulsiAt;

    if (t) for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) chirath(t[0] + dx * 0.27, t[1] + 0.85, t[2] + dz * 0.27);
  });
}

/** The town's glows a paper star shares, by its paper: the Sacred Heart lamp's red, the gate globes' white-gold, a lit window's amber. */
const STAR_GLOW: Record<'red' | 'white' | 'amber', Mat> = { red: { color: [0, 0, 0], roughness: 1, emission: [8, 0.6, 0.3], pattern: P.BULB }, white: GLOBE, amber: WINDOW };

/**
 * An Advent star (nakshatram) already up on a Christian veranda: glazed paper on a bamboo frame,
 * five-pointed and fat, a bulb inside on a flex from the veranda's plug point, hung by a string
 * from the rafters beside the veranda light, turning a little; tissue tails off its lower points.
 */
function christmasStar(c: Ctx) {
  const { b, p } = c;
  const at = c.porch;

  if (!at) return;
  const S = SEASON.christmasStar;
  const dr = interiorDice(p, 11);
  let roll = dr();
  const [kind, , tint] = S.paper.find(([, w]) => (roll -= w) < 0) ?? S.paper[0]!;
  const R = (S.size[0] + dr() * (S.size[1] - S.size[0])) / 2;
  const hut = p.kind === 'hut';
  // Off to the side of the door, clear of heads: a hut's low eave puts it out by the corner post
  const cx = at[0] + (hut ? 1 : dr() < 0.5 ? -1 : 1) * (hut ? 1.0 : 0.75);
  const cz = at[2] + 0.3;
  const hook = at[1] + 0.1;
  const cy = hook - 0.1 - R;
  const seed = Math.round(dr() * 45) / 100;
  const tail = S.tails.map((h) => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true }) satisfies Mat);
  b.open(() => b.with({ at: [cx, cy, cz], yaw: (dr() - 0.5) * 0.6 }, () => {
    const rim: V3[] = [];

    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const rr = i % 2 ? R * 0.42 : R;
      rim.push([Math.sin(a) * rr, Math.cos(a) * rr, 0]);
    }

    // Fat as the paper stars are: the centre stands out a third of the radius front and back
    const depth = R * 0.32;
    b.seeded(seed, () => {
      for (let i = 0; i < 10; i++) {
        const q0 = rim[i]!;
        const q1 = rim[(i + 1) % 10]!;
        const mx = q0[0] + q1[0];
        const my = q0[1] + q1[1];
        b.tri(STAR_GLOW[kind], [0, 0, depth], q0, q1, [mx, my, R]);
        b.tri(STAR_GLOW[kind], [0, 0, -depth], q1, q0, [mx, my, -R]);
      }
    });
    b.bar(H.rope, [0, R, 0], [0, hook - cy, 0], 0.002);

    // The tails from the two lower points, a strip each, fluttering a little out of line
    for (const i of [4, 6]) {
      const q = rim[i]!;
      const len = 0.3 + dr() * 0.2;
      b.box(tail[Math.floor(dr() * tail.length)]!, [q[0], q[1] - len / 2, (dr() - 0.5) * 0.04], [0.02, len / 2, 0.001]);
    }
  }));
  c.lamps.push({ position: world(c, cx, cy, cz), color: [tint[0], tint[1], tint[2]], intensity: S.light.intensity, range: S.light.range, kind: 'bulb', seed });
}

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

/**
 * The temple's loudspeaker: a 50 mm GI pipe stood outside the front compound wall east of the
 * gopuram, wired to the coping, two grey reflex horns (the 25 W kind, a 0.38 m mouth, 0.45 m
 * long) clamped near its top at about 7 m, one aimed down the road toward the junction, one out
 * over the houses east, both tipped a little down; the cable dropping in a loop to the office.
 * Built open: the walker never reaches it behind the wall's pilasters.
 */
const TEMPLE_HORN = { x: 13.2, z: 17.62, height: 7.2 };

function templeHorns(b: Builder) {
  const { x, z, height } = TEMPLE_HORN;
  const g = heightAt(x, z);
  const top = g + height;
  b.open(() => {
    b.tube(M.steel, [x, g, z], 0.03, 0.028, height, 6, { rings: 1 });
    // Tied to the wall's coping with wire, and capped
    b.box(M.dark, [x, g + 2.75, z - 0.08], [0.04, 0.03, 0.1]);
    b.lathe(M.steel, [x, top, z], [[0.04, 0], [0.04, 0.04], [0, 0.05]], 6);

    // West down the road to the junction and the bus stop, and east over the road's far houses
    for (const [ax, az, y] of [[-0.97, 0.24, top - 0.35], [0.8, 0.6, top - 0.85]] as const) {
      const n = Math.hypot(ax, az);
      const dx = ax / n;
      const dz = az / n;
      const dip = -0.18;
      // The clamp and bracket out from the pipe, then the horn from its driver back to the mouth
      const back: V3 = [x + dx * 0.12, y, z + dz * 0.12];
      b.bar(M.steel, [x, y, z], back, 0.012);
      const along = (t: number): V3 => [back[0] + dx * t, back[1] + dip * t, back[2] + dz * t];
      const ts = [0, 0.12, 0.2, 0.3, 0.38, 0.45];
      const rs = [0.07, 0.07, 0.05, 0.08, 0.14, 0.19];
      b.sweep(BATTEN, ts.map(along), rs, 10);
      // Its throat seen from in front: dark, the driver deep inside
      b.sweep(M.dark, ts.slice(2).reverse().map(along), rs.slice(2).reverse().map((v) => v - 0.006), 10);
      b.blob(BATTEN, along(0.02), [0.085, 0.085, 0.085], 8, 4);
    }

    // The cable down the pipe and away along the wall to the temple office
    b.bar(M.dark, [x + 0.04, top - 0.3, z], [x + 0.04, g + 2.9, z], 0.005);
    b.bar(M.dark, [x + 0.04, g + 2.9, z], [x - 1.6, g + 2.95, z - 0.3], 0.005);
  });
}

/** A wire hung between two points, sagging by `sag` in the middle. */
function wire(b: Builder, a: V3, c: V3, sag: number, radius = 0.006) {
  const pts: V3[] = [];

  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    pts.push([a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * sag, a[2] + (c[2] - a[2]) * u]);
  }

  b.sweep(M.dark, pts, pts.map(() => radius), 3);
}

/**
 * The KSEB line up each lane: a concrete pole every ~32 m on whichever side is clear of the
 * yards, a cross-arm and two wires; returns the tops of every pole (lane and road) for the
 * service wires to the houses.
 */
/**
 * The panchayat's street lights: a bare 40 W tube in an open batten on a bent GI pipe arm, ~5.6 m
 * up a KSEB pole and reaching out over the lane. Put up on every other pole and, as ever, one in
 * four dead; only `STREET_TUBES_LIT` of them throw light (the lamp budget), the rest dead or gone.
 */
const STREET_TUBE_EVERY = 2;
const STREET_TUBES_LIT = 6;
const DEAD_TUBE: Mat = { color: hex(0xc8c8c0), roughness: 0.3, pattern: P.PLAIN };
const BATTEN: Mat = { color: hex(0xb8b4a8), roughness: 0.6, pattern: P.PAINT };

function streetTube(b: Builder, side: number, lit: boolean, lamps: Lamp[], seed: number) {
  const ax = side * 1.15;
  b.open(() => {
    b.bar(M.steel, [side * 0.07, 5.45, 0], [side * 0.5, 5.62, 0], 0.021);
    b.bar(M.steel, [side * 0.5, 5.62, 0], [ax, 5.78, 0], 0.021);

    // Clamped to the pole with two GI straps
    for (const y of [5.35, 5.55]) b.box(M.steel, [0, y, 0], [0.085, 0.015, 0.075]);
    b.box(BATTEN, [ax, 5.74, 0], [0.035, 0.022, 0.63]);

    if (lit) b.box(CFL, [ax, 5.7, 0], [0.014, 0.014, 0.6]);
    else if (seed > 0.2) b.box(DEAD_TUBE, [ax, 5.7, 0], [0.014, 0.014, 0.6]);
  });

  if (lit) lamps.push({ position: b.worldPoint([ax, 5.55, 0]), color: [0.85, 0.95, 1], intensity: 3.6, range: 15, kind: 'tube', seed });
}

function lanePower(b: Builder, lamps: Lamp[]): V3[] {
  let poles = 0;
  let fittings = 0;
  let litTubes = 0;

  const tops: V3[] = roadPoles.map(({ px }) => {
    const z = roadZ(px) + poleOffset;

    return [px, heightAt(px, z) + 8.1, z];
  });

  for (const l of LANES) {
    let prev: V3[] | null = null;
    let carry = 10;

    for (let i = 0; i + 1 < l.pts.length; i++) {
      const [ax, az] = l.pts[i]!;
      const [bx, bz] = l.pts[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      let t = carry;

      for (; t < len; t += 32) {
        const px = ax + dx * t;
        const pz = az + dz * t;
        const off = l.half + 1.0;

        const side = [1, -1].find((sd) => {
          const x = px - dz * sd * off;
          const z = pz + dx * sd * off;

          return !inYard(x, z, 0.4) && !onRoad(x, z, 1.5) && pondQ(x, z) > 1.3;
        });

        if (side === undefined) {
          prev = null;
          continue;
        }

        const x = px - dz * side * off;
        const z = pz + dx * side * off;
        const g = heightAt(x, z);
        let arm: V3[] = [];
        b.with({ at: [x, g, z], yaw: Math.atan2(dx, dz) }, () => {
          b.frustum(POLE, [0, 0, 0], [0.12, 0.09], [0.06, 0.05], -0.3, 7.4, 'top');
          b.box(M.steel, [0, 7.1, 0], [0.45, 0.03, 0.04]);

          for (const ix of [-0.35, 0.35]) b.lathe(INSULATOR, [ix, 7.13, 0], [[0, 0], [0.035, 0], [0.04, 0.04], [0.02, 0.06], [0.03, 0.09], [0, 0.11]], 8);
          arm = [-0.35, 0.35].map((ix) => b.worldPoint([ix, 7.22, 0]));

          if (poles++ % STREET_TUBE_EVERY === 1) {
            // One fitting in four dead, and no more lit than the budget
            const lit = litTubes < STREET_TUBES_LIT && fittings++ % 4 !== 3;
            streetTube(b, side, lit, lamps, ((poles * 0.137) % 1) * 0.45);

            if (lit) litTubes++;
          }
        });

        if (prev) for (let k = 0; k < 2; k++) wire(b, prev[k]!, arm[k]!, 0.45, 0.008);
        prev = arm;
        tops.push([x, g + 7.0, z]);
      }

      carry = t - len;
    }
  }

  return tops;
}

/** Each lit house's service wire, from the nearest pole within reach to its nearer front corner. */
function serviceWires(b: Builder, tops: V3[], hooks: V3[][]) {
  for (const pair of hooks) {
    let best: { d: number; top: V3; hook: V3 } | null = null;

    for (const hook of pair) {
      for (const top of tops) {
        const d = Math.hypot(top[0] - hook[0], top[2] - hook[2]);

        if (d < 32 && (!best || d < best.d)) best = { d, top, hook };
      }
    }

    if (best) wire(b, best.top, best.hook, 0.15 + best.d * 0.012);
  }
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
