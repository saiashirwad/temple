import type { Document, Primitive } from '@gltf-transform/core';
import type { Outfit } from '../../src/content/outfits.ts';
import { add, attach, Geo, lerp3, mul, norm, smooth, sub, type Body, type V3 } from './garments.ts';

type TailorPoint = {
  pos: V3;
  normal: V3;
  weights: [string, number][];
};

/** Fair the scanned shirt and trouser bulk before using the shoulders as a
 * tailoring block. Weld positions for the relaxation across texture seams. */
export function fitBody(body: Body, idx: Uint8Array | Uint16Array | Uint32Array) {
  const p = body.torso;
  const welded = new Map<string, number>();
  const groups: number[] = [];
  const neighbours: Set<number>[] = [];
  const points: V3[] = [];

  for (let i = 0; i < p.length; i += 3) {
    const v: V3 = [p[i]!, p[i + 1]!, p[i + 2]!];
    const key = v.map(x => Math.round(x * 100000)).join(',');
    let group = welded.get(key);

    if (group === undefined) {
      group = points.length;
      welded.set(key, group);
      points.push(v);
      neighbours.push(new Set());
    }

    groups.push(group);
  }

  for (let i = 0; i < idx.length; i += 3) for (let j = 0; j < 3; j++) {
    const a = groups[idx[i + j]!]!, b = groups[idx[i + (j + 1) % 3]!]!;
    neighbours[a]!.add(b);
    neighbours[b]!.add(a);
  }

  const pelvis = body.joint('Bip01 Pelvis');
  const wrist = body.joint('Bip01 L Hand');
  const neckZ = body.joint('Bip01 Neck')[2];
  let current = points;

  for (let pass = 0; pass < 7; pass++) current = current.map((v, i) => {
    const neckSeam = (1 - smooth(0.075, 0.13, Math.abs(v[0]))) * smooth(neckZ - 0.12, neckZ - 0.035, v[2]);
    const hand = smooth(wrist[0] - 0.07, wrist[0], Math.abs(v[0]));
    const mix = (1 - neckSeam) * (1 - hand) * smooth(pelvis[2] - 0.07, pelvis[2] + 0.1, v[2]);

    if (!mix || !neighbours[i]!.size) return v;
    let sum: V3 = [0, 0, 0];

    for (const n of neighbours[i]!) sum = add(sum, current[n]!);

    return lerp3(v, mul(sum, 1 / neighbours[i]!.size), 0.36 * mix);
  });

  for (const [i, group] of groups.entries()) p.set(current[group]!, i * 3);
}

/** Replace the scanned collar and its open lapels. The shoulder-side boundary
 * keeps its exact weights. The inner ring meets the photographed head at its
 * own neck seam, including the low point at the front of the throat. */
export function neckPanel(doc: Document, body: Body, prim: Primitive, head: Primitive, jointNames: string[]) {
  const g = new Geo(body.jointIndex);
  const positions = body.torso;
  const clav = body.joint('Bip01 L Clavicle');
  const neck = body.joint('Bip01 Neck');

  const read = (p: Primitive, v: number): TailorPoint => {
    const weights = p.getAttribute('WEIGHTS_0')!.getElement(v, []);
    const bones = p.getAttribute('JOINTS_0')!.getElement(v, []);

    return { pos: p.getAttribute('POSITION')!.getElement<V3>(v, [0, 0, 0]), normal: p.getAttribute('NORMAL')!.getElement<V3>(v, [0, 0, 0]),
      weights: weights.map((w, k) => [jointNames[bones[k]!]!, w]) };
  };

  const key = (v: number[]) => v.map(x => Math.round(x * 100000)).join(',');

  const angle = (p: V3) => Math.atan2(p[1] - neck[1], p[0]);

  // At import the head and body share this exact seam, even when the scan has hair cards or teeth with open edges.
  const seamKeys = new Set<string>();

  for (let i = 0; i < body.points.length - body.head.length; i += 3)
    seamKeys.add([body.points[i], body.points[i + 1], body.points[i + 2]].map(x => Math.round(x! * 10000)).join(','));
  const headPositions = head.getAttribute('POSITION')!;
  const neckVerts: TailorPoint[] = [];

  for (let i = 0; i < headPositions.getCount(); i++) {
    const point = read(head, i);

    if (seamKeys.has(point.pos.map(x => Math.round(x * 10000)).join(','))) neckVerts.push(point);
  }

  neckVerts.sort((a, b) => angle(a.pos) - angle(b.pos));

  if (neckVerts.length < 5) return prim;
  const collar = body.joint('Bip01 L UpperArm')[0] * 0.94;

  const inset = (v: number) => {
    const x = positions[v * 3]!, y = positions[v * 3 + 1]! - neck[1], z = positions[v * 3 + 2]!;

    return z - (clav[2] - 0.175 + 0.23 * (Math.abs(x) / collar) ** 3 + 0.038 * smooth(-0.04, 0.04, y));
  };

  const uv = prim.getAttribute('TEXCOORD_0')!;

  for (let i = 0; i < positions.length / 3; i++) {
    const v = read(prim, i);
    g.vertex(v.pos, v.normal, uv.getElement<[number, number]>(i, [0, 0]), v.weights);
  }

  const keys = Array.from({ length: positions.length / 3 }, (_, i) => key(g.pos.slice(i * 3, i * 3 + 3)));
  const removed = new Set<string>(), kept = new Map<string, [number, number]>();
  const indices = prim.getIndices()!;

  for (let i = 0; i < indices.getCount(); i += 3) {
    const tri = [indices.getScalar(i), indices.getScalar(i + 1), indices.getScalar(i + 2)];
    const cut = tri.reduce((sum, v) => sum + inset(v), 0) > 0;

    if (!cut) g.idx.push(...tri);

    for (let j = 0; j < 3; j++) {
      const a = tri[j]!, b = tri[(j + 1) % 3]!;
      const edge = keys[a]! < keys[b]! ? keys[a] + '/' + keys[b] : keys[b] + '/' + keys[a];

      if (cut) removed.add(edge);
      else kept.set(edge, [a, b]);
    }
  }

  const rings = new Map<string, number[]>();

  function spoke(index: number) {
    const v = read(prim, index);
    const id = key(v.pos);
    const cached = rings.get(id);

    if (cached) return cached;
    const a = angle(v.pos);
    const next = neckVerts.findIndex(n => angle(n.pos) > a);
    const hi = next < 0 ? 0 : next, lo = (hi + neckVerts.length - 1) % neckVerts.length;
    const l = neckVerts[lo]!, r = neckVerts[hi]!;
    const arc = (rad: number) => (rad + 2 * Math.PI) % (2 * Math.PI);
    const u = arc(a - angle(l.pos)) / Math.max(0.00001, arc(angle(r.pos) - angle(l.pos)));
    const end = lerp3(l.pos, r.pos, u);
    const ids = [g.vertex(v.pos, v.normal, [0.002, 0.002], v.weights)];

    for (let j = 1; j <= 7; j++) {
      const t = j / 7;
      const p = lerp3(v.pos, end, t);
      p[2] -= 0.011 * Math.sin(t * Math.PI);
      // The last ring sits just inside the neck for a continuous join when it turns.
      p[0] *= 1 - 0.05 * t ** 6;
      p[1] += (neck[1] - p[1]) * 0.05 * t ** 6;
      p[2] += 0.006 * t ** 6;
      const weights = new Map<string, number>();

      for (const [w, gain] of [[v.weights, 1 - t], [l.weights, t * (1 - u)], [r.weights, t * u]] as const)
        for (const [bone, value] of w) weights.set(bone, (weights.get(bone) ?? 0) + gain * value);
      ids.push(g.vertex(p, norm(lerp3(v.normal, l.normal, t)), [0.002, 0.002], [...weights]));
    }

    rings.set(id, ids);

    return ids;
  }

  for (const edge of removed) {
    const pair = kept.get(edge);

    if (!pair) continue;
    const [a, b] = pair;
    const aa = spoke(a), bb = spoke(b);

    for (let i = 1; i < aa.length; i++) g.quad(bb[i - 1]!, aa[i - 1]!, aa[i]!, bb[i]!);
  }

  return attach(doc, g, prim.getMaterial()!, true);
}

/** Join the actual deltoid and wrist boundaries with a continuous arm. A
 * scanned short sleeve often ends in a separate tube above the scanned elbow. */
export function armPanels(doc: Document, body: Body, prim: Primitive, jointNames: string[]) {
  const g = new Geo(body.jointIndex);
  const pos = prim.getAttribute('POSITION')!, uv = prim.getAttribute('TEXCOORD_0')!;
  const nrm = prim.getAttribute('NORMAL')!, js = prim.getAttribute('JOINTS_0')!, ws = prim.getAttribute('WEIGHTS_0')!;
  const p = (i: number) => pos.getElement<V3>(i, [0, 0, 0]);
  const key = (i: number) => p(i).map(x => Math.round(x * 100000)).join(',');
  const shoulder = body.joint('Bip01 L UpperArm')[0], wrist = body.joint('Bip01 L Hand')[0];
  const low = shoulder + 0.047, high = wrist - 0.04;
  const pelvis = body.joint('Bip01 Pelvis')[2];
  const cut = new Set<string>(), kept = new Map<string, [number, number]>();
  const idx = prim.getIndices()!;
  const keys = Array.from({ length: pos.getCount() }, (_, i) => key(i));

  for (let i = 0; i < pos.getCount(); i++) {
    const bones = js.getElement(i, [0, 0, 0, 0]);
    const weights = ws.getElement(i, [0, 0, 0, 0]);
    g.vertex(p(i), nrm.getElement(i, [0, 0, 0]), uv.getElement(i, [0, 0]), weights.map((w,k) => [jointNames[bones[k]!]!, w]));
  }

  for (let i = 0; i < idx.getCount(); i += 3) {
    const tri = [idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2)];
    const x = Math.abs(tri.reduce((sum, v) => sum + p(v)[0], 0) / 3);
    const remove = x > low && x < high && tri.every(v => p(v)[2] > pelvis);

    if (!remove) g.idx.push(...tri);

    for (let j = 0; j < 3; j++) {
      const a = tri[j]!, b = tri[(j + 1) % 3]!;
      const id = keys[a]! < keys[b]! ? keys[a] + '/' + keys[b] : keys[b] + '/' + keys[a];

      if (remove) cut.add(id);
      else kept.set(id, [a, b]);
    }
  }

  const vertices = new Map<string, number>();
  const links = new Map<string, string[]>();

  for (const id of cut) {
    const edge = kept.get(id);

    if (!edge) continue;

    for (let j = 0; j < 2; j++) {
      const v = edge[j]!, k = keys[v]!;
      vertices.set(k, v);
      const list = links.get(k) ?? [];
      list.push(keys[edge[1 - j]!]!);
      links.set(k, list);
    }
  }

  for (const side of ['L', 'R']) {
    const name = (bone: string) => 'Bip01 ' + side + ' ' + bone;
    const a = body.joint(name('UpperArm')), b = body.joint(name('Forearm')), c = body.joint(name('Hand'));
    const sign = side === 'L' ? 1 : -1;
    const mid = (low + high) / 2;

    type Ring = { angle: number; id: number }[];

    // Follow the original mesh edges around each opening. A jagged shoulder
    // seam can double back in angle when projected onto the arm's cross-section.
    const seam = (outer: boolean): Ring => {
      let first = '', back = -Infinity;

      for (const [k, v] of vertices) {
        const at = p(v);

        if (at[0] * sign > 0 && (Math.abs(at[0]) > mid) === outer && at[1] > back) {
          first = k;
          back = at[1];
        }
      }

      const loop: number[] = [];
      const seen = new Set<string>();
      let key = first;

      while (key && !seen.has(key)) {
        seen.add(key);
        loop.push(vertices.get(key)!);
        key = links.get(key)!.find(n => !seen.has(n)) ?? '';
      }

      const area = loop.reduce((sum, v, i) => {
        const x = p(v), y = p(loop[(i + 1) % loop.length]!);

        return sum + x[1] * y[2] - y[1] * x[2];
      }, 0);

      if (area < 0) loop.splice(1, loop.length - 1, ...loop.slice(1).reverse());
      const distances = loop.map((v, i) => Math.hypot(...sub(p(v), p(loop[(i + 1) % loop.length]!))));
      const length = distances.reduce((sum, d) => sum + d, 0);
      let angle = 0;

      return loop.map((id, i) => {
        const vertex = { id, angle };
        angle += 2 * Math.PI * distances[i]! / length;

        return vertex;
      });
    };

    function join(from: Ring, to: Ring) {
      let i = 0, j = 0;

      while (i < from.length || j < to.length) {
        const f = from[i % from.length]!.id, t = to[j % to.length]!.id;
        let next: number;

        if (j === to.length || (i < from.length && (from[(i + 1) % from.length]!.angle + (i + 1 === from.length ? 2 * Math.PI : 0)) <
          (to[(j + 1) % to.length]!.angle + (j + 1 === to.length ? 2 * Math.PI : 0)))) next = from[++i % from.length]!.id;
        else next = to[++j % to.length]!.id;

        if (sign > 0) g.idx.push(f, next, t);
        else g.idx.push(f, t, next);
      }
    }

    let prev = seam(false);
    const end = seam(true);

    if (prev.length < 3 || end.length < 3) throw new Error('Missing ' + side + ' arm seam');
    const startX = Math.max(...prev.map(v => sign * p(v.id)[0]));
    const endX = Math.min(...end.map(v => sign * p(v.id)[0]));

    for (let i = 0; i <= 10; i++) {
      const x = sign * (startX + (endX - startX) * i / 10);
      const fore = sign * x > sign * b[0];
      const start = fore ? b : a, tip = fore ? c : b;
      const t = (x - start[0]) / (tip[0] - start[0]);
      const center = lerp3(start, tip, t);
      // The scan hangs below the humerus by different amounts on each rig.
      // Fit the section centre to that limb before assigning the arm muscles.
      const ys: number[] = [], zs: number[] = [];

      for (let v = 0; v < body.torso.length; v += 3) {
        if (Math.abs(body.torso[v]! - x) > 0.023 || Math.abs(body.torso[v + 2]! - center[2]) > 0.11) continue;
        ys.push(body.torso[v + 1]!);
        zs.push(body.torso[v + 2]!);
      }

      if (ys.length) {
        center[1] = (Math.min(...ys) + Math.max(...ys)) / 2;
        center[2] = (Math.min(...zs) + Math.max(...zs)) / 2;
      }

      const radius = fore ? 0.041 + 0.009 * Math.sin(t * Math.PI * 1.3) - 0.011 * t : 0.044 + 0.010 * Math.sin(Math.PI * t);
      const elbow = smooth(-0.17, 0.17, fore ? t : t - 1);
      const ring: Ring = [];

      for (let j = 0; j < 24; j++) {
        const angle = j / 24 * Math.PI * 2;
        const n: V3 = [0, Math.cos(angle), Math.sin(angle)];
        const point = add(center, [0, n[1] * radius, n[2] * radius * 1.15]);
        ring.push({ angle, id: g.vertex(point, n, [0.002, 0.002], [[name('UpperArm'), 1 - elbow], [name('Forearm'), elbow]]) });
      }

      join(prev, ring);
      prev = ring;
    }

    join(prev, end);
  }

  return attach(doc, g, prim.getMaterial()!, true);
}

/** Cut a lifted shell out of the fitted block, interpolating bone weights on
 * every pattern edge. Turn cut edges back to the skin at the neck, arm and waist. */
export function cutTop(body: Body, prim: Primitive, jointNames: string[], outfit: Outfit) {
  const g = new Geo(body.jointIndex);
  const pos = body.torso;
  const weights = prim.getAttribute('WEIGHTS_0')!, joints = prim.getAttribute('JOINTS_0')!;
  const normals = prim.getAttribute('NORMAL')!;
  const pelvis = body.joint('Bip01 Pelvis')[2];
  const clav = body.joint('Bip01 L Clavicle');
  const wrist = body.joint('Bip01 L Hand')[0], elbow = body.joint('Bip01 L Forearm')[0];
  const kind = outfit.top.kind;
  const vest = kind === 'banian', blouse = kind === 'blouse';
  const cuff = kind === 'shirt' ? wrist - 0.022 : blouse ? clav[0] + 0.22 : elbow - 0.06;

  const neckline = ([x, y, z]: V3) => {
    const front = smooth(-0.005, 0.06, clav[1] - y);
    const neckWidth = vest ? 0.116 : blouse ? 0.109 : 0.076;
    const neckDepth = vest ? 0.125 : blouse ? 0.11 : 0.064;

    return clav[2] + 0.035 - neckDepth * (0.52 + 0.65 * front) + 0.15 * (Math.abs(x) / neckWidth) ** 2 - z;
  };

  const margin = (p: V3) => {
    const [x, , z] = p;
    const arm = vest ? 0.18 - Math.abs(x) - 0.052 * Math.exp(-((z - clav[2] + 0.06) ** 2) / 0.005) : cuff - Math.abs(x);

    return Math.min(z - pelvis - (blouse ? 0.155 : 0.074), neckline(p), arm);
  };

  const points: TailorPoint[] = [];

  for (let i = 0; i < pos.length / 3; i++) {
    const w = weights.getElement(i, []), j = joints.getElement(i, []);
    points.push({ pos: [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!], normal: normals.getElement<V3>(i, [0, 0, 0]),
      weights: w.map((weight, k) => [jointNames[j[k]!]!, weight]) });
  }

  function intersection(a: TailorPoint, b: TailorPoint, f: number): TailorPoint {
    const ws = new Map<string, number>();

    for (const [bone, weight] of a.weights) ws.set(bone, weight * (1 - f));

    for (const [bone, weight] of b.weights) ws.set(bone, (ws.get(bone) ?? 0) + weight * f);

    return { pos: lerp3(a.pos, b.pos, f), normal: norm(lerp3(a.normal, b.normal, f)), weights: [...ws] };
  }

  const cache = new Map<string, number>();

  function vertex(point: TailorPoint, inside: boolean, collar: boolean, back: boolean) {
    const [x, y, z] = point.pos;
    const key = point.pos.map(v => Math.round(v * 100000)).join(',') + inside + collar + back;
    const previous = cache.get(key);

    if (previous !== undefined) return previous;
    const fold = 0.004 * Math.cos(65 * x + 3 * Math.sin(7 * z)) + 0.002 * Math.cos(62 * z + 8 * y);
    const room = (vest || blouse ? 0.009 : 0.017) + fold;
    const lift = collar ? room + (inside ? 0.002 : 0.010) : inside ? -0.002 : room;
    const i = g.vertex(add(point.pos, mul(point.normal, lift)), point.normal, [(x * 0.65 + 0.5 + Number(back)) * 0.5, (1.65 - z) * 1.3], point.weights);
    cache.set(key, i);

    return i;
  }

  const idx = prim.getIndices()!;
  const shirt = (kind === 'half' || kind === 'shirt') && outfit.skirt.kind !== 'kurta';

  function cut(panel: 'body' | 'collar' | 'pocket') {
    const raised = panel !== 'body';

    const distance = (p: V3) => {
      if (!raised) return margin(p);

      if (panel === 'pocket') {
        const [x, y, z] = p;
        const side = Math.abs(x - 0.085);

        return Math.min(0.048 - side, clav[1] - 0.035 - y, clav[2] - 0.095 - z, z - clav[2] + 0.21 - 0.18 * side);
      }

      const [x, y] = p;
      const front = smooth(0, 0.06, clav[1] - y);
      const tip = Math.exp(-((Math.abs(x) - 0.045) ** 2) / 0.00048);
      const width = 0.044 + front * (0.072 * tip - 0.023);
      const depth = neckline(p);

      return Math.min(depth, width - depth, Math.abs(x) + 0.08 * (1 - front) - 0.008);
    };

    for (let t = 0; t < idx.getCount(); t += 3) {
      const polygon: number[] = [], edge: TailorPoint[] = [];
      const back = points[idx.getScalar(t)]!.normal[1] + points[idx.getScalar(t + 1)]!.normal[1] + points[idx.getScalar(t + 2)]!.normal[1] > 0;

      for (let k = 0; k < 3; k++) {
        const a = points[idx.getScalar(t + k)]!, b = points[idx.getScalar(t + (k + 1) % 3)]!;
        const ma = distance(a.pos), mb = distance(b.pos);

        if (ma >= 0) polygon.push(vertex(a, false, raised, back));

        if ((ma >= 0) === (mb >= 0)) continue;
        const point = intersection(a, b, ma / (ma - mb));
        polygon.push(vertex(point, false, raised, back));
        edge.push(point);
      }

      for (let i = 2; i < polygon.length; i++) g.idx.push(polygon[0]!, polygon[i - 1]!, polygon[i]!);

      if (edge.length === 2) g.quad(vertex(edge[0]!, false, raised, back), vertex(edge[1]!, false, raised, back), vertex(edge[1]!, true, raised, back), vertex(edge[0]!, true, raised, back));
    }
  }

  cut('body');

  if (shirt) {
    cut('collar');
    cut('pocket');
  }

  return g;
}
