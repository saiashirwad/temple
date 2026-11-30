import { cameras, liveLists, materials, passes, shading, type OrbitCamera } from '@typegpu/kit';
import { randf } from '@typegpu/noise';
import { d, std, tgpu, type TgpuComputePass, type TgpuRoot, type TgpuUniform } from 'typegpu';
import { grassExtent, grassGrid, grassSamples } from '../content/grass.ts';
import { phone } from './quality.ts';

const Corner = d.struct({ position: d.vec4f, world: d.vec3f, color: d.vec3f, normal: d.vec3f, acrossLeaf: d.f32 });
const Pixel = d.struct({ color: d.vec4f });

/** World-locked tillers. Only the square within walking distance of the eye is submitted.
 * Each instance expands into a fan of different blades from one filtered field sample. */
export function createGrass(root: TgpuRoot, field: Uint8Array, time: TgpuUniform<d.F32>, view: OrbitCamera) {
  const tex = root.createTexture({ size: [grassSamples, grassSamples], format: 'rgba8unorm' }).$usage('sampled');
  tex.write(field);
  const map = tex.createView(d.texture2d(d.f32));
  const linear = root.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const grid = phone ? grassGrid.phone : grassGrid.desktop;
  const { side, blades, outerBlades } = grid;
  const nearReach = side * grid.step * 0.5;
  const total = side * side;
  const corners = tgpu.const(d.arrayOf(d.u32, 9), [0, 1, 2, 2, 1, 3, 2, 3, 4]);

  const habitatAt = (xz: d.v2f) => {
    'use gpu';

    return std.textureSampleLevel(map.$, linear.$, (xz + grassExtent + 0.5) / grassSamples, 0);
  };

  const Tuft = d.struct({ centre: d.vec2f, habitat: d.f32, blade: d.u32 });
  const tufts = root.createBuffer(d.arrayOf(Tuft, total * 2)).$usage('storage');

  const visible = liveLists.create(root, { label: 'visible grass', capacity: total * 2, draws: [
    { vertexCount: blades * 9 }, { vertexCount: outerBlades * 9, firstVertex: blades * 9 },
  ] });

  const place = tufts.as('mutable');
  const planted = tufts.as('readonly');

  // Test each tuft once, before expanding its leaves. Both draws start at
  // instance zero. The far mesh's base vertex selects its compacted list.
  const select = tgpu.computeFn({ workgroupSize: [64], in: { id: d.builtin.globalInvocationId } })(({ id }) => {
    'use gpu';
    let group = d.u32(2);

    if (id.x < total * 2) {
      const outer = id.x >= total;
      const slot = id.x % total;
      const step = std.select(grid.step, grid.outerStep, outer);
      const reach = step * side * 0.5;
      const eye = view.uniform.$.position.xz;
      const cell = std.floor(eye / step) - side * 0.5 + d.vec2f(d.f32(slot % side), std.floor(d.f32(slot) / side));
      randf.seed2(cell + 511.7);
      const centre = (cell + d.vec2f(randf.sample(), randf.sample())) * step;
      const habitat = habitatAt(centre);
      const distance = std.distance(centre, eye);
      const overlap = std.smoothstep(nearReach * 0.66, nearReach, distance);
      const fade = std.select(1 - overlap, overlap * (1 - std.smoothstep(reach * 0.70, reach, distance)), outer);
      const y = habitat.x * 255 + habitat.y * (255 / 256) - 64;
      const clip = view.uniform.$.viewProjection * d.vec4f(centre.x, y + 0.24, centre.y, 1);

      const threshold = randf.sample();

      if (threshold < habitat.z * fade && clip.w > -1 && std.all(std.lt(std.abs(clip.xy), d.vec2f(clip.w + 1.6)))) {
        // Each tuft narrows to zero before leaving the compacted draw list.
        const breadth = std.smoothstep(0, std.max(0.00001, (habitat.z - threshold) * 0.24), habitat.z * fade - threshold);
        place.$[id.x] = Tuft({ centre, habitat: habitat.w, blade: std.pack2x16unorm(d.vec2f(randf.sample(), breadth)) });
        group = d.u32(outer);
      }
    }

    visible.list(group, id.x);
  });

  const selection = root.createComputePipeline({ compute: select });

  const drawing: passes.Drawing<typeof Corner, d.Infer<typeof Pixel>> = {
    label: 'grass carpet',
    Vertex: Corner,
    primitive: { cullMode: 'none' },
    at: (vertex, instance) => {
      'use gpu';
      const outer = vertex >= blades * 9;
      const local = vertex % (blades * 9);
      const step = std.select(grid.step, grid.outerStep, outer);
      const tuft = planted.$[visible.slot(d.u32(outer), instance)];
      const centre = tuft.centre;
      const factors = std.unpack2x16unorm(tuft.blade);
      const tussock = factors.x;
      const phase = tussock * 6.283;
      const blade = std.floor(d.f32(local) / 9);
      randf.seed3(d.vec3f(centre, blade + 1));
      const angle = phase + blade * 2.39996 + randf.sample() * 0.54;
      const radial = d.vec2f(std.cos(angle), std.sin(angle));
      const across = d.vec2f(-radial.y, radial.x);
      const base = centre + radial * (step * (0.1 + randf.sample() * 0.55));
      // Broad creeping leaves, fine upright meadow tillers and arching sedges
      // grow in patches across neighbouring cells rather than alternating by blade.
      const patch = std.sin(centre.x * 0.81 + std.sin(centre.y * 0.29)) * std.cos(centre.y * 0.44) + tussock * 0.32;
      const sedge = std.smoothstep(0.42, 0.67, tuft.habitat + patch * 0.26);
      const broad = (1 - sedge) * std.smoothstep(-0.18, 0.22, patch);
      const h = (1 + sedge * 0.33 - broad * 0.22) * (0.12 + tuft.habitat * 0.54) * (0.52 + randf.sample() * 0.71) * (0.78 + tussock * 0.4);
      const width = factors.y * (1 + broad * 0.84 - sedge * 0.21) * std.select(1, 2.25, outer) * (0.012 + 0.012 * tussock + randf.sample() * 0.007) * (0.8 + tuft.habitat * 0.37);
      const spread = h * (0.14 + sedge * 0.37 + broad * 0.51 + randf.sample() * 0.57);
      const corner = corners.$[local % 9];
      const flowering = !outer && blade < 1 && tussock > 0.75 && broad < 0.4 && tuft.habitat > 0.38;
      const tip = std.select(std.select(0, std.select(0.55, 0.76, flowering), corner >= 2), 1, corner === 4);
      const edge = std.select(-1, 1, (corner % 2) === 1);
      const wind = std.sin(time.$ * 1.35 + centre.x * 0.47 + centre.y * 0.29) * h * 0.12;
      const breadth = std.select(1 - tip * tip, std.select(0.17, std.select(1.12, 0, corner === 4), corner >= 2), flowering);
      const xz = base + radial * spread * tip * tip + across * width * edge * breadth + d.vec2f(wind, wind * 0.47) * tip;
      const soil = habitatAt(base);
      const y = soil.x * 255 + soil.y * (255 / 256) - 64 - 0.045 + h * tip * std.select(1 - tip * tip * (sedge * 0.21 + broad * 0.34), 1.55, flowering);
      const world = d.vec3f(xz.x, y, xz.y);
      const reed = std.mix(d.vec3f(0.053, 0.14, 0.045), d.vec3f(0.16, 0.215, 0.049), randf.sample() * 0.85 + tussock * 0.15);
      const leaf = std.mix(reed, d.vec3f(0.045, 0.136, 0.049), broad * 0.77) + d.vec3f(0.016, 0.011, 0.003) * sedge;
      const seedHead = std.select(0, std.smoothstep(0.56, 0.83, tip), flowering);
      const color = std.mix(leaf, d.vec3f(0.31, 0.28, 0.12), seedHead) * (0.35 + tip * 0.82);
      const normal = std.normalize(d.vec3f(radial.x * 0.32, 1, radial.y * 0.32));

      return Corner({ position: cameras.toClip(world), world, color, normal, acrossLeaf: std.select(edge, 0, corner === 4) });
    },
    pixelOf: (v) => {
      'use gpu';
      const vein = 1 - std.smoothstep(0.0, 0.18 + std.fwidth(v.acrossLeaf), std.abs(v.acrossLeaf));
      const fold = 0.90 + v.acrossLeaf * 0.11 + vein * 0.19;
      const light = shading.shade(materials.glossy(v.color * fold, 0.89), shading.pointAt(v.world, v.normal));

      return Pixel({ color: d.vec4f(light, 1) });
    },
    color: passes.shaded,
    draw: pass => {
      visible.draw(pass, 0);
      visible.draw(pass, 1);
    },
  };

  return {
    update: (data: Uint8Array, x: number, z: number, width: number, height: number) => tex.write(data, { origin: [x, z], size: [width, height] }),
    drawing, habitatAt, candidates: total, blades, outerBlades,
    initAsync: () => Promise.all([selection.initAsync(), visible.initAsync()]).then(() => {}),
    select(pass: TgpuComputePass) {
      pass.setPipeline(selection);
      pass.dispatchWorkgroups(Math.ceil(total * 2 / 64));
      visible.finish(pass);
    },
    async counts() {
      const args = await visible.args.read();

      return { near: args[1], outer: args[6] };
    },
    destroy() { tufts.destroy(); visible.destroy(); tex.destroy(); },
  };
}
