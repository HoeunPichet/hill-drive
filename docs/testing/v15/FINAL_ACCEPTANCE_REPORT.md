# Summit Rush V15: final acceptance report

Date: 2027-01-02. Sources: [Round 1](./CHROME_QA_ROUND_1.md), [Round 2](./CHROME_QA_ROUND_2.md), both kept as received. Row by row: [tracker](./V15_REMEDIATION_TRACKER.md).

**Result: every finding of Rounds 1 to 3 is fixed or explained, and all seven mandatory features are built and verified by tests and scripted browser play. Acceptance is the owner's decision.** The Round 2 work is on `main` as `5881b7d`. The owner approved putting the Round 3 work on `main` on 2027-01-02. Nobody outside the development has played it, and nothing here measures enjoyment.

## Round 3

Round 3 accepted V15 with documented minor issues and asked for three fixes before V16. All ten findings are fixed. Causes and evidence: [tracker](./V15_REMEDIATION_TRACKER.md#round-3).

| ID | Result |
| --- | --- |
| N-01 | A failed repeat pays a quarter. On every contract it is below the cheapest finished run |
| N-02 | Gold follows the vehicle and its engine level and needs soft landings. Holding the gas wins gold in 0 of 297 simulated mixes, a skilled driver in 278. Silver and bronze did not move |
| R3-01 | A new ridge after every race, and a rematch on the same one |
| R3-02 | The ridge line pays a skilled driver about twice the marked trail and has no fuel can, so a held throttle runs dry. The game says it is one road |
| R3-03 | Items are shuffled each run, each kind once per round |
| R3-04, R3-05 | Records count every mode. Arcade lines add up to the pay |
| R3-06, R3-08 | No foreign hints in special modes. The badge stays clear of the text at seven screen sizes |
| R3-07 | Tapping the gas saves no water, and lifting before downhills does |
| Sense of speed | Closer roadside, stronger camera, streaks, dust, and sound, calmer with reduced motion. No vehicle is faster. Details: [PLAY_QUALITY](./PLAY_QUALITY.md) |

### Content Round 3 could not reach

Played by a script that holds the gas, levels the vehicle in the air, and uses Rush. Stock Trail Jeep, prepared test saves.

| Content | Result |
| --- | --- |
| Mirage, Cinder | Beaten in 70.70 s and 86.57 s, three stars |
| Glacier, Thorn | Lost twice each, best 75.56 s and 79.40 s. In the model a good driver beats both |
| Elimination | Medium won. Hard: out in second place |
| Stunt parks | Gas only: 478, 1,715, 487, and 0 points on Dune Yard, Icebox, Canopy Line, and Caldera. With level landings: 4,230 on Dune Yard and 8,458 on Caldera, both bronze |
| Cargo | Glass A, water S, coolant B then A, clinic B. Stone: the tank runs dry with the gas held, grade S when rolling down the hills |
| Treasure | Five maps: 4, 4, 4, and 4 of 5 relics, and the full set in Snow. Desert was played before |
| Full upgrades, full brake | Crag Hauler, Monster Truck, Dirt Bike, modern rally car: 52 to 83 km/h to a stop in 1.6 to 2.4 s, upright |
| Other vehicles | Dune Buggy, rally car, Monster Truck, Adventure Bike, SUV, electric off-roader, and pickup in Endless, Jungle, up to 29 s each. The buggy rolled over at 378 m, the others drove on |
| Touch, emulated | Gas, brake, and a route picked by tap at 390 by 844 and 844 by 390 |
| Sound, measured | Level 0.006 standing, 0.027 at speed with gas, 0.018 at speed without, 0 when paused. Nobody listened to it |
| Items | A Shield took a wreck. The clock stopped during a pause with Nitro running |

## Resolved findings

| ID | What changed | Evidence |
| --- | --- | --- |
| N-01 | Driving a known course again pays half, unless the time or medal is better. A failed contract never counts as better. Race prizes are a third higher. The results screen shows the deduction | Model, unit, browser |
| N-02 | Timed Career courses start with Rush 70% charged, and six gold times are tighter. In the model, holding the gas never wins gold, a stock Jeep that uses Rush wins all of them by 0.3 s or more, and careful driving still earns at least bronze | Model, unit, browser |
| N-03 | Quick Play and Ride again use the vehicle chosen last | Unit, browser |
| N-04 | Results name their own map and vehicle, and a longer drive elsewhere separately | Browser |
| N-05 | The wheelie now lifts the front wheel. Before, it was up for 0% of the time; now about 95% | Simulation |
| BUG-07 | Setup also names a longer drive on a set course | Unit |
| BUG-10 | A quality change keeps the colour of the night. Night haze and distant hills are darker | Unit, looked at on High, Low, and High again |
| BUG-15 | Checked in the game: warning and goal ask for the same thing. No change needed | Unit, looked at |
| UX-06 | Practice names the cause of a wreck, a remedy, and that it pays no coins. Already worked, now tested | Browser |
| UX-10 | Every list opens where the player left it | Browser |
| Hints | Key hints follow the input in use. A phone shows none | Browser with touch |
| Hard races | Rush no longer lifts the nose in the air. Blind Rush wrecked 6 of 16 modelled races and now gains 1.2 s over none. A skilled stock Jeep wins 14 of 16 on Hard, 12 before | Model |
| Gold, clean landings | Explained on setup, Career, race setup, and the contract | Looked at |
| Achievements | Later targets for about 20 of 116, and 11 new ones for the new modes. All ids and all unlocked ones stay | Unit |
| UX-02 | Each vehicle keeps its own paint | Unit, browser |
| UX-03 | The best result shows on each contract card | Unit, looked at |
| UX-08 | Won cups and boss trophies stand in the garage | Looked at |

### Found during this work

- **Braking with late suspension upgrades (High).** Levels 4 and 5 took a stop from 2.0 to 4.45 s, and the Monster Truck could not stop within 8 s on a 28% downhill. Fixed.
- **Adaptive graphics on a capped screen (Medium).** Quality fell to Low and stayed there although that could not help. It now returns to the chosen quality.
- **Correction.** The Round 1 tracker called BUG-10 fixed. That was wrong: the change had landed where it did nothing.

## Play quality

After the features were built, the owner asked for enjoyment to lead the design. Races are closer, rivals talk, Endless goals and jumps reward skill, and speed, landings, and wrecks can be seen and heard. Changes, measurements before and after, and what is still flat: [PLAY_QUALITY.md](./PLAY_QUALITY.md). Larger ideas are kept apart in [FUTURE_IDEAS.md](../../roadmap/FUTURE_IDEAS.md).

## Remaining findings

No known Critical or High defect.

| Item | Status |
| --- | --- |
| Glacier and Thorn | Not beaten in the browser. In the model the best of four skilled drives beats each by about 2 s |
| Gold on 19 of 297 course and vehicle mixes | No simulated driver reached it, mostly on Frozen Clock. Silver is open |
| First cargo job | Holding the gas earns S in an upgraded Jeep and A in a stock one. Kept: it is the first lesson, and the next five ask for more |
| Hard with upgrades | Rivals get the player's upgrades. A skilled driver wins 8 to 9 of 16 modelled races. Intended, and now stated on the setup screen |
| Gas only plus blind Rush over 10,000 m | Finishes last with 5 revivals. Intended |
| Endless after the tank is empty | The vehicle rolls for up to 19 s before the run ends. Not changed |

## Test results

| Check | Result |
| --- | --- |
| Type check (`pnpm check`, the only lint-like check here) | 0 errors, 0 warnings |
| Unit and simulation tests | 395 passed, 17 of them new for Round 3 |
| Production build | Passed |
| Playwright, Chromium, all 13 spec files | 67 passed in total. 66 passed in the full run. The new Arcade test was wrong and passed twice after it was corrected. After the last visual change, 33 of the tests ran again on the final build, that Arcade test among them, and passed |
| Braking from 74 km/h, or top speed with Rush where that is higher | 11 vehicles, 8 upgrade mixes, flat and 28% up and down, dry and loose: all stop upright |
| Sound, measured at the output | Engine louder under gas, near silent when paused or hidden, silent when muted, closed after leaving a run |
| Camera and motion | Existing camera tests pass. Shake stays off with reduced motion |
| Touch, emulated at 390 by 844 | Both pedals at once, and lifting one finger leaves the other down |
| Saves | A version 9 save with 35,306 coins, three vehicles, and upgrades opens with everything. It was built for the test, not the tester's own file |

A 35,306-coin save can still buy every vehicle at once. Balances are kept on purpose.

Tests that changed with the design: achievement targets, the first-vehicle model, and one timeout (a full tank lasts 83 to 94 s).

## Performance measurements

1280 by 720, High, Intel integrated graphics, production build.

| Run | Median frame | 99% | Notes |
| --- | --- | --- | --- |
| Endless, 9 s | 16.7 ms | 16.8 ms | 1.7 ms main thread per frame |
| Bot Race, 9 s | 16.7 ms | 16.8 ms | 2.1 ms main thread per frame |
| 2,000 m race | 16.7 ms | 19.4 ms | 1 frame over 50 ms |
| 5,000 m race | 16.7 ms | 19.9 ms | 9 over 50 ms. Memory 15.1 to 12.7 MB |
| 10,000 m race, 12 min | 16.7 ms | 19.7 ms | 6 over 50 ms. Memory 15.6 to 13.6 MB |
| 7 cycles of start, leave, garage | | | Memory 13.0 to 16.2 MB, still rising by 0.1 to 0.5 MB a cycle. Canvases stay at 2 |

The 5,000 m and 10,000 m races shared the computer with other tests.

New modes, 22 s each, High, adaptive quality off: Elimination, Stunt Arena, Arcade Run, Treasure, and Boss Race all ran at a median of 16.7 ms and 16.8 ms at 99%, with no frame over 50 ms, measured again after the play quality work. Twelve cycles of start and leave through the six new mode screens: memory 13.0 to 15.4 MB, with the last four cycles within 0.1 MB. Canvases stay at 2. Cargo Delivery was not timed on its own.

Adaptive graphics under forced load: High to Low, then back to High 11 s after the load ended.

### The 32 FPS report

| Page, same computer | Median frame |
| --- | --- |
| **Blank page**, installed Chrome, new profile, no extensions | 31.2 ms |
| Game, same Chrome | 31.3 ms, 2.3 to 2.7 ms of it main thread work |
| Blank picture, browser inside the Claude app | 31.3 ms |
| Blank page and game, Chrome without a window | 16.7 ms |

**Measured again on 2027-01-02 for Round 3**, Chrome with a window, same computer: blank page 18.4 ms, Endless 18.1 ms, Arcade 18.2 ms. The screen now refreshes near 55 times a second, and the game follows it again. About 31 ms did not come back.

**Long frames.** Every gap over 40 ms was matched with what the page did in it, in 45 s of Endless and of Arcade with one restart each, with and without a window. There were none while driving. One falls on the first drawn frame of a run: up to 350 ms, of which 240 to 290 ms is the game preparing its first picture. One of 54 to 83 ms is the game file being loaded in the menu. Round 3 counted 18 over 100 ms in about 50 starts, which fits, but its longest, 1,032 ms, was not reproduced.

A blank page is as slow as the game, so the game does not cause it, and neither does an extension. Windows lists a Microsoft Remote Display Adapter, so the screen was a Remote Desktop session. That is the most likely limit. It was not confirmed at the physical screen: repeating the blank page test there would settle it.

## Mandatory features

Made mandatory by the owner on 2027-01-02. All seven are built, connected to the save, rewards, achievements and Records, and were played in a browser by a script. Rules, rewards, and balance: [SPECIAL_MODES.md](./SPECIAL_MODES.md).

| Feature | Seen in the browser |
| --- | --- |
| Boss Race | Drover beaten in 69.36 s on the final build, with all three gates and one revival: 500 coins, paint, trophy in the Garage. Before the bosses were eased, all three test drives lost. Cinder lost at 99.87 s, before easing |
| Elimination Race | Out third after 42 s on Medium by holding the gas |
| Stunt Arena | 2,291 points with five wrecks, flips scored in painted zones. On the bike a wheelie scored 555 |
| Cargo Delivery | First job delivered. Full gas took 38.4 s, so the S time is now 37.5 s |
| Treasure Expedition | Full gas finds 2 of 5 relics, stopping on the detector 4 of 5 |
| Arcade power-ups | 1,549 m, 7 checkpoints, 16 items used. Every item type came up |
| Route forks | Risky and explore routes chosen by key at the first Endless fork |

Screenshots, from prepared test saves: [`images/final`](./images/final).

## Documented deferrals

- **Playback of highlights after a race** (P2 in the V15 plan). Moments are still called out while driving and on the results. None of the seven mandatory features is deferred.

## Verification limitations

- No person has judged feel, difficulty, or fun. Balance comes from simulated drivers.
- No physical phone, gamepad, or confirmed 60 Hz panel (#12). Touch was emulated.
- Sound was measured, not listened to.
- Claude in Chrome was not connected, so the tester's own Chrome profile with its extension was not measured.
- The tester's own 35,306-coin save was not available.

## V16 readiness recommendation

**Ready in the code, after release and a short human check.** All confirmed findings of three rounds are fixed, no Critical or High defect is known, and the three fixes Round 3 asked for before V16 are in. What is left needs people or devices: release this build, have a few people play it, and run the device checks in #12. Sense of speed is the one to ask them about first. Starting V16 is the owner's decision.
