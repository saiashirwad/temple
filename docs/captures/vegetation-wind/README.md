# Vegetation wind

Seed 42, headless desktop Chromium, 960 × 600. Each pair holds the same camera for ten seconds. The first two cameras reconstruct the street-facing grove and moonlit palm compositions from the owner's screenshots. The original camera coordinates were unavailable.

| View | Before | After |
| --- | --- | --- |
| Grove above the lit street | [Clip](grove-before.webm) | [Clip](grove-after.webm) |
| Moon through the palms | [Clip](canopy-before.webm) | [Clip](canopy-after.webm) |
| Coconut crown at the pond | [Clip](palm-before.webm) | [Clip](palm-after.webm) |
| Bamboo clump on the riverbank | [Clip](bamboo-before.webm) | [Clip](bamboo-after.webm) |
| Meadow grass beside the road | [Clip](meadow-before.webm) | [Clip](meadow-after.webm) |

In the palm close-up, the trunk's left edge spans 11 pixels of horizontal travel in the original clip and 2 pixels after the change. The isolated frond at the left spans 31 and 14 pixels respectively. These are screen-space measurements, sampled at 8 Hz. The trunk measurement follows the strongest darkening edge across rows 434–439. The frond measurement follows its leftmost dark pixel in the same fixed crop across both clips.

Both builds use the World from `ee05987`. The after clips add the procedural wind on that baseline. The separate scanned-tree trial was validated after rebasing. To revisit a camera, use its five coordinates as the `at` parameter. The trace records position, yaw, Model time and frame rate at the start and end of each recording. [Cameras and state traces](cameras.json)

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --param at=44.4,-9.1,0,-0.76,4.8 --shot camera --target canvas --clip 10 --out /tmp/temple-palm-wind
```
