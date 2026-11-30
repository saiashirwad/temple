import { images } from '@typegpu/kit';
import { type TgpuRoot } from 'typegpu';
import { scanFile, surfaceScans } from '../content/surface-scans.ts';

/** Four close-up surfaces share one colour array and one normal/roughness array.
 * Small screens keep the 512px tier. On a preview entry the larger slots start
 * with the small maps and are refined in place alongside the base materials. */
export async function loadScanArrays(root: TgpuRoot, high: boolean, preview: boolean) {
  let disposed = false;

  async function array(data: boolean) {
    const side = high ? (data ? 1024 : 2048) : 512;

    async function pictures(size: number) {
      return Promise.all(surfaceScans.map(async ({ id }) => {
        const file = scanFile(id, size, data);
        const response = await fetch(import.meta.env.BASE_URL + file);

        if (!response.ok) throw new Error('Missing surface scan ' + file);

        return createImageBitmap(await response.blob(), {
          resizeWidth: side, resizeHeight: side, resizeQuality: 'high',
          premultiplyAlpha: 'none', colorSpaceConversion: 'none',
        });
      }));
    }

    const first = await pictures(preview ? 512 : side);
    const texture = images.array(root, first, { color: data ? 'linear' : 'srgb' });

    for (const bitmap of first) bitmap.close();

    async function refine() {
      if (!preview || !high || disposed) return;
      const full = await pictures(side);

      try {
        if (disposed) return;

        for (const [layer, bitmap] of full.entries()) texture.write(bitmap, { origin: [0, 0, layer] });
        texture.generateMipmaps();
      } finally { for (const bitmap of full) bitmap.close(); }
    }

    return { texture, refine };
  }

  const [color, data] = await Promise.all([array(false), array(true)]);

  return { color: color.texture, data: data.texture,
    refine: () => Promise.all([color.refine(), data.refine()]),
    destroy() { disposed = true; color.texture.destroy(); data.texture.destroy(); },
  };
}
