# Summit Rush V15 — Code audit, Round 1

Date: 2027-01-02. Input: [`CHROME_QA_ROUND_1.md`](./CHROME_QA_ROUND_1.md), which is kept unchanged. Status of each finding: [`V15_REMEDIATION_TRACKER.md`](./V15_REMEDIATION_TRACKER.md).

The report's causes and numbers were treated as hypotheses. This file says what the code showed, what was changed, and how far each claim was checked.

"Simulated" means a headless run with the real Rapier vehicle, terrain, obstacles, pickups, fuel, Rush, and scoring (`tests/unit/drive-sim.ts`, `race-sim.ts`, `braking-sim.ts`). The drivers in it are scripted. They are not people, and no result here says that the game is fun.

## Hypotheses that were wrong or only partly right

| Report | Code |
| --- | --- |
| T-23: three quick taps on Gas do nothing | Incorrect observation. Three short taps give 5 to 6 km/h |
| Cut pickup value from 8 to 1 and the economy is fixed | Only part of it. Distance, air time, landing, and chain bonuses also paid far more than prices assumed |
| Phantom jumps come from air time kept through a revival | True, but a car resting on its roof also counted as airborne, in every mode |
| UX-01: the diagnostics box may be for development builds only | True. It was on in every dev server. It now needs `?perf` |
| The low-quality glow is a wrong distance colour on low | The quality change reset the fog to its daytime colour, so it only showed at other hours |
| Career totals never change | They are single-run bests with the wrong heading, as the report suspected |

## Driving (BUG-01, "gas only wins")

**Brakes.** Braking went to all wheels at a fixed strength, without regard to the weight on each. On loaded front wheels it passed what the tyres could hold and pitched the body over. The pedal force now follows wheel load, is limited by grip, and stops short of the force that lifts the rear axle. Suspension stiffens near the end of its travel, so a wheel presses into the road by less than 8 cm. Braking still takes distance, and loose ground still makes it longer.

**Throttle.** Full throttle was the fastest input nearly everywhere. What changed:

- A driven wheel breaks loose under too much power and has to be eased back into grip.
- Sharp crests stay sharp after the first 90 m, except in practice and career courses.
- A landing along the slope keeps its speed or gains a little. A crooked one costs up to 40%.
- Wide-open throttle and wheelspin burn more fuel, and cans are rarer in Endless Adventure.
- Engine force was not raised. A low gear only helps a vehicle pull away on a climb.

**Skill, measured.** 110 timed courses: 11 vehicles, 5 environments, Hill Challenge and Time Trial.

| Scripted driver | Gold | Silver | Bronze | Not finished |
| --- | --- | --- | --- | --- |
| Throttle held | 7 | 81 | 18 | 4 |
| Careful, three quarters throttle | 0 | 0 | 110 | 0 |
| Skilled | 20 | 85 | 5 | 0 |
| Skilled, level 2 upgrades | 107 | 3 | 0 | 0 |

The skilled driver beat the held throttle on 83 of 110. Silver is still within reach of a held throttle, which is deliberate: timed modes stay open to beginners. **The gap is real but not large on short courses.**

**Contracts, simulated.** A held throttle fails 6 of 10 (Fuel Crisis, Giant Leap, Perfect Driver, Fragile Cargo, Against All Odds, Survivor). All ten can be cleared by at least one scripted driving style. Four still yield to a held throttle: Mountain Rescue, Storm Escape, Night Expedition, and Collector, which passes by a hundredth of a second.

**Fuel, simulated.** A held throttle in Endless Adventure now runs dry after 1,087 m in Countryside.

## Economy (BUG-03)

Coin 8 to 1, distance rate 0.35 to 0.05 per metre, landing 18 to 3, flip 40 to 12. Medals pay 6, 12, or 32. Race, Festival, weekly, and cup rewards went up, because they ask for more. Vehicles cost 1,800 to 4,500 instead of 160 to 360. Saves keep every coin, vehicle, paint, and upgrade.

A scripted new player affords the first vehicle after about 13 minutes of play and menus. The report guessed 20 to 30. It was left at 13 because the first upgrade and the first vehicle are what teach a new player the garage. Change `unlockCost` in `src/shared/config.ts` if real players say otherwise.

**Known cost:** a player who already owns tens of thousands of coins can still buy everything at once. Taking them away was ruled out.

## Records and ghosts

The course generator is at version 9, because crests changed. Earlier records are kept and shown as "Earlier course shapes". **Ghosts recorded before this change are dropped**, since they would drive through different ground.

Lab ghosts are stored by the full Lab setup, including gravity. The longest drive is found in the records instead of being shown beside the selected vehicle.

## Gravity (T-14)

Gravity did reach the physics. Finish times are close because the engine is strong enough for either setting. On one course, light gravity gave 23.3 s with 10% of the time in the air, and heavy gave 21.9 s with 5%. The setting changes the drive more than the clock. No further change was made.

## Performance

Headless Chromium on this computer's GPU, 1280 by 720, adaptive quality off, same script against the last commit and this tree.

| Run | Before | After |
| --- | --- | --- |
| Endless, High, 60 Hz: median / 99th percentile | 16.7 / 18.7 ms | 16.6 / 18.5 ms |
| Race, High, 60 Hz | 16.7 / 18.6 ms | 16.7 / 18.9 ms |
| Race, Low, 60 Hz | 16.7 / 18.8 ms | 16.7 / 18.3 ms |
| Race, High, no frame cap: mean work per frame | 1.59 ms | 1.57 ms |
| Race, High: draw calls / triangles | 221 / 45,820 | 216 / 52,540 |

- A 5,000 m race driven for 44 s: no frame over 50 ms, heap 14.9 to 15.9 MB.
- Seven cycles of run, menu, and garage: canvases stay at 2. Heap goes from 13.3 to 16.1 MB, rising 0.3 MB or less per cycle at the end.

**32 against 55 FPS: not reproduced, so not explained.** The game never came near 32 FPS here, before or after. 31 ms is close to two 60 Hz frames, which fits a browser presenting every second frame, for example through battery saving or a busy computer. That is a guess. What was a defect: adaptive quality judged the slow first seconds of a run, and needed a better frame time than 55 FPS to come back. Both are fixed.

## Automated checks

2027-01-02, final tree.

| Check | Result |
| --- | --- |
| `pnpm check` | 0 errors, 0 warnings |
| `pnpm test` | 298 passed, 49 files, run in three parts |
| `pnpm build` | Passed. Index JS 113.4 kB, CSS 14.0 kB, Game chunk 1,691.5 kB, all gzip |
| Playwright | 46 passed, run in two parallel groups with GPU rendering |

There is no separate linter in this repository.

Tests whose expectations changed with the design, so their passing does not show that the old behaviour was kept:

- Several "route is traversable" tests now use a careful driver instead of a held throttle.
- The race Rush test asks for more than 1 s on average and a gain in 8 of 12 races. It asked for 1.5 s over 3 races. Measured: 1.4 s.
- The medal, adaptive quality, and garage purchase tests use the new times, warm-up, and prices.

## Missing features

| Feature | State in code | Decision |
| --- | --- | --- |
| Route forks | Present. One fork per Expedition stage at 168 m, chosen on an overlay | Kept. This is the "Expedition cards" of T-25. Forks that are driven into, as real terrain, are the report's own V16 idea |
| Boss Race, Elimination Race, Stunt Arena, Cargo Delivery | Never built. V13 priority 1, issue #81 | Deferred. Not in the V15 plan, and the report asks for fewer similar modes |
| Arcade power-ups | Never built. The Lab shows them as unavailable, which the V15 plan allows | Deferred with #81 |
| Treasure Expedition | Never built. V13 priority 2 | Deferred with #81 |

These stay open. V13 cannot be called complete without them or a decision by the owner to drop them.

## Not verified

- Real phones, gamepads, and 60 Hz panels (#12). Phone layouts were checked in emulated 375 by 667 and 667 by 375 screens.
- Sound, by ear.
- A 60-minute session.
- Any human playtest. Enjoyment scores need Round 2.
