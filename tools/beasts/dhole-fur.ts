// All three coats share a hair atlas. The mesh supplies the anatomical pigment masks.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';

export async function guardHairs() {
  const width = 1024,
    height = 640;

  const ctx = createCanvas(width, height).getContext('2d');
  ctx.fillStyle = '#dfd9d4';
  ctx.fillRect(0, 0, width, height);
  let seed = 623;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  for (let i = 0; i < 148000; i++) {
    const x = random() * width,
      y = random() * height;

    const z = (x / width) * 1.44 - 0.76,
      elevation = (1 - y / height) * 0.9;

    const collar = Math.exp(-((z - 0.31) ** 2) / 0.013);
    const limb = Math.min(1, Math.max(0, (0.47 - elevation) * 12));
    const fall = z < -0.39 ? 0.75 : 0.18 + 0.85 * collar + limb * 3;
    const angle = Math.atan(fall) + 0.19 * Math.sin(z * 22 + elevation * 18) + (random() - 0.5) * 0.52;
    const length = (2 + 6 * random()) * (z > 0.46 ? 0.52 : 1);
    const pigment = random();
    ctx.strokeStyle = pigment < 0.36 ? 'rgba(68,48,43,0.54)' : pigment < 0.63 ? 'rgba(147,113,91,0.5)' : 'rgba(255,249,237,0.78)';
    ctx.lineWidth = 0.45 + random() * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }

  const portrait = await loadImage(fileURLToPath(new URL('./reference/wild-dog-kabini.jpg', import.meta.url)));
  // Sample small patches of hair without any facial features. Remove the broad
  // lighting gradient from each swatch before overlapping it on the unwrap.
  const grain = createCanvas(64, 64);
  const brush = grain.getContext('2d');
  const swatches = [[406, 612], [507, 520], [742, 680], [446, 770], [605, 514]];

  const patches = swatches.map(([x, y]) => {
    brush.drawImage(portrait, x, y, 64, 64, 0, 0, 64, 64);
    const patch = brush.getImageData(0, 0, 64, 64);
    const pixels = patch.data;
    let sum = 0;

    for (let j = 0; j < pixels.length; j += 4) sum += pixels[j + 1];
    const mean = sum / (64 * 64);

    for (let j = 0; j < pixels.length; j += 4) {
      const intensity = Math.max(55, Math.min(255, 202 + (pixels[j + 1] - mean) * 1.45));
      pixels[j] = pixels[j + 1] = pixels[j + 2] = intensity;
      const px = (j / 4) % 64, py = Math.floor(j / 256);
      pixels[j + 3] = Math.round(255 * Math.min(1, Math.max(0, 1 - Math.hypot(px - 31.5, py - 31.5) / 32) * 2.6));
    }

    const stamp = createCanvas(64, 64);
    stamp.getContext('2d').putImageData(patch, 0, 0);

    return stamp;
  });

  for (let i = 0; i < 13000; i++) {
    const x = random() * 922, y = random() * height;
    const length = 9 + random() * 15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.8 + 0.45 * Math.sin(x / 65) + 0.35 * random());
    ctx.drawImage(patches[i % patches.length], -length / 2, -length / 2, length, length);
    ctx.restore();
  }

  // A combed lock for the silhouette cards. V runs from pale tips to shadowed roots.
  ctx.clearRect(922, 0, 102, 134);

  for (let i = 0; i < 47; i++) {
    const root = 929 + random() * 90;
    const tip = 974 + (root - 974) * 0.68 + (random() - 0.5) * 17;
    const end = 7 + random() ** 1.8 * 66;
    const shade = Math.round(165 + 88 * random());
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.moveTo(root - 1.4, 130);
    ctx.quadraticCurveTo(root - 3, 72, tip, end);
    ctx.quadraticCurveTo(root + 2.4, 78, root + 1.4, 130);
    ctx.fill();
  }

  // Independent ear patch: guard hairs sweep in from the rim toward the concha.
  ctx.fillStyle = '#b7a99e';
  ctx.fillRect(923, 155, 101, 196);

  for (let i = 0; i < 6200; i++) {
    const x = 925 + random() * 97, y = 156 + random() * 192;
    const bend = (973 - x) * 0.37;
    ctx.strokeStyle = random() < 0.64 ? 'rgba(255,248,231,0.78)' : 'rgba(115,93,78,0.6)';
    ctx.lineWidth = 0.4 + random() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + bend * 0.5, y + 1, x + bend, y + 3 + random() * 12);
    ctx.stroke();
  }

  // Inset nasal plane. Its own UV island follows the two alae around the nose.
  ctx.drawImage(portrait, 540, 853, 113, 91, 924, 440, 94, 88);

  // A dedicated eyelid island keeps the pupil and lashes sharp as the head turns.
  ctx.drawImage(portrait, 671, 661, 78, 70, 925, 547, 96, 80);

  // Reserve the corner for the mouth.
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 10, 10);

  return sharp(ctx.canvas.toBuffer('image/png')).png({ palette: true, colours: 128 }).toBuffer();
}
