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
