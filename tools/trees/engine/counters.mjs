// Inject only in the measurement browser. Read indirect arguments after their rendering pass,
// before a later culling dispatch can overwrite counts. Include commands in render bundles.
export function installCounters() {
  performance.setResourceTimingBufferSize(16384);

  const contexts = new WeakMap(),
    topologies = new WeakMap(),
    bundleCommands = new WeakMap();

  const commandDevices = new WeakMap();
  let sample, device;

  function wrap(proto, key, call) {
    const native = proto[key];
    proto[key] = function (...args) {
      return call(this, args, () => native.apply(this, args));
    };
  }

  const textures = new WeakMap(),
    unknown = new Set();

  let textureBytes = 0;
  wrap(GPUDevice.prototype, 'createTexture', (_self, [desc], next) => {
    const tex = next(),
      format = tex.format;

    const texel = {
      r8unorm: 1,
      r8uint: 1,
      rg8unorm: 2,
      r16float: 2,
      depth16unorm: 2,
      rg16float: 4,
      rgba8unorm: 4,
      'rgba8unorm-srgb': 4,
      bgra8unorm: 4,
      'bgra8unorm-srgb': 4,
      r32float: 4,
      r32uint: 4,
      depth24plus: 4,
      depth32float: 4,
      rgba16float: 8,
      rgba32float: 16,
      rg32float: 8,
      rg11b10ufloat: 4,
      rgb10a2unorm: 4,
    }[format];

    const compressed = format.startsWith('bc7-') || format.startsWith('astc-4x4-');
    let bytes = 0;

    if (!texel && !compressed) unknown.add(format);

    for (let i = 0; i < tex.mipLevelCount; i++) {
      const x = Math.max(1, tex.width >> i),
        y = Math.max(1, tex.height >> i);

      const z = desc.dimension === '3d' ? Math.max(1, tex.depthOrArrayLayers >> i) : tex.depthOrArrayLayers;
      bytes +=
        (compressed ? Math.ceil(x / 4) * Math.ceil(y / 4) * 16 : x * y * (texel ?? 0)) * z * tex.sampleCount;
    }

    textures.set(tex, bytes);
    textureBytes += bytes;

    return tex;
  });
  wrap(GPUTexture.prototype, 'destroy', (self, _args, next) => {
    textureBytes -= textures.get(self) ?? 0;
    textures.delete(self);

    return next();
  });
  wrap(GPUDevice.prototype, 'createBuffer', (_self, args, next) => {
    if (args[0].usage & GPUBufferUsage.INDIRECT)
      args[0] = { ...args[0], usage: args[0].usage | GPUBufferUsage.COPY_SRC };

    return next();
  });

  for (const key of ['createRenderPipeline', 'createRenderPipelineAsync']) {
    wrap(GPUDevice.prototype, key, (_self, args, next) => {
      const topology = args[0].primitive?.topology ?? 'triangle-list';
      const result = next();

      if (key.endsWith('Async'))
        return result.then((p) => {
          topologies.set(p, topology);

          return p;
        });
      topologies.set(result, topology);

      return result;
    });
  }

  wrap(GPUDevice.prototype, 'createCommandEncoder', (self, _args, next) => {
    const encoder = next();
    commandDevices.set(encoder, self);

    return encoder;
  });
  wrap(GPUCommandEncoder.prototype, 'beginRenderPass', (encoder, _args, next) => {
    const pass = next();

    if (sample) {
      device = commandDevices.get(encoder);
      contexts.set(pass, { encoder, commands: [] });
    }

    return pass;
  });
  wrap(GPUDevice.prototype, 'createRenderBundleEncoder', (_self, _args, next) => {
    const bundle = next();
    contexts.set(bundle, { commands: [] });

    return bundle;
  });
  wrap(GPURenderBundleEncoder.prototype, 'finish', (self, _args, next) => {
    const bundle = next();
    bundleCommands.set(bundle, contexts.get(self).commands);

    return bundle;
  });
  wrap(GPURenderPassEncoder.prototype, 'executeBundles', (self, [bundles], next) => {
    const ctx = contexts.get(self);

    if (ctx) for (const bundle of bundles) ctx.commands.push(...bundleCommands.get(bundle));

    return next();
  });

  for (const proto of [GPURenderBundleEncoder.prototype, GPURenderPassEncoder.prototype]) {
    wrap(proto, 'setPipeline', (self, [pipeline], next) => {
      const ctx = contexts.get(self);

      if (ctx) ctx.topology = topologies.get(pipeline);

      return next();
    });

    for (const key of ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect']) {
      wrap(proto, key, (self, args, next) => {
        const ctx = contexts.get(self);

        if (ctx)
          ctx.commands.push({
            indirect: key.endsWith('Indirect'),
            a: args[0],
            b: args[1] ?? 1,
            topology: ctx.topology,
          });

        return next();
      });
    }
  }

  wrap(GPURenderPassEncoder.prototype, 'end', (self, _args, next) => {
    const result = next(),
      ctx = contexts.get(self);

    if (sample && ctx?.commands.length) {
      const indirect = ctx.commands.filter((c) => c.indirect);

      const read = indirect.length
        ? device.createBuffer({
            size: indirect.length * 8,
            usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
          })
        : null;

      for (const [i, c] of indirect.entries()) ctx.encoder.copyBufferToBuffer(c.a, c.b, read, i * 8, 8);
      sample.push({ commands: ctx.commands, read });
    }

    return result;
  });
  window.countTreeFrame = async () => {
    await new Promise(requestAnimationFrame);
    sample = [];
    await new Promise(requestAnimationFrame);
    const passes = sample;
    sample = null;

    let draws = 0,
      submitted = 0,
      triangles = 0;

    for (const { read, commands } of passes) {
      if (read) await read.mapAsync(GPUMapMode.READ);
      const args = read ? new Uint32Array(read.getMappedRange()) : [];
      let i = 0;

      for (const c of commands) {
        const count = c.indirect ? args[i++] : c.a,
          instances = c.indirect ? args[i++] : c.b;

        submitted++;

        if (!count || !instances) continue;
        draws++;

        if (c.topology === 'triangle-strip') triangles += Math.max(0, count - 2) * instances;

        if (c.topology === 'triangle-list') triangles += Math.floor(count / 3) * instances;
      }

      read?.destroy();
    }

    return { draws, submitted, triangles, passes: passes.length, textureBytes, unknownFormats: [...unknown] };
  };
}
