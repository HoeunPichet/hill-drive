# Summit Rush — Evolution Progress

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

The next development specification is [`roadmap/GAME_EVOLUTION_PLAN_V1.md`](./roadmap/GAME_EVOLUTION_PLAN_V1.md).

## Audit — 2026-12-30

Baseline before evolution work:

- `pnpm check` passed
- 22 unit tests passed
- Menu JS 25.73 KB gzip, CSS 4.28 KB gzip, game chunk 1,813.02 KB gzip
- 3 browser tests passed
- Host `requestAnimationFrame` cadence previously measured at ~32 Hz

## Current status

| Phase | Feature | Priority | Status | Evidence |
| --- | --- | --- | --- | --- |
| A | Audit and baseline | P0 | VERIFIED | Checks above |
| A | Driving quality, camera, input | P0 | IMPLEMENTED | Torque curves, per-vehicle top speed, camera shake, reduced motion, layout remap, input restore after restart. Automated input tests passed. Manual driving-feel notes are separate from those tests. |
| B | Visual identity, audio, UX | P0/P1 | IMPLEMENTED | Distinct vehicle meshes, biome palettes, pooled particles, split audio buses, expanded HUD/settings. Tire marks are configured for high quality but not rendered. |
| C | Garage, vehicles, cosmetics | P1 | IMPLEMENTED | Trail Jeep / Dune Buggy / Rock Crawler, paints, wheels, 3D garage preview, save v2 migration. Unit migration fixture passed. |
| D | Three biomes and map select | P1 | IMPLEMENTED | Countryside, Desert, Snow Highlands share the chunk pipeline. Browser map screen checked. |
| E | Modes, achievements, skill rewards | P1/P2 | IMPLEMENTED | Adventure, Hill Challenge, Time Trial, clean landings, stunt chains, local achievements. Momentum Mastery was not implemented. |
| F | Gamepad | P2 | IMPLEMENTED | Polled once per frame with dead zones. Hardware gamepad testing NOT RUN. |
| F | Ghosts, PWA, weather, photo mode, save export | P2/P3 | DEFERRED | Left unimplemented after A–E. |

## Latest verification — 2026-12-30

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors |
| `pnpm test` | 34 unit tests passed |
| `pnpm build` | Menu JS 30.42 KB gzip, CSS 4.29 KB gzip, game chunk 1,680.39 KB gzip, vehicle view chunk 139.13 KB gzip |
| `pnpm test:e2e` | 4 browser tests passed |
| 1080p headed Chromium play sample | 32.00 FPS mean, frame p50 31.3 ms, p95 31.6 ms, p99 31.7 ms |
| 20 pause/restart cycles | Completed, no console errors |
| 10-minute soak | Completed, no console errors; heap stayed bounded across repeated runs |
| Mid-range mobile | NOT RUN |
| 60 FPS desktop target | Unconfirmed on this ~32 Hz host |

See [`performance/BENCHMARKS.md`](./performance/BENCHMARKS.md) for method and limitations.

## Known issues

- 60 FPS desktop target is unconfirmed on this 32 Hz host.
- Mobile performance NOT RUN.
- Tire marks are not implemented.
- Momentum Mastery is not implemented.
- Draw-call and triangle counts were not recaptured in the latest production soak because the perf overlay is development-only.
