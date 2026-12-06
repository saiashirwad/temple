// Makes public/sound/jackal.mp3: a golden jackal's howl recorded in Kerala, for the far-off howls
// from the village side of the hill. Source: "Jackal.ogg" by Shajiarikkad, CC BY-SA 3.0,
// https://commons.wikimedia.org/wiki/File:Jackal.ogg (an edit stays CC BY-SA 3.0; see CREDITS.txt).
// The original is noisy, so: high-pass the rumble, take out the steady noise, drop the highs a far-off
// howl would not keep, level it, fade both ends and write a mono mp3.
// Run: npx tsx tools/sound/jackal.ts
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SOURCE = 'https://upload.wikimedia.org/wikipedia/commons/1/1a/Jackal.ogg';
const OUT = join(import.meta.dirname, '../../public/sound/jackal.mp3');
const dir = mkdtempSync(join(tmpdir(), 'jackal-'));

try {
  const raw = join(dir, 'Jackal.ogg');
  execFileSync('curl', ['-sSfL', '-A', 'temple-game-sound-tool', '-o', raw, SOURCE]);

  const filter = [
    'highpass=f=220',
    'afftdn=nr=14:nf=-45',
    'lowpass=f=4200',
    'acompressor=threshold=-24dB:ratio=3:attack=20:release=300',
    'loudnorm=I=-20:TP=-3:LRA=7',
    'afade=t=in:d=0.4',
    'afade=t=out:st=12.2:d=1.4',
  ].join(',');

  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', filter, '-ac', '1', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '64k', OUT]);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
