# Hero assets are meshes; the rest stays procedural

Code primitives in `src/render/geo.ts` stay for what they do well: vegetation, stones, terrain and modular architecture. Hero assets, such as the Nandi statue and auto rickshaws, become glTF meshes (CC0-sourced, generated or modelled). They enter through the existing prop pipeline (`tools/models/`, `public/models/`) and are listed in one asset manifest. Today the rickshaw exists twice as primitives (`src/world/town/traffic.ts`, `src/world/town/street.ts`), and Nandi is ellipsoids (`src/world/town/temple.ts`).
