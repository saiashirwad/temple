// Measures the dhole pack against scripted players, using the real stepDanger and steerDholes.
// Run: npx tsx tools/check/pack-behaviour.ts   (24 seeds per scenario; ONE=name SEED=n TRACE=1 prints one run's intents and distances)
import { encounter, player } from '../../tests/sim.ts';
import { GLADE } from '../../src/world/trail/jungle.ts';

const P = { x: GLADE.x + 400, z: GLADE.z };
const dt = 1 / 30;
const WALK = 2.0, RUN = 4.6;
type Dog = { x: number; z: number };
const nearestOf = (dogs: Dog[], p: { x: number; z: number }) => dogs.reduce((m, w) => Math.min(m, Math.hypot(w.x - p.x, w.z - p.z)), Infinity);

interface Result { seed: number; health: number; marks: string; end: number; minDist: number; chasers: number; chaseSecs: number; haltSecs: number; maxDogs: number; size: number; pressed: boolean }

function run(seed: number, scenario: string): Result {
  const d = encounter(seed);
  const natural = scenario.startsWith('natural');
  if (!natural) d.summon();
  const p = player({ ...P, fx: 0, fz: natural ? 1 : -1, torch: true });
  let t = 0, started = -1, end = -1, minDist = Infinity, chaseStart = -1, chaseSecs = 0, stopAt = -1, haltSecs = -1;
  const chasers = new Set<number>();
  let pressed = false, maxDogs = 0;
  // 'run-after-notice': stand until they have noticed (a dog circles or presses), then run away for 8 s, then stop
  let phase = 'stand';
  let phaseAt = 0;

  for (; t < (natural ? 600 : 120); t += dt) {
    const move = (vx: number, vz: number, run: boolean) => { p.running = run; p.pace = Math.hypot(vx, vz); p.x += vx * dt; p.z += vz * dt; };
    if (process.env.TRACE && started >= 0 && Math.abs(t * 2 - Math.round(t * 2)) < dt) console.log(t.toFixed(1), d.debug.pack, d.debug.hold.toFixed(1), Object.entries(d.debug.dogs).map(([i, g]) => g.intent[0] + (g.fear).toFixed(1) + '@' + Math.hypot(d.wolves[+i]!.x - p.x, d.wolves[+i]!.z - p.z).toFixed(0)).join(' '));
    const dogs = d.wolves;
    const near = dogs.length ? dogs.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)) : null;
    p.running = false; p.pace = 0; p.voice = false;
    // the pack is placed on the first Tick, relative to the way you face; turn away only after that
    const turned = started >= 0 ? 1 : -1;
    switch (scenario) {
      case 'stand-still': break;
      case 'stand-face':
        if (near) { const L = Math.hypot(near.x - p.x, near.z - p.z) || 1; p.fx = (near.x - p.x) / L; p.fz = (near.z - p.z) / L; }
        break;
      case 'stand-back-turned': p.fz = -turned; break;
      case 'walk-away': move(0, WALK * turned, false); p.fz = turned; break;
      case 'run-away': move(0, RUN * turned, true); p.fz = turned; break;
      case 'run-into': move(0, -RUN, true); p.fz = -1; break;
      case 'natural-walk': move(0, WALK, false); p.fz = 1; break;
      case 'natural-run': move(0, RUN, true); p.fz = 1; break;
      case 'run-at-then-away-then-stop': case 'run-at-then-away-then-shout': {
        // run straight at the nearest dog for up to 6 s, then turn and run away 5 s, then stop (and shout) facing them
        if (phase === 'stand') { phase = 'at'; phaseAt = t; }
        const toward = (sign: number) => { if (!near) return; const L = Math.hypot(near.x - p.x, near.z - p.z) || 1; move(sign * (near.x - p.x) / L * RUN, sign * (near.z - p.z) / L * RUN, true); p.fx = sign * (near.x - p.x) / L; p.fz = sign * (near.z - p.z) / L; };
        if (phase === 'at') { toward(1); if (t - phaseAt > +(process.env.AT ?? 6)) { phase = 'away'; phaseAt = t; } }
        else if (phase === 'away') { toward(-1); if (t - phaseAt > +(process.env.AWAY ?? 5)) { phase = 'stopped'; phaseAt = t; stopAt = t; } }
        else { p.voice = scenario.endsWith('shout'); if (near) { const L = Math.hypot(near.x - p.x, near.z - p.z) || 1; p.fx = (near.x - p.x) / L; p.fz = (near.z - p.z) / L; } }
        break;
      }
    }
    d.update(dt, p);
    if (started < 0 && d.log.marks.includes('pack')) started = t;
    if (started < 0) continue;
    const live = d.wolves; maxDogs = Math.max(maxDogs, live.length);
    if (d.debug.pack !== 'away') minDist = Math.min(minDist, nearestOf(live, p));
    const pressing = Object.entries(d.debug.dogs).filter(([, g]) => g.intent === 'press').map(([i]) => +i);
    if (pressing.length) { pressed = true; pressing.forEach(i => chasers.add(i)); if (chaseStart < 0) chaseStart = t; chaseSecs = t - chaseStart; }
    if (stopAt >= 0 && haltSecs < 0 && (t - stopAt > 0.1) && pressing.length === 0) haltSecs = t - stopAt;
    if (d.debug.pack === 'away') { end = t - started; break; }
  }
  return { seed, health: d.health, marks: d.log.marks.filter(m => m !== 'pack').join(',') || '-', end, minDist, chasers: chasers.size, chaseSecs, haltSecs, maxDogs, size: d.debug.size, pressed };
}

const scenarios = ['stand-still', 'stand-face', 'stand-back-turned', 'walk-away', 'run-away', 'run-into', 'run-at-then-away-then-stop', 'run-at-then-away-then-shout', 'natural-walk', 'natural-run'];
const mean = (xs: number[]) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : 'n/a';
if (process.env.ONE) { console.log(JSON.stringify(run(+process.env.SEED!, process.env.ONE))); process.exit(0); }
for (const sc of scenarios) {
  const rs = Array.from({ length: 24 }, (_, i) => run(i + 1, sc));
  const marks = rs.reduce((h: Record<string, number>, r) => ((h[r.marks] = (h[r.marks] ?? 0) + 1), h), {});
  console.log(`\n== ${sc}`);
  console.log(` min health ${Math.min(...rs.map(r => r.health)).toFixed(2)}; outcomes ${JSON.stringify(marks)}; pack sizes ${[...new Set(rs.map(r => r.size))].sort()}`);
  console.log(` visit length ${mean(rs.filter(r => r.end >= 0).map(r => r.end))} s (n=${rs.filter(r => r.end >= 0).length}); closest dog ${mean(rs.filter(r => isFinite(r.minDist)).map(r => r.minDist))} m (min ${Math.min(...rs.map(r => r.minDist)).toFixed(1)}); chased in ${rs.filter(r => r.pressed).length}/24, chasers ${mean(rs.filter(r => r.pressed).map(r => r.chasers))}, chase ${mean(rs.filter(r => r.pressed).map(r => r.chaseSecs))} s; halt after stop ${mean(rs.filter(r => r.haltSecs >= 0).map(r => r.haltSecs))} s (n=${rs.filter(r => r.haltSecs >= 0).length})`);
}
