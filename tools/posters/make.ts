// Paints the town's posters into one atlas, 4 across and 3 down, as a layer of the texture
// array: the walls of a Kerala town around 2005. Che in Fitzpatrick's red and black, the party's
// hammer, sickle and star, a conference notice, and film posters of heroes with big moustaches
// and dark glasses (made-up films, drawn here, not photographs). Pasted, faded and torn. Cell 1
// is a fresh funeral notice (aadaranjali) and cell 10 the junction's painted lettering.
//
//   npx tsx tools/posters/make.ts
import { createCanvas, GlobalFonts, loadImage, type SKRSContext2D } from '@napi-rs/canvas';
import { execFileSync } from 'node:child_process';
import { writeColourTiers } from '../tex/write-maps.ts';
import { fbm } from '../tex/noise.ts';

const A = new URL('./assets/', import.meta.url).pathname;
const OUT = new URL('../../public/tex/', import.meta.url).pathname;

GlobalFonts.registerFromPath(A + 'NotoSansMalayalam.ttf', 'Mal');

GlobalFonts.registerFromPath(A + 'Anton.ttf', 'Anton');

GlobalFonts.registerFromPath(A + 'Oswald.ttf', 'Oswald');

export const COLS = 4;
export const ROWS = 3;
const S = 1024;
const W = S / COLS;
const H = Math.floor(S / ROWS);

let seed = 7;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const canvas = createCanvas(S, S);
const g = canvas.getContext('2d');

// Alongside the colour: the paper's relief (mid grey is flat on the wall, lighter stands proud)
// and where paste soaked or glazed it (white), for the data map's normals and roughness
const relief = createCanvas(S, S);
const rg = relief.getContext('2d');
const paste = createCanvas(S, S);
const pg = paste.getContext('2d');

rg.fillStyle = '#808080';

rg.fillRect(0, 0, S, S);

pg.fillStyle = '#000';

pg.fillRect(0, 0, S, S);

const che = await loadImage(A + 'che.png');
const star = await loadImage(A + 'hs.png');

/** The emblem tinted one colour: the art's own shape, any colour. */
const tinted = (img: Awaited<ReturnType<typeof loadImage>>, colour: string) => {
  const c = createCanvas(img.width, img.height);
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = colour;
  x.fillRect(0, 0, img.width, img.height);

  return c;
};

const centred = (x: SKRSContext2D, text: string, cx: number, y: number, font: string, fill: string, max = W - 16) => {
  x.font = font;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';

  if (font.includes('bold') && parseInt(font.replace('bold ', '')) >= 36) {
    x.lineWidth = 5;
    x.strokeStyle = 'rgba(0,0,0,0.8)';
    x.lineJoin = 'round';
    x.strokeText(text, cx, y, max);
  }

  x.fillStyle = fill;
  x.fillText(text, cx, y, max);
};

/** Lines of small print, as a film poster's credits or a notice's details. */
const smallPrint = (x: SKRSContext2D, y0: number, rows: number, colour: string) => {
  x.fillStyle = colour;

  for (let i = 0; i < rows; i++) {
    const w = W * (0.5 + r() * 0.35);

    for (let k = 0; k < 6 + r() * 5; k++) {
      const wx = W / 2 - w / 2 + (k / 9) * w;
      x.fillRect(wx, y0 + i * 9, 4 + r() * 14, 4);
    }
  }
};

/**
 * A hero against the light, the way the posters cut them out: a black figure with a rim of
 * colour down one side, a thick moustache and dark glasses catching the glare.
 */
const hero = (x: SKRSContext2D, cx: number, cy: number, s: number, light: string, _shade: string, glasses: boolean) => {
  const figure = () => {
    x.beginPath();
    // Shoulders, neck, head, a full head of hair swept up
    x.moveTo(cx - 100 * s, cy + 175 * s);
    x.bezierCurveTo(cx - 95 * s, cy + 95 * s, cx - 50 * s, cy + 80 * s, cx - 20 * s, cy + 66 * s);
    x.lineTo(cx - 20 * s, cy + 44 * s);
    x.bezierCurveTo(cx - 40 * s, cy + 30 * s, cx - 44 * s, cy + 6 * s, cx - 42 * s, cy - 14 * s);
    x.bezierCurveTo(cx - 52 * s, cy - 50 * s, cx - 30 * s, cy - 74 * s, cx + 2 * s, cy - 72 * s);
    x.bezierCurveTo(cx + 36 * s, cy - 76 * s, cx + 54 * s, cy - 48 * s, cx + 42 * s, cy - 12 * s);
    x.bezierCurveTo(cx + 44 * s, cy + 8 * s, cx + 38 * s, cy + 30 * s, cx + 20 * s, cy + 44 * s);
    x.lineTo(cx + 20 * s, cy + 66 * s);
    x.bezierCurveTo(cx + 50 * s, cy + 80 * s, cx + 95 * s, cy + 95 * s, cx + 100 * s, cy + 175 * s);
    x.closePath();
  };

  // The rim: the figure in the light's colour, nudged toward it, then the black over it
  x.save();
  x.shadowColor = light;
  x.shadowBlur = 18 * s;
  x.fillStyle = light;
  x.translate(-4 * s, -2 * s);
  figure();
  x.fill();
  x.restore();
  x.fillStyle = '#060404';
  figure();
  x.fill();
  // A face just made out in the dark: cheekbone and jaw catching the light
  const face = x.createLinearGradient(cx - 44 * s, 0, cx + 10 * s, 0);
  face.addColorStop(0, light);
  face.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = 0.45;
  x.fillStyle = face;
  x.beginPath();
  x.ellipse(cx - 8 * s, cy + 4 * s, 34 * s, 40 * s, 0, 0, Math.PI * 2);
  x.fill();
  x.globalAlpha = 1;
  // The moustache, thick and turned down at the ends
  x.fillStyle = '#000';
  x.beginPath();
  x.moveTo(cx - 24 * s, cy + 28 * s);
  x.quadraticCurveTo(cx - 12 * s, cy + 14 * s, cx, cy + 18 * s);
  x.quadraticCurveTo(cx + 12 * s, cy + 14 * s, cx + 24 * s, cy + 28 * s);
  x.quadraticCurveTo(cx, cy + 22 * s, cx - 24 * s, cy + 28 * s);
  x.fill();

  if (glasses) {
    x.fillStyle = '#000';
    x.beginPath();
    x.roundRect(cx - 32 * s, cy - 10 * s, 28 * s, 14 * s, 5 * s);
    x.roundRect(cx + 4 * s, cy - 10 * s, 28 * s, 14 * s, 5 * s);
    x.fill();
    x.fillStyle = light;
    x.fillRect(cx - 28 * s, cy - 7 * s, 10 * s, 2.5 * s);
    x.fillRect(cx + 8 * s, cy - 7 * s, 10 * s, 2.5 * s);
  } else {
    // Eyes as two glints under a heavy brow
    x.fillStyle = light;
    x.fillRect(cx - 24 * s, cy - 4 * s, 9 * s, 2.5 * s);
    x.fillRect(cx + 12 * s, cy - 4 * s, 9 * s, 2.5 * s);
  }
};

/** A heroine in profile at the side, hair long, a jasmine string in it. */
const heroine = (x: SKRSContext2D, cx: number, cy: number, s: number, light: string) => {
  x.fillStyle = '#0a0606';
  x.beginPath();
  x.ellipse(cx + 8 * s, cy + 30 * s, 34 * s, 70 * s, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = light;
  x.beginPath();
  x.ellipse(cx - 6 * s, cy, 26 * s, 34 * s, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#f4efe0';

  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.arc(cx + 24 * s, cy - 10 * s + i * 9 * s, 3.5 * s, 0, Math.PI * 2);
    x.fill();
  }

  x.fillStyle = '#b01818';
  x.beginPath();
  x.arc(cx - 6 * s, cy - 14 * s, 2.5 * s, 0, Math.PI * 2);
  x.fill();
};

const flare = (x: SKRSContext2D, cx: number, cy: number, rad: number, colour: string) => {
  const f = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
  f.addColorStop(0, colour);
  f.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = f;
  x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
};

/** A studio photograph from the 1990s, printed in one ink: an old man in a white shirt, spectacles, hair gone thin and grey. */
const portrait = (x: SKRSContext2D, px: number, py: number, pw: number, ph: number) => {
  x.save();
  x.beginPath();
  x.rect(px, py, pw, ph);
  x.clip();
  const bg = x.createLinearGradient(px, py, px + pw, py + ph);
  bg.addColorStop(0, '#8a8680');
  bg.addColorStop(1, '#3a3834');
  x.fillStyle = bg;
  x.fillRect(px, py, pw, ph);
  const cx = px + pw / 2;
  const cy = py + ph * 0.4;
  const s = pw / 100;
  // The white shirt's shoulders and its open collar
  x.fillStyle = '#d8d4cc';
  x.beginPath();
  x.moveTo(px - 4, py + ph);
  x.bezierCurveTo(px + 6 * s, py + ph * 0.74, cx - 26 * s, py + ph * 0.7, cx, py + ph * 0.7);
  x.bezierCurveTo(cx + 26 * s, py + ph * 0.7, px + pw - 6 * s, py + ph * 0.74, px + pw + 4, py + ph);
  x.fill();
  x.fillStyle = '#5a5650';
  x.beginPath();
  x.moveTo(cx - 9 * s, py + ph * 0.7);
  x.lineTo(cx, py + ph * 0.86);
  x.lineTo(cx + 9 * s, py + ph * 0.7);
  x.fill();
  // Neck and head, lit from the photographer's lamp on the left
  const skin = x.createLinearGradient(cx - 30 * s, 0, cx + 30 * s, 0);
  skin.addColorStop(0, '#a49e96');
  skin.addColorStop(1, '#4a4640');
  x.fillStyle = skin;
  x.fillRect(cx - 11 * s, cy + 18 * s, 22 * s, 24 * s);
  x.beginPath();
  x.ellipse(cx, cy, 25 * s, 32 * s, 0, 0, Math.PI * 2);
  x.fill();
  // Thin grey hair at the temples, a high bare crown
  x.fillStyle = '#c4c0b8';

  for (const sx of [-1, 1]) {
    x.beginPath();
    x.ellipse(cx + sx * 22 * s, cy - 10 * s, 6 * s, 14 * s, sx * 0.3, 0, Math.PI * 2);
    x.fill();
  }

  // Spectacles, a grey moustache and the lines of the mouth
  x.strokeStyle = '#1a1816';
  x.lineWidth = 1.6 * s;

  for (const sx of [-1, 1]) {
    x.beginPath();
    x.ellipse(cx + sx * 10 * s, cy + 1 * s, 8 * s, 6 * s, 0, 0, Math.PI * 2);
    x.stroke();
  }

  x.fillStyle = '#d0ccc4';
  x.beginPath();
  x.ellipse(cx, cy + 15 * s, 11 * s, 3.5 * s, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#2a2622';
  x.fillRect(cx - 7 * s, cy + 21 * s, 14 * s, 1.5 * s);
  x.restore();
};

/**
 * Painted lettering for the junction, as a signwriter does it in enamel, in rows (top to
 * bottom): the bus timetable on the shed's back wall, the shed's panchayat name on its fascia,
 * the yellow STD/ISD/PCO board, the bakery's name board, and the milestone's two faces.
 */
const paintedSheet = (x: SKRSContext2D) => {
  fill(x, '#e6e0d0');
  // The timetable, 0-136: a red title band, three ruled columns, black brush figures
  x.fillStyle = '#efeadc';
  x.fillRect(0, 0, W, 136);
  x.fillStyle = '#a8241a';
  x.fillRect(0, 0, W, 22);
  centred(x, 'ബസ് സമയം · BUS TIMINGS', W / 2, 16, 'bold 13px Mal', '#f4ecd8', W - 10);

  const rows: [string, string, string][] = [
    ['5.40', 'KSRTC', 'തൃശ്ശൂർ'], ['6.15', 'ശ്രീ മുരുകൻ', 'വനപ്പാറ'], ['7.30', 'KSRTC', 'ചാലക്കുടി'], ['9.05', 'ഹോളി ഫാമിലി', 'തൃശ്ശൂർ'],
    ['11.20', 'ലക്ഷ്മി', 'വനപ്പാറ'], ['1.45', 'KSRTC', 'തൃശ്ശൂർ'], ['4.10', 'ശ്രീ മുരുകൻ', 'ചാലക്കുടി'], ['6.50', 'KSRTC', 'വനപ്പാറ'], ['8.40', 'KSRTC', 'തൃശ്ശൂർ'],
  ];

  x.fillStyle = '#1c1814';
  x.fillRect(66, 24, 1.5, 110);
  x.fillRect(166, 24, 1.5, 110);

  for (const [i, [t, bus, to]] of rows.entries()) {
    const y = 36 + i * 12;
    x.textAlign = 'left';
    x.fillStyle = bus === 'KSRTC' ? '#a8241a' : '#1c1814';
    x.font = '11px Oswald';
    x.fillText(t, 10, y);
    x.font = bus === 'KSRTC' ? '11px Oswald' : '10px Mal';
    x.fillText(bus, 72, y, 90);
    x.fillStyle = '#1c1814';
    x.font = '10px Mal';
    x.fillText(to, 172, y, 80);
  }

  // The shed's fascia, 136-176: who built it, the year, on cream
  x.fillStyle = '#e8dcae';
  x.fillRect(0, 136, W, 40);
  centred(x, 'ബസ് കാത്തിരിപ്പ് കേന്ദ്രം', W / 2, 158, 'bold 17px Mal', '#1e3c8a', W - 12);
  centred(x, 'ഗ്രാമപഞ്ചായത്ത് · 2001–02', W / 2, 172, '10px Mal', '#3a2a20');
  // The PCO board, 176-226: black and red on chrome yellow
  x.fillStyle = '#eec21a';
  x.fillRect(0, 176, W, 50);
  centred(x, 'STD · ISD · PCO', W / 2, 204, '28px Anton', '#141010', W - 12);
  centred(x, 'LOCAL · STD · ISD · FAX', W / 2, 220, '11px Oswald', '#b01810');
  // The bakery's board, 226-276: white and gold on maroon
  x.fillStyle = '#7a1418';
  x.fillRect(0, 226, W, 50);
  centred(x, 'ന്യൂ ഭാരത് ബേക്കറി', W / 2, 252, 'bold 22px Mal', '#f6e8c0', W - 12);
  centred(x, 'BAKERY & COOL BAR', W / 2, 270, '13px Oswald', '#e8b830');

  // The milestone's faces, 276-341: place, place in English, kilometres, black on white
  for (const [k, [ml, en, km]] of [['വനപ്പാറ', 'VANAPPARA', '12'], ['തൃശ്ശൂർ', 'THRISSUR', '38']].entries()) {
    const cx = W / 4 + k * (W / 2);
    x.fillStyle = '#ece8de';
    x.fillRect(k * (W / 2), 276, W / 2, 65);
    centred(x, ml, cx, 296, 'bold 15px Mal', '#141010', W / 2 - 10);
    centred(x, en, cx, 313, '13px Oswald', '#141010', W / 2 - 10);
    centred(x, km, cx, 336, '22px Oswald', '#141010');
  }

  // A signwriter's paint, a few years old: grime washed down from each band's top edge
  for (let k = 0; k < 40; k++) {
    x.fillStyle = `rgba(60,48,32,${0.03 + r() * 0.05})`;
    x.fillRect(r() * W, [0, 136, 176, 226, 276][k % 5]!, 1 + r() * 2, 8 + r() * 30);
  }
};

type Poster = (x: SKRSContext2D) => void;

const fill = (x: SKRSContext2D, c: string) => {
  x.fillStyle = c;
  x.fillRect(0, 0, W, H);
};

const POSTERS: Poster[] = [
  // Che, red and black, the way he's painted on every bus shelter
  (x) => {
    fill(x, '#c81810');
    x.drawImage(che, 18, 22, W - 36, (W - 36) * (che.height / che.width));
    centred(x, 'ചെ', W / 2, H - 14, 'bold 34px Mal', '#100c0a');
  },
  // A funeral notice (aadaranjali) pasted this morning: one-colour offset on white newsprint,
  // a heavy black border, the studio photo framed in black, the name, house name and age, when
  // the cremation is, and who mourns him. Pasted at the junction and the bus shed by evening
  (x) => {
    fill(x, '#f4f0e6');
    x.fillStyle = '#141010';
    x.fillRect(0, 0, W, 12);
    x.fillRect(0, H - 12, W, 12);
    x.fillRect(0, 0, 12, H);
    x.fillRect(W - 12, 0, 12, H);
    x.fillRect(18, 18, W - 36, 2);
    x.fillRect(18, H - 20, W - 36, 2);
    centred(x, 'ആദരാഞ്ജലികൾ', W / 2, 54, 'bold 30px Mal', '#141010', W - 44);
    x.fillRect(W / 2 - 58, 68, 116, 144);
    portrait(x, W / 2 - 52, 74, 104, 132);
    centred(x, 'പി. കെ. ദാമോദരൻ (82)', W / 2, 238, 'bold 20px Mal', '#141010', W - 40);
    centred(x, 'പുത്തൻവീട്ടിൽ', W / 2, 260, '15px Mal', '#141010');
    centred(x, 'സംസ്കാരം ഇന്ന് വൈകിട്ട് 4 മണിക്ക്', W / 2, 282, '13px Mal', '#141010', W - 40);
    centred(x, 'വീട്ടുവളപ്പിൽ', W / 2, 298, '13px Mal', '#141010');
    centred(x, 'ദുഃഖാർത്തരായ കുടുംബാംഗങ്ങൾ', W / 2, 322, 'bold 13px Mal', '#141010', W - 40);
  },
  // The party: white hammer, sickle and star on red, the old slogan
  (x) => {
    fill(x, '#cc1a12');
    const e = tinted(star, '#f6f0e4');
    x.drawImage(e, W / 2 - 80, 34, 160, 160 * (star.height / star.width));
    centred(x, 'ഇൻക്വിലാബ്', W / 2, 258, 'bold 36px Mal', '#f6f0e4');
    centred(x, 'സിന്ദാബാദ്', W / 2, 300, 'bold 36px Mal', '#f6f0e4');
  },
  // A conference notice: red band, the emblem small, the date and the speakers
  (x) => {
    fill(x, '#f2ead6');
    x.fillStyle = '#c41810';
    x.fillRect(0, 0, W, 92);
    x.drawImage(tinted(star, '#f2ead6'), 14, 10, 52, 52 * (star.height / star.width));
    centred(x, 'ഏരിയ സമ്മേളനം', W / 2 + 26, 56, 'bold 26px Mal', '#f2ead6', W - 80);
    centred(x, '2005', W / 2, 150, '54px Anton', '#c41810');
    centred(x, 'മെയ് 14, 15', W / 2, 190, 'bold 24px Mal', '#201410');
    centred(x, 'പൊതുസമ്മേളനം', W / 2, 232, 'bold 22px Mal', '#c41810');
    smallPrint(x, 252, 8, '#3a2a20');
  },
  // Films: a hero in dark glasses over fire, the title in red and gold
  (x) => {
    const bg = x.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#140806');
    bg.addColorStop(0.6, '#8a1a08');
    bg.addColorStop(1, '#f0a020');
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    flare(x, 200, 70, 70, 'rgba(255,220,140,0.8)');
    hero(x, W / 2, 120, 1.25, '#e0a070', '#5a2a14', true);
    centred(x, 'കനൽക്കാറ്റ്', W / 2, 282, 'bold 40px Mal', '#ffd040');
    smallPrint(x, 300, 4, '#ffe0b0');
  },
  // A family film: hero, heroine, soft blue and gold
  (x) => {
    const bg = x.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0c2a4a');
    bg.addColorStop(1, '#3a7a9a');
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    flare(x, 60, 60, 90, 'rgba(255,240,200,0.5)');
    heroine(x, 70, 130, 1.1, '#e8b888');
    hero(x, 160, 110, 1.05, '#e8b080', '#6a3a20', false);
    centred(x, 'ചന്ദനക്കുറി', W / 2, 272, 'bold 38px Mal', '#ffe070');
    centred(x, 'ഒരു കുടുംബ ചിത്രം', W / 2, 302, '18px Mal', '#e8f0f8');
    smallPrint(x, 314, 3, '#c8d8e8');
  },
  // An action film: the hero shouting through green, the title in white with a black edge
  (x) => {
    fill(x, '#0a140a');
    const bg = x.createRadialGradient(W / 2, 120, 10, W / 2, 120, 200);
    bg.addColorStop(0, '#3a8a2a');
    bg.addColorStop(1, '#081008');
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    hero(x, W / 2, 130, 1.35, '#d09060', '#3a2010', false);
    x.lineWidth = 6;
    x.strokeStyle = '#000';
    x.font = 'bold 44px Mal';
    x.textAlign = 'center';
    x.strokeText('ഒറ്റയാൻ', W / 2, 296);
    centred(x, 'ഒറ്റയാൻ', W / 2, 296, 'bold 44px Mal', '#f8f8f0');
    smallPrint(x, 312, 3, '#a8c8a0');
  },
  // A comedy: three faces in a row on yellow, red title
  (x) => {
    fill(x, '#f4d020');

    for (const [i, cx] of [70, 128, 190].entries()) hero(x, cx, 120 + (i % 2) * 16, 0.62, '#e0a070', '#8a5030', i === 1);
    centred(x, 'പഞ്ചവാദ്യം', W / 2, 262, 'bold 40px Mal', '#c81010');
    centred(x, 'ഇന്നു മുതൽ', W / 2, 296, 'bold 22px Mal', '#1a1008');
    smallPrint(x, 310, 3, '#4a3010');
  },
  // A thriller: a face half in shadow, a knife of light, the title cold blue
  (x) => {
    fill(x, '#04060c');
    flare(x, 60, 140, 140, 'rgba(60,90,160,0.6)');
    hero(x, 120, 130, 1.4, '#7088b0', '#04060c', false);
    x.fillStyle = 'rgba(200,220,255,0.85)';
    x.fillRect(0, 128, W, 3);
    centred(x, 'നിഴൽ', W / 2, 290, 'bold 52px Mal', '#a8c8ff');
    smallPrint(x, 306, 4, '#5a6a8a');
  },
  // An entrance-coaching ad, the kind on every lamp post
  (x) => {
    fill(x, '#f8f8f4');
    x.fillStyle = '#1838a8';
    x.fillRect(0, 0, W, 70);
    centred(x, 'ENTRANCE', W / 2, 52, '44px Anton', '#ffffff');
    centred(x, 'COACHING', W / 2, 112, '40px Anton', '#c81818');
    centred(x, 'MEDICAL · ENGINEERING', W / 2, 146, '18px Oswald', '#1838a8');
    centred(x, 'പുതിയ ബാച്ച്', W / 2, 192, 'bold 28px Mal', '#1a1a1a');
    x.fillStyle = '#e8c018';
    x.fillRect(16, 214, W - 32, 46);
    centred(x, '98470 •••••', W / 2, 248, '28px Oswald', '#1a1a1a');
    smallPrint(x, 280, 5, '#555');
  },
  // Not a poster: the junction's painted lettering, cut out of this cell in parts by
  // src/world/town/junction.ts (SHEET there gives the rows). Signwriters' enamel on a wall or tin
  (x) => paintedSheet(x),
  // A lottery ad: Kerala's own, the first prize in lakhs
  (x) => {
    fill(x, '#118a3a');
    x.fillStyle = '#f8e020';
    x.beginPath();
    x.arc(W / 2, 120, 84, 0, Math.PI * 2);
    x.fill();
    centred(x, 'ഒന്നാം സമ്മാനം', W / 2, 100, 'bold 18px Mal', '#118a3a', 140);
    centred(x, '25 ലക്ഷം', W / 2, 148, 'bold 30px Mal', '#c81010', 150);
    centred(x, 'KERALA LOTTERY', W / 2, 252, '28px Anton', '#f8f8f0');
    centred(x, 'ഭാഗ്യക്കുറി', W / 2, 292, 'bold 26px Mal', '#f8e020');
  },
];

/** Paper torn away along an irregular line: the polygon from `edge` points closed by `rest`. */
const ragged = (x: SKRSContext2D, edge: [number, number][], rest: [number, number][]) => {
  x.beginPath();
  x.moveTo(...edge[0]!);

  for (const p of edge.slice(1)) x.lineTo(...p);

  for (const p of rest) x.lineTo(...p);
  x.closePath();
};

/** A jagged run from a to b, the way wet paper tears: small steps with a few bigger bites. */
const tearLine = (ax: number, ay: number, bx: number, by: number, steps: number, depth: number): [number, number][] => {
  const nx = -(by - ay);
  const ny = bx - ax;
  const l = Math.hypot(nx, ny) || 1;

  return Array.from({ length: steps + 1 }, (_, j) => {
    const t = j / steps;
    const bite = (r() - 0.5) * depth * (r() < 0.2 ? 2.4 : 1) * Math.sin(Math.PI * t);

    return [ax + (bx - ax) * t + (nx / l) * bite, ay + (by - ay) * t + (ny / l) * bite];
  });
};

/**
 * Where the top poster is gone, what lies under it: last month's poster, faded and grimy, or the
 * lime-washed wall itself. Posters in Kerala go up over each other for years.
 */
const under = (x: SKRSContext2D, i: number) => {
  if (r() < 0.75) {
    x.save();
    x.translate((r() - 0.5) * 60, (r() - 0.5) * 80);
    let k = (i + 3 + Math.floor(r() * 7)) % POSTERS.length;

    while (FRESH.has(k)) k = (k + 1) % POSTERS.length;
    POSTERS[k]!(x);
    x.restore();
    x.fillStyle = `rgba(200,188,160,${0.3 + r() * 0.2})`;
    x.fillRect(-W, -H, W * 3, H * 3);
  } else {
    x.fillStyle = '#a49c8a';
    x.fillRect(-W, -H, W * 3, H * 3);
  }

  // Shreds of white backing paper left stuck to the wall
  for (let k = 0; k < 14; k++) {
    x.fillStyle = `rgba(226,218,196,${0.4 + r() * 0.4})`;
    x.fillRect(r() * W, r() * H, 2 + r() * 10, 2 + r() * 6);
  }
};

/** The torn-out shape painted over with what is beneath, and a pale rim of torn paper fibre. */
const torn = (x: SKRSContext2D, i: number, traceTear: (on: SKRSContext2D) => void) => {
  x.save();
  traceTear(x);
  x.clip();
  under(x, i);
  x.restore();
  x.save();
  traceTear(x);
  x.strokeStyle = 'rgba(236,228,206,0.75)';
  x.lineWidth = 1.6;
  x.stroke();
  x.restore();
  // Where it tore, the paper's edge curls a little off the wall, and the hollow is bare
  rg.save();
  traceTear(rg);
  rg.fillStyle = 'rgba(96,96,96,0.8)';
  rg.fill();
  rg.strokeStyle = 'rgba(190,190,190,0.7)';
  rg.lineWidth = 2.5;
  rg.stroke();
  rg.restore();
};

/** Cells not weathered as old posters: the fresh funeral notice (1) and the painted sheet (10). */
const FRESH = new Set([1, 10]);

// Each poster in its cell, then the weather: sun-fading, rain streaks, paste, bubbles, tears
const fades: number[] = [];
const plate = createCanvas(W, H);

for (const [i, poster] of POSTERS.entries()) {
  const cx = (i % COLS) * W;
  const cy = Math.floor(i / COLS) * H;
  g.save();
  g.translate(cx, cy);
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();

  for (const x of [rg, pg]) {
    x.save();
    x.translate(cx, cy);
    x.beginPath();
    x.rect(0, 0, W, H);
    x.clip();
  }

  // The funeral notice went up this morning and the painted sheet isn't paper: neither is torn,
  // pasted over or rained on. The notice's fresh starch is still damp and glazed all over
  if (FRESH.has(i)) {
    poster(g);
    fades.push(i === 1 ? 0.02 : 0.1);

    if (i === 1) {
      pg.fillStyle = 'rgba(255,255,255,0.4)';
      pg.fillRect(0, 0, W, H);
    }

    g.restore();
    rg.restore();
    pg.restore();
    continue;
  }

  // Pasted over last month's: a new sheet seldom lands square on the old, so on many walls a
  // strip of the older poster (or bare wall) shows along an edge or two, under a hair of shadow
  const shifted = r() < 0.45;
  const sx = shifted ? Math.round((r() - 0.5) * 24) : 0;
  const sy = shifted ? Math.round((r() - 0.35) * 18) : 0;

  if (shifted) {
    under(g, i);
    g.save();
    g.translate(sx, sy);
  }

  // Printed on a two-colour or four-colour press: the plates never quite line up, so every
  // poster carries a faint ghost of itself a pixel or two off
  poster(g);

  if (shifted) {
    g.restore();
    g.strokeStyle = 'rgba(16,12,8,0.4)';
    g.lineWidth = 1.5;
    g.strokeRect(sx - 0.75, sy - 0.75, W + 1.5, H + 1.5);
    // The old sheet sits a paper's thickness lower and drier, its paste long gone matt
    rg.fillStyle = '#767676';
    rg.fillRect(0, 0, W, H);
    rg.fillStyle = '#808080';
    rg.fillRect(sx, sy, W, H);
  }

  g.globalAlpha = 0.16;
  g.globalCompositeOperation = 'multiply';
  plate.getContext('2d').clearRect(0, 0, W, H);
  plate.getContext('2d').drawImage(canvas, cx, cy, W, H, 0, 0, W, H);
  g.drawImage(plate, 1 + Math.round(r()), Math.round(r()));
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  fades.push(0.08 + r() * 0.3);

  // Rain streaks running down, heavier from the top edge where water sheets off the wall
  for (let k = 0; k < 30; k++) {
    g.fillStyle = `rgba(40,30,20,${0.04 + r() * 0.07})`;
    g.fillRect(r() * W, r() * H * 0.4, 1 + r() * 2, 40 + r() * 180);
  }

  // Paste: maida or tapioca starch brushed on the wall and again over the face. The brush's
  // wide strokes soak through as darker bands and blotches, and dry to a faint glaze
  for (let k = 0; k < 4; k++) {
    const a = 0.04 + r() * 0.05;
    const at = [r() * W, r() * H, (r() - 0.5) * 0.6, -6 - r() * 10, 12 + r() * 20] as const;

    for (const [x, colour] of [[g, `rgba(110,86,40,${a})`], [pg, `rgba(255,255,255,${a * 6})`]] as const) {
      x.fillStyle = colour;
      x.save();
      x.translate(at[0], at[1]);
      x.rotate(at[2]);
      x.fillRect(-W, at[3], W * 2, at[4]);
      x.restore();
    }
  }

  for (let k = 0; k < 5; k++) {
    const a = 0.05 + r() * 0.06;
    const at = [r() * W, r() * H, 10 + r() * 30, 6 + r() * 20, r() * 3] as const;

    for (const [x, colour] of [[g, `rgba(90,70,30,${a})`], [pg, `rgba(255,255,255,${a * 7})`]] as const) {
      x.fillStyle = colour;
      x.beginPath();
      x.ellipse(at[0], at[1], at[2], at[3], at[4], 0, Math.PI * 2);
      x.fill();
    }
  }

  // Paste laid on thick where the brush ran over the border dries as a glossy yellow-brown
  // band, and the surplus runs down the face in dribbles from the top and from full strokes
  for (let side = 0; side < 4; side++) {
    if (r() < 0.45) continue;
    const band = 3 + r() * 9;
    const a = 0.05 + r() * 0.07;
    const rect = [[0, 0, W, band], [W - band, 0, band, H], [0, H - band, W, band], [0, 0, band, H]][side]!;

    for (const [x, colour] of [[g, `rgba(128,98,42,${a})`], [pg, `rgba(255,255,255,${0.35 + a * 4})`]] as const) {
      x.fillStyle = colour;
      x.fillRect(rect[0]! + sx, rect[1]! + sy, rect[2]!, rect[3]!);
    }
  }

  for (let k = 0; k < 2 + r() * 6; k++) {
    const x0 = r() * W;
    const y0 = r() < 0.6 ? r() * 14 : r() * H * 0.8;
    const long = 12 + r() * 90;
    const wide = 1 + r() * 2.2;
    const a = 0.06 + r() * 0.08;

    for (const [x, colour] of [[g, `rgba(140,108,48,${a})`], [pg, `rgba(255,255,255,${0.5 + a * 3})`], [rg, 'rgba(150,150,150,0.5)']] as const) {
      x.fillStyle = colour;
      x.fillRect(x0, y0, wide, long);
      x.beginPath();
      x.ellipse(x0 + wide / 2, y0 + long, wide * 0.9, wide * 1.4, 0, 0, Math.PI * 2);
      x.fill();
    }
  }

  // Where the paste missed a hollow in a rough wall the paper never took: it stands off in
  // blisters, paler and drier than the soaked paper round it
  for (let k = 0; k < 1 + r() * 4; k++) {
    const at = [r() * W, r() * H, 5 + r() * 18, 4 + r() * 12, r() * 3] as const;

    for (const [x, colour] of [[g, 'rgba(255,250,232,0.07)'], [rg, 'rgba(200,200,200,0.55)'], [pg, 'rgba(0,0,0,0.8)']] as const) {
      x.fillStyle = colour;
      x.beginPath();
      x.ellipse(at[0], at[1], at[2], at[3], at[4], 0, Math.PI * 2);
      x.fill();
    }
  }

  // Air left under the paper: wrinkles, lit on one side and shadowed on the other
  for (let k = 0; k < 3 + r() * 4; k++) {
    const x0 = r() * W;
    const y0 = r() * H;
    const a = (r() - 0.5) * 2.4;
    const l = 14 + r() * 50;
    const dx = Math.cos(a) * l;
    const dy = Math.sin(a) * l;
    g.lineWidth = 1.2;
    g.strokeStyle = 'rgba(255,248,230,0.22)';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + dx, y0 + dy);
    g.stroke();
    g.strokeStyle = 'rgba(20,14,8,0.22)';
    g.beginPath();
    g.moveTo(x0 + 1.5, y0 + 1.5);
    g.lineTo(x0 + dx + 1.5, y0 + dy + 1.5);
    g.stroke();
    rg.lineWidth = 3;
    rg.strokeStyle = 'rgba(230,230,230,0.6)';
    rg.beginPath();
    rg.moveTo(x0 + 0.75, y0 + 0.75);
    rg.lineTo(x0 + dx + 0.75, y0 + dy + 0.75);
    rg.stroke();
  }

  // The bottom edge pulled and chewed at (cows and goats eat the paste) on most posters
  if (r() < 0.7) {
    const top = H - 6 - r() * 26;
    const edge = tearLine(-2, top + (r() - 0.5) * 20, W + 2, top + (r() - 0.5) * 12, 14, 9);
    torn(g, i, (on) => ragged(on, edge, [[W + 2, H + 2], [-2, H + 2]]));
  }

  // A torn corner or two, and now and then a strip ripped out of the middle
  for (let k = 0; k < 2; k++) {
    if (r() < 0.45) continue;
    const corner = Math.floor(r() * 4);
    const sx = corner % 2 ? -1 : 1;
    const sy = corner > 1 ? -1 : 1;
    const ox = corner % 2 ? W : 0;
    const oy = corner > 1 ? H : 0;
    const a = 20 + r() * 60;
    const b = 20 + r() * 70;
    const edge = tearLine(ox + sx * a, oy - sy * 2, ox - sx * 2, oy + sy * b, 7, 14);
    torn(g, i, (on) => ragged(on, edge, [[ox - sx * 2, oy - sy * 2]]));
  }

  if (r() < 0.25) {
    const y = H * (0.25 + r() * 0.5);
    const tall = 14 + r() * 26;
    const a = tearLine(r() * W * 0.3, y, W * (0.6 + r() * 0.4), y + (r() - 0.5) * 30, 10, 10);
    const b = tearLine(a[a.length - 1]![0], a[a.length - 1]![1] + tall, a[0]![0], a[0]![1] + tall, 10, 10);
    torn(g, i, (on) => ragged(on, a, b));
  }

  g.restore();
  rg.restore();
  pg.restore();
}

// Ink and paper as they really reflect: paper yellows and the sun bleaches the fugitive reds and
// blues, more at the top; no printed black is darker than ~0.03 or white brighter than ~0.75
const pixels = g.getImageData(0, 0, S, S);
const px = pixels.data;

const lin = (v: number) => {
  const c = v / 255;

  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const enc = (x: number) => {
  const c = Math.min(Math.max(x, 0), 1);

  return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
};

const PAPER = [1, 0.95, 0.82];
let grain = 99;

for (let y = 0; y < S; y++) {
  const row = Math.min(Math.floor(y / H), ROWS - 1);
  const up = 1 - (y - row * H) / H;

  for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const fade = (fades[row * COLS + Math.floor(x / W)] ?? 0.2) * (0.7 + 0.5 * up);
    const c = [lin(px[i]!), lin(px[i + 1]!), lin(px[i + 2]!)];
    const lum = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    grain = (grain * 16807) % 2147483647;
    const fibre = 1 + (grain / 2147483647 - 0.5) * 0.07;

    for (let k = 0; k < 3; k++) {
      const bleached = c[k]! + (lum - c[k]!) * fade * 0.6 + (0.4 - c[k]!) * fade * 0.08;
      px[i + k] = enc((0.03 + bleached * PAPER[k]! * 0.72) * fibre);
    }
  }
}

g.putImageData(pixels, 0, 0);

// Out as the texture array wants it: colour at 1024 and 512, and the data map at 512 (normal
// x, y and roughness, as tools/tex/bake.ts writes them). Uncoated poster paper is matt, ~0.85;
// the starch glaze takes it to ~0.5. The relief is the wall under the paper (lime render and
// laterite are lumpy at a few centimetres, a millimetre or two deep), the wrinkles, blisters and
// curled tears, and the old sheet's edge.
await writeColourTiers('posters', S, canvas.data(), 88);

{
  const D = 512;
  const up = rg.getImageData(0, 0, S, S).data;
  const glaze = pg.getImageData(0, 0, S, S).data;
  // A cell is 256 px for a sheet ~0.5 m across: ~2 mm a texel at 1024, ~4 mm at 512
  const texel = 0.5 / (W / 2);
  const h = new Float32Array(D * D);
  const gl = new Float32Array(D * D);

  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      let a = 0;
      let b = 0;

      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const i = ((y * 2 + oy) * S + x * 2 + ox) * 4;
        a += up[i]! / 4;
        b += glaze[i]! / 4;
      }

      const u = (x + 0.5) / D;
      const v = (y + 0.5) / D;
      const wall = fbm(u, v, 24, 24, 4, 91) * 0.002 + fbm(u, v, 90, 90, 2, 93) * 0.0004;
      h[y * D + x] = ((a - 128) / 127) * 0.001 + wall;
      gl[y * D + x] = b / 255;
    }
  }

  const data = new Uint8Array(D * D * 3);

  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const i = y * D + x;
      const dx = (h[y * D + Math.min(x + 1, D - 1)]! - h[y * D + Math.max(x - 1, 0)]!) / (2 * texel);
      const dy = (h[Math.min(y + 1, D - 1) * D + x]! - h[Math.max(y - 1, 0) * D + x]!) / (2 * texel);
      const l = Math.hypot(dx, dy, 1);
      data[i * 3] = Math.round((-dx / l * 0.5 + 0.5) * 255);
      data[i * 3 + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255);
      data[i * 3 + 2] = Math.round((0.86 - Math.min(1, gl[i]!) * 0.36) * 255);
    }
  }

  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${D}x${D}`, '-i', 'pipe:0',
    '-pix_fmt', 'yuvj444p', '-q:v', '4', `${OUT}posters_512_d.jpg`,
  ], { input: data });
}

console.log('posters', POSTERS.length);
