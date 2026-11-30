# What's left

The handoff list for agents picking this up on another machine. Read `AGENTS.md`, `GLOSSARY.md`, `docs/plan.md` (north star, art direction: night) and `docs/adr/` first. Every visual change is judged against reference photos of Kerala and a modern AAA open-world jungle at walking height.

## 1. LOD and lighting stability (interrupted, finish first)

The owner reported three problems on the current `main`:

- Trees and plants 20–40 m away look low-poly and blobby against the sky.
- Near-to-far switches are jarring, and foliage shows ghosted doubles during fades.
- In the jungle, lighting changes completely within one or two frames.

State of the work:

- **PR #38** (`smooth-lod-lighting-stability`, open, don't merge as is). It fixes the stability problems, but it also pushes full-detail trees to 64 m and a mid mesh to 148 m. At 800 × 480 on an Apple M5, GPU time went from 5.0 to 11.6 ms at the bungalow and from 6.4 to 20.8 ms at the bridge. That's too slow. Its report and clips are in `docs/captures/lighting-stability/` on that branch.
- **Branch `night-lighting-stability`** (`f4aa46d`, pushed, no PR) is part A. It's lighting-only: torch-gain easing (the seed-42 jungle flash at Tick 11001 came from torch gain jumping 0.15 → 0.68 in one Tick during the scripted unease beat), cascade and shadow stabilisation, light fades, TAA history rejection on foliage and disocclusion, and complementary four-sample handoffs. It keeps `main`'s LOD distances. The first comparison showed GPU time within noise of `main` at five views. It still needs a rebase onto `main`, which includes PR #39 (roadside banyan moved, shared ground exclusions).
- **Branch `night-lighting-stability-wip`** (`52253bc`, pushed) holds uncommitted edits to `scene.ts`, `atmosphere.ts` and `hero-trees.ts`, plus a new `src/render/foliage-handoff.ts`. They're unverified. Read them, then keep or drop them.

To do:

1. **Part A.**
   - Rebase `night-lighting-stability` onto `main` and rerun the jump detector on the jungle-up, bungalow-approach and jungle-torch walks. Expect zero lighting jumps; any flag left must be real scene motion.
   - Confirm GPU time stays within noise of `main` at the same views.
   - Open a PR and merge it.
   - The detector lives in the PR #38 branch's tools and tests. Keep it as a small test script.
2. **Part B: longer detail range within budget.** At 1920 × 1080 on the M5, stay at or under **16.6 ms of GPU time** at the bridge, bungalow, town and upward-canopy views. Levers, in order:
   - Occlusion culling in dense jungle (most mid-distance trees sit behind nearer ones). It was being designed when the task stopped.
   - A much cheaper mid tier (fewer triangles, merged crowns, a cheaper material).
   - Shadows only from the near tier, with an impostor shadow or canopy shadow term beyond it.
   - Sharper impostors (256–512 px, more azimuths and elevations, with normals and depth), so the mesh range can shrink without blobs.
   - An optional desktop "ultra" tier above "high", where "high" meets the budget.

   Report a before and after table at 1080p for each step. Then close PR #38.
3. Wind (PR #37) and the hero trees (PR #36, opt-in with `?heroTrees`) must keep working through the handoffs. The hero trees inherit the 66 m and 150 m bands from part B.

## 2. Queued, in this order

1. **Architecture cleanup.** Run `docs/tasks/architecture-cleanup.md` after section 1. It enforces a strict Model/World and data-oriented structure, folds in `docs/tasks/render-consolidation.md`, and must show no change in replay results, looks or performance.
2. **Load-time pass.** See the queued item in `docs/plan.md`.
   - **Target:** with a warm cache, every entry is playable within 10 s, at full detail, not just a first frame.
   - **Last measurement:** about 1.9–2.6 s warm and 10.5 s cold. A first visit downloads about 73 MB.
   - **Fix the measurement:** `npm run startup` disagrees with plain Playwright loads, so make it measure time to playable.
   - **Compress GPU textures** (KTX2 with BC7, ASTC or ETC2). The PR #29 scan arrays alone take 106.67 MiB on the large tier.
   - **Dev server:** `npm run dev` didn't reach a first frame within 3 minutes. Make it usable.
3. **Dev-only files out of `public/`.** Move `public/beasts/references/` and `public/beasts/dhole-reference.webp`, which only the asset library uses, so they don't ship with the game.

## 3. Known quality gaps (from PR reviews)

- **Trees.** The scanned-tree method works in the engine (PR #36, opt-in). Decide where one landmark banyan goes by default. Rolling it out to every species is on hold until mobile and slow-connection tests are done, because the town view's download rose from 72 to 171 MiB with the flag on. Even under the torch, the brightest leaves still wash out.
- **Leaf litter** (PR #29) reads as a soft brown smudge. Individual leaves aren't visible.
- **Wall moss and climbers** (PR #29) are faint. Moss and ferns should clearly colonise walls.
- **Ambient animals** (PR #21): the texture projection smears on close-up. The langur's head reads like a hood and the civet's muzzle is smeared.
- **Dholes** (PR #24): faces are still slightly toy-like, because the ears are big and round.
- **Elephants** (PR #23): from the side, the back line still leans slightly African.
- **Night look** (PR #34) is a foundation. The owner tunes it by chatting with an agent and sharing reference pictures. Don't build tooling for it. Two known gaps: the cloud hides most of the stars, and the mist is subtle. Look values are in `src/content/night.ts`, and the workbench has a Night look panel.
- **Plant density** (PR #9) thinned the garden and forest floor. Use the Edit World vegetation brush, or authored density, where the ground looks bare.
- **Faint stippling** may remain in the bridge canopy after PR #31. Part A's four-sample handoff should settle it; check.

## 4. Experience: open, waiting on the owner

The owner wants friends who have never been to Kerala to feel the place they grew up in. `docs/vision.md` holds the proposal, and `docs/research/` holds the research behind it. Nothing in it is decided yet. These are waiting on the owner's answers:

- Which of the proposals land, and which personal memories (sounds, people, moments) to add.
- Whether to use the dusk-to-dawn arc (arrival on the last bus, ending at dawn at the bungalow).
- Whether the owner, family or friends will record Malayalam voice lines.
- DSL examples for the Storyline syntax (ADR 0002). The owner mentioned having some.

## Working notes

- The owner wants work orchestrated without asking: merge PRs when the evidence is good, run many agents in parallel, and use GPT Astra (Codex) at `xhigh` for heavy work and Sonnet for UI and design.
- Run `npm run check` and `npm run build` before each commit. Use headless browsers only.
- PR descriptions need before and after captures from real game renders. Offline renders or generated images can be references, never evidence.
- Timing on a busy machine is noise. Report deterministic counts unless the machine is quiet.
- After each visible merge, give the owner a fresh production build to play: `npx vite build --outDir <dir>` then `npx vite preview --outDir <dir> --port 5200`.
