# Performance budget

These are release targets from the game specifications. They are not measured results. Actual numbers live in [BENCHMARKS.md](./BENCHMARKS.md).

| Metric | Target |
| --- | --- |
| Desktop | 60 FPS at 1080p on representative hardware |
| Mid-range mobile | At least 30 FPS; aim for 60 where feasible |
| Physics | Fixed 60 Hz, bounded catch-up |
| Initial menu transfer | Under 300 KB compressed |
| First-play transfer | Under 5 MB compressed including WASM/assets |
| Low-quality draw calls | Under 100 |
| Low-quality visible triangles | Under 150,000 |
| Long run | Bounded chunks, bodies, particles, and stable resource trends |

## Runtime rules

- Lazy-load the game engine and garage preview.
- Keep one gameplay animation loop.
- Cap pixel ratio and shadow cost by quality preset.
- Publish HUD snapshots at a bounded rate.
- Do not write storage from the simulation loop.
- Dispose GPU, physics, input, and audio resources on unmount or replacement.

## Measurement rules

- Record device, browser, resolution, quality, and method.
- Separate targets from measurements.
- Mark unavailable hardware checks as NOT RUN.
- Do not treat a host refresh limit as proof that the 60 FPS target passed.
