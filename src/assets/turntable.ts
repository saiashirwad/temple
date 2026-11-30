import type { ManifestEntry } from '../content/asset-manifest.ts';
import { inspectModel } from './model.ts';

const tile = 232;
const gap = 8;
const margin = 20;
const detail = tile * 2 + gap;
const row = tile + 22 + gap;
const band = 36 + 2 * row;

export async function renderTurntable(root: HTMLElement, asset: ManifestEntry, seed?: number) {
  const reference = asset.reference ? new Image() : undefined;

  if (reference && asset.reference) {
    reference.src = import.meta.env.BASE_URL + asset.reference;
    await reference.decode();
  }

  const sheet = document.createElement('canvas');
  sheet.className = 'turntable-sheet';
  sheet.width = margin * 2 + 4 * (tile + gap) + detail + (reference ? detail + gap : 0);
  sheet.height = 90 + 2 * band;
  const ctx = sheet.getContext('2d')!;
  ctx.fillStyle = '#172024';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = '#f7f5ee';
  ctx.font = 'bold 28px system-ui';
  ctx.fillText(asset.id, margin, 36);
  ctx.font = '15px system-ui';
  ctx.fillText(`${asset.source}   ·   ${asset.licence}`, margin, 61);

  if (reference) {
    const x = sheet.width - margin - detail;
    const scale = Math.min(detail / reference.width, (sheet.height - 145) / reference.height);
    ctx.fillText('Reference', x, 115);
    ctx.drawImage(reference, x, 126, reference.width * scale, reference.height * scale);
  }

  const studio = document.createElement('canvas');
  studio.className = 'turntable-studio';
  root.replaceChildren(sheet, studio);

  try {
    const stop = await inspectModel(studio, import.meta.env.BASE_URL + (asset.file ?? asset.id), stats => {
      ctx.font = '14px system-ui';
      ctx.fillText(stats, margin, 84);
    }, {
      specimen: asset.build?.(seed),
      framing: asset.framing,
      closeup: asset.closeup,
      clipUrl: asset.inspectionClip && import.meta.env.BASE_URL + asset.inspectionClip,
      turntable(draw) {
        for (const [bandIndex, label] of ['Daylight', 'Night'].entries()) {
          const top = 90 + bandIndex * band;
          ctx.font = 'bold 19px system-ui';
          ctx.fillText(label, margin, top + 25);
          ctx.font = '14px system-ui';

          for (let i = 0; i < 9; i++) {
            const close = i === 8;
            const x = margin + (close ? 4 : i % 4) * (tile + gap);
            const y = top + 36 + (close ? 0 : Math.floor(i / 4)) * row;
            const size = close ? detail : tile;
            const angle = close ? 28 : i * 45;
            draw(angle, close, bandIndex === 1);
            ctx.drawImage(studio, x, y, size, size);
            ctx.fillText(close ? 'Close-up' : `${angle}°`, x, y + size + 17);
          }
        }
      },
    });

    stop();
  } finally {
    studio.remove();
  }

  const save = document.createElement('a');
  save.className = 'save';
  save.download = asset.id.replaceAll('/', '-') + '.png';
  save.href = sheet.toDataURL('image/png');
  save.textContent = 'Save PNG';
  root.append(save);
}
