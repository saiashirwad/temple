# Box3D is the only collision system and loads before the first frame

Box3D owns the player's position. The analytic `blocked()` gate in the walk code (now `src/world/walk.ts`) and other hand-written player collision checks are removed. Box3D loads before the first frame, so no late arrival can teleport the player or change sim inputs mid-session. The Model sees physics only through Commands (position, on-ground, contact). The cost is some startup time, which the measured 0.9 s cold first frame leaves room for.
