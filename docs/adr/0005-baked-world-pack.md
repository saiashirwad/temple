# The static world is baked into one pack, split by consumer

Static geometry (the town, tree specimens, placements) is built once at build time, not in workers on every launch. The baked pack has two halves keyed by the same stable integer IDs:

- Render data: vertex pools and instance tables, uploaded to the GPU as-is without decoding into JS objects.
- Gameplay data: colliders, cover cells, shrines, interactables and story anchors.

Integer IDs into typed arrays replace string-keyed maps. Repeated objects are drawn by instancing, as trees and town meshes already are.
