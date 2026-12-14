import { torchBeam } from '../content/night.ts';
import { draw } from '../math/random.ts';
import type { Fact, Model, Observation } from './model.ts';

export function initialUnease(seed: number) {
  const stream = { seed };

  return { stream, next: 35 + draw(stream) * 25, flicker: 0, falter: 1, quietAtCrossing: false, eyesAt: -1, hushAt: -1, hushFor: 0, snapAt: -1 };
}

export function stepUnease(m: Model, o: Observation, seconds: number, dt: number, facts: Fact[]) {
  const u = m.unease;

  if (m.timeOfDay === 'Day' || m.timeOfDay === 'Dawn') {
    u.falter = 1;
    u.flicker = 0;
    u.snapAt = u.hushAt = u.eyesAt = -1;

    return;
  }

  const random = () => draw(u.stream);

  if (u.eyesAt >= 0 && seconds >= u.eyesAt) {
    u.eyesAt = -1;
    facts.push({ kind: 'eyes', count: random() < 0.3 ? 2 + Math.floor(random() * 2) : 1 });
  }

  if (u.hushAt >= 0 && seconds >= u.hushAt) {
    u.hushAt = -1;
    facts.push({ kind: 'hush', seconds: u.hushFor });
  }

  if (u.snapAt >= 0 && seconds >= u.snapAt) {
    u.snapAt = -1;
    facts.push({ kind: 'forestCall', call: 'distantSnap' });
  }

  if (!u.quietAtCrossing && o.crossing) {
    u.quietAtCrossing = true;
    facts.push({ kind: 'hush', seconds: 16 });
  }

  if (m.deep > 0.45 && !m.arrived && o.bungalowDistance > 45 && (u.next -= dt) < 0) {
    u.next = 30 + random() * 45;
    const k = random();

    if (k < 0.3) {
      facts.push({ kind: 'hush', seconds: 11 + random() * 5 });
      u.eyesAt = seconds + 2.5 + random() * 2.5;
    } else if (k < 0.55) {
      facts.push({ kind: 'forestCall', call: 'snap' });
      u.hushAt = seconds + 0.4;
      u.hushFor = 7;

      if (random() < 0.5) u.snapAt = seconds + 3.5 + random() * 3;
    } else if (k < 0.75) facts.push({ kind: 'forestCall', call: 'rustle' });
    else u.flicker = 1.2;
  }

  let brightness = 1;

  if (u.flicker > 0) {
    u.flicker -= dt;
    brightness = random() < 0.35 ? 0.15 : 0.55 + random() * 0.4;
  }

  u.falter += (brightness - u.falter) * -Math.expm1(-dt / torchBeam.falterSeconds);
}
