// Loft the ribcage, neck and skull as one continuous hide. Profiles give the
// dorsal and ventral contours separately, so the tucked loin stays narrow.
import { at, index, type V3 } from './dhole-rig.ts';

type Weights = [string, number][];

type Profile = [z: number, bottom: number, top: number, width: number];

const tau = Math.PI * 2;

const linear = (rgb: number): V3 => {
  const channel = (n: number) => (((rgb >> n) & 255) / 255) ** 2.2;

  return [channel(16), channel(8), channel(0)];
};

const soot = linear(0x292321),
  ivory = linear(0xc7ad8a),
  leather = linear(0x302925);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const blend = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const scaled = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const delta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3) => scaled(v, 1 / (Math.hypot(...v) || 1));
const rigid = (name: string): Weights => [[name, 1]];

const hide: Profile[] = [
  [-0.431, 0.48, 0.51, 0.012],
  [-0.41, 0.425, 0.572, 0.068],
  [-0.35, 0.395, 0.636, 0.104],
  [-0.27, 0.395, 0.65, 0.117],
  [-0.17, 0.411, 0.632, 0.105],
  [-0.09, 0.402, 0.626, 0.1],
  [0.02, 0.356, 0.634, 0.115],
  [0.14, 0.334, 0.654, 0.129],
  [0.22, 0.337, 0.656, 0.125],
  [0.29, 0.368, 0.663, 0.112],
  [0.34, 0.443, 0.685, 0.1],
  [0.39, 0.516, 0.728, 0.092],
  [0.431, 0.583, 0.756, 0.087],
  [0.471, 0.608, 0.767, 0.092],
  [0.502, 0.622, 0.758, 0.088],
  [0.533, 0.628, 0.723, 0.072],
  [0.552, 0.634, 0.699, 0.048],
  [0.585, 0.645, 0.691, 0.041],
  [0.605, 0.65, 0.687, 0.033],
  [0.614, 0.655, 0.679, 0.027],
];

function profile(list: Profile[], t: number): Profile {
  const j = Math.min(list.length - 2, Math.floor(t));
  const u = t - j;

  const a = list[Math.max(0, j - 1)],
    b = list[j],
    c = list[j + 1],
    d = list[Math.min(list.length - 1, j + 2)];

  // SAFETY: Elementwise interpolation preserves the four profile coordinates.
  return b.map(
    (v, i) => mix(v, c[i], u) + 0.5 * u * (1 - u) * ((1 - u) * (2 * v - a[i] - c[i]) + u * (b[i] + d[i] - 2 * c[i]) * -1),
  ) as Profile;
}

function weights(z: number): Weights {
  const anchors = [
    [-0.27, 'pelvis'],
    [-0.04, 'spine'],
    [0.205, 'chest'],
    [0.356, 'neck'],
    [0.445, 'head'],
  ] as const;

  for (let i = 1; i < anchors.length; i++) {
    const [b, next] = anchors[i];
    const [a, prev] = anchors[i - 1];

    if (z <= b) {
      const t = clamp((z - a) / (b - a));

      return [
        [prev, 1 - t],
        [next, t],
      ];
    }
  }

  return rigid('head');
}

export function makeCoat(old: boolean) {
  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    jnt: number[] = [],
    wgt: number[] = [],
    idx: number[] = [];

  const rust = linear(old ? 0xb78155 : 0x9f502b),
    saddle = linear(old ? 0x926344 : 0x713c29);

  const cheek = linear(old ? 0xd3ad84 : 0xb9814d);
  let seed = old ? 1297 : 331;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function vertex(p: V3, n: V3, color: V3, bones: Weights, fur = true) {
    const id = pos.length / 3;
    pos.push(...p);

    if (fur) uv.push((p[2] + 0.76) / 1.44, 1 - p[1] / 0.9);
    else uv.push(0.004, 0.005);
    nor.push(...n);
    // The opaque skin uses vertex alpha for the dry-fur versus wet-leather finish.
    col.push(...color.map((v) => Math.round(255 * clamp(v))), fur ? 255 : 96);

    for (let i = 0; i < 4; i++) {
      jnt.push(index.get(bones[i]?.[0] ?? 'root')!);
      wgt.push(bones[i]?.[1] ?? 0);
    }

    return id;
  }

  // Wind triangles to match the painted normal even on mirrored limbs and ears.
  function tri(a: number, b: number, c: number) {
    const point = (id: number): V3 => [pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]];
    const n = cross(delta(point(b), point(a)), delta(point(c), point(a)));

    if (n[0] * nor[a * 3] + n[1] * nor[a * 3 + 1] + n[2] * nor[a * 3 + 2] < 0) idx.push(a, c, b);
    else idx.push(a, b, c);
  }

  function surface(rows: number, sectors: number, sample: (t: number, angle: number) => number) {
    const start = pos.length / 3;

    for (let j = 0; j <= rows; j++) for (let i = 0; i <= sectors; i++) sample(j / rows, (i * tau) / sectors);

    for (let j = 0; j < rows; j++)
      for (let i = 0; i < sectors; i++) {
        const a = start + j * (sectors + 1) + i,
          b = a + 1;

        tri(a, b, a + sectors + 1);
        tri(b, b + sectors + 1, a + sectors + 1);
      }
  }

  function oval(c: V3, radius: V3, bone: string, color: V3, yaw = 0, tilt = 0) {
    const orient = ([x, y, z]: V3): V3 => {
      const u = x * Math.cos(tilt) - y * Math.sin(tilt);

      return [
        u * Math.cos(yaw) + z * Math.sin(yaw),
        x * Math.sin(tilt) + y * Math.cos(tilt),
        z * Math.cos(yaw) - u * Math.sin(yaw),
      ];
    };

    surface(8, 16, (t, a) => {
      const v: V3 = [Math.sin(t * Math.PI) * Math.sin(a), Math.cos(t * Math.PI), Math.sin(t * Math.PI) * Math.cos(a)];
      const offset = orient([v[0] * radius[0], v[1] * radius[1], v[2] * radius[2]]);
      const n = orient(unit([v[0] / radius[0], v[1] / radius[1], v[2] / radius[2]]));

      return vertex(plus(c, offset), n, color, rigid(bone), bone !== 'head' && bone !== 'jaw');
    });
  }

  function tuft(p: V3, n: V3, flow: V3, length: number, width: number, color: V3, bones: Weights) {
    const side = scaled(unit(cross(n, flow)), width);
    const root = plus(p, scaled(n, 0.0008));
    const along = unit(delta(flow, scaled(n, flow[0] * n[0] + flow[1] * n[1] + flow[2] * n[2])));
    const tip = plus(plus(root, scaled(along, length)), scaled(n, length * 0.16));
    tri(
      vertex(delta(root, side), n, color, bones),
      vertex(plus(root, side), n, color, bones),
      vertex(tip, n, scaled(color, 0.86), bones),
    );
  }

  function body(t: number, a: number) {
    const [z, bottom, top, w] = profile(hide, t * (hide.length - 1));

    const cy = Math.cos(a),
      sx = Math.sin(a);

    const p: V3 = [w * sx, mix(bottom, top, (1 + cy) / 2), z];
    const next = profile(hide, Math.min(1, t + 0.001) * (hide.length - 1));
    const prev = profile(hide, Math.max(0, t - 0.001) * (hide.length - 1));
    const tangent: V3 = [(next[3] - prev[3]) * sx, mix(next[1] - prev[1], next[2] - prev[2], (1 + cy) / 2), next[0] - prev[0]];
    const n = unit(cross(tangent, [w * cy, (-(top - bottom) / 2) * sx, 0]));
    const dorsal = clamp((cy - 0.45) * 1.5) * (0.55 + 0.18 * Math.cos(z * 27));
    let color = blend(rust, saddle, dorsal);
    const bib = 0.23 * Math.exp(-((z - 0.33) ** 2) / 0.015);
    color = blend(color, ivory, clamp((-cy - 0.4 + bib + 0.035 * Math.sin(z * 83)) * 2.4));

    if (z > 0.395) {
      const mask = clamp((z - 0.395) * 18);
      color = blend(color, cheek, mask * clamp(1 - Math.abs(cy + 0.21) * 1.65));
      color = blend(color, old ? ivory : saddle, clamp((z - 0.545) * 19) * clamp(cy + 0.5));
    }

    const eyeMask = Math.exp(-((z - 0.514) ** 2) / 0.00055 - (cy - 0.3) ** 2 / 0.072);
    const brow = Math.exp(-((z - 0.507) ** 2) / 0.00047 - (cy - 0.59) ** 2 / 0.028);
    color = blend(blend(color, saddle, eyeMask * 0.88), cheek, 0.72 * brow);
    const grain = 0.91 + 0.09 * Math.sin(185 * z + 25 * a) * Math.sin(63 * z - 12 * a);

    return { p, n, color: scaled(color, grain), bones: weights(z) };
  }

  surface(84, 60, (t, a) => {
    const { p, n, color, bones } = body(t, a);

    const id = vertex(p, n, scaled(color, 0.94 + 0.12 * rnd()), bones);
    uv[id * 2] = (p[2] + 0.76) / 1.44;
    uv[id * 2 + 1] = a / tau;

    return id;
  });

  for (let i = 0; i < 4200; i++) {
    const t = rnd(),
      a = rnd() * tau;

    const { p, n, color, bones } = body(t, a);
    const ruff = Math.exp(-((p[2] - 0.37) ** 2) / 0.008);
    const flow = unit([n[0] * 0.26, -0.25 - ruff * 0.7, -0.85]);
    tuft(
      p,
      n,
      flow,
      (0.005 + 0.009 * rnd()) * (1 + ruff * 0.85),
      0.0007 + rnd() * 0.0016,
      scaled(color, 0.48 + 1.15 * rnd()),
      bones,
    );
  }

  // A cupped pinna, with a fleshy rim, dark concha and pale inner fringe.
  for (const [s, sign] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const bone = 'ear.' + s;

    const outline = [
      [-0.041, -0.029],
      [-0.04, 0.009],
      [-0.026, 0.064],
      [-0.013, 0.091],
      [0.001, 0.096],
      [0.016, 0.085],
      [0.035, 0.054],
      [0.044, 0.021],
      [0.041, -0.01],
      [0.026, -0.029],
      [0, -0.036],
    ];

    const rings = [
      [0.001, -0.021, rust],
      [0.72, -0.013, saddle],
      [1, 0.006, rust],
      [0.86, 0.013, cheek],
      [0.67, 0.006, cheek],
      [0.42, -0.001, saddle],
      [0.001, -0.008, leather],
    ] as const;

    const start = pos.length / 3;

    for (let j = 0; j < rings.length; j++) {
      const [scale, depth, color] = rings[j];

      for (let i = 0; i < outline.length; i++) {
        const [x, y] = outline[i];
        const notch = old && s === 'L' && i === 6 ? 0.017 : 0;

        const p: V3 = [
          sign * (0.064 + (x + 0.24 * y - notch) * scale),
          0.758 + (y - notch) * scale,
          0.455 + depth - 0.17 * y - 0.24 * x,
        ];

        vertex(p, unit([sign * x * 8, y * 6, j < 2 ? -1 : 1]), color, rigid(bone));
      }
    }

    // Both sides of the cup meet at the outer rim.
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < outline.length; i++) {
        const b = start + j * outline.length + i,
          c = start + j * outline.length + ((i + 1) % outline.length);

        tri(b - outline.length, c - outline.length, b);
        tri(c - outline.length, c, b);
      }

    // Paint the wet eye into a shallow socket that follows the skull. The
    // upper lid overlaps the iris and both corners taper into the dark mask.
    const eyeT = 14.65,
      eyeAngle = 1.29;

    surface(12, 40, (r, theta) => {
      const u = r * Math.cos(theta),
        v = r * Math.sin(theta);

      const t = (eyeT + u * 0.68) / (hide.length - 1);
      const a = sign * (eyeAngle - 0.168 * v * (1 - 0.55 * Math.abs(u)) - 0.11 * u);
      const { p, n, color: coatColor } = body(t, a);
      const iris = Math.hypot(u * 1.75, v * 0.87);
      const pupil = Math.hypot(u * 3.3, v * 1.58);
      let paint = soot;

      if (iris < 1 && r < 0.77) paint = blend(linear(0x96652c), linear(0x4e3823), clamp(v + 0.15));

      if (pupil < 1) paint = linear(0x171416);

      if (Math.hypot(u + 0.16, v - 0.23) < 0.128) paint = linear(0xd5c6af);
      const lid = clamp((r - 0.79) * 5);
      const relief = 0.0009 + 0.0036 * (1 - r * r) + 0.0022 * lid * (v + 0.9);

      return vertex(plus(p, scaled(n, relief)), n, blend(paint, coatColor, lid), rigid('head'), false);
    });

    for (let i = 0; i < 210; i++) {
      const u = rnd() * 2 - 1,
        v = rnd();

      const x = u * 0.03 * (1 - 0.4 * v),
        y = 0.073 * v - 0.004;

      const p: V3 = [sign * (0.064 + x + 0.24 * y), 0.758 + y, 0.462 - 0.17 * y - 0.24 * x];
      const n: V3 = [sign * 0.22, 0.07, 0.97];
      tuft(p, n, unit([-sign * u * 0.8, -0.31, 0.19]), 0.005 + 0.008 * rnd(), 0.0008, blend(cheek, ivory, rnd()), rigid(bone));
    }
  }

  oval([0, 0.669, 0.609], [0.03, 0.018, 0.014], 'head', leather);

  for (const s of [-1, 1]) oval([s * 0.016, 0.671, 0.621], [0.008, 0.004, 0.003], 'head', linear(0x0c0a0a), s * 0.35);
  oval([0, 0.642, 0.548], [0.037, 0.011, 0.053], 'jaw', ivory);
  oval([0, 0.65, 0.56], [0.04, 0.008, 0.049], 'jaw', leather);
  oval([0, 0.65, 0.555], [0.031, 0.009, 0.043], 'jaw', linear(0xbd827d));

  // Elliptical sections on each side of the leg define the triceps, carpus,
  // muscular haunch, angular hock and narrow metatarsus.
  for (const s of ['L', 'R']) {
    for (const hind of [false, true]) {
      const chain = (hind ? ['thigh', 'knee', 'hock', 'hpaw'] : ['shoulder', 'elbow', 'wrist', 'fpaw']).map((n) => n + '.' + s);
      const [hip, knee, hock, paw] = chain.map(at);
      const origin = plus(hip, [s === 'L' ? -0.015 : 0.015, 0.086, 0]);

      const sections: [V3, number, number, Weights][] = [
        [origin, 0.012, 0.015, rigid(hind ? 'pelvis' : 'chest')],
        [
          blend(hip, knee, 0.16),
          hind ? 0.062 : 0.043,
          hind ? 0.091 : 0.056,
          [
            [chain[0], 0.72],
            [hind ? 'pelvis' : 'chest', 0.28],
          ],
        ],
        [blend(hip, knee, 0.62), hind ? 0.047 : 0.034, hind ? 0.066 : 0.045, rigid(chain[0])],
        [
          knee,
          0.033,
          hind ? 0.045 : 0.037,
          [
            [chain[0], 0.5],
            [chain[1], 0.5],
          ],
        ],
        [blend(knee, hock, 0.33), hind ? 0.032 : 0.026, hind ? 0.049 : 0.03, rigid(chain[1])],
        [blend(knee, hock, 0.83), 0.018, 0.019, rigid(chain[1])],
        [
          hock,
          0.021,
          hind ? 0.029 : 0.023,
          [
            [chain[1], 0.5],
            [chain[2], 0.5],
          ],
        ],
        [blend(hock, paw, 0.74), 0.016, 0.018, rigid(chain[2])],
        [paw, 0.021, 0.023, rigid(chain[3])],
      ];

      surface(sections.length - 1, 22, (t, a) => {
        const [center, w, h, bones] = sections[Math.round(t * (sections.length - 1))];
        const j = Math.round(t * (sections.length - 1));

        const prev = sections[Math.max(0, j - 1)],
          next = sections[Math.min(sections.length - 1, j + 1)];

        const dy = next[0][1] - prev[0][1] || -0.001;

        const slope =
          ((next[0][2] - prev[0][2]) * Math.cos(a) +
            (next[1] - prev[1]) * Math.sin(a) ** 2 +
            (next[2] - prev[2]) * Math.cos(a) ** 2) /
          dy;

        const n: V3 = unit([Math.sin(a), -slope, Math.cos(a)]);
        const color = blend(rust, cheek, clamp((0.37 - center[1]) * 3.1 + 0.16));

        return vertex(plus(center, [w * Math.sin(a), 0, h * Math.cos(a)]), n, color, bones);
      });
      oval(plus(paw, [0, -0.003, 0.012]), [0.028, 0.02, 0.038], chain[3], cheek);

      for (let i = -1; i <= 1; i++)
        oval(
          plus(paw, [i * 0.016, -0.01, 0.038 - Math.abs(i) * 0.007]),
          [0.012, 0.014, 0.022],
          chain[3],
          blend(cheek, saddle, 0.25),
        );
    }
  }

  const plume: Profile[] = [
    [-0.397, 0.491, 0.591, 0.035],
    [-0.453, 0.454, 0.557, 0.043],
    [-0.51, 0.382, 0.516, 0.058],
    [-0.555, 0.3, 0.45, 0.066],
    [-0.6, 0.226, 0.373, 0.064],
    [-0.642, 0.192, 0.298, 0.053],
    [-0.69, 0.177, 0.236, 0.032],
    [-0.725, 0.18, 0.194, 0.008],
  ];

  const tail = (t: number, a: number) => {
    const [z, low, high, w] = profile(plume, t * (plume.length - 1));
    const n: V3 = unit([Math.sin(a), Math.cos(a), -Math.cos(a) * 0.72]);
    const p: V3 = [w * Math.sin(a), mix(low, high, (1 + Math.cos(a)) / 2), z];
    const level = Math.min(2, Math.floor(t * 3));
    const f = t * 3 - level;

    const bones: Weights = [
      ['tail' + (level + 1), 1 - f],
      ['tail' + (level + 2), f],
    ];

    const color = blend(saddle, soot, clamp((t - 0.07) * 3.2));

    return { p, n, bones, color };
  };

  surface(32, 32, (t, a) => {
    const { p, n, color, bones } = tail(t, a);

    return vertex(p, n, color, bones);
  });

  for (let i = 0; i < 1050; i++) {
    const { p, n, bones, color } = tail(rnd(), rnd() * tau);
    tuft(
      p,
      n,
      unit([n[0] * 0.25, -0.42, -0.8]),
      0.013 + 0.026 * rnd(),
      0.0015 + 0.002 * rnd(),
      scaled(color, 0.6 + rnd() * 0.9),
      bones,
    );
  }

  return { pos, uv, nor, col, jnt, wgt, idx };
}
