Read node_modules/@typegpu/kit/skills/typegpu-kit/SKILL.md and node_modules/typegpu/skills/typegpu/SKILL.md before writing GPU code.

## Direction

- The game's purpose comes first: give friends who have never been to Kerala the felt, sensory experience of a village at the edge of the Western Ghats where the owner grew up (its sounds, people, beliefs, forest and weather). Read `docs/vision.md` before any work on story, culture, wildlife, sound or atmosphere, and use `docs/research/` for sources. The vision is a proposal; ask the owner before building its larger items.
- Use the terms in `GLOSSARY.md` (Model, World, Command, Fact, Tick, Storyline, Control surface) in code, docs and messages.
- The visual bar is a modern AAA open-world jungle at walking height, set in Kerala (see the north star in `docs/plan.md`). Trees, foliage and textures don't compromise on quality. Get performance from LOD, streaming, instancing and baking.
- Start from `todo.md` for what's left, in order.
- Read `docs/plan.md` for goals and order of work, and `docs/adr/` before changing game state, collision, loading, the workbench or assets. A task brief in `docs/tasks/` is self-contained; start from it when assigned one.

## Working on the game

- Find the owning file and a runnable scenario in the README. Keep authored values in `src/content/`. Give the game and its workbench the same placement function, route step or story transition.
- For quests and inventory, follow `src/sim/departure.ts`. An input becomes a typed command. A transition reads the current model and returns the next state and facts. The HUD, sound and capture code consume those results at the boundary. This is where the Elm model/update/view pattern fits. [The Elm Architecture](https://guide.elm-lang.org/architecture/)
- For work repeated across thousands of instances, group data by the operation that consumes it. Keep static meshes and placements reusable. Mutate the existing frame buffers in the render loop and measure at a fixed viewpoint before changing their layout.
- Add a workbench scenario as `src/workbench/scenarios/<id>.ts`. Give it URL parameters for values another person needs to reproduce. For a named capture, await `checkpoint(name, state)` after applying the transition and updating the view, before sending the next command. Keep the state serializable.
- Define named viewpoints in `src/content/viewpoints.ts`. Put each encounter’s ID, starting spot, required resources, setup, and verdict together in `src/game/presets.ts`. The workbench discovers those definitions. `src/game/launch.ts` resolves the URL before scene creation, and `src/game/replay.ts` drives the input sequence. Install the requested state before presenting the first frame. Exercise a direct entry and the ordinary play path when they share code.
- Run browser automation headlessly. A visible browser requires an explicit request from the user for that run. Use the saved frames and clips to inspect results.
- `npm run lint` checks authored game code, tools and tests with the vendored anti-slop rules and the game’s debug-marker checks. For a focused pass, run `npx oxlint path/to/file.ts`. The upstream revision and local rule change are recorded in `tools/oxlint/anti-slop/UPSTREAM.md`.
- Run `npm run check` and `npm run build` before each atomic commit. For visual or narrative changes, run the relevant capture command from the README and inspect the image or clip alongside its state trace.

## Structure

- Keep the layers apart. `src/sim/` holds Model transitions: no GPU, DOM, `render/`, `world/` or `game/` imports, and no `Math.random`, `Date` or `performance.now`. `src/world/` builds the World's geometry and data on the CPU. `src/render/` owns GPU code. `src/game/scene.ts` wires systems together and records the frame; put new logic in the system it belongs to. Fix existing breaches when you touch them (listed under architecture cleanup in `todo.md`).
- Name a file after what it holds, in kebab-case, never with a version suffix (`trees2`, `-new`, `-old`). Open it with a comment saying what it is.
- When a catalogue file passes about 800 lines, split it at its section banners into a folder with an `index.ts`. Add a new kind of thing (a house, a prop family, a species) as a new file, not another branch in a big one.
- Get randomness from `src/math/random.ts`. Don't hand-write another hash or generator.
- Delete dead exports, re-export shims and unused files in the same change that removes their last user. Don't keep compatibility aliases.

## Assets and loading

- Asset quality is not traded for load time. Use lossless compression, streaming, caching and baking instead.
- Register every shipped file in `src/content/asset-files.ts`; `npm run assets` fails on unregistered files in `public/`.
- Load every `.glb` through `loadModel` in `src/render/model-files.ts`, never `gltf.load` directly. Release builds gzip models (`tools/build/gzip-models.ts`) and only `loadModel` unzips them.
- Start downloads in the scene's loading phase. Don't fetch or await at module import time.
- Whatever holds back the first frame must be visible in it. Stream the rest afterwards, near the camera first.
- Measure a loading change with `npm run startup -- --runs 3 --detail --mbps 50 --latency 40 --out DIR '/?seed=42'` on a real GPU, before and after, and look at the saved first-frame screenshot. Report the median.

## Checking on a real GPU

- An Amp orb has no GPU; its headless Chromium renders a white canvas, so screenshots from it prove nothing about the picture. Use the Mac satellite (`mac_sidecar start`, then `npm ci`, `npx playwright install chromium` and `npx vite build` there), where headless Chromium gets an Apple GPU adapter and every capture tool in `tools/` works.
- For restructuring with no visible change, prove it without a GPU: `npm run check`, `npm run build`, and identical `dist/assets/*.bin` names (they carry content digests) before and after.
