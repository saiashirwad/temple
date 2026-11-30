# Bake and inspect the engine slice

Prepare the pinned inputs and the near and mid source packages with the [bake-off instructions](../bakeoff/README.md). Use a scratch directory outside the game. From the repository root run

```sh
npm ci
node tools/trees/engine/meshes.mjs /tmp/tree-bakeoff /tmp/tree-engine public/hero-trees
uv venv --python 3.11 /tmp/tree-engine-env
uv pip install --python /tmp/tree-engine-env/bin/python -r tools/trees/engine/requirements.txt
/tmp/tree-engine-env/bin/python tools/trees/engine/textures.py /tmp/tree-engine public/hero-trees
npm run build
node --import tsx tools/trees/engine/capture.mjs dist /tmp/tree-evidence slice 1 2 tree-overlook tree-roots tree-leaves tree-mango tree-coconut tree-walk
node --import tsx tools/trees/engine/capture.mjs /path/to/clean/main/dist /tmp/tree-evidence main 1 2 tree-overlook tree-roots tree-leaves tree-mango tree-coconut tree-walk
```

Build the comparison plates from both capture runs with the same Python environment and ffmpeg on PATH.

```sh
/tmp/tree-engine-env/bin/python tools/trees/engine/plates.py /tmp/tree-evidence /tmp/tree-bakeoff docs/captures/hero-trees
```

The meshes share colour and tangent-space normal array layers across distance tiers and placements. Meshoptimizer simplifies and reorders each module before the writer packs it. The compressed KTX2 mip chains run down to one texel. The far bake projects the assembled mid geometry from eight azimuths and two elevations. Its two arrays carry albedo/coverage and tree-space normal/signed depth. The renderer rotates normals with the specimen and offsets the lighting sample by the stored depth. The depth attachment still receives the card plane.

The capture command uses a fresh headless Chromium page per viewpoint. The two builds use identical seed, coordinates and viewport. The walk holds W for sixteen seconds and records position and tier weights alongside the canvas video. The probe measures GPU time separately from the single-frame indirect argument readback. Texture byte counts are descriptor-derived allocation estimates and exclude driver-private storage.
