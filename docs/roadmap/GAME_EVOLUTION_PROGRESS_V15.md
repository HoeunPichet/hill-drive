# Summit Rush — Evolution Progress V15

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification. Passing tests is not proof that the game is fun.

Specification: [`GAME_EVOLUTION_PLAN_V15.md`](./GAME_EVOLUTION_PLAN_V15.md).

GitHub tracking: milestone `V15 Project Uncharted`. Epic `#107`. Phase issues `#108`–`#115`. QA issues `#116`–`#122`. Issue `#12` stays open until physical device, gamepad, and 60 Hz checks are actually run.

**V15 is not complete.** The first V15 build is committed. An independent browser review on 2027-01-02 rated it "needs significant improvement", and the fixes for it are on GitHub `main` as `c949697`. Round 2 then rated it "ready with minor improvements". The fixes for Round 2 are local and wait for the owner. Sections from Phase A on describe the first build, so some of their numbers are out of date.

## Final remediation after QA Round 2 — IMPLEMENTED

Full result: [`FINAL_ACCEPTANCE_REPORT.md`](../testing/v15/FINAL_ACCEPTANCE_REPORT.md). Report: [`CHROME_QA_ROUND_2.md`](../testing/v15/CHROME_QA_ROUND_2.md).

| Area | Result |
| --- | --- |
| Round 2 findings | N-01 to N-05, BUG-07, and BUG-10 fixed. BUG-15 and UX-06 verified |
| Found on the way | Late suspension upgrades doubled the stopping distance. Adaptive graphics stayed on Low on a capped screen. Both fixed |
| Economy | First vehicle after 12 to 20 simulated minutes. Repeats pay half |
| 32 FPS | A blank page on that computer is as slow. Most likely its Remote Desktop screen |
| Checks | 370 unit tests and 64 browser tests pass |
| Mandatory, built | Boss, Elimination, Stunt Arena, Cargo Delivery, Treasure, route forks, power-ups (`#81`, `#110`). See the last section |
| Deferred | Highlight playback |

## Remediation after QA Round 1 — VERIFIED by Round 2, except BUG-07, BUG-10, and UX-10

Report: [`CHROME_QA_ROUND_1.md`](../testing/v15/CHROME_QA_ROUND_1.md). Findings one by one: [`V15_REMEDIATION_TRACKER.md`](../testing/v15/V15_REMEDIATION_TRACKER.md). Causes, measurements, and limits: [`CODE_AUDIT_ROUND_1.md`](../testing/v15/CODE_AUDIT_ROUND_1.md).

| Area | Result |
| --- | --- |
| Bugs | All 19 fixed. Evidence differs per bug and is listed in the tracker |
| Interface | 11 of 14 fixed, 3 partly (UX-02, UX-03, UX-08) |
| Driving | A held throttle wins gold on 7 of 110 simulated timed courses and fails 6 of 10 contracts |
| Economy | First vehicle after about 13 simulated minutes. Older saves keep everything |
| Checks | 298 unit tests and 46 browser tests pass |

Two things a returning player will notice: ghosts from before are dropped because the crests changed, and vehicles cost about ten times as much.

Still needed before V15 can be called complete: release of the Round 2 fixes, and a decision on the V13 modes in `#81`. Device checks stay in `#12`.

## Creative decisions

- Contracts stay optional jobs on the Play hub. They pay once, stay available offline, and never require a daily visit.
- The first three contracts were Fuel Crisis, Giant Leap, and Perfect Driver. The other seven opened after those three could be finished in the browser.
- Expedition junctions keep the 2.5D ridge. The player picks Marked trail, Ridge line, or Overlook. Competitive Bot Race has no junction.
- Mastery rewards are liveries and trophies. They do not change vehicle stats.
- Summit Lab reuses Hill Challenge, Time Trial, and Endless Adventure. Arcade power-ups stay unavailable because V13 never shipped them. Lab records and ghosts stay off competitive keys.
- Share strings are `SRU1.` base64url payloads. They carry seed and Lab settings only.
- Ghosts reuse the existing personal-best recorder. Sector deltas compare the live run with that ghost.
- P2 highlight playback is deferred. Results already show ranked Legendary Moments, including near misses, spectacular jumps, perfect landings, and close finishes. A post-race camera replay would add storage and playback cost before the ghost path needed more work.

## Phase A — Baseline and blocking defects — IN PROGRESS

Inspected the V15 plan, V14 progress, open issues, save schema, and browser play on `localhost:5173`.

| Area | Finding | Now |
| --- | --- | --- |
| Returning play | Ridge Dirt Bike, Countryside, Best 1784 m | Unchanged save IDs. Schema is version 10 with an `uncharted` slice |
| Challenge jumps | Hill Challenge and Time Trial had no solid jumps, so Giant Leap and Perfect Driver were impossible | Contract, mastery, and Lab courses may place launch jumps. Free Challenge records stay on the old ground |
| Fuel Crisis | A full tank made the fuel target meaningless | Short tank, no cans, finish with at least 14 fuel |
| Fragile Cargo | Need 84 survived one hard landing | Need 85. Copy says one hard landing fails the job |
| Night Expedition | Night wrote `timeOfDay` and headlights onto the save | Night and headlights apply only for that run |
| Survivor leave | Leaving after 700 m settled with no results | Adventure activities open results after the target |
| Motorcycles | Held-throttle wheelie lifted the front wheel, then a log or rock hit the chassis | Mild anti-wheelie and a higher nose cut. Unit sample stops went to 0. Browser Hill Challenge on countryside seed 5374575 finished 29.1 s with 0 sampled stops |
| Bot Race | 1,000 m Medium countryside, Ridge Dirt Bike | All four racers finished. No junction. Revival unused this run. Player 73.23 s, Atlas 59.32 s |
| Saves | Version 10 load after play | 10 contracts, 11 mastery clears, Lab records present. Night contract did not persist night |
| Device / gamepad / 60 Hz | Not run | `#12` remains open |

The IDE browser overlay during these drives read about 31–32 FPS, ~31 ms frames, low quality. That is not 60 Hz panel certification.

## Phase B — Adventure contracts — IMPLEMENTED, browser-played

Ten contracts, all released:

| Contract | Play evidence |
| --- | --- |
| Fuel Crisis | Full gas ran dry. Coasting finished and cleared |
| Giant Leap | 0.50 s jump, paid once, replay Already paid |
| Perfect Driver | 3 clean landings, paid once |
| Mountain Rescue | Snow, haze, cargo 100, 32.0 s gold |
| Fragile Cargo | Cargo 100 through 292 m, 26.9 s gold |
| Storm Escape | Jungle haze, 37.3 s silver, paid |
| Collector | 37 coins, 32.2 s gold, paid |
| Against All Odds | Stock Trail Jeep, 27.0 s gold |
| Night Expedition | Night visuals, save stayed day with headlights off |
| Survivor | 835 m, pause, Back to Contracts, Ridge complete, Already paid |

Failed replay of a paid contract reports this run as not cleared. Rewards stay capped and idempotent.

## Phase C — Risk and reward routes — IMPLEMENTED, browser-played

Expedition stage 1 offered the junction at 168 m. Ridge line showed `Ridge line · looser grip`. Explore cleared after two trail goals. Discovery coins pay on adventure explore without a finish gate. Bot Race has no junction.

## Phase D — Vehicle mastery — IMPLEMENTED, browser-played

All 11 trials cleared in the browser. First clear showed `Livery and trophy unlocked.` Garage locked cost-0 paints show `Mastery`.

| Trial | Result |
| --- | --- |
| Jeep First craft | Finished, Ridge unlocked |
| Buggy Dune air | Peak air 0.93 s, Dusk unlocked |
| Crawler Snow climb | Snow finish 30.8 s gold |
| Rally clock | 25.5 s with Rush, under 28 s |
| Hatch clock | Original 26 s missed at 26.7–28.1 s with Rush. Clock retuned to 29 s. Clear 26.7 s |
| Hauler Crate run | Cargo 100, 31.7 s gold |
| Dirt bike stunts | 2 clean landings, Dusk unlocked |
| Adventure bike stunts | 2 clean landings, Dusk unlocked |
| SUV Range gate | 27.0 s gold, Volt unlocked |
| Pickup Bed load | Cargo 100, 26.9 s gold |
| Electric Quiet tank | Finished with the tank above half, Volt unlocked |

Hatch clock 26 s was too tight for a Rush gold run. 29 s stays a clock challenge and is beatable.

## Phase E — Summit Lab — IMPLEMENTED, browser-played

Lab builds countryside / challenge / seed 42, exports `SRU1.`, pays 12 coins on first clear, and pays 0 on rematch. Results say Lab records stay in the Lab. Invalid import is rejected. Power-ups are shown as unavailable. Competitive record keys were not written for Lab runs.

## Phase F — Ghost challenges — IMPLEMENTED, partly browser-verified

Personal-best ghosts appeared on Night Expedition and Hatch clock (`Your best run · ±N s`). Pause and restart were checked on Hill Challenge in an earlier session. Lab ghosts use `lab:` keys and trim separately from the 12 competitive records.

Incompatible rejection: a Hatch ghost was rewritten in IndexedDB with `generatorVersion: 1`. After reload the save dropped that ghost (14 records became 13) and the Hatch replay HUD had no `Your best run` line. Unit tests already reject old generator versions.

## Phase G — Cinematic highlights — DEFERRED playback

Lightweight moments already fire during play and on results: near miss, spectacular jump, perfect landing, close finish. Optional post-race highlight playback is deferred so the camera stays with the driver and replay storage stays bounded.

## UI/UX — IMPLEMENTED, inspected

Play hub adds Adventure Contracts, Summit Lab, and Vehicle Mastery. No new top-level menu. Desktop and 390×844 layouts were inspected earlier for contracts, Lab, mastery, and results. Failed mastery copy now says the target was missed. Cargo jobs keep the cargo row on results even at 100.

## Performance

Production build on 2027-01-01 after the latest V15 edits:

| Asset | Size | Gzip |
| --- | --- | --- |
| `index` JS | 342.52 kB | 108.61 kB |
| CSS | 59.66 kB | 12.90 kB |
| Game chunk | 4,449.26 kB | 1,706.49 kB |

Vite still warns that some chunks exceed 900 kB. The Game chunk stays dynamically imported. No new runtime services.

## Gates

| Check | Result |
| --- | --- |
| `pnpm check` | 0 errors, 0 warnings |
| `pnpm test` | 255 passed, 42 files |
| `pnpm build` | Passed |
| `pnpm test:e2e` | 36 passed in 11.5 m against the rebuilt production preview |

## Still open

- V15 is not marked complete.
- No independent human player feedback. Enjoyment is unverified.
- Phones, tablets, gamepads, and 60 Hz panels (`#12`).
- P2 highlight playback deferred.
- Motorcycle browser sample is one countryside Hill Challenge, not the unit seed 63352.
- One Bot Race finished without a revival, so the one-second revival path was not re-broken in this session; unit tests still cover it.
- V13 modes and arcade power-ups: built on 2027-01-02, see Mandatory features below.
- Carry-over issues from earlier versions remain open, including V14 `#96`–`#106`.

## Mandatory features — IMPLEMENTED 2027-01-02

Boss Race, Elimination Race, Stunt Arena, Cargo Delivery, Treasure Expedition, route forks, and arcade power-ups, plus paint per vehicle, best result per contract, and trophies in the garage. Rules and balance: [SPECIAL_MODES.md](../testing/v15/SPECIAL_MODES.md). Results: [FINAL_ACCEPTANCE_REPORT.md](../testing/v15/FINAL_ACCEPTANCE_REPORT.md).

| Check | Result |
| --- | --- |
| `pnpm check` | 0 errors, 0 warnings |
| `pnpm test` | 378 passed |
| `pnpm build` | Passed. `index` 433 kB, CSS 71 kB, Game chunk 4,469 kB |
| `pnpm test:e2e` | 64 passed |

## Play quality — IMPLEMENTED 2027-01-02

The owner made enjoyment the main design goal. Rivals race the player and talk, Endless has earlier and bigger jumps and goals that skill can clear, and speed, landings, wrecks, and engines have their own feedback. Measurements before and after: [PLAY_QUALITY.md](../testing/v15/PLAY_QUALITY.md). Whether it is fun still needs people. Larger ideas: [FUTURE_IDEAS.md](./FUTURE_IDEAS.md).

The gates and open list further up describe 2027-01-01. Highlight playback stays deferred. V15 is not marked complete: release, human playtests, and device checks (`#12`) are open.

## QA Round 3 — IMPLEMENTED 2027-01-02

All ten findings of the third browser QA are fixed: pay for failed repeats, gold times per vehicle, new Elimination ridges with a rematch, a ridge line that pays and costs, shuffled Arcade items, Records from every mode, an Arcade card that adds up, no foreign hints, water that rewards smooth driving, and the route badge. Speed is shown by the roadside, camera, air, dust, and sound, and no vehicle is faster.

Rows and causes: [tracker](../testing/v15/V15_REMEDIATION_TRACKER.md). Results, measurements, and the V16 recommendation: [FINAL_ACCEPTANCE_REPORT.md](../testing/v15/FINAL_ACCEPTANCE_REPORT.md). V15 is not marked complete: release, human playtests, and device checks (`#12`) are open.
