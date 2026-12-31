# Summit Rush — Evolution Progress V9

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V9.md`](./GAME_EVOLUTION_PLAN_V9.md).

GitHub tracking: milestone `V9 Project Rivals`. Epic `#44`. Follow-on issues `#45`, `#46`, `#47`. UI/UX overhaul `#48`. Carry-over `#12`, `#18`, `#32`.

V9 gameplay work and the UI/UX overhaul are committed on `main`. Local fixes are not released until they are deployed.

## Phase A — Baseline and triage — 2026-12-31

Inspected the V9 specification, V8 progress tracker, architecture docs, save schema, existing modes, single-vehicle `Game` loop, planar vehicle constraint, pickup collection, App screens, GitHub issues, and production preview.

| Area | Classification | Notes |
| --- | --- | --- |
| Modes | Gap, later implemented | Adventure, challenge, time-trial, and practice existed. Bot Race was absent and is now in the local tree. |
| Vehicles | Constraint, later implemented | Race lanes use per-racer Z. Player stays at `z = 0`. |
| Run rules | Constraint, later implemented | Other modes still fail on crash, rollover, and empty fuel. Race uses automatic revival. |
| Streaming | Constraint, later implemented | Race streaming covers the min/max racer span. |
| Fuel | Risk, later implemented | Race tanks, independent pickup credit, and a revival fuel floor keep 1,000 m finishable. |
| Saves | Version 6 | Race config and records migrate from v5. |
| Open issues | Carry-over | `#12` physical device / gamepad / 60 Hz remains unverified. `#18` and `#32` remain open from V7/V8. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

## Engineering defaults adopted

| Setting | Adopted value | Reason |
| --- | --- | --- |
| Difficulty default | Medium | Matches the V9 proposal. |
| Distance | Integer meters, min/default 1,000, max 10,000 | 10,000 m is the supported cap. A 10 km browser soak is still unverified. |
| Presets | 1,000 / 2,000 / 3,000 / 5,000 / 10,000 | Matches the V9 proposal within the measured cap. |
| Opponents | 1–3, default 3 | Four simulated vehicles. |
| Revival | 3.0 s, unlimited, clock continues | Matches the V9 proposal. |
| Collision | Non-blocking racers | Shared chassis collisions are not enabled. |
| Race class | Matched class | Every racer uses the player's selected vehicle, upgrades, and tuning. |
| Terrain | Adventure generator, race seed salt `0x4444` | Reuses the existing generator. Live countryside race seed is `5387682`. |
| Fuel | Extra race tank plus independent pickup credit and a revival fuel floor | Keeps 1,000 m finishable without hidden bot boosts. |
| Finish ties | Interpolated crossing time, then player-first, then racer id | Deterministic close finishes. |
| Post-finish wait | 28 s after the player finishes; 46 s if a remaining racer is within 28 m or reviving | Unfinished opponents are marked DNF with no invented time. |

## Phase status

| Phase | Status | Evidence |
| --- | --- | --- |
| A Baseline | IMPLEMENTED | Inspection notes above. Browser baseline used Playwright Chromium because the IDE window was hidden. |
| B Race engine | VERIFIED | Unit race tests; Playwright setup, countdown, HUD, Easy/Medium/Hard 1,000 m finishes. |
| C Bots | VERIFIED | `tests/unit/v9-bots-*.test.ts`; live Easy/Medium/Hard finishes. Hard remained beatable. |
| D Revival | IMPLEMENTED | Unit revival tests. Hard results recorded Vale 1 revival and Ridge 2 revivals. A live revival-countdown screenshot is still missing. |
| E UI/UX | IMPLEMENTED | Race setup, HUD, results, rematch, maps scroll, garage/settings/career/records screenshots in `docs/testing/v9-after/`. IDE browser verified menu, race setup, portrait race drive, pause settings, and garage scroll. Tablet/landscape and gamepad navigation remain unverified. |
| F Progression | VERIFIED | Save v6 unit migration and idempotent `settleRace`. Browser records after an Easy win: `Runs settled: 1`, `Bot Race: 1 race · 1 win · 1 podium`, best `66.20 s`. Race settlement now increments `totalRuns`. |
| G Bugs | IN PROGRESS | Climb stall/respawn, start ranking, podium labels, post-finish wait, player camera occlusion, adaptive low-quality vehicle rebuild, and race draw calls were fixed locally. |
| H Performance | IMPLEMENTED | Latest race drive overlay: FPS 44, Frame 26.8 ms, Draws 54, Tris 39854, Chunks 11, Bodies 19, Quality low. Host overlay FPS is not 60 Hz certification. |
| I Verification | IN PROGRESS | `pnpm check` 0/0, `pnpm test` 112 passed, `pnpm build` succeeded, Playwright 19/19 passed. Remaining: 10 km soak, revival visual, tablet/landscape, `#12`. |

## Latest automated results — 2026-12-31

| Check | Result |
| --- | --- |
| `pnpm check` | 0 errors, 0 warnings |
| `pnpm test` | 20 files, 112 passed |
| `pnpm build` | Menu JS 56.53 KB gzip, CSS 5.27 KB gzip, garage 1.19 KB, vehicle view 153.15 KB, game 1,691.54 KB |
| Playwright | 19 passed in 5.7 m, including Easy records persistence, rematch, and 2,000 m / 10,001 m distance checks |

## Browser race finishes — 1,000 m countryside Trail Jeep

Hold-gas Playwright sessions. These are observational finishes, not a statistical difficulty study.

| Difficulty | Player | Other racers | Award |
| --- | --- | --- | --- |
| Easy | 1st, 66.41 s, 0 revivals | Vale 84.24 s; Ridge 102.72 s, 3 revivals; Dust DNF 18 m left, 5 revivals | 121 |
| Medium | 1st, 65.81 s, 0 revivals | Vale 73.24 s; Ridge 74.29 s; Dust 75.62 s | 147 |
| Hard | 1st, 66.20 s, 0 revivals | Dust 68.52 s; Vale 79.77 s, 1 revival; Ridge 86.40 s, 2 revivals | 194 |

Hard stayed beatable. Easy Dust DNF is consistent with the bounded post-finish wait and slower Easy recovery.

## Defects fixed locally

| Defect | Severity | Root cause | Fix |
| --- | --- | --- | --- |
| Medium/Hard bots stalled near x=760 | P0 | Respawn landed on the climb after the drop at x=756; reverse run-up looked like intentional reverse | Require flatter local slope and upcoming grade; reverse stall after 5.2 s |
| Easy live DNFs | P1 | Post-finish wait ended while slower bots were still racing | Wait 28 s, close-finish/revival cap 46 s |
| Player jeep clipped or hidden | P1 | Race camera sat too close; player lane overlapped the pack | Farther/higher race camera; player fully visible in `race-drive-1280.png` |
| Race low-quality Draws 142 | P0 | Four vehicles, per-pickup meshes, unmerged mountains/gate, and vehicle views that did not rebuild after adaptive drop | Compact low-quality vehicles, instanced wheels/pickups, merged mountains/gate, rebuild views on quality change. Later sample Draws 54 |
| Records ignored race settlement | P1 | `settleRace` awarded currency and race stats but left `totalRuns` unchanged | Increment `totalRuns` once per settled race |
| Portrait race camera hid upcoming terrain | P1 | Portrait race look-ahead stayed too short | Longer portrait race look-ahead and a farther/higher camera |
| Start ranking 4/4 | P1 | Equal start progress sorted by id | Player-first tie break |
| Tutorial covered countdown | P1 | Adventure tutorial still showed in race | Hide tutorial in race |

## Remaining V9 work

V9 is not complete. Known remaining items:

- `#12` physical device, gamepad, and 60 Hz checks
- 10,000 m browser soak and custom long-distance finish
- Live revival countdown screenshot
- Tablet and landscape race layouts
- Gamepad menu navigation
- `#18` and `#32` carry-over issues
- UI overhaul is committed on `main`; deployment is still pending unless separately authorized

## UI/UX and art direction overhaul — 2026-12-31

Mandatory visual work inside V9. No V10 and no new gameplay features.

Baseline screenshots: `docs/testing/v9-ui-before/`. After screenshots: `docs/testing/v9-ui-after/`. Identity notes: `docs/architecture/VISUAL_IDENTITY.md`.

| Area | Status | Evidence |
| --- | --- | --- |
| Identity, fonts, icons, logo | IMPLEMENTED | Self-hosted Barlow Condensed, Rajdhani, Manrope. Original logo, favicon, SVG icons, biome art. |
| Menu, Bot Race, garage, maps, career, records, settings, HUD | IMPLEMENTED | Browser and Playwright screenshots listed above. Records no longer show raw race keys. |
| Garage preview framing | IMPLEMENTED | Resize observer and pulled-back showroom camera. Vehicle fully visible in menu, garage, and race lobby shots. |
| Automated checks | VERIFIED | `pnpm check` 0/0. `pnpm test` 114 passed. `pnpm build` menu JS 61.17 KB gzip, CSS 7.16 KB gzip, game 1,691.53 KB gzip. |
| Playwright | VERIFIED | Results garage, race setup, race capture, adventure drive, and mobile race setup passed after the results layout pass. |
| Perf sample | IMPLEMENTED | Adventure `?perf=1` hold-gas: FPS 55, Frame 19.4 ms, Draws 91, Tris 21220, Chunks 10, Bodies 15, Quality medium. Host overlay FPS is not 60 Hz certification. |

Visual review: the menu, maps, career, records, settings, HUD pedals, and pause overlay no longer use the previous identical dashboard buttons or colored map squares. Race lobby still uses a two-column setup, with illustrated environment cards and named opponents. Tablet layout was not separately certified.

Follow-up layout pass: the main menu is a centered stack. Desktop 1280×800 and 1280×720 show the full menu without clipping. Portrait 390×844 shows the brand, vehicle, actions, dock, and daily/weekly footer. Settings and records headings are centered. Garage and race previews keep their own stage heights.

Results pass: adventure, career, and Bot Race results use a scoreboard layout with a distance or podium hero, skill tiles, reward rows, and award/currency. Screenshots: `docs/testing/v9-ui-after/results-adventure-1280.png`, `results-1280.png`, `results-390.png`, `race-results-1280.png`. Garage return from results still restores the same award.

Menu fit pass: the main menu locks to the viewport on typical desktop and portrait sizes. Measured overflow is 0 at 1280×720, 1280×800, 1366×768, 1920×1080, and 390×844, including the Bot Race record line and the career/daily/weekly footer. Very short windows under 620 px can still scroll.
