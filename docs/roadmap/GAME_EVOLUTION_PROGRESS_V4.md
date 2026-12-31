# Summit Rush — Evolution Progress V4

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V4.md`](./GAME_EVOLUTION_PLAN_V4.md).

## Phase A — Audit and V3 gate — 2026-12-31

| Area | Classification | Notes |
| --- | --- | --- |
| V3 vehicle bodies and wheels | Implemented and observed | Garage preview showed the Trail Jeep cabin, spare tire, and rimmed wheels. Gameplay showed four wheels and `?debug=1` contact markers. |
| V3 obstacle traversability | Previously verified | V3 tracker records stock jeep passage past 384 m. |
| Career, daily rotation, ghosts, stunt chains, mastery | Implemented | Twelve career stages already use introductory/intermediate/advanced tiers. Daily rotation exists. |
| Tutorial | Partial at baseline | Distance/fuel/landing hints only. |
| Moving platforms | Absent at baseline | Obstacles were static logs, rocks, ramps, and puddles. |
| PWA | Absent | Deferred. |
| 60 FPS desktop | Unverified at baseline | Overlay during the V4 baseline drive reported FPS 50 / 20.0 ms. |
| Mobile FPS / real touch / gamepad | NOT RUN | No physical device session. |

## V4 baseline — 2026-12-31, before V4 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 57 unit tests passed |
| `pnpm build` | Menu JS 41.93 KB gzip, CSS 4.56 KB gzip, garage 1.08 KB, vehicle view 152.57 KB, game 1,685.23 KB |
| Production preview drive | Stock Trail Jeep countryside, `?perf=1&debug=1`. Overlay: FPS 50, Frame 20.0 ms, Draws 98, Tris 15816, Chunks 11, Bodies 14, Quality medium. Later sample: 107 m, Draws 40, Tris 6254, Quality medium. |
| Garage | Live preview rendered after the lazy garage module loaded. |
| Menu | Next career First Gate; daily Ash Gate. |

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | Audit and release baseline | P0 | — | VERIFIED | Baseline table above | check/test/build | Baseline recorded | 60 Hz panel still unverified |
| B | Adventure and progression | P1 | A | VERIFIED | Career next-stage panel, medal targets, skippable lesson, results objective and retry. Screenshots: `docs/testing/v4-after/career.png`, `tutorial.png`, `results.png` | v4 tutorial/bronze tests; First Gate browser finish in 11.1 s gold | Menu JS 44.01 KB gzip | User visual approval remains open |
| C | Terrain interactions and driving depth | P1 | A | VERIFIED | Ferry on countryside adventure; Open Trail completed at 222 m. Screenshots: `ferry-approach.png`, `ferry-exit.png` | 66 unit tests including ferry traversal | Low overlay Draws 88, Tris 13854 | Second obstacle family deferred |
| D | Stunts, feedback, scoring | P1 | A | VERIFIED | HUD combo, clean-landing popup, stricter landing checks | jitter landing unit test; Open Trail recorded 1 clean landing | HUD still 8 Hz | Scoring version remains 1 |
| E | Local replayability and statistics | P1/P2 | D | VERIFIED | Weekly panel, records statistics. Screenshots: `records-after.png` | weekly once-only and ghost compatibility tests | Ghost remains a single visual mesh | Clock-change anti-cheat is out of scope |
| F | UX, accessibility, packaging | P1 | Throughout | IMPLEMENTED | Desktop and 390×844 screenshots; original V4 icons | Playwright 6/6 | No new runtime dependency | PWA deferred; real touch device NOT RUN |
| G | Performance and reliability | P0 | Throughout | VERIFIED | 30 restart cycles, 30 lifecycle cycles, 30-minute soak | measure.mjs / lifecycle-v4.mjs | See BENCHMARKS.md | Last soak minutes included empty results HUD |
| H | Verification and release candidate | P0/P1 | All | VERIFIED | Screenshots in `docs/testing/v4-after/` | check 0 errors; 66 unit; Playwright 6/6 | Build sizes in BENCHMARKS.md | Release remains limited by unverified device gates |

## After-build checks — 2026-12-31

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 66 unit tests passed |
| `pnpm build` | Menu JS 44.01 KB gzip, CSS 4.56 KB gzip, garage 1.08 KB, vehicle view 152.57 KB, game 1,686.87 KB |
| `pnpm test:e2e` | 6 passed |
| First Gate | Course complete, 180 m, 11.1 s, gold |
| Open Trail | Challenge complete at 222 m after passing the authored ferry |
| Ferry drive | Hint appeared, jeep passed the deck, later distance 157 m |
| Low-quality overlay | Draws 88, Tris 13854, Quality low |

## Known limitations

- V3/V4 user visual approval remains open.
- Physical mobile, gamepad hardware, and a dedicated 60 Hz panel confirmation remain unverified or NOT RUN.
- PWA, save export/import, and a second obstacle family are deferred.
- The first 30-minute soak, before ferry mesh merging, later showed overlay FPS 10. The final-build soak stayed at FPS 100 on live samples.
