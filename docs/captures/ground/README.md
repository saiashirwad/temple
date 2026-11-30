# Ground at walking height

Each image pairs the original World on the left with the new ground on the right. The comparison uses main at `38dcad1` on both sides to isolate the ground while other World changes were landing. Each camera is 1.62 m above the ground. Headless Chromium rendered at 1280 × 800 with seed 42. Each capture waits for full material resolution and at least fourteen seconds of scene time, with render scale fixed at 1. The [capture states](state.json) record camera position, yaw, distance along the trail, forest depth, torch and render scale.

| Game viewpoint | Before and after |
|---|---|
| Town street at the temple gate | [Packed laterite](town.webp) |
| Trail, 340 m from the road | [Worn track and kerbs](trail.webp) |
| Forest floor | [Leaf litter under the canopy](floor.webp) |
| Riverbank near the bridge | [Damp shingle](bank.webp) |

## Geometry and materials

| Quantity | Before | After |
|---|---:|---:|
| Placed kerbs | 2,987 | 2,581 |
| Stored kerb vertices | 59,740 | 84 |
| Kerb triangles across all placements | 29,870 | 46,458 |
| Kerb draw groups per pass | 1 merged into town geometry | 2 instanced meshes |
| Ground-grid compute dispatches at load | 2 | 0 |
| First-frame shader modules, ordinary town entry | 153 | 151 |
| First-frame shader modules, fixed trail camera | 203 | 201 |
| 1024 px colour pack | 5,299,422 B | 5,120,876 B |
| 512 px normal and roughness pack | 1,895,718 B | 1,416,747 B |
| Trail map | 98,876 B | 212,857 B |
| Compressed desktop ground grid | — | 289,295 B |

The two kerb meshes share a silhouette with different crown colours. Their broken corners and bevels add triangles. Instances replace the old per-stone mesh construction. Each tier loads only its own terrain grid. The phone grid is 160,369 B. Startup and CPU/GPU frame-time comparisons are deferred until the measurement machine is quiet.
