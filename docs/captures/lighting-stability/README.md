# Seed 42 lighting and canopy walks

At walking height the bungalow roof used to sit under rounded silhouette cards. At the same camera, individual crowns and branches now cross the moon. The bridge entrance also keeps its fronds, fine stems and vegetation on the opposite bank. The two bungalow-area cameras reconstruct the owner's screenshots from their landmarks. The screenshots did not include camera coordinates.

| Fixed World camera, 2000 × 1210 | Before | After |
|---|---|---|
| Bungalow approach, `at=45,-391,0.65,-0.39,1.62` | [Before](before-bungalow-approach.webp) | [After](after-bungalow-approach.webp) |
| Upward jungle, `at=48,-394,0.65,-0.49,1.62` | [Before](before-jungle-up.webp) | [After](after-jungle-up.webp) |
| Bridge path, `at=-162,-113.5,1.55,-0.06,1.62` | [Before](before-bridge-path.webp) | [After](after-bridge-path.webp) |

Both clips contain the five seven-second walks in the following order. The deep-jungle torch starts at 0, the bungalow at 7 s, upward jungle at 14 s, the bridge at 21 s and the town edge at 28 s. Both builds include the vegetation wind from PR #37. [Before clip](before.webm) · [After clip](after.webm)

## Frame differences

The production game ran headlessly on an Apple M5 with 10 GPU cores. Each walk advances the Model and renderer in 1/30 s steps, holds the initial camera, walks 7.92 m while turning, then settles. The detector reads lossless 800 × 480 screenshots before video encoding. A 40 × 40 tile flags when any channel's mean changes by at least 8 on the 0–255 scale while the actual eye moves at most 8 cm and its combined yaw/pitch change stays below 0.005 rad. All 1,045 frame pairs in each build met the camera limits.

| Walk | Before, flagged frames / tiles | After, flagged frames / tiles |
|---|---:|---:|
| Deep jungle, torch falter | 71 / 1008 | 46 / 156 |
| Bungalow approach | 0 / 0 | 1 / 1 |
| Upward jungle | 0 / 0 | 0 / 0 |
| Bridge path | 79 / 236 | 86 / 336 |
| Town edge | 52 / 502 | 53 / 515 |

- **Torch.** The first natural seed-42 jungle falter begins around Tick 10,999. On Tick 11,001 the lamp went from 0.15 to 0.68 while the eye was stationary. During the 1.2 s falter the control flagged 845 tiles, with a largest per-channel change of 73. An exponential response with a 0.32 s time constant preserves the seeded Storyline and removes every flag during that beat. Later flags track real leaves moving through the torch beam.
- **Bungalow and upward jungle.** The upward walk has zero flags. The bungalow walk flags one tile at frame 124, pixel (440, 200), where moving leaves cover the moon. The other parts of the sky keep their brightness.
- **Town and bridge.** In town the nearby illuminated sign, its lettering and lamp sweep across the left of the frame. At the bridge, fronds cross the sky and water during the approach. The later flags follow the tower and near deck against the water as they leave the frame.

Every flagged tile has a build, walk, frame, Model Tick, top-left pixel, signed RGB change and visual cause. The trace also gives the measured camera, torch gain and render scale for every frame. There were zero unexplained lighting changes in this recording. [Event ledger](events.csv) · [Frame trace](trace.csv)

## Representation and lighting

The 183 desktop tree specimens use their full geometry through 64 m. From 64–68 m the full and simplified meshes partition the same four MSAA samples. The middle tier retains 31.5% of the full triangle count across the catalog, including the surviving vertices' material, normal and wind data. It hands off at 148–152 m to a 256 px portrait per view with 128 px normals/depth, eight azimuths and a roof view. Variants share one portrait per species and keep their own dimensions. Depth-corrected sampling blends adjacent directions. The phone uses the smaller five-view pack and its 19 m handoff. The three opt-in scanned species use the desktop distances and sample partition.

Both moon cascades use the kit's texel-snapped fit and overlapping bands. They redraw together from the current wind pose. Desktop trees cast from a stable middle mesh across camera LOD changes. Four samples supply foreground depth and motion to TAA. Mixed leaf/sky samples and surfaces that fail the previous-depth test select current colour. The wind field includes the previous deformation in the motion pass. Desktop renders at native scale to preserve temporal history while entering denser cells.

Point shadows follow fixed lamps and static architectural casters. The existing lamp halo cutoff fades, continuous exposure adaptation, per-frame AO and fog remained in effect. The town and bridge records contained local moving silhouettes. Neither recorded a jump from one of those systems.

## GPU cost

Both fixed-view runs used the desktop tier at 800 × 480, scale 1. Timing ran separately from the instrumented draw counts. The kit debug probe reports its timed passes. Whole-frame GPU time is the median of seven separate kit frame-timer readings. Draws count nonempty draws after culling. Triangle counts cover the entire World submission, including shadow and reflection passes, render bundles and indirect instance counts read back from the GPU. Ranges cover nine submissions. Texture estimates include layers, mips and MSAA, with depth24plus counted at four bytes per sample.

| Fixed view | Kit probe ms | Whole frame ms | Nonempty draws | Submitted triangles, millions | Texture MiB |
|---|---:|---:|---:|---:|---:|
| Deep jungle, torch falter | 2.76 → 3.42 | 7.24 → 21.78 | 643–882 → 1,433 | 5.70–7.86 → 21.80 | 565.2 → 599.6 |
| Bungalow approach | 1.58 → 3.23 | 5.00 → 11.61 | 563–773 → 985 | 4.53–6.20 → 9.90 | 656.2 → 690.6 |
| Upward jungle | 1.97 → 3.83 | 5.96 → 12.08 | 542–747 → 939 | 4.62–6.29 → 9.31 | 656.2 → 690.6 |
| Bridge path | 2.35 → 4.20 | 6.40 → 20.77 | 595–824 → 1,232 | 4.75–6.65 → 14.71 | 656.2 → 690.6 |
| Town edge | 7.04 → 16.26 | 9.94 → 27.26 | 860–1,152 → 1,852 | 6.36–8.34 → 19.62 | 650.8 → 685.3 |

The desktop atlas and temporal targets add 34.5 MiB at this resolution. Whole-frame GPU time exceeds the 16.7 ms budget for 60 Hz at the town edge, bridge and deep-jungle torch cameras on this machine. The geometry and two fresh moon maps account for much of the extra submitted work. The individual measurements include all issued draws, probe ranges and pass counts. [GPU measurements and still camera states](metrics.json)

Run the same detector and profiler from a production build. Use the same script with `--dist /path/to/control/dist` for the control. The checked-in control is main at `6feb88b`.

```sh
npm run build
node tools/lighting-walk.mjs /tmp/night-walk
node tools/lighting-walk.mjs /tmp/night-walk --metrics
```
