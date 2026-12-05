// Three ways to see the place, all through one orbit camera. On the ground the orbit shrinks to
// a few centimetres round the eye, so turning it is looking around. The Model owns where the feet
// are; this is the camera's side of it: it samples where the camera faces for the Model, asks the
// solid world where the feet go, and shows a head that bobs, dips and sways above the Model's feet.
// - tour: a slow walk along TOUR, looking where it goes, when no one is steering
// - walk: free walking with the keys or the on-screen stick, dragging to look
// - above: the orbit over the whole temple, drifting round when left alone

import type { OrbitCamera } from '@typegpu/kit';
import { heightAt } from './terrain.ts';
import type { Physics } from '../physics/physics.ts';
import { onBridge } from './trail/bridge.ts';

import type { Command, Model, Fact } from '../sim/model.ts';
import { drive, EYE, RUN_SPEED, WALK_SPEED } from '../sim/character.ts';
import { tourPath } from '../sim/tour.ts';

const TOUR_SPEED = 0.95;

const DRIFT = 0.025;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function createWalker(view: OrbitCamera, player: Model['player']) {
  const path = tourPath();
  let idle = 0;
  let eyeY = heightAt(...path.sample(0)) + EYE;
  // The solid world, once it's loaded: until then the eye follows the land alone
  let physics: Physics | null = null;
  /** The player's stand-in in the solid world, which the feet walk past rather than into. */
  let self: number | undefined;
  /** The feet's height last Tick, for how hard a landing was. */
  let foot = eyeY - EYE;

  /** What's underfoot at x, z for a walker not driven by physics: steps, plinths, the land. */
  const standAt = (x: number, z: number) => {
    const land = heightAt(x, z);

    if (!physics) return land;
    const g = physics.groundAt(x, z, Math.max(player.body.feet[1]!, land) + 0.55, 2.5);

    // Never climb more than a plinth's height above the land, so a wall is not a stair
    return Math.min(Math.max(g, land - 0.2), land + 1.8);
  };

  const ground = () => {
    view.goal.distance = 0.06;
  };

  // The head rises and dips a little with each stride. These are the camera's own, from Model feet
  /** Bending down to look at something, 0 standing to 1 crouched. */
  let crouch = 0;
  // Only the displayed head interpolates, from this copy of last Tick's. Nothing in the Model reads it.
  const previous = new Float64Array(3), current = new Float64Array(3);
  let tracking = false;
  /** A dip of the head on landing from a jump or a drop, sprung back up. */
  let dip = 0;
  let dipV = 0;
  let wasOnGround = true;
  let bridgeSwing = 0;
  let bridgeT = 0;

  const place = (dt: number) => {
    const [x, footY, z] = player.body.feet;
    // Landing: how hard you came down sets how far the head dips
    const grounded = player.body.grounded;

    if (grounded && !wasOnGround) dipV -= Math.min(Math.max(foot - footY!, 0.15) * 2.2, 1.4);
    wasOnGround = grounded;
    dipV += (-dip * 90 - dipV * 14) * dt;
    dip += dipV * dt;
    foot = footY!;
    crouch += (Number(player.crouching) - crouch) * Math.min(1, dt * 4);
    const goal = footY! + EYE - crouch * 0.85;
    // Up and down steps quickly, so the eye never lags behind the feet
    eyeY += (goal - eyeY) * Math.min(1, dt * 16);

    if (Math.abs(goal - eyeY) > 1.5) eyeY = goal;
    const phase = player.stride;
    // The head: a soft dip at each footfall and a slight sway from foot to foot, across the way
    // you face, both growing with pace and gone when you stand still
    const amount = Math.min(player.pace / WALK_SPEED, 1.5) * (1 - crouch * 0.6);
    const bob = (Math.cos(phase * 2) * 0.5 - 0.5) * 0.026 * amount;
    let sway = Math.sin(phase) * 0.012 * amount;
    // On the hanging bridge the deck swings under you: a slow sideways roll that grows as you
    // walk and dies away slowly when you stop, and a give with each step
    const swinging = onBridge(x!, z!) ? 1 : 0;
    bridgeSwing += (Math.min(1, player.pace / WALK_SPEED) * swinging - bridgeSwing) * Math.min(1, dt * (swinging ? 0.8 : 3));
    bridgeT += dt;
    sway += Math.sin(bridgeT * 1.6) * 0.07 * bridgeSwing + Math.sin(bridgeT * 0.9 + 1) * 0.012 * swinging;
    const give = (Math.cos(phase * 2) * 0.5 - 0.5) * 0.03 * bridgeSwing;
    const yaw = view.goal.yaw;
    previous.set(current);
    current[0] = x! - Math.cos(yaw) * sway;
    current[1] = eyeY + bob + dip + give;
    current[2] = z! + Math.sin(yaw) * sway;

    if (!tracking) previous.set(current);
    tracking = true;
  };

  return {
    /** Only the displayed head interpolates. */
    present(alpha: number) {
      if (!tracking) return;
      const eye = view.goal.target;

      for (let i = 0; i < 3; i++) eye[i] = previous[i]! + (current[i]! - previous[i]!) * alpha;
    },
    /** Shows the camera where the Model put the player. */
    apply(f: Fact) {
      switch (f.kind) {
        case 'move': {
          tracking = false;
          const [x, y, z] = player.body.feet;
          foot = y!;
          eyeY = foot + EYE;
          view.goal.target = [x!, eyeY, z!];
          view.goal.yaw = f.yaw;
          view.goal.pitch = 0;
          view.jump();
          break;
        }

        case 'hold': {
          tracking = false;
          const [x, y, z] = player.body.feet;
          const [, , yaw, pitch, height = EYE] = f.at;
          foot = y!;
          view.goal.target = [x!, foot + Math.min(EYE, height), z!];
          view.goal.distance = 0.06;
          view.goal.yaw = yaw;
          view.goal.pitch = pitch;
          break;
        }

        case 'steered':
        case 'land': idle = 0; break;
        case 'above': {
          tracking = false;
          idle = 0;
          const [x, , z] = player.body.feet;
          view.goal.target = Math.hypot(x!, z!) < 120 ? [2, 3, 4] : [x!, heightAt(x!, z!) + 2, z!];
          view.goal.distance = 42;
          view.goal.pitch = 0.42;
          break;
        }

        case 'examined': if (f.spot.low) view.goal.pitch = Math.max(view.goal.pitch, 0.75); break;
      }
    },
    /** Whether the solid world has loaded. */
    get solid() {
      return physics !== null;
    },
    /** The solid world to walk in. */
    set physics(p: Physics | null) {
      physics = p;
    },
    set standIn(id: number | undefined) {
      self = id;
    },
    /** The camera's turn for this Tick, then where it faces, for the Model. Apply it before `move`. */
    look(dt: number): Command {
      idle += dt;

      if (player.mode === 'above' && idle > 4) view.goal.yaw += DRIFT * dt * Math.min(1, (idle - 4) / 3);

      if (player.mode === 'tour' || player.mode === 'walk') ground();

      if (player.mode === 'tour') {
        const [x, z] = path.sample(player.tour);
        const [ax, az] = path.sample(player.tour + 6);
        const yaw = Math.atan2(-(ax - x), -(az - z));
        view.goal.yaw = view.pose.yaw + wrap(yaw - view.pose.yaw) * Math.min(1, dt * 1.5);
        view.goal.pitch += (-0.05 - view.goal.pitch) * Math.min(1, dt * 1.5);
      } else if (player.mode === 'walk') {
        // A touch wider when running, so speed is felt
        view.goal.fov = 0.95 + Math.min(Math.max(player.pace - WALK_SPEED, 0) / (RUN_SPEED - WALK_SPEED), 1) * 0.06;
      }

      return { kind: 'look', yaw: view.goal.yaw, pitch: view.goal.pitch };
    },
    /** Where the feet go in this Tick, as a Command for the Model; null when they stay. */
    move(dt: number): Command | null {
      const { body } = player;

      if (player.mode === 'tour') {
        const tour = player.tour + TOUR_SPEED * dt;
        const [x, z] = path.sample(tour);

        return { kind: 'moved', dt, body: { ...body, feet: [x, standAt(x, z), z] }, drive: player.drive, tour };
      }

      if (player.mode !== 'walk') return null;

      if (!physics) throw new Error('Box3D is required to walk');
      const wish = drive(player, dt);

      return { kind: 'moved', dt, body: physics.moveCharacter(body, wish, dt, self), drive: wish, tour: player.tour };
    },
    /** Moves the head after the feet, in the Tick. */
    follow(dt: number) {
      if (player.mode === 'tour' || player.mode === 'walk') place(dt);
    },
  };
}
