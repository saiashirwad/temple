// The land: raked sand inside the compound, grass and red earth outside, laterite showing where
// slopes are cut, a laterite path to the gate, the winding tarred road and the pond's muddy
// banks. One grid, fine near the temple and coarse on the far hills, shaped by the terrain.

import { SCAN } from '../content/surface-scans.ts';
import { cameras, materials, passes, shading } from '@typegpu/kit';
import { perlin2d } from '@typegpu/noise';
import { d, std, tgpu, type TgpuRoot } from 'typegpu';
import { COMPOUND, PADDY, ROAD } from '../content/world.ts';
import { hex } from './geo.ts';
import { groundCoordinate } from '../world/ground-grid.ts';
import { acrossRoad } from '../world/terrain.ts';
import { mirrored } from './surfaces.ts';
import { meanderGpu, PATCH, RIVER, riverLevelGpu, riverLocalGpu, WATER_HALF } from '../world/trail/river.ts';
import type { Tex } from './tex.ts';
import { TEX } from '../generated/textures.gen.ts';
import { phone, Q } from './quality.ts';

const N = Q.groundN;

const Corner = d.struct({ position: d.vec4f, world: d.vec3f, normal: d.vec3f });
const Seen = d.struct({ color: d.vec4f });

const corners = tgpu.const(
  d.arrayOf(d.vec2f, 6),
  [
    [0, 0],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1],
    [1, 1],
  ].map(([x, z]) => d.vec2f(x!, z!)),
);

const v = (h: number) => {
  const c = hex(h);

  return d.vec3f(c[0], c[1], c[2]);
};

const MUD = v(0x2a1e16);

const inside = (p: d.v2f, lo: d.v2f, hi: d.v2f) => {
  'use gpu';
  const a = std.smoothstep(lo - 0.05, lo + 0.05, p);
  const b = 1 - std.smoothstep(hi - 0.05, hi + 0.05, p);

  return a.x * a.y * b.x * b.y;
};

/** Unpack the baked land and river samples directly into upload order. */
export async function loadGroundGrid() {
  const response = await fetch(document.querySelector<HTMLLinkElement>(phone ? '#ground-phone' : '#ground-desktop')!.href);

  if (!response.ok || !response.body) throw new Error('Could not load terrain samples');
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const bytes = new Uint8Array(raw);
  const count = (N + 1) ** 2 + (PATCH.length * 2 / PATCH.step + 1) * (PATCH.half * 2 / PATCH.step + 1);

  if (bytes.length !== count * 4) throw new Error('Unexpected terrain grid size');

  for (let i = 1; i < bytes.length; i++) bytes[i] += bytes[i - 1];
  const words = new Uint32Array(count);

  for (let i = 0; i < count; i++) {
    words[i] = bytes[i] | (bytes[count + i] << 8) | (bytes[2 * count + i] << 16) | (bytes[3 * count + i] << 24);
  }

  return words;
}

export function createGround(root: TgpuRoot, tex: Tex, grid: Uint32Array, land: { at: (p: d.v2f) => d.v4f; trail: (p: d.v2f) => d.v4f }) {
  const V = N + 1;
  const cols = (PATCH.length * 2) / PATCH.step;
  const rows = (PATCH.half * 2) / PATCH.step;
  const RV = cols + 1;
  const buffer = root.createBuffer(d.arrayOf(d.u32, grid.length), mapped => mapped.write(grid)).$usage('storage');
  const samples = buffer.as('readonly');

  const gridSample = (index: number) => {
    'use gpu';
    const word = samples.$[d.u32(index)];
    const h = (d.f32(word & 65535) - 32768) / 256;
    const nx = (d.f32((word >>> 16) & 255) - 128) / 127;
    const nz = (d.f32(word >>> 24) - 128) / 127;

    return d.vec4f(nx, std.sqrt(std.max(0, 1 - nx * nx - nz * nz)), nz, h);
  };

  /** Where the land grid's corner (ix, iz) sits, in metres. */
  const landPoint = (ix: number, iz: number) => {
    'use gpu';

    return d.vec2f(groundCoordinate(ix / N), groundCoordinate(iz / N));
  };

  /** Where the river strip's corner (column, row) sits, following the bends. */
  const riverPoint = (c: number, r: number) => {
    'use gpu';
    const s = -PATCH.length + c * PATCH.step;
    const o = meanderGpu(s) - PATCH.half + r * PATCH.step;

    return d.vec2f(RIVER.c[0] + RIVER.u[0] * s - RIVER.u[1] * o, RIVER.c[1] + RIVER.u[1] * s + RIVER.u[0] * o);
  };

  const drawing: passes.Drawing<typeof Corner, d.Infer<typeof Seen>> = {
    label: 'ground',
    Vertex: Corner,
    at: (vertexIndex: number, _instanceIndex: number) => {
      'use gpu';
      // Whole-number cell and corner, worked in floats (exact at these counts)
      const f = d.f32(vertexIndex);
      const cell = std.floor(f / 6);
      const corner = corners.$[d.u32(f - cell * 6)];
      const row = std.floor(cell / N);
      const ix = cell - row * N + corner.x;
      const iz = row + corner.y;
      const p = landPoint(ix, iz);
      const sample = gridSample(iz * V + ix);
      const world = d.vec3f(p.x, sample.w, p.y);

      return Corner({ position: cameras.toClip(world), world, normal: sample.xyz });
    },
    pixelOf: (corner) => {
      'use gpu';
      const p = corner.world.xz;

      if (mirrored.$ && corner.world.y < -0.01) {
        std.discard();
      }

      const big = perlin2d.sample(p * 0.08);
      const mid = perlin2d.sample(p * 0.6);
      const slope = 1 - corner.normal.y;
      // Every ground tile, sampled once, at an angle so the repeat doesn't line up
      const q = d.vec2f(p.x * 0.96 + p.y * 0.28, p.y * 0.96 - p.x * 0.28) + d.vec2f(big, mid * 0.22);
      const lu = land.at(p);
      const tr = land.trail(p);
      const rq = riverLocalGpu(p);
      const gSand = tex.ground(TEX.sand, p + d.vec2f(big * 0.35));
      const gEarth = tex.ground(TEX.earth, q);
      gEarth.slope = d.vec2f(0.96 * gEarth.slope.x - 0.28 * gEarth.slope.y, 0.28 * gEarth.slope.x + 0.96 * gEarth.slope.y);
      const gGrass = tex.ground(TEX.grass, p);
      const gTar = tex.ground(TEX.asphalt, p);
      const onStrand = std.abs(rq.x) < RIVER.length && std.abs(rq.y) < WATER_HALF + 5;
      const gPath = tex.ground(std.select(d.f32(TEX.gravel), d.f32(TEX.shingle), onStrand), p * 1.12 + d.vec2f(mid * 0.09, big));
      const gLitter = tex.ground(TEX.litter, q * 0.87 + d.vec2f(1.7, -0.6));
      const mould = tex.scanFloor(SCAN.litter, q);
      gLitter.color = std.mix(gLitter.color, mould.color, 0.79);
      gLitter.rough = std.mix(gLitter.rough, mould.rough, 0.79);
      gLitter.slope = std.mix(gLitter.slope, mould.slope, 0.79);
      gLitter.slope = d.vec2f(0.96 * gLitter.slope.x - 0.28 * gLitter.slope.y, 0.28 * gLitter.slope.x + 0.96 * gLitter.slope.y);
      const vary = 0.82 + big * 0.2 + mid * 0.12;

      // Grass over the red laterite earth, bare where the slope is cut
      // Kerala: green nearly everywhere, the red earth only where a bank is cut or a rare bare patch
      const grassy = std.smoothstep(-0.85, -0.55, big + mid * 0.4) * (1 - std.smoothstep(0.5, 0.75, slope + mid * 0.05));
      const lawn = gGrass.color.xyz * std.mix(d.vec3f(1), d.vec3f(1.25, 1.1, 0.7), std.saturate(mid * 0.6 + 0.2));
      let color = std.mix(gPath.color.xyz, lawn, grassy) * vary;
      let rough = std.mix(gPath.rough, gGrass.rough, grassy);
      let slopeXZ = std.mix(gPath.slope, gGrass.slope, grassy);

      // Wet mud down the pond's banks
      const wet = 1 - std.smoothstep(0.1, 0.7, corner.world.y);
      color = std.mix(color, gEarth.color.xyz * MUD * 6.0, wet);
      rough = std.mix(rough, 0.3, wet);

      const court = inside(p, d.vec2f(-COMPOUND.x, COMPOUND.z0), d.vec2f(COMPOUND.x, COMPOUND.z1));

      // Damp leaf beds collect beneath tree crowns and thin out on steep banks.
      const cover = std.saturate(std.max(tr.y, lu.z) * (1.1 + mid * 0.44) - slope * 0.8);
      color = std.mix(color, gLitter.color.xyz * (0.82 + big * 0.19), cover);
      rough = std.mix(rough, gLitter.rough, cover);
      slopeXZ = std.mix(slopeXZ, gLitter.slope * 0.9, cover);

      // Foot traffic presses the fine matrix smooth between harder stone fragments.
      const packed = std.mix(gSand.color.xyz * d.vec3f(0.75, 0.76, 0.84), gPath.color.xyz, 0.34 + mid * 0.22);
      const lane = std.saturate(lu.y + lu.x + court);
      color = std.mix(color, packed * vary, lane);
      rough = std.mix(rough, 0.63 + gPath.rough * 0.16, lane);
      slopeXZ = std.mix(slopeXZ, gSand.slope * 0.42 + gPath.slope * 0.36, lane);

      // Paddy: young rice in rows, water glinting between, earthen bunds round each field
      // (only where there is paddy: no texture reads inside, so the branch is allowed)
      const pw = lu.w;

      if (pw > 0) {
        const field = p - d.vec2f(PADDY.x, PADDY.z);
        const fu = field.x * 0.94 + field.y * 0.34 + perlin2d.sample(field * 0.05) * 3.0;
        const fv = field.y * 0.94 - field.x * 0.34 + perlin2d.sample(field * 0.05 + d.vec2f(7)) * 3.0;
        const cellU = std.abs(std.fract(fu / 14.0) - 0.5) * 14.0;
        const cellV = std.abs(std.fract(fv / 11.0) - 0.5) * 11.0;
        const bund = 1 - std.smoothstep(6.3, 6.6, std.max(cellU, cellV * 14.0 / 11.0));
        const rows = std.smoothstep(0.2, 0.8, std.abs(std.sin(fu * 18.0)));
        const ripe = std.saturate(perlin2d.sample(field * 0.02 + d.vec2f(3)) * 0.8 + 0.5);
        const rice = std.mix(d.vec3f(0.05, 0.1, 0.018), d.vec3f(0.11, 0.13, 0.03), ripe) * (0.8 + mid * 0.3);
        const water = (1 - rows) * (1 - ripe * 0.7);
        const paddyC = std.mix(std.mix(rice, d.vec3f(0.012, 0.016, 0.02), water * 0.7), lawn * 0.8, 1 - bund);
        color = std.mix(color, paddyC, pw);
        rough = std.mix(rough, std.mix(std.mix(0.7, 0.06, water), 0.85, 1 - bund), pw);
        slopeXZ = slopeXZ * (1 - pw * bund);
      }

      // Wear is already tapered across the track and interpolated between authored stretches.
      const ravine = (1 - std.smoothstep(8, 14, std.abs(rq.x))) * (1 - std.smoothstep(7.5, 9.5, std.abs(rq.y)));
      const wear = tr.x * (1 - ravine);
      const shoulderWear = std.smoothstep(0, 0.46, wear + mid * wear * 0.3);
      const worn = std.smoothstep(0.30, 0.92, wear);
      const roots = std.saturate((0.64 - worn * 0.42 + big * 0.7 + mid * 0.28) * tr.y * 1.85);
      const rooted = gEarth.color.xyz * d.vec3f(1.38, 0.83, 0.60);
      const trackColor = std.mix(std.mix(gPath.color.xyz * 1.25, packed, worn * 0.68), rooted, roots);
      color = std.mix(color, trackColor * (0.87 + mid * 0.22), shoulderWear);
      rough = std.mix(rough, 0.65 + gEarth.rough * 0.16, shoulderWear);
      slopeXZ = std.mix(slopeXZ, std.mix(std.mix(gPath.slope, gSand.slope * 0.48, worn), gEarth.slope, roots), shoulderWear);

      const bare = tr.z;
      color = std.mix(color, gEarth.color.xyz * d.vec3f(0.51, 0.66, 0.78), bare);
      rough = std.mix(rough, 0.76 + gEarth.rough * 0.18, bare);
      slopeXZ = std.mix(slopeXZ, gEarth.slope * 0.7, bare);

      // The murram path from the road to the gate
      const path = std.saturate(inside(p, d.vec2f(-1.6, COMPOUND.z1), d.vec2f(1.6, ROAD.z - ROAD.half)));
      const gateWear = 1 - std.smoothstep(0.35, 1.55, std.abs(p.x + mid * 0.35));
      color = std.mix(color, std.mix(gPath.color.xyz * 0.95, packed * 1.15, gateWear), path);
      slopeXZ = std.mix(slopeXZ, std.mix(gPath.slope, gSand.slope * 0.52, gateWear), path);
      rough = std.mix(rough, 0.67 + 0.18 * gSand.rough, path);

      // The road: chip-sealed tar with ragged murram shoulders and a faded centre line
      const across = acrossRoad(p);
      const road = 1 - std.smoothstep(ROAD.half - 0.3, ROAD.half + 0.2 + mid * 0.5, across);
      const shoulder = (1 - std.smoothstep(ROAD.half, ROAD.half + 1.4 + mid, across)) * (1 - road);
      color = std.mix(color, packed * (0.78 + mid * 0.2), shoulder * 0.95);
      slopeXZ = std.mix(slopeXZ, gPath.slope, shoulder * 0.85);
      const line = (1 - std.smoothstep(0.06, 0.09, across)) * std.step(0.0, std.sin(p.x * 1.4)) * 0.5;
      const tar = gTar.color.xyz * (0.9 + big * 0.2) + d.vec3f(0.35) * line * std.saturate(0.4 + mid);
      // Patches where the PWD filled potholes: squarish, blacker and smoother than the old tar
      const cell = std.floor(d.vec2f(p.x / 2.6, across / 1.3));
      const pick = std.fract(std.sin(std.dot(cell, d.vec2f(12.9898, 78.233))) * 43758.5453);
      const inCell = std.abs(d.vec2f(std.fract(p.x / 2.6), std.fract(across / 1.3)) - 0.5) * 2;
      const patch = std.step(0.86, pick) * (1 - std.smoothstep(0.55, 0.75, std.max(inCell.x, inCell.y) + mid * 0.15));
      const patched = std.mix(tar, gTar.color.xyz * 0.55, patch);
      color = std.mix(color, patched, road);
      rough = std.mix(rough, std.mix(gTar.rough, 0.45, patch), road);
      slopeXZ = std.mix(slopeXZ, gTar.slope * (1 - patch * 0.6), road);
      // An evening shower's leavings: shallow puddles where the tar dips toward its edges and
      // in the worn wheel tracks, black and mirror-still, catching the street lamps
      const dip = perlin2d.sample(p * 0.35 + d.vec2f(4.1, 0)) * 0.7 + mid * 0.3;
      const edge = std.smoothstep(ROAD.half - 1.6, ROAD.half - 0.2, across) + (1 - std.smoothstep(0.0, 0.5, std.abs(across - 1.6))) * 0.45;
      const puddle = road * std.smoothstep(0.06, 0.13, dip + edge * 0.4 - 0.25);
      const damp = road * std.smoothstep(-0.15, 0.08, dip + edge * 0.4 - 0.25) * (1 - puddle);
      color = color * (1 - damp * 0.35 - puddle * 0.85);
      rough = std.mix(rough, 0.28, damp);
      rough = std.mix(rough, 0.02, puddle);
      slopeXZ = slopeXZ * (1 - puddle);

      // Laterite stays red at night: a touch more of its own colour than the photo kept
      const lum = std.dot(color, d.vec3f(0.2126, 0.7152, 0.0722));
      color = std.mix(color, std.mix(d.vec3f(lum), color, 1.25), 1 - road);

      // The river's edges: wet stones and gravel at the waterline, dark with damp a little up
      // the banks, green with moss in between
      const edgeK = (1 - std.smoothstep(RIVER.length - 30, RIVER.length, std.abs(rq.x))) * (1 - std.smoothstep(WATER_HALF + 1.4, WATER_HALF + 4.7, std.abs(rq.y)));

      if (edgeK > 0) {
        const above = corner.world.y - riverLevelGpu(rq.x);
        const drained = std.smoothstep(-0.04, 0.92, above + 0.18 * mid);
        const gravel = gPath.color.xyz;
        const pebble = std.dot(gravel, d.vec3f(0.34, 0.48, 0.18));
        const shingle = std.mix(d.vec3f(pebble), gravel, 0.87) * d.vec3f(0.81, 0.9, 0.91);
        const bank = std.mix(shingle, gSand.color.xyz * d.vec3f(0.64, 0.78, 0.82), drained * 0.46);
        color = std.mix(color, bank * (0.55 + 0.52 * drained), edgeK);
        rough = std.mix(rough, 0.24 + drained * 0.40 + 0.11 * gPath.rough, edgeK);
        slopeXZ = std.mix(slopeXZ, std.mix(gPath.slope * 0.72, gSand.slope * 0.87, drained), edgeK);
      }

      // Undercut faces expose fractured rock beneath the root mat.
      const face = std.smoothstep(0.21, 0.51, slope + mid * 0.13)
        * (1 - std.smoothstep(14, 23, std.abs(rq.y))) * (1 - std.smoothstep(PATCH.length - 12, PATCH.length, std.abs(rq.x)))
        * std.smoothstep(0.4, 1.6, corner.world.y - riverLevelGpu(rq.x));

      const dx = std.dpdx(corner.world);
      const dy = std.dpdy(corner.world);

      if (face > 0.001) {
        const rock = tex.sampleGrad(TEX.riverstone, corner.normal, corner.world, dx, dy);
        const joint = std.smoothstep(-0.18, 0.19, mid + big * 0.77 + rock.normal.y * 0.19);
        const iron = rock.color.xyz * d.vec3f(0.52, 0.62, 0.63);
        color = std.mix(color, std.mix(iron, gEarth.color.xyz * d.vec3f(0.53, 0.70, 0.49), joint * 0.62), face);
        rough = std.mix(rough, 0.52 + 0.36 * rock.rough, face);
        slopeXZ = std.mix(slopeXZ, rock.normal.xz - corner.normal.xz, face);
      }

      // Relief fades into the distance, where the tiles are too fine to see
      const far = std.smoothstep(12, 80, std.length(p - cameras.current.$.position.xz));
      slopeXZ = slopeXZ * (1 - far);
      const normal = std.normalize(corner.normal + d.vec3f(slopeXZ.x, 0, slopeXZ.y));

      const lit = shading.shade(materials.glossy(color, rough), shading.pointAt(corner.world, normal));

      return Seen({ color: d.vec4f(lit, 1) });
    },
    color: passes.shaded,
    draw: (pass) => pass.draw(N * N * 6),
  };

  // The strip along the river, a metre a cell, following its bends
  const river: passes.Drawing<typeof Corner, d.Infer<typeof Seen>> = {
    ...drawing,
    label: 'river ground',
    at: (vertexIndex: number, _instanceIndex: number) => {
      'use gpu';
      const f = d.f32(vertexIndex);
      const cell = std.floor(f / 6);
      const corner = corners.$[d.u32(f - cell * 6)];
      const row = std.floor(cell / cols);
      const c = cell - row * cols + corner.x;
      const r = row + corner.y;
      const p = riverPoint(c, r);
      const sample = gridSample(V * V + r * RV + c);
      const world = d.vec3f(p.x, sample.w, p.y);

      return Corner({ position: cameras.toClip(world), world, normal: sample.xyz });
    },
    draw: (pass) => pass.draw(cols * rows * 6),
  };

  // The normal prepass uses the same vertices without sampling terrain materials.
  const normals = [drawing, river].map(({ Vertex, at, draw }) => passes.drawing({
    Vertex, at, draw,
    pixelOf: () => {
      'use gpu';

      return d.f32(0);
    },
  }));

  return { land: drawing, river, buffer, normals };
}
