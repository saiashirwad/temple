Status: done

# Cinematic night

At the temple gate, a 2.1° warm gibbous moon sits above the blue light on the roof. The disc and its two halo widths scale together in the sky and its reflection. The valley fog starts 2.5 metres from the eye and gathers along low sightlines. Moonlight shafts use the existing shadow march. Exposure now adapts between 0.67 and 1.12, down from 0.86–2.1. The warm torch uses the same colour on surfaces and in the mist.

## Matched views

The owner's five references, in the order of the first five rows below. The freehand cameras were matched by eye using the canopy openings, temple roof, hill line and moon position. Tree placements and the ground have changed since the historical build.

![Five original camera references](../captures/cinematic-night/references.webp)

Each strip shows **historical `c3abfe0` · main `e9deaa4` · cinematic night**, left to right. All three use the same camera pose. The historical temple colonnade uses the coordinates of the later Nandi preset. Open each image at full size for leaf edges, ground textures and detail in the shadows.

| View | Direct entry | Historical · main · cinematic night |
| --- | --- | --- |
| Forest canopy | `at=134,-98,1.17,-0.16` | ![Forest canopy in the historical, main and revised builds](../captures/cinematic-night/canopy.webp) |
| Understory and shafts | `at=-90,-76,1.17,-0.16` | ![Understory and shafts in the historical, main and revised builds](../captures/cinematic-night/ferns.webp) |
| Elevated town approach | `at=122.8,-128.1,2.69,0.41,35` | ![Elevated town approach in the historical, main and revised builds](../captures/cinematic-night/overlook.webp) |
| Moonlit clearing | `at=60,-79,1.17,-0.16` | ![Moonlit clearing in the historical, main and revised builds](../captures/cinematic-night/clearing.webp) |
| Temple gate from the street | `at=18,30.5,0.69,-0.17` | ![Temple gate from the street in the historical, main and revised builds](../captures/cinematic-night/gate.webp) |
| Town overview | `preset=1` | ![Town overview in the historical, main and revised builds](../captures/cinematic-night/town.webp) |
| Temple colonnade | `preset=nandi` | ![Temple colonnade in the historical, main and revised builds](../captures/cinematic-night/nandi.webp) |
| Hilltop | `at=122.8,-128.1,2.41,-0.03,10` | ![Hilltop in the historical, main and revised builds](../captures/cinematic-night/hills.webp) |

## Frame cost

Headless desktop Chromium, 1280 × 680, seed 42 and render scale 1. Each camera started on a fresh page. After 48 animation frames at the checkpoint, the capture sampled the last 24 frames with draws. Pairs give the ordinary frame and the far moon-shadow redraw. Shader modules are cumulative creations on that page. Main and cinematic night produced the same counts at all eight cameras. [Frame counts and camera state for all three builds](../captures/cinematic-night/frames.json)

| View | Draws | Render passes | Compute passes | Shader modules |
| --- | ---: | ---: | ---: | ---: |
| Forest canopy | 1201 / 1606 | 19 / 20 | 3 | 209 |
| Understory and shafts | 1249 / 1668 | 19 / 20 | 3 | 206 |
| Elevated town approach | 1533 / 1915 | 20 / 21 | 3 | 274 |
| Moonlit clearing | 1240 / 1658 | 19 / 20 | 3 | 209 |
| Temple gate from the street | 1395 / 1749 | 20 / 21 | 3 | 286 |
| Town overview | 1533 / 1915 | 20 / 21 | 3 | 274 |
| Temple colonnade | 849 / 1102 | 19 / 20 | 3 | 160 |
| Hilltop | 1533 / 1915 | 20 / 21 | 3 | 274 |

## Tune the night

Choose **Night look** in the workbench's Control surfaces. Drag the moon diameter, valley fog, canopy shafts or exposure while standing in the World. Releasing a slider records its value in the URL. Capture saves the knobs, resolved look and Model. The authored defaults live in [night.ts](../../src/content/night.ts).

![Night look Control surface at the temple gate](../captures/cinematic-night/workbench.webp)

To capture the moonlit clearing in the production build or tune the same camera in the workbench, run the corresponding scenario.

```sh
npm run scenario -- world.walk --game --built --seed 42 --param profile=1 --param at=60,-79,1.17,-0.16 --shot camera --target canvas --out /tmp/night-clearing
npm run scenario -- night.look --seed 42 --param at=60,-79,1.17,-0.16 --param moonDegrees=2.6 --param shafts=120 --shot night --out /tmp/night-controls
```
