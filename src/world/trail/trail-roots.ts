// Roots across the forest path. Feet and the monsoon runoff carry the soil off the tread, and
// the lateral roots of the trees beside it come up through it: a hand's thickness where they
// leave the verge, thinning to a finger as they cross, mostly still buried, polished on top
// where feet land on them. Visual only: a few centimetres proud, the walker rides over them.
import { Builder, hex, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { M } from '../../content/world.ts';
import { heightAt } from '../terrain.ts';
import { TRAIL_LENGTH, trailAt, trailWear, trailWidth } from './trail.ts';
import { treadFree } from './footpath.ts';
import { INTEREST } from './jungle.ts';

// Root bark is darker and redder than the trunk's, often caked with laterite soil
const ROOT: Mat[] = [0x4a3828, 0x3e3024, 0x5a3e2a, 0x54402e].map(h => ({ ...M.wood, color: hex(h) }));

export function trailRoots(b: Builder) {
  const r = rng(919);

  // From where the path enters the forest; roots come up most where the path is most walked
  for (let s = 150; s < TRAIL_LENGTH - 15; s += 5 + r() * 14) {
    if (r() > 0.25 + trailWear(s) * 0.55) continue;
    const p = trailAt(s);
    const half = trailWidth(s) / 2;
    const side = r() < 0.5 ? -1 : 1;
    // The tree stands off the verge; its roots fan out from a point at the tread's edge
    const out = half + 0.3 + r() * 0.9;
    const cx = Math.cos(p.heading), cz = -Math.sin(p.heading), hx = Math.sin(p.heading), hz = Math.cos(p.heading);
    const ox = p.x + cx * side * out, oz = p.z + cz * side * out;

    if (!treadFree(ox, oz) || !treadFree(p.x, p.z) || INTEREST.some(it => it.low && Math.hypot(it.x - p.x, it.z - p.z) < it.r)) continue;
    const mat = ROOT[Math.floor(r() * ROOT.length)]!;

    for (let k = 0, n = 1 + Math.floor(r() * 3); k < n; k++) {
      // Across the tread at a slant, some reaching the far edge, some dying out mid-path
      const slant = (r() - 0.5) * 1.3;
      const reach = out + half * (0.2 + r() * 1.4);
      const girth = 0.03 + r() * 0.04;
      const bend = (r() - 0.5) * 0.5;
      const pts: V3[] = [], radii: number[] = [];

      for (let i = 0, m = 6; i <= m; i++) {
        const t = i / m;
        const a = -side * t * reach, along = Math.tan(slant) * t * reach + bend * Math.sin(t * Math.PI);
        const x = ox + cx * a + hx * along, z = oz + cz * a + hz * along;
        const rad = girth * (1 - t * 0.7);
        // Mostly buried: a third of it shows on the tread, more where it leaves the bank
        pts.push([x, heightAt(x, z) + rad * (0.35 - t * 0.25) + (i === 0 ? rad * 0.4 : 0), z]);
        radii.push(rad);
      }

      // Dives back into the soil at its tip
      const last = pts[pts.length - 1]!;
      last[1] -= radii[radii.length - 1]! * 1.2;
      b.sweep(mat, pts, radii, 5);
    }
  }
}
