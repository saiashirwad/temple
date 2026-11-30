import type { Solid } from '../../src/render/geo.ts';
import { specimens } from '../../src/world/vegetation/specimens.ts';
import { gzipSync } from 'node:zlib';
import { kerbPlacements } from '../../src/world/trail/footpath.ts';
import { plansClear } from '../../src/content/npc-plans.ts';
import { bindStorySpeakers } from '../../src/world/journey.ts';
import { surfacePlanting } from '../../src/world/vegetation/surface-placement.ts';
import { buildTown } from '../../src/world/town/build.ts';
import { landMap } from '../../src/world/town/town.ts';
import { grassField } from '../../src/world/vegetation/grass-field.ts';
import { plantAll } from '../../src/world/vegetation/planting.ts';
import { meadowPlaces } from '../../src/world/vegetation/meadow.ts';
import { placementTable } from '../../src/world/vegetation/placement-table.ts';
import type { LayoutDirectory, WorldLayout } from '../../src/world/layout.ts';
import { trunkRadius } from './specimen-pack.ts';
import { bakeTown } from './town-pack.ts';
import { writePack } from './pack.ts';

export function encodeWorldLayout({ plans, lineup, interests, lineupInterests, placements, kerbs, land, grassField: field }: WorldLayout) {
  const { counts, catalog, canopy, ground, rows, cells, members, trunks, radii, cover } = placements;

  const directory: LayoutDirectory = { counts, catalog, canopy, ground, plans, lineup, interests, lineupInterests, width: land.width, height: land.height,
    grassBytes: field.byteLength, kerbs: kerbs.length, cells: cells.length, trunks: trunks.length, coverCells: cover.cells.length, circles: cover.circles.length / 3 };

  return writePack(6, directory, [rows, cells, members, trunks, cover.cells, kerbs, land.pixels, radii, cover.circles, field]);
}

export function bakeWorldLayout(level = 9, seed?: number) {
  const town = buildTown();
  const { village, gaps, solids, feet } = town;
  const land = landMap();
  const planted = plantAll(village.homes, gaps, village.tulsi, { seed });
  const options = { seed, excluded: planted.excluded };
  planted.plants.push(...surfacePlanting(town.buildings.meshes, options));
  const grass = meadowPlaces(land.pixels, planted.walked, options);
  const metrics = new Map<string, number>();

  const placements = placementTable(planted, grass, s => {
    if (!metrics.has(s.id)) metrics.set(s.id, trunkRadius(s.build()));

    return metrics.get(s.id)!;
  });

  const logSizes = new Map(specimens.logs.map(s => [s.id, s.build().fallenTrunk!]));
  const windfalls: Solid[] = [];

  for (const p of planted.plants) {
    const size = logSizes.get(p.specimen.id);

    if (!size) continue;
    const half = size[0] * p.scale * 0.5, radius = size[1] * p.scale;
    windfalls.push({ kind: 'box', yaw: p.yaw, h: [radius * 0.8, radius * 0.8, half],
      c: [p.at[0] + Math.sin(p.yaw) * half, p.at[1] + radius * 0.7, p.at[2] + Math.cos(p.yaw) * half] });
  }

  const plans = plansClear(village.tulsi, village.seats, solids, feet);
  const lineup = plansClear(village.tulsi, village.seats, solids, feet, true);

  const source = gzipSync(encodeWorldLayout({ plans, lineup, interests: bindStorySpeakers(plans), lineupInterests: bindStorySpeakers(lineup), placements, land, grassField: grassField(land.pixels, planted), kerbs: kerbPlacements() }), { level });

  return { source, assets: new Map([['town.bin', bakeTown({ ...town, solids: [...solids, ...windfalls] }, level)]]) };
}
