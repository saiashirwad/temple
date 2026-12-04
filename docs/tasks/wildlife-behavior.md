Status: done

# Task: realistic Pack and Herd behaviour

Read `AGENTS.md`, `GLOSSARY.md`, `docs/plan.md`, `docs/adr/0001-model-world-split.md` and `docs/tasks/model-world-slice.md` first.

## Goal

The Dholes and the Herd behave like real animals, with behaviour that emerges from what they perceive, not from scripts. The game should be tense and believable, not a horror game: animals are wary, curious, territorial and protective. Danger comes from misreading them, not from monsters hunting you.

## Research first

Write `docs/wildlife-behavior.md` from field sources: ethology papers, forest department guidance, naturalist accounts from the Western Ghats. Cite them. Cover:

- **Dholes.** Pack structure, whistle communication, how they hunt (coursing, ambush at water, flanking), how they react to people (usually shy, bolder in numbers, mobbing, curiosity), what makes them press or break off (posture, eye contact, retreating or turning your back, running, light, noise, a person standing tall), and how they treat a person up high. Say plainly where the owner's ideas match real dholes and where they don't. For example, attacks on people are rare, so decide what is believable.
- **Asian elephants.** Herd structure (matriarch, cows, calves, no adult bulls), feeding and movement, how they sense people (smell on the wind, hearing, poor eyesight), warning displays (ears out, head up, trunk raised, rumbles, trumpeting, kicking dust), mock charge vs real charge, what calves change, how to creep past safely (downwind, distance, quiet, cover, never between cow and calf), and how they deal with platforms and trees.
- **Machans.** What a raised platform protects against in reality. Elephants can reach, shake or push a low machan. Dholes wait and give up. Darkness and noise matter.

## Design

1. Give each animal perception: sight (cone, range, light level, the torch, movement), hearing (footsteps, running, crouching, voice), and smell (wind direction from the World). Give it internal drives, such as fear, curiosity, aggression, hunger and protectiveness. Use a utility or drive-based selector, with hysteresis so animals don't flicker, plus steering in the World. Avoid scripted triggers.
2. Handle the player's posture as a perceived signal: facing them vs turning your back, standing tall vs crouching, walking away slowly vs running, torch in the eyes, holding ground. For the Pack, this should shift the odds between pressing, circling, testing and breaking off. For the Herd: alert, displays, mock charge, retreat, or a real charge when a calf is threatened or a cow is surprised close.
3. Make the machan a believable refuge rather than an absolute one: Dholes wait below and lose interest, while a startled elephant may shove a post. Read `src/world/trail/machan.ts` and how `src/sim/danger.ts` treats being aloft today.
4. Put the tunable parameters for each species in `src/content/` with names that suit a Control surface later (for example boldness, wariness, protectiveness). Keep the dozens of low-level timings derived from them.
5. Keep the behaviour deterministic from the seed.

## Integration

Another task is moving `src/sim/` into a Model/World split (branch `model-world-split-fixed-tick`, not yet pushed when this brief was written). Run `git fetch` and check `gh pr list`:

- If the slice has merged, build on `main`.
- If its branch exists but hasn't merged, branch from it and rebase as it moves.
- If neither exists yet, start with the research and with pure behaviour modules plus tests under `src/sim/` that take plain inputs and return decisions. Integrate once the slice lands.

Behaviour decisions (each animal's state, drives and target) belong in the Model. Movement and poses belong in World systems. Use the clips from `docs/tasks/dhole-asset.md` and `docs/tasks/asian-elephants.md` as they land, and fall back to existing clips until then.

## Done when

- `npm run check` and `npm run build` pass.
- `tsx` tests cover the key reactions:
  - The Pack breaks off from a player who holds ground facing them, and presses one who runs.
  - The Herd escalates from alert to a display to a mock charge when crept up on from upwind, but not from downwind at distance.
  - A cow charges when the player comes between her and her calf.
  - Dholes give up below a machan.
- Headless clips of a Pack encounter and a Herd encounter show the reactions. Inspect them yourself and include them in the PR.
- The research doc explains each behaviour choice.
