// The furnishing kit: every prop builds into a fresh Builder, stays inside the footprint it
// states, and the interiors content names only props, lights and rooms that exist.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Builder, type V3 } from '../src/render/geo.ts';
import { rng } from '../src/math/random.ts';
import { HOUSE_PLANS, INTERIOR_LIGHTS, INTERIOR_PROPS, PROP_MOUNT, ROOM_DRESS, type InteriorProp } from '../src/content/interiors.ts';
import { INTERIOR_KIT, placeProp, type Opts } from '../src/world/town/interior-props.ts';

/** The options the inventories pass a prop, and the ones that grow it most. */
function variants(name: InteriorProp): Opts[] {
  const out: Opts[] = [{}, { lit: true, on: true, fire: true, net: true, towel: true, chairs: 4 }];

  for (const room of Object.values(ROOM_DRESS)) for (const it of room.items) if (it.prop === name && it.opts) out.push(it.opts);

  return out;
}

function bounds(b: Builder) {
  const lo: V3 = [Infinity, Infinity, Infinity];
  const hi: V3 = [-Infinity, -Infinity, -Infinity];

  const add = (x: number, y: number, z: number) => {
    lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z);
    hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z);
  };

  for (const m of b.model().meshes) for (let i = 0; i < m.positions.length; i += 3) add(m.positions[i]!, m.positions[i + 1]!, m.positions[i + 2]!);

  for (const p of b.props) add(p.at[0], p.at[1], p.at[2]);

  return { lo, hi };
}

test('every listed prop has a builder, and every builder is listed', () => {
  assert.deepEqual(Object.keys(INTERIOR_KIT).sort(), [...INTERIOR_PROPS].sort());
  assert.deepEqual(Object.keys(PROP_MOUNT).sort(), [...INTERIOR_PROPS].sort());
});

test('every prop builds geometry inside its footprint', () => {
  const eps = 0.012;

  for (const name of INTERIOR_PROPS) {
    const spec = INTERIOR_KIT[name];

    for (const opts of variants(name)) {
      for (let seed = 1; seed <= 24; seed++) {
        const b = new Builder(true);
        spec.build(b, rng(seed * 7919 + name.length), [0, 0, 0], 0, opts);
        assert.ok(b.vertexCount > 0 || b.props.length > 0, `${name} built nothing`);
        const { lo, hi } = bounds(b);

        for (let k = 0; k < 3; k++) {
          assert.ok(lo[k]! >= spec.min[k]! - eps && hi[k]! <= spec.max[k]! + eps, `${name} seed ${seed} ${JSON.stringify(opts)}: axis ${'xyz'[k]} ${lo[k]!.toFixed(3)}..${hi[k]!.toFixed(3)} outside ${spec.min[k]}..${spec.max[k]}`);
        }
      }
    }
  }
});

test('wall props stand off the wall and floor props sit on the floor', () => {
  for (const name of INTERIOR_PROPS) {
    const spec = INTERIOR_KIT[name];

    if (PROP_MOUNT[name] === 'wall') assert.ok(spec.min[2]! >= -0.001, `${name} goes into the wall`);

    if (PROP_MOUNT[name] === 'floor' || PROP_MOUNT[name] === 'surface') assert.ok(spec.min[1]! >= -0.001, `${name} goes below its floor`);

    if (PROP_MOUNT[name] === 'ceiling') assert.ok(spec.max[1]! <= 0.001, `${name} goes into the ceiling`);
  }
});

test('lit props hand back a lamp where their light is, inside their footprint', () => {
  for (const name of INTERIOR_PROPS) {
    const spec = INTERIOR_KIT[name];

    if (!spec.lamp) continue;
    const b = new Builder(true);
    const lamp = placeProp(b, rng(3), name, [10, 1, -4], Math.PI / 2, { lit: true, on: true, fire: true });
    assert.ok(lamp, `${name} gave no lamp`);
    const l = spec.lamp({ lit: true, on: true, fire: true })!;
    // Turned a quarter: local (x, z) lands at world (z, -x) from the origin
    assert.ok(Math.abs(lamp.position[0] - (10 + l.at[2])) < 1e-6 && Math.abs(lamp.position[2] - (-4 - l.at[0])) < 1e-6, `${name} lamp misplaced`);
    assert.ok(l.at[1] >= spec.min[1]! - 0.3 && l.at[1] <= spec.max[1]! + 0.3, `${name} lamp far from the prop`);
  }
});

test('the interiors content refers only to things that exist', () => {
  const props = new Set<string>(INTERIOR_PROPS);

  for (const [kind, room] of Object.entries(ROOM_DRESS)) {
    for (const it of room.items) {
      assert.ok(props.has(it.prop), `${kind}: unknown prop ${it.prop}`);
      assert.ok(it.p > 0 && it.p <= 1, `${kind}: ${it.prop} odds ${it.p}`);
    }

    for (const l of room.lights) assert.ok(l.id in INTERIOR_LIGHTS, `${kind}: unknown light ${l.id}`);
  }

  for (const [kind, plan] of Object.entries(HOUSE_PLANS)) {
    const ids = new Set(plan.rooms.map((r) => r.id));
    assert.equal(ids.size, plan.rooms.length, `${kind}: duplicate room ids`);

    for (const room of plan.rooms) {
      assert.ok(room.kind in ROOM_DRESS, `${kind}: room ${room.id} of unknown kind`);
      assert.ok(room.x[0] < room.x[1] && room.z[0] < room.z[1], `${kind}: room ${room.id} inside out`);
      assert.ok((room.level ?? 0) < plan.heights.length, `${kind}: room ${room.id} on a floor the house hasn't`);
    }

    for (const d of plan.doors) {
      assert.ok(ids.has(d.a) && (d.b === 'out' || ids.has(d.b)), `${kind}: door ${d.a}-${d.b} to an unknown room`);
    }

    for (const list of [plan.floors, plan.walls]) {
      const sum = list.reduce((s, [, p]) => s + p, 0);
      assert.ok(Math.abs(sum - 1) < 1e-6, `${kind}: odds sum to ${sum}`);
    }
  }
});

test('a rolled room keeps to its faith, its house kind and one of each group', async () => {
  const { rollRoom } = await import('../src/world/town/interior-props.ts');
  const kinds = Object.keys(HOUSE_PLANS).filter((k): k is keyof typeof HOUSE_PLANS => Object.hasOwn(HOUSE_PLANS, k));
  const faiths = ['hindu', 'christian', 'muslim'] as const;

  for (const room of Object.keys(ROOM_DRESS).filter((k): k is keyof typeof ROOM_DRESS => Object.hasOwn(ROOM_DRESS, k))) {
    for (const house of kinds) {
      for (const faith of faiths) {
        for (let seed = 1; seed <= 20; seed++) {
          const got = rollRoom(room, house, faith, rng(seed));
          assert.deepEqual(got, rollRoom(room, house, faith, rng(seed)), 'not deterministic');

          for (const g of got) {
            const items = ROOM_DRESS[room].items.filter((it) => it.prop === g.prop);
            assert.ok(items.some((it) => (!it.faith || it.faith.includes(faith)) && (!it.kinds || it.kinds.includes(house))), `${room}/${house}/${faith}: ${g.prop} shouldn't be here`);
          }

          const groups = new Map<string, Set<string>>();

          for (const g of got) {
            const grp = ROOM_DRESS[room].items.find((it) => it.prop === g.prop && it.group)?.group;

            if (grp) groups.set(grp, (groups.get(grp) ?? new Set()).add(g.prop));
          }

          for (const [grp, set] of groups) assert.equal(set.size, 1, `${room}/${house}: two of group ${grp}`);
        }
      }
    }
  }
});

test('wall wear builds on the wall face and darkens the wall', async () => {
  const { dampFoot, sootAbove } = await import('../src/world/town/interior-props.ts');
  const { INTERIOR_WALLS } = await import('../src/content/interiors.ts');
  const b = new Builder(true);
  dampFoot(b, rng(2), [0, 0, 0], 0, INTERIOR_WALLS.lime, 3);
  sootAbove(b, rng(3), [1, 0, 0], 0, INTERIOR_WALLS.paleBlue, 1.6);
  const { lo, hi } = bounds(b);
  assert.ok(lo[2] >= -1e-6 && hi[2] < 0.01, 'off the wall face');
  assert.ok(lo[1] >= -1e-6 && hi[1] < 2.2, 'out of reach');
  assert.equal(b.solids.length, 0, 'wear is not solid');
});
