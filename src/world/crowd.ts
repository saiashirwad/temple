// The townsfolk in the solid world: a stand-in for everyone, so the player and each walker are
// stopped by people as by walls. The Model owns where the walkers are; this asks Box3D where they
// can go (a walker is a mover, as the player is) and hands the answer back as a Command, then
// moves each stand-in to where the Model now has them. Those who stand still are fixed shapes.
import type { Plan } from '../content/npc-plans.ts';
import type { Physics } from '../physics/physics.ts';
import type { Command, Model } from '../sim/model.ts';
import { wishes } from '../sim/townsfolk.ts';
import { heightAt } from './terrain.ts';

/** How tall someone is in the pose they are standing, sitting or crouching in. */
const HEIGHT = { stand: 1.7, sit: 1.25, crouch: 1.0 };

const heightOf = (clip: string) => (clip.startsWith('sit_') ? HEIGHT.sit : clip.startsWith('crouch') ? HEIGHT.crouch : HEIGHT.stand);

export function createCrowd(model: Model) {
  let physics: Physics | null = null;
  /** The player's stand-in, which the player's own mover walks past. */
  let you: number | undefined;
  const standIns: number[] = [];
  const away: [number, number, number] = [0, -100, 0];

  return {
    /** The player's stand-in in the solid world, once it is there. */
    get you() {
      return you;
    },
    /** Puts everyone who stays where they are, and a stand-in for the player and for each walker. */
    attach(p: Physics, plans: readonly Plan[]) {
      physics = p;
      you = p.person();

      for (const plan of plans) {
        if (plan.kind === 'stay') p.standing([plan.at[0], heightAt(plan.at[0], plan.at[1]) + (plan.lift ?? 0), plan.at[1]], heightOf(plan.clip));
      }

      model.townsfolk.bodies.forEach(() => standIns.push(p.person()));
    },
    /** Where each walker gets to in `dt`, asked of the solid world, as a Command for the Model. */
    move(dt: number): Command | null {
      const { townsfolk: t } = model;

      if (!physics || !t.bodies.length) return null;
      const wish = wishes(t, model.timeOfDay);

      return { kind: 'townsfolkMoved', dt, bodies: t.bodies.map((body, i) => (t.gone[i] ? body : physics!.moveCharacter(body, wish[i]!, dt, standIns[i]))) };
    },
    /** Moves the stand-ins to where the Model has the player and the walkers. */
    place() {
      if (!physics) return;
      const { townsfolk: t, player } = model;
      const [x, y, z] = player.body.feet;
      physics.place(you!, player.mode === 'walk' ? [x!, y!, z!] : away, 0);

      t.bodies.forEach((body, i) => {
        const [bx, by, bz] = body.feet;
        physics!.place(standIns[i]!, t.gone[i] ? away : [bx!, by!, bz!], 0);
      });
    },
  };
}
