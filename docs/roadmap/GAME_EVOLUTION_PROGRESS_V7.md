# Summit Rush — Evolution Progress V7

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V7.md`](./GAME_EVOLUTION_PLAN_V7.md).

GitHub tracking: milestone `V7 Driving and polish`, epic issue `#18`.

Local working tree only. Nothing in this milestone has been committed, pushed, or deployed.

## Phase A — Baseline and triage — 2026-12-31

Played the production preview at `http://127.0.0.1:4173/?perf=1&debug=1&v=7a` before V7 code changes.

| Area | Classification | Notes |
| --- | --- | --- |
| V6 UI identity | Implemented | Split menu, live preview, compact HUD, garage, pause, and results still match the V6 design system. |
| Driving | Playable | Upgraded Trail Jeep finished Hill Challenge 320 m in 28.4 s, gold. Clean landings 3, combos 0. |
| Terrain fairness | Previously implemented | V5 envelopes, 100-seed generator tests, and obstacle traversal tests remain in the suite. |
| Maps navigation | Defect | Sticky Drive/Back covered Endless Adventure Select at 1280×720. Screenshot `docs/testing/v7-before/v7-before-maps-1280.png`. |
| Maps records | Confusing | Best was mode/vehicle specific and could show 0 m while the menu showed the global best. |
| Portrait rotate hint | Remaining V6 issue | Hint stayed visible for the whole portrait session. |
| Audio | Basic | Engine, slip, brake, and landing beeps existed. No biome ambience or RPM harmonic. |
| Camera | Partial | Speed look-ahead existed. Upcoming crest height was unused. |
| Stunt chains | Weak | A finished 320 m run with 3 clean landings recorded 0 combos. |
| Particles | Quality-gated | Low preset disabled particles entirely. |
| 60 FPS desktop / real device / gamepad | Unverified | Issue `#12` remains open. |

## V7 baseline — 2026-12-31, before V7 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 77 unit tests passed |
| `pnpm build` | Menu JS 51.31 KB gzip, CSS 4.92 KB gzip, garage 1.13 KB, vehicle view 152.52 KB, game 1,683.73 KB |
| Screenshots | `docs/testing/v7-before/` |
| Browser | Production preview, headed Chromium in the IDE browser, 1280×720 |
| Save at play | Selected vehicle Trail Jeep with existing upgrades. Fuel HUD 147/150. |
| Hill Challenge | 320 m, 28.4 s, gold, coins 41, clean landings 3, flips 0, combos 0, fuel left 146, award 508 |
| Overlay at start | FPS 33, Frame 32.1 ms, Draws 63, Tris 9248, Chunks 9, Bodies 11, Quality low |
| Overlay after ~4 s | Distance 26 m, FPS 43, Frame 27.2 ms, Draws 99, Tris 15666, Chunks 10, Bodies 13, Quality low |
| Overlay during climb | Distance 139 m, 69 km/h, FPS 49, Frame 20.7 ms, Draws 101, Tris 16818, Chunks 12, Bodies 17, Quality low |
| Overlay near finish | Distance 315 m, FPS 34, Frame 29.8 ms, Draws 91, Tris 14492, Chunks 12, Bodies 15, Quality low |
| Stock driving | `docs/testing/v7-driving-before.json`. Jeep 67 steps to 10 m/s, brake 5.40 m. Rally 45 steps. Crawler 81 steps. Hauler 94 steps. |
| Host note | Overlay FPS and frame times follow this machine’s cadence. They do not confirm a 60 Hz panel. `?debug=1` wheel markers can raise draw calls. |

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | Baseline and triage | P0 | — | VERIFIED | Baseline table and `docs/testing/v7-before/` | check/test/build | Baseline recorded | Device gates NOT RUN |
| B | Driving feel and terrain fairness | P0 | A | VERIFIED | Handling tweaks without engine-force increases. Stock challenge finish 320 m in 20.0 s. Stock adventure 713 m. Soak hold-gas reached 722 m. `docs/testing/v7-driving-after.json` | 81 unit; obstacle and career traversal | Neutral | Later IDE adventure hold-gas/brake attempts rolled at 119 m and 136 m |
| C | Game feel and immersion | P1 | B | VERIFIED | Combo HUD, crest camera, low-quality particles, RPM/ambience audio. Screenshots `v7-after-combo-1280.png`, `v7-after-drive-1280.png`, `v7-after-drive-live-1280.png` | driving-v7 stunt test | Low pool 10 particles; draws stayed under 100 in the low sample | Audio loudness is not instrumented |
| D | Replayability and progression | P1 | B | VERIFIED | Existing career/daily/weekly retained. Adventure skill counts, garage mastery, results skill line. Rewards still settle once. Live finish awarded 507 and currency rose from 1331 to 1838 | save/economy unit tests; Playwright career | None | No new career challenges |
| E | UX and assets | P1 | A | VERIFIED | Maps spacer, Best this setup, dismissible rotate hint. Live maps select of Endless Adventure succeeded. Screenshots `v7-after-maps-1280.png`, `v7-after-hud-390.png` | Playwright maps and mobile | None | Unlock remains below the fold on 360 until scroll |
| F | Performance and resilience | P0 | B–E | VERIFIED | Soak, lifecycle, low-quality sample, visibility/resize/context/storage checks in `docs/testing/v7-measure.json`, `v7-lifecycle.json`, `v7-resilience.json` | check/test/build/e2e | See after-build table | Soak overlay dipped once to FPS 25 / Quality low, then recovered. Device gates NOT RUN |
| G | Documentation and GitHub | continuous | — | VERIFIED | This tracker, architecture, testing, and performance docs | — | — | Local fixes are not released |
| H | Release assessment | P0 | F | VERIFIED | Completion notes below | 82 unit, 9 e2e | Compared with V6/V7 baselines | Release remains NOT READY |

## After-build checks — 2026-12-31

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 81 unit tests passed |
| `pnpm build` | Menu JS 51.43 KB gzip, CSS 4.94 KB gzip, garage 1.13 KB, vehicle view 152.57 KB, game 1,684.36 KB |
| `pnpm test:e2e` | 6 passed |
| Stock Hill Challenge | Fresh Playwright profile, Trail Jeep, 320 m, 20.0 s, gold, award 466. Screenshot `docs/testing/v7-after/v7-after-challenge-results-1280.png` |
| Stock Endless Adventure | Fresh Playwright profile, 713 m, 5 clean landings, 2 combos, then rollover. Screenshot `docs/testing/v7-after/v7-after-results-1280.png` |
| IDE adventure drive, earlier session | Upgraded Trail Jeep reached 523 m with 3 clean landings and 1 combo |
| Live IDE Hill Challenge | Upgraded Trail Jeep finished 320 m. Time 82.4 s because gas started after the run had already idled. Award 507. Screenshot captured on the results screen |
| Live IDE adventure retries | Two attempts rolled at 119 m and 136 m. Results named the rollover. Currency settled to 2214 |
| Maps | Endless Adventure Select is fully visible above sticky Drive after scroll. Live click selected Adventure. Screenshot `docs/testing/v7-after/v7-after-maps-1280.png` |
| Portrait | 390×844 jeep in frame; rotate hint dismisses. Screenshots `v7-after-hud-390.png`, `v7-after-drive-390.png` |
| Garage | Live preview rendered Trail Jeep after a short load. Mastery showed 13 runs · best 600 m. Screenshot `docs/testing/v7-after/v7-after-garage-live-1280.png` |
| Low-quality sample | After 4 s gas: 48 m, FPS 100, Draws 98, Tris 15600, Quality low. Later overlay Draws 96, Tris 15312 |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 22,849,953–50,429,777 bytes |
| 30 pause/restart cycles | Completed inside the soak script, errors `[]`. Heap 23,779,087–37,746,751 bytes |
| 1920×1080 play sample | 400 frames, mean FPS 100.00, p50 10.0 ms, p95 10.1 ms, p99 10.1 ms, distance 77 m, overlay Draws 121, Tris 20348, Quality high |
| 30-minute soak | Completed, errors `[]`. Heap 15,798,639–36,130,910 bytes, last sample 35,407,626. Overlay FPS 25–100. One sample dropped to FPS 25 / Frame 45.1 ms / Quality low / Draws 92, then the next sample returned to FPS 99. Chunks stayed at 12. Hold-gas runs repeatedly reached 642–722 m. Empty HUD samples occurred on results screens between retries |
| Tab visibility | Hidden tab held distance at 6 m. After visibility returned, distance advanced to 18 m |
| Resize | Portrait HUD and pedals stayed visible; landscape HUD stayed visible |
| WebGL context loss/restore | Pause menu appeared on loss and remained after restore. HUD stayed visible |
| Corrupt save | Menu loaded. Garage currency showed 0 |
| Unavailable IndexedDB | Missing, throwing `open`, and throwing access all showed the memory-only warning and reached the HUD |

The 30-minute soak ran before the later visibility-resume, context-loss pause, and IndexedDB access-fallback fixes. Those later fixes were verified with unit tests, rebuild, resilience checks, Playwright, and live browser play. A second 30-minute soak was not run after those lifecycle fixes.

## Bug investigation pass — 2026-12-31

Played the production preview as a player and ran headed Playwright probes across lifecycle, career unlocks, results Garage, practice, touch, reverse, daily Ash Gate, pause/settings, maps, garage, career, and records.

| Defect | Priority | Status | Evidence |
| --- | --- | --- | --- |
| Leaving a run kept the gameplay engine, audio, and renderer alive | P1 | Fixed locally | Pause to menu set `data-engine-live=false`. Six Play/leave cycles kept canvas count at 2. Playwright dispose test passed |
| Results Garage disposed the run and blanked the results background | P1 | Fixed locally | Garage now suspends. Playwright First Gate finish, Garage, Back, same award, Drive again at 0 m |
| Starting Dune Gate unlocked Desert and left Play on Desert Hill Challenge | P1 | Fixed locally | After Dune Gate pause/leave, save stayed `unlockedBiomes: ['countryside']`, menu returned to Countryside Endless Adventure, Maps Desert stayed Locked, Play HUD showed `Drive farther` |
| `WorldView.dispose` left chunk extras, finish gate, ghost, water, mountains, and shadow maps | P2 | Fixed locally | Dispose now releases those GPU resources. Repeated Play/leave cycles completed with console errors `[]` |
| Pause/results dialogs did not move keyboard focus | P2 | Fixed locally | Pause opened with Resume focused |
| Garage Unlock on 360×800 sits at the bottom edge until a short scroll | P3 | Open | Unlock box y=794 before scroll, y=753 after scroll. Still reachable |

Live IDE adventure on the upgraded Trail Jeep reached 404 m, 50 coins, 2 clean landings, crossed a ferry, paused at 307 m without distance advancing, opened Settings, resumed, and returned to the menu with the engine disposed. Screenshots: `docs/testing/v7-bugpass/`.

Bug-pass rebuild: `pnpm check` 0 errors, 82 unit tests, `pnpm build` menu JS 51.54 KB gzip, Playwright 9/9.

Daily Ash Gate and weekly Dune Gate remain available from a fresh career screen. That is existing optional rotation design, not a new unlock path. Completing those events still uses the existing once-only reward rules.

## Known limitations

- Physical mobile, gamepad hardware, and a dedicated 60 Hz panel confirmation remain NOT RUN.
- User visual approval remains open.
- PWA remains deferred from V4.
- Tire-mark drawing remains flagged and unshipped.
- Audio loudness is not instrumented.
- The IDE browser later reported `document.hidden`, which pauses simulation. Headed Playwright was used for the stock challenge and adventure drives.
- Hold-gas is not a substitute for skilled driving. Live IDE adventure retries rolled before 140 m even though soak hold-gas on a fresh adventure save reached 722 m.
- Garage Unlock on a 360×800 viewport still needs a short scroll.
- Daily and weekly rotation can present later career courses, including Ash Gate, before those career stages are completed.

## Release assessment

Mandatory local checks passed: typecheck, 82 unit tests, production build, 9 Playwright tests, stock challenge finish, soak, lifecycle cycles, and resilience probes. The bug-pass P1 defects found in this session were fixed and retested locally. No known P0 terrain blocker remains from the recorded stock drives and generator/traversal tests. Saves remained compatible.

Release is **NOT READY**. Device, gamepad, and 60 Hz gates in `#12` are still unverified. The V7 work is local and uncommitted. Owner authorization is required before commit, push, merge, or deploy. The game is not bug-free: device gates, the 360 garage scroll, and uninstrumented audio remain open.
