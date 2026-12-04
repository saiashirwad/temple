import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { bedrockShelves, bigBoulders, bridgeBamboo, channel, crossingBars, driftLogs, riversideTrees } from '../../content/river.ts';
import dressing from '../../content/surface-dressing.json';
import { heightAt } from '../terrain.ts';
import { PATCH, RIVER, riverLevel, riverPoint, riffleStone, WATER_HALF } from './river.ts';
import { M } from '../../content/world.ts';
import { trailNear } from './trail.ts';

const stone = (color: number): Mat => ({ color: hex(color), roughness: 0.85, pattern: P.RIVER_ROCK });

// Kerala's Ghats streams run over charnockite and gneiss, not basalt: dark grey-green
// boulders, and cobbles of grey gneiss, white vein quartz, brown iron-stained pebbles
// washed out of the laterite, and the odd black hornblende one.
const CHARNOCKITE = [0x394445, 0x343c3a, 0x41494a, 0x3b3f38].map(stone);
const MOSS = stone(0x525835);
const COBBLE = [0x726450, 0x615e51, 0x696865, 0x7b7a74, 0x57534c, 0x8a8478, 0x6e5a44, 0x3f3d3a].map(stone);
const QUARTZ = stone(0xa29e94);

// Banded gneiss bedrock: paler and browner than the charnockite boulders, in thin bands
const GNEISS = [0x57544d, 0x4e4d48, 0x5e5a51, 0x514c45].map(stone);

// The big boulders' dry crowns: paler, greyer charnockite, dusted with silt and lichen
const BOULDER = [0x5d5b55, 0x66625a, 0x545650, 0x6b675f, 0x5a564c].map(stone);

// Drift logs, stripped of bark by the floods and bleached silver-grey by the sun
const DRIFTWOOD: Mat = { color: hex(0x8d887d), roughness: 0.7, pattern: P.WOOD };

// Flood wrack: straw-coloured grass stems, then dead leaves gone grey-brown in the sun
const WRACK = [0x7d7058, 0x6b5f4a, 0x8a7d62, 0x5e4a36, 0x4d3d2c, 0x6a5840].map(c => ({ color: hex(c), roughness: 0.35, pattern: P.LILY, doubleSided: true }));

// A dead bamboo culm, gone straw-grey
const DEAD_CULM: Mat = { color: hex(0x8f8462), roughness: 0.7, pattern: P.WOOD };

// Twigs the flood stripped and silted grey
const FLOODWOOD: Mat = { color: hex(0x6d665b), roughness: 0.7, pattern: P.WOOD };

// The black of water standing in a pothole drilled into the shelf
const POTHOLE = stone(0x0d100f);

// Leaves come down in the wet-season spates and raft up where the water stills.
const LEAF = dressing.leafColours.map(h => ({ color: hex(parseInt(h, 16)), roughness: 0.35, pattern: P.LILY, doubleSided: true }));

/** The long axis of a stone set across the current, as bar cobbles settle (imbrication). */
const ACROSS = Math.atan2(-RIVER.u[0], -RIVER.u[1]);

/** A log-normal draw: most stones near the median, a long tail of big ones. */
function logNormal(r: () => number, median: number, sigma: number, lo: number, hi: number) {
  const z = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

  return Math.min(Math.max(median * Math.exp(sigma * z), lo), hi);
}

const cobble = (r: () => number) => {
  const pick = r();

  return pick < 0.06 ? QUARTZ : COBBLE[Math.floor(r() * COBBLE.length)]!;
};

/**
 * A water-worn stone `size` across its middle axis, turned by `yaw`. Real cobbles vary in
 * shape (Zingg's discs, blades, rods, spheres), so each draws its own axis ratios.
 */
function pebble(b: Builder, r: () => number, mat: Mat, at: V3, size: number, yaw: number, bump: number, flat = 0.42 + r() * 0.36, bedded = true) {
  const long = 1.15 + r() * 0.6;
  const c = Math.cos(-yaw), s = Math.sin(-yaw);
  // Rotate the centre into the turned frame so each stone keeps its own lumps.
  const local: V3 = [at[0] * c + at[2] * s, at[1], -at[0] * s + at[2] * c];
  const radii: V3 = [size * long, size * flat, size];
  b.with({ at: [0, 0, 0], yaw }, () => (bedded ? b.blob(mat, local, radii, 5, 2, bump, true) : b.blob(mat, local, radii, 7, 4, bump)));

  return radii[1];
}

/**
 * A slab of bedrock in river coordinates: a flat top with a rounded lip, the riser falling to
 * `bottom`. Its outline is a squarish superellipse (joint-bounded blocks) with a ragged edge.
 */
function slab(b: Builder, mat: Mat, s: number, v: number, along: number, across: number, top: number, bottom: number, strike: number, r: () => number) {
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const cs = Math.cos(strike), sn = Math.sin(strike);
  const tilt = (r() - 0.5) * 0.04;
  const bevel = Math.min(0.07 + r() * 0.06, (top - bottom) * 0.4);
  const place = (ds: number, dv: number) => riverPoint(s + ds * cs - dv * sn, v + ds * sn + dv * cs);
  // Gently uneven top, falling a touch downstream, and grooved along the foliation
  const topAt = (ds: number, dv: number, f = 1) => top + tilt * ds + 0.015 * Math.sin(dv * 3.1 + ph[0]!) * f;

  b.surface(mat, 22, 7, (u, w) => {
    const a = -u * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const n = 3.6;

    const edge = (1 + 0.07 * Math.sin(3 * a + ph[0]!) + 0.05 * Math.sin(7 * a + ph[1]!) + 0.03 * Math.sin(13 * a + ph[2]!))
      / (Math.abs(ca / along) ** n + Math.abs(sa / across) ** n) ** (1 / n);

    // Top out to 90 % of the outline, a rounded lip, then the riser flaring a little to the bed
    const f = w < 0.6 ? Math.max(w / 0.6, 0.002) * 0.9 : w < 0.75 ? 0.9 + 0.1 * Math.sin((w - 0.6) / 0.15 * Math.PI / 2) : 1 + (w - 0.75) / 0.25 * 0.08;
    const drop = w < 0.6 ? 0 : w < 0.75 ? bevel * (1 - Math.cos((w - 0.6) / 0.15 * Math.PI / 2)) : bevel + (top - bottom - bevel) * (w - 0.75) / 0.25;
    const ds = ca * edge * f, dv = sa * edge * f;
    const [x, z] = place(ds, dv);

    return [x, w < 0.75 ? topAt(ds, dv, f) - drop : top - drop, z];
  });

  return { place, topAt };
}

/** Gneiss shelves stepping down the stream, a pothole or two ground into their tops. */
function shelves(b: Builder, r: () => number) {
  for (const shelf of bedrockShelves) {
    for (let k = 0; k < shelf.steps; k++) {
      const s = shelf.s + k * shelf.along * 1.35;
      const v = shelf.v + (r() - 0.5) * 0.6 - Math.sign(shelf.v) * k * 0.35;
      const along = shelf.along * (0.85 + r() * 0.3);
      const across = shelf.across * (1 - k * 0.12) * (0.9 + r() * 0.2);
      const top = riverLevel(s) + shelf.top - k * shelf.drop;
      const [x, z] = riverPoint(s, v);
      const bottom = Math.min(heightAt(x, z), top - 0.3) - 0.35;
      const rock = slab(b, GNEISS[Math.floor(r() * GNEISS.length)]!, s, v, along, across, top, bottom, shelf.strike + (r() - 0.5) * 0.2, r);

      // Potholes: round, 15-50 cm across, drilled where a stone is spun by the monsoon current
      if (r() < 0.6) {
        const ds = (r() - 0.5) * along * 0.9, dv = (r() - 0.5) * across * 0.9;
        const [px, pz] = rock.place(ds, dv);
        const radius = 0.08 + r() * 0.17;
        const y = rock.topAt(ds, dv) + 0.006 + radius * 0.08;
        b.disc(POTHOLE, [px, y, pz], radius, 10, 1);

        // The grinder, a cobble left in the mouth of the hole
        if (r() < 0.4) pebble(b, r, cobble(r), [px + radius * 0.3, y, pz], radius * 0.35, r() * 6.28, 0.3);
      }

      // Loose cobbles and grit trapped in the joints at the foot of each step
      for (let i = 0; i < 6; i++) {
        const ds = along * (1 + r() * 0.2), dv = (r() - 0.5) * across * 1.8;
        const [cx, cz] = riverPoint(s + ds, v + dv);
        const g = heightAt(cx, cz);
        const w = logNormal(r, 0.07, 0.5, 0.03, 0.2);
        const at: V3 = [cx, Math.max(g, top - shelf.drop - 0.05) + w * 0.1, cz];

        if (at[1] < riverLevel(s) - 0.25) continue;
        pebble(b, r, cobble(r), at, w, ACROSS + (r() - 0.5) * 1.2, 0.34);
      }
    }
  }
}

/**
 * The big boulders, dry and pale above the dark wet band the shader draws at the waterline,
 * with smaller stones jammed round their feet and a bleached drift log or two across them.
 */
function boulders(b: Builder, r: () => number) {
  const tops = bigBoulders.map(({ s, v, size, show }) => {
    const [x, z] = riverPoint(s, v);
    const level = riverLevel(s);
    let ry = size * (0.36 + r() * 0.1);
    // The centre sits so `show` of the height stands above low water, the foot down in the bed
    const top = level + ry * 2 * show;
    ry = Math.max(ry, (top - heightAt(x, z) + 0.15) / 2);
    const cy = top - ry;
    const radii: V3 = [size * (0.5 + r() * 0.12), ry, size * (0.42 + r() * 0.1)];
    const yaw = r() * 6.28;
    b.with({ at: [x, 0, z], yaw }, () => b.blob(BOULDER[Math.floor(r() * BOULDER.length)]!, [0, cy, 0], radii, 12, 8, 0.11));

    // Stones the current has packed against the boulder's upstream face, and a few in its lee
    for (let i = 0; i < 5; i++) {
      const up = i < 3 ? -1 : 1;
      const a = (r() - 0.5) * 2.2;
      const reach = size * (0.48 + r() * 0.12);
      const at = ground(s + up * Math.cos(a) * reach, v + Math.sin(a) * reach, 0);
      const w = logNormal(r, 0.28, 0.4, 0.12, 0.6);
      pebble(b, r, CHARNOCKITE[Math.floor(r() * CHARNOCKITE.length)]!, [at[0], at[1] - w * 0.12, at[2]], w, r() * 6.28, 0.34, 0.55 + r() * 0.3, false);
    }

    // The biggest catch a jam of spate debris on their upstream face: branches piled across
    // the current from the waterline up, twigs and straw combed into them
    if (size >= 2.2) {
      const face = Math.max(radii[0], radii[2]) * 0.92;

      for (let i = 0; i < 9; i++) {
        const len = 0.8 + r() * 2.2;
        const g = 0.015 + r() * 0.05;
        const y = level - 0.08 + (i / 9) * ry * 1.1 + r() * 0.1;
        const lean = (r() - 0.5) * 0.6;
        const across = (r() - 0.5) * 0.6;

        const stem: V3[] = [-0.5, 0, 0.5].map((k): V3 => {
          const [px, pz] = riverPoint(s - face - g - k * len * Math.sin(lean) - Math.abs(k) * 0.25, v + across + k * len * Math.cos(lean));

          return [px, y + Math.abs(k) * (r() - 0.3) * 0.3, pz];
        });

        b.sweep(i % 3 === 0 ? DRIFTWOOD : FLOODWOOD, stem, [g, g * 0.85, g * 0.5], 5);

        if (r() < 0.5) {
          const fork = stem[1]!;
          b.bar(FLOODWOOD, fork, [fork[0] + (r() - 0.5) * 0.7, fork[1] + 0.1 + r() * 0.25, fork[2] + (r() - 0.5) * 0.7], g * 0.4);
        }
      }

      for (let i = 0; i < 14; i++) {
        const y = level + r() * ry * 1.0;
        const ds = -face - 0.1 - r() * 0.3, dv = (r() - 0.5) * 1.6;
        const [ax, az] = riverPoint(s + ds, v + dv);
        const [cx, cz] = riverPoint(s + ds + (r() - 0.5) * 0.15, v + dv + (r() - 0.5) * 0.5);
        straw(b, WRACK[Math.floor(r() * 3)]!, [ax, y, az], [cx, y + (r() - 0.5) * 0.1, cz], 0.003 + r() * 0.003);
      }
    }

    return { x, z, y: cy + ry * 0.92, level };
  });

  for (const log of driftLogs) {
    const a = tops[log.on[0]]!, c = tops[log.on[1]]!;
    const dx = c.x - a.x, dz = c.z - a.z, dy = c.y - a.y;
    const span = Math.hypot(dx, dz);
    const pts: V3[] = [];
    const radii: number[] = [];
    const from = -log.over[0] / span, to = 1 + log.over[1] / span;

    for (let i = 0; i <= 6; i++) {
      const t = from + (to - from) * (i / 6);
      const x = a.x + dx * t, z = a.z + dz * t;
      // Resting on the boulder tops; past them it droops to the bank or the water but stays clear
      const rest = a.y + dy * Math.min(Math.max(t, 0), 1) + log.girth - Math.max(-t, t - 1, 0) * span * 0.12;
      const floor = Math.max(heightAt(x, z), Math.min(a.level, c.level)) + log.girth * 0.9;
      pts.push([x + (r() - 0.5) * 0.06, Math.max(rest, floor), z + (r() - 0.5) * 0.06]);
      // The butt end thicker, the crown end snapped off short
      radii.push(log.girth * (1.15 - 0.4 * (i / 6)) * (0.94 + r() * 0.1));
    }

    b.sweep(DRIFTWOOD, pts, radii, 9);

    // Branch stubs snapped off by the boulders, and the splintered crown end
    for (const i of [2, 4]) {
      const p = pts[i]!;
      const side = r() < 0.5 ? -1 : 1;
      const len = 0.3 + r() * 0.5;
      b.sweep(DRIFTWOOD, [p, [p[0] - dz / span * side * len, p[1] + len * 0.5, p[2] + dx / span * side * len]], [log.girth * 0.4, log.girth * 0.18], 5);
    }

    const end = pts[6]!, prev = pts[5]!;

    for (let k = 0; k < 4; k++) {
      const f = 0.2 + r() * 0.3;
      b.bar(DRIFTWOOD, end, [end[0] + (end[0] - prev[0]) * f * 0.3 + (r() - 0.5) * 0.12, end[1] + (r() - 0.5) * 0.12, end[2] + (end[2] - prev[2]) * f * 0.3 + (r() - 0.5) * 0.12], log.girth * 0.2);
    }
  }
}

/** Low water to the top of the last spate's wrack line, in metres: monsoon floods in Ghats
 * streams run 1.5-3 m over the dry-season level (Kerala Water Resources gauge records). */
const FLOOD = 2.1;

/**
 * The flood line: a band of dried grass, leaves and twigs the last spate left stranded along
 * both banks at one height, the odd branch wedged where it caught.
 */
function floodLine(b: Builder, r: () => number) {
  for (let s = -62; s < 62; s += 1.0 + r() * 1.6) {
    for (const side of [-1, 1]) {
      if (r() < 0.2) continue;
      const level = riverLevel(s);
      // Nearly level, as flood marks are, a hand's width up or down where eddies piled it
      const line = level + FLOOD + 0.25 * Math.sin(s * 0.05 + side * 1.3) + (r() - 0.5) * 0.3;
      let v = WATER_HALF - 1;

      while (v < 16 && heightAt(...riverPoint(s, side * v)) < line) v += 0.1;

      if (v >= 16) continue;
      const [cx, cz] = riverPoint(s, side * v);

      if (trailNear(cx, cz, 4).distance < 1.8) continue;

      // Straws and grass stems lie along the current that dropped them
      for (let i = 0, n = 6 + Math.floor(r() * 10); i < n; i++) {
        const ds = (r() - 0.5) * 1.4, dv = (r() - 0.5) * 0.35;
        const len = 0.12 + r() * 0.35;
        const yaw = (r() - 0.5) * 0.9;
        const a = ground(s + ds, side * (v + dv), 0.012 + r() * 0.04);
        const tip = ground(s + ds + Math.cos(yaw) * len, side * (v + dv + Math.sin(yaw) * len), 0.012 + r() * 0.05);
        straw(b, WRACK[Math.floor(r() * 3)]!, a, tip, 0.003 + r() * 0.004);
      }

      for (let i = 0, n = 2 + Math.floor(r() * 6); i < n; i++) {
        const length = 0.06 + r() * 0.1;
        driedLeaf(b, WRACK[3 + Math.floor(r() * 3)]!, s + (r() - 0.5) * 1.2, side * (v + (r() - 0.5) * 0.4), length, r() * 6.28, r);
      }

      // A branch caught on the bank, one end snagged up on a root or stone
      if (r() < 0.16) {
        const len = 0.9 + r() * 1.8;
        const g = 0.018 + r() * 0.03;
        const a = ground(s - len / 2, side * (v + (r() - 0.5) * 0.4), g);
        const m = ground(s, side * v, g + 0.04 + r() * 0.1);
        const e = ground(s + len / 2, side * (v + (r() - 0.5) * 0.6), g + 0.08 + r() * 0.2);
        b.sweep(FLOODWOOD, [a, m, e], [g, g * 0.8, g * 0.45], 5);
      }
    }
  }
}

/**
 * Outside the bends the current undercuts the earth bank into a near-vertical face: roots of
 * the trees above hang out of it in curtains, fine ones looping free where the soil has gone,
 * and the cobbles of old terraces stick out of the cut.
 */
function cutBanks(b: Builder, r: () => number) {
  for (let s = -62; s < 62; s += 0.35 + r() * 0.6) {
    // The side away from the point bar, where carve() steepens the bank
    const side = Math.sin(s * 0.12 + 0.8) > 0 ? -1 : 1;

    if (Math.abs(Math.sin(s * 0.12 + 0.8)) < 0.3 || r() < 0.25) continue;
    const level = riverLevel(s);
    const at = (v: number) => heightAt(...riverPoint(s, side * v)) - level;
    let low = WATER_HALF - 1.5;

    while (low < 14 && at(low) < 0.25) low += 0.1;
    let high = low;

    while (high < 16 && at(high) < 2.4 + r() * 1.6) high += 0.1;

    // Only a real cut: at least 42 degrees from the lip down
    if (high >= 16 || at(high) - at(low) < (high - low) * 0.9) continue;
    const [cx, cz] = riverPoint(s, side * high);

    if (trailNear(cx, cz, 4).distance < 2) continue;

    if (r() < 0.8) {
      // A root out of the lip, down the face, its tip trailing at or near the waterline
      const girth = r() < 0.15 ? 0.04 + r() * 0.04 : 0.008 + r() * 0.02;
      const reach = 0.4 + r() * 0.6;
      const pts: V3[] = [];
      const radii: number[] = [];
      const drift = (r() - 0.5) * 0.8;

      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const v = high + (low + (1 - reach) * (high - low) - high) * t;
        // Free of the face in the middle where the soil has washed out from behind it
        const p = ground(s + drift * t, side * v, 0.02 + Math.sin(t * Math.PI) * (0.04 + girth * 2));
        pts.push(p);
        radii.push(girth * (1 - t * 0.75));
      }

      b.sweep(M.wood, pts, radii, girth > 0.03 ? 6 : 4);
    } else {
      // A cobble of the old terrace gravel half out of the cut
      const v = low + (high - low) * (0.2 + r() * 0.6);
      const w = logNormal(r, 0.12, 0.45, 0.05, 0.35);
      const p = ground(s, side * (v - w * 0.25), 0);
      pebble(b, r, cobble(r), p, w, r() * 6.28, 0.32, 0.5 + r() * 0.3, false);
    }
  }
}

/** A straw or stem: a thin ribbon from `a` to `b`, seen from both sides. */
function straw(b: Builder, mat: Mat, a: V3, c: V3, w: number) {
  const dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz) || 1;
  const ox = -dz / l * w, oz = dx / l * w;
  b.quad(mat, [a[0] - ox, a[1], a[2] - oz], [a[0] + ox, a[1], a[2] + oz], [c[0] + ox, c[1], c[2] + oz], [c[0] - ox, c[1], c[2] - oz], [0, 1, 0]);
}

/** A dry leaf lying on the bank, its corners following the ground and its edges curled up. */
function driedLeaf(b: Builder, mat: Mat, s: number, v: number, length: number, yaw: number, r: () => number) {
  const ax = Math.cos(yaw), az = Math.sin(yaw);
  const width = length * (0.3 + r() * 0.2);
  const curl = length * (0.05 + r() * 0.15);
  const p = (t: number, w: number, lift: number) => ground(s + ax * t * length - az * w, v + az * t * length + ax * w, 0.01 + lift);
  const tip = p(0.5, 0, 0), base = p(-0.5, 0, 0), mid = p(0.02, 0, 0);
  const l1 = p(-0.15, width * 0.5, curl), l2 = p(0.2, width * 0.42, curl);
  const r1 = p(-0.15, -width * 0.5, curl), r2 = p(0.2, -width * 0.42, curl);
  const up: V3 = [0, 1, 0];
  b.tri(mat, base, l1, mid, up);
  b.tri(mat, l1, l2, mid, up);
  b.tri(mat, l2, tip, mid, up);
  b.tri(mat, base, mid, r1, up);
  b.tri(mat, r1, mid, r2, up);
  b.tri(mat, r2, mid, tip, up);
}

/**
 * Under the bamboo brakes by the bridge: dead culms fallen out of the clump and lying down the
 * bank, and the mat of narrow dry leaves bamboo sheds all year.
 */
function bambooLitter(b: Builder, r: () => number) {
  for (const [s, v, scale] of bridgeBamboo) {
    const [x, z] = riverPoint(s, v);

    // planting.ts sets the clump only this far from the path
    if (trailNear(x, z, 5).distance <= 3.2) continue;

    for (let i = 0; i < 3; i++) {
      const a = r() * 6.28, len = (2.5 + r() * 3.5) * scale;
      const base = ground(s + Math.cos(a) * 0.5, v + Math.sin(a) * 0.5, 0.04);
      const mid = ground(s + Math.cos(a) * (0.5 + len * 0.5), v + Math.sin(a) * (0.5 + len * 0.5), 0.05 + r() * 0.15);
      const tip = ground(s + Math.cos(a + 0.1) * (0.5 + len), v + Math.sin(a + 0.1) * (0.5 + len), 0.03);
      const g = (0.03 + r() * 0.02) * scale;
      b.sweep(DEAD_CULM, [base, mid, tip], [g, g * 0.8, g * 0.4], 5);
    }

    for (let i = 0; i < 90; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 3 * scale;
      const ls = s + Math.cos(a) * d, lv = v + Math.sin(a) * d;
      const yaw = r() * 6.28, len = 0.1 + r() * 0.12;
      const p = ground(ls, lv, 0.01 + r() * 0.015);
      const q = ground(ls + Math.cos(yaw) * len, lv + Math.sin(yaw) * len, 0.01 + r() * 0.015);
      straw(b, WRACK[r() < 0.6 ? 2 : Math.floor(r() * 6)]!, p, q, 0.006 + r() * 0.004);
    }
  }
}

/** Where a riverside tree stands: out from the water until the bank is its `rise` high. */
export function riversideTreeAt(tree: (typeof riversideTrees)[number]) {
  const level = riverLevel(tree.s);
  let v = WATER_HALF;

  while (v < 16 && heightAt(...riverPoint(tree.s, tree.side * v)) - level < tree.rise) v += 0.1;
  const [x, z] = riverPoint(tree.s, tree.side * v);

  return { x, z, y: heightAt(x, z), v };
}

/**
 * The riverside trees' roots: thick ones out of the buttresses, down the bank face, over the
 * boulder they have gripped at its foot and into the water; finer ones across the face.
 */
function rootedTrees(b: Builder, r: () => number) {
  for (const tree of riversideTrees) {
    const at = riversideTreeAt(tree);
    const level = riverLevel(tree.s);
    const foot = WATER_HALF + tree.boulder * 0.25;
    const [bx, bz] = riverPoint(tree.s, tree.side * foot);
    const ry = tree.boulder * 0.4;
    const top = Math.max(heightAt(bx, bz), level) + ry * 1.1;
    b.with({ at: [bx, 0, bz], yaw: r() * 6.28 }, () => b.blob(BOULDER[Math.floor(r() * BOULDER.length)]!, [0, top - ry, 0], [tree.boulder * 0.55, ry, tree.boulder * 0.48], 10, 7, 0.1));

    for (let i = 0; i < 7; i++) {
      const big = i < 4;
      const girth = (big ? 0.09 + r() * 0.07 : 0.03 + r() * 0.03) * tree.scale;
      const ds = (r() - 0.5) * (big ? 1.6 : 4);
      const pts: V3[] = [ground(tree.s + ds * 0.15, tree.side * (at.v - 0.25), 0.25 + r() * 0.2)];

      // Down the face, hugging it, a little proud where the soil has washed from under it
      for (let k = 1; k <= 3; k++) {
        const v = at.v + (foot + tree.boulder * 0.3 - at.v) * (k / 4);
        pts.push(ground(tree.s + ds * (0.15 + k * 0.25), tree.side * v, girth * 1.2 + 0.03));
      }

      if (big) {
        // Over the boulder's crown and down its water side into the stream
        const across = (r() - 0.5) * tree.boulder * 0.7;
        const [ox, oz] = riverPoint(tree.s + across, tree.side * (foot + tree.boulder * 0.1));
        pts.push([ox, top + girth * 0.8, oz]);
        const [wx, wz] = riverPoint(tree.s + across * 1.3, tree.side * (foot - tree.boulder * 0.55));
        pts.push([wx, top - ry * 0.7, wz]);
        const [ex, ez] = riverPoint(tree.s + across * 1.5, tree.side * (foot - tree.boulder * 0.8));
        pts.push([ex, level - 0.25, ez]);
      }

      b.sweep(M.wood, pts, pts.map((_, k) => girth * (1 - 0.8 * k / (pts.length - 1)) + 0.006), big ? 7 : 5);
    }
  }
}

const ground = (s: number, v: number, lift: number): V3 => {
  const [x, z] = riverPoint(s, v);

  return [x, heightAt(x, z) + lift, z];
};

/** A flood sorts coarse stones onto bars and tangles branches in the exposed roots. */
export function riverStones(b: Builder) {
  const r = rng(91);
  // A stream of its own for the scanned boulders' shapes and shades, so the layout holds
  const tone = rng(103);

  const shade = (base: V3): V3 => {
    const value = 0.86 + tone() * 0.28, green = (tone() - 0.5) * 0.12, rust = tone() < 0.2 ? 0.08 : 0;

    return [base[0] * value * (1 + rust), base[1] * value * (1 + green), base[2] * value * (1 - rust - green * 0.5)];
  };

  shelves(b, rng(93));
  boulders(b, rng(95));
  floodLine(b, rng(97));
  cutBanks(b, rng(99));
  rootedTrees(b, rng(101));
  bambooLitter(b, rng(105));

  // Shingle bars: median 5 cm, sorted coarser at the bar head (upstream) and finer at its tail
  for (const bar of crossingBars) {
    for (let i = 0; i < 190; i++) {
      const u = (r() - 0.5) * 1.9;
      const s = bar.s + u * bar.length;
      const v = bar.v + (r() - 0.5) * bar.width * 1.6;
      const w = logNormal(r, 0.05 * (1 - u * 0.35), 0.55, 0.018, 0.24);
      // Bedded about a third of their height in the sand
      const at = ground(s, v, w * (0.12 - r() * 0.3));

      if (at[1] < riverLevel(s) - 0.1) continue;
      pebble(b, r, cobble(r), at, w, ACROSS + (r() - 0.5) * 1.1, 0.36);
    }

    const fork = ground(bar.s + 0.5, bar.v, 0.12);
    b.sweep(M.wood, [ground(bar.s - 1.4, bar.v + 0.58, 0.10), fork, ground(bar.s + 1.5, bar.v - 0.26, 0.09)], [0.14, 0.10, 0.042], 8);
    b.bar(M.wood, fork, ground(bar.s + 0.94, bar.v + 0.42, 0.40), 0.035);
  }

  const rows = Math.floor(PATCH.length / channel.riffleSpacing);

  for (let row = -rows; row <= rows; row++) {
    const centre = riffleStone(row);
    const [x, z] = riverPoint(centre.x, centre.y);
    const y = riverLevel(centre.x);
    const size = 0.63 + r() * 0.43;
    // The scan is 2.40 × 1.47 × 3.06 m with its origin on the underside.
    // Embed the base below low water so the current divides at the exposed crown.
    // Each its own shape and shade: some greyer, some greener with algae, some iron-brown
    const form = [0.72 * (0.85 + tone() * 0.3), 0.55 * (0.85 + tone() * 0.3), 0.64 * (0.85 + tone() * 0.3)];
    b.prop('stream-boulder', [x, y - size * form[1]! * 0.85, z], row * 2.39996, [size * form[0]!, size * form[1]!, size * form[2]!], shade([0.57, 0.64, 0.64]));

    // Smaller stones jammed round the riffle's keystone: median 40 cm, a few of a metre
    for (let i = 0; i < 5; i++) {
      const at = ground(centre.x + (r() - 0.46) * 4.3, centre.y + (r() - 0.5) * 3.6, 0.11);
      const w = logNormal(r, 0.4, 0.4, 0.2, 1.0);
      const flat = 0.6 + r() * 0.3;
      pebble(b, r, CHARNOCKITE[Math.floor(r() * CHARNOCKITE.length)]!, [at[0], at[1] - w * flat * 0.3, at[2]], w, r() * 6.28, 0.34, flat, false);
    }

    const side = Math.sin(centre.x * 0.12 + 0.8) > 0 ? 1 : -1;
    const lip = WATER_HALF + r() * 1.2;

    // The strand at the waterline: many small stones, a few big, piled at the foot of the bank
    for (let i = 0; i < 40; i++) {
      const at = ground(centre.x + (r() - 0.5) * 6, side * (lip + (r() - 0.5) * 2.5), 0);
      const w = logNormal(r, 0.06, 0.65, 0.02, 0.32);
      pebble(b, r, cobble(r), [at[0], at[1] + w * (0.1 - r() * 0.3), at[2]], w, r() < 0.6 ? ACROSS + (r() - 0.5) * 1.2 : r() * 6.28, 0.3);
    }

    for (let i = 0; i < 6; i++) {
      const at = ground(centre.x + (r() - 0.5) * 6.4, -side * (lip + r() * 4), -0.04);
      const w = logNormal(r, 0.95, 0.35, 0.5, 2.1);
      const yaw = r() * 6.28;

      if (i % 3 === 1) {
        b.prop('stream-boulder', [at[0], at[1] - w * 0.32, at[2]], row * 1.73 + i, [w * 0.72 * (0.85 + tone() * 0.3), w * 0.66 * (0.85 + tone() * 0.3), w * 0.79 * (0.85 + tone() * 0.3)], shade([0.81, 0.86, 0.75]));
      } else {
        // Half sunk in the bank; the floods have left only the crown and one flank
        const tall = 0.6 + r() * 0.35;
        pebble(b, r, CHARNOCKITE[i % CHARNOCKITE.length]!, [at[0], at[1] - w * 0.7 * tall * (0.25 + r() * 0.3), at[2]], w * 0.7, yaw, 0.41, tall, false);
      }

      if (i % 3 === 0) {
        // Moss keeps to the top and the side away from the water, where spates don't scour it
        const back = -side * w * (0.1 + r() * 0.15);
        const [mx, mz] = riverPoint(centre.x, 0);
        const dx = at[0] - mx, dz = at[2] - mz, d = Math.hypot(dx, dz) || 1;
        b.blob(MOSS, [at[0] + dx / d * Math.abs(back), at[1] + w * (0.2 + r() * 0.12), at[2] + dz / d * Math.abs(back)], [w * (0.55 + r() * 0.3), w * 0.16, w * (0.4 + r() * 0.2)], 7, 4, 0.36);
      }
    }

    // A raft of fallen leaves in the slack water behind the riffle and against the inside bank
    const fall = riverLevel(centre.x - 3) - riverLevel(centre.x + 3);

    if (fall < 0.35) {
      for (const [ds, dv, count] of [[1.6 + r() * 1.4, centre.y * 0.85, 10 + r() * 14], [r() * 4 - 2, side * (WATER_HALF - 0.7 - r() * 0.8), 14 + r() * 20]] as const) {
        const rs = centre.x + ds, spread = 0.35 + r() * 0.5;

        for (let i = 0; i < count; i++) {
          const s = rs + (r() + r() - 1) * spread * 1.8, v = dv + (r() + r() - 1) * spread;
          const [lx, lz] = riverPoint(s, v);
          const level = riverLevel(s);

          if (heightAt(lx, lz) > level - 0.03) continue;
          // Mostly 6-14 cm forest leaves; now and then a teak leaf the size of a plate
          const length = r() < 0.07 ? 0.25 + r() * 0.15 : 0.06 + r() * 0.08;
          floatingLeaf(b, LEAF[Math.floor(r() * LEAF.length)]!, [lx, level + 0.008 + i * 0.0004, lz], length, r() * 6.28, r);
        }
      }
    }

    const rootS = centre.x + 2.2;
    const crown = ground(rootS, -side * (lip + 3.4), 0.04);

    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 0.61 + (r() - 0.5) * 0.3;
      const elbow = ground(rootS + spread * 0.64, -side * (lip + 2.1 + (r() - 0.5) * 0.5), 0.12 + r() * 0.1);
      const toe = ground(rootS + spread * (1.2 + r() * 0.5), -side * (lip + 0.4 + r() * 0.5), 0.03 + r() * 0.04);
      const girth = 0.1 + r() * 0.08;
      b.sweep(M.wood, [crown, elbow, toe], [girth, girth * 0.45, 0.015], 6);
    }

    if (row % 3 === 0) {
      const butt = ground(rootS - 1.7, side * (lip + 0.6), 0.08);
      const fork = ground(rootS + 0.7, side * lip, 0.16);
      b.sweep(M.wood, [butt, fork, ground(rootS + 2.9, side * (lip - 0.25), 0.1)], [0.19, 0.12, 0.046], 7);
      b.sweep(M.wood, [fork, ground(rootS + 1.5, side * (lip - 0.75), 0.28)], [0.076, 0.022], 6);
    }
  }
}

/** A sodden leaf lying flat on the water: a pointed oval of six triangles, edges curled a little. */
export function floatingLeaf(b: Builder, mat: Mat, at: V3, length: number, yaw: number, r: () => number) {
  const ax = Math.cos(yaw), az = Math.sin(yaw);
  const width = length * (0.3 + r() * 0.2);
  const p = (t: number, w: number, lift = 0): V3 => [at[0] + ax * t * length - az * w, at[1] + lift, at[2] + az * t * length + ax * w];
  const tip = p(0.5, 0), base = p(-0.5, 0), up: V3 = [0, 1, 0];
  const l1 = p(-0.15, width * 0.5, 0.004), l2 = p(0.2, width * 0.42, 0.004);
  const r1 = p(-0.15, -width * 0.5, 0.004), r2 = p(0.2, -width * 0.42, 0.004);
  const mid = p(0.02, 0);
  b.tri(mat, base, l1, mid, up);
  b.tri(mat, l1, l2, mid, up);
  b.tri(mat, l2, tip, mid, up);
  b.tri(mat, base, mid, r1, up);
  b.tri(mat, r1, mid, r2, up);
  b.tri(mat, r2, mid, tip, up);
}
