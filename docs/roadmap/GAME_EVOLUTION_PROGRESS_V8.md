# Summit Rush — Evolution Progress V8

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V8.md`](./GAME_EVOLUTION_PLAN_V8.md).

GitHub tracking: milestone `V8 Project Apex`, epic issue `#32`.

Local working tree only. Nothing in this milestone has been committed, pushed, or deployed.

## Phase A — Baseline and triage — 2026-12-31

Played the production preview at `http://127.0.0.1:4173/?perf=1&debug=1&v=8a` before V8 code changes.

| Area | Classification | Notes |
| --- | --- | --- |
| V6/V7 interface | Implemented | Menu, garage, maps, career, HUD, pause, and results still use the racing layout. |
| Experienced adventure drive | Playable | Upgraded Trail Jeep hold-gas reached 564 m, 4 clean landings, 2 combos. |
| Dune Gate stock finish | Playable | Stock Trail Jeep finished 180 m in 28.2 s, bronze, award 316. |
| Ghost | Partial | HUD showed Ghost on Dune Gate retry. Visual is a translucent box and was off-camera in the captured frame. |
| Camera visibility | Defect | Camera-side tree hid the jeep. Screenshot `docs/testing/v8-before/v8-before-drive-occlusion-1280.png`. Issue `#34`. |
| Idle fuel | Defect | Dune Gate fuel fell from 100 to 89 while waiting to drive. Issue `#39`. |
| Challenge results | Confusing | Finish showed `Best: 600 m` from the global adventure record. Issue `#40`. |
| Garage stats | Confusing | Vehicle rows showed stock torque/grip after upgrades. Issue `#36`. |
| Garage 360 | Remaining V7 issue | Unlock sits on the 360 px bottom edge. Issue `#31`. |
| Maps modes | Below the fold | Mode cards require scrolling; reachable after inner-screen scroll. |
| Menu/garage preview | Delayed | First paint can show an empty canvas until the preview chunk loads. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

## V8 baseline — 2026-12-31, before V8 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 82 unit tests passed |
| `pnpm build` | Menu JS 51.54 KB gzip, CSS 4.95 KB gzip, garage 1.17 KB, vehicle view 152.57 KB, game 1,684.46 KB |
| Screenshots | `docs/testing/v8-before/` |
| Browser | Production preview, IDE Chromium, overlay `?perf=1&debug=1` |
| Save at play | Trail Jeep, Best 600 m, currency 2214, fuel upgrades present |
| Adventure overlay at start | FPS 100, Frame 10.0 ms, Draws 73, Tris 10032, Chunks 9, Bodies 14, Quality high |
| Adventure overlay at 90 m | FPS 93, Frame 11.9 ms, Draws 101, Tris 16400, Chunks 12, Bodies 17, Quality high, `debug=1` markers on |
| Dune Gate overlay at start | FPS 100, Draws 64, Tris 10384, Quality high |
| Host note | Overlay FPS follows this machine’s cadence. It does not confirm a 60 Hz panel. `?debug=1` wheel markers can raise draw calls. |

## Discovered and resolved defects

| Issue | Priority | Root cause | Local fix | Verification |
| --- | --- | --- | --- | --- |
| `#34` trees hide vehicle | P1 | Camera-side decorations sat near the follow camera | Moved camera-side props to z 8.15 and far-side props to 5.55 | Drive screenshots show the jeep fully visible |
| `#39` idle fuel drain | P1 | Stopped vehicles still used a non-zero idle load | Fuel burn is 0 when stopped with no throttle | Unit tests; Dune/First Gate wait kept 150/150 |
| `#35` ghost box | P1 | Ghost mesh was a single translucent box on the driving line | Vehicle silhouette, higher opacity, camera-side offset | `v8-after-ghost-silhouette-1280.png` |
| `#36` garage stock stats | P2 | Rows printed untuned catalog values | Rows use upgraded tuning and personality labels | Garage showed Torque 528 · Grip 17.4 |
| `#40` challenge best distance | P2 | Results reused global adventure best | Timed modes show best time | First Gate results showed `Best time: 19.0 s` |
| `#41` menu career leak | P2 | Free-play sanitize kept challenge mode after events | `sanitizeFreePlay` restores adventure after career/event selection | Reload after First Gate showed Countryside Endless Adventure |
| `#31` garage 360 Unlock | P3 | Preview height pushed Unlock to the bottom edge | 360 px preview height `min(26vh, 11.5rem)` | Unlock box y=662 on 360×800, fully visible |
| Flow hint overwrite | P2 | Flow labels replaced tutorial/ferry hints | HUD hint stays on tutorial and course prompts | Ferry hint remained while Apex landing showed in the HUD cluster |
| Repeated starts crash | P1 | `webglAvailable()` leaked a probe context; disposed renderers kept contexts | Probe context is lost; renderers call `forceContextLoss()`; gameplay canvas remounts | 30 menu/restart cycles, errors `[]`; Playwright 10-cycle test |
| Flow unfair on fast vehicles | P1 | Flow slip cutoff 3.4 and speed cap 24 matched jeep cruise only | Slip cutoff 5.2 and speed cap 28; engine force unchanged | Buggy Flow 87 and rally Flow 98 in hold-gas samples |

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | Baseline and triage | P0 | — | VERIFIED | Baseline table and `docs/testing/v8-before/` | check/test/build | Baseline recorded | Device gates NOT RUN |
| B | Intelligent Terrain Director | P0 | A | VERIFIED | `director.ts` reuses envelopes and validation; 100 seeds per biome | `tests/unit/v8.test.ts` | Neutral | Generator checks plus existing traversal tests; not a proof of every seed in live play |
| C | Apex Flow and vehicle personality | P1 | B | VERIFIED | Jeep Flow 100, buggy 87, rally 98, crawler 100, monster 93 after slip/speed retune; garage personality labels; bounded bonus cap 36 | `tests/unit/v8.test.ts` | HUD only | Launch wheelspin still delays Flow for a few metres |
| D | Dynamic world and personal rival | P1 | B | VERIFIED | Desert HUD `sand · Gusts · slightly lower grip`; ghost silhouette | weather unit test; browser | Small grip change | Weather is deterministic and sparse |
| E | Diagnostics and defect elimination | P0 | A | VERIFIED | `?debug=1` seed, contacts, suspension, colliders, geo/tex, course | Browser overlay | Debug only | Production play without `debug=1` hides overlays |
| F | Premium polish | P1 | A | VERIFIED | After screenshots in `docs/testing/v8-after/` | Browser | Neutral | Maps modes still sit below the fold and remain reachable by scroll |
| G | Performance and release gates | P0 | B–F | IN PROGRESS | After build, low-quality sample, 30 cycles, and 30-minute soak recorded | check/test/build/e2e | See benchmarks | Device / gamepad / 60 Hz remain NOT RUN on `#12` |
| H | GitHub and documentation | continuous | — | VERIFIED | Milestone 8, issues `#32`–`#43` | — | — | Local fixes are not released |

## After-build checks — 2026-12-31

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 88 unit tests passed |
| `pnpm build` | Menu JS 52.43 KB gzip, CSS 4.98 KB gzip, garage 1.18 KB, vehicle view 152.58 KB, game 1,686.28 KB |
| `pnpm test:e2e` | 10 Playwright tests passed, including 10 repeated menu starts |
| Low quality, no debug | Draws 98, Tris 15600, Quality low, Flow 34 at 49 m |
| 30 restart/menu cycles | Completed, errors `[]`. `docs/testing/v8-lifecycle.json` |
| 30-minute soak | Completed, 1812 s, errors `[]`. Last sample DIST 485 m, Flow 100, FPS 53, Draws 115, Quality medium. `docs/testing/v8-soak.json`. Soak started before the later Flow vehicle retune; retries reused the already loaded page. |
| Device / gamepad / 60 Hz | NOT RUN. `#12` remains open |

## Deferred

- Cinematic camera takeovers during driving. Finish uses the existing landing shake and a short HUD label only.
- Online rivals, extra vehicles, and extra biomes.
- Branching routes.
