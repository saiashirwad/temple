import { bakeColliders } from './static-colliders.ts';
import { PROP_WORDS } from '../../src/world/town/props.ts';
import { FAR_LAMPS } from '../../src/world/trail/jungle.ts';
import { gzipSync } from 'node:zlib';
import { buildTown } from '../../src/world/town/build.ts';
import type { TownDirectory } from '../../src/world/town/load.ts';
import { lantern } from '../../src/world/trail/lantern.ts';
import { autoOccupants, scooterOccupants, busOccupants } from '../../src/world/town/vehicle-meshes.ts';
import { provisionShutter } from '../../src/world/town/street.ts';
import { collisionLand } from './collision-land.ts';
import { writePack } from './pack.ts';

// Adjacent triangle indices differ by only a few vertices. Unsigned deltas wrap
// at zero and sum back to the original uint32 indices in the decoded buffer.
const indexDeltas = (indices: Uint32Array) => Uint32Array.from(indices, (v, i) => v - (indices[i - 1] ?? 0));

export function bakeTown(level: number) {
  const town = buildTown();
  const arrays: ArrayBufferView[] = [];
  const models: TownDirectory['render']['models'] = [];

  function add(model: typeof town.buildings) {
    const id = models.length;
    models.push(model.meshes.map(m => {
      arrays.push(m.positions, m.normals, m.uvs, m.extra!.pat!, m.extra!.col!, indexDeltas(m.indices));

      return { vertices: m.positions.length / 3, indices: m.indices.length, material: m.material };
    }));

    return id;
  }

  const { solids, feet, gaps, village, placed, lamps, streetLights } = town;

  const propRows = new Float32Array(placed.length * PROP_WORDS);
  const groups = new Map<string, number[]>();
  placed.forEach((p, id) => {
    propRows.set([...p.at, ...p.scale, Math.sin(p.yaw / 2), Math.cos(p.yaw / 2), ...(p.color ?? [-1, -1, -1])], id * PROP_WORDS);
    const group = groups.get(p.name);

    if (group) group.push(id);
    else groups.set(p.name, [id]);
  });
  const props = [...groups].map(([name, ids]) => ({ name, ids }));

  const render = { buildings: add(town.buildings), flames: add(town.flames), lantern: add(lantern()),
    occupants: { auto: add(autoOccupants()), scooter: add(scooterOccupants()), bus: add(busOccupants()) },
    shutter: add(provisionShutter()),
    props, propWords: propRows.length, lamps, streetLights, models, wicks: wicksOf(lamps), farLights: [...lamps.filter(l => Math.hypot(l.position[0], l.position[2]) < 200).map(l => ({ at: l.position, color: l.color, strength: Math.min(14, Math.max(4, l.intensity * 3)) })), ...FAR_LAMPS] };

  const land = collisionLand().map(m => {
    arrays.push(m.positions, indexDeltas(m.indices));

    return { positions: m.positions.length, indices: m.indices.length };
  });

  const staticColliders = bakeColliders(solids, placed);
  arrays.push(staticColliders, propRows);
  const directory: TownDirectory = { render, gameplay: { staticColliders: staticColliders.length, feet, gaps, village, land } };

  return { source: gzipSync(writePack(3, directory, arrays), { level }), assets: new Map() };
}

/** Where wick smoke rises: the open oil lights, thinned so no two plumes start too close. */
function wicksOf(list: ReturnType<typeof buildTown>['lamps']) {
  const out: [number, number, number][] = [];

  for (const l of list) {
    if (l.kind !== 'oil' || out.length >= 48) continue;
    const p = l.position;

    if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 0.6)) out.push(p);
  }

  return out;
}

