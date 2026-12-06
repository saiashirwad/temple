// Draws the Model on a canvas, in the one style palette.ts sets. Reads the Model, the features and
// the rasters; never changes them. North is up (-z), east is right, `view.mpp` metres a pixel.
// Layers go down in a fixed order: ground, forest, water, grounds and groves, paths, buildings,
// routes, places, then the selection and the labels, which are placed last so they never cover
// a symbol and never cover each other.

import { anchorOf, BOUNDS, corners, shifted, type Feature, type Geometry, type XZ } from './features.ts';
import { drawArrow, drawIcon } from './icons.ts';
import { showsAt } from './lod.ts';
import { toScreen, type MapModel } from './model.ts';
import { PALETTE } from './palette.ts';
import { GRAIN } from './canopy.ts';
import type { Plantings } from './trees.ts';
import { CELL, type Terrain } from './terrain.ts';

export interface Scene {
  features: readonly Feature[];
  /** Where saved moves came from, by feature id, drawn as a ghost while editing. */
  origins: Readonly<Record<string, XZ>>;
  terrain: Terrain | null;
  canopy: HTMLCanvasElement | null;
  understory: HTMLCanvasElement | null;
  /** Where a selected tree stands. */
  plantings: Plantings;
}

type Box = [number, number, number, number];

interface Label {
  x: number;
  y: number;
  text: string;
  priority: number;
  colour: string;
  /** Radius of the symbol the label belongs to: it sits beside it. Zero centres the label on the point. */
  gap: number;
  style: 'place' | 'name' | 'small';
}

const FONT = { place: '700 12px system-ui, sans-serif', name: 'italic 500 11px system-ui, sans-serif', small: '600 10.5px system-ui, sans-serif' } as const;

const TAU = Math.PI * 2;

const CIVIC = new Set<Feature['kind']>(['temple', 'church', 'mosque', 'school', 'bungalow']);

const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function draw(ctx: CanvasRenderingContext2D, m: MapModel, scene: Scene, ratio: number) {
  const { w, h } = m.size;
  const mpp = m.view.mpp;
  const s = (p: XZ) => toScreen(m, p[0], p[1]);
  const px = (metres: number) => metres / mpp;
  // The two panels and the scale bar cover the map: nothing is labelled under them
  const taken: Box[] = [[0, 0, 300, h], [w - 340, 0, w, h], [w - 560, h - 60, w, h]];
  const labels: Label[] = [];
  const shown = (f: Feature) => m.layers[f.layer] && showsAt(f, mpp);
  const place = (f: Feature): Geometry => (m.moves[f.id] ? shifted(f.geometry, m.moves[f.id]!) : f.geometry);

  const label = (x: number, y: number, text: string, priority: number, colour: string, gap: number, style: Label['style'] = 'small') =>
    labels.push({ x, y, text, priority, colour, gap, style });

  /** Reserves the room a symbol takes, so labels go round it. */
  const reserve = (x: number, y: number, r: number) => taken.push([x - r, y - r, x + r, y + r]);

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, w, h);

  // ---- the ground
  const [x0, z0] = s([BOUNDS.x0, BOUNDS.z0]);
  const [x1, z1] = s([BOUNDS.x1, BOUNDS.z1]);
  ctx.fillStyle = PALETTE.land;
  ctx.fillRect(x0, z0, x1 - x0, z1 - z0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (m.layers.terrain && scene.terrain) {
    ctx.drawImage(scene.terrain.relief, x0, z0, scene.terrain.relief.width * CELL / mpp, scene.terrain.relief.height * CELL / mpp);
    inWorld(ctx, m, ratio, () => {
      ctx.lineWidth = 0.9 * mpp;
      ctx.strokeStyle = PALETTE.contour;
      ctx.stroke(scene.terrain!.minor);
      ctx.lineWidth = 1.2 * mpp;
      ctx.strokeStyle = PALETTE.contourIndex;
      ctx.stroke(scene.terrain!.index);
    });
  }

  // ---- the forest, as density
  for (const [on, raster] of [[m.layers.canopy, scene.canopy], [m.layers.understory, scene.understory]] as const) {
    if (on && raster) ctx.drawImage(raster, x0, z0, raster.width * GRAIN / mpp, raster.height * GRAIN / mpp);
  }

  // Close in, each tree is its own crown, so a tree can be picked
  if (mpp < 0.3 && (m.layers.canopy || m.layers.understory)) {
    const p = scene.plantings;
    const x0w = m.view.x - w / 2 * mpp - 8, x1w = m.view.x + w / 2 * mpp + 8, z0w = m.view.z - h / 2 * mpp - 8, z1w = m.view.z + h / 2 * mpp + 8;
    ctx.lineWidth = 1;

    for (let i = 0; i < p.count; i++) {
      const x = p.x[i]!, z = p.z[i]!;

      if (x < x0w || x > x1w || z < z0w || z > z1w) continue;
      const under = p.group[i] === 3;

      if (under ? !m.layers.understory : !m.layers.canopy || p.group[i] === 0) continue;
      const [cx, cz] = s([x, z]);
      ctx.beginPath();
      ctx.arc(cx, cz, Math.max(1.5, px(p.r[i]!)), 0, TAU);
      ctx.strokeStyle = under ? 'rgba(170,190,100,0.35)' : 'rgba(120,190,140,0.4)';
      ctx.stroke();
    }
  }

  grid(ctx, m);

  const ofLayer = (...kinds: Feature['kind'][]) => scene.features.filter(f => kinds.includes(f.kind) && shown(f));

  // ---- water
  for (const f of ofLayer('paddy', 'pond')) {
    const g = f.geometry;

    if (g.kind !== 'polygon') continue;
    path(ctx, g.pts.map(s), true);
    ctx.fillStyle = f.kind === 'paddy' ? PALETTE.paddy : PALETTE.water;
    ctx.fill();
    ctx.strokeStyle = f.kind === 'paddy' ? PALETTE.paddyBund : PALETTE.waterEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    label(...s(anchorOf(g)), f.name, 3, PALETTE.waterText, 0, 'name');
  }

  for (const f of ofLayer('river', 'brook')) {
    const g = f.geometry;

    if (g.kind !== 'line') continue;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    path(ctx, g.pts.map(s), false);
    ctx.strokeStyle = PALETTE.waterEdge;
    ctx.lineWidth = Math.max(f.kind === 'river' ? 4.5 : 2.2, px(g.width) + 1.6);
    ctx.stroke();
    path(ctx, g.pts.map(s), false);
    ctx.strokeStyle = PALETTE.water;
    ctx.lineWidth = Math.max(f.kind === 'river' ? 3 : 1.2, px(g.width));
    ctx.stroke();

    if (f.kind === 'river') label(...s(onScreen(g.pts, s, w, h)), 'River', 3, PALETTE.waterText, 0, 'name');
  }

  // ---- walled grounds and planted groves
  for (const f of scene.features) {
    const g = place(f);

    if (!shown(f) || g.kind !== 'rect') continue;

    if (f.kind === 'grove' || f.kind === 'church' || f.kind === 'mosque' || f.kind === 'school' || f.kind === 'temple' || f.kind === 'bungalow') {
      path(ctx, corners(g).map(s), true);
      ctx.fillStyle = f.kind === 'grove' ? PALETTE.grove : PALETTE.grounds;
      ctx.fill();
      ctx.strokeStyle = f.kind === 'grove' ? PALETTE.groveEdge : PALETTE.groundsEdge;
      ctx.lineWidth = 1;
      ctx.setLineDash(f.kind === 'grove' ? [3, 4] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // ---- paths: the road, the lanes, then the trail on top
  const roadLike = ofLayer('road', 'lane', 'trail', 'bridge');
  const order: Feature['kind'][] = ['lane', 'road', 'trail', 'bridge'];

  for (const kind of order) {
    for (const f of roadLike.filter(r => r.kind === kind)) {
      const g = f.geometry;

      if (g.kind !== 'line') continue;
      const wide = f.kind === 'road' ? Math.min(14, Math.max(3.4, px(g.width))) : f.kind === 'lane' ? Math.max(2, px(g.width)) : f.kind === 'bridge' ? Math.max(3, px(g.width)) : Math.max(2.4, px(g.width));
      const colour = f.kind === 'road' ? PALETTE.road : f.kind === 'lane' ? PALETTE.lane : f.kind === 'bridge' ? PALETTE.prop : PALETTE.trail;
      ctx.lineCap = f.kind === 'bridge' ? 'butt' : 'round';
      ctx.lineJoin = 'round';
      path(ctx, g.pts.map(s), false);
      ctx.strokeStyle = PALETTE.roadCasing;
      ctx.lineWidth = wide + 2.4;
      ctx.stroke();
      path(ctx, g.pts.map(s), false);
      ctx.strokeStyle = colour;
      ctx.lineWidth = wide;
      ctx.stroke();

      if (f.kind === 'road' || f.kind === 'trail') label(...s(onScreen(g.pts, s, w, h)), f.kind === 'road' ? 'Town road' : 'Forest trail', 3, f.kind === 'road' ? PALETTE.textMuted : PALETTE.trail, 0, 'name');
    }
  }

  // ---- buildings
  for (const f of ofLayer('house')) {
    const g = place(f);

    if (g.kind !== 'rect') continue;
    path(ctx, corners(g).map(s), true);
    ctx.fillStyle = f.lit ? PALETTE.houseLit : PALETTE.houseDark;
    ctx.fill();
    ctx.strokeStyle = PALETTE.houseEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // ---- routes people and vehicles take (off until asked for)
  for (const f of ofLayer('walker', 'vehicle')) {
    const g = f.geometry;

    if (g.kind !== 'line') continue;
    const colour = f.kind === 'vehicle' ? PALETTE.vehicle : PALETTE.person;
    ctx.lineCap = 'round';
    path(ctx, g.pts.map(s), false);
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = f.kind === 'vehicle' ? 1.8 : 1.3;
    ctx.setLineDash(f.kind === 'vehicle' ? [7, 4] : [2, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    arrows(ctx, g.pts.map(s), colour, f.kind === 'vehicle' ? 90 : 60);
  }

  // ---- places: encounters, props, buildings' symbols, viewpoints
  for (const f of ofLayer('dholes', 'herd')) {
    const g = f.geometry;

    if (g.kind !== 'circle') continue;
    const [cx, cz] = s(g.at);
    const r = Math.max(6, px(g.r));
    ctx.beginPath();
    ctx.arc(cx, cz, r, 0, TAU);
    ctx.fillStyle = f.kind === 'herd' ? 'rgba(227,120,106,0.16)' : 'rgba(227,120,106,0.04)';
    ctx.fill();
    ctx.setLineDash(f.kind === 'herd' ? [] : [6, 5]);
    ctx.strokeStyle = PALETTE.encounter;
    ctx.globalAlpha = f.kind === 'herd' ? 0.9 : 0.55;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // Where the symbol goes: a ring's own middle for the herd, its rim for the pack, which has no place of its own
    const [ix, iz] = f.kind === 'dholes' ? [cx, cz - r] : [cx, cz];
    drawIcon(ctx, f.kind, ix, iz, 9, PALETTE.encounter);
    reserve(ix, iz, 12);
    label(ix, iz, f.name, 2, PALETTE.encounter, 12, 'place');
  }

  for (const f of ofLayer('falls')) {
    const g = f.geometry;

    if (g.kind !== 'circle') continue;
    const [cx, cz] = s(g.at);
    drawIcon(ctx, 'falls', cx, cz, 6.5, PALETTE.waterText);
    reserve(cx, cz, 9);
    label(cx, cz, f.name, 4, PALETTE.waterText, 9);
  }

  for (const f of ofLayer('site', 'machan', 'shrine', 'banyan')) {
    const g = f.geometry;

    if (g.kind !== 'point') continue;
    const [cx, cz] = s(g.at);
    drawIcon(ctx, f.kind, cx, cz, 6.5, PALETTE.prop);
    reserve(cx, cz, 9);

    if (mpp < 0.55) label(cx, cz, f.name, 4, PALETTE.prop, 9);
  }

  for (const f of scene.features) {
    if (!shown(f) || !CIVIC.has(f.kind)) continue;
    const g = place(f);

    if (g.kind !== 'rect') continue;
    const [cx, cz] = s(g.at);
    const r = Math.min(11, Math.max(7, px(Math.min(g.hx, g.hz)) * 0.5));
    drawIcon(ctx, f.kind, cx, cz, r, PALETTE.civic);
    reserve(cx, cz, r + 3);
    label(cx, cz, f.name, 1, PALETTE.civic, r + 4, 'place');
  }

  for (const f of ofLayer('encounter')) {
    const g = f.geometry;

    if (g.kind !== 'point') continue;
    const [cx, cz] = s(g.at);
    drawIcon(ctx, 'encounter', cx, cz, 6.5, PALETTE.encounter);
    reserve(cx, cz, 9);
    label(cx, cz, f.name, 5, PALETTE.encounter, 9);
  }

  for (const f of ofLayer('standing')) {
    const g = f.geometry;

    if (g.kind !== 'point') continue;
    const [cx, cz] = s(g.at);
    drawIcon(ctx, 'standing', cx, cz, 3, PALETTE.person);
  }

  const fine = mpp < 0.5;

  for (const f of ofLayer('viewpoint')) {
    const g = place(f);

    if (g.kind !== 'point') continue;
    const [cx, cz] = s(g.at);

    if (fine) {
      drawIcon(ctx, 'viewpoint', cx, cz, 6, PALETTE.viewpoint);

      if (g.yaw !== undefined) {
        // Which way the camera looks: a short tick out of the ring
        ctx.strokeStyle = PALETTE.viewpoint;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - Math.sin(g.yaw) * 6, cz - Math.cos(g.yaw) * 6);
        ctx.lineTo(cx - Math.sin(g.yaw) * 13, cz - Math.cos(g.yaw) * 13);
        ctx.stroke();
      }

      reserve(cx, cz, 9);

      if (mpp < 0.25) label(cx, cz, f.id.slice('viewpoint:'.length), 6, PALETTE.viewpoint, 9);
    } else {
      ctx.beginPath();
      ctx.arc(cx, cz, 2.6, 0, TAU);
      ctx.fillStyle = PALETTE.viewpoint;
      ctx.strokeStyle = PALETTE.halo;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fill();
    }
  }

  // ---- while editing: where saved and unsaved moves came from
  if (m.editing) {
    for (const f of scene.features) {
      const from = scene.origins[f.id];

      if (from && shown(f) && f.geometry.kind !== 'line' && f.geometry.kind !== 'polygon') outline(ctx, m, shifted(f.geometry, from), PALETTE.textMuted, true, 1.2);
    }

    for (const f of scene.features) {
      const to = m.moves[f.id];

      if (!to || f.geometry.kind === 'line' || f.geometry.kind === 'polygon') continue;
      const [fx, fz] = s(f.geometry.at), [tx, tz] = s(to);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(fx, fz);
      ctx.lineTo(tx, tz);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // ---- the selection
  for (const sel of m.selected) {
    if (sel.kind === 'feature') {
      const f = scene.features.find(x => x.id === sel.id);

      if (!f) continue;
      const g = place(f);
      outline(ctx, m, g, PALETTE.accent, false, 2.4);
      const [ax, az] = s(anchorOf(g));

      if (m.selected.length <= 6) label(ax, az, f.name, 0, PALETTE.accent, g.kind === 'rect' || g.kind === 'circle' || g.kind === 'polygon' ? 0 : 12, 'place');
    } else if (sel.kind === 'planting') {
      const [tx, tz] = s([scene.plantings.x[sel.index]!, scene.plantings.z[sel.index]!]);
      ring(ctx, tx, tz, 9, PALETTE.accent);
    } else if (sel.kind === 'ground') {
      const [gx, gz] = s(sel.at);
      cross(ctx, gx, gz);
    } else {
      const [ax, az] = s([sel.box[0], sel.box[1]]);
      const [bx, bz] = s([sel.box[2], sel.box[3]]);
      ctx.fillStyle = 'rgba(244,168,79,0.08)';
      ctx.fillRect(ax, az, bx - ax, bz - az);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ax, az, bx - ax, bz - az);
      ctx.setLineDash([]);
    }
  }

  if (m.gesture?.kind === 'box' && m.gesture.moved) {
    const [ax, az] = s(m.gesture.from), [bx, bz] = s(m.gesture.to);
    ctx.fillStyle = 'rgba(244,168,79,0.10)';
    ctx.fillRect(ax, az, bx - ax, bz - az);
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ax, az, bx - ax, bz - az);
    ctx.setLineDash([]);
  }

  if (m.layers.player && m.player) {
    const [px_, pz] = s(m.player.at);
    drawArrow(ctx, px_, pz, Math.atan2(-Math.cos(m.player.yaw), -Math.sin(m.player.yaw)), 9, PALETTE.player);
    reserve(px_, pz, 12);
    label(px_, pz, 'You', 0, PALETTE.player, 13, 'place');
  }

  placeLabels(ctx, labels, taken, w, h);
  frame(ctx, m);
}

/** World metres to screen pixels for a path drawn in metres (the contour lines). */
function inWorld(ctx: CanvasRenderingContext2D, m: MapModel, ratio: number, paint: () => void) {
  const k = ratio / m.view.mpp;
  ctx.save();
  ctx.setTransform(k, 0, 0, k, ratio * (m.size.w / 2) - m.view.x * k, ratio * (m.size.h / 2) - m.view.z * k);
  paint();
  ctx.restore();
}

function path(ctx: CanvasRenderingContext2D, pts: readonly XZ[], close: boolean) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));

  if (close) ctx.closePath();
}

/** The vertex of a line nearest the middle of the screen among those on it, so a label lands where one is looking. */
function onScreen(pts: readonly XZ[], s: (p: XZ) => XZ, w: number, h: number): XZ {
  let best = pts[Math.floor(pts.length / 2)]!;
  let bestD = Infinity;

  for (const p of pts) {
    const [x, y] = s(p);

    if (x < 40 || x > w - 40 || y < 40 || y > h - 40) continue;
    const d = Math.hypot(x - w / 2, y - h / 2);

    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }

  return best;
}

function arrows(ctx: CanvasRenderingContext2D, pts: readonly XZ[], colour: string, every: number) {
  ctx.fillStyle = colour;
  let carried = every / 2;

  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
    const len = Math.hypot(bx - ax, bz - az);
    carried += len;

    if (carried < every) continue;
    carried = 0;
    const a = Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(a) * 4.5, mz + Math.sin(a) * 4.5);
    ctx.lineTo(mx + Math.cos(a + 2.6) * 4.5, mz + Math.sin(a + 2.6) * 4.5);
    ctx.lineTo(mx + Math.cos(a - 2.6) * 4.5, mz + Math.sin(a - 2.6) * 4.5);
    ctx.closePath();
    ctx.fill();
  }
}

function outline(ctx: CanvasRenderingContext2D, m: MapModel, geometry: Geometry, colour: string, dashed: boolean, width = 1.5) {
  const s = (p: XZ) => toScreen(m, p[0], p[1]);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dashed ? [4, 3] : []);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (geometry.kind === 'rect') {
    path(ctx, corners(geometry).map(s), true);
    ctx.fillStyle = 'rgba(244,168,79,0.12)';

    if (!dashed) ctx.fill();
  } else if (geometry.kind === 'polygon') {
    path(ctx, geometry.pts.map(s), true);
  } else if (geometry.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(...s(geometry.at), Math.max(8, geometry.r / m.view.mpp + 2), 0, TAU);
  } else if (geometry.kind === 'point') {
    ctx.beginPath();
    ctx.arc(...s(geometry.at), 11, 0, TAU);
  } else {
    // A route: a bright line over its own, so the whole of it reads as chosen
    path(ctx, geometry.pts.map(s), false);
    ctx.lineWidth = Math.max(4, geometry.width / m.view.mpp + 3);
    ctx.globalAlpha = 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5;
  }

  ctx.stroke();
  ctx.setLineDash([]);
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

function cross(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = PALETTE.halo;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

/** Places each label in the first of its four spots that is free, most important first; a label with no free spot is left out. */
function placeLabels(ctx: CanvasRenderingContext2D, labels: Label[], taken: Box[], w: number, h: number) {
  ctx.textBaseline = 'alphabetic';

  for (const l of labels.sort((a, b) => a.priority - b.priority)) {
    ctx.font = FONT[l.style];

    if ('letterSpacing' in ctx) ctx.letterSpacing = l.style === 'place' ? '0.5px' : '0px';
    const width = ctx.measureText(l.text).width, height = 12;

    const spots: [number, number][] = l.gap
      ? [[l.x + l.gap, l.y + 4], [l.x - l.gap - width, l.y + 4], [l.x - width / 2, l.y - l.gap - 2], [l.x - width / 2, l.y + l.gap + height]]
      : [[l.x - width / 2, l.y + 4], [l.x - width / 2, l.y - 12]];

    for (const [x, y] of spots) {
      const box: Box = [x - 2, y - height, x + width + 2, y + 3];

      if (box[0] < 0 || box[2] > w || box[1] < 0 || box[3] > h || taken.some(t => overlaps(box, t))) continue;
      taken.push(box);
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.halo;
      ctx.strokeText(l.text, x, y);
      ctx.fillStyle = l.colour;
      ctx.fillText(l.text, x, y);
      break;
    }
  }

  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function grid(ctx: CanvasRenderingContext2D, m: MapModel) {
  const step = [10, 20, 50, 100, 200].find(v => v / m.view.mpp >= 90) ?? 500;
  const x0 = m.view.x - m.size.w / 2 * m.view.mpp, z0 = m.view.z - m.size.h / 2 * m.view.mpp;
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let x = Math.ceil(x0 / step) * step; x < x0 + m.size.w * m.view.mpp; x += step) {
    const [sx] = toScreen(m, x, 0);
    ctx.moveTo(Math.round(sx) + 0.5, 0);
    ctx.lineTo(Math.round(sx) + 0.5, m.size.h);
  }

  for (let z = Math.ceil(z0 / step) * step; z < z0 + m.size.h * m.view.mpp; z += step) {
    const [, sz] = toScreen(m, 0, z);
    ctx.moveTo(0, Math.round(sz) + 0.5);
    ctx.lineTo(m.size.w, Math.round(sz) + 0.5);
  }

  ctx.stroke();
  // The ticks that say which metre a line is, on the edges where the panels are not
  ctx.font = '500 10px ui-monospace, monospace';
  ctx.fillStyle = PALETTE.textMuted;
  ctx.globalAlpha = 0.7;
  ctx.textAlign = 'left';

  for (let x = Math.ceil(x0 / step) * step; x < x0 + m.size.w * m.view.mpp; x += step) ctx.fillText(String(x), toScreen(m, x, 0)[0] + 4, m.size.h - 6);

  ctx.globalAlpha = 1;
}

/** The scale bar, the north arrow and the map's edge. */
function frame(ctx: CanvasRenderingContext2D, m: MapModel) {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(v => v / m.view.mpp > 80) ?? 500;
  const len = step / m.view.mpp, x = m.size.w - 300 - len, y = m.size.h - 24;
  ctx.strokeStyle = PALETTE.text;
  ctx.fillStyle = PALETTE.text;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  ctx.lineTo(x + len, y - 5);
  ctx.moveTo(x + len / 2, y);
  ctx.lineTo(x + len / 2, y - 3);
  ctx.stroke();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(step + ' m', x + len / 2, y - 9);

  const [nx, ny] = [x - 28, y - 8];
  ctx.beginPath();
  ctx.moveTo(nx, ny - 14);
  ctx.lineTo(nx + 5, ny);
  ctx.lineTo(nx, ny - 3);
  ctx.lineTo(nx - 5, ny);
  ctx.closePath();
  ctx.fill();
  ctx.fillText('N', nx, ny + 12);
  ctx.textAlign = 'left';

  const [ax, az] = toScreen(m, BOUNDS.x0, BOUNDS.z0), [bx, bz] = toScreen(m, BOUNDS.x1, BOUNDS.z1);
  ctx.strokeStyle = PALETTE.neatline;
  ctx.lineWidth = 1;
  ctx.strokeRect(ax, az, bx - ax, bz - az);
}
