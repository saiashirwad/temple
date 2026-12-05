// Reads the finished picture back from the GPU, so a capture does not depend on the browser's
// compositor. A software adapter (an Amp orb's SwiftShader) cannot create the swap chain of a WebGPU
// canvas at all: its first getCurrentTexture() loses the whole GPU context. So the harness draws into
// a texture of its own and never touches the canvas; the same bytes come back on a real GPU too.
export interface Pixels {
  width: number;
  height: number;
  /** Rows top to bottom, four bytes a pixel in R, G, B, A order. */
  rgba: Uint8Array;
}

export function createSnapshotter(device: GPUDevice, format: GPUTextureFormat) {
  let target: GPUTexture | undefined;
  let want: { resolve: (pixels: Pixels) => void; reject: (error: Error) => void } | undefined;
  let size: [number, number] = [0, 0];

  return {
    /** The texture the finish pass draws into when a picture was asked for, or `always` (the canvas is not used at all). */
    view(width: number, height: number, always: boolean) {
      if (!want && !always) return undefined;

      if (!target || size[0] !== width || size[1] !== height) {
        target?.destroy();
        target = device.createTexture({ size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
        size = [width, height];
      }

      return target.createView();
    },
    /** Asks for the next frame's picture. Resolves once that frame was drawn and copied. */
    request() {
      return new Promise<Pixels>((resolve, reject) => {
        want = { resolve, reject };
      });
    },
    /** Copies the picture drawn into `view()` once the frame's commands are submitted. */
    async copy() {
      const asked = want;
      want = undefined;

      if (!asked || !target) return;

      try {
        const [width, height] = size;
        const bytesPerRow = Math.ceil(width * 4 / 256) * 256;
        const buffer = device.createBuffer({ size: bytesPerRow * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const encoder = device.createCommandEncoder();
        encoder.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow }, [width, height]);
        device.queue.submit([encoder.finish()]);
        await buffer.mapAsync(GPUMapMode.READ);
        const padded = new Uint8Array(buffer.getMappedRange());
        const rgba = new Uint8Array(width * 4 * height);
        const swap = format.startsWith('bgra');

        for (let y = 0; y < height; y++) {
          const from = y * bytesPerRow, to = y * width * 4;

          for (let x = 0; x < width * 4; x += 4) {
            rgba[to + x] = padded[from + x + (swap ? 2 : 0)]!;
            rgba[to + x + 1] = padded[from + x + 1]!;
            rgba[to + x + 2] = padded[from + x + (swap ? 0 : 2)]!;
            rgba[to + x + 3] = 255;
          }
        }

        buffer.unmap();
        buffer.destroy();
        asked.resolve({ width, height, rgba });
      } catch (error) {
        asked.reject(error instanceof Error ? error : new Error(String(error)));
      }
    },
    destroy() {
      target?.destroy();
    },
  };
}
