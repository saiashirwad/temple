// Use the poster pipeline's shaping engine for Malayalam conjuncts and vowel signs.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';

for (const [file, family] of [['NotoSansMalayalam.ttf', 'Malayalam'], ['Oswald.ttf', 'Oswald']]) {
  GlobalFonts.registerFromPath(fileURLToPath(new URL('../../posters/assets/' + file, import.meta.url)), family);
}

const canvas = createCanvas(512, 256);
const g = canvas.getContext('2d');

g.textAlign = 'center';

function band(y, height, color) {
  g.fillStyle = color;
  g.fillRect(0, y, 512, height);
}

function lettering(text, baseline, font, color) {
  g.font = font;
  g.fillStyle = color;
  g.fillText(text, 256, baseline, 478);
}

band(0, 128, '#ebdaac');

lettering('കോഴിക്കോട്', 67, '68px Malayalam', '#332d24');

lettering('KOZHIKODE', 117, '43px Oswald', '#483529');

band(128, 64, '#9a3329');

lettering('K S R T C', 180, '51px Oswald', '#f7deac');

band(192, 64, '#d3a43c');

lettering('KL 15   2476', 243, '49px Oswald', '#252828');

process.stdout.write(canvas.toBuffer('image/png'));
