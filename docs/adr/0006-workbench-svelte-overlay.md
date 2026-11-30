# The workbench is a dev-only Svelte 5 overlay on the game canvas

The workbench is rebuilt as Svelte 5 panels over the running game, with one consistent look. It replaces the plain-DOM workbench in `src/workbench/` and `workbench.html`. There is one renderer, so a preview can never drift from the game. The production build strips the overlay out.

- A Control surface is three pieces: a zod schema of knobs, a pure function from knobs to low-level values, and a scenario with a verdict. The panel is built from the schema. Agents edit the same JSON or URL parameters and read the verdict and frames.
- Edit tools (terrain brush, vegetation painting, path wear) write authored data into `src/content/`, and the bake step (ADR 0005) consumes it. Edit tools never write code, and the game never runs editor logic.
- We chose Svelte over React because runes give signals without a virtual DOM. A small in-house signal library remains an option if it fits better.
