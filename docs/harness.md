# The test harness

Jump to any game state on demand, draw it for real, and record it. The same state and seed give the same Model and the same picture every run, because the page never waits on the wall clock.

## How it works

`?harness` hands the frame loop to `window.harness` ([`src/game/harness.ts`](../src/game/harness.ts)). An agent steps the game by hand, one Tick (1/30 s) per frame, so nothing depends on how fast the machine draws.

| Pinned for the run | By |
| --- | --- |
| Time | A hand-stepped clock: `web.host` is given `schedule: false` and the harness calls `loop.run`. |
| Randomness | `Math.random` is seeded from `?seed=` (the kit's particle bursts use it). |
| Resolution | The dynamic resolution is held at full (`test.pinResolution`). |
| Townsfolk, props, pond | `settle()` waits for them before anything is judged (`test.villageReady`, `test.drawing`). |
| Torch and exposure | `settle()` steps Ticks until the torch has eased to where the Model wants it, then jumps the exposure to its target and draws 16 frames for TAA. |
| The picture | The finish pass draws into a texture of its own and the harness reads the pixels back. The canvas is never presented. |

The last row is why an Amp orb's software GPU can run the game at all. SwiftShader cannot create the swap chain of a WebGPU canvas; the first `getCurrentTexture()` destroys the GPU context. The game then dies with "A valid external Instance reference no longer exists", and screenshots are white.

## API (`window.harness`)

| Call | Does |
| --- | --- |
| `ready()` | Waits for the first frame, then settles. |
| `enter(name)` | Runs a viewpoint or encounter by key, id or shot name (`dhole-pack`, `tea-shop`, `W`), then settles. |
| `goto([x, z, yaw, pitch, height])` | A free camera, then settles. Works in the town: the residents are awaited first. |
| `advance(seconds, render = true)` | Game seconds on. With `render` false the Model ticks without drawing. |
| `shot()` / `frame(true)` | The PNG (base64) of the held frame / of the next Tick's frame, for video. |
| `key(type, name, { meta, ctrl, alt, shift, lost })` | A real `KeyboardEvent` through the game's own handlers. `lost: true` never delivers the key-up. |
| `blur()`, `look(yaw, pitch)`, `send(command)` | Focus loss, mouse look, a Command to the Model. |
| `state()`, `trace()`, `problems()`, `states()` | The Model and World as numbers, sampled every 0.2 s, what went wrong, every state name. |

## Jump there yourself, in your own browser

Open the dev server at any named spot from [`src/content/viewpoints.ts`](../src/content/viewpoints.ts) with `?preset=<name>`, or at any coordinates with `?at=x,z,yaw,pitch,height`. Add `harness` to step the game by hand and call `await harness.enter('church')` or `await harness.goto([88, 42, 0, -0.1, 1.62])` from the console.

| Place | URL |
| --- | --- |
| The mosque, through its gate | `/?seed=42&preset=mosque` |
| The church, from the road | `/?seed=42&preset=church` |
| Any spot | `/?seed=42&at=x,z,yaw,pitch,height` (yaw 0 faces -z, π/2 faces -x; height is the eye above the ground) |

A new place is one line in `SPOTS`: a key, a shot name and `[x, z, yaw, pitch, height]`. Start the shot name with `town` so the town's residents and props load round it. The key then works as `?preset=`, `harness.enter` and `npm run record -- --start`. Letter and digit keys are also chords (backquote, then the key).

## What it reports

`problems()` collects what no screenshot shows:

- **stuck key**: the Model holds a movement key the keyboard no longer holds. macOS drops the key-up of a key pressed while Cmd is down; this is how the player kept sliding sideways.
- **drift**: the player moves for over a second with no key down.
- **encounter in the dark**: a `summon`, `showPack` or `startle` Command applied before the torch had eased up. This is how the dhole pack was invisible.

## Recording (`npm run record`)

```sh
npm run record -- --doctor                                    # what this machine can do
npm run record -- --list                                      # scripts and state names
npm run record -- --script run-at-pack --out /tmp/rec         # a script from tools/record/scripts.ts
npm run record -- --start dhole-pack --advance 6 --out /tmp/rec
npm run record -- --at -29.7,27.8,2.78,0.03,1.62 --advance 3 --out /tmp/rec   # free camera, town too
npm run record -- --suite --built                             # every state check; exit 1 on a problem
```

Each run writes `clip.mp4`, `sheet.png` (a contact sheet), `shots/*.png` and `samples.json` (the URL, the final state, the trace and the problems). `--built` serves `dist/` (run `npx vite build`); without it the Vite dev server runs. A script marked `expect` is a canary: it provokes a problem on purpose and fails if the harness does not report it.

## Where to run it

| Machine | Adapter | Does |
| --- | --- | --- |
| Mac satellite | Apple GPU | Everything. Boot about 10 s, first frame 4 s, a frame 12 to 24 ms. |
| Amp orb | SwiftShader | State checks only: `--suite` skips the scripts that draw. Boot 35 to 80 s, then a frame takes 1 to 2 minutes at 960×540, and about a minute even at 320×180, so settling and video are out. Each state check takes about 3 minutes; the suite about 20. |

From an orb, `tools/record/mac.sh` does setup, build and recording on a Mac satellite. See [the verify skill](../.agents/skills/verify/SKILL.md).
