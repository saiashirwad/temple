# Townsfolk and the guard are stopped by the solid world

The townsfolk who walk, and the forest guard, are bodies in the Model (`src/sim/townsfolk.ts`). Each Tick the scene asks Box3D where each can go (`src/world/crowd.ts`, through the same `moveCharacter` as the player) and hands the answer back as a `townsfolkMoved` Command. The renderer only draws them. Vehicles read the walkers near the road from the Model.

## What was wrong (seed 42, 14 walkers, 300 to 900 s, real Box3D)

| Problem | Before | After |
| --- | --- | --- |
| The three temple-circuit devotees walk through the gate steps; one sinks to the knee in a stair (`before.png`) | stair sides counted as walkable floor, NPC height came from the terrain | 0 samples in a solid, they go round the steps; the one who climbs them stands on each tread (`after.png`) |
| A walker steps aside for the player into a wall or prop (the sweeper: 375 samples inside a solid) | the sidestep only knew wall footprints | the step is a wish, Box3D decides |
| Walkers pass through each other (companions overlapped 13 s, circuit devotees 10 s) | no walker-on-walker test | 0 overlaps under 0.4 m |
| Walkers pass through people standing still | stayers had no collider | every stayer is a capsule in Box3D |
| Bench, pole and tree-trunk routes | routes cleared against walls only | props, trunks and fallen logs count in route clearing and in the collision bake |
| Three standing people begin inside a solid; people on a plinth or tread stand on the ground below | one push-out, terrain height | pushed out; stood on the tread they are on |
| A walker pressing into something it cannot pass | slid along it forever | turns back after 3.5 s |

## Clips

`before.mp4` and `after.mp4` are the same view of the temple gate steps at 4x clock, before (`ebf9425`) and after. They were recorded on a Mac with a real GPU, headless Chromium, built game, seed 42, free camera `/?seed=42&at=0.5,19.6,0,0.42,3.4`, with `tools/record.ts` from the game state debug harness thread (commit `97d3601`).

The numbers in the table come from a scratch script that stepped every walker through the real town, trunks and props in Box3D and counted samples inside a solid and walker pairs closer than 0.4 m; it is not kept. `tests/townsfolk.test.ts` keeps the contract: a wall stops a walker, two walkers meet without overlapping, a person standing still is not walked through, and traffic hears of walkers near the road.
