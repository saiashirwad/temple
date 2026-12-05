import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VEHICLES, vehicleX } from '../src/content/traffic.ts';
import { roadZ } from '../src/world/terrain.ts';
import { initialTraffic, stepTraffic } from '../src/sim/traffic.ts';

const DT = 1 / 30;
const BUS = VEHICLES.findIndex((v) => v.kind === 'bus');
const SCOOTER = VEHICLES.findIndex((v) => v.kind === 'scooter');
const bus = VEHICLES[BUS]!;
const scooter = VEHICLES[SCOOTER]!;

/** The traffic with every vehicle held off the road but the bus, `metres` into its run at cruising speed. */
function busAt(metres: number) {
  const t = initialTraffic();
  t.wait.fill(1e9);
  t.s[BUS] = metres;
  t.speed[BUS] = bus.cruise;

  return t;
}

/** Someone standing in the bus's lane at x, as x, z. */
const inLane = (x: number) => [x, roadZ(x) - bus.dir * bus.lane];

/** Metres from the bus's front to x. */
const frontTo = (t: ReturnType<typeof initialTraffic>, x: number) => (x - vehicleX(bus, t.s[BUS]!)) * bus.dir - bus.half[2];

test('a bus stops short of someone standing in its lane, then goes on once they step aside', () => {
  const t = busAt(60);
  const [px, pz] = inLane(vehicleX(bus, 60) + 40);
  let closest = Infinity;

  for (let i = 0; i < 30 * 20; i++) {
    stepTraffic(t, DT, [px, pz]);
    closest = Math.min(closest, frontTo(t, px));
  }

  assert.ok(t.speed[BUS]! < 0.01, `still moving at ${t.speed[BUS]}`);
  assert.ok(closest > 0.5, `came within ${closest.toFixed(2)} m of them`);
  assert.equal(t.held[BUS], 1);

  const stopped = t.s[BUS]!;

  for (let i = 0; i < 30 * 8; i++) stepTraffic(t, DT, []);

  assert.ok(t.s[BUS]! > stopped + 30, 'it did not carry on');
  assert.ok(t.speed[BUS]! > bus.cruise - 0.01, 'it did not get back to speed');
});

test('someone who steps out right in front of a bus is still not hit', () => {
  const t = busAt(60);
  const [px, pz] = inLane(vehicleX(bus, 60) + bus.half[2] + 7);

  for (let i = 0; i < 30 * 10; i++) {
    stepTraffic(t, DT, [px, pz]);
    assert.ok(frontTo(t, px) > 0.3, `reached them at tick ${i}`);
  }
});

test('a bus passes someone on the verge without stopping, and takes no notice of someone behind it', () => {
  const t = busAt(60);
  const x = vehicleX(bus, 60) + 30;
  let slowest = bus.cruise;

  for (let i = 0; i < 30 * 12; i++) {
    const behind = vehicleX(bus, t.s[BUS]!) - bus.dir * 10;
    stepTraffic(t, DT, [x, roadZ(x) - bus.dir * 9, behind, roadZ(behind) - bus.dir * bus.lane]);
    slowest = Math.min(slowest, t.speed[BUS]!);
  }

  assert.ok(slowest > bus.cruise - 0.01, `slowed to ${slowest}`);
  assert.ok(t.s[BUS]! > 60 + 30 + 20, 'it did not get past');
});

test('a scooter coming up behind the bus holds back rather than driving through it', () => {
  const t = initialTraffic();
  t.wait.fill(1e9);
  // Both run east; the bus, ahead, is held to a crawl by someone standing in its lane
  t.s[BUS] = 60;
  t.speed[BUS] = 3;
  t.s[SCOOTER] = 20;
  t.speed[SCOOTER] = scooter.cruise;
  const [px, pz] = inLane(vehicleX(bus, 60) + 18);
  let gap = Infinity;

  for (let i = 0; i < 30 * 30; i++) {
    stepTraffic(t, DT, [px, pz]);
    gap = Math.min(gap, (vehicleX(bus, t.s[BUS]!) - vehicleX(scooter, t.s[SCOOTER]!)) * bus.dir - bus.half[2] - scooter.half[2]);
  }

  assert.ok(gap > 0.3, `the scooter came within ${gap.toFixed(2)} m of the bus`);
  assert.ok(t.speed[SCOOTER]! < 0.01 && t.speed[BUS]! < 0.01, 'both should be standing');
});

test('the traffic replays exactly', () => {
  const run = () => {
    const t = initialTraffic();

    for (let i = 0; i < 30 * 120; i++) stepTraffic(t, DT, i > 900 && i < 1500 ? inLane(-60) : []);

    return JSON.stringify(t);
  };

  assert.equal(run(), run());
});
