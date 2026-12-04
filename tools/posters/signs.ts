// Paints the forest path's signs into one atlas, 4 by 4, as a layer of the texture array: the
// Forest Department's board at the foot of the path, the distance stones every hundred metres,
// a warning about wild animals, the bungalow's nameboard, and the town's painted shop boards.
//
//   npx tsx tools/posters/signs.ts
import { createCanvas, GlobalFonts, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import { execFileSync } from 'node:child_process';
import { writeColourTiers } from '../tex/write-maps.ts';
import { fbm, noise, smooth } from '../tex/noise.ts';

const A = new URL('./assets/', import.meta.url).pathname;
const OUT = new URL('../../public/tex/', import.meta.url).pathname;

GlobalFonts.registerFromPath(A + 'NotoSansMalayalam.ttf', 'Mal');

GlobalFonts.registerFromPath(A + 'Anton.ttf', 'Anton');

GlobalFonts.registerFromPath(A + 'Oswald.ttf', 'Oswald');

const S = 1024;
const N = 4;
const C = S / N;
const canvas = createCanvas(S, S);
const g = canvas.getContext('2d');

let seed = 11;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const text = (x: SKRSContext2D, t: string, y: number, font: string, fill: string, max = C - 20) => {
  x.font = font;
  x.textAlign = 'center';
  x.fillStyle = fill;
  x.fillText(t, C / 2, y, max);
};

/** Weathered paint: grime, streaks and flecks of it gone. */
const weather = (x: SKRSContext2D, k: number) => {
  for (let i = 0; i < 18; i++) {
    x.fillStyle = `rgba(30,24,16,${0.05 + r() * 0.08 * k})`;
    x.fillRect(r() * C, r() * C * 0.3, 1 + r() * 2, 30 + r() * 120);
  }

  for (let i = 0; i < 40 * k; i++) {
    x.fillStyle = `rgba(60,50,40,${0.2 + r() * 0.4})`;
    x.beginPath();
    x.arc(r() * C, r() * C, 0.5 + r() * 2.5, 0, Math.PI * 2);
    x.fill();
  }

  const moss = x.createLinearGradient(0, C, 0, C * 0.6);
  moss.addColorStop(0, `rgba(40,60,20,${0.35 * k})`);
  moss.addColorStop(1, 'rgba(40,60,20,0)');
  x.fillStyle = moss;
  x.fillRect(0, 0, C, C);
};

/** The serpent stone's cobra: hood, coils and head, filled with `fill` (colour or height). */
const paintCobra = (x: SKRSContext2D, dx: number, dy: number, fill: string) => {
  x.save();
  x.translate(dx, dy);
  x.fillStyle = fill;
  x.beginPath();
  // The hood, a broad rounded fan
  x.ellipse(C / 2, 78, 52, 62, 0, 0, Math.PI * 2);
  x.fill();
  // The body coiling below in loops
  x.lineWidth = 26;
  x.strokeStyle = fill;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(C / 2, 130);
  x.bezierCurveTo(C / 2 + 60, 160, C / 2 + 50, 200, C / 2, 200);
  x.bezierCurveTo(C / 2 - 60, 200, C / 2 - 70, 236, C / 2, 240);
  x.bezierCurveTo(C / 2 + 50, 244, C / 2 + 70, 230, C / 2 + 80, 220);
  x.stroke();
  x.restore();
};

const SIGNS: ((x: SKRSContext2D) => void)[] = [
  // 0: the Forest Department's board at the foot of the path
  (x) => {
    x.fillStyle = '#1f5a32';
    x.fillRect(0, 0, C, C);
    x.strokeStyle = '#f0e8c8';
    x.lineWidth = 5;
    x.strokeRect(9, 9, C - 18, C - 18);
    text(x, 'കേരള വനം വകുപ്പ്', 52, 'bold 26px Mal', '#f0e8c8');
    text(x, 'KERALA FOREST DEPARTMENT', 78, '17px Oswald', '#f0e8c8');
    x.fillStyle = '#f0e8c8';
    x.fillRect(30, 92, C - 60, 2);
    text(x, 'വന വിശ്രമ മന്ദിരം', 132, 'bold 24px Mal', '#f8e070');
    text(x, 'FOREST BUNGALOW', 162, '28px Anton', '#ffffff');
    text(x, '1 km', 214, '46px Anton', '#f8e070');
    weather(x, 0.6);
  },
  // 1-9: distance stones, 900 m down to 100 m left, black on white with a yellow top
  ...[900, 800, 700, 600, 500, 400, 300, 200, 100].map((m) => (x: SKRSContext2D) => {
    x.fillStyle = '#e8e2d4';
    x.fillRect(0, 0, C, C);
    x.fillStyle = '#e0b020';
    x.fillRect(0, 0, C, 70);
    text(x, 'F.B.', 52, '40px Anton', '#1a1a1a');
    text(x, `${m}`, 160, '84px Anton', '#1a1a1a');
    text(x, 'മീ.', 214, 'bold 30px Mal', '#1a1a1a');
    weather(x, 1);
  }),
  // 10: the bungalow's nameboard, white letters on black
  (x) => {
    x.fillStyle = '#141210';
    x.fillRect(0, 0, C, C);
    text(x, 'FOREST', 70, '52px Anton', '#e8e0c8');
    text(x, 'INSPECTION', 128, '44px Anton', '#e8e0c8');
    text(x, 'BUNGALOW', 186, '48px Anton', '#e8e0c8');
    text(x, 'വനം വകുപ്പ് · 1912', 232, 'bold 20px Mal', '#c8b070');
    weather(x, 0.4);
  },
  // 11: a warning about wild animals, red on white
  (x) => {
    x.fillStyle = '#efe9da';
    x.fillRect(0, 0, C, C);
    x.strokeStyle = '#b81810';
    x.lineWidth = 10;
    x.strokeRect(10, 10, C - 20, C - 20);
    text(x, 'വന്യമൃഗങ്ങൾ', 76, 'bold 34px Mal', '#b81810');
    text(x, 'ഉള്ള പ്രദേശം', 122, 'bold 30px Mal', '#b81810');
    text(x, 'BEWARE OF', 172, '30px Anton', '#1a1a1a');
    text(x, 'WILD ANIMALS', 212, '30px Anton', '#1a1a1a');
    weather(x, 0.9);
  },
  // 12: a serpent stone, a cobra rearing with its hood spread, carved in low relief and worn
  (x) => {
    const stone = x.createLinearGradient(0, 0, C, C);
    stone.addColorStop(0, '#77736a');
    stone.addColorStop(1, '#5a564e');
    x.fillStyle = stone;
    x.fillRect(0, 0, C, C);

    for (let i = 0; i < 900; i++) {
      x.fillStyle = `rgba(${r() < 0.5 ? '30,28,24' : '200,195,180'},${0.05 + r() * 0.1})`;
      x.fillRect(r() * C, r() * C, 1 + r() * 2, 1 + r() * 2);
    }

    // Relief: draw the shape lit from the top left, a shadow under it to the bottom right
    const cobra = (dx: number, dy: number, fill: string) => paintCobra(x, dx, dy, fill);

    cobra(5, 6, 'rgba(20,18,14,0.55)');
    cobra(-3, -3, 'rgba(210,205,190,0.35)');
    cobra(0, 0, '#6e6a60');
    // The hood's spectacle mark, cut in, and the head on top
    x.strokeStyle = 'rgba(25,22,18,0.55)';
    x.lineWidth = 3;

    for (const u of [-1, 1]) {
      x.beginPath();
      x.arc(C / 2 + u * 13, 88, 10, 0, Math.PI * 2);
      x.stroke();
    }

    x.fillStyle = '#6e6a60';
    x.beginPath();
    x.ellipse(C / 2, 26, 16, 12, 0, 0, Math.PI * 2);
    x.fill();
    // Turmeric smeared across the hood
    x.fillStyle = 'rgba(210,150,20,0.6)';
    x.beginPath();
    x.ellipse(C / 2 + 8, 110, 22, 9, 0.4, 0, Math.PI * 2);
    x.fill();
    weather(x, 1.4);
  },
];

/**
 * A shop's name board as a village sign painter does it on a tin sheet: a flat ground, the name
 * in fat letters with a hard drop shadow and an outline, a line of what's sold under it, a
 * painted border, then years of sun, rain and rust from the nail holes.
 */
const shopBoard = (aspect: number, ground: string, border: string, rows: { t: string; size: number; y: number; fill: string; shadow: string }[]) => {
  const bw = 1024;
  const bh = Math.round(bw / aspect);
  const c = createCanvas(bw, bh);
  const x = c.getContext('2d');
  x.fillStyle = ground;
  x.fillRect(0, 0, bw, bh);

  // Brush strokes in the ground coat, run along the board
  for (let i = 0; i < 160; i++) {
    x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    x.fillRect(r() * bw - 100, r() * bh, 80 + r() * 260, 1 + r() * 2.5);
  }

  x.strokeStyle = border;
  x.lineWidth = bh * 0.05;
  x.strokeRect(bh * 0.06, bh * 0.06, bw - bh * 0.12, bh - bh * 0.12);

  for (const row of rows) {
    // Lettered by eye: each line a touch off level, the shadow down and right
    x.save();
    x.translate(bw / 2, row.y * bh);
    x.rotate((r() - 0.5) * 0.012);
    x.font = `bold ${row.size * bh}px Mal`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineJoin = 'round';
    const off = row.size * bh * 0.07;
    x.fillStyle = row.shadow;
    x.fillText(row.t, off, off, bw * 0.86);
    x.lineWidth = row.size * bh * 0.08;
    x.strokeStyle = row.shadow;
    x.strokeText(row.t, 0, 0, bw * 0.86);
    x.fillStyle = row.fill;
    x.fillText(row.t, 0, 0, bw * 0.86);
    x.restore();
  }

  // Paint lifted off in flakes, the grey-brown tin and rust showing through
  for (let i = 0; i < 70; i++) {
    x.fillStyle = r() < 0.6 ? `rgba(120,64,30,${0.5 + r() * 0.4})` : `rgba(130,124,112,${0.5 + r() * 0.4})`;
    x.beginPath();
    x.ellipse(r() * bw, r() < 0.5 ? r() * bh * 0.25 : bh - r() * bh * 0.3, 1 + r() * 7, 1 + r() * 3, r() * 3, 0, Math.PI * 2);
    x.fill();
  }

  // Rust bleeding down from the nail holes along the top and the bottom
  for (const ny of [0.1, 0.88]) {
    for (let k = 0; k < 6; k++) {
      const nx = bw * (0.04 + (k / 5) * 0.92);
      const run = x.createLinearGradient(0, ny * bh, 0, ny * bh + bh * (0.15 + r() * 0.35));
      run.addColorStop(0, 'rgba(110,52,20,0.7)');
      run.addColorStop(1, 'rgba(110,52,20,0)');
      x.fillStyle = run;
      x.fillRect(nx - 2, ny * bh, 3 + r() * 4, bh * 0.5);
      x.fillStyle = '#2a1c14';
      x.beginPath();
      x.arc(nx, ny * bh, 3, 0, Math.PI * 2);
      x.fill();
    }
  }

  // Grime washed down from the top edge, and the sun's chalky bloom over the reds
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(36,28,18,${0.04 + r() * 0.08})`;
    x.fillRect(r() * bw, 0, 1 + r() * 3, bh * (0.2 + r() * 0.8));
  }

  x.fillStyle = 'rgba(220,210,190,0.1)';
  x.fillRect(0, 0, bw, bh);

  return c;
};

/** A wide board split across `cells` atlas cells, squeezed so it is right when stretched on. */
const placeBoard = (board: Canvas, first: number, cells: number) => {
  for (let j = 0; j < cells; j++) {
    const k = first + j;
    g.drawImage(board, (j * board.width) / cells, 0, board.width / cells, board.height, (k % N) * C, Math.floor(k / N) * C, C, C);
  }
};

for (const [i, sign] of SIGNS.entries()) {
  g.save();
  g.translate((i % N) * C, Math.floor(i / N) * C);
  g.beginPath();
  g.rect(0, 0, C, C);
  g.clip();
  sign(g);
  g.restore();
}

// 13-14: the tea shop's board, 4.2 by 0.56 m over two cells. 15: the medical shop's, 3.6 by 0.52.
placeBoard(shopBoard(4.2 / 0.56, '#a8231a', '#e8c23a', [
  { t: 'ശ്രീ ദുർഗ്ഗ ടീ സ്റ്റാൾ', size: 0.5, y: 0.42, fill: '#f2cc3c', shadow: '#1c1210' },
  { t: 'ചായ · കാപ്പി · പലഹാരങ്ങൾ', size: 0.2, y: 0.78, fill: '#f0e8d4', shadow: '#3a0c08' },
]), 13, 2);

placeBoard(shopBoard(3.6 / 0.52, '#e6e0cc', '#1e6a3a', [
  { t: 'ശാന്തി മെഡിക്കൽസ്', size: 0.48, y: 0.42, fill: '#1e6a3a', shadow: '#0e1a12' },
  { t: 'ENGLISH MEDICINES · സർജിക്കൽസ്', size: 0.17, y: 0.79, fill: '#b3201a', shadow: '#e6e0cc' },
]), 15, 1);

// Paint as it reflects: no white enamel above ~0.78, no black below ~0.03
{
  const pixels = g.getImageData(0, 0, S, S);
  const px = pixels.data;

  for (let i = 0; i < px.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      const v = px[i + k]! / 255;
      const lin = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      const out = 0.03 + lin * 0.75;
      px[i + k] = Math.round((out <= 0.0031308 ? out * 12.92 : 1.055 * out ** (1 / 2.4) - 0.055) * 255);
    }
  }

  g.putImageData(pixels, 0, 0);
}

await writeColourTiers('signs', S, canvas.data(), 88);

// The data map at 512 (normal x, y and roughness, as tools/tex/bake.ts writes them). Each cell
// is its own surface: enamel on tin sheet (~0.5, chalking to ~0.65 in the sun, the sheet a
// little wavy and dented), lime-painted concrete distance stones (~0.82, pitted), and the
// serpent stone's granite (~0.72) with its cobra standing ~5 mm proud. Bare tin and rust where
// the paint has gone are rough, ~0.85.
{
  const D = 512;
  const K = D / N;
  const px = g.getImageData(0, 0, S, S).data;
  // A height canvas for the carved cobra, softened like a worn carving
  const carve = createCanvas(S, S);
  const cg = carve.getContext('2d');
  cg.fillStyle = '#000';
  cg.fillRect(0, 0, S, S);
  cg.save();
  cg.translate((12 % N) * C, Math.floor(12 / N) * C);
  paintCobra(cg, 0, 0, '#fff');
  cg.fillStyle = '#fff';
  cg.beginPath();
  cg.ellipse(C / 2, 26, 16, 12, 0, 0, Math.PI * 2);
  cg.fill();
  cg.restore();
  const cobra = cg.getImageData(0, 0, S, S).data;
  const h = new Float32Array(D * D);
  const rough = new Float32Array(D * D);
  const kind = (cell: number) => (cell >= 1 && cell <= 9 ? 'stone' : cell === 12 ? 'granite' : 'tin');

  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const cell = Math.floor(y / K) * N + Math.floor(x / K);
      const u = (x + 0.5) / D;
      const v = (y + 0.5) / D;
      let red = 0;
      let grn = 0;
      let blu = 0;
      let raised = 0;

      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const i = ((y * 2 + oy) * S + x * 2 + ox) * 4;
        red += px[i]! / 4;
        grn += px[i + 1]! / 4;
        blu += px[i + 2]! / 4;
        raised += cobra[i]! / 255 / 4;
      }

      const bare = red / Math.max(grn, 1) > 1.4 && red / Math.max(grn, 1) < 2.6 && grn / Math.max(blu, 1) > 1.5 && red < 150 ? 1 : 0;
      const k = kind(cell);
      let rh = 0;
      let rr = 0;

      if (k === 'tin') {
        rh = fbm(u, v, 8, 8, 3, 51) * 0.0012 + Math.max(0, fbm(u, v, 40, 40, 2, 53) - 0.45) * 0.002;
        rr = 0.5 + smooth(-0.2, 0.6, fbm(u, v, 12, 12, 3, 55)) * 0.15;
      } else if (k === 'stone') {
        rh = fbm(u, v, 60, 60, 3, 57) * 0.0005 - Math.max(0, noise(u, v, 160, 160, 59) - 0.3) * 0.002;
        rr = 0.82 + fbm(u, v, 20, 20, 2, 61) * 0.05;
      } else {
        rh = raised * 0.005 + fbm(u, v, 50, 50, 3, 63) * 0.0006;
        rr = 0.72 + fbm(u, v, 16, 16, 3, 65) * 0.06;
      }

      h[y * D + x] = rh;
      rough[y * D + x] = rr + (0.86 - rr) * bare;
    }
  }

  // Soften the carving's edges over ~1.5 cm, as years of rain and hands round it off
  const soft = new Float32Array(h);

  for (let pass = 0; pass < 3; pass++) {
    for (let y = 1; y < D - 1; y++) {
      for (let x = 1; x < D - 1; x++) {
        if (kind(Math.floor(y / K) * N + Math.floor(x / K)) !== 'granite') continue;
        const i = y * D + x;
        soft[i] = (h[i]! * 2 + h[i - 1]! + h[i + 1]! + h[i - D]! + h[i + D]!) / 6;
      }
    }

    h.set(soft);
  }

  // Each kind of board's size: a cell is ~0.5-1.2 m across, so ~5 mm a texel
  const texel = 0.6 / K;
  const data = new Uint8Array(D * D * 3);

  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const i = y * D + x;
      const dx = (h[y * D + Math.min(x + 1, D - 1)]! - h[y * D + Math.max(x - 1, 0)]!) / (2 * texel);
      const dy = (h[Math.min(y + 1, D - 1) * D + x]! - h[Math.max(y - 1, 0) * D + x]!) / (2 * texel);
      const l = Math.hypot(dx, dy, 1);
      data[i * 3] = Math.round((-dx / l * 0.5 + 0.5) * 255);
      data[i * 3 + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255);
      data[i * 3 + 2] = Math.round(Math.min(1, Math.max(0, rough[i]!)) * 255);
    }
  }

  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${D}x${D}`, '-i', 'pipe:0',
    '-pix_fmt', 'yuvj444p', '-q:v', '4', `${OUT}signs_512_d.jpg`,
  ], { input: data });
}

console.log('signs', SIGNS.length);
