import { windCharacter } from '../../src/content/wind.ts';
import { P, type Builder, type V3 } from '../../src/render/geo.ts';
import { SPRAY } from '../../src/world/vegetation/leaf-spray.ts';

const leafSurfaces = new Set<number>([P.FROND, P.LEAVES, P.BANANA, P.GRASS, P.CROTON, P.FLOWER, P.VEINED_LEAF]);
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Pairs of weights fit exactly in the kit's half-float UV stream.
 * Amplitudes are local metres at full gust. Phase is a fraction of a cycle. */
export function packWindVertex(weights: Uint16Array, i: number, stem: number, branch: number, edge: number, phase: number) {
  weights[i*2] = Math.round(clamp(stem / 0.20)*63) * 32 + Math.round(clamp(phase)*31);
  weights[i*2+1] = Math.round(clamp(branch / 0.33)*63) * 32 + Math.round(clamp(edge / 0.07)*31);
}

export function specimenWind(id: string, mesh: ReturnType<Builder['model']>['meshes'][number], crown: V3, reach: number, radius: number) {
  const profile = windCharacter(id);
  const palm = /^tree\/(areca|coconut)\b/.test(id);
  const rigidAxis = palm || id.startsWith('plant/banana');
  const platform = id.startsWith('tree/banyan');
  const grass = id.startsWith('meadow/');
  const weights = new Uint16Array(mesh.uvs.length);
  const { positions, uvs, uvs1, extra } = mesh;
  const thick = 1 / (1 + radius * radius * 2);
  const height = Math.max(0.15, crown[1]);

  for (let i = 0; i < weights.length / 2; i++) {
    const x = positions[3*i]!, y = positions[3*i+1]!, z = positions[3*i+2]!;
    const h = clamp(y / height);
    const pat = Math.round(extra!.pat![i]!);
    const leaf = pat >= SPRAY || leafSurfaces.has(pat);
    const stone = platform && (pat === P.LATERITE || pat === P.GRANITE);
    const u = uvs[i*2]!, v = uvs[i*2+1]!;
    const tag = uvs1?.[i*2+1] ?? 0;
    // Follow the leaning central axis. Adjacent wood and leaf vertices inherit
    // one continuous scaffold field even on meshes without authored blade ribs.
    const dx = x - crown[0] * h, dz = z - crown[2] * h;
    const radial = clamp(Math.hypot(dx, dz) / reach);
    const scaffold = rigidAxis ? 0 : radial * clamp(h * 3);
    const arm = tag ? uvs1![i*2]! : scaffold;
    const phase = tag ? tag - 1 : 0.5 + 0.5 * Math.sin(dx * 0.67 + dz * 0.81);
    const bladeTip = pat >= SPRAY && !tag ? 1 - v : v;
    const margin = pat === P.BANANA && tag ? Math.abs(2*u-1) : clamp(bladeTip);
    const edge = leaf ? margin * profile.edge : 0;
    const stem = stone ? 0 : h*h*(3-2*h) * thick * profile.stem;
    const branch = stone ? 0 : arm*arm * profile.branch;
    packWindVertex(weights, i, stem, branch, grass ? 0.07 * h * clamp(v) : edge, phase);
  }

  return weights;
}
