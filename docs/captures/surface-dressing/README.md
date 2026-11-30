# Damp litter and surface growth

Each pair shows main on the left and this branch on the right. Headless Chromium rendered the production game at 1152 × 720 with seed 42, full materials and render scale 1. Each held camera has a 1.62 m eye height. The torch setting, camera position and yaw match across each pair. The direct-entry URLs and WebGPU draw counts are in the [capture state](state.json).

| View | Draws per submission on main | Draws per submission with dressing |
|---|---:|---:|
| [Torchlit forest litter](litter.webp) | 708–915 | 750–971 |
| [Town compound wall](wall.webp) | 1,286–1,604 | 1,328–1,660 |
| [Temple gate steps](steps.webp) | 1,296–1,618 | 1,338–1,674 |
| [Laterite cutting](bank.webp) | 633–816 | 672–868 |
| [Trail boulder](rock.webp) | 910–1,211 | 961–1,279 |
| [Owner’s town view](town.webp) | 1,428–1,776 | 1,479–1,844 |

The range covers eight consecutive submissions at each held camera, including frames that refresh the shadow maps. Counts include direct draws, indirect calls and draws inside render bundles. The following geometry counts come from the shipped layout and specimen packs. Placed triangles sum each instance's full-detail mesh across the World before distance and visibility culling.

| Geometry | Main | With dressing |
|---|---:|---:|
| All plant placements, including saplings | 7,670 | 20,315 |
| Full-detail triangles in those placements | 11,619,241 | 15,923,455 |
| Litter-bed placements | 409 | 683 |
| Triangles in placed litter | 139,060 | 196,704 |
| Triangles stored for the three litter variants | 1,020 | 864 |
| Triangles stored for the new growth specimens | 0 | 14,952 |

The four CC0 scans add two four-layer mipmapped RGBA8 arrays. At close-view resolution these use 106.67 MiB for 2048 px colour and 1024 px packed normals and roughness. The smaller tier uses 10.67 MiB at 512 px. The small files total 1,025,260 bytes and the larger files total 7,166,896 bytes. Preview entries refine the same two arrays in place.

The placement bake selects host triangles by material, exposure, slope and runoff below eaves and copings. The fern and understory brushes can thin or fill the selected sites. Worn granite stays visible down the swept centre of the temple steps, while creeping herbs gather at the edges. The compound reference is a traditional Kerala courtyard. [Pathirikkunnath Mana photograph](https://pathirikunnathmana.com/assets/img/gallery/HD7.jpg)

The scan baker uses Poly Haven colour, normal and ambient-occlusion/roughness maps. It lowers the chroma and roughness of the dry-leaf scan for the wet ground. [Decaying leaves](https://polyhaven.com/a/dry_decay_leaves) · [Lichen rock](https://polyhaven.com/a/lichen_rock) · [Red laterite](https://polyhaven.com/a/red_laterite_soil_stones) · [Mossy plaster](https://polyhaven.com/a/worn_mossy_plasterwall)

Run the named viewpoints in the production game with the following command.

```sh
npm run scenario -- world.walk --game --built --seed 42 --param materials=full \
  --shot forest-soil --shot compound-wall --shot temple-steps --shot cut-bank \
  --shot outcrop --shot town --out /tmp/surface-dressing
```
