Status: done

# Humid night, lunar disc and contact shadows

## Matched captures

Each strip shows, from left to right, `dc527a4`, main before this change, and the revised scene. Open a strip at full size to inspect the lunar limb, wall contacts or mist edges. The middle build is `d0a67b2`. New terrain materials, the Nandi mesh and animal poses also differ between the historical and middle builds.

| View | Direct entry | Comparison |
| --- | --- | --- |
| High sky away from the moon | `at=-168,18,-2.51,-0.61,5` | [View strip](night-atmosphere/sky.webp) |
| Moon above the paddy | `at=-168,18,0.652,-0.437,8` | [View strip](night-atmosphere/moon.webp) |
| Forest floor under bamboo | `at=-140.4,-115.15,2.55,0.65` | [View strip](night-atmosphere/floor.webp) |
| Town wall bases and lamp | `at=-29.7,27.8,2.78,0.18` | [View strip](night-atmosphere/walls.webp) |
| Temple colonnade | `preset=nandi` | [View strip](night-atmosphere/nandi.webp) |
| Veranda | `preset=8` | [View strip](night-atmosphere/veranda.webp) |
| River below the bridge | `preset=3` | [View strip](night-atmosphere/bridge.webp) |
| Paddy west of town | `at=-112,18,1.57,0.08,3` | [View strip](night-atmosphere/paddy.webp) |
| Torch on the forest trail | `at=-218.54,-193.94,0.205,0.07` | [View strip](night-atmosphere/trail.webp) |
| Bridge approach and canopy shafts | `preset=2` | [View strip](night-atmosphere/bridge-path.webp) |
| Hills beyond the town | `at=122.8,-128.1,2.41,-0.03,10` | [View strip](night-atmosphere/hills.webp) |
| Town overview | `preset=1` | [View strip](night-atmosphere/town.webp) |
| Herd glade | `preset=6` | [View strip](night-atmosphere/herd-glade.webp) |

PR #18 changed the moon from a roughly 3° full disc to a gibbous disc about 0.92° across and dropped its albedo variation. The revised Kit environment uses a 0.52° disc, a lit hemisphere, broad lunar markings and a narrow aureole modulated by cloud cover. The previous aureole also contributed light well outside the immediate lunar limb.

Kit places subpixel Gaussian stars in sky directions. A rising magnitude distribution concentrates light in a few stars, with subtle warm and cool colours. Optical depth increases along low sightlines. Thin moving cloud interrupts the stars, and a faint mottled galactic band is easiest to see high up and away from the moon. Each star scintillates at its own phase. The galactic orientation is art-directed for this World.

PR #18 also reduced Kit AO power from 3 to 2.3. The radius and half-resolution depth input stayed the same. The revised prepass writes geometric normals for the terrain, buildings, props and nearby vegetation alongside sampled 32-bit depth. Kit traces a 0.7 m radius with two temporally rotated slices at power 3. Read the contacts at the foot of the veranda post, along the town wall and beneath the bamboo. Canopy-scale shadows come from the moon shadow map. Screen-space AO measures local contacts visible in the prepass.

Kit height fog integrates the sightline through the valley. Broad moving humidity bands modulate short rays. Lit particle sheets cover the pond, river, two paddy plots and forest trail verges from direct entry. A Kit fullscreen pass adds lamp scatter and marches the shadowed moonlight and torch together before TAA. The march stops at the first opaque surface. The pond reflection uses the same material fog hook.

The placement reference was the low bank of moisture beneath the ridge behind the palms at Bison Valley. [Kerala paddy and hills photograph](https://spicetreemunnar.com/wp-content/uploads/2021/12/Paddy_fields_and_mountains_of_Munnar_Kerala_India-scaled.jpg)

## Rendering cost

Desktop tier, seed 42, 1280 × 800, render scale 1. Each view started on a fresh page in headless Chromium. At its scenario checkpoint the capture waited 100 animation frames and recorded the last 24 frames with draws. A pair gives the ordinary count and the far moon-cascade redraw. Shader modules are cumulative creations on that page. Live particles are instance counts read from the four-vertex particle indirect draw records at capture. The mist count is included in the total. Smoke, moths and fireflies stream continuously, so their counts vary between captures. [Checkpoint states, count histograms and particle pools](night-atmosphere/samples.json)

| View | Build | Draws | Render passes | Compute passes | Shader modules | Mist / all live particles |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Town overview | dc527a4 | 1432 / 1768 | 20 / 21 | 3 | 275 | 66 / 1628 |
| Town overview | main | 1429 / 1777 | 20 / 21 | 3 | 273 | 56 / 1507 |
| Town overview | revised | 1428 / 1776 | 20 / 21 | 3 | 270 | 312 / 1959 |
| Temple colonnade | dc527a4 | 816 / 1050 | 19 / 20 | 3 | 153 | 85 / 1783 |
| Temple colonnade | main | 813 / 1054 | 19 / 20 | 3 | 159 | 47 / 1273 |
| Temple colonnade | revised | 812 / 1053 | 19 / 20 | 3 | 156 | 312 / 1989 |
| Bridge approach and canopy shafts | dc527a4 | 690 / 882 | 19 / 20 | 3 | 121 | 48 / 1417 |
| Bridge approach and canopy shafts | main | 682 / 880 | 19 / 20 | 3 | 131 | 39 / 1165 |
| Bridge approach and canopy shafts | revised | 681 / 879 | 19 / 20 | 3 | 127 | 312 / 1285 |
| River below the bridge | dc527a4 | 687 / 878 | 19 / 20 | 3 | 121 | 38 / 1071 |
| River below the bridge | main | 679 / 876 | 19 / 20 | 3 | 131 | 37 / 1005 |
| River below the bridge | revised | 678 / 875 | 19 / 20 | 3 | 127 | 312 / 1344 |
| Herd glade | dc527a4 | 931 / 1127 | 20 / 21 | 3 | 140 | 47 / 1262 |
| Herd glade | main | 895 / 1093 | 20 / 21 | 3 | 138 | 39 / 1164 |
| Herd glade | revised | 894 / 1092 | 20 / 21 | 3 | 134 | 312 / 1437 |
| Veranda | dc527a4 | 608 / 775 | 19 / 20 | 3 | 117 | 37 / 1005 |
| Veranda | main | 592 / 761 | 19 / 20 | 3 | 115 | 37 / 1005 |
| Veranda | revised | 591 / 760 | 19 / 20 | 3 | 111 | 312 / 1522 |

The revised scene uses one fewer particle draw per frame. The added half-resolution normal attachment costs 1.02 MB at this viewport (640 × 400 × 4 bytes) and is written during the existing prepass. Mist uses 312 persistent sheets on desktop, replacing two streaming pools with a combined capacity of 580. The post effect blends directly into the existing HDR target. It takes 12 shadow samples per pixel on desktop and five on the phone tier.

To reproduce a viewpoint, use its preset or camera coordinates from the table. For a custom camera, replace the preset parameter with `--param at=x,z,yaw,pitch,height` and use `--shot camera`.

```sh
npm run scenario -- world.walk --game --built --seed 42 --param profile=1 --param preset=3 --shot bridge --target canvas --out /tmp/night-river
```
