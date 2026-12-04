import type { images } from '@typegpu/kit';
import { treeForms, type TreeSpecies } from '../../content/trees.ts';
import { rng } from '../../math/random.ts';

export const SPRAY = 64;
export const speciesOrder = Object.keys(treeForms).filter((key): key is TreeSpecies => Object.hasOwn(treeForms, key));
const cache = new Map<TreeSpecies, images.DecodedImage>();

/** Paint a shoot in UV space. The pointed blades taper at each end, fold
 * either side of their midrib, and overlap the petiole at their base. */
export function leafSpray(species: TreeSpecies) {
  const cached = cache.get(species);

  if (cached) return cached;
  const form = treeForms[species];
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const image = { width: size, height: size, pixels };
  cache.set(species, image);

  if (form.blade[0] === 0) return image;
  const r = rng(921 + speciesOrder.indexOf(species));
  const stemX = (y: number) => 0.5 + 0.045 * Math.sin(3.7 * y);

  function paint(x: number, y: number, light: number, warm: number, alpha: number) {
    const i = 4 * (y * size + x);
    pixels[i] = Math.min(255, light * warm);
    pixels[i + 1] = Math.min(255, light);
    pixels[i + 2] = Math.min(255, light * (1.03 - warm * 0.13));
    pixels[i + 3] = Math.max(pixels[i + 3]!, Math.round(255 * alpha));
  }

  function stem(x0: number, y0: number, x1: number, y1: number) {
    const steps = Math.ceil(size * Math.hypot(x1-x0, y1-y0));

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      paint(Math.floor((x0 + (x1-x0)*t)*size), Math.floor((y0+(y1-y0)*t)*size), 164, 1.12, 1);
    }
  }

  function blade(x0: number, v: number, dx: number, dy: number, width: number, taper: number) {
    const brightness = 169 + 76 * r();

    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - x0, w = (y + 0.5) / size - v;
      const t = (u * dx + w * dy) / (dx * dx + dy * dy);

      if (t <= 0 || t >= 1) continue;
      const cross = (w * dx - u * dy) / Math.hypot(dx, dy);
      const rib = cross - Math.sin(t * Math.PI) * width * 0.22;
      const radius = width * Math.pow(Math.sin(Math.PI * t ** taper), species === 'peepal' ? 1.45 : 0.70);
      const alpha = Math.min(1, (radius - Math.abs(rib)) * size + 0.5);

      if (alpha <= 0) continue;
      const vein = 1 - Math.min(1, Math.abs(Math.sin(30 * t - Math.abs(rib) * 60)) * 7);
      const light = brightness + (rib > 0 ? 9 : -12) + vein * 12 + 18 * Math.max(0, 1 - Math.abs(rib) * size);
      paint(x, y, light, 0.98 + t * 0.06, alpha);
    }
  }

  if (species === 'papaya') {
    // Seven deeply divided lobes meet at the petiole. Subsidiary points give
    // each lobe its own toothed margin and leave sky between the larger ribs.
    for (let j = 0; j < 7; j++) {
      const a = (j - 3) * .71;
      const dx = Math.sin(a) * .47, dy = -Math.cos(a) * .48;
      blade(.50,.51,dx,dy,.056,.85);

      for (let t = .3; t <= .75; t += .22) for (const side of [-1, 1]) {
        blade(.5+t*dx,.51+t*dy, dx*.21 - side*dy*.19,dy*.21 + side*dx*.19,.023,.9);
      }
    }

    return image;
  }

  if (species === 'coconut' || species === 'areca' || species === 'screwpine') {
    // A continuous folded strap. The rachis and each leaflet already have
    // their own curved mesh; UV y runs from its attachment to the free tip.
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = y / (size-1), u = (x+.5)/size - .5;
      const edge = .49 - .25*v**5 - .035*Math.cos(v*19);
      const rib = Math.exp(-Math.abs(u)*32);
      const fibre = Math.sin(u*145 + v*4);
      const light = 211 + rib*28 + fibre*7 + (u > 0 ? 12 : -20);
      paint(x,y,light,1,Math.max(0,Math.min(1,(edge-Math.abs(u))*size+.5)));
    }

    return image;
  }

  if (species === 'gulmohar' || species === 'drumstick' || species === 'irul') {
    // Bipinnate foliage branches again within each pinna. The texture spans
    // an entire leaf, retaining many small leaflets on a four-triangle shoot.
    stem(.5,.99,.5,.04);

    for (let j = 0; j < 5; j++) for (const side of [-1,1]) {
      const y = .96 - j*.166, dx = side * (.46 - j*.046);
      stem(.5,y,.5+dx,y-.15);

      for (let k = 1; k < 7; k++) for (const facing of [-1,1]) {
        const t = k / 7;
        blade(.5+dx*t,y-.15*t,dx*.13,-.03+facing*.043,.015,species === 'drumstick' ? 1.3 : .9);
      }
    }

    return image;
  }

  // A flush of simple leaves fans from a short shoot. Compound leaves keep a
  // continuous rachis with opposite leaflets and clear gaps between pairs.
  const fan = species === 'silk-cotton' || species === 'alstonia' || species === 'rubber';
  const pinnate = ['rosewood', 'tamarind'].includes(species);

  if (fan) {
    const count = species === 'rubber' ? 3 : 7;
    stem(.5,.99,.5,.78);

    for (let j = 0; j < count; j++) {
      const a = (j / (count-1) - .5) * 2.62;
      blade(.5,.78, Math.sin(a)*.45, -Math.cos(a)*.74, species === 'rubber' ? .09 : .055, .92);
    }
  } else {
    const pairs = pinnate ? form.pairs : species === 'teak' ? 1 : species === 'mango' ? 4 : 3;
    const terminal = pinnate ? .20 : .43;

    for (let y = terminal; y < .99; y += .006) stem(stemX(y), y, stemX(y+.006), y+.006);
    blade(stemX(terminal), terminal, .018, .014-terminal, pinnate ? .045 : .098, .9);

    for (let i = 0; i < pairs; i++) for (const side of [-1, 1]) {
      const v = .92 - (i + (pinnate ? 0 : side * .18)) / pairs * (.92-terminal);
      const span = .37 + r() * .09;
      const dy = pinnate ? -.07 - r()*.09 : -.29 - r()*.18;
      const width = pinnate ? Math.min(.123, .44/pairs) : span * form.blade[1] / form.blade[0] * .68;
      blade(stemX(v), v, side * span * (.66 + .34 * v), Math.max(.018-v,dy), width, species === 'cashew' ? 1.5 : species === 'peepal' ? .55 : .94);
    }
  }

  return image;
}
