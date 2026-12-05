# Herd collision and steering: before and after

Recorded with the harness on the Mac satellite's Apple GPU (`bash tools/record/mac.sh --script NAME`), seed 42, at `brightness=400` because the glade is otherwise too dark to see the herd. The scripts are in `tools/record/scripts.ts`; the same numbers come from `herd-checks` in the suite. "Before" is `main` at `83b8601` with the same measure added to the World's herd; "after" is this change. Runs repeat exactly: `herd-charge` twice gave identical state.

## What was wrong

- **Bodies stood in each other.** The calf walked into its sister and stayed there (centres 0.02 m apart, overlapping for 530 of 1440 Ticks while feeding). Nothing kept the three apart.
- **Bodies stood in trunks and rocks.** The herd was drawn at `heightAt` with no collision. The sister and calf stood pressed into something solid for up to 185 and 171 Ticks, and a charge from the forest side ran through trees.
- **Turning on the spot.** A member turned at up to 12.6 rad/s (two turns a second) while standing still, then walked off. An elephant cannot do that.
- **Sliding feet.** Grazing walked at 0.6 m/s against a walk clip planted at 1.3 m/s, and speeds did not scale with body size, so legs and ground disagreed.
- **Flat on a slope.** Bodies kept level to the world whatever the ground did under them.
- **The Model did not own the herd.** Steering ran in the World and the feeding timer in render code.
- **Presets.** `herd-warning` and `herd-charge` started before the torch and exposure had settled; the `H` chord was also the old house's viewpoint, so `?encounter=herd-warning` landed in a house.

## What changed

`src/sim/herd.ts` holds the herd's bodies in the Model and steers them in `update`. Box3D (`physics.moveBeast`, a capsule mover) answers how far each member got, and the scene tells the Model with a `herdMoved` Command. Bodies keep room, turn no faster than `TUNING.herd.turnRate`, walk at a pace that scales with their size, follow the ground's pitch and roll, and a charge that meets a trunk ends like a short one. The calf takes the far side of its mother from what frightened her.

| Script | Ticks pressed into something solid (cow/sister/calf) | Ticks overlapping another body (cow-sister/cow-calf/sister-calf) | Fastest turn, rad/s | Closest two centres, m |
| --- | --- | --- | --- | --- |
| herd-forest-charge | 71/50/22 → 0/0/0 | 0/0/40 → 0/0/0 | 12.6 → 1.0 | 0.21 → 1.78 |
| herd-charge | 0/77/98 → 0/0/0 | 0/0/123 → 0/0/0 | 12.6 → 1.8 | 0.06 → 1.21 |
| herd-warning | 0/185/82 → 0/0/5 | 0/0/530 → 0/0/0 | 12.6 → 1.0 | 0.02 → 1.26 |
| herd-approach | 0/170/171 → 2/0/14 | 0/0/326 → 0/0/0 | 12.5 → 1.8 | 0.22 → 1.20 |

The pairs of clips: `before-herd-charge.mp4` / `after-herd-charge.mp4` and `before-herd-approach.mp4` / `after-herd-approach.mp4`, with contact sheets (jpg) of each, and of the forest-side charge.
