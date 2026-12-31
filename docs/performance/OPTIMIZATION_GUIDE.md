# Optimization guide

Keep Summit Rush lightweight. Prefer measured changes over speculative systems.

## Do

- Keep simulation outside Svelte state.
- Reuse geometry, materials, and instanced decorations.
- Recycle terrain chunks and pooled particles.
- Lazy-load `Game`, Rapier, and the vehicle preview used by the menu and garage.
- Keep one preview loop, dispose it when leaving the menu or garage, and do not run a decorative gameplay scene on the menu.
- Cap pixel ratio and disable expensive effects on low quality.
- Profile with the same seed, resolution, quality, and device when comparing changes.
- If a feature regresses frame time or resource counts, optimize it, make it optional, or defer it.

## Avoid

- A second animation loop for gameplay.
- Per-frame DOM, storage, or audio-node creation.
- Extra frameworks, workers, or post-processing unless measurements justify them.
- Unbounded particles, decals, recordings, or save history.
- Runtime CDN assets.

## Tuning locations

- Vehicle and quality constants: `src/shared/config.ts`
- Vehicle bodies merge by material in `src/game/rendering/vehicleModels.ts`
- Wheel geometry is shared across the four mounts in `src/game/rendering/wheelMesh.ts`
- Low quality drops brake discs, suspension struts, and extra wheel segments
- Biome slope, grip, and palette: `src/game/terrain/biomes.ts`
- Surface grip and rolling: `src/game/terrain/surfaces.ts`
- Terrain shape: `src/game/terrain/height.ts`
- Terrain envelopes and validation: `src/game/terrain/envelopes.ts`, `src/game/terrain/validate.ts`
- Mode finish distances and medal times: `src/game/modes/modes.ts`
- Career seeds and thresholds: `src/game/progression/career.ts`

## When measuring

Use [BENCHMARKS.md](./BENCHMARKS.md) as the baseline format. Record method and limitations. If the host display is capped near 32 Hz, report that limit instead of claiming 60 FPS.
