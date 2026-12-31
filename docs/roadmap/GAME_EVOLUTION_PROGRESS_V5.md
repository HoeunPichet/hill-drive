# Summit Rush — Evolution Progress V5

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V5.md`](./GAME_EVOLUTION_PLAN_V5.md).

## Phase A — Evidence and baseline — 2026-12-31

Played the production preview at `http://127.0.0.1:4173/?perf=1&debug=1` before V5 code changes.

| Area | Classification | Notes |
| --- | --- | --- |
| V4 career, weekly, tutorial, ferries, stats, save v4 | Implemented | Career First Gate finished 180 m in 15.0 s, gold. Weekly Dune Gate and daily Ash Gate panels visible. |
| V3 vehicle bodies and wheels | Observed | Garage preview showed Trail Jeep cabin, spare tire, and rimmed wheels. Gameplay showed four wheels. |
| V3/V4 obstacle traversability | Partially reproduced | Countryside Hill Challenge finished 320 m in 24.0 s. Adventure hold-gas later reached 324 m. |
| Terrain fairness validation | Incomplete | No 100-seed-per-biome suite, no chunk fallback, one shared obstacle envelope. |
| Upgrade comparisons | Absent | Garage shows level and cost, not next-level stats. |
| Local challenge creator | Absent | Not shipped in V4. |
| 60 FPS desktop | Unverified | Overlay samples reported FPS 100 / 10.0 ms, later FPS 50 / 20.0 ms on the same host. |
| Mobile FPS / real touch / gamepad | NOT RUN | No physical device session. |

## V5 baseline — 2026-12-31, before V5 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 66 unit tests passed |
| `pnpm build` | Menu JS 44.01 KB gzip, CSS 4.73 KB gzip, garage 1.09 KB, vehicle view 152.58 KB, game 1,686.87 KB |
| Hill Challenge drive | Stock Trail Jeep, countryside, finish 320 m, 24.0 s, gold. Overlay FPS 100, Draws 53–62, Tris 8104–9580, Quality high. |
| Adventure drive | Stock Trail Jeep held gas. Distance stayed 153 m for about 12 s, then recovered. Screenshot `docs/testing/v5-before/v5-before-stuck-153.png` shows the jeep airborne near a valley with a ferry ahead. Later distance 324 m. Overlay later FPS 50 / 20.0 ms, Draws 59, Tris 9526. Rapier hold-gas on seed 5370206 did not reproduce a hard stall: the jeep reached 220 m, with a max stall of 18 frames at spawn. |
| First Gate | Course complete, 180 m, 15.0 s, gold, career reward 36. |
| Garage | Live Trail Jeep preview rendered. |
| Screenshots | `docs/testing/v5-before/` |

## Prioritized worklist

1. P0: Reproduce and fix the adventure stall near 153 m; keep mandatory routes traversable without raising engine power.
2. P0: Add terrain envelopes, chunk validation, deterministic fallback, fuel spacing, and 100-seed generator checks.
3. P0: Stratified physics traversal for starter and minimum configurations.
4. P1: Driving measurements and small handling fixes only where defects appear.
5. P1: Garage upgrade comparisons, results next-stage guidance, camera/vehicle readability.
6. P1: Economy and save compatibility tests.
7. P2: Local challenge creator and richer stats if mandatory gates pass.
8. P0: Performance comparison, soak, restart cycles, docs.

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | Audit and baseline | P0 | — | VERIFIED | Baseline table and `docs/testing/v5-before/` | check/test/build | Baseline recorded | 60 Hz panel still unverified |
| B | Terrain fairness and generation | P0 | A | VERIFIED | Envelopes, fallback, 100 seeds × 5 biomes, career jeep traversal, Open Trail browser drive to 600 m | `tests/unit/v5.test.ts` | Height cache capped at 8 keys | Finite seed suite is evidence, not proof of every seed |
| C | Driving quality and difficulty | P0/P1 | A/B | VERIFIED | Handling constants unchanged. Measured jeep 67 steps to 10 m/s, brake 5.40 m; rally 45 steps; crawler 81 steps. Stuck recovery limited to practice | `tests/unit/driving-v5.test.ts` | No extra physics bodies | Subjective feel still needs user review |
| D | Progression and economy | P1 | C | VERIFIED | Open Trail gold 600 m, career reward 28 once. Local challenge 320 m gold awarded run coins only. Save v4 fixture kept currency 77 | v5 save/settlement tests | Save version 5 | Clock-change anti-cheat remains out of scope |
| E | Presentation and journeys | P1 | A | IMPLEMENTED | Garage Torque 455 → 491. Results Next CTA. Camera-side trees offset. Screenshots in `docs/testing/v5-after/` | Playwright 6/6; desktop and 390×844 journeys | Menu JS 50.57 KB gzip | User visual approval remains open. Portrait camera still crops the rear of the jeep |
| F | Optional replayability | P2 | Mandatory gates | VERIFIED | Local Countryside 42 saved, driven, and finished 320 m in 26.3 s gold | custom challenge unit tests; career panel e2e | Cap 8 local courses | No free-form editor or online sharing |
| G | Performance and lifecycle | P0 | Throughout | VERIFIED | 30 restarts, 30 lifecycle cycles, 30-minute soak, errors `[]` | measure.mjs / lifecycle-v4.mjs | See BENCHMARKS.md | Play-sample p95/p99 higher than V4; host cadence varied |
| H | Verification and release assessment | P0/P1 | All | VERIFIED | After screenshots and browser drives recorded | check 0 errors; 77 unit; Playwright 6/6 | Build sizes recorded | Device gates remain NOT RUN. Release remains NOT READY |

## After-build checks — 2026-12-31

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 77 unit tests passed |
| `pnpm build` | Menu JS 50.57 KB gzip, CSS 4.82 KB gzip, garage 1.09 KB, vehicle view 152.52 KB, game 1,683.65 KB |
| `pnpm test:e2e` | 6 passed |
| Open Trail | Stock Trail Jeep passed the authored ferry, reached 600 m, challenge complete, career reward 28, gold |
| Local challenge | Countryside seed 42 Hill Challenge finished 320 m in 26.3 s, gold. Awarded 403 run coins. No career reward line |
| Garage | Upgrade comparisons visible. Live Trail Jeep preview rendered |
| Mobile viewport | 390×844 menu, pedals, and rotate hint visible. Distance reached 66 m |
| Low-quality overlay | Open Trail sample: Draws 43, Tris 6924, Quality low. Later sample Draws 49, Tris 7492 |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 20,110,611–35,280,167 bytes |
| 30 pause/restart cycles | Completed, errors `[]`. Restart heap 23,492,950–36,185,742 bytes |
| 30-minute soak | Completed, errors `[]`. Heap 15,547,811–37,075,398 bytes, last sample 21,533,411. Hold-gas runs reached 689 m and later 794 m |
| 1080p play sample | 331 frames, mean FPS 90.89, p50 10.0 ms, p95 20.1 ms, p99 30.1 ms, distance 77 m |

## Known limitations

- Physical mobile, gamepad hardware, and a dedicated 60 Hz panel confirmation remain unverified or NOT RUN.
- User visual approval of V3/V4/V5 vehicles remains open.
- PWA remains deferred from V4.
- A finite generator and traversal suite does not prove every possible seed.
- Portrait camera still crops the rear of the vehicle, similar to the V4 mobile screenshot.
