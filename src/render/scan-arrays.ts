import { images } from '@typegpu/kit';
import { type TgpuRoot } from 'typegpu';
import { scanFile, surfaceScans } from '../content/surface-scans.ts';

/** Scan textures use the selected display tier from the first World frame. */
export async function loadScanArrays(root: TgpuRoot, high: boolean) {
  async function array(data: boolean) {
    const side = high ? (data ? 1024 : 2048) : 512;

    const pictures = await Promise.all(surfaceScans.map(async ({ id }) => {
      const file = scanFile(id, side, data);
      const response = await fetch(import.meta.env.BASE_URL + file);

      if (!response.ok) throw new Error('Missing surface scan ' + file);

      return createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    }));

    try { return images.array(root, pictures, { color: data ? 'linear' : 'srgb' }); }
    finally { for (const bitmap of pictures) bitmap.close(); }
  }

  const [color, data] = await Promise.all([array(false), array(true)]);

  return { color, data, destroy() { color.destroy(); data.destroy(); } };
}
