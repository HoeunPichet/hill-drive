# Test strategy

Automated tests check deterministic systems and critical browser flows. They do not replace driving-feel, visual, audio, or device testing.

## Commands

```bash
pnpm check
pnpm test
pnpm test:e2e
pnpm test:all
```

`pnpm check` runs `svelte-check` and `tsc --noEmit`.
`pnpm test` runs Vitest unit tests in `tests/unit`.
`pnpm test:e2e` runs Playwright against `pnpm preview` on port 4173.

## Unit coverage

| File | Focus |
| --- | --- |
| `tests/unit/terrain.test.ts` | Deterministic countryside height, seams, slope bound, chunk budget |
| `tests/unit/physics-smoke.test.ts` | Vehicle stays on generated trimesh collision |
| `tests/unit/gameplay.test.ts` | Scoring, settlement once, fuel, pickups, landed flips, career biome sanitize |
| `tests/unit/save.test.ts` | Corruption fallback, v0/v1 migration, clamping, memory store, IndexedDB access failure |
| `tests/unit/lifecycle.test.ts` | Fixed timestep, catch-up bound, pause/hidden lifecycle, resume after visibility returns |
| `tests/unit/evolution.test.ts` | Vehicle identity, biome seams, medals, achievements, input mapping, cosmetics |
| `tests/unit/v2.test.ts` | Surfaces, practice, tuning, career, obstacles, ghosts, adaptive quality, v2 migration, rotation, icon coverage |
| `tests/unit/vehicle-v3.test.ts` | Vehicle catalog mounts, cosmetic radius lock, wheel spin wrap and interpolation |
| `tests/unit/obstacle-traversal.test.ts` | Obstacle size envelope, stock-vehicle obstacle passage, jeep drive past the former 384 m stall, reverse recovery, career ferries, adventure seed past the first ferry |
| `tests/unit/terrain-mesh-slope.test.ts` | Adjacent 1 m terrain samples stay within each biome slope cap |
| `tests/unit/v4.test.ts` | Save v4 migration, weekly once-only reward, bronze-none, tutorial steps, ferry placement, jitter landing, ghost generator bump |
| `tests/unit/v5.test.ts` | Envelopes, 100 seeds per biome, career validation, fuel spacing, cache bound, career and biome traversal, save v5, local challenges |
| `tests/unit/driving-v5.test.ts` | Starter acceleration, braking, and vehicle distinction |
| `tests/unit/driving-v7.test.ts` | Stock accel/brake distinction and stunt-chain credit |
| `tests/unit/v8.test.ts` | Idle fuel, Apex Flow, weather, Terrain Director, 100-seed starter capability |
| `tests/unit/v9-race.test.ts` | Distance validation, ranking, revival, rewards, save v6 |
| `tests/unit/v9-bots-sim.test.ts` | Bot controller decisions |
| `tests/unit/v9-bots-1000.test.ts` | Medium/Hard 1,000 m bot finishes on the race seed |
| `tests/unit/v9-bots-live-lanes.test.ts` | Multi-lane bot traversal |
| `tests/unit/v12-velocity.test.ts` | One-second revival, lane-equivalent race obstacles, chunk-order independence, 100 race seeds per biome, two-wheel motorcycles, bike flip, 100+ achievements, settlement idempotence, achievement evaluation guards, new-class opening traversal |
| `tests/unit/v13-rush.test.ts` | Rush charge, stationary farming guard, activation, five-second expiry, pause freeze, revival suppression, Rush available in every mode |
| `tests/unit/v13-audit.test.ts` | Failed save reads and aborted writes, course-scoped records, ghost ranking and long recordings, medals, championship seeds and ties, stall rescue, Rush credit, quick taps, gamepad slots, adaptive quality, adventure fuel, empty tank, ferry geometry |
| `tests/e2e/v13-audit.spec.ts` | A run starts even when the audio device never wakes up |
| `tests/unit/v13-race-balance.test.ts` | Headless 1,000 m pace of each difficulty against a driver who only holds the throttle. Shared simulator: `tests/unit/race-sim.ts` |
| `tests/unit/v11-vehicles.test.ts` | Stock and upgraded traversal for every catalog vehicle, including motorcycles and modern cars |
| `tests/unit/v14-joy.test.ts` | Save v9 migration, first ride, adventure seeds, encounters, Festival rotation, moments, rival rewards, Expedition stages, one-second revival |
| `tests/unit/v14-goals.test.ts` | Goal placement, repetition, and judging, jumps only where no record depends on the ground, jump clearance, coin cap |
| `tests/unit/v14-journeys.test.ts` | Festival courses and payment, which runs may clear an activity, Expedition routes and migration, moment ranking, rival lines and streaks |
| `tests/unit/v14-race-rush.test.ts` | Headless 1,000 m races with jumps and Rush: every racer finishes, rivals use Rush, full gas alone loses to Hard |
| `tests/unit/v14-motorcycles.test.ts` | Motorcycles cross moving bridges, logs, rocks, and ramps without being stopped or thrown back |
| `tests/unit/v14-camera.test.ts` | The whole vehicle stays on screen at six aspects, from standing still to Rush speed |
| `tests/e2e/v14-joy.spec.ts` | Menu Ride Again, Festival and Expedition hubs, a Festival clear, a run that must not finish a stage, menu fit on four screen sizes |
| `tests/unit/v15-uncharted.test.ts` | Save v10 migration, contracts, mastery, Lab settlement, share strings, route rewards, ghost trim |
| `tests/unit/v15-seeds.test.ts` | Contract and mastery seeds pass course validation |
| `tests/e2e/v15-uncharted.spec.ts` | Play hub opens contracts, Lab, and mastery; Expedition routes; Lab rejects a bad share string |

## Browser coverage

`tests/e2e/game.spec.ts` currently checks:

- menu start and keyboard driving
- leaving a run disposes the gameplay engine
- pause, resume, restart confirmation
- garage purchase confirmation and settings persistence, including a version 1 save fixture
- map select and expanded settings controls
- results Garage returns to the same settled run
- starting Dune Gate does not unlock Desert for free play
- career start, daily rotation panel, weekly challenge button, local challenge panel, practice HUD, records
- mobile viewport pedals and rotate hint
- repeated menu starts keep WebGL available
- Bot Race distance validation, countdown, HUD progress, Easy/Medium/Hard 1,000 m finishes, rematch, maps scroll, and mobile race setup

`tests/e2e/resilience-v7.mjs` checks tab visibility, resize, WebGL context loss/restore, corrupt saves, and unavailable IndexedDB.

On a busy computer the default software renderer can push long specs past their time limit. Running with the GPU (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` as launch arguments) finished the whole suite in under five minutes with three workers.

## Manual and device checks

These remain necessary:

- driving feel, landings, and climb recovery
- touch play on a real phone
- gamepad hardware
- 60 FPS desktop confirmation on a 60 Hz display
- mid-range mobile frame rate

## Out of scope for current automation

- full soak inside the default Playwright suite; use `tests/e2e/measure.mjs`
- visual screenshot comparison
- audio output verification
