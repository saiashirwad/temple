# Dhole pack

- **Start:** `--start dhole-pack` (summons the pack after the torch comes up) or `--start stand-your-ground`; scripts `stand-and-face`, `walk-at-pack`, `run-at-pack`.
- **Do:** `npm run record -- --script run-at-pack --out DIR` on a GPU machine.
- **End state:** `DIR/clip.mp4` and `sheet.png` show red dogs in torchlight, close, circling; `samples.json` trace has `pack` going `coming`, `searching` or `attack` with `torch` near 1.
- **Check:** the canary `canary-dark-summon` (in `--suite`) must report `summon before the torch was up`. A new encounter preset that summons before the torch settles fails the same way.
