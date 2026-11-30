# Stay on TypeScript, WebGPU and typegpu-kit

We considered rewriting the game in Odin, and moving to Unreal Engine 5. We stay on TypeScript with typegpu and typegpu-kit in the browser, for three reasons:

- Friends must be able to play from a link, with no install.
- The measured costs are GPU work and asset size. Another language would reach the same GPU through the same WebGPU API, so neither cost would change.
- Agents work far better in TypeScript, and typegpu-kit already provides lighting, shadows, ambient occlusion, TAA, impostors, poses, particles and fog.

The gap to the north star is content and art direction, not language. If a native, install-only build ever becomes acceptable, Unreal Engine 5 is the alternative to revisit, not a lower-level language.
