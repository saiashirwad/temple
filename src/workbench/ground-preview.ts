import { placementTable } from '../world/vegetation/placement-table.ts';
import type { SpecimenPack } from '../render/specimen-pack.ts';
import type { createScene } from '../game/scene.ts';
import { grassExtent, grassSamples } from '../content/grass.ts';
import { grassField } from '../world/vegetation/grass-field.ts';
import { Q } from '../render/quality.ts';
import { authored, stretchWear, type GroundData } from '../world/authored-ground.ts';
import { groundSamples } from '../world/ground-samples.ts';
import type { WorldLayout } from '../world/layout.ts';
import { heightAt } from '../world/terrain.ts';
import type { TownData } from '../world/town/load.ts';
import { kerbPlacements } from '../world/trail/footpath.ts';
import { TRAIL_MAP, baseTrailWear, trailAt, trailNear, trailWear } from '../world/trail/trail.ts';
import { meadowPlaces } from '../world/vegetation/meadow.ts';
import { surfacePlanting } from '../world/vegetation/surface-placement.ts';
import { plantAll } from '../world/vegetation/planting.ts';
import { editedHeight, type Brush } from './scenarios/world.edit.ts';

type Scene = Awaited<ReturnType<typeof createScene>>;

export function groundPreview(scene: Scene, layout: WorldLayout, town: TownData, pack: SpecimenPack) {
  const output = scene.groundPreview!;
  let canopy: ReturnType<typeof plantAll> | undefined;
  let trailPixels: Uint8ClampedArray | undefined;

  async function pathPicture(data: GroundData, brush: Brush) {
    const { nx, nz, lo, res } = TRAIL_MAP;

    if (!trailPixels) {
      const picture = await output.trailPicture;

      if (!(picture instanceof ImageBitmap)) throw new Error('Trail preview requires a decoded bitmap.');
      const context = new OffscreenCanvas(nx, nz).getContext('2d')!;
      context.drawImage(picture, 0, 0);
      trailPixels = context.getImageData(0, 0, nx, nz).data;
    }

    const near = trailNear(...brush.centre, brush.radius);
    const { x, z } = trailAt(near.along);
    const reach = brush.radius + 3;
    const left = Math.max(0, Math.floor((x - reach - lo[0]) / res));
    const top = Math.max(0, Math.floor((z - reach - lo[1]) / res));
    const width = Math.min(nx - left, Math.ceil(2 * reach / res) + 2);
    const height = Math.min(nz - top, Math.ceil(2 * reach / res) + 2);
    const pixels = new Uint8Array(width * height * 4);

    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const src = ((top + j) * nx + left + i) * 4, dst = (j * width + i) * 4;
        pixels.set(trailPixels.subarray(src, src + 4), dst);

        if (!pixels[dst]) continue;
        const { along } = trailNear(lo[0] + (left + i + 0.5) * res, lo[1] + (top + j + 0.5) * res, 4);
        const wear = stretchWear(baseTrailWear(along), along, data.stretches);
        pixels[dst] = Math.round(pixels[dst] * (0.34 + 0.66 * wear) / (0.34 + 0.66 * trailWear(along)));
      }
    }

    output.trailTex.write(pixels, { origin: [left, top], size: [width, height] });
    output.trailTex.generateMipmaps();
  }

  return {
    view: scene.view,
    async apply(data: GroundData, brush: Brush) {
      const height = (x: number, z: number) => editedHeight(data, x, z);

      const { homes, tulsi } = town.village;
      const options = { masks: data.masks };

      if (!canopy || brush.tool !== 'path') canopy = plantAll(homes, town.gaps, tulsi, options);
      const planted = canopy;
      // Crown shade extends beyond the painted tree cells. Limit the upload to the affected ground.
      const margin = Math.ceil(brush.radius) + 18;
      const centre = brush.tool === 'path' ? trailAt(trailNear(...brush.centre, brush.radius).along) : { x: brush.centre[0], z: brush.centre[1] };
      const left = Math.max(0, Math.floor(centre.x + grassExtent - margin));
      const top = Math.max(0, Math.floor(centre.z + grassExtent - margin));
      const width = Math.min(grassSamples, Math.ceil(centre.x + grassExtent + margin + 1)) - left;
      const depth = Math.min(grassSamples, Math.ceil(centre.z + grassExtent + margin + 1)) - top;

      if (width > 0 && depth > 0) {
        const field = grassField(layout.land.pixels, planted, undefined, data, height, { x: left, z: top, width, height: depth });
        output.updateGrass(field, left, top, width, depth);
      }

      if (brush.tool === 'terrain') output.samples.write(groundSamples(Q.groundN, height).buffer);

      if (brush.tool !== 'vegetation') {
        output.placeKerbs(kerbPlacements(s => stretchWear(baseTrailWear(s), s, data.stretches), height));
      }

      if (brush.tool === 'path') await pathPicture(data, brush);

      if (brush.tool !== 'path') {
        const grass = meadowPlaces(layout.land.pixels, planted.walked, { ...options, excluded: planted.excluded });

        if (data.heights !== authored.heights) {
          for (const list of [planted.trees, planted.far, planted.plants, grass]) {
            for (const { at } of list) at[1] += height(at[0], at[2]) - heightAt(at[0], at[2]);
          }
        }

        planted.plants.push(...surfacePlanting(town.buildings.meshes, { ...options, excluded: planted.excluded }, height));
        const table = placementTable(planted, grass, s => pack.metrics.get(s.id)!.trunk);
        await output.vegetation(table, scene.view.pose.target[0], scene.view.pose.target[2]);

        return { trees: planted.trees.length + planted.far.length, plants: planted.plants.length, grass: grass.length };
      }

      return { metres: data.stretches.at(-1)?.metres, wear: brush.strength };
    },
  };
}

export type GroundPreview = ReturnType<typeof groundPreview>;
