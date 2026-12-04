Status: done

# Night lighting audit

In the town overview, the violet horizon, bright star field and blue tree line compete with the lamps. The same blue fills the ravine at the bridge. The revised sky lets stars fade behind cloud and haze, with a smaller gibbous moon. Cooler directional light picks out the deck and breaks across the trail through gaps in the canopy.

At Nandi the orange veil fills the spaces between the pillars. Reducing the oil lamps’ scatter gives the statue and garland more separation. Sodium now throws an amber pool, the tubes a slightly green white, and a glass lantern has a softer gold than an open wick.

In the glade, the Herd and its surroundings share a blue shadow tone. The revised torch puts a neutral hotspot inside a wide spill, with a little scatter in the air between the player and the animal. On the veranda, near-field falloff limits glare on the parapet below the note. The eye gains exposure slowly as the player leaves the lamps and loses it more quickly on returning.

## Matched views

Headless Chromium, desktop tier, seed 42, 1280 × 800, full-resolution materials and render scale 1. Each image uses a fresh direct entry with the same named viewpoint on both builds. The HUD is hidden for the capture. The camera and layout are fixed. Wildlife and flame animation continue while rendering.

| Viewpoint | Before | After |
| --- | --- | --- |
| Town (1) | ![Town before](night-look/town-before.webp) | ![Town after](night-look/town-after.webp) |
| Temple (nandi) | ![Temple before](night-look/nandi-before.webp) | ![Temple after](night-look/nandi-after.webp) |
| Trail (2) | ![Trail before](night-look/bridge-path-before.webp) | ![Trail after](night-look/bridge-path-after.webp) |
| Bridge (3) | ![Bridge before](night-look/bridge-before.webp) | ![Bridge after](night-look/bridge-after.webp) |
| Forest (6) | ![Forest before](night-look/herd-glade-before.webp) | ![Forest after](night-look/herd-glade-after.webp) |
| Bungalow (8) | ![Bungalow before](night-look/veranda-before.webp) | ![Bungalow after](night-look/veranda-after.webp) |

## Frame cost

The baseline is main at `dc527a4`. Each sample covers the last 24 rendered frames after a 120-frame settling period. Counts come from WebGPU draw calls, render and compute pass begins, and cumulative shader-module creations in the page. Two values within a cell are the ordinary frame and the frame that redraws the far moon-shadow cascade.

| Viewpoint | Draws before | Draws after | Render passes before → after | Compute passes before → after | Modules before → after |
| --- | ---: | ---: | --- | --- | --- |
| Town | 1432 / 1768 | 1432 / 1768 | 20 / 21 → 20 / 21 | 3 → 3 | 275 → 275 |
| Temple | 816 / 1050 | 816 / 1050 | 19 / 20 → 19 / 20 | 3 → 3 | 153 → 153 |
| Trail | 690 / 882 | 690 / 882 | 19 / 20 → 19 / 20 | 3 → 3 | 121 → 121 |
| Bridge | 687 / 878 | 687 / 878 | 19 / 20 → 19 / 20 | 3 → 3 | 121 → 121 |
| Forest | 931 / 1127 | 931 / 1127 | 20 / 21 → 20 / 21 | 3 → 3 | 140 → 140 |
| Bungalow | 608 / 775 | 608 / 775 | 19 / 20 → 19 / 20 | 3 → 3 | 117 → 117 |

The torch scatter uses the existing atmosphere pass. The desktop shaft march now samples the moon shadow 12 times per pixel, down from 16. The phone tier uses five samples, down from six. GPU time varies under the shared machine load, so these measurements describe command and sampling cost.

To reproduce a camera, substitute its key and shot name in the full-game scenario command.

```sh
npm run scenario -- world.walk --game --built --seed 42 --param profile=1 --param view=3 --shot bridge --target canvas --out /tmp/night-bridge
```
