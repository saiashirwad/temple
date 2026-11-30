# temple

```sh
npm ci
npm run dev
```

## Inspect assets

Run `npm run assets -- --list` to list asset IDs, kinds, sources and licences and check shipped files. Register a file-backed mesh in `src/content/asset-files.ts` with its path relative to `public/`. Poly Haven import recipes live in `src/content/props.ts`. An optional `reference` is an image path relative to `public/`.

Open **asset.inspect** in the workbench, select a mesh, then choose **Turntable sheet** to view or save the PNG. The same sheet can be rendered headlessly from the command line.

```sh
npx playwright install chromium
npm run assets:sheets -- --out /tmp/temple-asset-sheets
npm run assets:sheets -- --kind skinned --out /tmp/temple-people-and-beasts
npm run assets:sheets -- --asset monobloc --asset dev_m11 --asset cow --out /tmp/temple-samples
```

The default selection includes file-backed and procedural meshes. Use `--kind mesh` for rigid geometry or `--kind skinned` for people and beasts. Each PNG contains eight angles and a close-up in both daylight and night lighting. The sample command writes `monobloc.png`, `dev_m11.png` and `cow.png` in `/tmp/temple-samples/`.
