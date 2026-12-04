// The parts every house kind shares: window and bulb glows, paints and weathering, the build
// context and its records, the plot's dice, windows, grilles and doors, streaks and damp, the
// plinth and steps, roof patches, the dish on the terrace and the props round the door.

import { Builder, hex, mapV3, type Mat, P, type V3 } from '../../../render/geo.ts';
import { rng } from '../../../math/random.ts';
import type { Lamp } from '../temple.ts';
import { M } from '../../../content/world.ts';
import { type InteriorProp, ROOM_DRESS, SEASON } from '../../../content/interiors.ts';
import { placeProp } from '../interior/index.ts';
import { heightAt } from '../../terrain.ts';
import { type Plot, plotPoint, PLOTS } from '../town.ts';
import { slipperPairs } from '../clutter.ts';
import { houseShell, type ShellSpec, type WinState } from '../house-shell.ts';

export const WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [2.6, 1.5, 0.55], pattern: P.BULB };

export const TUBE_WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [1.6, 2.1, 2.2], pattern: P.TUBE };

const TV_WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [1.1, 1.3, 1.7], pattern: P.TV };

export const BULB: Mat = { color: [0, 0, 0], roughness: 1, emission: [12, 7, 2.6], pattern: P.BULB };

export const CFL: Mat = { color: [0, 0, 0], roughness: 1, emission: [7, 8, 8.5], pattern: P.TUBE };

export const GLOBE: Mat = { color: [0, 0, 0], roughness: 1, emission: [4.5, 3.6, 2.4], pattern: P.BULB };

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

export const CLOTHS: Mat[] = [0xb8261b, 0x2a5a9a, 0xd8d2c4, 0xc89a2a, 0x3a7a4a, 0x8a2a6a, 0xd87a3a].map((h) => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true }));

export const lime = (h: number): Mat => ({ color: hex(h), roughness: 0.85, pattern: P.PLASTER });

// Old houses as a Palakkad village has them: mostly limewash (fresh white, gone grey, or blued
// with neelam), a pale green or a yellow-ochre wash, and some never plastered at all
export const OLD_WALLS: Mat[] = [M.plaster, lime(0xe2dccb), lime(0xd2cab6), lime(0xcdd8dc), lime(0xc2cfb0), M.ochre, lime(0xdcc088), paint(0xd8c8a0), paint(0xb8c8b0), M.laterite];

export const BRIGHT: Mat[] = [paint(0xe8b48a), paint(0xa8d0b0), paint(0x9cc4d8), paint(0xe0a8b8), paint(0xe8d870), paint(0xb8a8d0), paint(0xe8e4da), paint(0xf0c890)];

export const GREENS: Mat[] = [paint(0x7ab08a), paint(0x9ad0a0), paint(0xe8e4da)];

export const TRIM = paint(0xece8de);

/**
 * A wall or roof colour as years of sun and monsoon leave it: a little darker or faded toward
 * grey, every house its own way (the colour goes per vertex, so no new mesh).
 */
export const weathered = (m: Mat, r: () => number, by = 1): Mat => {
  const dark = 1 - r() * 0.14 * by;
  const fade = r() * 0.28 * by;
  const g = (m.color[0] + m.color[1] + m.color[2]) / 3;

  return { ...m, color: mapV3(m.color, (v) => (v * (1 - fade) + g * 0.92 * fade) * dark) };
};

/** The black-green mould the monsoon leaves on a wall: the wall's own colour, gone dark. */
const mould = (m: Mat): Mat => ({ ...m, color: [m.color[0] * 0.42, m.color[1] * 0.46, m.color[2] * 0.38] });

export interface Ctx {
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
export const SHUTTERS: Mat[] = [H.shutterBlue, H.shutterGreen, { ...H.shutterBlue, color: hex(0x2e6a66) }, { ...H.shutterGreen, color: hex(0x5a2418) }, M.teak, M.teak];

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
export const plotDice = (p: Plot, k: number) => Math.abs(Math.sin(p.x * 41.37 + p.z * 17.91 + k * 7.31) * 24634.6345) % 1;

/** A house's own dice for its insides, so the village's stream is not disturbed. */
export const interiorDice = (p: Plot, k = 0) => rng(Math.floor(plotDice(p, 40 + k) * 1e6) + 1);

export const dim = (m: Mat, k: number): Mat => ({ ...m, color: [m.color[0] * k, m.color[1] * k, m.color[2] * k] });

/**
 * Builds a house's shell and furniture (house-shell.ts) and then its windows on the outside,
 * open, half or shut over the room behind, with the dice each rolled from the village's stream.
 */
export function dressShell(c: Ctx, spec: ShellSpec, dice: WinDice[], style: 'wood' | 'modern') {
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
export function record(c: Ctx, rooms: ReturnType<typeof houseShell>['rooms'], y: number, dx = 0, dz = 0, upper = false) {
  const plot = PLOTS.indexOf(c.p);

  // Upstairs is seen from the street but not walked to: there is no stair built yet
  for (const q of rooms) {
    const things = (q.things ?? []).map((t) => ({ name: t.name, at: [t.at[0] + dx, t.at[1], t.at[2] + dz] satisfies V3, yaw: t.yaw }));
    const doorways = (q.doorways ?? []).map((e) => ({ x0: e.x0 + dx, x1: e.x1 + dx, z0: e.z0 + dz, z1: e.z1 + dz }));
    c.rooms.push({ plot, id: q.id, kind: q.kind, x0: q.x0 + dx, x1: q.x1 + dx, z0: q.z0 + dz, z1: q.z1 + dz, y, floor: c.F + y, closed: q.closed, entered: q.entered && !upper, lit: !!q.light, things, doorways });
  }
}

/** The ground in the plot's frame, relative to the floor. */
export const gy = (c: Ctx, lx: number, lz: number) => {
  const [x, z] = plotPoint(c.p, lx, lz);

  return heightAt(x, z) - c.F;
};

export const world = (c: Ctx, lx: number, ly: number, lz: number): V3 => {
  const [x, z] = plotPoint(c.p, lx, lz);

  return [x, c.F + ly, z];
};

/** The dice a window rolls from the village's stream, in the order it always has. */
export interface WinDice {
  kind: number;
  seed: number;
  curtain: { cl: number; s: number } | null;
}

export function windowDice(c: Ctx, glow: boolean): WinDice {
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
export function doorAt(c: Ctx, at: V3, w: number, h: number, mat: Mat, open = false, shell = false) {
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
export function streaks(c: Ctx, x0: number, x1: number, top: number, z: number, wall: Mat, n: number, reach = 1.2) {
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
export function damp(c: Ctx, half: number, wall: Mat) {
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
export function slippers(c: Ctx, x: number, y: number, z: number, pairs: number) {
  slipperPairs(c.b, c.r, [x, y, z + 0.2], 0, pairs, 0.34);
}

/** A coconut-rib broom (choolu) stood against a wall facing +z, its tied end up. */
export function broom(c: Ctx, x: number, y: number, z: number) {
  const { b, r } = c;
  const lean = 0.18 + r() * 0.1;
  const top: V3 = [x, y + 0.75, z + 0.05];

  for (let k = -4; k <= 4; k++) b.bar(H.broom, top, [x + k * 0.025 + (r() - 0.5) * 0.02, y, z + lean + (r() - 0.5) * 0.03], 0.004);
  b.box(H.rope, [x, y + 0.62, z + 0.05 + lean * 0.17], [0.03, 0.03, 0.03]);
}

/** A plinth under a footprint, deep enough to reach the ground everywhere under it. */
export function plinth(c: Ctx, mat: Mat, x0: number, x1: number, z0: number, z1: number, top = 0) {
  let low = Infinity;

  for (const lx of [x0, (x0 + x1) / 2, x1]) for (const lz of [z0, (z0 + z1) / 2, z1]) low = Math.min(low, gy(c, lx, lz));
  const y0 = Math.min(low - 0.3, top - 0.3);
  c.b.box(mat, [(x0 + x1) / 2, (y0 + top) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (top - y0) / 2, (z1 - z0) / 2], 'y-');
}

/** Steps down from the floor at `top` to the yard in front of `z`. */
export function steps(c: Ctx, x: number, z: number, w: number, mat: Mat, top = 0) {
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
export function roofPatches(c: Ctx, k: number, cc: V3, eave: [number, number], top: [number, number], y0: number, y1: number, sag: number, rows: number) {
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

/**
 * The DTH dish every second newer house has: a 60 cm offset dish on a GI mast, its LNB on an arm.
 * All of them look at the same satellite (GSAT over 93.5 deg E, high in the south-south-east from
 * Kerala; north is +z), so every dish in the village turns the same world way.
 */
const DISH_YAW = 2.75;

export function dish(c: Ctx, at: V3, k: number) {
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

/** A veranda light: a warm bulb in older houses, a white CFL tube in newer ones. */
export function bulb(c: Ctx, at: V3, kind: 'bulb' | 'tube', lit = true) {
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
export function props(c: Ctx, vz: number, wall: Mat, floor = 0, chairX = c.p.w * 0.45, doorX = 0, chair2X = c.p.w * 0.1) {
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
