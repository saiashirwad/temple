# The static world is baked into one pack, split by consumer

Static geometry (the town, every tree and plant specimen, vines and moss on their hosts, and placements) is built once at build time, not in workers on every launch. The game generates nothing while it loads. It only decodes and uploads baked assets. The baked pack has two halves keyed by the same stable integer IDs:

- Render data: vertex pools and instance tables, uploaded to the GPU as-is without decoding into JS objects.
- Gameplay data: colliders, cover cells, shrines, interactables and story anchors.

Integer IDs into typed arrays replace string-keyed maps. Repeated objects are drawn by instancing, as trees and town meshes already are.
