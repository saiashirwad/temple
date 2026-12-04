// The places beside the forest path stand off it, keep it clear, and keep the forest off them
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trailSites } from '../src/content/jungle.ts';
import { Builder } from '../src/render/geo.ts';
import { heightAt } from '../src/world/terrain.ts';
import { FALLS, SITES, buildTrailSites, siteFree } from '../src/world/trail/trail-sites.ts';
import { trailNear, trailWidth } from '../src/world/trail/trail.ts';

const built = () => {
  const b = new Builder(true);
  buildTrailSites(b);

  return b;
};

test('every place is just off the path, within a few steps of it', () => {
  for (const [name, s] of Object.entries(SITES)) {
    const d = trailNear(s.x, s.z, 40).distance;
    assert.ok(d > trailWidth(s.along) / 2 + 0.8 && d < 16, `${name} ${d.toFixed(1)} m from the path`);
  }

  const pool = trailNear(...FALLS.pool, 40).distance;
  assert.ok(pool > 4 && pool < 20, `pool ${pool.toFixed(1)} m from the path`);
});

test('nothing solid stands on the path', () => {
  for (const s of built().solids) {
    // A cylinder by its rim; a box by its corners and the middles of its long sides
    const points: [number, number, number][] = s.kind === 'cyl' ? [[s.c[0], s.c[2], s.r]] : [-1, 0, 1].flatMap((u) => [-1, 1].map((v): [number, number, number] => {
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), lx = v * s.h[0], lz = u * s.h[2];

      return [s.c[0] + lx * c + lz * n, s.c[2] - lx * n + lz * c, 0];
    }));

    for (const [x, z, reach] of points) {
      const near = trailNear(x, z, 30);
      assert.ok(near.distance - reach > trailWidth(near.along) / 2 + 0.2, `solid at ${x.toFixed(1)}, ${z.toFixed(1)} on the path`);
    }
  }
});

test('trees and plants leave the places clear', () => {
  for (const [name, s] of Object.entries(SITES)) {
    assert.equal(siteFree(s.x, s.z), false, `a tree may grow on ${name}`);
    assert.equal(siteFree(s.x, s.z, 0, true), false, `a plant may grow on ${name}`);
  }

  assert.equal(siteFree(...FALLS.pool, 0, true), false);
  assert.equal(siteFree(500, 500), true);
});

test('the brook drops a real height into a pool that sits on its ground', () => {
  const drop = FALLS.top - FALLS.water;
  assert.ok(drop > 1.2 && drop < 3.5, `drop ${drop.toFixed(2)} m`);
  assert.ok(FALLS.water > heightAt(...FALLS.pool), 'pool under the ground');
  assert.ok(FALLS.water - heightAt(...FALLS.pool) < 0.5, 'pool floating');
});

test('the fungus glows faintly, far below a firefly, and building is deterministic', () => {
  const glow = trailSites.log.glow;
  assert.ok(glow[0] + glow[1] + glow[2] < 1 && glow[1] > glow[0] && glow[1] > glow[2]);
  const a = built().model(), b = built().model();
  const verts = (m: typeof a) => m.meshes.reduce((n, mesh) => n + mesh.positions.length / 3, 0);
  assert.equal(verts(a), verts(b));
  assert.ok(a.meshes.some((m) => m.material.emission[1] === glow[1]));
});
