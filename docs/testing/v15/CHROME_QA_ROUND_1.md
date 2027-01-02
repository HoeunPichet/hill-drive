# Summit Rush V15 — Independent Browser QA & Player Experience Report — Round 1

Jan 2, 2027 · @Leanghuy

## A. Executive summary

**Recommendation: NEEDS SIGNIFICANT IMPROVEMENT.** V15 is stable, attractive in its menus and full of modes, but most of them can be won by holding one key, and the one key that should add skill (Brake) flips the Jeep onto its roof.

**What works**

- Hard bot races with Rush are exciting: one finished 0.08 s apart after two lead changes.
- Ghost splits are clear and make a retry tempting.
- Menus, results screens and rival portraits look designed, not generated.
- No crash, freeze or game error in about 33 minutes and 33 driving sessions. Progress survived refreshes.

**Most serious functional problems**

1. Braking at cruising speed wrecks the Jeep (BUG-01).
2. The garage shows the wrong vehicle when you select one, even after you buy it (BUG-02).
3. The economy is broken: one 19-second contract paid 683 coins, while the dearest vehicle costs 360 (BUG-03).
4. Rewards and records misfire: wrecks are praised as spectacular jumps, Flow achievements never progress, and the best distance is credited to the wrong vehicle (BUG-04 to BUG-06).

**Most serious player experience problems**

1. Holding the accelerator beat 8 of the 9 contracts I drove with no other input, every Summit Lab course, a mastery trial, a Time Trial and a 3,000 m Easy race.
2. Contracts, Time Trial, Lab and Mastery are mostly the same 320–480 m, 20-second drive with a different label.
3. Nothing is worth saving for, because everything is affordable almost at once.

**Entertainment value:** 4/10 today. The Hard races show a much better game is within reach.

**Release readiness:** not ready for commercial release. Suitable for a small closed beta once BUG-01 to BUG-03 are fixed.

### Testing limitations

- **Input:** menus were used with a mix of real mouse clicks and scripted clicks. Long key holds were simulated key events on the page, released and pressed on a timer. I did not steer by eye, so I cannot judge fine throttle skill or analogue feel.
- **Scripted Rush:** where noted, Rush fired automatically the moment it was ready.
- **Audio:** I cannot hear. Engine, music and environmental sound are untested.
- **Starting save:** this was not a new player’s save. It had 18,532 coins, all five upgrades at 5/5, and every map open. New-player progression and the true first launch were not seen.
- **Motion:** Reduced motion was on in your settings, so most effects were judged that way. I turned it off for three races and a Desert run, then restored it.
- **Time:** the session lasted about 33 minutes, so nothing is reported for 60 minutes.
- **No source code was read.** Causes are labelled as hypotheses.

### Changes testing made to your save

Nothing was reset. Normal play raised coins from 18,532 to 35,306, bought the Ridge Dirt Bike (160 coins), finished nine contracts, one mastery trial, the Championship and the Expedition, and added records, achievements and Summit Lab courses. The selected vehicle is now the Trail Adventure Bike.

## B. Test coverage

Five of the thirteen modes named in the brief could not be found in any menu: Boss Race, Elimination Race, Stunt Arena, Cargo Delivery and Treasure Expedition. “Gas only” below means the accelerator was held with no other input. FAIL covers both defects and design goals that were not met.

| ID | Feature | Scenario | Expected | Actual and evidence | Status |
| --- | --- | --- | --- | --- | --- |
| T-01 | Loading | Load and refresh | Fast start | First paint 232–344 ms, page load 255–413 ms on localhost | PASS |
| T-02 | Academy | Play all four lessons | Lessons react to the player | They never detect success; the player clicks Next. The last lesson offers only “Skip academy” | FAIL |
| T-03 | Practice | Drive, pause, restart, brake | Brake slows the vehicle | Gas only reached 1,257 m; braking then ended the run with 149 fuel | FAIL |
| T-04 | Endless Adventure | Jeep, Countryside | Rising challenge | 2,271 m with auto Rush; fuel never fell below 139/150 in the samples | FAIL |
| T-05 | Endless Adventure | Trail Adventure Bike, Desert | Bike needs balance | 1,437 m gas only, no fall | FAIL |
| T-06 | Bot Race Easy | Jeep, 3,000 m, two rivals | Beatable, still a race | Won gas only by 17.7 s; never passed | PASS |
| T-07 | Bot Race Medium | Range SUV, Volcanic, 1,000 m | Fair contest | 4th gas only, one wreck. Order and finish correct | PASS |
| T-08 | Bot Race Hard | Range SUV, Volcanic, 1,000 m, twice | Hard but fair | 4th gas only; 2nd by 0.08 s with auto Rush | PASS |
| T-09 | Championship | Final race only | Points and cup | Won by 0.90 s; 30/14/12/10 points are correct. Earlier rounds were already done | PASS |
| T-10 | Summit Festival | Today’s Rival heat, 2,000 m Hard | Opens on today; pays once | Race paid +130 correctly, but the page opens on 31 December | FAIL |
| T-11 | Expedition | Final stage only | Route choice, reward | Cornice walk finished, +310 coins, Night helmet unlocked | PASS |
| T-12 | Contracts | All ten attempted | Objectives change the driving | Nine completed first try; only Perfect Driver failed, by a roll | PASS |
| T-13 | Vehicle Mastery | Dirt bike “Ridge stunts” | Skill trial | Completed gas only in 18.2 s. Other trials not driven | PASS |
| T-14 | Summit Lab | Light, standard and heavy gravity; gusts; haze; seeds 777 and 99999 | Settings change play | All finished gas only, within 1.1 s of each other on the same seed | FAIL |
| T-15 | Lab sharing | Export, import, bad string, seed −5 | Round trip; clear errors | Round trip works; bad string gives a message; seed −5 silently becomes 1 | PASS |
| T-16 | Ghosts | Time Trial twice, Jungle, Ridge Rally | Visible, in sync | Live split matched the result: −0.82 s near the end, 22.3 to 21.6 s | PASS |
| T-17 | Revival | Three wrecks | One second, safe spot | One-second timer correct and the spot was safe, but it is scored as a stunt | FAIL |
| T-18 | Saving | Refresh after play, and mid-race | Nothing lost | Coins, cup and settings kept. The unfinished race was dropped without payout | PASS |
| T-19 | Pause menu | Resume, restart, photo mode, exit | Predictable | Exit confirms clearly. Escape from photo mode resumes driving | PASS |
| T-20 | Garage | Browse, buy, upgrades, setup | Preview matches | Purchase correct; preview wrong | FAIL |
| T-21 | Career and Records | Open and compare | Accurate | Several wrong or contradictory values | FAIL |
| T-22 | Phone layout | 375×625 and 667×375 frames | Usable | Hints cover the vehicle and controls | FAIL |
| T-23 | On-screen pedals | Three quick taps on Gas | Some response | Speed stayed at 0. Holding was not possible with my tools | BLOCKED |
| T-24 | Console | Whole session | No game errors | None from the game. Repeated message-channel errors look like a browser extension | PASS |
| T-25 | Risk and reward routes | Look for forks while driving | Meaningful forks | None seen in roughly 20 km. Route choice exists only as Expedition cards | NOT AVAILABLE |
| T-26 | Arcade power-ups | Summit Lab | Usable | Labelled “unavailable in this build” | NOT AVAILABLE |
| T-27 | Boss, Elimination, Stunt Arena, Cargo Delivery, Treasure | Find in menus | Playable modes | Not found. Cargo appears only as a contract and a run statistic | NOT AVAILABLE |
| T-28 | Career, weekly, daily events | Open | Playable | Seen, not driven | NOT TESTED |
| T-29 | Six other vehicles | Drive | Distinct feel | Dune Buggy, Rock Crawler, Crag Hauler, Apex Hatch, Haul Pickup and Volt Ridge not driven; still locked | NOT TESTED |
| T-30 | Audio, 60-minute play, 5–10 km races, flips | Various | Various | Outside tools or time | NOT TESTED |

## C. Bug findings

Everything here was observed in the running game unless marked as a hypothesis. “Seed n/a” applies wherever the game did not show a seed.

### BUG-01 · Critical · Braking at speed wrecks the vehicle

- **Where:** Practice and Hill Challenge, Countryside. Trail Jeep (upgraded and stock), Ridge Dirt Bike. Seed n/a.
- **Steps:** hold Gas for 5–6 s to reach about 74 km/h, release, then hold Brake.
- **Expected:** the vehicle slows and stays upright, as the Academy lesson promises (“slow the descent and settle the chassis”).
- **Actual:** the Jeep pitches over its nose onto its roof in about half a second and the run ends. The bike drops from 59 to 2 km/h in about 0.6 s. In one case its front wheel sank into the ground and it sat at 0 km/h until Gas was held.
- **Frequency:** Jeep 4 of 4 runs ended; the flip itself was captured twice, once with stock brakes. Bike 2 of 2 near-instant stops. Other vehicles not checked.
- **Impact:** new players are punished for following the tutorial, and learn never to brake.
- **Recommended fix:** cap braking torque by grip, add anti-lock and an anti-pitch limit, and test every vehicle at top speed on flat, uphill and downhill ground. Hypothesis: brake force is applied with too much pitching moment.

![Trail Jeep sliding on its roof at 48 km/h just after braking, with Flow at 35](images/image-64489b9dd94769fc.jpeg)

![Dirt Bike stopped with its front wheel sunk into the ground](images/image-eb6d459d432fe61b.png)

### BUG-02 · High · The preview shows the wrong vehicle and map

- **Where:** Garage and the Endless Adventure setup screen.
- **Steps:** open Garage with the Jeep selected, then click another vehicle.
- **Expected:** the large preview changes.
- **Actual:** the name and statistics change but the green Trail Jeep stays, even after buying the Ridge Dirt Bike. Leaving and re-entering fixes it. On the setup screen, “Countryside / Trail Jeep” was shown over a bike in the Desert.
- **Frequency:** Garage 4 of 4 selections; setup screen 1 of 1 checked.
- **Impact:** it removes the pleasure of browsing and buying, and looks broken.
- **Recommended fix:** rebuild the preview whenever the selected vehicle, paint or map changes.

![Garage titled Ridge Dirt Bike while showing a green Trail Jeep](images/image-dc6202189192d755.jpeg)

![Setup screen labelled Countryside and Trail Jeep while showing a bike in the Desert](images/image-db9567e585511f13.jpeg)

### BUG-03 · High · Coin payouts dwarf every price

- **Where:** all rewarded modes except Summit Lab.
- **Steps:** finish any 320 m Hill Challenge.
- **Expected:** a vehicle takes several sessions to earn.
- **Actual:** 320 m courses paid 518–703 coins. Quitting a Survivor run at 2,271 m added 4,501. All seven locked vehicles together cost 1,900. I earned about 16,900 coins in 33 minutes. A Hard race win over 1,000 m paid only 194.
- **Frequency:** every paid run.
- **Impact:** unlocks, contract purses (44–64 coins) and daily rewards (16 coins) mean nothing.
- **Recommended fix:** cut pickup value from 8 coins to 1, then reprice and make races the best-paid activity. Hypothesis: the 8× pickup value is the main inflator; it made 288 of 635 coins in one breakdown.

![Results for a 320 m contract: 683 coins earned, of which the contract itself paid 48](images/image-c5a6b9d04447c6dd.jpeg)

### BUG-04 · Medium · Wrecks are rewarded as spectacular jumps

- **Where:** Bot Race, Volcanic Ridge, Range SUV. Seed n/a.
- **Steps:** roll over and wait for revival.
- **Expected:** no stunt credit.
- **Actual:** the game announces “Clean landing” and a “3.3 s” or “3.4 s spectacular jump” at the exact wreck position (245 m and 647 m).
- **Frequency:** 3 of 3 revivals.
- **Impact:** praise becomes meaningless and may feed stunt totals.
- **Recommended fix:** clear air time and landing state when a wreck or revival starts.

![Results crediting a 3.4 s spectacular jump and perfect landing at 245 m, where the vehicle wrecked and revived](images/image-98998ca327241cf5.jpeg)

### BUG-05 · Medium · Flow achievements never progress

- **Steps:** reach Flow 100, finish the run, open Records.
- **Expected:** Apex Flow (40) and High Flow (72) unlock.
- **Actual:** they read 0/40 and 0/72 after many settled runs at Flow 100.
- **Frequency:** still unearned after every run tested.
- **Impact:** players chase goals that cannot be completed.
- **Recommended fix:** save peak Flow when a run settles, and award it retroactively.

### BUG-06 · Medium · Best distance is credited to the wrong vehicle

- **Steps:** note “4113 m, Trail Jeep · Countryside” in Records, drive 1,437 m on the Trail Adventure Bike in the Desert, return.
- **Expected:** the record stays with the Jeep.
- **Actual:** it reads “4113 m, Trail Adventure Bike · Desert”. The main menu also shows “Best 4113 m” under whatever vehicle and map is selected, including a bike with 0 runs.
- **Frequency:** every menu view; the Records change was seen once.
- **Recommended fix:** store the vehicle and map with the record.

### BUG-07 · Medium · “Your best: None yet” for a course with records

- **Where:** Endless Adventure setup, Countryside, Trail Jeep. Records lists 2,551 m for the same combination.
- **Frequency:** 2 of 2.
- **Recommended fix:** use one record lookup everywhere.

### BUG-08 · Medium · Summit Lab ghosts cross gravity settings

- **Where:** Summit Lab, Volcanic Ridge, seed 777, gusts, Trail Jeep.
- **Steps:** finish on Light, then run Heavy, then Standard.
- **Expected:** a separate ghost for each setup. The screen says Lab ghosts “never collide”.
- **Actual:** the Heavy run raced the Light ghost, and the Standard run raced the Heavy ghost. Best times stayed separate.
- **Frequency:** 2 of 2.
- **Recommended fix:** include gravity, and ideally weather and hazards, in the ghost key. The saved list also needs this, because it shows identical “777” rows.

### BUG-09 · Medium · The Festival opens on an old day

- **Steps:** on 2 January, open Summit Festival from the main menu.
- **Expected:** today’s four activities, matching the menu card (“Next: Gate dash, 50 coins”).
- **Actual:** it opens on Thursday 31 December, where Gate dash is already cleared.
- **Frequency:** 2 of 2, including after a refresh.
- **Recommended fix:** always open on today; offer earlier days as catch-up.

![Festival opened on Thursday 31 December while Today shows 0 of 4](images/image-c0873ebef342b7d0.jpeg)

### BUG-10 · Medium · Automatic low quality breaks the horizon and sticks

- **Steps:** start a run on High with Adaptive graphics on, and watch the diagnostics.
- **Expected:** quality falls only when needed, and recovers.
- **Actual:** it falls to low within seconds. Distant ground then glows pale blue or cream against the sky, worst at dusk and night. It stayed low for a 70-second run at a steady 55 FPS.
- **Frequency:** nearly every run.
- **Recommended fix:** match the distance colour to the sky on low, ignore start-up hitches, and add a recovery step.

![Night Desert on low quality: the distant ground glows cream against a dark sky](images/image-c7aa83fd7e85ca95.jpeg)

### BUG-11 · Medium · Phone layout covers the game

- **Where:** 667×375 and 375×625 frames, Practice.
- **Actual:** in landscape the hint bar covers the Rush and ability labels, and the vehicle sits behind the speedometer. In portrait the rotate notice covers the vehicle, and the diagnostics box covers the driving hint. Phones are also told to use “WASD / arrows”.
- **Frequency:** 2 of 2 sizes.
- **Recommended fix:** see UX-05.

![Phone landscape frame: the hint bar covers the Rush and ability labels, and the bike is hidden behind the HUD](images/image-6d778d620ea67085.jpeg)

### Lower severity

| ID | Severity | What happens | Seen | Fix |
| --- | --- | --- | --- | --- |
| BUG-12 | Medium | Beating a Time Trial best (22.3 to 21.6 s) shows no “New best”, yet first runs do | 1 of 1 | Compare time, not distance, in timed modes |
| BUG-13 | Medium | Flow rises while the Jeep slides on its roof (33 to 44) | 2 of 2 | Freeze Flow when not on wheels |
| BUG-14 | Low | A failed contract is headlined “NEW BEST” beside “No medal · Best —” | 1 | Use a failure headline |
| BUG-15 | Low | “Ice bridge: stay above 60 km/h” appears with “Brake early” | 1 race | Rewrite the hint |
| BUG-16 | Low | The Summit Cup achievement appeared after the next, unrelated run. The cup win also added 48 coins that no screen explained | 1 | Award and show both at the podium |
| BUG-17 | Low | Escape in photo mode resumes driving instead of returning to pause | 1 of 1 | Return to pause |
| BUG-18 | Low | Seed −5 silently becomes 1 | 1 of 1 | Show the limits beside the field |
| BUG-19 | Low | “Against All Odds” leaves the Trail Jeep selected for later modes | 2 of 2 | Restore the player’s vehicle |

### Suspected, not confirmed

- During one long Endless run, 295 of 900 frames took over 50 ms, with a worst frame of 1,000 ms. The browser may have been throttling the tab. It did not recur in the clean run.
- “Clean landings 70” and “Stunt chains 48” sit under “Career totals” but did not change over 23 more settled runs. They may be single-run bests with the wrong heading.

## D. UI/UX findings

The menus look like a commercial game: one strong yellow action, confident italic type, consistent slanted buttons. The vehicles and in-run world look like a prototype. Closing that gap matters more than new screens.

| ID | Interface | Problem | Impact | Recommendation | Priority |
| --- | --- | --- | --- | --- | --- |
| UX-01 | Game HUD | A green FPS and triangle-count box stays on screen | Reads as a developer build | Hide it behind a Diagnostics switch. It may appear only in development builds; confirm | High |
| UX-02 | Vehicles | Box bodies on near-identical tall wheels. Motorcycles are boxes with a ball-headed rider. In play, most are the same green | Weak attachment and little reason to collect | Give each class its own silhouette and wheel size, a real rider pose, and its own default colour. Garage thumbnails show an orange Jeep while the real one is green | High |
| UX-03 | Contracts | Every card repeats a full-width landscape, so barely one fits per screen. Finished cards still show the purse and no “Done” mark | Long scroll, no sense of progress | Two-column compact cards with an objective icon, best result and a completed stamp | High |
| UX-04 | Contracts in play | “2202 of 700 m” kept counting after the goal was met, with no message | The player does not know they won or that they may stop | Show “Contract complete” at once and offer Finish or Keep driving | High |
| UX-05 | Phone HUD | Hints, notices and pedals overlap | Hard to start on a phone | One message slot at the top, touch wording, vehicle framed above the pedals, one-line status panel | High |
| UX-06 | Practice results | Says only “Practice over” after a rollover | The player cannot learn from failure | State the cause, as Hill Challenge already does | High |
| UX-07 | Race finish | The winner coasts and waits for every rival: about 21 s in the 3,000 m race, with the clock still counting | Kills the winning moment | Cut to a podium within 2 s and fill in rival times there | High |
| UX-08 | Championship win | One line of text: “You won the Summit Cup” | The biggest achievement feels like a form | Cup lift, rival reactions and the trophy placed in the garage | Medium |
| UX-09 | Event messages | “Clean landing”, “Apex landing”, “Combo x27” and “Rush ended” appear almost constantly | Praise turns into noise | Show only chained or personal-best moments; put the rest in the meter | Medium |
| UX-10 | Choose a mode | Nine similar entries, with V15’s features as plain rows below the fold. Back returns to the top | New features look least important | Group as Race, Explore, Create; remember scroll position | Medium |
| UX-11 | Summit Lab | Plain form fields, a detached checkbox, no course preview | Does not invite creativity | Live terrain strip, gravity slider, “Surprise me” button, named saves | Medium |
| UX-12 | Records | A very long single page with 116 achievements | Hard to find the next goal | Show three nearly finished goals first | Low |
| UX-13 | Results | Large empty area under Distance on most results | The result lacks drama | Show medal gaps and the ghost split graph there | Medium |
| UX-14 | Settings | Camera shake and Reduced motion can both be on | Unclear which wins | Disable shake when motion is reduced, with a note | Low |

**Accessibility positives:** buttons have readable names, focus is clearly outlined, and reduced motion, touch size and layout options exist. Small pale text over sand and dusk scenes is hard to read in portrait.

## E. Player experience scorecard

These are AI-assisted judgements from the session, not measured human satisfaction.

| Category | Score | Evidence |
| --- | --- | --- |
| First impression | 7 | Strong title, one clear button, a 3D vehicle, near-instant load |
| First-time player experience | 5 | Starting is easy; the tutorial never checks success and teaches a move that wrecks you |
| Visual quality | 5 | Polished menus; boxy vehicles, sparse roadside, glowing horizon |
| UI/UX | 6 | Consistent and readable, but stale previews and buried progress |
| Immediate enjoyment | 5 | Moving within seconds, then little to decide |
| Driving satisfaction | 4 | Smooth forward motion; braking is unusable on the Jeep |
| Control responsiveness | 5 | Input registers promptly; the brake response is violent |
| Sense of speed | 4 | Mostly 55–80 km/h with a steady camera; Rush adds about 10 km/h and an orange edge |
| Gameplay excitement | 5 | High in Hard races, low nearly everywhere else |
| Gameplay variety | 4 | Many labels, mostly the same short drive |
| Curiosity and discovery | 3 | No forks, secrets or hidden areas seen |
| Challenge and fairness | 4 | Hard bots feel fair; goals and medals are far too easy |
| Emotional engagement potential | 5 | Rival lines and close finishes work; wins lack ceremony |
| Vehicle personality | 3 | Abilities differ in name; all five tested drive well on gas only |
| Environment personality | 4 | Volcanic wrecks careless drivers; the Jungle is pine trees in green haze |
| Progression and rewards | 2 | Coins overwhelm prices; some achievements cannot progress |
| Originality | 4 | Expedition and named rivals are promising, but thin |
| Replayability | 4 | Ghosts and Hard races only |
| Desire to return | 4 | The daily Festival helps, but opens on the wrong day |
| Recommendation potential | 3 | No moment yet that a player would show a friend |
| Observed performance | 8 | Clean run: 3,893 frames, none over 34 ms |
| Stability | 8 | No crash or freeze; one unexplained slow spell |
| **Overall fun factor** | **4** | A good race hidden inside a hands-off driving game |

### Measured performance

Frame times came from the browser; the other figures are the game’s own diagnostics.

| Measure | Result |
| --- | --- |
| Clean Desert run, 70 s, no logging | Median 18.1 ms, 95th percentile 18.7 ms, 99th 19.0 ms, about 55 FPS |
| Most earlier runs | About 32 FPS, 31 ms per frame |
| Page memory (JavaScript) | 78–90 MB at two readings |

The jump from 32 to 55 FPS came after a page refresh and has no confirmed cause. My logging was running for most of the slower period, but 32–33 FPS was already showing before I started it. CPU, GPU and battery use were not measured.

## F. Emotional engagement assessment

The game creates tension when a rival is beside you and loses it almost everywhere else. Events below were observed; the feelings are inferred.

### Highs

- **Most exciting:** the Hard Volcanic rematch. Atlas took the lead at 587 m, I took it back twice, and he won by 0.08 s. His line, “Close. Save your Rush for the last climb”, was perfect.
- **Most satisfying:** watching the ghost split move from −0.05 s to −0.82 s across one Time Trial.
- **Most memorable:** a rival standing on his tail beside me on the lava section.
- **Creates curiosity:** Expedition’s three route cards with visible risk and reward, and the rivals’ running scores.
- **Invites another race:** a narrow loss, “Rematch · same ridge”, and a ghost just ahead.

![Hard race results: Atlas 55.09 s, player 55.17 s](images/image-1342555fad653592.jpeg)

### Lows

- **Most boring:** long Endless stretches. Fuel cannot run low, and missed goals say “No penalty”.
- **Most frustrating:** being flipped by your own brakes, then shown a results screen that does not say why.
- **Little entertainment value:** the cargo score shown outside cargo jobs, surface names such as “grass · Clear”, gravity settings, and constant landing praise.
- **Likely quit points:** the first brake flip; buying a bike and seeing a Jeep; realising every course yields to one key.
- **Disappointment:** the Summit Cup ending in one line of text.
- **Freedom, surprise and pride** had few triggers: no route forks, predictable signposted events, and gold medals at less than half the time limit (22.3 s against 48 s).

### Why it becomes repetitive

| Observation | Why it hurts | Who it affects | How often | Practical change |
| --- | --- | --- | --- | --- |
| Gas only wins | No decisions, so no mastery | Everyone; experts first | 8 of 9 gas-only contracts, all Lab runs, Easy race | Crests and dips that punish full throttle, once brakes are safe |
| Fuel never matters | Removes the genre’s main tension | Hill climb veterans | Every run checked | Halve the cans and place some on risky lines |
| Medals far too loose | No reason to improve | Competitive players | Every solo course I finished earned Gold; Career times look tighter but were not driven | Set gold near a strong human time |
| Modes share one 20-second drive | Labels feel like padding | Returning players | Contracts, Lab, Mastery, Time Trial | Merge or give each its own rule |
| Missed goals cost nothing | Signs become scenery | All | Dozens of times | Goals build a multiplier that a miss breaks |
| Same finishing order | Rivals feel scripted | Racers | Atlas led the bots in all six race finishes I saw, including Easy | Vary form by map and let personalities make visible errors |

### V15 features

| Feature | Genuine change or new label? |
| --- | --- |
| Adventure Contracts | Mostly labels. Fuel Crisis needs 14 fuel and I finished with 65. Nine were done in about seven minutes, with nothing new after. The night setting is the best of them |
| Risk and reward routes | Not present while driving |
| Vehicle Mastery | One short trial per vehicle. “Two clean jumps” happened by itself. No grind, but no mastery either |
| Summit Lab | Works, but gravity moved a 320 m time only from 18.2 to 19.3 s. Runs pay 12 coins, so it is also poorly rewarded |
| Ghost Challenges | The best V15 feature. Visible, in sync, motivating |
| Cinematic gameplay | Labels and an orange screen edge. I saw no camera change for jumps, wrecks or wins, in either motion setting |

### Game feel

- **Acceleration:** quick to about 70 km/h, then flat. There is little sense of weight or strain on climbs.
- **Suspension and jumps:** wheels move visibly, but air time was usually only 0.8–0.9 s. Landings need a stronger squash, dust and sound.
- **Traction:** mud, ice, rock and sand barely changed the outcome when holding Gas.
- **Motorcycles:** the Dirt Bike is faster, but needs no balancing.
- **Abilities:** I could not see a clear effect from Climb Assist. Its use should be obvious without reading.
- **Crash and recovery:** the vehicle slides silently to a halt for two to three seconds before the one-second revival starts.

### Player types

All reactions are inferred from observed behaviour.

| Player | Attracts and pleases | Frustrates | Would stop when | Would return for | Best existing feature |
| --- | --- | --- | --- | --- | --- |
| First-time casual | Bold menu, instant start | Brake flip | The first unexplained failure | A tutorial win | Ride Again |
| Competitive racer | Hard rivals, photo finishes | Loose medals, identical order | Full throttle beats all | Tight medals, ghosts | Hard Bot Race |
| Hill climb veteran | Familiar format | Fuel irrelevant, no flips or balance | Within a few runs | Real fuel and throttle risk | Endless Adventure |
| Explorer | Expedition map | Nothing hidden on the trail | After seeing five maps | Forks and secrets | Expedition |
| Collector | 11 vehicles, paints, helmets | Wrong preview, trivial prices | Everything is bought at once | Sets and rare parts | Garage |
| Stunt player | Jumps, combo counter | Short air, false praise | No trick control | Long air and a trick score | Combo |
| Five-minute player | 20-second courses | Little climax | The third similar course | One special daily run | Festival |
| Returning player | Daily courses | Festival opens on an old day | No visible novelty | Weekly rule changes | Ghosts |
| Free-browser-game player | Fast load, no sign-in seen | Looks unfinished in play | A better-looking rival tab | A shareable moment | Instant start |

### Experience timeline

| Time | Finding |
| --- | --- |
| First 10 seconds | Interest rises: good title and a clear action |
| First 30 seconds | Starting is intuitive |
| First minute | Pleasant, but passive |
| First 3 minutes | Braking wrecks the vehicle; nothing else demands attention |
| First 5 minutes | Reason to continue depends on choosing Bot Race |
| First 15 minutes | Best period: Hard races and rematches |
| First 30 minutes | Repetitive. Contracts, Lab and trials blur together, and coins lose meaning |
| First 60 minutes | Not tested |
| Back at the menu | Ride Again and a ghost to beat are good hooks |
| After reopening | Everything is kept, but the Festival points at the wrong day |

### Against the genre

I did not play any competing game in this session; this is general knowledge. Summit Rush starts faster and has warmer rivals than many browser games. It lacks the fuel and balance tension of Hill Climb Racing, the trick rhythm of Moto X3M and the precise medal chase of Trackmania and Trials Rising. Its own identity could be **rivals who remember you, racing along a journey you choose**. No current mode commits to that.

## G. Top 10 improvements

Fix driving first. Every mode inherits its quality from the brake, the throttle and the terrain. Complexity is my estimate without seeing the code.

| # | Current problem | Proposed improvement | Player benefit | Impact | Complexity | Priority | Release |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Brake flips the Jeep | Grip-limited brakes with an anti-pitch limit | Trust and real control | Very High | Medium | P0 | V15 |
| 2 | Full throttle always works | Sharper crests, grip that matters, and wheelies from too much gas | Every metre has a decision | Very High | High | P0 | Start in V15 |
| 3 | Coins are worthless | Coin value 8 to 1, reprice, pay races best | Unlocks feel earned | Very High | Low | P0 | V15 |
| 4 | Garage shows the wrong vehicle | Refresh the preview on every change | Buying feels good | High | Low | P0 | V15 |
| 5 | Fuel is never at risk | Half the cans, some on risky lines | Tension in long runs | High | Low | P1 | V15 |
| 6 | Wins fall flat | Podium within 2 s, cup ceremony, slow-motion wreck and jump moments | Memorable peaks | High | Medium | P1 | V15 |
| 7 | Medals are far too easy | Retune from ghost times; show the gap to gold | A reason to retry | High | Low | P1 | V15 |
| 8 | Records, achievements and praise are wrong | Fix BUG-04 to BUG-09, BUG-12 and BUG-13 | Progress can be believed | High | Medium | P1 | V15 |
| 9 | Vehicles look and drive alike | Distinct silhouettes, balance on bikes, heavy momentum on trucks | Favourites and collecting | High | High | P2 | V16 |
| 10 | Too many similar modes | Fold Mastery into Contracts and daily/weekly into the Festival; add objectives that alter driving | Clear choices, more variety | Medium | Medium | P2 | V16 |

## H. V16 creative recommendations

Build the Living Ridge and Grudge Match first: they strengthen the two best things in the game, close racing and named rivals. All ideas can run on the player’s device.

1. **The Living Ridge.** The ground keeps what happened to it within a race: ruts deepen, ice cracks and bridges lose planks as each racer passes. Leading gives clean ground; following gives a shortcut or a hole. It reuses the existing bridge and lava events and makes position a decision.
2. **Grudge Match.** Each rival remembers how you beat them and adapts. If you always use Rush on the last climb, Atlas saves his. Before the race you choose a stake: a paint, a shortcut or bragging rights. It builds on the rival lines and running scores.
3. **Rope Team.** You are tied to a slower partner vehicle. Pull too hard and both tip; go slack and they slide. Full throttle fails by design, and it replaces Cargo with something alive.
4. **Storm Front.** A visible wall of weather chases you through Endless. Coasting saves fuel but lets it close in; inside it, hidden coins glow. Distance finally creates tension.
5. **Split Ridge.** Real forks inside Expedition runs: a safe road, or a cliff line that is shorter and has the only fuel. A rival takes the other one, and you see them rejoin.
6. **One-Tank Postcard.** One daily course, one tank, one vehicle and one attempt that counts, with free practice. It ends with a picture of your furthest point and a seed string to send a friend. Suits the five-minute player.
7. **Ghost Relay.** Record three short legs with three vehicles and race the combined team against your past teams. It gives every vehicle a job and extends the strongest V15 feature.

## I. Final verdict

**NEEDS SIGNIFICANT IMPROVEMENT**

| Area | Assessment |
| --- | --- |
| Functional quality | Modes load, finish and save, but a core control, the garage preview and several records are wrong |
| UI/UX quality | Good foundation; the phone layout, previews and contract feedback need work |
| Gameplay quality | Weak outside Hard racing, because full throttle solves it |
| Performance and stability | Good in the tested session; not proven over an hour or on phones |
| Player enjoyment | Occasional peaks, long passive stretches |
| Replayability | Carried by ghosts and Hard rivals |
| Public beta readiness | Not yet. A closed beta is reasonable after BUG-01 to BUG-03 |
| Commercial release readiness | Not ready |

**Would real players choose Summit Rush, enjoy it and come back?** Some would try it, because the first ten seconds are appealing. Few would return today, because there is little to get better at and nothing left to earn.

### What must be true before inviting real players

1. Braking is safe in all 11 vehicles on every surface.
2. Gas only fails most gold medals and at least half of the contracts.
3. A first vehicle purchase takes about 20–30 minutes from a new save.
4. The garage always shows what the player selected.
5. Every record, achievement and message of praise is true.
6. Winning a race or the cup has a proper moment.

### Round 2 should cover

A brand-new save, audio with a human listener, a real phone, five human players watched without help, the six undriven vehicles, 5–10 km races, a full Championship and Expedition, and a 60-minute session.
