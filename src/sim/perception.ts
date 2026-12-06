import { TUNING } from '../content/tuning.ts';
import { DHOLE, ELEPHANT } from '../content/wildlife.ts';
import type { EncounterObservation } from './danger.ts';

const D = TUNING.dholes;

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

type DholeIntent = 'travel' | 'circle' | 'press' | 'wait' | 'withdraw';

/**
 * What one dog is doing and why. `x`, `z` are where it last noticed the player; `seen` says it ever has.
 * `boldness` is its own (the lead's is higher): above TUNING.dholes.boldness.chase it follows a runner.
 * `standoff` is how far behind a runner it keeps while it follows.
 */
interface DholeMind { intent: DholeIntent; callUntil: number; curiosity: number; fear: number; boldness: number; standoff: number; seen: boolean; x: number; z: number }

export function dholeMind(drives = DHOLE, boldness = drives.boldness, standoff: number = D.chase.standoff[0]): DholeMind {
  return { intent: 'travel', callUntil: 0, curiosity: drives.curiosity, fear: 0, boldness, standoff, seen: false, x: 0, z: 0 };
}

/**
 * One dog's decision this Tick. A dog on its route (`routed`) goes about its business and glances at
 * you; only a curious one comes to look, from a distance. A person who is close sends a dog off unless they
 * run and the dog is bold. A runner within range is followed by the bold dogs, at `chase.speed` a few metres behind,
 * until you have not been running for `haltAfter` seconds: then they hold off and lose interest.
 * `calm` is how long since the player last ran.
 */
export function decideDhole(m: ReturnType<typeof dholeMind>, p: EncounterObservation, s: Senses, dt: number, calm: number, routed: boolean, drives = DHOLE) {
  const notices = s.evidence > 0.11;
  const standing = !p.crouching && !p.running && p.pace < 1.6 && s.faced > 0.35;
  const wary = s.sight > 0 && standing;
  const startled = s.beam && s.sight > 0;
  const pressure = (Number(wary) + Number(startled) * drives.torchPressure) * drives.wariness;
  m.fear = Math.max(0, Math.min(1, m.fear + dt * (pressure - 0.16) / 8));

  if (notices) m.seen = true;
  const chase = !p.safe && !p.aloft && p.running && notices && s.distance < D.chase.range && m.boldness > D.boldness.chase;
  const following = m.intent === 'press' && calm < D.chase.haltAfter && !p.voice && notices && s.distance < D.chase.range * 1.5;
  const outward = (p.x - m.x) * s.outX + (p.z - m.z) * s.outZ;
  const backingAway = notices && !p.running && p.pace > 0 && m.intent !== 'travel' && outward > 0.15 * dt;
  // A dog still coming to look is not yet losing interest in what it has not reached
  const arrived = s.distance < D.ring[0] + D.ring[1] + 3;
  const inspecting = notices && !standing && m.intent === 'circle';
  const walkingDecay = inspecting ? (arrived ? drives.inspectionDecay : 0.01) : 0.035;
  // Unaware of you and on its way, it has nothing to lose interest in
  const decay = m.intent === 'travel' && !m.seen ? 0 : p.aloft ? (arrived ? 0.13 : 0.03) : backingAway ? 0.09 : p.running && notices ? drives.pursuitDecay : m.intent === 'travel' ? 0.012 : walkingDecay;
  m.curiosity = Math.max(0, m.curiosity - dt * decay);

  if (notices && m.intent !== 'withdraw') { m.x = p.x; m.z = p.z; }

  if (m.intent === 'withdraw') return;

  // A small incumbent advantage keeps weak footfalls or a changing gaze from switching gait each Tick.
  const withdraw = m.fear + (1 - m.curiosity) * 0.65;
  const circle = m.curiosity + (m.intent === 'circle' ? 0.06 : 0);

  if (p.aloft && (notices || m.intent === 'wait')) m.intent = m.curiosity > 0.05 ? 'wait' : 'withdraw';
  else if (withdraw > circle + 0.1 || (p.safe && !p.aloft)) m.intent = 'withdraw';
  else if (notices && s.distance < D.shy && !(p.running && m.boldness > D.boldness.chase)) m.intent = 'withdraw';
  else if (chase || following) m.intent = 'press';
  // Stopped: it holds off where it is and looks, and its curiosity runs down
  else if (m.intent === 'press') m.intent = 'circle';
  else if (notices && (m.intent !== 'travel' || !routed || m.boldness > drives.boldness)) m.intent = 'circle';
}

/** Projection onto the interior of the mother–calf segment, with a narrow body-width corridor. */
export function betweenCalf(p: EncounterObservation, protectiveness = ELEPHANT.protectiveness) {
  const calf = p.herdAt[2]!, cow = p.herdAt[0]!;
  const dx = calf.x - cow.x, dz = calf.z - cow.z;
  const t = ((p.x - cow.x) * dx + (p.z - cow.z) * dz) / (dx * dx + dz * dz || 1);

  return t > 0 && t < 1 && Math.hypot(p.x - cow.x - t * dx, p.z - cow.z - t * dz) < 2 * protectiveness && Math.hypot(p.x - calf.x, p.z - calf.z) < 8;
}
