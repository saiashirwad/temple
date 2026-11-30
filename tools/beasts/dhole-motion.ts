import { dholeGaits, type DholeClip } from '../../src/content/dholes.ts';
import { at, metres, type Q } from './dhole-rig.ts';

type Gait = keyof typeof dholeGaits;

interface Rotations {
  [joint: string]: Q;
}

type Pose = { rot: Rotations; lift: number; reach: number; shoulders?: number[] };

const tau = 2 * Math.PI;

const sin = Math.sin,
  cos = Math.cos;

const qx = (a: number): Q => [sin(a / 2), 0, 0, cos(a / 2)];
const qy = (a: number): Q => [0, sin(a / 2), 0, cos(a / 2)];
const qz = (a: number): Q => [0, 0, sin(a / 2), cos(a / 2)];

const turn = (pitch: number, yaw: number): Q => [
  sin(pitch / 2) * cos(yaw / 2),
  cos(pitch / 2) * sin(yaw / 2),
  -sin(pitch / 2) * sin(yaw / 2),
  cos(pitch / 2) * cos(yaw / 2),
];

const smooth = (t: number) => Math.min(1, Math.max(0, t)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, t)));

const durations = {
  idle: 4,
  look: 3.6,
  sniff: 2.7,
  freeze: 1.4,
  alert: 1.6,
  whistle: 2.2,
  lunge: 0.78,
  bite: 0.64,
  tug: 1.25,
  lie_down: 2.8,
  groom: 3.2,
  snarl: 1.8,
};

const isGait = (name: DholeClip): name is Gait => Object.hasOwn(dholeGaits, name);
export const seconds = (name: DholeClip) => (isGait(name) ? dholeGaits[name].seconds : durations[name]);

// Solve the upper and lower leg in the sagittal plane. Set the distal
// segment's pitch first, then solve from the paw back to the wrist/hock.
function plant(
  rot: Rotations,
  hind: boolean,
  side: string,
  lift: number,
  reach: number,
  pitch: number,
  dy: number,
  dz: number,
  ankle: number,
  toe: number,
  glide = 0,
) {
  const chain = (hind ? ['thigh', 'knee', 'hock', 'hpaw'] : ['shoulder', 'elbow', 'wrist', 'fpaw']).map((n) => n + '.' + side);
  const [hip, knee, hock, paw] = chain.map(at);
  const joints = [hip, knee, hock, paw];

  const lengths = [],
    rest = [];

  for (let j = 0; j < 3; j++) {
    const y = joints[j + 1][1] - joints[j][1],
      z = joints[j + 1][2] - joints[j][2];

    lengths.push(Math.hypot(y, z));
    rest.push(Math.atan2(z, -y));
  }

  const pivot = at('pelvis');
  const hipY = pivot[1] + lift + (hip[1] - pivot[1]) * cos(pitch) - (hip[2] - pivot[2]) * sin(pitch);
  const hipZ = pivot[2] + glide + reach + (hip[1] - pivot[1]) * sin(pitch) + (hip[2] - pivot[2]) * cos(pitch);

  // At full extension the pastern follows the paw instead of locking at
  // its bind angle. The cosine rule gives its reachable range directly.
  const pawY = paw[1] + dy - hipY,
    pawZ = paw[2] + dz - hipZ;

  const distance = Math.max(0.001, Math.hypot(pawY, pawZ));
  const aim = Math.atan2(pawZ, -pawY);

  const maxAngle = Math.acos(
    Math.max(
      -1,
      Math.min(1, (distance ** 2 + lengths[2] ** 2 - (lengths[0] + lengths[1] - 0.002) ** 2) / (2 * distance * lengths[2])),
    ),
  );

  const distal = Math.max(aim - maxAngle, Math.min(aim + maxAngle, rest[2] + ankle));
  const y = paw[1] + dy + lengths[2] * cos(distal) - hipY;
  const z = paw[2] + dz - lengths[2] * sin(distal) - hipZ;
  const d = Math.max(0.001, Math.hypot(y, z));
  const bend = Math.acos(Math.max(-1, Math.min(1, (lengths[0] ** 2 + d * d - lengths[1] ** 2) / (2 * lengths[0] * d))));
  const upper = Math.atan2(z, -y) + (hind ? bend : -bend);
  const lower = Math.atan2(z - lengths[0] * sin(upper), -y - lengths[0] * cos(upper));

  const a = rest[0] - upper,
    b = rest[1] - lower,
    c = rest[2] - distal;

  rot[chain[0]] = qx(a - pitch);
  rot[chain[1]] = qx(b - a);
  rot[chain[2]] = qx(c - b);
  rot[chain[3]] = qx(toe - c);
}

function gait(name: Gait, t: number): Pose {
  const { pace, seconds, stance } = dholeGaits[name];
  const bound = name === 'gallop' || name === 'flee';
  const stalking = name === 'stalk';
  const offsets = bound ? [0, 0.1, 0.52, 0.62] : name === 'trot' ? [0, 0.5, 0.5, 0] : [0, 0.5, 0.73, 0.23];
  const wave = sin(t * tau);
  const lift = (stalking ? -0.123 : bound ? -0.119 : -0.073) + (bound ? 0.038 : 0.011) * cos(t * tau * (bound ? 1 : 2));
  const pitch = bound ? 0.15 * sin(t * tau - 0.55) : 0.018 * wave;

  const rot: Rotations = {
    pelvis: qx(pitch),
    neck: turn((stalking ? 0.69 : bound ? 0.48 : 0.43) - pitch * 0.6, name === 'circle' ? 0.31 : 0),
    head: qx(stalking ? -0.24 : -0.17),
  };

  rot.tail1 = turn(bound ? 0.62 : stalking ? 0.28 : -0.09, (name === 'circle' ? -0.32 : 0) + 0.12 * wave);
  rot.tail2 = qy(0.11 * sin(t * tau - 0.8));
  rot.tail3 = qx(0.12 * cos(t * tau - 1.1));
  rot['ear.L'] = qx(bound ? -0.46 + 0.12 * wave : 0);
  rot['ear.R'] = qx(bound ? -0.48 + 0.12 * wave : 0);

  const shoulders: number[] = [];

  for (let i = 0; i < 4; i++) {
    const p = (t + offsets[i]) % 1;
    const stride = (pace * seconds) / metres;
    const swing = Math.max(0, (p - stance) / (1 - stance));
    // Contact travels backward linearly. Recovery meets that same velocity
    // at touchdown and liftoff, accelerating through the middle of the swing.
    const overshoot = swing * (1 - swing) * (1 - 2 * swing) * Math.exp(-12 * Math.min(swing, 1 - swing));
    const dz = swing ? stride * (stance * (smooth(swing) - 0.5) - (1 - stance) * overshoot) : stride * (stance * 0.5 - p);
    const glide = i < 2 ? dz * 0.47 : 0;

    if (i < 2) shoulders.push(glide);
    const arc = sin(Math.PI * swing) ** 2;
    const dy = arc * (bound ? 0.17 : name === 'trot' ? 0.097 : stalking ? 0.038 : 0.062);
    plant(
      rot,
      i >= 2,
      i % 2 ? 'R' : 'L',
      lift,
      0,
      pitch,
      dy,
      dz,
      arc * (i >= 2 ? -0.65 : -0.38) + (i >= 2 && bound ? 0.28 * wave : 0),
      arc * 0.28,
      glide,
    );
  }

  return { rot, lift, reach: 0, shoulders };
}

export function sample(name: DholeClip, t: number): Pose {
  if (isGait(name)) return gait(name, t);

  const wave = sin(t * tau),
    breath = sin(2 * t * tau);

  let lift = -0.007,
    reach = 0,
    pitch = 0,
    yaw = 0.055 * wave,
    neck = -0.05,
    head = 0.05,
    jaw = 0.045 + 0.015 * breath,
    ears = 0.01,
    tail = -0.12,
    wag = 0.12 * wave,
    tuck = 0,
    fore = 0;

  switch (name) {
    case 'look':
      yaw = 0.92 * sin(t * tau) * (0.72 + 0.28 * cos(t * tau));
      neck = -0.12;
      break;
    case 'sniff':
      neck = 0.65 + 0.42 * (1 - cos(t * tau));
      head = 0.44 + 0.08 * sin(5 * t * tau);
      yaw = 0.37 * wave;
      lift = -0.085;
      break;
    case 'freeze':
      yaw = 0.25;
      neck = 0.07;
      head = -0.05;
      wag = 0;
      break;
    case 'alert':
      neck = -0.35;
      head = 0.04;
      yaw = 0.18 * wave;
      ears = 0.2;
      tail = 0.28;
      break;
    case 'whistle': {
      const call = sin(Math.PI * t) ** 2;
      neck = -0.12 - 0.6 * call;
      head = -0.22 * call;
      jaw = 0.08 + 0.22 * call;
      yaw = 0.07 * wave;
      break;
    }

    case 'lunge': {
      const load = sin(Math.PI * Math.min(1, t / 0.4)) ** 2;
      const spring = sin(Math.PI * Math.min(1, Math.max(0, (t - 0.31) / 0.69))) ** 2;
      lift = -0.055 - 0.09 * load - 0.021 * spring;
      reach = -0.08 * load + 0.15 * spring;
      neck = 0.28 - 0.22 * load;
      pitch = 0.12 * spring;
      jaw = 0.54 * spring;
      fore = 0.19 * spring;
      tail = 0.38;
      ears = -0.4;
      break;
    }

    case 'bite':
      jaw = 0.85 * sin(Math.PI * Math.min(1, t / 0.72)) ** 2;
      reach = 0.05 * sin(Math.PI * t) ** 2;
      neck = 0.28;
      break;
    case 'tug':
      neck = 0.46;
      head = 0.14 + 0.18 * breath;
      yaw = 0.51 * breath;
      lift = -0.084;
      reach = -0.06 - 0.046 * wave;
      jaw = 0.18;
      ears = -0.47;
      tail = 0.37;
      break;
    case 'snarl':
      lift = -0.088;
      neck = 0.35;
      head = -0.18;
      jaw = 0.37 + 0.07 * breath;
      ears = -0.61;
      break;
    case 'lie_down':
      tuck = smooth(t / 0.72);
      lift -= 0.305 * tuck;
      pitch = 0.08 * sin(Math.PI * t);
      fore = 0.23 * tuck;
      neck = -0.12 + 0.12 * tuck;
      tail = 0.96 * tuck - 0.12;
      wag = 0.27 * tuck;
      break;
    case 'groom':
      tuck = 1;
      lift = -0.335;
      fore = 0.22;
      yaw = 1.85 + 0.19 * wave;
      neck = 0.55 + 0.16 * breath;
      head = 0.44;
      jaw = 0.23 * (1 + sin(t * tau * 4));
      wag = 0.49;
      tail = 0.87;
      break;
  }

  const rot: Rotations = {
    pelvis: qx(pitch),
    neck: turn(neck, yaw * 0.57),
    head: turn(head + breath * 0.009, yaw * 0.43),
    jaw: qx(jaw),
    tail1: turn(tail, wag),
    tail2: qy(wag * 0.45),
    tail3: qy(wag * 0.22),
  };

  rot['ear.L'] = turn(ears, 0.14 + 0.24 * Math.max(0, sin(t * tau + 0.1)) ** 12);
  rot['ear.R'] = turn(ears, -0.13 - 0.25 * Math.max(0, sin(t * tau - 1.8)) ** 12);

  if (name === 'alert') {
    rot['ear.L'] = qz(0.24);
    rot['ear.R'] = qz(-0.24);
  }

  for (let i = 0; i < 4; i++) {
    const hind = i >= 2;
    const dz = hind ? 0.082 * tuck : fore;
    const dy = name === 'lunge' && !hind ? fore * 0.32 : 0;
    plant(rot, hind, i % 2 ? 'R' : 'L', lift, reach, pitch, dy, dz, hind ? 0.98 * tuck : 0.14 * tuck, 0);
  }

  return { rot, lift, reach };
}
