// A side projection keeps the grain continuous across the shoulders and the
// underlying leg. Both coats share the texture; their pigments live on the mesh.
import { createCanvas } from '@napi-rs/canvas';

export function guardHairs() {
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

  // Reserve the corner for the eyes, nose and mouth.
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 10, 10);

  return ctx.canvas.toBuffer('image/jpeg', 88);
}
