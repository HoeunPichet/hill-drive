# Benchmarks

Actual measurements only. Targets are listed separately in [PERFORMANCE_BUDGET.md](./PERFORMANCE_BUDGET.md).

## Environment

- Date: 2026-12-30
- Machine: Windows desktop
- Graphics: Intel Graphics where previously identified
- Production preview: `http://127.0.0.1:4173`
- Host note: earlier blank-page sampling on this machine measured about 32 Hz `requestAnimationFrame` cadence

## Production transfer

From the latest `pnpm build` after the evolution work:

| Asset | Gzip size |
| --- | --- |
| Menu JS | 30.42 KB |
| CSS | 4.29 KB |
| Garage preview JS | 0.77 KB |
| Vehicle view JS | 139.13 KB |
| Game chunk, including inlined Rapier WASM | 1,680.39 KB |

Menu transfer is under the 300 KB compressed target. First-play transfer, including the game and vehicle-view chunks, stays under the 5 MB compressed target. The compatibility Rapier package is larger than a separate `.wasm` file because the binary is inlined.

## Play sample

Method: headed Chromium, 1920×1080, production preview, countryside adventure, 1.5 s warm-up, then 4 s of `requestAnimationFrame` samples while holding gas.

| Metric | Result |
| --- | --- |
| Frames | 128 |
| Mean FPS | 32.00 |
| Frame time p50 | 31.3 ms |
| Frame time p95 | 31.6 ms |
| Frame time p99 | 31.7 ms |
| Distance at end of sample | 77 m |

This matches the host cadence observed earlier. It does **not** confirm the 60 FPS desktop target.

## Restarts and soak

Method: same production preview session, `tests/e2e/measure.mjs`.

- 20 pause/restart cycles completed with no console errors.
- JS heap after those restarts stayed between about 18.9 MB and 22.1 MB and did not climb without bound.
- A 10-minute soak then ran with repeated countryside runs. Distance samples reached about 597 m, then the run ended and a new run started. Empty HUD samples occurred on the results screen between runs.
- Soak heap samples stayed between about 13.7 MB and 22.8 MB.
- No page or console errors were recorded.

These heap values are `performance.memory.usedJSHeapSize` snapshots. They are not a proof of zero leaks.

## Not measured in the latest pass

| Check | Status |
| --- | --- |
| Draw calls, triangles, chunks, bodies during the latest soak | NOT RUN; production overlay is disabled |
| Mid-range mobile FPS | NOT RUN |
| Real phone touch session | NOT RUN |
| 60 Hz desktop confirmation | NOT RUN |

Earlier development play, before this evolution pass, observed about 30–65 draw calls, under 5k triangles, and at most 12 active chunks. Those older observations are not a substitute for a fresh low-quality capture.
