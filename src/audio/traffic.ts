import type { V3 } from '../render/geo.ts';

/** Each engine's voice: its tone, a second tone above or below, how it pulses with its firing. */
const ENGINE = {
  scooter: { base: 62, second: 2.01, cutoff: 900, mix: 0.25, pulse: 0.15, firing: 31, level: 0.16 },
  auto: { base: 27, second: 0.5, cutoff: 520, mix: 0.7, pulse: 0.5, firing: 13.5, level: 0.22 },
  // The bus's diesel: a low knock and a deep growl, heard from further off
  bus: { base: 19, second: 1.5, cutoff: 330, mix: 0.6, pulse: 0.35, firing: 8.5, level: 0.3 },
} as const;

export interface Rider {
  position: V3;
  /** Velocity in metres a second, for the Doppler shift. */
  velocity: V3;
  kind: 'scooter' | 'auto' | 'bus';
  on: boolean;
}

export function trafficVoices(c: AudioContext, master: GainNode,
  panner: (ref: number, rolloff: number, max: number) => PannerNode,
  put: (p: PannerNode, at: V3, smooth: number) => void) {
  // ---- engines on the road: built when a rider is on, torn down once it has been quiet a while
  type Engine = { osc: OscillatorNode; osc2: OscillatorNode; g: GainNode; p: PannerNode; base: number; quiet: number; parts: AudioNode[] };

  const engines: (Engine | null)[] = [];

  const engine = (kind: Rider['kind'], at: V3): Engine => {
    const osc = c.createOscillator();
    const osc2 = c.createOscillator();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    const E = ENGINE[kind];
    const base = E.base;
    osc.frequency.value = base;
    osc2.frequency.value = base * E.second;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = E.cutoff;
    f.Q.value = 2;
    const g = c.createGain();
    g.gain.value = 0;
    const g2 = c.createGain();
    g2.gain.value = E.mix;
    // The autorickshaw's two-stroke putter: its tone pulses at the firing rate
    const am = c.createGain();
    am.gain.value = 1 - E.pulse;
    const lfo = c.createOscillator();
    lfo.frequency.value = E.firing;
    const depth = c.createGain();
    depth.gain.value = E.pulse;
    lfo.connect(depth).connect(am.gain);
    osc.connect(am);
    osc2.connect(g2).connect(am);
    const p = panner(kind === 'bus' ? 6 : 3, 1.2, 300);
    p.positionX.value = at[0];
    p.positionY.value = at[1];
    p.positionZ.value = at[2];
    am.connect(f).connect(g).connect(p).connect(master);
    osc.start();
    osc2.start();
    lfo.start();

    return { osc, osc2, g, p, base, quiet: 0, parts: [osc, osc2, lfo, depth, g2, am, f, g, p] };
  };

  const drop = (e: Engine) => {
    for (const n of e.parts) {
      if (n instanceof OscillatorNode) n.stop();
      n.disconnect();
    }
  };

  function update(riders: Rider[], eye: V3, t: number, step: number) {
    // Engines: pitch rises coming and falls going, as they pass
    for (let i = 0; i < riders.length; i++) {
      const r = riders[i]!;
      let e = engines[i] ?? null;

      if (!r.on) {
        if (!e) continue;
        e.quiet += step;

        // Faded to nothing (time constant 0.2 s): free its oscillators and panner
        if (e.quiet > 1.5) {
          drop(e);
          engines[i] = null;
        } else e.g.gain.setTargetAtTime(0, t, 0.2);
        continue;
      }

      if (!e) e = engines[i] = engine(r.kind, r.position);
      e.quiet = 0;
      put(e.p, r.position, 0.05);
      const dx = r.position[0] - eye[0];
      const dy = r.position[1] - eye[1];
      const dz = r.position[2] - eye[2];
      const d = Math.max(Math.hypot(dx, dy, dz), 0.1);
      const closing = -(r.velocity[0] * dx + r.velocity[1] * dy + r.velocity[2] * dz) / d;
      const shift = 343 / (343 - closing);
      const wobble = 1 + Math.sin(t * 1.3 + i) * 0.03;
      e.osc.frequency.setTargetAtTime(e.base * shift * wobble, t, 0.05);
      e.osc2.frequency.setTargetAtTime(e.base * shift * wobble * ENGINE[r.kind].second, t, 0.05);
      e.g.gain.setTargetAtTime(ENGINE[r.kind].level, t, 0.4);
    }
  }

  return { update, get count() { return engines.filter(Boolean).length; } };
}
