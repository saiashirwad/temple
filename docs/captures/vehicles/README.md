# Vehicles give way

Vehicles on the town road (the scooter, the auto and the KSRTC bus) used to follow a fixed timetable. Nothing they met changed their speed, so the bus drove over you. Now the Model owns each vehicle's run (`src/sim/traffic.ts`; authored values in `src/content/traffic.ts`). A vehicle eases down to stop short of anyone in its lane, and of any slower vehicle ahead, and sets off again once the way is clear. It crawls past someone beside its lane. The solid world still holds you out of its body, so you cannot walk through it either. There are no collisions to resolve and no accident system.

Both clips use seed 42 and the same camera, standing in the bus's lane at the shops with the bus 45 m up the road.

- [before.webm](before.webm): the bus keeps its speed, runs over the camera and out the back of the interior, and the road is empty.
- [after.webm](after.webm): the bus brakes to a stop in front of you, you walk up and are held at its nose, you step off the road, and it carries on past.

Reproduce the second with `npm run build`, then:

```sh
npm run scenario -- world.walk --game --built --seed 42 --param encounter=bus-yields --shot encounter-start --clip 30 --out /tmp/bus-yields
```

The encounter fails if the bus reaches you at speed, or never stops for you, or never moves on. `tests/traffic.test.ts` covers the braking and the replay.
