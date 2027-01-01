# Summit Rush — Evolution Progress V14

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification. Passing tests is not proof that the game is fun.

Specification: [`GAME_EVOLUTION_PLAN_V14.md`](./GAME_EVOLUTION_PLAN_V14.md).

GitHub tracking: milestone `V14 Project Joy`. Epic `#99`. Follow-on issues `#96`–`#98`. Carry-over issues remain open, including `#12`, `#18`, `#32`, `#44`–`#82`, and `#94`. Local V14 work is not committed or deployed.

V13 remains incomplete. Boss Race, Elimination Race, Stunt Arena, Cargo Delivery, and arcade power-ups were not implemented, so Summit Festival uses only existing modes. Maps are not declared defect-free. Issue `#12` stays open until physical device, gamepad, and 60 Hz checks are actually run.

## Phase A — Baseline and critical defects — 2027-01-01

Inspected the V14 specification, V13 progress, open GitHub issues, saves, and browser gameplay on `localhost:5173`.

| Area | Classification | Notes |
| --- | --- | --- |
| V13 completion | Incomplete | Rush, abilities, and one hazard event exist. Festival therefore defers unimplemented modes. |
| First activity | Friction | Returning play previously needed Play, then a mode or Quick Play. |
| Adventure variety | Weak | Endless Adventure reused one seed per ridge. |
| Flow | Fast | Held throttle filled Apex Flow quickly and paid the capped bonus. |
| Race revival | Present | One-second Bot Race revival remains the V12/V13 rule. |
| Saves | Version 8 at baseline | V14 bumps the schema to 9 and migrates `joy` state. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

### Baseline play, returning save

Local Chromium on the Vite dev server. Returning save: 7,284 coins at the earlier baseline, Trail Jeep, Countryside, Bot Race 3 of 4.

| Check | Result | Notes |
| --- | --- | --- |
| Menu to Quick Play | 2 actions | Play, then Quick Play. |
| Held Gas adventure | Played | About 18 s reached 336 m / 72 km/h, Flow 100, Rush ready, 0 clean landings. |
| Pause / home | Present | Return to Main Menu asked for confirmation. |
| Bot Race setup | Heavy | Distance, difficulty, opponents, biome, and vehicle before the start. |

Causes of boredom and frustration recorded from that session: repeated adventure ridges, Flow filling on held throttle, extra menu steps before driving, dense race setup, and rivals with no stored story.

### P0 investigation this session

| Check | Result | Notes |
| --- | --- | --- |
| Countryside Bot Race, Trail Jeep | Browser | Ride Again started the 1,000 m Medium race. Held Gas reached 525 m. Hazard warning and a Risk line warning appeared. Clean landing and stunt chain callouts appeared. |
| Jungle Festival Hill Challenge | Browser | Finished 320 m in 27.6 s, Gold. Festival marked Cleared. Moss paint unlocked in Garage Setup. |
| Expedition stage 1 | Browser | Countryside Hill Challenge finished 320 m in 29.5 s. Stage 2 Desert routes appeared. Save and exit kept `Stage 2 of 3`. |
| Countryside Adventure, Trail Jeep | Browser | Reached 453 m, crossed the unstable bridge, 1 clean landing. |
| Countryside Adventure, Ridge Dirt Bike | Browser | Reached 376 m, crossed the same style of bridge, stayed upright. |
| Idle fuel | Browser | Festival challenge sat at 0 km/h with Fuel 100 / 100. |
| One-second revival / 1,000 m default | Unit | `RACE_REVIVAL_SECONDS` remains 1. `RACE_MIN_DISTANCE` remains 1000. |

No new impassable opening was found in these drives. This is not a full map audit. Issues `#63`, `#67`, `#69`, and `#70` stay open until the local tree is committed and released.

## Phase B — Game feel and first five minutes — IMPLEMENTED locally

- Main menu primary action is **First climb** or **Ride again**. Returning Bot Race started in one action.
- New-player copy recommends Hill Challenge, Countryside, Trail Jeep.
- Dismissible onboarding card. Play hub remains available.
- Solo camera look-ahead is `5.6 + 0.38 vx`.
- Apex Flow managed gain was reduced from `22/s` to `13/s`, then to `9/s` after a 320 m challenge still peaked at 100.
- Results keep Drive again / Rematch. Adventure offers New ridge.

Browser: Ride Again started Bot Race. After later sessions Ride Again offered Endless Adventure with the last vehicle.

## Phase C — Adventure Director — IMPLEMENTED locally

`src/game/joy/director.ts` keeps the V13 hazard and adds scenic, technical, stunt, shortcut, and race rival-pace encounters. Placement reads `courseSectionAt()`, slope, and height so warnings follow the generated ridge. Seeds stay reproducible. Adventure starts pick a fresh validated seed.

Browser: Countryside Adventure and Bot Race showed the unstable-bridge warning before the bridge. A Risk line warning appeared in the race.

## Phase D — Summit Festival — IMPLEMENTED locally

Four activities from existing modes: Hill Challenge, Time Trial, 1,000 m Bot Race, Endless Adventure. Local date rotation, replay of the previous six days, no streaks.

Browser: Festival board for 2027-01-01 showed Jungle Gate dash, Volcanic Time Trial, Snow Bot Race, and Countryside Adventure. Gate dash finished and showed Cleared.

Unavailable V13 modes are omitted.

## Phase E — Legendary Moments and rival stories — IMPLEMENTED locally

Moments: clean landing, recovery, overtake, close finish, stunt combo. Cap 6. HUD callout lasts about 2.2 s. Results list moments.

Rival stories record local wins, losses, close finishes, and rematches with authored lines. Personality stays separate from difficulty. No hidden boosts.

Browser: race and challenge results showed Legendary moments. A full rival-story rematch loop was not finished in this session.

## Phase F — Expedition Journey — PROTOTYPE locally

Three stages, safe/bold routes, transparent difficulty, save and exit, resume, abandon. Locked later ridges fall back to an open biome. Stage completion requires a chosen route so Drive Again cannot skip ahead.

Browser: began expedition, finished stage 1, saw stage 2, saved and exited, menu showed Stage 2 of 3, resume returned to Dust crossing. Stages 2 and 3 were not finished in the browser. The prototype is playable and unfinished.

## Phase G — Rewards and presentation — IMPLEMENTED locally

Idempotent look-only rewards: Moss paint, Night helmet, Ember helmet, Banner accessory. Festival Gate dash unlocked Moss; Garage Setup listed Moss with no coin price.

Original Festival pennant and Expedition path icons. Festival and Expedition cards reuse existing biome art.

## Phase H — Playtesting and measurement — IN PROGRESS

Local observations only. Independent player feedback was not available and is **unverified**. No retention statistics are claimed.

| Scenario | Result |
| --- | --- |
| Returning Ride Again into Bot Race | Started. Pause and confirmed return worked. |
| Festival short activity | Finished. Cleared state persisted. |
| Expedition route choice and save/exit | Stage 1 finished. Progress resumed at stage 2. |
| Adventure rematch | Ride Again offered the last adventure setup. |
| Motorcycle drive | Dirt bike crossed the countryside bridge upright through 376 m. |
| Crash / revival | Not re-forced in this V14 browser session. Unit rule remains 1 s. |
| Reward claim | Moss paint present after Festival clear. |

Would a player voluntarily start another race? Locally, rematch and Ride Again are one action. That is not independent player evidence.

## Engineering gates

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm check` | Passed | 0 errors, 0 warnings after the last UI edits. |
| `pnpm test` | Passed | 213 tests, 35 files, including `tests/unit/v14-joy.test.ts`. |
| `pnpm build` | Passed | `index` JS gzip 90.47 kB, CSS gzip 11.36 kB, Game chunk gzip 1,700.41 kB. |
| Playwright V14 | Passed | 3 tests in `tests/e2e/v14-joy.spec.ts`. |
| Playwright lifecycle | Passed | dispose, pause/resume/restart,  WebGL menu cycles. |
| Host overlay FPS | Not certification | Dev overlay often showed about 96–100 FPS and 10–18 ms frames. This is not 60 Hz panel certification. |

Screenshots: `docs/testing/v14-after/`.

## Remaining limitations

- V14 is **not complete**. Independent enjoyment, physical devices, gamepad hardware, and 60 Hz panels remain unverified.
- Full throttle is still often the fastest line. Braking is useful on warned drops, not proven as the optimal line.
- Achievement unlocks can still arrive in a burst after a finish.
- Expedition stages 2 and 3 were not browser-finished.
- Rival rematch stories were not browser-finished.
- Maps are not declared defect-free.
- V13 unimplemented modes stay deferred.
- Local work is not committed or deployed.
