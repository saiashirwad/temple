// The houses as buildings you can walk into: real walls 22 cm thick (laterite or brick, plastered
// both sides) with true openings for the doors and windows, 15 cm partitions between the rooms of
// the plans in src/content/interiors.ts, floors, door frames with their raised sills, leaves swung
// in or shut, curtains on strings, the underside of a tiled roof with its rafters and reapers, and
// every room furnished from the kit (src/world/town/interior/) with one light at most.
// Built at bake time into the village's builder, in a house's own frame (x across the front from
// -w to w, z from the back wall -d to the front wall +d, y up from the floor); every choice comes
// from the house's own seeded dice, never at play. Walls, partitions, shut leaves and big
// furniture are solids through the Builder, so the walker meets them as Box3D shapes.

import { P, type Builder, type Mat, type V3 } from '../../render/geo.ts';
import type { Lamp } from '../../render/flicker.ts';
import { M } from '../../content/world.ts';
import { HOUSE_PLANS, INTERIOR_FLOORS, INTERIOR_WALLS, PROP_MOUNT, ROOM_DRESS, TILE_CEILING, type Doorway, type FloorId, type InteriorProp, type LightId, type Room, type RoomKind, type WallId } from '../../content/interiors.ts';
import { INTERIOR_KIT, interiorLamp, rollRoom, rollRoomLight, type Opts } from './interior/index.ts';
import type { Faith, HouseKind } from './town.ts';

/** Outer walls: a 20 cm laterite block or 9" brick with plaster both sides. */
const WALL_T = 0.22;

/** Partitions: half-brick (4.5") with plaster both sides. */
const PART_T = 0.15;

type Side = 'front' | 'back' | 'left' | 'right';

export type WinState = 'open' | 'half' | 'shut';

/** A window as the house draws it on its outer face: centre, turn, half width and height. */
export interface WinIn {
  at: V3;
  yaw: number;
  hw: number;
  hh: number;
}

/** The same window once the shell has fitted it to a room: maybe nudged, and open, half or shut. */
interface ShellWin extends WinIn {
  side: Side;
  state: WinState;
  /** The room behind has its light on. */
  lit: boolean;
  /** What the room behind is, when there is one. */
  room?: RoomKind;
}

export interface ShellSpec {
  kind: HouseKind;
  faith: Faith;
  /** Anyone home and up at 7 PM. */
  lit: boolean;
  w: number;
  d: number;
  /** The finished floor and the wall tops (the wall plate, or the slab's underside). */
  y0: number;
  top: number;
  outer: Mat;
  leaf: Mat;
  windows: WinIn[];
  /** Where the fan hangs from in the room's middle; with `ties`, from a tie beam at that height. */
  fanY: number;
  ties?: boolean;
  /** The front door across x, when the house put it elsewhere than the plan. */
  frontX?: number;
  /** Draw the plan the other hand (concrete houses with the sit-out on +x). */
  mirror?: boolean;
  /** Rooms to treat as another kind, and doors to drop or add (an old house's kitchen wing). */
  rename?: Record<string, RoomKind>;
  dropDoors?: string[];
  addDoors?: Doorway[];
  /** Doorways in place of the plan's (fractions of w and d, as the plans give them). */
  doors?: Doorway[];
  /** Which floor of the plan to build (an upper floor stands on the one below's slab). */
  level?: 0 | 1;
  /** Build the rooms but leave them empty, for a building that places its own furniture. */
  bare?: boolean;
  /** Rooms in place of the plan's, in metres already (a one-room kitchen wing). */
  rooms?: Room[];
  /** Sides with no wall of their own (a wing against the house). */
  skip?: Side[];
  /** The house dresses its own front doorway (a hut's curtain): the shell only cuts it. */
  frontDressed?: boolean;
  /** A plinth band round the outer foot, cut at the doors: material and height. */
  band?: { mat: Mat; y1: number };
}

// ---------------------------------------------------------------- small helpers

const dim = (m: Mat, k: number): Mat => ({ ...m, color: [m.color[0] * k, m.color[1] * k, m.color[2] * k] });

const pickW = <T extends string>(r: () => number, xs: [T, number][]): T => {
  let t = r() * xs.reduce((s, [, p]) => s + p, 0);

  for (const [x, p] of xs) if ((t -= p) <= 0) return x;

  return xs[xs.length - 1]![0];
};

const CURTAINS: Mat[] = [0x9a3a2e, 0x3a5a8a, 0xc8b89a, 0xa8862e, 0x3a6a4a, 0x7a3a6a, 0xb86a3a, 0x6a7a8a].map((h) => ({
  color: [((h >> 16) & 255) / 255 * 0.55, ((h >> 8) & 255) / 255 * 0.55, (h & 255) / 255 * 0.55],
  roughness: 0.9,
  pattern: P.CLOTH,
  doubleSided: true,
}));

interface Rect { x0: number; x1: number; z0: number; z1: number }

interface ShellRoom extends Rect {
  id: string;
  kind: RoomKind;
  floor: Mat;
  floorId: FloorId;
  wall: Mat;
  light: { id: LightId; place: string } | null;
  closed: boolean;
  /** A way in that is not a shut door. */
  entered: boolean;
  /** What `furnish` put in it (the house's frame, floor at 0), for the people placed at home. */
  things?: { name: InteriorProp; at: V3; yaw: number }[];
  /** The floor kept clear inside each doorway and round each open leaf. */
  doorways?: Rect[];
}

interface ShellDoor {
  a: string;
  b: string;
  /** The wall runs along `axis` at `c` (z for an x-running wall); the hole is centred at `u`. */
  axis: 'x' | 'z';
  c: number;
  u: number;
  width: number;
  height: number;
  kind: 'door' | 'curtain' | 'opening';
  open: boolean;
  /** The side of the wall the leaf swings to and the curtain hangs on (+1 or -1 across it). */
  into: number;
  hinge: number;
}

interface Hole { u: number; hw: number; y0: number; y1: number }

/** A band laid at the foot of a wall face: a skirting `h` high, or damp to a ragged top. */
interface Foot { side: number; mat: Mat; h: number; ragged?: number }

/** Which side a window's turn puts it on. */
const sideOf = (yaw: number): Side => {
  const c = Math.round(Math.cos(yaw));
  const s = Math.round(Math.sin(yaw));

  return c === 1 ? 'front' : c === -1 ? 'back' : s === 1 ? 'right' : 'left';
};

const inside = (q: Rect, x: number, z: number) => x > q.x0 - 1e-3 && x < q.x1 + 1e-3 && z > q.z0 - 1e-3 && z < q.z1 + 1e-3;
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-3 && b.x0 < a.x1 - 1e-3 && a.z0 < b.z1 - 1e-3 && b.z0 < a.z1 - 1e-3;

// ---------------------------------------------------------------- walls

/**
 * A straight wall along `axis` at `c` from `a0` to `a1`, `t` thick, `y0` to `y1`, with `holes`
 * cut through it. Each piece is one box of `core` (its reveals and the far face) with the face on
 * `side` (+1 above `c`, -1 below) a plane of `face`, so a wall is one colour outside and another
 * in, and the walker meets every piece.
 */
function wallRun(b: Builder, axis: 'x' | 'z', c: number, a0: number, a1: number, t: number, y0: number, y1: number, core: Mat, face: Mat, side: number, holes: Hole[], foot: Foot[] = []) {
  const piece = (u0: number, u1: number, v0: number, v1: number) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;

    // A band at the foot of each face this piece stands on the floor with: skirting or damp
    if (v0 <= y0 + 1e-3) {
      b.open(() => {
        foot.forEach((f, k) => {
          // Each band a few mm proud of the last, so none fights the one under it
          const z = c + (f.side * t) / 2 + f.side * 0.003 * (k + 1);
          const h = Math.min(v1 - v0, f.h + (f.ragged ? (Math.sin(u0 * 7.3 + c * 3.1) * 0.5 + 0.5) * f.ragged : 0));
          const yb = y0 + 0.02;
          const P = (u: number, y: number): V3 => (axis === 'x' ? [u, y, z] : [z, y, u]);
          b.plane(f.mat, P(u0, yb), P(u1, yb), P(u1, yb + h), P(u0, yb + h), axis === 'x' ? [0, 0, f.side] : [f.side, 0, 0]);
        });
      });
    }

    const um = (u0 + u1) / 2;
    const hu = (u1 - u0) / 2;
    const vm = (v0 + v1) / 2;
    const hv = (v1 - v0) / 2;

    const f = c + (side * t) / 2;
    const skip = (axis === 'x' ? (side > 0 ? 'z+' : 'z-') : side > 0 ? 'x+' : 'x-') + (v0 <= y0 + 1e-3 ? 'y-' : '');

    if (axis === 'x') {
      b.box(core, [um, vm, c], [hu, hv, t / 2], skip);
      b.plane(face, [u0, v0, f], [u1, v0, f], [u1, v1, f], [u0, v1, f], [0, 0, side]);
    } else {
      b.box(core, [c, vm, um], [t / 2, hv, hu], skip);
      b.plane(face, [f, v0, u0], [f, v0, u1], [f, v1, u1], [f, v1, u0], [side, 0, 0]);
    }
  };

  let u = a0;

  for (const h of [...holes].sort((p, q) => p.u - q.u)) {
    const h0 = Math.max(a0, h.u - h.hw);
    const h1 = Math.min(a1, h.u + h.hw);

    if (h1 <= h0) continue;
    piece(u, h0, y0, y1);
    piece(h0, h1, y0, Math.max(y0, h.y0));
    piece(h0, h1, Math.min(y1, h.y1), y1);
    u = h1;
  }

  piece(u, a1, y0, y1);
}

// ---------------------------------------------------------------- doors

/**
 * A doorway's dressing in the wall frame at `d`: the teak frame and the raised sill (padi) of a
 * door or a curtained doorway, the leaf (two for a wide front door) shut in the hole or swung in
 * past square, or a faded cloth on a string, now and then caught back to one side.
 */
function dressDoor(b: Builder, r: () => number, d: ShellDoor, y0: number, t: number, leaf: Mat) {
  const at: V3 = d.axis === 'x' ? [d.u, y0, d.c] : [d.c, y0, d.u];
  // Local x along the wall (+u), local z across it toward `into`
  const yaw = d.axis === 'x' ? (d.into > 0 ? 0 : Math.PI) : (d.into > 0 ? Math.PI / 2 : -Math.PI / 2);
  const flipU = d.axis === 'x' ? (d.into > 0 ? 1 : -1) : (d.into > 0 ? -1 : 1);
  const W = d.width;
  const H = d.height;

  b.with({ at, yaw }, () => {
    if (d.kind === 'opening') return;
    const frame = M.teak;

    for (const s of [-1, 1]) b.box(frame, [s * (W / 2 + 0.03), (H + 0.06) / 2, 0], [0.03, (H + 0.06) / 2, t / 2 + 0.012], s > 0 ? 'x+y-y+' : 'x-y-y+');
    b.box(frame, [0, H + 0.03, 0], [W / 2 + 0.06, 0.03, t / 2 + 0.012], 'y+');
    // The sill a few cm proud of the floor, worn in the middle, stepped over
    b.open(() => {
      b.box(frame, [0, 0.03, 0], [W / 2, 0.03, t / 2 + 0.015], 'y-x-x+');
      b.box(dim(frame, 0.8), [0, 0.0605, 0], [W / 4, 0.0012, t / 2 + 0.005]);
    });

    if (d.kind === 'curtain') {
      const cloth = CURTAINS[Math.floor(r() * CURTAINS.length)]!;
      const z = t / 2 + 0.03;
      const tied = d.open && r() < 0.5;
      const folds = 5;
      b.open(() => {
        b.bar(M.dark, [-W / 2 - 0.05, H - 0.03, z], [W / 2 + 0.05, H - 0.03, z], 0.003);

        for (let i = 0; i < folds; i++) {
          const k = (i + 0.5) / folds;
          const x = tied ? -W / 2 + k * W * 0.4 : -W / 2 + k * W;
          const fw = (tied ? W * 0.4 : W) / folds / 2 + 0.008;
          const len = H - 0.15 - r() * 0.06 - (tied ? k * k * 0.4 : 0);
          // Each fold a plane of the double-sided cloth, turned a little so the light catches it
          b.with({ at: [x, H - 0.03 - len / 2, z + (i % 2) * 0.012], yaw: (i % 2 ? 1 : -1) * 0.14 }, () =>
            b.plane(cloth, [-fw, -len / 2, 0], [fw, -len / 2, 0], [fw, len / 2, 0], [-fw, len / 2, 0], [0, 0, 1]));
        }
      });

      return;
    }

    const leaves = W >= 0.95 ? [-1, 1] : [d.hinge * flipU];

    for (const h of leaves) {
      const L = W / leaves.length;

      const panel = (k: number) => {
        b.box(leaf, [L / 2, H / 2, 0], [L / 2 - 0.004, H / 2 - 0.003, 0.02], 'y-');

        // Two raised panels on the face that shows (a quad each, no hidden sides)
        for (const [py, ph] of [[0.72, 0.14], [0.3, 0.18]] as const) {
          const z = k * 0.0215;
          b.plane(dim(leaf, 0.9), [0.08, H * (py - ph), z], [L - 0.08, H * (py - ph), z], [L - 0.08, H * (py + ph), z], [0.08, H * (py + ph), z], [0, 0, k]);
        }
      };

      if (d.open) {
        // Swung in 95-110 degrees from shut, standing out from the wall by its hinge
        const th = (95 + r() * 15) * (Math.PI / 180);
        b.with({ at: [h * W / 2, 0.005, t / 2 + 0.02], yaw: Math.atan2(-Math.sin(th), -h * Math.cos(th)) }, () => panel(1));
      } else {
        b.with({ at: [h * W / 2, 0.005, 0], yaw: h > 0 ? Math.PI : 0 }, () => panel(-1));
      }
    }
  });
}

// ---------------------------------------------------------------- the tile roof from below

/**
 * The underside of a `Builder.roof` with the same arguments, 2 cm under the tiles: the tiles seen
 * from inside, and on `rafters` the timber that holds them, kazhukkol on 0.55 m centres running
 * up each slope square to its eave (jack rafters stopping at the hips), the hips, the ridge beam
 * and the reapers across at the tile gauge (TILE_CEILING).
 */
export function roofUnder(b: Builder, under: Mat, timber: Mat, cc: V3, eave: [number, number], top: [number, number], y0: number, y1: number, sag: number, rows: number, rafters = true, sides = [0, 1, 2, 3]) {
  const yAt = (v: number) => y0 + (y1 - y0) * v - sag * (y1 - y0) * v * (1 - v) * 2;
  const corners: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const { rafterSpacing, rafterHalf, reaperSpacing, reaperHalf } = TILE_CEILING;
  const drop = 0.02;

  b.open(() => {
    for (const side of sides) {
      const [ax, az] = corners[side]!;
      const [bx, bz] = corners[(side + 1) % 4]!;

      const P3 = (s: number, v: number, down: number): V3 => {
        const x0 = (ax + (bx - ax) * s) * eave[0];
        const z0 = (az + (bz - az) * s) * eave[1];
        const x1 = (ax + (bx - ax) * s) * top[0];
        const z1 = (az + (bz - az) * s) * top[1];

        return [cc[0] + x0 + (x1 - x0) * v, yAt(v) - down, cc[2] + z0 + (z1 - z0) * v];
      };

      for (let j = 0; j < rows; j++) {
        const va = j / rows;
        const vb = (j + 1) / rows;
        b.plane(under, P3(0, va, drop), P3(1, va, drop), P3(1, vb, drop), P3(0, vb, drop), [0, -1, 0]);
      }

      if (!rafters) continue;
      // The side's own frame: `along` the eave, `inward` up the slope in plan
      const alongX = ax !== bx;
      const half = alongX ? eave[0] : eave[1];
      const halfTop = alongX ? top[0] : top[1];
      const e = alongX ? eave[1] * az : eave[0] * ax;
      const tt = alongX ? top[1] * az : top[0] * ax;
      const n = Math.floor((half * 2) / rafterSpacing);
      const down = drop + rafterHalf[1];

      const pt = (u: number, v: number, dn: number): V3 => {
        const w = e + (tt - e) * v;

        return alongX ? [cc[0] + u, yAt(v) - dn, cc[2] + w] : [cc[0] + w, yAt(v) - dn, cc[2] + u];
      };

      for (let i = 1; i < n; i++) {
        const u = -half + (i * half * 2) / n;
        // Up to the ridge, or to the hip where |u| meets the shrinking slope
        const v1 = Math.abs(u) <= halfTop ? 1 : (half - Math.abs(u)) / (half - halfTop);

        if (v1 < 0.08) continue;
        b.sweep(timber, [pt(u, 0, down), pt(u, v1 / 2, down), pt(u, v1, down)], [rafterHalf[0], rafterHalf[0], rafterHalf[0]], 4);
      }

      // The hip rafter at this side's start corner, and the reapers across the slope
      b.sweep(timber, [P3(0, 0, down + 0.02), P3(0, 0.5, down + 0.02), P3(0, 1, down + 0.02)], [0.04, 0.04, 0.04], 4);
      const slope = Math.hypot(e - tt, y1 - y0);
      const m = Math.floor(slope / reaperSpacing);

      for (let k = 1; k < m; k++) {
        const v = k / m;
        b.bar(timber, P3(0.02, v, drop + reaperHalf[1]), P3(0.98, v, drop + reaperHalf[1]), reaperHalf[1]);
      }
    }

    if (rafters && top[0] > 0.2) b.box(timber, [cc[0], yAt(1) - 0.12, cc[2]], [top[0], 0.08, 0.06]);
    else if (rafters && top[1] > 0.2) b.box(timber, [cc[0], yAt(1) - 0.12, cc[2]], [0.06, 0.08, top[1]]);
  });
}

/**
 * The height of the underside of a hipped `Builder.roof` (same arguments as `roofUnder`) over a
 * point x, z: the lowest of its slopes there.
 */
export function roofUnderY(cc: V3, eave: [number, number], top: [number, number], y0: number, y1: number, sag: number, x: number, z: number) {
  const vx = (eave[0] - Math.abs(x - cc[0])) / (eave[0] - top[0]);
  const vz = (eave[1] - Math.abs(z - cc[2])) / (eave[1] - top[1]);
  const v = Math.max(0, Math.min(1, vx, vz));

  return y0 + (y1 - y0) * v - sag * (y1 - y0) * v * (1 - v) * 2 - 0.02;
}

/**
 * The wall carried on up from its plate to the underside of the roof over it, along the outer
 * walls of a `w` by `d` house, so the rooms are closed under the tiles (the wall's colour outside,
 * `inner` in): without it the gap under a hipped roof's slope shows the roof space and the night.
 */
export function wallToRoof(b: Builder, outer: Mat, inner: Mat, w: number, d: number, top: number, under: (x: number, z: number) => number) {
  const T = WALL_T;
  b.open(() => {
    for (const side of [0, 1, 2, 3]) {
      const alongX = side < 2;
      const sg = side % 2 === 0 ? 1 : -1;
      const c = sg * (alongX ? d : w);
      const L = alongX ? w : d;
      const n = 10;

      for (const [off, mat, face] of [[0, outer, sg], [-sg * T, inner, -sg]] as const) {
        for (let i = 0; i < n; i++) {
          const u0 = -L + (2 * L * i) / n;
          const u1 = -L + (2 * L * (i + 1)) / n;
          const P = (u: number, y: number): V3 => (alongX ? [u, y, c + off] : [c + off, y, u]);
          const yr = (u: number) => Math.max(top, alongX ? under(u, c + off) : under(c + off, u));
          b.plane(mat, P(u0, top - 0.01), P(u1, top - 0.01), P(u1, yr(u1)), P(u0, yr(u0)), alongX ? [0, 0, face] : [face, 0, 0]);
        }
      }
    }
  });
}

// ---------------------------------------------------------------- placing the furniture

interface Edge {
  /** The inner face: along x at z = `c` (axis x) or along z at x = `c`; `n` points into the room. */
  axis: 'x' | 'z';
  c: number;
  n: number;
  u0: number;
  u1: number;
  /** What is on it already, in (u, y): openings, furniture backs, things hung up. */
  used: { u0: number; u1: number; y0: number; y1: number }[];
  door: boolean;
}

const edgeYaw = (e: Edge) => (e.axis === 'x' ? (e.n > 0 ? 0 : Math.PI) : (e.n > 0 ? Math.PI / 2 : -Math.PI / 2));
const edgePoint = (e: Edge, u: number, off: number): V3 => (e.axis === 'x' ? [u, 0, e.c + e.n * off] : [e.c + e.n * off, 0, u]);

/** A prop's footprint turned by `yaw` (quarter turns) and set at `at`, as a rect in the house. */
function footRect(name: InteriorProp, at: V3, yaw: number): Rect {
  const { min, max } = INTERIOR_KIT[name];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xs: number[] = [];
  const zs: number[] = [];

  for (const x of [min[0], max[0]]) for (const z of [min[2], max[2]]) {
    xs.push(at[0] + x * c + z * s);
    zs.push(at[2] - x * s + z * c);
  }

  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** Where small things go on top of a placed table, slab or shelf: height, x and z in its frame. */
const SURFACE: Partial<Record<InteriorProp, { y: number; x: number[]; z: number; kind: 'table' | 'slab' | 'shelf' }>> = {
  teapoy: { y: 0.41, x: [-0.2, 0.18], z: 0.02, kind: 'table' },
  diningTable: { y: 0.755, x: [-0.3, 0.25, 0], z: 0.25, kind: 'table' },
  studyTable: { y: 0.75, x: [-0.25], z: 0.05, kind: 'table' },
  gasSlab: { y: 0.8, x: [0.5, 0.62], z: 0.05, kind: 'slab' },
  wallShelf: { y: 1.512, x: [0.25, -0.25], z: 0.11, kind: 'shelf' },
  tvStand: { y: 1.21, x: [0.25], z: 0, kind: 'shelf' },
};

/** Furniture someone sits or sleeps on, for `byCot` and `byChair`. */
const COTS = new Set<InteriorProp>(['cot', 'ropeCot', 'sleepingMat']);
const CHAIRS = new Set<InteriorProp>(['plasticChair', 'woodChair', 'teakSofa', 'rexineSofa', 'easyChair', 'bench', 'diningTable']);

/** The fitting each room light comes from. */
const FITTING: Record<LightId, InteriorProp> = { tube: 'tubeLight', bulb: 'wallBulb', bulb40: 'wallBulb', cfl: 'wallBulb', zero: 'wallBulb', nilavilakku: 'nilavilakku', chimmini: 'chimmini', tv: 'tvStand', sacredHeart: 'sacredHeart' };

/**
 * Vertices a room's furnishings may take before only its big pieces still go in: a lit front
 * room or kitchen is looked into most, a dark room only by the spill through its door. Keeps the
 * town pack near its budget (docs/adr/0005-baked-world-pack.md) with ~40 houses furnished.
 */
const ROOM_VERTS = { litMain: 1900, lit: 1300, dark: 700 };

/** What a dark room keeps when nobody will see the small things: the furniture. */
const BIG = (name: InteriorProp) => PROP_MOUNT[name] === 'floor' && INTERIOR_KIT[name].max[1] > 0.35;

function furnish(b: Builder, r: () => number, room: ShellRoom, inner: Rect, edges: Edge[], keepOut: Rect[], house: HouseKind, faith: Faith, homeLit: boolean, fanY: number, ties: boolean, ceil: number, lamps: Lamp[]) {
  const rolled = rollRoom(room.kind, house, faith, r);
  room.things = [];
  room.doorways = keepOut.map((q) => ({ ...q }));
  // A room lit only by what burns in it (the pooja lamp, the hearth, the TV) is a lit room too
  const glows = (o: Opts) => o.lit === true || o.on === true || o.fire === true;
  const shown = !!room.light || (homeLit && rolled.some((it) => glows(it.opts) && INTERIOR_KIT[it.prop].lamp));
  const items = rolled.filter((it) => shown || BIG(it.prop));
  const floorUsed: Rect[] = [...keepOut];
  const placed: { name: InteriorProp; at: V3; yaw: number; rect: Rect; load: number }[] = [];
  let lamp: Lamp | null = null;
  let fitted = false;
  const fitting = room.light ? FITTING[room.light.id] : null;
  // The door the room is entered by: the widest, or the first
  const doorEdge = edges.find((e) => e.door) ?? null;
  const back = doorEdge ? edges.find((e) => e.axis === doorEdge.axis && e !== doorEdge) ?? edges[0]! : edges.reduce((a, e) => (e.u1 - e.u0 > a.u1 - a.u0 ? e : a));
  const sides = edges.filter((e) => e.axis !== back.axis);
  const order = (place: string): Edge[] => (place === 'back' ? [back, ...sides] : place === 'side' || place === 'corner' ? [...sides, back, ...(doorEdge ? [doorEdge] : [])] : [back, ...sides, ...(doorEdge ? [doorEdge] : [])]);

  const build = (name: InteriorProp, at: V3, yaw: number, opts: Opts) => {
    const spec = INTERIOR_KIT[name];
    const mine = !fitted && name === fitting;
    const o = { ...opts };

    // Lit things burn only in a house that is up; the room's own fitting carries its light
    if (!homeLit) Object.assign(o, { lit: false, on: false, fire: false });

    if (name === 'tubeLight' || name === 'wallBulb' || name === 'chimmini') o.lit = mine;

    if (mine && room.light?.id === 'zero') o.zero = true;

    // The batten wiring runs up to the wall plate or the slab, however high that is
    if (name === 'switchBoard') o.up = ceil - 0.02;
    spec.build(b, r, at, yaw, o);
    room.things!.push({ name, at, yaw });
    const l = spec.lamp?.(o);

    if (mine) fitted = true;

    if (l && !lamp && homeLit && (mine || (!room.light && name !== 'tubeLight' && name !== 'wallBulb'))) {
      const id = mine ? room.light!.id : l.light;
      b.with({ at, yaw }, () => {
        lamp = interiorLamp(b, id, l.at, l.seed);
      });
    }
  };

  /** Finds a free spot on an edge for a span [lo, hi] (the item's own x) from `want` outward. */
  const freeOn = (e: Edge, lo: number, hi: number, y0: number, y1: number, depth: number, want: number, start = 0): number | null => {
    const span = hi - lo;

    for (let k = 0; k < 24; k++) {
      const step = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.15;
      const u = want + step + start;
      const a = u + lo;
      const z = u + hi;

      if (a < e.u0 + 0.03 || z > e.u1 - 0.03 || span > e.u1 - e.u0) continue;

      if (e.used.some((q) => q.u0 < z + 0.02 && a - 0.02 < q.u1 && q.y0 < y1 && y0 < q.y1)) continue;

      if (depth > 0) {
        const p0 = edgePoint(e, a, 0.005);
        const p1 = edgePoint(e, z, depth);
        const rect = { x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), z0: Math.min(p0[2], p1[2]), z1: Math.max(p0[2], p1[2]) };

        if (floorUsed.some((q) => overlaps(q, rect))) continue;
      }

      return u;
    }

    return null;
  };

  const onEdge = (name: InteriorProp, place: string, opts: Opts, wall: boolean) => {
    const spec = INTERIOR_KIT[name];

    for (const e of order(place)) {
      const yaw = edgeYaw(e);
      // Whether the item's own x runs with u or against it, from its turn
      const ux = e.axis === 'x' ? Math.cos(yaw) : -Math.sin(yaw);
      const lo = ux > 0 ? spec.min[0] : -spec.max[0];
      const hi = ux > 0 ? spec.max[0] : -spec.min[0];
      const off = wall ? 0 : -spec.min[2] + 0.01;
      const depth = wall ? 0 : spec.max[2] - spec.min[2] + 0.01;
      const mid = (e.u0 + e.u1) / 2;
      const want = place === 'corner' ? (r() < 0.5 ? e.u0 - lo + 0.05 : e.u1 - hi - 0.05) : mid + (r() - 0.5) * (e.u1 - e.u0 - (hi - lo)) * 0.6;
      const y0 = wall ? spec.min[1] : 0;
      const y1 = spec.max[1];
      const u = freeOn(e, lo, hi, y0, y1, depth, want);

      if (u === null) continue;
      const at = edgePoint(e, u, off);
      e.used.push({ u0: u + lo, u1: u + hi, y0, y1 });

      const rect = wall ? { x0: at[0], x1: at[0], z0: at[2], z1: at[2] } : footRect(name, at, yaw);

      if (!wall) floorUsed.push(rect);
      placed.push({ name, at, yaw, rect, load: 0 });
      build(name, at, yaw, opts);

      return true;
    }

    return false;
  };

  const start = b.vertexCount;
  const cap = !shown ? ROOM_VERTS.dark : room.kind === 'front' || room.kind === 'kitchen' ? ROOM_VERTS.litMain : ROOM_VERTS.lit;

  for (const it of items) {
    const name = it.prop;
    const mount = PROP_MOUNT[name];
    const opts = it.opts;
    const spent = b.vertexCount - start;

    // Past the cap only furniture and the room's own light still go in, and past half again nothing
    if (spent > cap * 1.5 && name !== fitting) continue;

    if (spent > cap && !BIG(name) && name !== fitting) continue;

    if (mount === 'ceiling') {
      const cx = (inner.x0 + inner.x1) / 2;
      const cz = (inner.z0 + inner.z1) / 2;

      if (ties) {
        // The tie beam (uthiram) across the room the fan's rod hangs from
        const across = inner.x1 - inner.x0 < inner.z1 - inner.z0;
        b.open(() => b.box(M.wood, [cx, fanY + 0.07, cz], across ? [(inner.x1 - inner.x0) / 2 + 0.1, 0.07, 0.06] : [0.06, 0.07, (inner.z1 - inner.z0) / 2 + 0.1]));
      }

      build(name, [cx, fanY, cz], r() * Math.PI, opts);
      continue;
    }

    if (mount === 'surface') {
      const want = it.place === 'onSlab' ? 'slab' : it.place === 'onShelf' ? 'shelf' : 'table';
      const host = placed.find((q) => SURFACE[q.name]?.kind === want) ?? placed.find((q) => SURFACE[q.name]);

      if (!host) {
        // A chimmini with nowhere to stand goes on the floor by the wall, as in a hut
        if (name === 'chimmini') onEdge(name, 'side', opts, false);
        continue;
      }

      const s = SURFACE[host.name]!;
      const x = s.x[host.load++ % s.x.length]!;
      const c = Math.cos(host.yaw);
      const sn = Math.sin(host.yaw);
      build(name, [host.at[0] + x * c + s.z * sn, host.at[1] + s.y, host.at[2] - x * sn + s.z * c], host.yaw + (r() - 0.5) * 0.4, opts);
      continue;
    }

    if (it.place === 'byCot' || it.place === 'byChair') {
      const set = it.place === 'byCot' ? COTS : CHAIRS;
      const host = placed.find((q) => set.has(q.name));

      if (!host) continue;
      // On the floor at the host's open end, off toward the room's middle
      const cx = (inner.x0 + inner.x1) / 2;
      const cz = (inner.z0 + inner.z1) / 2;
      const hx = (host.rect.x0 + host.rect.x1) / 2;
      const hz = (host.rect.z0 + host.rect.z1) / 2;
      const along = host.rect.x1 - host.rect.x0 > host.rect.z1 - host.rect.z0;

      const at: V3 = along
        ? [Math.min(inner.x1 - 0.3, Math.max(inner.x0 + 0.3, hx + (r() - 0.5) * (host.rect.x1 - host.rect.x0) * 0.6)), 0, cz > hz ? host.rect.z1 + 0.2 : host.rect.z0 - 0.2]
        : [cx > hx ? host.rect.x1 + 0.2 : host.rect.x0 - 0.2, 0, Math.min(inner.z1 - 0.3, Math.max(inner.z0 + 0.3, hz + (r() - 0.5) * (host.rect.z1 - host.rect.z0) * 0.6))];

      if (!inside(inner, at[0], at[2]) || keepOut.some((q) => inside(q, at[0], at[2]))) continue;
      build(name, at, r() * Math.PI * 2, opts);
      continue;
    }

    if (it.place === 'centre') {
      const cx = (inner.x0 + inner.x1) / 2;
      const cz = (inner.z0 + inner.z1) / 2;
      // Long side along the room's long side
      const yaw = inner.x1 - inner.x0 >= inner.z1 - inner.z0 ? (INTERIOR_KIT[name].max[0] > INTERIOR_KIT[name].max[2] ? 0 : Math.PI / 2) : (INTERIOR_KIT[name].max[0] > INTERIOR_KIT[name].max[2] ? Math.PI / 2 : 0);

      for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.5, 0.4], [-0.5, -0.4]] as const) {
        const at: V3 = [cx + dx, 0, cz + dz];
        const rect = footRect(name, at, yaw);

        // A way round it: 0.5 m to every wall it doesn't touch
        if (rect.x0 < inner.x0 + 0.45 || rect.x1 > inner.x1 - 0.45 || rect.z0 < inner.z0 + 0.45 || rect.z1 > inner.z1 - 0.45) continue;

        if (floorUsed.some((q) => overlaps(q, rect))) continue;
        floorUsed.push(rect);
        placed.push({ name, at, yaw, rect, load: 0 });
        build(name, at, yaw + (r() - 0.5) * 0.1, opts);
        break;
      }

      continue;
    }

    onEdge(name, it.place === 'wall' ? 'back' : it.place, opts, mount === 'wall');
  }

  // The room's light, when no fitting for it was in the inventory
  if (room.light && !fitted && fitting) {
    const mount = PROP_MOUNT[fitting];

    if (mount === 'wall') onEdge(fitting, 'back', {}, true);
    else if (mount === 'surface' || mount === 'floor') onEdge(fitting, 'side', { lit: true, on: true }, false);
  }

  if (lamp) lamps.push(lamp);
}

// ---------------------------------------------------------------- the house

/** What a built shell tells the house around it: its windows, lamps, rooms and doorways. */
interface BuiltShell {
  windows: ShellWin[];
  lamps: Lamp[];
  rooms: ShellRoom[];
  doors: ShellDoor[];
}

/**
 * Builds the shell and furniture of a house in the current frame and returns its windows fitted
 * to the rooms (for the house to dress on the outside) and the lamps its lit rooms put out.
 */
export function houseShell(b: Builder, r: () => number, s: ShellSpec): BuiltShell {
  const plan = HOUSE_PLANS[s.kind];
  const { w, d, y0, top } = s;
  const T = WALL_T;
  const k = s.mirror ? -1 : 1;
  const floorId = pickW(r, plan.floors);
  const wallId = pickW(r, plan.walls);
  const newer = s.kind === 'concrete' || s.kind === 'storey';

  // The rooms in metres, mirrored if need be, the sit-out left to the house (it is outdoors)
  const src = s.rooms ?? plan.rooms.filter((q) => (q.level ?? 0) === (s.level ?? 0) && q.kind !== 'sitout' && !q.optional).map((q): Room => ({ ...q, x: [q.x[0] * w, q.x[1] * w], z: [q.z[0] * d, q.z[1] * d] }));

  const rooms: ShellRoom[] = src.map((q) => {
    const x0 = Math.min(q.x[0] * k, q.x[1] * k);
    const x1 = Math.max(q.x[0] * k, q.x[1] * k);
    const kind = s.rename?.[q.id] ?? q.kind;
    const fid: FloorId = q.floor ? q.floor[Math.floor(r() * q.floor.length)]! : kind === 'store' || kind === 'kitchen' ? (floorId === 'redOxide' ? 'redOxideWorn' : floorId) : floorId;
    // Newer houses paint each room its own distemper; old ones limewash all alike, the kitchen greyer
    let wid: WallId = wallId;

    if (newer && kind !== 'front' && r() < 0.5) wid = pickW(r, plan.walls);

    if (!newer && kind === 'kitchen' && s.kind !== 'hut') wid = 'limeGrey';
    const lt = s.lit && !s.bare ? rollRoomLight(kind, s.kind, r) : null;

    return { id: q.id, kind, x0, x1, z0: q.z[0], z1: q.z[1], floor: dim(INTERIOR_FLOORS[fid], 0.9 + r() * 0.15), floorId: fid, wall: dim(INTERIOR_WALLS[wid], 0.88 + r() * 0.12), light: lt ? { id: lt.id, place: lt.place } : null, closed: false, entered: false };
  });

  const byId = new Map(rooms.map((q) => [q.id, q]));
  const roomAt = (x: number, z: number) => rooms.find((q) => inside(q, x, z)) ?? null;

  // Doorways in metres, on their wall lines
  const doorsSrc = [...(s.doors ?? plan.doors).filter((q) => !s.dropDoors?.includes(`${q.a}-${q.b}`)), ...(s.addDoors ?? [])];
  const doors: ShellDoor[] = [];

  for (const q of doorsSrc) {
    const ra = byId.get(q.a);

    if (!ra) continue;
    const out = q.b === 'out';
    const rb = out ? null : byId.get(q.b);

    if (!out && !rb) continue;
    let axis: 'x' | 'z';
    let c: number;
    let u: number;

    if (out) {
      const ex = Math.abs(Math.abs(q.at[0]) - 1) < 1e-3 && q.along === 'z';
      axis = ex ? 'z' : 'x';
      c = ex ? Math.sign(q.at[0]) * k * (w - T / 2) : Math.sign(q.at[1]) * (d - T / 2);
      u = ex ? q.at[1] * d : q.at[0] * w * k;

      if (!ex && q.at[1] > 0 && s.frontX !== undefined) u = s.frontX;
    } else {
      // The wall the two rooms share, and the door kept inside its run
      const A = ra;
      const B = rb!;

      if (Math.abs(A.x1 - B.x0) < 0.02 || Math.abs(B.x1 - A.x0) < 0.02) {
        axis = 'z';
        c = Math.abs(A.x1 - B.x0) < 0.02 ? A.x1 : A.x0;
        const lo = Math.max(A.z0, B.z0) + (Math.max(A.z0, B.z0) <= -d + 1e-3 ? T : PART_T / 2);
        const hi = Math.min(A.z1, B.z1) - (Math.min(A.z1, B.z1) >= d - 1e-3 ? T : PART_T / 2);
        u = Math.min(hi - q.width / 2 - 0.12, Math.max(lo + q.width / 2 + 0.12, q.at[1] * d));

        if (hi - lo < q.width + 0.2) continue;
      } else if (Math.abs(A.z1 - B.z0) < 0.02 || Math.abs(B.z1 - A.z0) < 0.02) {
        axis = 'x';
        c = Math.abs(A.z1 - B.z0) < 0.02 ? A.z1 : A.z0;
        const lo = Math.max(A.x0, B.x0) + (Math.max(A.x0, B.x0) <= -w + 1e-3 ? T : PART_T / 2);
        const hi = Math.min(A.x1, B.x1) - (Math.min(A.x1, B.x1) >= w - 1e-3 ? T : PART_T / 2);
        u = Math.min(hi - q.width / 2 - 0.12, Math.max(lo + q.width / 2 + 0.12, q.at[0] * w * k));

        if (hi - lo < q.width + 0.2) continue;
      } else continue;
    }

    // The front door of a house that is up stands open or curtained; a dark house is shut
    const front = out && axis === 'x' && c > 0;
    let kind = q.kind;
    let open = r() < q.open;

    if (front) {
      if (!s.lit) open = kind !== 'door';
      else if (kind === 'door') {
        open = true;

        if (r() < 0.25) kind = 'curtain';
      } else open = true;
    } else if (!s.lit && kind === 'door') open = false;
    // The leaf swings into the room `a` (into the house for an outside door)
    const into = axis === 'x' ? Math.sign(((ra.z0 + ra.z1) / 2) - c) || 1 : Math.sign(((ra.x0 + ra.x1) / 2) - c) || 1;
    doors.push({ a: q.a, b: q.b, axis, c, u, width: q.width, height: q.height, kind, open, into, hinge: r() < 0.5 ? 1 : -1 });
  }

  const holeOf = (q: ShellDoor): Hole => ({ u: q.u, hw: q.width / 2 + (q.kind === 'opening' ? 0 : 0.06), y0: -1, y1: q.height + (q.kind === 'opening' ? 0 : 0.06) });

  // Windows: on their side, nudged inside the room behind them, then open, half or shut
  const windows: ShellWin[] = s.windows.map((win) => {
    const side = sideOf(win.yaw);
    const alongX = side === 'front' || side === 'back';
    let u = alongX ? win.at[0] : win.at[2];
    const inX = alongX ? u : side === 'right' ? w - T - 0.1 : -w + T + 0.1;
    const inZ = alongX ? (side === 'front' ? d - T - 0.1 : -d + T + 0.1) : u;
    const room = roomAt(inX, inZ);
    let hw = win.hw;

    if (room) {
      const lo = (alongX ? room.x0 : room.z0) + (Math.abs(alongX ? room.x0 : room.z0) >= (alongX ? w : d) - 1e-3 ? T : PART_T / 2) + 0.12;
      const hi = (alongX ? room.x1 : room.z1) - (Math.abs(alongX ? room.x1 : room.z1) >= (alongX ? w : d) - 1e-3 ? T : PART_T / 2) - 0.12;
      hw = Math.min(hw, (hi - lo) / 2);
      u = Math.min(hi - hw, Math.max(lo + hw, u));
    }

    const at: V3 = alongX ? [u, win.at[1], win.at[2]] : [win.at[0], win.at[1], u];
    const dress = room ? ROOM_DRESS[room.kind].shutters : 'shut';
    const lit = !!room?.light;
    const state: WinState = !s.lit ? 'shut' : lit ? (dress === 'shut' ? 'half' : 'open') : dress === 'shut' ? 'shut' : r() < 0.5 ? dress : 'half';

    return { ...win, at, hw, side, state, lit, room: room?.kind };
  });

  // A room no one can see into (every door shut, every window shut) keeps its light off and
  // goes unfurnished; nothing in it would ever be drawn on screen
  for (const q of rooms) {
    const ds = doors.filter((x) => x.a === q.id || x.b === q.id);
    const seen = ds.some((x) => x.kind !== 'door' || x.open) || windows.some((x) => x.state !== 'shut' && roomAt(x.side === 'front' || x.side === 'back' ? x.at[0] : x.side === 'right' ? w - T - 0.1 : -w + T + 0.1, x.side === 'front' ? d - T - 0.1 : x.side === 'back' ? -d + T + 0.1 : x.at[2]) === q);

    if (!seen) {
      q.closed = true;
      q.light = null;
    }
  }

  // The rooms one can walk to from outside through doorways that are not shut doors
  const pass = (x: ShellDoor) => x.kind !== 'door' || x.open;
  const reach = new Set(doors.flatMap((x) => (x.b === 'out' && pass(x) ? [x.a] : [])));

  for (let grew = true; grew; ) {
    grew = false;

    for (const x of doors) {
      if (x.b === 'out' || !pass(x) || reach.has(x.a) === reach.has(x.b)) continue;
      reach.add(x.a);
      reach.add(x.b);
      grew = true;
    }
  }

  for (const q of rooms) q.entered = reach.has(q.id);

  // ------------------------------------------------ floors
  b.open(() => {
    for (const q of rooms) {
      const x0 = q.x0 <= -w + 1e-3 ? -w + T : q.x0;
      const x1 = q.x1 >= w - 1e-3 ? w - T : q.x1;
      const z0 = q.z0 <= -d + 1e-3 ? -d + T : q.z0;
      const z1 = q.z1 >= d - 1e-3 ? d - T : q.z1;
      const y = y0 + 0.006;
      b.plane(q.floor, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0]);
    }

    // Polished red oxide gone near black where feet cross each doorway
    for (const q of doors) {
      const ra = byId.get(q.a)!;

      if (!ra.floorId.startsWith('redOxide') && ra.floorId !== 'cowDung') continue;
      const y = y0 + 0.008;
      const ww = q.width / 2;
      const dep = 0.45;
      const sgn = q.into;
      const P0: V3 = q.axis === 'x' ? [q.u - ww, y, q.c] : [q.c, y, q.u - ww];
      const P1: V3 = q.axis === 'x' ? [q.u + ww, y, q.c] : [q.c, y, q.u + ww];
      const P2: V3 = q.axis === 'x' ? [q.u + ww * 0.7, y, q.c + sgn * dep] : [q.c + sgn * dep, y, q.u + ww * 0.7];
      const P3: V3 = q.axis === 'x' ? [q.u - ww * 0.7, y, q.c + sgn * dep] : [q.c + sgn * dep, y, q.u - ww * 0.7];
      b.plane(dim(ra.floor, 0.6), P0, P1, P2, P3, [0, 1, 0]);
    }
  });

  // What runs along the foot of a room's walls: a 10 cm skirting of the floor's own red oxide or
  // mosaic (cement in a screed room), and in old houses and huts the monsoon's rising damp, the
  // wall's colour gone dull to a ragged line 0.2-0.5 m up, worst on the outer walls
  const older = s.kind === 'old' || s.kind === 'tharavad' || s.kind === 'hut';

  const feet = (q: ShellRoom, side: number, outerWall: boolean): Foot[] => {
    const out: Foot[] = [];

    if (older && (outerWall || s.kind === 'hut')) out.push({ side, mat: dim(q.wall, 0.72), h: outerWall ? 0.22 : 0.12, ragged: outerWall ? 0.3 : 0.15 });

    if (q.floorId !== 'cowDung') out.push({ side, mat: dim(q.floor, 0.92), h: 0.1 });

    return out;
  };

  // ------------------------------------------------ outer walls, split by the room behind
  const firstWall = b.solids.length;
  const sides: Side[] = ['front', 'back', 'left', 'right'];

  for (const side of sides) {
    if (s.skip?.includes(side)) continue;
    const alongX = side === 'front' || side === 'back';
    const sg = side === 'front' || side === 'right' ? 1 : -1;
    const c = sg * ((alongX ? d : w) - T / 2);
    const a0 = alongX ? -w : -d + T;
    const a1 = alongX ? w : d - T;

    const holes: Hole[] = [
      ...doors.flatMap((q) => (q.b === 'out' && q.axis === (alongX ? 'x' : 'z') && Math.abs(q.c - c) < 0.01 ? [holeOf(q)] : [])),
      ...windows.flatMap((q) => (q.side === side ? [{ u: alongX ? q.at[0] : q.at[2], hw: q.hw, y0: q.at[1] - q.hh - y0, y1: q.at[1] + q.hh - y0 }] : [])),
    ].map((h) => ({ ...h, y0: h.y0 + y0, y1: h.y1 + y0 }));

    // Room spans along this side
    const spans = rooms
      .flatMap((q) => ((alongX ? (sg > 0 ? q.z1 >= d - 1e-3 : q.z0 <= -d + 1e-3) : sg > 0 ? q.x1 >= w - 1e-3 : q.x0 <= -w + 1e-3) ? [{ q, lo: alongX ? q.x0 : q.z0, hi: alongX ? q.x1 : q.z1 }] : []))
      .sort((p, q) => p.lo - q.lo);

    spans.forEach(({ q, lo, hi }, i) => {
      const s0 = i === 0 ? a0 : Math.max(a0, lo);
      const s1 = i === spans.length - 1 ? a1 : Math.min(a1, hi);
      const mine = holes.filter((h) => h.u >= s0 - 1e-3 && h.u < s1 + 1e-3);
      const inner = q.wall;
      wallRun(b, alongX ? 'x' : 'z', c, s0, s1, T, y0 - 0.02, top, s.outer, inner, -sg, mine, feet(q, -sg, true));
    });

    // The plinth band round the outer foot, a hair proud, broken at the doors
    if (s.band) {
      const band = s.band;
      const doorsHere = holes.filter((h) => h.y0 < y0);
      b.open(() => {
        let u = alongX ? -w - 0.01 : -d - 0.01;
        const end = alongX ? w + 0.01 : d + 0.01;
        const cut = [...doorsHere].sort((p, q) => p.u - q.u).map((h) => [h.u - h.hw, h.u + h.hw] as const);

        for (const [ca, cb] of [...cut, [end, end] as const]) {
          if (ca - u > 0.02) {
            const m = (u + ca) / 2;
            const hh = (band.y1 - y0 + 0.3) / 2;
            const ym = (band.y1 + y0 - 0.3) / 2;
            const off = sg * ((alongX ? d : w) + 0.012);
            b.box(band.mat, alongX ? [m, ym, off] : [off, ym, m], alongX ? [(ca - u) / 2, hh, 0.012] : [0.012, hh, (ca - u) / 2]);
          }

          u = cb;
        }
      });
    }
  }

  // ------------------------------------------------ partitions, from the rooms that share an edge
  for (let i = 0; i < rooms.length; i++) {
    for (let j = 0; j < rooms.length; j++) {
      if (i === j) continue;
      const A = rooms[i]!;
      const B = rooms[j]!;

      const holesOn = (axis: 'x' | 'z', c: number) =>
        doors.flatMap((q) => {
          if (q.axis !== axis || Math.abs(q.c - c) >= 0.02 || !((q.a === A.id && q.b === B.id) || (q.a === B.id && q.b === A.id))) return [];
          const h = holeOf(q);

          return [{ ...h, y0: h.y0 + y0, y1: h.y1 + y0 }];
        });

      // A on the -x side of B
      if (Math.abs(A.x1 - B.x0) < 0.02) {
        const lo = Math.max(A.z0, B.z0);
        const hi = Math.min(A.z1, B.z1);

        if (hi - lo > 0.05) {
          const a0 = lo <= -d + 1e-3 ? -d + T : lo - PART_T / 2;
          const a1 = hi >= d - 1e-3 ? d - T : hi + PART_T / 2;
          wallRun(b, 'z', A.x1, a0, a1, PART_T, y0 - 0.02, top, A.wall, B.wall, 1, holesOn('z', A.x1), [...feet(A, -1, false), ...feet(B, 1, false)]);
        }
      }

      // A on the -z side of B
      if (Math.abs(A.z1 - B.z0) < 0.02) {
        const lo = Math.max(A.x0, B.x0);
        const hi = Math.min(A.x1, B.x1);

        if (hi - lo > 0.05) {
          const a0 = lo <= -w + 1e-3 ? -w + T : lo + PART_T / 2;
          const a1 = hi >= w - 1e-3 ? w - T : hi - PART_T / 2;
          wallRun(b, 'x', A.z1, a0, a1, PART_T, y0 - 0.02, top, A.wall, B.wall, 1, holesOn('x', A.z1), [...feet(A, -1, false), ...feet(B, 1, false)]);
        }
      }
    }
  }

  // ------------------------------------------------ doors
  for (const q of doors) if (!(s.frontDressed && q.b === 'out' && q.axis === 'x' && q.c > 0)) dressDoor(b, r, q, y0, q.b === 'out' ? T : PART_T, s.leaf);

  // A veranda can sit above the bake's two-metre terrain cutoff. Keep walls and
  // doors within reach of the ground floor even on the downhill side of the house.
  if (!s.level) {
    const floor = b.t.at[1] + y0;

    for (let i = firstWall; i < b.solids.length; i++) {
      const solid = b.solids[i];

      if (solid.kind === 'box' && solid.c[1] - solid.h[1] <= floor + 2) solid.high = true;
    }
  }

  // ------------------------------------------------ furniture and light, room by room
  const lamps: Lamp[] = [];

  for (const q of rooms) {
    if (q.closed || s.bare) continue;

    const inner: Rect = {
      x0: q.x0 <= -w + 1e-3 ? -w + T : q.x0 + PART_T / 2,
      x1: q.x1 >= w - 1e-3 ? w - T : q.x1 - PART_T / 2,
      z0: q.z0 <= -d + 1e-3 ? -d + T : q.z0 + PART_T / 2,
      z1: q.z1 >= d - 1e-3 ? d - T : q.z1 - PART_T / 2,
    };

    const edges: Edge[] = [
      { axis: 'x', c: inner.z0, n: 1, u0: inner.x0, u1: inner.x1, used: [], door: false },
      { axis: 'x', c: inner.z1, n: -1, u0: inner.x0, u1: inner.x1, used: [], door: false },
      { axis: 'z', c: inner.x0, n: 1, u0: inner.z0, u1: inner.z1, used: [], door: false },
      { axis: 'z', c: inner.x1, n: -1, u0: inner.z0, u1: inner.z1, used: [], door: false },
    ];

    const keepOut: Rect[] = [];

    for (const e of edges) {
      const wallC = e.c - e.n * (Math.abs(e.c) >= (e.axis === 'x' ? d : w) - T - 1e-3 ? T / 2 : PART_T / 2);

      for (const x of doors) {
        if (x.axis !== e.axis || Math.abs(x.c - wallC) > 0.03 || x.u < e.u0 - 0.1 || x.u > e.u1 + 0.1) continue;

        if (x.a !== q.id && x.b !== q.id) continue;
        e.door = true;
        const hw = x.width / 2 + 0.2;
        e.used.push({ u0: x.u - hw, u1: x.u + hw, y0: 0, y1: 3 });
        const p0 = edgePoint(e, x.u - hw, 0);
        const p1 = edgePoint(e, x.u + hw, 0.95);
        keepOut.push({ x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), z0: Math.min(p0[2], p1[2]), z1: Math.max(p0[2], p1[2]) });

        // An open leaf standing out from the wall by its hinge, on this side
        if (x.kind === 'door' && x.open && x.into === e.n) {
          const hs = x.width >= 0.95 ? [-1, 1] : [x.hinge];

          for (const h of hs) {
            const hu = x.u + h * (x.width / 2);
            const L = x.width / hs.length;
            const a = edgePoint(e, hu - 0.12, 0);
            const c2 = edgePoint(e, hu + 0.12, L + 0.1);
            keepOut.push({ x0: Math.min(a[0], c2[0]), x1: Math.max(a[0], c2[0]), z0: Math.min(a[2], c2[2]), z1: Math.max(a[2], c2[2]) });
          }
        }
      }

      for (const x of windows) {
        const alongX = x.side === 'front' || x.side === 'back';

        if ((e.axis === 'x') !== alongX) continue;
        const outerC = x.side === 'front' ? d - T : x.side === 'back' ? -d + T : x.side === 'right' ? w - T : -w + T;

        if (Math.abs(outerC - e.c) > 0.03) continue;
        const u = alongX ? x.at[0] : x.at[2];

        if (u < e.u0 || u > e.u1) continue;
        // The sill and the opening above it: nothing hung over it, nothing tall against it
        e.used.push({ u0: u - x.hw - 0.05, u1: u + x.hw + 0.05, y0: x.at[1] - y0 - x.hh - 0.12, y1: 3.2 });
      }
    }

    b.with({ at: [0, y0, 0], yaw: 0 }, () => furnish(b, r, q, inner, edges, keepOut, s.kind, s.faith, s.lit, s.fanY - y0, !!s.ties, top - y0, lamps));
  }


  return { windows, lamps, rooms, doors };
}
