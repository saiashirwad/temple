import { DHOLE, ELEPHANT } from '../content/wildlife.ts';
import type { EncounterObservation } from './danger.ts';

export interface AnimalPose { x: number; z: number; yaw: number }

/** Distances in metres. Scent follows the wind, footfalls radiate, vision is directional. */
export function perceive(p: EncounterObservation, animal: AnimalPose, elephant: boolean, disturbanceGain = 1) {
  const x = p.x - animal.x, z = p.z - animal.z;
  const distance = Math.hypot(x, z);
  const length = distance || 1;
  const ahead = (x * Math.sin(animal.yaw) + z * Math.cos(animal.yaw)) / length;
  const faced = -(x * p.fx + z * p.fz) / length;
  const beam = p.torch && faced > 0.8 && distance < 32;
  const light = (p.cover ? 0.22 : 0.65) + Number(p.torch) * 0.45;
  const reach = (elephant ? 17 : 32) * light * (p.crouching ? 0.55 : 1) + Math.min(8, p.pace * 1.5);
  const sight = Math.max(0, 1 - distance / reach) * Math.min(1, Math.max(0, ahead + 0.35) * 2);
  const noiseRange = Math.max(p.voice ? 26 : 0, Math.min(1, p.pace) * (p.running ? 33 : p.crouching ? 5 : 15));
  const hearing = Math.max(0, 1 - distance / Math.max(0.01, noiseRange));
  const plume = Math.max(0, (-(x * p.wx + z * p.wz) / length - 0.35) / 0.65);
  const scent = plume * Math.max(0, 1 - distance / (elephant ? 48 : 35));
  const evidence = Math.max(scent, disturbanceGain * Math.max(sight, hearing, beam && ahead > 0 ? 0.78 : 0));

  return { distance, faced, sight, scent, beam, evidence, outX: x / length, outZ: z / length };
}

type Senses = ReturnType<typeof perceive>;

export type DholeIntent = 'travel' | 'circle' | 'press' | 'wait' | 'withdraw';

interface DholeMind { intent: DholeIntent; callUntil: number; curiosity: number; fear: number; x: number; z: number }

export function dholeMind(drives = DHOLE): DholeMind {
  return { intent: 'travel', callUntil: 0, curiosity: drives.curiosity, fear: 0, x: 0, z: 0 };
}

export function decideDhole(m: ReturnType<typeof dholeMind>, p: EncounterObservation, s: Senses, size: number, dt: number, drives = DHOLE) {
  const notices = s.evidence > 0.11;
  const standing = !p.crouching && !p.running && p.pace < 1.6 && s.faced > 0.35;
  const wary = s.sight > 0 && standing;
  const startled = s.beam && s.sight > 0;
  const pressure = (Number(wary) + Number(startled) * drives.torchPressure) * drives.wariness;
  m.fear = Math.max(0, Math.min(1, m.fear + dt * (pressure - 0.16) / 8));
  const chase = p.running && notices;
  const outward = (p.x - m.x) * s.outX + (p.z - m.z) * s.outZ;
  const backingAway = notices && !p.running && p.pace > 0 && m.intent !== 'travel' && outward > 0.15 * dt;
  const inspecting = notices && !standing && m.intent === 'circle';
  const walkingDecay = inspecting ? drives.inspectionDecay : 0.035;
  const decay = p.aloft ? 0.13 : backingAway ? 0.09 : chase ? drives.pursuitDecay : m.intent === 'travel' ? 0.012 : walkingDecay;
  m.curiosity = Math.max(0, m.curiosity - dt * decay);

  if (notices && m.intent !== 'withdraw') { m.x = p.x; m.z = p.z; }

  // A small incumbent advantage keeps weak footfalls or a changing gaze from switching gait each Tick.
  const withdraw = m.fear + (1 - m.curiosity) * 0.65;
  const circle = m.curiosity + (m.intent === 'circle' ? 0.06 : 0);
  const press = drives.boldness + (size - 3) * 0.06 + Number(chase) * 0.5 - Number(standing) * 0.35;

  if (m.intent === 'withdraw') return;

  if (p.aloft && (notices || m.intent === 'wait')) m.intent = m.curiosity > 0.05 ? 'wait' : 'withdraw';
  else if (withdraw > circle + 0.1 || (p.safe && !p.aloft)) m.intent = 'withdraw';
  else if (notices) m.intent = press > circle + (m.intent === 'press' ? -0.07 : 0.07) ? 'press' : 'circle';
}

/** Projection onto the interior of the mother–calf segment, with a narrow body-width corridor. */
export function betweenCalf(p: EncounterObservation, protectiveness = ELEPHANT.protectiveness) {
  const calf = p.herdAt[2]!, cow = p.herdAt[0]!;
  const dx = calf.x - cow.x, dz = calf.z - cow.z;
  const t = ((p.x - cow.x) * dx + (p.z - cow.z) * dz) / (dx * dx + dz * dz || 1);

  return t > 0 && t < 1 && Math.hypot(p.x - cow.x - t * dx, p.z - cow.z - t * dz) < 2 * protectiveness && Math.hypot(p.x - calf.x, p.z - calf.z) < 8;
}
