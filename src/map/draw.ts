// Draws the Model on a canvas. Reads the Model, the features and the plantings; never changes
// them. North is up (-z), east is right, and a metre on the screen is `view.mpp` metres apart.

import { corners, shifted, type Feature, type LayerId, type Geometry, type XZ } from './features.ts';
import { toScreen, type MapModel } from './model.ts';
import { BOUNDS } from './features.ts';
import type { Plantings } from './trees.ts';
import { CELL, type Terrain } from './terrain.ts';

export interface Scene {
  features: readonly Feature[];
  /** Where saved moves came from, by feature id: drawn as a faint ghost so a change can be seen against the layout's own. */
  origins: Readonly<Record<string, XZ>>;
  plantings: Plantings | null;
  terrain: Terrain | null;
}

const TORCH = '#f4a84f';

const PATH_STYLE = new Map([
  ['path:road', { color: '#8b8678', min: 2 }], ['path:trail', { color: '#d9a05c', min: 1.6 }], ['path:school', { color: '#b49a72', min: 1.2 }],
  ['path:river', { color: '#3a7fa8', min: 2 }], ['prop:bridge', { color: '#8a6a44', min: 2 }],
]);

const GROUP_COLOR = ['#4f8a7e', '#a3c99a', '#c6d88f', '#8a9a5a'];

const LABELED = new Set(['building:temple', 'building:church', 'building:mosque', 'building:school', 'building:bungalow', 'prop:pond', 'path:road', 'path:trail', 'path:river']);

export function draw(ctx: CanvasRenderingContext2D, m: MapModel, scene: Scene, ratio: number) {
  const { w, h } = m.size;
  const s = (x: number, z: number) => toScreen(m, x, z);
  const metres = (n: number) => n / m.view.mpp;
  taken = [];
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#0d1210';
  ctx.fillRect(0, 0, w, h);

  if (scene.terrain) {
    const [x0, z0] = s(BOUNDS.x0, BOUNDS.z0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(scene.terrain.canvas, x0, z0, scene.terrain.canvas.width * CELL / m.view.mpp, scene.terrain.canvas.height * CELL / m.view.mpp);
  }

  grid(ctx, m);

  const layer = (id: LayerId) => m.layers[id];
  const place = (f: Feature): Geometry => m.moves[f.id] ? shifted(f.geometry, m.moves[f.id]!) : f.geometry;
  const ordered = ['paths', 'town', 'npcs', 'vehicles', 'props', 'encounters', 'viewpoints'] as const;

  if (scene.plantings) {
    for (const [layerId, groups] of [['far', [0]], ['trees', [1, 2]], ['plants', [3]]] as const) {
      if (layer(layerId)) plantingDots(ctx, m, scene.plantings, groups);
    }
  }

  for (const id of ordered) {
    if (!layer(id)) continue;

    for (const f of scene.features) {
      if (f.layer === id) feature(ctx, m, f, place(f), !!m.moves[f.id]);
    }
  }

  // Where a moved thing came from, joined to where it is now
  for (const f of scene.features) {
    const to = m.moves[f.id];

    if (!to || !layer(f.layer) || f.geometry.kind === 'line') continue;
    const [fx, fz] = s(f.geometry.at[0], f.geometry.at[1]);
    const [tx, tz] = s(to[0], to[1]);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = TORCH;
    ctx.beginPath();
    ctx.moveTo(fx, fz);
    ctx.lineTo(tx, tz);
    ctx.stroke();
    ctx.setLineDash([]);
    outline(ctx, m, f.geometry, 'rgba(244,168,79,0.45)', true);
  }

  for (const f of scene.features) {
    const from = scene.origins[f.id];

    if (from && layer(f.layer) && f.geometry.kind !== 'line') outline(ctx, m, shifted(f.geometry, from), 'rgba(232,228,218,0.4)', true);
  }

  const selected = m.selected;

  if (selected?.kind === 'feature') {
    const f = scene.features.find(x => x.id === selected.id);

    if (f) outline(ctx, m, place(f), TORCH, false, 2.5);
  } else if (selected?.kind === 'planting' && scene.plantings) {
    const [x, z] = s(scene.plantings.x[selected.index]!, scene.plantings.z[selected.index]!);
    ring(ctx, x, z, Math.max(7, metres(scene.plantings.r[selected.index]!)), TORCH);
  } else if (selected?.kind === 'ground') {
    const [x, z] = s(selected.at[0], selected.at[1]);
    cross(ctx, x, z);
  }

  if (layer('player') && m.player) player(ctx, m, m.player.at, m.player.yaw);

  scaleBar(ctx, m);
}

function grid(ctx: CanvasRenderingContext2D, m: MapModel) {
  const target = 100 * m.view.mpp, step = [10, 20, 50, 100, 200].find(v => v >= target) ?? 500;
  const [x0, z0] = [m.view.x - m.size.w / 2 * m.view.mpp, m.view.z - m.size.h / 2 * m.view.mpp];
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = '10px ui-monospace, monospace';
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let x = Math.ceil(x0 / step) * step; x < x0 + m.size.w * m.view.mpp; x += step) {
    const [sx] = toScreen(m, x, 0);
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, m.size.h);
  }

  for (let z = Math.ceil(z0 / step) * step; z < z0 + m.size.h * m.view.mpp; z += step) {
    const [, sz] = toScreen(m, 0, z);
    ctx.moveTo(0, sz);
    ctx.lineTo(m.size.w, sz);
  }

  ctx.stroke();

  for (let x = Math.ceil(x0 / step) * step; x < x0 + m.size.w * m.view.mpp; x += step) ctx.fillText(String(x), toScreen(m, x, 0)[0] + 3, m.size.h - 4);

  for (let z = Math.ceil(z0 / step) * step; z < z0 + m.size.h * m.view.mpp; z += step) ctx.fillText(String(z), 4, toScreen(m, 0, z)[1] - 3);
}

function plantingDots(ctx: CanvasRenderingContext2D, m: MapModel, p: Plantings, groups: readonly number[]) {
  const x0 = m.view.x - m.size.w / 2 * m.view.mpp - 10, x1 = m.view.x + m.size.w / 2 * m.view.mpp + 10;
  const z0 = m.view.z - m.size.h / 2 * m.view.mpp - 10, z1 = m.view.z + m.size.h / 2 * m.view.mpp + 10;

  ctx.globalAlpha = groups[0] === 0 ? 0.3 : 0.75;

  for (const group of groups) {
    ctx.fillStyle = GROUP_COLOR[group]!;

    for (let i = 0; i < p.count; i++) {
      if (p.group[i] !== group) continue;
      const x = p.x[i]!, z = p.z[i]!;

      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const [sx, sz] = toScreen(m, x, z);
      const r = Math.max(group === 3 ? 0.8 : 1.1, p.r[i]! / m.view.mpp);
      ctx.fillRect(sx - r, sz - r, r * 2, r * 2);
    }
  }

  ctx.globalAlpha = 1;
}

function feature(ctx: CanvasRenderingContext2D, m: MapModel, f: Feature, geometry: Geometry, moved: boolean) {
  const s = (x: number, z: number) => toScreen(m, x, z);
  const metres = (n: number) => n / m.view.mpp;

  if (f.layer === 'paths' || f.layer === 'vehicles' || f.layer === 'npcs' || (f.layer === 'props' && geometry.kind === 'line')) {
    if (geometry.kind === 'line') {
      const style = PATH_STYLE.get(f.id) ?? (f.layer === 'vehicles' ? { color: 'rgba(120,180,255,0.85)', min: 1.4 } : f.layer === 'npcs' ? { color: 'rgba(240,220,120,0.85)', min: 1.2 } : { color: '#9d8f6e', min: 1.2 });
      ctx.strokeStyle = style.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(style.min, metres(geometry.width));
      ctx.setLineDash(f.layer === 'npcs' ? [5, 3] : []);
      ctx.beginPath();
      geometry.pts.forEach(([x, z], i) => (i ? ctx.lineTo(...s(x, z)) : ctx.moveTo(...s(x, z))));
      ctx.stroke();
      ctx.setLineDash([]);

      if (f.layer === 'vehicles' || f.layer === 'npcs') arrows(ctx, m, geometry.pts, style.color, f.layer === 'vehicles' ? 40 : 18);

      if (LABELED.has(f.id) && m.view.mpp < 1.2) label(ctx, ...s(...geometry.pts[Math.floor(geometry.pts.length / 2)]!), f.name);

      return;
    }
  }

  if (geometry.kind === 'rect') {
    const poly = corners(geometry);
    ctx.beginPath();
    poly.forEach(([x, z], i) => (i ? ctx.lineTo(...s(x, z)) : ctx.moveTo(...s(x, z))));
    ctx.closePath();
    const big = f.id.startsWith('building:') && !f.id.startsWith('building:house');
    ctx.fillStyle = f.id.startsWith('grove') ? 'rgba(110,150,80,0.22)' : big ? 'rgba(210,180,140,0.2)' : moved ? 'rgba(244,168,79,0.55)' : 'rgba(225,200,170,0.5)';
    ctx.fill();
    ctx.strokeStyle = moved ? TORCH : f.id.startsWith('grove') ? 'rgba(140,180,100,0.5)' : big ? 'rgba(235,215,180,0.8)' : 'rgba(40,30,20,0.8)';
    ctx.lineWidth = big ? 1.5 : 1;
    ctx.stroke();

    if (LABELED.has(f.id) && m.view.mpp < 1.5) label(ctx, ...s(...geometry.at), f.name);

    return;
  }

  if (geometry.kind === 'circle') {
    const [x, z] = s(...geometry.at);
    const color = f.id === 'dholes:pack' ? '#ee7d69' : f.id === 'herd:glade' ? '#c6a4e8' : f.layer === 'town' ? '#3a7fa8' : '#a9c7e0';
    ctx.setLineDash(f.layer === 'encounters' ? [6, 4] : []);
    ctx.strokeStyle = color;
    ctx.fillStyle = f.layer === 'encounters' ? 'transparent' : 'rgba(58,127,168,0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, z, Math.max(3, metres(geometry.r)), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (f.layer === 'encounters') label(ctx, x, z - Math.max(3, metres(geometry.r)) - 4, f.name, color);
    else if (LABELED.has(f.id) && m.view.mpp < 1.5) label(ctx, x, z + Math.max(3, metres(geometry.r)) + 12, f.name);

    return;
  }

  if (geometry.kind !== 'point') return;
  const [x, z] = s(...geometry.at);
  const color = f.layer === 'viewpoints' ? '#7fd1c4' : f.layer === 'encounters' ? '#ee7d69' : f.layer === 'npcs' ? '#f0dc78' : '#d9b46a';
  const size = f.layer === 'npcs' ? 3 : f.layer === 'viewpoints' ? 3.5 : 5;

  if (geometry.yaw !== undefined && (f.layer === 'viewpoints' || f.layer === 'encounters')) {
    // The way the camera faces: yaw 0 looks up the map (-z), π/2 looks west (-x)
    const fx = -Math.sin(geometry.yaw), fz = -Math.cos(geometry.yaw);
    ctx.fillStyle = f.layer === 'viewpoints' ? 'rgba(127,209,196,0.25)' : 'rgba(238,125,105,0.25)';
    ctx.beginPath();
    ctx.moveTo(x, z);
    const reach = 22, spread = 0.5;
    ctx.lineTo(x + (fx * Math.cos(spread) - fz * Math.sin(spread)) * reach, z + (fz * Math.cos(spread) + fx * Math.sin(spread)) * reach);
    ctx.lineTo(x + (fx * Math.cos(spread) + fz * Math.sin(spread)) * reach, z + (fz * Math.cos(spread) - fx * Math.sin(spread)) * reach);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = moved ? TORCH : color;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();

  if (f.layer === 'props') {
    ctx.moveTo(x, z - size);
    ctx.lineTo(x + size, z);
    ctx.lineTo(x, z + size);
    ctx.lineTo(x - size, z);
    ctx.closePath();
  } else {
    ctx.arc(x, z, size, 0, Math.PI * 2);
  }

  ctx.fill();
  ctx.stroke();

  if ((f.layer === 'viewpoints' && m.view.mpp < 0.45) || (f.layer === 'props' && m.view.mpp < 0.7)) label(ctx, x + 8, z + 3, f.layer === 'viewpoints' ? f.id.slice('viewpoint:'.length) : f.name, color, 'left');
}

function arrows(ctx: CanvasRenderingContext2D, m: MapModel, pts: XZ[], color: string, every: number) {
  ctx.fillStyle = color;
  let carried = 0;

  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = toScreen(m, ...pts[i]!), [bx, bz] = toScreen(m, ...pts[i + 1]!);
    const len = Math.hypot(bx - ax, bz - az);
    carried += len;

    if (carried < every * 2 && i) continue;
    carried = 0;
    const a = Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(a) * 5, mz + Math.sin(a) * 5);
    ctx.lineTo(mx + Math.cos(a + 2.6) * 5, mz + Math.sin(a + 2.6) * 5);
    ctx.lineTo(mx + Math.cos(a - 2.6) * 5, mz + Math.sin(a - 2.6) * 5);
    ctx.closePath();
    ctx.fill();
  }
}

function outline(ctx: CanvasRenderingContext2D, m: MapModel, geometry: Geometry, color: string, dashed: boolean, width = 1.5) {
  const s = (p: XZ) => toScreen(m, p[0], p[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dashed ? [4, 3] : []);
  ctx.beginPath();

  if (geometry.kind === 'rect') {
    corners(geometry).forEach((p, i) => (i ? ctx.lineTo(...s(p)) : ctx.moveTo(...s(p))));
    ctx.closePath();
  } else if (geometry.kind === 'circle') {
    ctx.arc(...s(geometry.at), Math.max(5, geometry.r / m.view.mpp), 0, Math.PI * 2);
  } else if (geometry.kind === 'point') {
    ctx.arc(...s(geometry.at), 9, 0, Math.PI * 2);
  } else {
    geometry.pts.forEach((p, i) => (i ? ctx.lineTo(...s(p)) : ctx.moveTo(...s(p))));
  }

  ctx.stroke();
  ctx.setLineDash([]);
}

function ring(ctx: CanvasRenderingContext2D, x: number, z: number, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, z, r, 0, Math.PI * 2);
  ctx.stroke();
}

function cross(ctx: CanvasRenderingContext2D, x: number, z: number) {
  ctx.strokeStyle = TORCH;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 7, z);
  ctx.lineTo(x + 7, z);
  ctx.moveTo(x, z - 7);
  ctx.lineTo(x, z + 7);
  ctx.stroke();
}

function player(ctx: CanvasRenderingContext2D, m: MapModel, at: XZ, yaw: number) {
  const [x, z] = toScreen(m, at[0], at[1]);
  const a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  ctx.fillStyle = '#5fd0ff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(a) * 11, z + Math.sin(a) * 11);
  ctx.lineTo(x + Math.cos(a + 2.5) * 8, z + Math.sin(a + 2.5) * 8);
  ctx.lineTo(x + Math.cos(a - 2.5) * 8, z + Math.sin(a - 2.5) * 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  label(ctx, x + 12, z + 14, 'You', '#5fd0ff', 'left');
}

/** The labels already drawn this frame, so a crowded place shows the first of them and not a smear. */
let taken: [number, number, number, number][] = [];

function label(ctx: CanvasRenderingContext2D, x: number, z: number, text: string, color = '#e8e4da', align: CanvasTextAlign = 'center') {
  ctx.font = '600 11px system-ui, sans-serif';
  const width = ctx.measureText(text).width;
  const left = align === 'left' ? x : x - width / 2;
  const box: [number, number, number, number] = [left - 2, z - 11, left + width + 2, z + 3];

  if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;
  taken.push(box);
  ctx.textAlign = align;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(8,10,9,0.85)';
  ctx.strokeText(text, x, z);
  ctx.fillStyle = color;
  ctx.fillText(text, x, z);
  ctx.textAlign = 'left';
}

function scaleBar(ctx: CanvasRenderingContext2D, m: MapModel) {
  const step = [1, 2, 5, 10, 20, 50, 100, 200].find(v => v / m.view.mpp > 70) ?? 500;
  const len = step / m.view.mpp, x = m.size.w - 24 - len, z = m.size.h - 22;
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, z - 4);
  ctx.lineTo(x, z);
  ctx.lineTo(x + len, z);
  ctx.lineTo(x + len, z - 4);
  ctx.stroke();
  label(ctx, x + len / 2, z - 8, step + ' m');
  label(ctx, 28, 28, 'N ↑');
}
