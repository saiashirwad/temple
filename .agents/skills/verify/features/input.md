# Keys, focus and Cmd chords

- **Start:** `--suite` runs `keys`, `cmd-a-lost-keyup`, `cmd-after-strafe`, `blur-with-keys`, `canary-stuck-key`. They need no GPU and run in an orb.
- **End state:** all `ok`. `samples.json` `problems` is empty for the first four. In `canary-stuck-key` a key-up is lost with no Cmd involved, and the run must report `stuck key a`; that proves the detector works.
- **Failure looks like:** `stuck key …` (the Model holds a key the keyboard let go) or `drift: sliding … with no key down`.
- **Add a case:** a script in `tools/record/scripts.ts` using `d.key(type, name, { meta, lost })`, `d.blur()`, `d.hold(keys, seconds, false)`.
