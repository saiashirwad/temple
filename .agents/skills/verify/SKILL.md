---
name: verify
description: Verifies the temple game by jumping to any game state, rendering it for real on a GPU, and recording video, screenshots and Model samples, with input-bug checks (stuck keys, drift, encounters in the dark). Use before claiming a visual, gameplay, encounter, town or input change works, or to record before and after clips.
---

# Verify the game

The harness (`window.harness`, [docs/harness.md](../../../docs/harness.md)) steps the game by hand at 1/30 s, so one state and seed give the same Model and the same picture every run. No human is needed on any path below. Never judge a picture from an orb's own screenshots: its software GPU draws white canvases.

## Pick the path

| You need | Run on | Time |
| --- | --- | --- |
| Pictures, video, how a scene looks | Mac satellite (Apple GPU) | boot 10 s, suite 1 min |
| Model state, input bugs, encounters, no picture | the orb (software WebGPU) | about 3 min per script (the first frames draw slowly), 20 min for the suite |

## Doctor

```sh
npm run record -- --doctor
```

Prints `mode: gpu` (everything works), `mode: software` (state checks only) or `mode: none`. In an orb it says software; in a Mac satellite it says gpu.

## Launch: Mac satellite (pictures and video)

1. `mac_sidecar` action `start`.
2. `mac_shell`: `bash tools/record/mac.sh --suite --out /tmp/rec`. The script installs dependencies and Chromium if needed, runs `npx vite build` when the source is newer than `dist/`, prints the doctor, then runs `tools/record.ts --built` with your arguments. Pass any `npm run record` option after the script name.
3. `mac_download` path `/tmp/rec`. Then `view_media` the PNGs and the contact sheets (`sheet.png`); read `samples.json`.
4. Edit repository files on the orb only: the Mac mirror is one way and each `mac_shell` re-syncs it. Run Mac commands one at a time.
5. `mac_sidecar` action `stop` when finished. The orb path below stays available throughout.

## Launch: orb (state and input checks)

```sh
npx vite build                          # about 80 s
npm run record -- --suite --built --out /tmp/rec
```

The suite skips the scripts that draw (`idle`, `town`); it runs the other six. Run it in the background and read `/tmp/rec/*/samples.json`: results print only at the end. Run one script, or enter a state with the dev server: `npm run record -- --script keys --out /tmp/rec` (add `--built` to use `dist/`).

## Drive

| To | Run |
| --- | --- |
| Jump to a state and look at it | `npm run record -- --start dhole-pack --advance 6 --out DIR` |
| A free camera, town included | `npm run record -- --at -29.7,27.8,2.78,0.03,1.62 --advance 3 --out DIR` |
| A scripted input sequence | `npm run record -- --script run-at-pack --out DIR` |
| All state and input checks | `npm run record -- --suite --built` (exits 1 on a problem) |
| See what exists | `npm run record -- --list` |

Add a state: a viewpoint in `src/content/viewpoints.ts` or an encounter in `src/game/presets.ts`; `--start` finds it by key, id or shot name. Add a script: a key in `tools/record/scripts.ts`. A script that provokes a problem on purpose sets `expect` and is a canary.

## Evidence

Each run writes `clip.mp4`, `sheet.png`, `shots/*.png` and `samples.json`. Look at the pictures; do not rely on the verdict alone. `samples.json` has `problems`: a stuck key, drift with no key down, or a summon or showPack before the torch was up. An empty list is a pass. Before and after clips taken at the same `--start` and `--advance` line up frame for frame.

Every feature has its own page under [features/](features/README.md), with prerequisites and the end state to check.

## Cleanup

`mac_sidecar` action `stop`. Recordings go to the `--out` directory (default `.amp/recordings/latest`, git-ignored); copy what a report needs to `.amp/in/artifacts/`. The tools leave no server running.

## Known limits

- Software WebGPU draws a frame in 1 to 2 minutes, so an orb cannot settle a scene, take a screenshot or record. Its picture is correct only through the harness readback.
- Box3D's determinism is assumed, not measured. Compare the numbers in `samples.json` between two runs before relying on a bit-exact match.
- Audio is not recorded.
