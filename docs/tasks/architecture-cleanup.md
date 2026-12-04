Status: open

# Task: strict Model/World and data-oriented cleanup

Read `AGENTS.md`, `GLOSSARY.md`, `docs/plan.md` and every ADR in `docs/adr/` first, especially 0001 (Model/World split), 0003 (no general ECS), 0005 (baked world pack) and 0008. Start after the open visual work has merged. This pass changes structure, not behaviour or looks.

## Goal

The codebase follows the architecture we chose, with no exceptions, and is no slower afterwards. Many tasks landed quickly, so drift is expected.

## Scope

1. **Audit first.** Write `docs/architecture-audit.md` listing every violation, with file and line:
   - Model state held outside the Model.
   - World code that decides behaviour or story.
   - Facts bypassed by direct calls or callbacks.
   - Hidden inputs to `update`: time, `Math.random`, or reads of World buffers.
   - Second clocks or timers.
   - Per-frame allocations on hot paths.
   - Arrays of objects where a struct-of-arrays table fits.
   - String-keyed maps on hot paths.
   - Duplicated render paths (see `docs/tasks/render-consolidation.md`, still open).
   - Anything generated at load that should be baked.
   - Authored values that live outside `src/content/`.
   - Dead code, flags and experiments left from earlier tasks.
2. **Fix them all**, in small commits that each keep the game identical. Fold `render-consolidation.md` into this pass.
3. **Guards.** Add lint rules or tests that keep the architecture from drifting again:
   - `update` imports nothing from rendering or the browser.
   - No `Math.random` or `Date` in sim code.
   - Replaying the same Command log gives identical Model traces.
   - An allocation check on the frame loop.
4. **Delete what's dead.** Remove leftover experiments, unused assets and stale docs. Move dev-only reference images out of `public/` (see the cleanup note in `docs/plan.md`).

## Proof that nothing changed

- **Before you start:** record replay traces, captures at the named viewpoints, and the CPU and GPU frame times (kit debug probe), draws, triangles, texture memory and load times at fixed views.
- **After the pass:** the Model traces must match byte for byte, the captures must match visually, and no frame time, load time or memory figure may get worse beyond noise. Show the before and after table in the PR.
- `npm run check` and `npm run build` pass, and the new guards pass.
