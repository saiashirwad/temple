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
  ivory = linear(0xe2cfb1),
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
  [-0.17, 0.431, 0.64, 0.101],
  [-0.09, 0.425, 0.638, 0.093],
  [0.02, 0.356, 0.634, 0.115],
  [0.14, 0.312, 0.664, 0.12],
  [0.22, 0.309, 0.667, 0.12],
  [0.29, 0.368, 0.663, 0.112],
  [0.34, 0.443, 0.685, 0.1],
  [0.39, 0.516, 0.728, 0.092],
  [0.431, 0.568, 0.756, 0.1],
  [0.471, 0.591, 0.775, 0.11],
  [0.502, 0.606, 0.768, 0.103],
  [0.533, 0.62, 0.731, 0.073],
  [0.552, 0.634, 0.702, 0.053],
  [0.572, 0.639, 0.698, 0.05],
  [0.589, 0.645, 0.693, 0.043],
  [0.598, 0.65, 0.681, 0.031],
  [0.606, 0.653, 0.676, 0.022],
  [0.609, 0.657, 0.666, 0.008],
  [0.61, 0.661, 0.662, 0.001],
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

export function makeCoat(coat: 'adult' | 'grizzled' | 'young') {
  const old = coat === 'grizzled';
  const young = coat === 'young';

  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    jnt: number[] = [],
    wgt: number[] = [],
    idx: number[] = [];

  const rust = linear(old ? 0xba8159 : young ? 0xca8050 : 0xc65e2b),
    saddle = linear(old ? 0x785b4b : young ? 0x945c38 : 0x834428);

  const cheek = linear(old ? 0xe2c499 : 0xdba16a);
  let seed = old ? 1297 : young ? 1747 : 331;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function vertex(p: V3, n: V3, color: V3, bones: Weights, fur = true) {
    const id = pos.length / 3;
    pos.push(...p);

    if (fur) uv.push(((p[2] + 0.76) / 1.44) * 0.89, 1 - p[1] / 0.9);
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
    const tip = plus(plus(root, scaled(along, length)), scaled(n, length * 0.21));
    const ends = scaled(side, 0.49);
    const start = vertex(delta(root, side), n, color, bones);
    vertex(plus(root, side), n, color, bones);
    vertex(delta(tip, ends), n, color, bones);
    vertex(plus(tip, ends), n, color, bones);
    // One tuft of overlapping tapered guard hairs on the right of the coat atlas.
    uv.splice(start * 2, 8, 928 / 1024, 126 / 640, 1020 / 1024, 126 / 640, 928 / 1024, 4 / 640, 1020 / 1024, 4 / 640);
    tri(start, start + 1, start + 2);
    tri(start + 1, start + 3, start + 2);
  }

  function body(t: number, a: number) {
    const [z, bottom, top, w] = profile(hide, t * (hide.length - 1));

    const cy = Math.cos(a),
      sx = Math.sin(a);

    const cheekbone = clamp((z - 0.4) * 15) * clamp((0.56 - z) * 30);
    const taper = 1 - 0.38 * cheekbone * clamp(-cy);
    const p: V3 = [w * sx * taper * (young && z < 0.4 ? 0.87 : 1), mix(bottom, top, (1 + cy) / 2), z];
    const next = profile(hide, Math.min(1, t + 0.001) * (hide.length - 1));
    const prev = profile(hide, Math.max(0, t - 0.001) * (hide.length - 1));
    const tangent: V3 = [(next[3] - prev[3]) * sx, mix(next[1] - prev[1], next[2] - prev[2], (1 + cy) / 2), next[0] - prev[0]];
    const n = unit(cross(tangent, [w * cy, (-(top - bottom) / 2) * sx, 0]));
    const dorsal = clamp((cy - 0.45) * 1.5) * (0.55 + 0.18 * Math.cos(z * 27));
    let color = blend(rust, saddle, dorsal);
    const bib = 0.44 * Math.exp(-((z - 0.33) ** 2) / 0.015);
    color = blend(color, ivory, clamp((-cy - 0.27 + bib + 0.035 * Math.sin(z * 83)) * 2.4));

    if (z > 0.395) {
      const mask = clamp((z - 0.395) * 25);
      color = blend(color, cheek, mask * clamp(1 - Math.abs(cy + 0.23) * 1.9));
      const muzzle = clamp((z - 0.527) * 25);
      color = blend(color, ivory, muzzle * clamp(0.78 - cy * 0.65));
      color = blend(color, old ? cheek : saddle, muzzle * clamp(cy + 0.25));
    }

    const mantle = Math.exp(-((z - 0.24) ** 2) / 0.023) * clamp((cy + 0.24) * 1.15);
    color = blend(color, saddle, 0.32 * mantle);
    const whiskerPad = Math.exp(-((z - 0.565) ** 2) / 0.00062 - (cy + 0.31) ** 2 / 0.46);
    color = blend(color, cheek, whiskerPad * 0.8);
    const lip = Math.exp(-((z - 0.538) ** 2) / 0.00115 - (cy + 0.73) ** 2 / 0.025);
    color = blend(color, leather, lip * 0.9);
    const eyeMask = Math.exp(-((z - 0.514) ** 2) / 0.00055 - (cy - 0.3) ** 2 / 0.072);
    const brow = Math.exp(-((z - 0.507) ** 2) / 0.00047 - (cy - 0.59) ** 2 / 0.028);
    color = blend(blend(color, saddle, eyeMask * 0.88), cheek, 0.72 * brow);
    const grain = 0.91 + 0.09 * Math.sin(185 * z + 25 * a) * Math.sin(63 * z - 12 * a);

    return { p, n, color: scaled(color, grain), bones: weights(z) };
  }

  // Separate charts at the collar. Equal ring intervals give the steep stop
  // above the muzzle its own texture area even where z changes very little.
  for (const [first, last, rows] of [[0, 11, 56], [11, hide.length - 1, 40]]) {
    surface(rows, 60, (t, a) => {
      const { p, n, color, bones } = body(mix(first, last, t) / (hide.length - 1), a);
      const id = vertex(p, n, scaled(color, 0.96 + 0.08 * rnd()), bones);
      const around = Math.acos(Math.cos(a)) / Math.PI;
      uv[id * 2] = first === 0 ? 0.012 + (p[2] + 0.431) * 1.04 : 0.015 + 0.44 * t;
      uv[id * 2 + 1] = first === 0 ? 0.01 + around * 0.46 : 0.49 + around * 0.50;

      return id;
    });
  }

  for (let i = 0; i < 4200; i++) {
    const t = rnd(),
      a = rnd() * tau;

    const { p, n, color, bones } = body(t, a);
    const ruff = Math.exp(-((p[2] - 0.394) ** 2) / 0.011);

    if (p[2] > 0.49 || (p[2] > 0.41 && n[1] > 0.36)) continue;
    const flow = unit([n[0] * 0.26, -0.25 - ruff * 0.7, -0.85]);
    tuft(
      p,
      n,
      flow,
      (0.008 + 0.012 * rnd()) * (1 + ruff * 1.1) * (young ? 0.83 : 1),
      0.0017 + rnd() * 0.0035,
      scaled(color, 0.7 + 0.84 * rnd()),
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
      [-0.032, 0.048],
      [-0.024, 0.065],
      [-0.003, 0.072],
      [0.018, 0.066],
      [0.036, 0.046],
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
      [0.67, 0.006, blend(cheek, ivory, 0.64)],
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
          sign * (0.069 + (x + 0.46 * y - notch) * scale),
          0.75 + (y - notch) * scale,
          0.455 + depth - 0.28 * y - 0.42 * x,
        ];

        const id = vertex(p, unit([sign * x * 8, y * 6, j < 2 ? -1 : 1]), color, rigid(bone));
        // Each side of the pinna unfolds around its own centre and carries short radial hairs.
        uv[id * 2] = (973 + x * scale * 920) / 1024;
        uv[id * 2 + 1] = (283 - y * scale * 1560) / 640;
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
    const eyeT = 15.03,
      eyeAngle = 0.97;

    surface(12, 40, (r, theta) => {
      const u = r * Math.cos(theta),
        v = r * Math.sin(theta);

      const t = (eyeT + u * 0.7) / (hide.length - 1);
      const a = sign * (eyeAngle - 0.19 * v * (1 - 0.55 * Math.abs(u)) - 0.11 * u);
      const { p, n } = body(t, a);
      const lid = clamp((r - 0.82) * 5);
      const relief = 0.0009 + 0.003 * (1 - r * r) + 0.0017 * lid * (v + 0.9);
      const pupil = Math.exp(-((u + 0.02) ** 2) / 0.064 - (v - 0.07) ** 2 / 0.18);
      const id = vertex(plus(p, scaled(n, relief)), n, scaled(ivory, 0.42 - 0.37 * pupil), rigid('head'), false);
      // The oblique eyelid has its own oval island. The medial corner points
      // toward the nose on both sides of the skull.
      uv[id * 2] = (972 - 42 * u) / 1024;
      uv[id * 2 + 1] = (587 - 26 * v + 12 * u) / 640;

      return id;
    });
  }

  // The nose widens at the upper alae and narrows at the philtrum. Set the
  // nostrils into its front surface so they keep their shape from the side.
  surface(32, 64, (t, a) => {
    const latitude = t * Math.PI;
    const y = Math.cos(latitude), ring = Math.sin(latitude);
    const x = ring * Math.sin(a), z = ring * Math.cos(a);
    const wing = 1 + 0.25 * y;
    const nostril = z > 0 ? Math.exp(-((Math.abs(x) - 0.59) ** 2) / 0.054 - (y + 0.56 - 0.44 * Math.abs(x)) ** 2 / 0.021) : 0;
    const p: V3 = [0.031 * x * wing, 0.674 + 0.021 * y, 0.592 + 0.023 * z - 0.005 * nostril];
    const n = unit([x / 0.034, y / 0.021, z / 0.023]);
    const id = vertex(p, n, scaled(ivory, 0.31 - 0.29 * nostril), rigid('head'), false);
    uv[id * 2] = (971 + 43 * x) / 1024;
    uv[id * 2 + 1] = (484 - 40 * y) / 640;

    return id;
  });

  // The mandible is deepest at its hinge. A dark lip borders the furred chin.
  const jaw: Profile[] = [
    [0.477, 0.615, 0.655, 0.042], [0.509, 0.613, 0.653, 0.05],
    [0.545, 0.623, 0.654, 0.043], [0.574, 0.63, 0.651, 0.036],
    [0.591, 0.638, 0.65, 0.025], [0.597, 0.643, 0.648, 0.008],
  ];

  surface(24, 28, (t, a) => {
    const [z, low, high, w] = profile(jaw, t * (jaw.length - 1));
    const c = Math.cos(a), x = Math.sin(a);
    const color = blend(blend(saddle, cheek, 0.32), leather, clamp((c + 0.32) * 2.8));
    const p: V3 = [w * x, mix(low, high, (1 + c) / 2), z];

    return vertex(p, unit([x, c * 2, 0.18]), color, rigid('jaw'));
  });

  oval([0, 0.648, 0.549], [0.032, 0.006, 0.038], 'jaw', linear(0x92595a));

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
        const inside = clamp(-Math.sin(a) * Math.sign(hip[0]));
        const upper = blend(rust, ivory, inside * 0.81);
        const color = blend(upper, saddle, clamp((0.27 - center[1]) * 4.5));

        return vertex(plus(center, [w * Math.sin(a), 0, h * Math.cos(a)]), n, color, bones);
      });

      for (let i = 0; i < 160; i++) {
        const j = 1 + Math.floor(rnd() * 6);
        const [a, w, h, bones] = sections[j];
        const [b, nextW, nextH] = sections[j + 1];
        const t = rnd(), angle = Math.PI + (rnd() - 0.5) * 2.5;
        const n: V3 = [Math.sin(angle), 0, Math.cos(angle)];
        const root = plus(blend(a, b, t), [mix(w, nextW, t) * n[0], 0, mix(h, nextH, t) * n[2]]);
        tuft(root, n, [0, -1, -0.22], 0.012 + rnd() * 0.017, 0.003, blend(rust, saddle, j / 7), bones);
      }

      oval(plus(paw, [0, -0.003, 0.012]), [0.028, 0.02, 0.038], chain[3], saddle);

      for (let i = -1; i <= 1; i++)
        oval(
          plus(paw, [i * 0.016, -0.01, 0.038 - Math.abs(i) * 0.007]),
          [0.012, 0.014, 0.022],
          chain[3],
          blend(saddle, leather, 0.25),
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
      0.031 + 0.047 * rnd(),
      0.003 + 0.006 * rnd(),
      scaled(color, 0.6 + rnd() * 0.9),
      bones,
    );
  }

  return { pos, uv, nor, col, jnt, wgt, idx };
}
