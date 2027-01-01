# Summit Rush — Evolution Progress V13

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V13.md`](./GAME_EVOLUTION_PLAN_V13.md).

GitHub tracking: milestone `V13 Project Overdrive`. Epic `#77`. Follow-on issues `#78`–`#82`. Carry-over `#12`, `#18`, `#32`, `#44`–`#76`.

V11 and V12 remain incomplete: maps are not declared defect-free, and `#12` stays open until physical device, gamepad, and 60 Hz checks are actually run. Local V13 work is not committed or deployed.

## Phase A — Baseline — 2027-01-01

Inspected the V13 specification, V12 progress, open GitHub issues, Apex Flow, stunt scoring, named rivals, Play Hub modes, race revival, and the current vehicle roster.

| Area | Classification | Notes |
| --- | --- | --- |
| Terrain / race fairness | Partial | Unit traversal for previously failing race seeds passed in the V13 baseline suite. Live map re-verification is still incomplete. |
| Revival | Present | One-second Bot Race revival remains the V12 rule. |
| Pause / home | Present | Adventure pause offered Return to Main Menu, confirmation, and cancel. |
| Rush / abilities / events | Missing | Apex Flow, stunts, and rivals exist and will be reused. |
| Modes | Five solo/race modes plus championship | Boss, Elimination, Stunt Arena, and Cargo Delivery are not implemented. |
| Saves | Version 8 | Rush prototype does not require a schema bump. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

## Baseline measurements

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm check` | Passed | 0 errors, 0 warnings before V13 code changes. |
| `pnpm test` | 173 passed | 29 files. |
| `pnpm build` | Passed | `index` JS gzip 79.76 kB, CSS gzip 7.75 kB, Game chunk gzip 1,694.25 kB. |
| Browser menu | Loaded | `localhost:5173`. Trail Adventure Bike preview, 7,240 coins. |
| Countryside Adventure, Trail Jeep | Browser drive | Reached 23 m. HUD `grass · Clear`, then `mud · Clear`. Flow 21. Pause Return to Main Menu confirmation appeared. |
| Host overlay FPS | Not certification | Dev overlay reported about 18–19 FPS, 21–23 draws, about 12k tris, quality low. This is not 60 Hz panel certification. |

Before screenshots: `docs/testing/v13-before/`.

## Rush prototype — 2027-01-01

Rush is a skill meter separate from Apex Flow. Solo modes charge from traveling throttle and validated landings, long jumps, and flips. Classic Bot Race disables Rush so matched-class racing stays skill-based.

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm check` | Passed | After Rush HUD, input, and physics wiring. |
| `pnpm test` | 179 passed | 30 files, including `tests/unit/v13-rush.test.ts`. |
| Countryside Adventure Rush HUD | Browser | Meter appeared and charged to `Rush 1` after 2 m of throttle. Touch Rush stayed disabled until full charge. |
| Rush activation | Browser `?debug=1` | Debug fill set the meter ready. E activated Rush. HUD showed `Rush 4.8 s` and the Rush button lit. Debug overlay was on only because `?debug=1` was set. |
| Pause freeze | Browser | Paused at `Rush 4.2 s`. After 2 s paused the HUD still showed `Rush 4.2 s`. |
| Classic Bot Race | Browser | Medium 1,000 m countryside countdown. No Rush meter and no Rush button. Revival copy remained `Revival 1 s`. |
| Rush expiry in IDE browser | Partial | After resume, 8 s of wall time advanced the HUD from 4.2 s to 4.0 s because the IDE tab throttled simulation. Expiry is covered by the unit test. |
| `pnpm build` | Passed | `index` JS gzip 80.12 kB, CSS gzip 7.87 kB, Game chunk gzip 1,695.15 kB. |
| Playwright `v13-rush.spec.ts` | Passed | Adventure showed Rush HUD and button. Bot Race hid both. 3.1 s. |
| Playwright 26/26 | Passed | After the Rush rebuild, 11.1 m. Includes Easy/Medium/Hard finishes, championship, and V12 vehicle drives. |
| `pnpm test` after abilities/events | 184 passed | 32 files. |
| Playwright after ability/event rebuild | 12 passed | `game.spec.ts` plus updated `v13-rush.spec.ts`, 41.7 s. Full 26-test suite was not re-run after the ability/event rebuild. |

After screenshots: `docs/testing/v13-after/`.

## Ability and event prototype — 2027-01-01

Each catalog vehicle has one bounded ability with a shared energy meter. Classic Bot Race disables abilities. A deterministic event director places one warned grip event per biome, starting after 160 m, with a small grip change and an equivalent effect for every racer.

| Check | Result | Notes |
| --- | --- | --- |
| Ability catalog | Unit passed | Jeep Climb Assist, Dirt Bike Wheelie, Volt Ridge Torque Surge. Stationary recharge blocked. |
| Countryside Adventure ability HUD | Browser | HUD showed `Climb Assist 35`. Touch button `Climb Assist` stayed disabled until the meter filled. |
| Event director | Unit passed | Deterministic countryside bridge warning, start after the opening, grip scale between 0.90 and 1. |
| Live event warning | Unverified | IDE browser throttle made a 160 m drive impractical in this session. |
| HUD clutter | Observed | Ability and Rush meters plus two extra buttons crowd the adventure HUD. Compact presentation is still needed. |
| Ability activation in browser | Unverified | Needs a filled meter or `?debug=1` fill. |

## Independent audit and remediation — 2027-01-01

Scope: the V13 tree as staged, plus V1–V12 behaviour. No V14 work. Committed to `main` on the same day, not deployed. "Reproduced" means seen on a build of the staged tree before the fix.

| Severity | Finding | Root cause | Evidence after the fix |
| --- | --- | --- | --- |
| Critical | One failed IndexedDB read erased all progress. Reproduced: 5,200 coins became 0 after a settings change. | `load()` returned defaults and the next write stored them. | Browser: 5,200 kept, warning shown. Unit test. |
| Critical | An upgrade bought from the results screen was undone by Main menu. Reproduced: engine 3 back to 2, coins refunded. | The app saved the engine's stale copy when leaving. | Browser: purchase kept. `Game.syncSave()` keeps both copies equal. |
| High | An empty tank did not stop the vehicle. Reproduced in 400 s drives with the gauge at 0 for 2 km. Rivals did stop, so races were unequal too. | Nothing linked fuel to drive force. | Browser: "The tank ran dry" at 4,982 m and 5,427 m. Unit test. |
| High | Endless Adventure never ran low on fuel. Reproduced: 116 of 120 left at 2,680 m. | Cans gave 32 units for about 12 to 17 burned. | Cans shrink with distance. Unit test for every vehicle. |
| High | Holding the throttle beat every rival, even on Hard. Seen in 5 of 5 browser races (3 Hard, 1 Medium, 1 Easy). | Rivals cruised below full throttle and braked for safe drops. | Hard gaps of 0.18 s and 0.11 s, and one loss to Atlas. Same machine, no boost. Balance test. |
| High | Roadsides were black, the sky was flat, and distant mountains were missing. | The shoulder mesh had no vertex colours but used a vertex-coloured material. Mountains followed the camera at 35% speed, so they fell behind. | New backdrop and roadside. Checked on five ridges, dusk, and night. |
| High | A slow or stuck audio device held the game on the loading screen forever. Reproduced with a stalled `resume()`. | Starting a run waited for the audio device. | Starts normally with the same stall. Browser test `v13-audit.spec.ts`. |
| Medium | Every championship used the same three courses. Ties favoured a racer who missed a race. | The seed hashed the length of the series id, which never changes. Time totals were compared across unequal race counts. | Unit tests. Browser: first event and standings. |
| Medium | Ferries were drawn as a plain box and logged an error. Reproduced in the console. | Indexed and non-indexed geometry were merged. | No console errors. Unit test. |
| Medium | A quick tap of Rush or ability was lost. | Keys were polled once per physics step. | Press is kept until read. Unit test. |
| Medium | Career challenges shared records and ghosts with free play. Medals appeared for incomplete challenges. Last Litre had no finish. | Record key without the course, medal without a completion check. | Unit tests. |
| Medium | On a phone the HUD covered half the screen and the gas pedal left the viewport. Reproduced at 390×844. | One wrapping panel for every value. | New HUD at 390×844, 844×390, and 1280×720. |
| Medium | Terrain was recomputed for each height sample. | String cache key per call. | Script time per frame about halved. See `docs/performance/BENCHMARKS.md`. |
| Medium | Adaptive quality rose above the player's setting and flickered. Only the first gamepad slot was read. | Missing cap and slot search. | Unit tests. Real hardware unverified. |
| Medium | The first event zone of a run stuttered for 30 to 39 ms. | Its shader compiled during play. | Profile shows no compile after the first frame. |
| Low | Coins lay on race courses but were never paid. | Pickups ignored the mode. | Race courses carry fuel only. |

Interface: every screen was rebuilt (menu, play hub, setup, garage, maps, career, records, settings, championship, HUD, pause, results) with new ridge art, driver portraits, rendered vehicle pictures, and a workshop. Screenshots: `docs/testing/v13-audit/`.

Map re-check: all 11 stock vehicles finish 1,000 m at held throttle on all five default race seeds, and Trail Jeep and Ridge Rally finish on every seed named in `#63`. This headless check has no obstacles or event zones.

Final checks: `pnpm check` 0 errors, 205 unit tests, and a passing build. The browser suite passed 25 of 27 in one run on a computer at 100% load. The other two timed out waiting for a race to start and passed when rerun alone.

Played in Chromium: one drive with each of the 11 vehicles across the solo modes and all five ridges, and each vehicle's ability fired. One 10,000 m Hard race finished in 609.9 s with flat memory. Atlas won by 2.5 s.

Known and not fixed:

- Some slow frames in the first seconds of a race remain. They also occur on the old build, and the cause was not identified.
- Race best times are not separated by seed.
- Endless Adventure uses one course for each ridge, so replays look the same.
- Rush credit for overtakes has no caller, because Rush is off in races.
- A first race can unlock more than ten achievements at once, which weakens each one.
- On validated courses full throttle is still the fastest line. Skill matters through landings and rollovers more than through braking.
- Boss Race, Elimination, Stunt Arena, Cargo Delivery, and arcade power-ups do not exist yet, so they could not be audited.

## Mandatory order

| Phase | Priority | Status |
| --- | --- | --- |
| 1. Baseline, V12 regression, terrain validation | P0 | IN PROGRESS |
| 2. Rush prototype and browser playtest | P0 | IMPLEMENTED locally; activation and pause freeze browser-checked |
| 3. Vehicle abilities and one dynamic event | P1 | IN PROGRESS |
| 4. Boss Race and Elimination Race | P1 | NOT STARTED |
| 5. Stunt Arena, Cargo Delivery, arcade power-ups | P1 | NOT STARTED |
| 6. Cosmetic rewards, UI/UX polish, regression | P1 | NOT STARTED |
| 7. P2 treasure and extra environments | P2 | DEFERRED until core gates pass |

## Remaining limitations

- V13 is not complete.
- Maps are not declared defect-free.
- Carry-over issues `#63`–`#76` still need live re-verification.
- Issue `#12` stays open.
