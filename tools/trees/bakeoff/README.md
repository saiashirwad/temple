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
