import { smooth } from '../math/math.ts';
import { draw } from '../math/random.ts';
import { isHidden, stepDanger } from './danger.ts';
import { dholePoses } from './dholes.ts';
import { herdDistance, herdPoses } from './herd.ts';
import { bungalowInteraction, hunting, type Fact, type Model, type Observation } from './model.ts';
import { markStory, noteCaption, program, restCaption, storyInputs, watcherCaption } from './story.ts';
import { stepUnease } from './unease.ts';

/** How bright the player's torch is easing toward: lit once the trees close in, off above the world. */
export const torchTarget = (m: Model) => (m.player.mode !== 'above' && !m.torchOff ? smooth(0.25, 0.6, m.deep) : 0);

/** The ease of `m.torch` toward its target, per second. A settled picture waits for it. */
export const TORCH_EASE = 2;

export function closeReading(m: Model, facts: Fact[]) {
  if (!m.reading) return;
  facts.push({ kind: 'closed', id: m.reading.id });
  m.reading = null;
  m.player.crouching = m.player.sneaking;
}

export function observeJourney(m: Model, o: Observation, seconds: number, dt: number, facts: Fact[]) {
  const p = m.player;
  const x = p.body.feet[0]!;
  const z = p.body.feet[2]!;
  m.lastAlong = o.along;

  if (m.releaseForwardAt >= 0 && seconds >= m.releaseForwardAt) {
    const forward = p.keys.indexOf('w');

    if (forward >= 0) p.keys.splice(forward, 1);
    m.releaseForwardAt = -1;
  }

  if (p.mode === 'walk') {
    const forward = p.stickY + Number(p.keys.includes('w') || p.keys.includes('arrowup')) - Number(p.keys.includes('s') || p.keys.includes('arrowdown'));
    p.running = (p.keys.includes('shift') || Math.hypot(p.stickX, p.stickY) > 0.96) && forward > 0.2 && !p.sneaking && !p.winded;
    p.stamina = Math.max(0, Math.min(1, p.stamina + (p.running && p.pace > 2.6 ? -1 / 9 : p.pace < 0.3 ? 0.2 : 0.11) * dt));

    if (!p.stamina) p.winded = true;

    if (p.stamina >= 0.4) p.winded = false;
  }

  if (m.wakeAt >= 0 && seconds >= m.wakeAt) {
    m.wakeAt = -1;
    p.mode = 'walk';
    p.sneaking = p.crouching = p.winded = false;
    p.stamina = 1;
    facts.push({ kind: 'wake', along: m.wakeAlong });
  }

  if (o.distance < 25) m.furthest = Math.max(m.furthest, o.along);
  const along = o.distance < 30 ? o.along : 0;
  const radius = Math.hypot(x, z);
  const goal = Math.max(smooth(90, 240, along) * (1 - smooth(o.trailLength - 40, o.trailLength - 5, along) * 0.6), smooth(130, 200, radius) * 0.5);
  m.deep += (goal - m.deep) * Math.min(1, dt * 0.5);
  m.huntingGround = m.deep > 0.5 && !m.arrived && o.along > 230 && o.along < o.trailLength - 50 && o.gladeDistance > 70;

  const herdNear = herdDistance(m.herd, x, z);

  if (herdNear < 26) {
    facts.push({ kind: 'hush', seconds: 1.5 });
    markStory(m.story, 'hush', facts);
    m.metHerd = true;
  }

  if (m.metHerd && o.distance < 20 && o.along > o.gladeAlong + 45 && o.gladeDistance > 45) markStory(m.story, 'herdPassed', facts);
  m.darkFor = m.torchOff && m.deep > 0.5 && p.pace > 0.4 ? m.darkFor + dt : 0;

  if (m.darkFor > 14) markStory(m.story, 'dark', facts);
  m.wind[0] = o.wx;
  m.wind[1] = o.wz;
  m.story.along = m.furthest;
  m.story.reading = Number(!!m.reading);

  if (dt && (o.moving || p.pace > 0.3)) m.story.walked++;
  program.tick(m.story, hunting(m) || m.danger.alarm > 0.45 || seconds < m.alertUntil || seconds - m.arrivedAt < 9, facts);

  if (o.bridge && p.pace > 0.4 && (m.creakIn -= dt * p.pace) < 0) {
    facts.push({ kind: 'creak', gain: 0.12 + draw(m.ambience) * 0.12 });
    m.creakIn = 1.2 + draw(m.ambience) * 2.4;
  }

  if (m.timeOfDay === 'Night' && m.deep > 0.35 && !m.arrived) {
    if ((m.jackalIn -= dt) < 0) {
      facts.push({ kind: 'jackal', gain: 0.55 + draw(m.ambience) * 0.25 });
      markStory(m.story, 'jackals', facts);
      m.jackalIn = 55 + draw(m.ambience) * 95;

      if (draw(m.ambience) < 0.35) m.replyIn = 4 + draw(m.ambience) * 5;
    }

    if (m.replyIn > 0 && (m.replyIn -= dt) <= 0) facts.push({ kind: 'jackal', gain: 0.4 + draw(m.ambience) * 0.2 });
  }

  m.near = o.spot;

  if (!m.guardGone && o.guardDistance < 3.2) {
    const period = Math.floor(seconds / 40);

    if (m.guardPeriod !== period) {
      m.guardPeriod = period;
      program.dispatch(m.story, storyInputs.window, facts);
    }

    const text = watcherCaption(m.story);

    if (text) m.near = { input: storyInputs.watcher, x: o.guardX, z: o.guardZ, r: 3.2, low: false, label: 'Talk', text };
  }

  if (o.aloft) m.near = { input: storyInputs.rest, x, z, r: 3, low: false, sit: true, label: 'Sit and rest', text: restCaption(m.story) };

  const id = bungalowInteraction(m);

  if (o.atNote && id) {
    const chair = id === 'bungalow.chair';
    m.near = { id, x, z, r: 2.2, low: false, sit: chair, label: chair ? 'Sit in his chair' : 'Read the note', text: chair ? ' ' : noteCaption(m.story) };
  }

  if (m.reading) {
    const left = m.reading.slot === undefined ? m.near?.text !== m.reading.text : m.near?.slot !== m.reading.slot;

    if (left || (o.moving && seconds - m.readAt > 0.6)) closeReading(m, facts);
  }

  m.torch += (torchTarget(m) - m.torch) * Math.min(1, dt * TORCH_EASE);
  stepUnease(m, o, seconds, dt, facts);
  const safe = o.shrine || o.aloft || (!m.guardGone && o.guardDistance < 9) || radius < 130 || o.bungalowDistance < 30;
  m.hidden = isHidden({ ...o, safe });

  if (p.mode === 'walk' && m.wakeAt < 0 && dt) stepDanger(m.danger, { ...o, packAt: dholePoses(m.dholes, m.danger.size), herdAt: herdPoses(m.herd), herdDistance: herdNear, gladeRadius: m.herd.glade.r, x, z, fx: -Math.sin(p.yaw), fz: -Math.cos(p.yaw), pace: p.pace, safe, wild: m.huntingGround, torch: m.torch > 0.3 }, dt, facts);

  if (!m.arrived && o.atSteps) {
    m.arrived = true;
    m.arrivedAt = seconds;
    facts.push({ kind: 'arrive' });
  }
}
