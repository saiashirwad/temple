Status: done

# Task: redesign the workbench UI

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0006-workbench-svelte-overlay.md` first. Start after `world-edit-tools` and any other open workbench panel work have merged. This pass restyles every panel at once.

## Problem

The owner dislikes the current overlay (PR #8): a beige paper card with a forest-green header, a large serif "Workbench" title, number boxes for knobs, and an "Apply changes" button. It looks like a web form pasted over the game, not a tool made for it.

## Direction

- **It belongs to the game.** Use a dark, translucent panel that sits quietly over a night scene. Keep the scene visible and the panel low-contrast until it's used. Use one accent colour taken from the game's warm torch light, and a neutral grey ramp for everything else. Ship no light theme.
- **Dense and calm.** Use small type, a tight grid and few borders. Show numbers in tabular monospace figures. Show hierarchy through size and weight, not boxes and colour.
- **Tactile knobs.** Replace number fields with sliders or drag-scrubbers that show their value and apply live. Show the verdict metrics next to the knobs, and let them update as you drag, so cause and effect sit side by side. Drop "Apply changes" where live apply is possible.
- **One set of components** for every panel: panel, section, knob, toggle, select, metric row, verdict badge, brush palette and tool button. Control surfaces, the Model inspector, the asset library and the edit tools all use these components. Keep design tokens (colour, spacing, type, radius) in one file.
- **Agents first, too.** Restyling changes nothing about URL and JSON parameters, scenario ids or verdict output. Headless `npm run scenario` runs must still pass.

## Copy

Run the `/clean-copy` ladder over every string in the overlay. Cut whatever is redundant with what's already on screen, answers a question nobody asked, or hedges. Examples to check: the "Workbench" title under a "Temple" header, "(%)" on knobs that show their own value, the "SCENARIO" label above a select whose options are scenario names, and the verdict footnote ("30 s observation and torch trials · 12 runner passes"). Keep it only if a reader needs it to trust the numbers.

## Done when

- `npm run check` and `npm run build` pass, and the production build contains no overlay code.
- Before and after screenshots of every panel are taken over the same game view.
- Every headless scenario still produces the same verdicts.
- Every string in the overlay has been through `/clean-copy`, with a list of cuts in the PR.
