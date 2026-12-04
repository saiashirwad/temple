Status: done

# Task: first Model/World slice

Read `AGENTS.md`, `GLOSSARY.md`, `docs/adr/0001-model-world-split.md` and `docs/adr/0004-box3d-sole-collision.md` first. `src/sim/departure.ts` is the pattern to follow.

## Goal

The game runs on one Model with one `update(model, command)` that returns Facts, advanced on a fixed Tick. `danger`, `journey`, `story`, `bungalow-story`, `unease` and the player mode in `walk` move into it. Positions, poses, physics and instance writes stay in World systems that read the Model.

## Known problems this removes

- Two clocks: `walker.update` uses raw `frame.dt` while the journey uses scaled dt (`src/game/scene.ts`, around lines 985–997).
- A 150 ms `setInterval` in `src/game/index.ts` (around line 243) that changes `state.reading` and stands the walker up.
- `later()` closures running in the middle of a frame (`scene.ts`, around line 874).
- Writes into sim state from outside it: `index.ts` writes `torchOff` and `reading`, `journey.ts` writes `people.guard.gone`, and `walk.ts` writes `view.goal`.
- Objects that mix both layers: `Wolf` and `Elephant` in `src/sim/danger.ts`, and the walker. Split each into a Model part and a World table (struct-of-arrays).
- Callback hooks (`say`, `mark`, `sound`, `shove`, `down`, `tell`, `guardGone`, `end`, `sit`) become Facts.
- `Math.random()` in `src/render/actors/herd.ts` (around line 117), and unseeded fallbacks in `src/math/random.ts`. Every stream is seeded by default.
- Per-tick allocation in `danger.ts`: `live()` slicing, `Math.min(...map)` spreads, and tuple returns.
- The analytic `blocked()` gate in `walk.ts` (ADR 0004). Box3D loads before the first frame.

## Scope

1. Define the Model type and the Command and Fact unions in one place under `src/sim/`.
2. Make `update` take only the Model, a Command and the Tick, with no other inputs. World observations such as cover, shrine, ground and guard position arrive as Commands built once per Tick.
3. Make each World system derive what it shows from the Model every frame. One-shot effects come only from Facts.
4. Update presets, scenarios and replay (`src/game/presets.ts`, `chords.ts`, `replay.ts`) to drive Commands instead of reaching into internals (`danger.summon`, `walker.keys`, `state.near`).
5. Add a test that replays one Command log twice and asserts identical Model traces.
6. Add a checkpoint invariant, for example "Pack phase `away` means no Dhole instance is visible".

Work in a worktree, and rebase onto `main` as other commits land.

## Done when

- `npm run check` and `npm run build` pass.
- The ordinary play path and direct preset entries behave as before. Capture the town start, `preset=3` and the bungalow ending, and compare them with captures from `main`.
- The double-replay test passes.
- `npm run startup` is no slower than the baseline in `docs/plan.md` by more than the Box3D load.
