import { windCharacter } from '../content/wind.ts';
import type { instances, OrbitCamera } from '@typegpu/kit';
import { d, std, type TgpuRoot } from 'typegpu';
import { handoffPhase } from './foliage-handoff.ts';
import { Q } from './quality.ts';
import { heroTreeDistances, heroTreeSpots } from '../content/hero-trees.ts';
import { yawQ } from '../math/quat.ts';
import { ROW_WORDS, type Placements } from '../world/layout.ts';
import type { V3 } from './geo.ts';
import { treeFile, treeAtlas, treeMesh, treeWind, type TreeAsset, type MeshTier } from './hero-tree-assets.ts';
import { moduleSet, portraitSet } from './hero-tree-shading.ts';

export function heroPlacements(p: Placements) {
  const used = new Set<number>();

  const trees = heroTreeSpots.map(({ species, x, z }) => {
    let nearest = -1,
      best = Infinity;

    for (let i = 0; i < p.counts.far + p.counts.trees; i++) {
      const r = i * ROW_WORDS;
      const distance = (p.rows[r] - x) ** 2 + (p.rows[r + 2] - z) ** 2;

      if (distance < best && !used.has(i)) {
        nearest = i;
        best = distance;
      }
    }

    used.add(nearest);
    const r = nearest * ROW_WORDS;

    const at: V3 = [p.rows[r], p.rows[r + 1], p.rows[r + 2]];

    return {
      species,
      at,
      yaw: 2 * Math.atan2(p.rows[r + 4], p.rows[r + 5]),
    };
  });

  return { trees, used };
}

type Tree = ReturnType<typeof heroPlacements>['trees'][number];

function socket(tree: Tree, x: number, y: number, z: number): V3 {
  const c = Math.cos(tree.yaw),
    s = Math.sin(tree.yaw);

  return [tree.at[0] + c * x + s * z, tree.at[1] + y, tree.at[2] + c * z - s * x];
}

// The streamed tiers can finish on different frames. Their weights partition
// the same four samples even while a newly available mesh takes over.
function coverageBand(eye: OrbitCamera, rows: { position(i: number): d.v3f; start(i: number): number; weight(i: number): number }) {
  const from = (i: number) => {
    'use gpu';

    return std.distance(eye.uniform.$.position, rows.position(i)) + rows.start(i) - 0.5 + handoffPhase.$;
  };

  const to = (i: number) => {
    'use gpu';

    return from(i) + rows.weight(i);
  };

  return { cull: true, eye, fade: 1, from, to };
}

export async function createHeroTrees(
  root: TgpuRoot,
  placements: Tree[],
  view: OrbitCamera,
  register: (render: instances.Renderer) => Promise<() => void>,
) {
  let disposed = false,
    textureBytes = 0;

  type Resource = { destroy(): void };

  const owned = new Set<Resource>();

  function own<T extends Resource>(item: T) {
    if (disposed) {
      item.destroy();
      throw new Error('Tree scene closed');
    }

    owned.add(item);

    return item;
  }

  type Atlas = Awaited<ReturnType<typeof treeAtlas>>;

  const textures = new Map<string, { ready: Promise<Atlas>; users: number }>();

  function acquire(name: string, srgb: boolean) {
    let entry = textures.get(name);

    if (!entry) {
      const ready = treeAtlas(root, name, srgb).then((texture) => {
        textureBytes += texture.bytes;

        return texture;
      });

      entry = { ready, users: 0 };
      textures.set(name, entry);
    }

    const shared = entry;
    shared.users++;

    return {
      ready: shared.ready,
      destroy() {
        if (--shared.users > 0) return;
        textures.delete(name);
        void shared.ready.then(
          (texture) => {
            textureBytes -= texture.bytes;
            texture.destroy();
          },
          () => {},
        );
      },
    };
  }

  const { nearEnd, nearFade, midMinimum } = heroTreeDistances;
  const midEnd = Math.max(midMinimum, Q.lod) + Q.lodFade / 2;

  const groups = await Promise.all(
    [...new Set(placements.map((p) => p.species))].map(async (species) => {
      const trees = placements.filter((p) => p.species === species);
      const asset: TreeAsset = await (await treeFile(species + '.json')).json();

      const rate = windCharacter('tree/' + species).rate;

      const [portrait, relief] = await Promise.all([
        own(acquire(species + '-portrait', true)).ready,
        own(acquire(species + '-relief', false)).ready,
      ]);

      if (disposed) throw new Error('Tree scene closed');
      const far = portraitSet(root, trees.length, portrait.view, relief.view);
      own(far.pool);
      own(far.set);

      const ids = trees.map((tree) =>
        far.set.add(far.part, {
          position: socket(tree, ...asset.centre),
          scale: [asset.span, asset.span, asset.span],
          yaw: tree.yaw,
          start: 0, weight: 1,
        }),
      );

      far.set.flush();
      own({ destroy: await register(far.set.renderer(coverageBand(view, far.set.gpu))) });
      const weights = trees.map(() => ({ near: 0, mid: 0 }));

      type Tier = { apply: (i: number, start: number, w: number) => void; flush: () => void; destroy: () => void };

      const levels: Partial<Record<MeshTier, Tier>> = {};
      const pending = new Map<MeshTier, Promise<void>>();
      const retry = { near: 0, mid: 0 };

      function load(tier: MeshTier) {
        if (pending.has(tier) || levels[tier] || performance.now() < retry[tier]) return;
        pending.set(tier, install(tier).finally(() => { pending.delete(tier); }));
      }

      async function install(tier: MeshTier) {

        const colorMap = acquire(species + '-' + tier + '-color', true);
        const surfaceMap = acquire(species + '-' + tier + '-surface', false);
        const detailMap = tier === 'near' ? acquire('bark-detail', false) : undefined;
        const resources: Resource[] = [colorMap, surfaceMap];

        if (detailMap) resources.push(detailMap);

        try {
          const [geometry, wind, color, surface, detail] = await Promise.all([
            Promise.all(asset.parts.map((p) => treeMesh(p, tier, asset))),
            treeWind(species, tier, asset),
            colorMap.ready,
            surfaceMap.ready,
            detailMap?.ready,
          ]);

          if (disposed) return;
          const meshes = geometry.map((mesh, i) => ({ ...mesh, uvs1: mesh.uvs, uvs: Float32Array.from(wind[i]!) }));
          const count = trees.length * asset.parts.reduce((n, p) => n + p.sockets.length, 0);
          const { pool, set, parts } = moduleSet(root, meshes, count, rate, 2 * asset.centre[1], midEnd - Q.lodFade, color.view, surface.view, detail?.view);
          resources.push(pool, set);

          const rows = trees.map((tree) =>
            asset.parts.flatMap((p, i) =>
              p.sockets.map(([x, y, z, sx, sy, sz, yaw]) =>
                set.add(parts[i], {
                  position: socket(tree, x, y, z),
                  rootAt: tree.at,
                  rotation: yawQ(tree.yaw + yaw),
                  scale: [sx, sy, sz],
                  start: 0, weight: 0,
                }),
              ),
            ),
          );

          resources.push({ destroy: await register(set.renderer(coverageBand(view, set.gpu))) });

          if (disposed) return;
          const tierResources = resources.splice(0).reverse();
          levels[tier] = own({
            destroy: () => {
              for (const item of tierResources) item.destroy();
            },
            apply: (i, start, w) => {
              for (const row of rows[i]) {
                set.fields.start.set(row, start);
                set.fields.weight.set(row, w);
              }
            },
            flush: () => set.flush(),
          });
        } catch (error) {
          if (!disposed) {
            retry[tier] = performance.now() + 5000;
            console.error('Streaming tree tier', species, tier, error);
          }
        } finally {
          for (const item of resources.reverse()) item.destroy();
        }
      }

      let outside = 0;

      function update(eye: V3, dt: number, lead: number) {
        let nearVisible = false;

        for (const [i, tree] of trees.entries()) {
          const vertical = eye[1] - tree.at[1];
          const clearance = vertical - Math.min(Math.max(vertical, 0), asset.centre[1] * 2);
          const distance = Math.hypot(eye[0] - tree.at[0], clearance, eye[2] - tree.at[2]);

          if (distance < midEnd + lead) void load('mid');

          if (distance < nearEnd + lead) {
            nearVisible = true;
            void load('near');
          }

          const w = weights[i],
            step = Math.min(1, dt * 3.5);

          const near = levels.near ? Math.min(1, Math.max(0, (nearEnd - distance) / nearFade)) : 0;
          const mid = levels.mid ? (1 - near) * Math.min(1, Math.max(0, (midEnd - distance) / Q.lodFade)) : 0;

          if (w.near === near && w.mid === mid) continue;

          for (const tier of ['near', 'mid'] as const) {
            const target = tier === 'near' ? near : mid;

            if (w[tier] === target) continue;
            w[tier] += Math.sign(target - w[tier]) * Math.min(step, Math.abs(target - w[tier]));

          }

          levels.near?.apply(i, 0, w.near);
          levels.mid?.apply(i, w.near, w.mid);
          far.set.fields.start.set(ids[i], w.near + w.mid);
          far.set.fields.weight.set(ids[i], Math.max(0, 1 - w.mid - w.near));
        }

        outside = nearVisible ? 0 : outside + dt;

        if (outside > 2 && levels.near) {
          owned.delete(levels.near);
          levels.near.destroy();
          delete levels.near;
        }

        far.set.flush();
        levels.near?.flush();
        levels.mid?.flush();
      }

      return {
        update,
        async prepare(eye: V3) {
          update(eye, 0, 0);
          await Promise.all(pending.values());
          update(eye, 1, 0);
        },
        inspect: () => ({ species, trees, weights, loaded: Object.keys(levels), pending: [...pending.keys()] }),
      };
    }),
  ).catch((error) => {
    disposed = true;

    for (const item of [...owned].reverse()) item.destroy();
    throw error;
  });

  let x = NaN,
    z = NaN;

  return {
    prepare: (eye: V3) => Promise.all(groups.map(group => group.prepare(eye))),
    update(eye: V3, dt: number) {
      const lead = Number.isFinite(x) ? Math.min(10, Math.hypot(eye[0] - x, eye[2] - z) / Math.max(0.001, dt)) : 0;

      for (const group of groups) group.update(eye, dt, lead);
      x = eye[0];
      z = eye[2];
    },
    inspect: () => ({ textureBytes, groups: groups.map((g) => g.inspect()) }),
    destroy() {
      disposed = true;

      for (const item of [...owned].reverse()) item.destroy();
    },
  };
}
