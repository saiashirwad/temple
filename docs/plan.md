# Plan

## Purpose

The owner wants friends online, who have never been to Kerala, to feel what it is like to be in the village at the edge of the Western Ghats where the owner grew up: its sounds, people, customs, myths, forest and weather. Depth matters more than breadth. A few things done fully beat a checklist. `docs/vision.md` holds the experience proposal, and `docs/research/` holds its sources. Feel and tone take priority over action. Far Cry 4 below is the bar for visual fidelity only, not for story or feel.

## North star

What would a AAA open-world jungle game look like set in Kerala? The bar is a modern AAA open world, the level of Far Cry 4's Himalayan jungle, but with our own world, story and assets. Visual quality and immersion come first, above all in trees, foliage and textures. We don't trade that quality for convenience. Performance comes from LOD, streaming, instancing, impostors, culling and baking, never from making the near view look worse. Judge every visual change against reference photos of Kerala, and against that AAA bar, at walking height.

## Art direction: night

Night is art-directed, not physically literal. It's dark, with blue moonlight and warm practical lights: lamps, the torch, windows. The moon is a large hero moon with a strong halo, not its true 0.52° size. Moonlight comes through the canopy in shafts. Thick, layered fog separates dark foreground silhouettes, a glowing mid-ground haze and the sky. A faint purple-pink glow sits on the horizon. Exposure never lifts night toward day. The owner's reference is the look before 2026-12-01 (commit `c3abfe0`), pushed further.

The current night is a foundation, not a final look. The owner dials it in by chatting with an agent, sharing reference pictures, and having the agent edit the night look values directly. No dedicated tuning tooling is wanted.

## Goals

1. The main output is an agent-friendly harness for designing a game. The current walk is the testbed, and none of its storyline is hard-coded into the tooling. Adding a Storyline, a character or a creature should take as little friction as possible.
2. Finish this game: a curated, open-ish night world with a few hand-made Storylines, not a systemic RPG.
3. Keep loads fast and frames allocation-light (ADR 0001, 0003, 0005).
4. Keep the Model easy to reason about. What is rendered must reflect the Model, and a replay must be exact (ADR 0001).
5. People and agents shape behaviour and look through Control surfaces, never through bones or single timings (ADR 0006).

No code is sacred. Keep the assets, shaders and the look of the world, and rewrite anything else.

## Full-detail World entry

Cold production Chromium with seed 42 loaded 73.3 MB and 289 shader modules before revealing the town, and 71.4 MB and 219 modules at the bridge. Both entries now prepare nearby residents and full materials before reveal. The measured walk used about 8 MiB more texture memory. [Matched clips and counts for all four entries](captures/distant-detail/README.md)

## Baked World startup counts

Cold production Chromium, one seed-42 run per entry. Both builds include the World brush editor, the same baked ground and the same wildlife assets. Bytes count requests completed by the first frame, including transfer overhead. Shader counts come from `npm run startup -- --detail --gpu`.

| Entry | Main bytes (`f0920cc`) | Baked World bytes | Shader modules, both builds |
|---|---:|---:|---:|
| Town | 26,940,953 | 30,760,329 | 159 |
| Bridge | 25,070,302 | 28,889,678 | 131 |
| Bungalow ending | 22,416,109 | 26,235,485 | 136 |
| Herd | 36,468,369 | 40,287,745 | 138 |

The bake adds 3,819,376 transferred bytes per entry. It removes 51 runtime-built render meshes and 46 runtime-built Box3D terrain patches. The new layout exposes 45,066 vegetation placements as typed arrays, eliminating the 108,166 placement records and position or tint arrays retained by the previous decoder. These counts exclude the kit's instance bookkeeping, Box3D body creation and live actor state.

At the first presented frame, town and bungalow were pixel-identical to main. One green channel in the temple frame changed from 66 to 65. A repeat capture of main produced 65 at the same pixel. First-frame state and scenario traces matched at all three viewpoints after excluding boot timings. [Matched viewpoints](captures/baked-world/viewpoints.webp) · [Comparison data](captures/baked-world/viewpoints.json)

## Baseline (cold Chromium, production build, median of 3)

| Entry | First frame | Downloaded | Shader modules |
|---|---|---|---|
| `/?seed=42` | 1846 ms | 18.3 MB | 249 |
| `/?preset=3&seed=42` | 1466 ms | 12.1 MB | 192 |
| bungalow ending | 1380 ms | 11.5 MB | 226 |
| `/?preset=h&seed=42` (Herd) | 2148 ms | 21.8 MB | 236 |

Measured 2026-11-30 with the hero assets and Box3D ready before the first frame. Concurrent work shared the measurement machine. The preceding Box3D baseline was 1252, 1074 and 1192 ms respectively. The 2026-11-26 medians before upfront collision loading were 908, 728 and 783 ms respectively. Measure with `npm run startup -- --detail --gpu`. Rerun after each load-path change and update this table.

## Order of work

`todo.md` at the repo root holds the current, ordered list of open work. The table below is the original plan and is partly done.

Each task brief in `docs/tasks/` is self-contained. Tasks in the same row can run in parallel worktrees.

| Step | Tasks | Notes |
|---|---|---|
| 1 | `tree-generation` and `plant-generation` (top priority), `model-world-slice`, `hero-assets`, `asset-manifest` | The slice owns `src/sim/`, `src/game/` and `scene.ts`. The asset tasks stay out of them. |
| 2 | `bake-world`, `svelte-workbench` | Both touch `scene.ts` load code after step 1. |
| 3 | `render-consolidation`, `dhole-control-surface` | Consolidation needs the baked geometry. The Dhole surface needs the Pack in the Model. |
| 4 | Terrain and vegetation edit tools, path-wear surface | Built on the workbench overlay and the bake step. |

The hot-path allocation fixes from the audit are part of `model-world-slice` (sim code) and `render-consolidation` (actor and lamp writes).

## Queued

- `architecture-cleanup` (docs/tasks/architecture-cleanup.md): a strict Model/World and data-oriented pass with no change in performance or looks. Runs after the open wind and LOD/lighting-stability work merges, and before the load-time pass, so that pass measures the cleaned-up code.

- Load-time pass, once the current visual work merges. Target: with assets already downloaded (warm HTTP cache), every entry (the town start, presets and the bungalow ending) is **playable** in under 10 seconds, every time. Playable means the "Lighting the lamps…" screen is gone, the player can move, and the world around them is at full detail, not still streaming in. A first frame alone doesn't count.
  - Fix the measurement first. `npm run startup` reported a 1.07 s cold first frame on 2026-12-01, but a plain Playwright load of the same build measured 11.9 s cold and 1.7–2.1 s warm. Make the tool measure time to playable as defined above, in both cold and warm modes.
  - Then cut whatever stands in the way: shader compiles, decoding, uploads, streaming of the near world, and anything still generated at load.
  - The Vite dev server didn't reach a first frame within 3 minutes. Dev loads should also become usable.
  - Compress GPU textures (KTX2 with BC7, ASTC or ETC2, chosen per device). The surface-dressing scan arrays from PR #29 alone take 106.67 MiB on the large tier.

- Cleanup: reference photos used only by the asset library are in `public/beasts/references/` (PR #23) and `public/beasts/dhole-reference.webp` (PR #24), so they ship with the game. Move them, and any similar dev-only reference images, out of `public/` into a dev-only path.

## Open questions

- Whether Model parts become actor-model actors, and what to call them (ADR 0001).
- The Storyline syntax, which waits on the owner's DSL examples (ADR 0002).
- When to model the encounter overlap (Pack, Herd, going down, finale) in Quint or TLA+. This is a side experiment, not a priority.
