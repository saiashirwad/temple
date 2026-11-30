import { COOK_NOTE, DOWN_TEXT, GUARD_LINES, REST_TEXT } from '../content/narrative.ts';
import { smooth } from '../math/math.ts';
import { draw } from '../math/random.ts';
import { isHidden, stepDanger } from './danger.ts';
import { bungalowInteraction, hunting, type Fact, type Model, type Observation } from './model.ts';
import { markStory, stepStory } from './story.ts';
import { stepUnease } from './unease.ts';

export function closeReading(m: Model, facts: Fact[]) {
  if (!m.reading) return;
  facts.push({ kind: 'closed', id: m.reading.id });
  m.reading = null;
  m.player.crouching = m.player.sneaking;
}

export function observeJourney(m: Model, o: Observation, seconds: number, dt: number, facts: Fact[]) {
  const p = m.player;
  p.grounded = o.ground;
  m.lastAlong = o.along;

  if (m.releaseForwardAt >= 0 && seconds >= m.releaseForwardAt) {
    const forward = p.keys.indexOf('w');

    if (forward >= 0) p.keys.splice(forward, 1);
    m.releaseForwardAt = -1;
  }

  if (p.mode === 'walk') {
    if (o.stepHeight !== null && dt) facts.push({ kind: 'step', x: o.x, z: o.z, foot: o.stepHeight, pace: o.pace, crouching: p.crouching });
    const forward = p.stickY + Number(p.keys.includes('w') || p.keys.includes('arrowup')) - Number(p.keys.includes('s') || p.keys.includes('arrowdown'));
    p.running = (p.keys.includes('shift') || Math.hypot(p.stickX, p.stickY) > 0.96) && forward > 0.2 && !p.sneaking && !p.winded;
    p.stamina = Math.max(0, Math.min(1, p.stamina + (p.running && o.pace > 2.6 ? -1 / 9 : o.pace < 0.3 ? 0.2 : 0.11) * dt));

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

  if (m.tellDownAt >= 0 && seconds >= m.tellDownAt) {
    m.tellDownAt = -1;
    m.story.showing = 8;
    m.story.gap = 0;
    facts.push({ kind: 'tell', text: DOWN_TEXT, seconds: 8 });
  }

  if (o.distance < 25) m.furthest = Math.max(m.furthest, o.along);
  const along = o.distance < 30 ? o.along : 0;
  const radius = Math.hypot(o.x, o.z);
  const goal = Math.max(smooth(90, 240, along) * (1 - smooth(o.trailLength - 40, o.trailLength - 5, along) * 0.6), smooth(130, 200, radius) * 0.5);
  m.deep += (goal - m.deep) * Math.min(1, dt * 0.5);
  m.huntingGround = m.deep > 0.5 && !m.arrived && o.along > 230 && o.along < o.trailLength - 50 && o.gladeDistance > 70;

  if (o.herdDistance < 26) {
    facts.push({ kind: 'hush', seconds: 1.5 });
    markStory(m.story, 'hush');
    m.metHerd = true;
  }

  if (m.metHerd && o.distance < 20 && o.along > o.gladeAlong + 45 && o.gladeDistance > 45) markStory(m.story, 'herdPassed');
  m.darkFor = m.torchOff && m.deep > 0.5 && o.pace > 0.4 ? m.darkFor + dt : 0;

  if (m.darkFor > 14) markStory(m.story, 'dark');
  const a = 0.8 + Math.sin(seconds * 0.011) * 1.6 + Math.sin(seconds * 0.037 + 2) * 0.5;
  m.wind[0] = Math.sin(a);
  m.wind[1] = Math.cos(a);
  stepStory(m.story, dt, { along: m.furthest, moving: o.moving || o.pace > 0.3, busy: hunting(m) || m.danger.alarm > 0.45 || !!m.reading || seconds < m.alertUntil || seconds - m.arrivedAt < 9 }, facts);

  if (o.bridge && o.pace > 0.4 && (m.creakIn -= dt * o.pace) < 0) {
    facts.push({ kind: 'creak', gain: 0.12 + draw(m.ambience) * 0.12 });
    m.creakIn = 1.2 + draw(m.ambience) * 2.4;
  }

  if (m.deep > 0.35 && !m.arrived) {
    if ((m.howlIn -= dt) < 0) {
      facts.push({ kind: 'howl', gain: 0.55 + draw(m.ambience) * 0.25 });
      markStory(m.story, 'howl');
      m.howlIn = 55 + draw(m.ambience) * 95;

      if (draw(m.ambience) < 0.35) m.replyIn = 4 + draw(m.ambience) * 5;
    }

    if (m.replyIn > 0 && (m.replyIn -= dt) <= 0) facts.push({ kind: 'howl', gain: 0.4 + draw(m.ambience) * 0.2 });
  }

  m.near = o.spot;

  if (!m.guardGone && o.guardDistance < 3.2) {
    const period = Math.floor(seconds / 40);

    if (m.guardPeriod !== period) { m.guardPeriod = period; m.guardTalks++; }

    m.near = { x: o.guardX, z: o.guardZ, r: 3.2, low: false, label: 'Talk', text: GUARD_LINES[(m.guardTalks - 1) % GUARD_LINES.length]! };
  }

  if (o.aloft) m.near = { x: o.x, z: o.z, r: 3, low: false, sit: true, label: 'Sit and rest', text: REST_TEXT };

  if (m.noteAt >= 0 && seconds - m.noteAt > 0.6 && !m.reading) m.noteRead = true;
  const id = bungalowInteraction(m);

  if (o.atNote && id) {
    const chair = id === 'bungalow.chair';
    m.near = { id, x: o.x, z: o.z, r: 2.2, low: false, sit: chair, label: chair ? 'Sit in his chair' : 'Read the note', text: chair ? ' ' : COOK_NOTE };
  }

  if (m.reading && ((o.moving && seconds - m.readAt > 0.6) || m.near?.text !== m.reading.text)) closeReading(m, facts);
  const want = p.mode !== 'above' && !m.torchOff ? smooth(0.25, 0.6, m.deep) : 0;
  m.torch += (want - m.torch) * Math.min(1, dt * 2);
  stepUnease(m, o, seconds, dt, facts);
  const safe = o.shrine || o.aloft || (!m.guardGone && o.guardDistance < 9) || radius < 130 || o.bungalowDistance < 30;
  m.hidden = isHidden({ ...o, safe });

  if (p.mode === 'walk' && m.wakeAt < 0 && dt) stepDanger(m.danger, { ...o, safe, wild: m.huntingGround, torch: m.torch > 0.3, wx: m.wind[0], wz: m.wind[1] }, dt, facts);

  if (!m.arrived && o.atSteps) {
    m.arrived = true;
    m.arrivedAt = seconds;
    facts.push({ kind: 'arrive' });
  }
}
