// The map's symbols, drawn from paths so they stay sharp at any size and are the same in the
// legend as on the map. Every icon is centred on (0, 0) in a box of radius `r`, with a dark halo
// so it reads on forest, water and paper alike.

import type { FeatureKind, LayerId } from './features.ts';
import { PALETTE } from './palette.ts';

const TAU = Math.PI * 2;

/** Strokes `path` with a dark halo under `colour`, and fills it when `fill` is set. */
function pen(ctx: CanvasRenderingContext2D, path: Path2D, colour: string, fill: boolean, width = 1.4) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.halo;
  ctx.lineWidth = width + 2.4;
  ctx.stroke(path);

  if (fill) {
    ctx.fillStyle = colour;
    ctx.fill(path);
  }

  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function polygon(points: readonly (readonly [number, number])[], r: number) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x * r, y * r) : path.moveTo(x * r, y * r)));
  path.closePath();

  return path;
}

type Painter = (ctx: CanvasRenderingContext2D, r: number, colour: string) => void;

const circle = (x: number, y: number, radius: number) => {
  const path = new Path2D();
  path.arc(x, y, radius, 0, TAU);

  return path;
};

const PAINTERS: Partial<Record<FeatureKind, Painter>> = {
  // Where the camera stands: a ring with a dot
  viewpoint(ctx, r, colour) {
    pen(ctx, circle(0, 0, r * 0.62), colour, false, 1.7);
    pen(ctx, circle(0, 0, r * 0.16), colour, true, 0.5);
  },
  // A place an encounter starts: a sight with four ticks
  encounter(ctx, r, colour) {
    const path = circle(0, 0, r * 0.55);

    for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      path.moveTo(x * r * 0.55, y * r * 0.55);
      path.lineTo(x * r * 1.05, y * r * 1.05);
    }

    pen(ctx, path, colour, false, 1.5);
  },
  dholes(ctx, r, colour) {
    // A paw print: the pad and four toes
    const path = new Path2D();
    path.ellipse(0, r * 0.38, r * 0.52, r * 0.42, 0, 0, TAU);

    for (const [x, y] of [[-0.78, -0.02], [-0.28, -0.52], [0.28, -0.52], [0.78, -0.02]] as const) path.addPath(circle(x * r, y * r, r * 0.24));

    pen(ctx, path, colour, true, 0.8);
  },
  herd(ctx, r, colour) {
    // An elephant in profile, facing east: body, head, ear and a curling trunk
    const body = new Path2D();
    body.ellipse(-0.2 * r, 0.05 * r, 0.8 * r, 0.52 * r, 0, 0, TAU);
    body.addPath(circle(0.62 * r, -0.2 * r, 0.42 * r));
    pen(ctx, body, colour, true, 0.8);

    const trunk = new Path2D();
    trunk.moveTo(0.92 * r, -0.08 * r);
    trunk.quadraticCurveTo(1.18 * r, 0.3 * r, 0.96 * r, 0.82 * r);
    pen(ctx, trunk, colour, false, Math.max(1.6, r * 0.22));

    const legs = new Path2D();

    for (const x of [-0.7, 0.2]) {
      legs.moveTo(x * r, 0.45 * r);
      legs.lineTo(x * r, 0.95 * r);
    }

    pen(ctx, legs, colour, false, Math.max(1.6, r * 0.24));
  },
  site(ctx, r, colour) {
    pen(ctx, polygon([[0, -1], [0.85, 0], [0, 1], [-0.85, 0]], r * 0.85), colour, true);
  },
  machan(ctx, r, colour) {
    pen(ctx, polygon([[0, -1], [0.95, 0.8], [-0.95, 0.8]], r * 0.85), colour, true);
  },
  shrine(ctx, r, colour) {
    // A lamp: its bowl and flame
    const bowl = new Path2D();
    bowl.arc(0, 0.05 * r, 0.75 * r, 0, Math.PI);
    bowl.closePath();
    pen(ctx, bowl, colour, true, 1);

    const flame = new Path2D();
    flame.moveTo(0, -0.95 * r);
    flame.quadraticCurveTo(0.42 * r, -0.4 * r, 0, -0.1 * r);
    flame.quadraticCurveTo(-0.42 * r, -0.4 * r, 0, -0.95 * r);
    pen(ctx, flame, colour, true, 0.8);
  },
  banyan(ctx, r, colour) {
    const trunk = new Path2D();
    trunk.moveTo(0, 0);
    trunk.lineTo(0, r * 0.95);
    pen(ctx, trunk, colour, false, Math.max(1.6, r * 0.22));
    pen(ctx, circle(0, -r * 0.2, r * 0.72), colour, true, 1);
  },
  falls(ctx, r, colour) {
    const drop = new Path2D();
    drop.moveTo(0, -r);
    drop.quadraticCurveTo(0.9 * r, 0.1 * r, 0, 0.95 * r);
    drop.quadraticCurveTo(-0.9 * r, 0.1 * r, 0, -r);
    pen(ctx, drop, colour, true, 1);
  },
  church(ctx, r, colour) {
    pen(ctx, polygon([[-0.22, -1], [0.22, -1], [0.22, -0.3], [0.8, -0.3], [0.8, 0.12], [0.22, 0.12], [0.22, 1], [-0.22, 1], [-0.22, 0.12], [-0.8, 0.12], [-0.8, -0.3], [-0.22, -0.3]], r), colour, true, 1);
  },
  mosque(ctx, r, colour) {
    // A crescent: the long way round the outer circle, then back along an inner one
    const crescent = new Path2D();
    crescent.arc(0, 0, r, 0.895, TAU - 0.895);
    crescent.arc(0.45 * r, 0, 0.8 * r, TAU - 1.351, 1.351, true);
    crescent.closePath();
    pen(ctx, crescent, colour, true, 1);
  },
  temple(ctx, r, colour) {
    // A stepped gopuram
    pen(ctx, polygon([[-1, 0.9], [1, 0.9], [1, 0.4], [0.68, 0.4], [0.68, -0.1], [0.36, -0.1], [0.36, -0.9], [-0.36, -0.9], [-0.36, -0.1], [-0.68, -0.1], [-0.68, 0.4], [-1, 0.4]], r), colour, true, 1);
  },
  school(ctx, r, colour) {
    // A flag on its pole
    const flag = new Path2D();
    flag.moveTo(-0.5 * r, 1 * r);
    flag.lineTo(-0.5 * r, -1 * r);
    flag.lineTo(0.9 * r, -0.45 * r);
    flag.lineTo(-0.5 * r, 0.1 * r);
    pen(ctx, flag, colour, true, 1.2);
  },
  bungalow(ctx, r, colour) {
    pen(ctx, polygon([[0, -1], [1, -0.1], [0.75, -0.1], [0.75, 0.85], [-0.75, 0.85], [-0.75, -0.1], [-1, -0.1]], r), colour, true, 1);
  },
  standing(ctx, r, colour) {
    pen(ctx, circle(0, 0, r * 0.5), colour, true, 0.6);
  },
};

/** Draws the symbol for `kind` at screen point (x, y); a plain dot where the kind has none. */
export function drawIcon(ctx: CanvasRenderingContext2D, kind: FeatureKind, x: number, y: number, r: number, colour: string) {
  ctx.save();
  ctx.translate(x, y);
  (PAINTERS[kind] ?? PAINTERS.standing!)(ctx, r, colour);
  ctx.restore();
}

/** The player: an arrow pointing the way the camera looks, `bearing` in screen radians. */
export function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, bearing: number, r: number, colour: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bearing);
  pen(ctx, polygon([[1.1, 0], [-0.8, 0.75], [-0.35, 0], [-0.8, -0.75]], r), colour, true, 1);
  ctx.restore();
}

/** What a layer's row in the legend shows: the symbol the layer draws, or a stroke of its ground. */
export function drawSwatch(ctx: CanvasRenderingContext2D, layer: LayerId, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  ctx.lineCap = 'round';

  const line = (colour: string, width: number, dash: number[] = [], casing?: string) => {
    ctx.setLineDash([]);

    if (casing) {
      ctx.strokeStyle = casing;
      ctx.lineWidth = width + 2;
      ctx.beginPath();
      ctx.moveTo(2, cy + 3);
      ctx.bezierCurveTo(w * 0.35, cy - 7, w * 0.6, cy + 8, w - 2, cy - 3);
      ctx.stroke();
    }

    ctx.setLineDash(dash);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(2, cy + 3);
    ctx.bezierCurveTo(w * 0.35, cy - 7, w * 0.6, cy + 8, w - 2, cy - 3);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  switch (layer) {
    case 'terrain':
      ctx.strokeStyle = 'rgba(190,210,185,0.55)';
      ctx.lineWidth = 1;

      for (const k of [3.5, 6.5, 9.5]) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, k * 1.5, k * 0.85, 0, 0, TAU);
        ctx.stroke();
      }

      break;

    case 'canopy':
    case 'understory': {
      const colour = layer === 'canopy' ? PALETTE.canopy : PALETTE.understory;
      ctx.fillStyle = `rgba(${colour.join(',')},${layer === 'canopy' ? 0.85 : 0.6})`;

      for (const [x, y, r] of [[-5, 1, 4.5], [1, -2, 5], [6, 2, 4], [0, 4, 3.5]] as const) {
        ctx.beginPath();
        ctx.arc(cx + x, cy + y, r, 0, TAU);
        ctx.fill();
      }

      break;
    }

    case 'water':
      ctx.fillStyle = PALETTE.water;
      ctx.strokeStyle = PALETTE.waterEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10, 6, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      break;

    case 'paths':
      line(PALETTE.trail, 2.2, [], PALETTE.roadCasing);
      break;

    case 'town':
      ctx.fillStyle = PALETTE.houseLit;
      ctx.strokeStyle = PALETTE.houseEdge;
      ctx.lineWidth = 1;
      ctx.fillRect(cx - 9, cy - 4, 8, 7);
      ctx.strokeRect(cx - 9, cy - 4, 8, 7);
      ctx.fillStyle = PALETTE.houseDark;
      ctx.fillRect(cx + 1, cy - 1, 8, 6);
      ctx.strokeRect(cx + 1, cy - 1, 8, 6);
      break;

    case 'props':
      drawIcon(ctx, 'site', cx, cy, 6, PALETTE.prop);
      break;

    case 'viewpoints':
      drawIcon(ctx, 'viewpoint', cx, cy, 7, PALETTE.viewpoint);
      break;

    case 'encounters':
      drawIcon(ctx, 'dholes', cx, cy, 6.5, PALETTE.encounter);
      break;

    case 'npcs':
      line(PALETTE.person, 1.6, [2, 3]);
      break;

    case 'vehicles':
      line(PALETTE.vehicle, 1.8, [6, 3]);
      break;

    case 'player':
      drawArrow(ctx, cx, cy, -Math.PI / 2, 6, PALETTE.player);
      break;
  }
}
