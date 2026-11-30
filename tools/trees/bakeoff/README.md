# Tree bake-off

From the repository root, install the game's locked dependencies and the isolated research tools. Use Python 3.11 on a platform with a Blender 4.5.3 wheel, plus curl. The GLBs and intermediate PNGs live in a scratch directory. Mesh generation and rendering run offline after the fetch.

```sh
npm ci
uv venv --python 3.11 /tmp/tree-bakeoff-env
uv pip install --python /tmp/tree-bakeoff-env/bin/python -r tools/trees/bakeoff/requirements.txt
source /tmp/tree-bakeoff-env/bin/activate
cache=/tmp/tree-bakeoff
frames="$cache/frames"
scripts=tools/trees/bakeoff
plates=docs/captures/tree-method-bakeoff
python "$scripts/assets.py" "$cache"
node --import tsx "$scripts/baseline.mjs" "$cache"
for species in mango coconut banyan; do
  for method in current growth asset hybrid; do
    python "$scripts/render.py" "$cache" "$frames" "$species" "$method" --seed 42
  done
done
python "$scripts/plates.py" "$frames" "$plates"
python "$scripts/costs.py" "$cache" "$plates/cpu.json"
```

Run `python "$scripts/seeds.py" hybrid mango` to check seeds 0–60 and repeat seed 42. Substitute each generated method and species for the full 366-bake sweep. A different seed changes generated specimens. The shipped control uses its first catalog variant and the imported asset uses its published geometry.

The renderer writes four views and one JSON record per specimen. The record counts triangles after import, all source image pixels and encoded image bytes. A texture shared across seeds incurs storage once. The current control retains its vertex tint and cutouts. Cycles approximates its bark relief and leaf tint. Inspect the game's own material response separately with the README command below.

```sh
npm run assets:sheets -- --asset tree/mango --asset tree/coconut --asset tree/banyan --out /tmp/tree-inspector
```

Source credits, modifications, camera assumptions, and the decision are in the [bake-off report](../../../docs/tree-method-bakeoff.md).

## Scanned banyan, streaming and hilltop inspection

Use the same cache, Python environment, `scripts`, `frames` and `plates` as above. These commands fetch the CC BY banyan scan and CC0 coastal crown once, then bake independent resources. Keep the scratch cache outside the game. The near package alone is about 106 MiB. The habitat inspection also downloads the forest floor and the rainforest environment.

```sh
python "$scripts/hero_sources.py" "$cache"
node "$scripts/hero-lods.mjs" "$cache"
python "$scripts/stream.py" "$cache" bake-far
python "$scripts/stream.py" "$cache" bake-far --elevated
hero="$cache/hero"
python "$scripts/landmark.py" "$cache" "$hero" near 8 50
python "$scripts/stream.py" "$cache" view "$hero" 28
python "$scripts/stream.py" "$cache" view "$hero" 50
python "$scripts/stream.py" "$cache" view "$hero" 50 --night
python "$scripts/habitat.py" "$cache" "$hero"
for method in current growth asset hybrid landmark; do
  python "$scripts/leaves.py" "$cache" "$hero" "$method"
done
python "$scripts/blade.py" "$cache" "$hero"
for representation in mesh side elevated; do
  python "$scripts/crown.py" "$cache" "$hero" "$representation"
done
node --import tsx "$scripts/town.mjs" "$cache"
for method in current landmark; do
  for light in day night; do
    python "$scripts/overlook.py" "$cache" "$hero" "$method" "$light"
  done
done
python "$scripts/landmark_plates.py" "$cache" "$plates/landmark" "$frames"
```

The last command reads the owner-supplied production reference already in `docs/captures/tree-method-bakeoff/landmark/production.webp`. `stream.py view` starts with an empty scene, selects the tier from distance in metres, and writes the opened packages, bytes and triangle counts next to its frame. `--angle` sets the azimuth in radians. The overlook selects the 25° atlas when the viewer is more than 12.5° above the crown centre.
