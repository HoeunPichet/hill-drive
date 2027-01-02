# Summit Rush V15 — Independent Browser QA & Player Experience Report — Round 2

Jan 2, 2027 · @Leanghuy

## A. Executive summary

**Overall verdict: READY WITH MINOR IMPROVEMENTS, as a public beta. V15 recommendation: PROCEED TO V16**, after a short list of fixes. Summit Rush is clearly better than in Round 1: overall fun rises from 4 to 6 out of 10.

### The five questions

1. **Is it more enjoyable?** Yes. Races are close, vehicles differ, and winning has a moment.
2. **Does driving reward skill?** Mostly. Holding the accelerator now finishes last in Medium and Hard races and clears only 2 of 9 contracts, down from 8 of 9. Very short timed courses still reward it.
3. **Do progression and rewards feel meaningful?** Much more. The first vehicle took about 12 minutes. Replaying short solo runs still pays better per minute than winning races.
4. **Are there reasons to keep playing?** Yes for an hour or two: rematches, the cup, contracts and the next vehicle. The longer term is thinner.
5. **Is it ready for V16?** Yes. No critical defect remains in what I tested.

### Most significant fixes

- Braking works: 68 brake applications across three vehicles, with no flip.
- The garage shows the right vehicle, and every model I viewed has its own shape.
- Prices rose about tenfold, and income fell from about 510 to 175 coins a minute.
- Contracts now need different driving, and failures say exactly what was missing.
- The Summit Cup ends with a trophy, a rival’s line and a clear reward.

### Remaining problems

- No critical or high-severity defect was found.
- Solo replays out-earn racing (N-01).
- Gold on 180–200 m courses looks out of reach by driving alone (N-02).
- The glowing horizon at dusk and night remains (BUG-10).
- Boss Race, Elimination, Stunt Arena, Cargo Delivery, Treasure Expedition and in-run route forks are still missing.

### New regressions

None serious. Five new findings are listed in section C.

### Testing limitations

- **A different save was loaded.** It had 101 coins, 2 settled runs and one vehicle, not the 35,306 coins from Round 1. I did not reset it. This helped test early progression, but the Round 1 save could not be rechecked.
- **No remediation report was provided**, so nothing here relies on claimed fixes.
- **Scripted driving.** “Gas only” holds one key. “Skilled” is a rule-based script that reads the on-screen display, lifts off, brakes when the nose rises and times Rush. On Open Trail it also knew one crest from an earlier failure. A good human should do better, and could find exploits I missed.
- **Scope.** About 47 minutes and 56 driving sessions. Three vehicles driven: Trail Jeep, Ridge Dirt Bike and Crag Hauler.
- **Not tested:** audio, a real phone, holding the on-screen pedals, upgrades, races over 1,000 m, 60 minutes, and motion effects, because Reduced motion was on.

## B. Previous finding verification

Of 19 bugs, 16 are fixed, 1 is partly fixed, 1 is not fixed and 1 was not tested. Of 14 UI findings, 12 are fixed, 1 is partly fixed and 1 was not tested.

### Bugs

| ID | Severity | Round 1 | Round 2 | Status | Remaining impact |
| --- | --- | --- | --- | --- | --- |
| BUG-01 | Critical | Braking flipped the Jeep and buried the bike’s wheel | Jeep 57 to 2 km/h in about 2 s, level. 68 applications, including 34 quick stabs, with no flip | FIXED | None seen. A few stops took 4 s, possibly downhill |
| BUG-02 | High | Garage always showed the Jeep | Preview matched for the four vehicles I checked by eye, and after both purchases | FIXED | None |
| BUG-03 | High | 683 coins for 19 s; dearest vehicle 360 | 109–196 coins for a failed 320 m contract; vehicles cost 1,800–4,500 | FIXED | See N-01 |
| BUG-04 | Medium | Wrecks praised as spectacular jumps | Two revivals, no stunt credit | FIXED | None |
| BUG-05 | Medium | Flow achievements stuck at 0 | Both show as unlocked | FIXED | None |
| BUG-06 | Medium | Best distance moved to the wrong vehicle | 1,681 m stays with Jeep, Countryside. The menu says “Best in this vehicle” | FIXED | See N-04 |
| BUG-07 | Medium | “None yet” despite records | Shows 835 m from free runs, while Records lists 1,681 m from the Career version of Endless. On one visit no best line was found | PARTIALLY FIXED | Mild confusion |
| BUG-08 | Medium | Lab ghosts crossed gravity settings | No ghost leaked between Light, Heavy and Standard on seed 777 | FIXED | None |
| BUG-09 | Medium | Festival opened on an old day | Opened on today every time. The original save state was not available | FIXED | Recheck with half-finished older days |
| BUG-10 | Medium | Low quality made the horizon glow | The pale band is still there at night in the Desert and at dusk in Countryside. Quality recovery cannot be seen now that diagnostics are hidden | NOT FIXED | Looks broken in otherwise good scenes |
| BUG-11 | Medium | Phone layout covered the vehicle and controls | Vehicle, pedals and messages are clear at both sizes | FIXED | A keyboard hint still shows in my desktop frame; check on a phone |
| BUG-12 | Medium | No “New best” on faster times | 14.4 to 14.3 s shows it | FIXED | None |
| BUG-13 | Medium | Flow rose while upside down | Falls after the roll, in both logged wrecks | FIXED | None |
| BUG-14 | Low | “NEW BEST” on failure | “Not this time”, plus what was missing | FIXED | None |
| BUG-15 | Low | Ice bridge hint contradicted its goal | The goal wording changed elsewhere, but I did not capture this hint | NOT TESTED | Unknown |
| BUG-16 | Low | Cup achievement late, coins unexplained | Awarded at once, with “It also paid 300 coins” | FIXED | None |
| BUG-17 | Low | Escape in photo mode resumed driving | Returns to pause | FIXED | None |
| BUG-18 | Low | Seed −5 silently became 1 | Refused with “Seed must be between 1 and 99999” | FIXED | None |
| BUG-19 | Low | A contract changed the selected vehicle | Dirt Bike stays selected after “Against All Odds” | FIXED | See N-03 |

### Evidence

BUG-01, braking. Round 1 on the left, Round 2 on the right.

![Before: Jeep on its roof after braking. After: Jeep level at 28 km/h while braking](images/image-00c8dddb989b7d8c.jpeg)

BUG-02, garage with the Ridge Dirt Bike selected. Round 1 on the left, Round 2 on the right.

![Before: a green Jeep shown for the Dirt Bike. After: a motorcycle with a rider](images/image-89567777696330c9.jpeg)

BUG-11, phone landscape frame. Round 1 on the left, Round 2 on the right.

![Before: hints and controls cover the vehicle. After: vehicle and pedals are clear](images/image-4b5dccaafa6e7aa3.jpeg)

BUG-10, still present: the pale blue band on the horizon at dusk.

![Countryside at dusk with a bright blue band of distant ground](images/image-5c01cc26f2313b8f.jpeg)

### UI/UX findings

| ID | Round 1 | Round 2 | Status |
| --- | --- | --- | --- |
| UX-01 | Diagnostics box on screen | Gone | FIXED |
| UX-02 | Boxy, look-alike vehicles | New models with distinct silhouettes, colours and a proper rider | FIXED |
| UX-03 | Huge contract cards, no “Done” mark | Two columns, objective icons, “Done” and “paid” | FIXED |
| UX-04 | No message when a goal was met | “Festival activity cleared” with Finish or Keep driving | FIXED |
| UX-05 | Phone display overlaps | Clear layout | FIXED |
| UX-06 | Practice did not explain failure | Other modes name the cause and give advice. I did not roll in Practice | NOT TESTED |
| UX-07 | Winner waited 21 s | Results within about 4 s, even with rivals far behind | FIXED |
| UX-08 | Cup win was one line of text | Trophy card, standings, rival line, and a cup in the garage | FIXED |
| UX-09 | Constant praise messages | Far fewer. “Nose high” and “Nose low” are useful | FIXED |
| UX-10 | Flat list of modes | Grouped as Race, Explore, and Create and train. Scroll memory not rechecked | PARTIALLY FIXED |
| UX-11 | Lab was a plain form | Live course outline, gravity slider, names, “Surprise me” | FIXED |
| UX-12 | 116 achievements in one list | “Almost there” shows three nearly finished goals | FIXED |
| UX-13 | Empty results panel | Medal gaps and a split graph against your best | FIXED |
| UX-14 | Camera shake and Reduced motion conflicted | Shake is disabled with an explanation | FIXED |

![UX-03: compact contract cards with icons](images/image-8529d9d6b2775234.jpeg)

![UX-11: Summit Lab with a live course outline and gravity slider](images/image-9e8013b76e1f9f6e.jpeg)

![UX-04: Festival activity cleared, with Finish and Keep driving](images/image-b23deec153e8ea9d.jpeg)

### Earlier failed or unavailable scenarios

| Item | Round 2 | Status |
| --- | --- | --- |
| Academy does not react | Lessons detect driving and braking, and move on | FIXED |
| Endless Adventure has no fuel pressure | Gas only ran dry at 1,260 m | FIXED |
| Lab gravity barely matters | 25.1, 23.6 and 23.1 s for Light, Standard and Heavy. A 2.0 s spread, up from 1.1 s | PARTIALLY FIXED |
| Motorcycle needs no balance | Rolls at the first big jump on gas only | FIXED |
| Route forks while driving | None seen | NOT FIXED |
| Boss, Elimination, Stunt Arena, Cargo Delivery, Treasure | Not in any menu I opened | NOT FIXED |
| Arcade power-ups | The Lab no longer mentions them | NOT APPLICABLE |
| On-screen pedals | One tap gave no movement; holding is beyond my tools | BLOCKED |

## C. New bug findings

None blocks play. N-01 and N-02 matter most, because they weaken the two systems that improved most.

### N-01 · Medium · Short solo replays pay more per minute than racing

- **Feature:** economy, Hill Challenge, Time Trial and contracts. Trail Jeep.
- **Steps:** finish or fail a 320 m contract, then repeat it. Compare with a 1,000 m race.
- **Expected:** racing and winning pay best.
- **Actual:** see the table. A failed Fuel Crisis paid 195 and then 196 coins.
- **Frequency:** every repeat tested.
- **Recommended improvement:** reduce pay on each same-day repeat, pay little for failed contracts, and raise Medium and Hard race prizes.

| Activity | Coins | Driving time | Coins per minute |
| --- | --- | --- | --- |
| Fuel Crisis, failed twice | 196 | 27 s | about 435 |
| Against All Odds, already paid | 128 | 23 s | about 335 |
| First Gate, repeated | 60 | 13 s | about 270 |
| Medium race, won | 257 | 66 s | about 235 |
| Easy race, won | 211 | 71 s | about 180 |
| Hard race, fourth | 131 | 68 s | about 115 |

### N-02 · Medium · Skill cannot improve the shortest timed courses

- **Feature:** Career courses of 180–200 m. Trail Jeep, no engine upgrade.
- **Steps:** drive Steady Clock with gas only, with abilities, then with a feathered throttle.
- **Expected:** better driving gets closer to Gold (13.8 s).
- **Actual:** 14.4 s gas only, 14.3 s with abilities, 14.9 and 15.1 s feathered. Rush never fills before the gate. Dune Gate and First Gate behaved the same way.
- **Frequency:** 3 of 3 courses.
- **Impact:** the first Career chapter teaches players to hold one key. Gold probably needs upgrades, and the game does not say so.
- **Recommended improvement:** start with Rush partly charged, add one braking corner or crest per course, or show “Gold needs Engine 2”.

### N-03 · Low · Quick Play replaces the vehicle you just chose

- **Steps:** buy and select the Ridge Dirt Bike, launch Quick Play (last set to the Jeep), return to a setup screen.
- **Expected:** the new bike stays selected.
- **Actual:** the Jeep is selected again.
- **Frequency:** 1 of 1.
- **Recommended improvement:** offer Quick Play with the current vehicle, or restore it afterwards.

### N-04 · Low · Results call another map’s record the best “here”

- **Steps:** set 1,681 m in Countryside, then finish the Desert goal hunt at 1,313 m.
- **Expected:** best for the Desert.
- **Actual:** “Best with this vehicle here” appears beside “Best 1681 m”, which is the Countryside record.
- **Frequency:** 1 of 1.
- **Recommended improvement:** name the map, or show both values.

### N-05 · Low · Wheelie does not lift the front wheel

- **Steps:** ride the Ridge Dirt Bike in Practice and press Q at about 60 km/h.
- **Expected:** a visible wheelie.
- **Actual:** the timer runs but both wheels stay down in two frames during the effect.
- **Frequency:** one use, so treat this as suspected.
- **Recommended improvement:** lift the wheel and let it clear logs or cracks.

![Wheelie timer at 1.3 s with both wheels on the ground](images/image-23a5a9576c3250d5.jpeg)

### Other observations

- **Perfect Driver** counted 0 clean landings in two attempts with different driving. It may only need gentler landings, but the game does not say what counts.
- **Achievements** reached 75 of 116 within an hour, which leaves little for later.
- **The cup result** is headed “PLACE 2”, with the trophy underneath. The cup should lead.

## D. Gameplay balancing assessment

Balance is the biggest improvement in this round. The clearest proof is one Medium ridge, same Jeep: fourth on gas only, first when driven with care.

### Casual versus skilled driving

| Test, Trail Jeep unless stated | Gas only | Skilled or timed abilities | Did skill pay? |
| --- | --- | --- | --- |
| Endless, Open Trail | 1,260 m, out of fuel, 1 of 9 goals, 346 coins | 1,681 m, 4 of 13 goals, 423 coins. An earlier try rolled at 527 m | Yes, 33% further, with real risk |
| Medium race, Countryside | 4th, 68.58 s, 99 coins | 1st, 65.57 s, 257 coins | Yes, decisively |
| Hard race, Volcanic | 4th, 68.24 s | 4th, 67.93 s. Rush alone: 68.11 s | Barely |
| Easy race, Jungle | 1st by 13 s, 70.56 s | 1st, 66.88 s with Rush | Easy stays friendly |
| Contracts | 2 of 9 | 4 of the 7 retried | Yes |
| Steady Clock, 200 m | 14.4 s | 14.3–15.1 s | No |
| Lab seed 777, Dirt Bike | Rolled at the first jump | 25.0 s, Silver | Yes |

![Medium race won in 65.57 s with three Rushes, on the ridge where gas only came fourth](images/image-7b9799f8bb112ff2.jpeg)

![Gas-only Endless run ending at 1,260 m when the tank ran dry](images/image-e8e61580ec5d703b.jpeg)

Different jobs now want different driving. Fragile Cargo and Mountain Rescue needed gentle speed. Giant Leap and Against All Odds needed full commitment and Rush.

### Braking and physics

| Vehicle | Typical stop | Flips |
| --- | --- | --- |
| Trail Jeep | 53–61 km/h in 1.1–2.1 s | 0 of 38 |
| Ridge Dirt Bike | 55–63 km/h in 1.3–1.8 s | 0 of 20 |
| Crag Hauler | 52–54 km/h in 2.0–3.7 s on Snow | 0 of 10 |

Braking is useful, predictable and heavier in the Hauler. I did not find it clearly faster than lifting off, so it is a safety tool more than a racing tool. The stock Jeep now cruises near 57 km/h, so the original 74 km/h test could not be repeated exactly.

### Difficulty and bot fairness

- **Easy** suits beginners. **Medium** is excellent. The step between them is steep: rivals finished in about 84 s and 67 s on different maps.
- **Hard** beat me by 4 s or more in a stock Jeep. Three Rushes put me about 50 m further on at mid-race than gas only, and all of it was lost by the finish. A player may read that as unfair. Show a recommended upgrade level.
- **Rivals make mistakes.** Blaze wrecked in the cup, and the finishing order changed from race to race.

### Economy and progression

- From 101 coins, I could afford the 1,800-coin Dirt Bike after about 12 minutes, including menu time.
- I earned about 8,270 coins in 47 minutes. At that rate, the eight remaining vehicles (25,500 coins) need roughly two and a half more hours.
- The choice between a 90–186 coin upgrade and saving for a vehicle is a real one.
- The Championship paid 937 coins for three races, including the 300-coin cup. Expedition stages pay only 50–110, which undersells the best-looking mode.

### Vehicles and fuel

Vehicles finally have personalities. On one Lab ridge, gas only, the Jeep took 23.6 s, the Hauler 25.8 s, and the bike rolled. Tank sizes differ too: 100, 118 and 78. Fuel matters in Endless and Fuel Crisis. In races it does not: the gauge never fell below about 294 of 309 in the samples.

![Crag Hauler racing its own ghost on Lab seed 777](images/image-614f6866bcb0a9a9.jpeg)

## E. Player experience assessment

A returning player who found Round 1 boring now has something to lose and something to learn. Events are observed; the feelings are inferred.

### Highs

- **Most exciting:** the cup. I wrecked in race one and still took second, because Blaze wrecked too. I won race two by 0.86 s, lost the final by 0.08 s, and took the cup by 2 points.
- **Most satisfying:** going from last to first on the same Medium ridge by changing how I drove.
- **Most memorable:** the trophy standing in the garage afterwards.
- **Best feedback:** “The tank ran dry. Lift off the gas downhill and pick up every red can.” It names the cause and the cure.
- **Encourages another race:** “Rematch · same ridge”, medal gaps such as “Silver, 0.5 s off”, and the split graph.

![Summit Cup won 22 points to 20 after losing the final race by 0.08 s](images/image-09f2aab184643401.jpeg)

### Lows

- **Most boring:** the first Career courses, where holding Gas is both easiest and fastest.
- **Most frustrating:** Hard in a stock Jeep, and Perfect Driver, which never explains what a clean landing is.
- **Little entertainment value:** the cargo score outside cargo jobs, and gravity, which still changes little.
- **Repetition:** Hill Challenge, Time Trial, Lab and most contracts still share one 320 m shape.

### Boredom check

| Issue | Since Round 1 | Why it still matters | Most affected | Next step |
| --- | --- | --- | --- | --- |
| One key for long periods | Much better | Persists on 180–200 m courses | New and competitive players | N-02 |
| Repetitive terrain | Slightly better | No forks or landmarks; Jungle is still pine trees | Explorers | Route forks, one landmark per map |
| Similar vehicles | Much better | Only three driven | Collectors | Make abilities visible |
| Meaningless rewards | Much better | Solo replays beat racing | Everyone | N-01 |
| Weak rivals | Better | Lines are good, but rivals do not change how they race you | Racers | Rivals that adapt |
| Missed goals cost nothing | Unchanged | “Missed. No penalty.” | Skilled players | Streak multiplier |

### Game feel

| Element | Round 2 |
| --- | --- |
| Acceleration and weight | Slower and heavier; the Hauler feels different from the Jeep |
| Braking | Smooth and controllable |
| Air control | Now essential: “Nose high” warns, and a brake tap saves the landing |
| Sense of speed | Still mild at 50–65 km/h |
| Rush | Decisive on Medium, of little net use on Hard, and risky over crests |
| Crash and recovery | Clear one-second revival, but no impact effect seen |
| Camera, engine and ambient sound | Not assessed: Reduced motion was on, and I cannot hear |

### Timeline

| Time | Finding |
| --- | --- |
| First 10 seconds | Stronger: the new Jeep model sells the game |
| First 30 seconds | One button to start |
| First minute | The Academy now responds to you |
| First 3 minutes | Still easy; little tension in Career |
| First 5 minutes | Running out of fuel teaches the first real lesson |
| First 15 minutes | First new vehicle; interest rises |
| First 30 minutes | Medium races and contracts hold interest |
| About 45 minutes | The cup is the peak. What comes next is less clear |
| First 60 minutes | Not tested |
| After a loss | A rival’s line and Rematch make another try appealing |
| After reopening | Coins, cup and vehicles kept |

## F. Comparative scorecard

The biggest gains are vehicle personality and progression, both up 4. These are AI-assisted judgements, not measured satisfaction.

| Category | Round 1 | Round 2 | Change | Evidence |
| --- | --- | --- | --- | --- |
| First impression | 7 | 8 | +1 | A real vehicle model on a clean menu |
| First-time player experience | 5 | 7 | +2 | Responsive Academy; failures explained |
| Visual quality | 5 | 7 | +2 | New vehicles; horizon glow remains |
| UI/UX | 6 | 8 | +2 | 12 of 14 findings fixed |
| Immediate enjoyment | 5 | 6 | +1 | Opening Career courses are still hold-to-win |
| Driving satisfaction | 4 | 6 | +2 | Usable brakes, air control and weight |
| Control responsiveness | 5 | 7 | +2 | Predictable braking on three vehicles |
| Sense of speed | 4 | 4 | 0 | Cruising is slower; effects were reduced |
| Gameplay excitement | 5 | 7 | +2 | Medium races and the cup |
| Gameplay variety | 4 | 6 | +2 | Contracts need different styles; some modes still missing |
| Curiosity and discovery | 3 | 4 | +1 | New trail goals, but no forks or secrets |
| Challenge and fairness | 4 | 7 | +3 | Gas only loses Medium; Hard is steep for a stock Jeep |
| Emotional engagement potential | 5 | 7 | +2 | Wrecks, comebacks and a cup scene |
| Vehicle personality | 3 | 7 | +4 | Jeep, bike and Hauler behave differently |
| Environment personality | 4 | 5 | +1 | Daylight Desert is strong; Jungle unchanged |
| Progression and rewards | 2 | 6 | +4 | Sensible prices; repeat pay too high |
| Originality | 4 | 5 | +1 | Coast and no-wheelspin goals are fresh |
| Replayability | 4 | 6 | +2 | Rematches, medal gaps, contracts |
| Desire to return | 4 | 6 | +2 | Next vehicle and daily Festival |
| Recommendation potential | 3 | 5 | +2 | A good cup story; no signature moment yet |
| Performance | 8 | 8 | 0 | Very steady, at about 32 FPS |
| Stability | 8 | 8 | 0 | No crash, freeze or game error |
| **Overall fun factor** | **4** | **6** | **+2** | Skill now matters in most modes |

### Measured performance

| Measure | Round 1 | Round 2 |
| --- | --- | --- |
| First paint | 232–344 ms | 332 ms |
| Page load, localhost | 255–413 ms | 503 ms |
| Median frame | 31.3 ms in most runs; 18.1 ms in one clean run | 31.3 ms |
| 99th percentile frame | 19.0 ms in the clean run | 31.8 ms |
| Frames over 34 ms | 0 of 3,893 in the clean run | 79 of 59,995, worst 94 ms |
| Page memory (JavaScript) | 78–90 MB | 105 MB at one reading |

The Round 2 sample covers about 30 minutes of menus and play, with my logging running. I do not know why this browser holds about 32 FPS. CPU, GPU and battery use were not measured. Console errors matched the browser-extension messages seen in Round 1.

## G. Top 10 remaining improvements

The first four are small and should land before V16 work begins. Complexity is my estimate without seeing the code.

| # | Current problem | Proposed improvement | Player benefit | Impact | Complexity | Priority | Release |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Solo replays out-earn racing | Lower repeat and failure pay; raise race prizes | The fun mode is the rewarding one | High | Low | P0 | V15 |
| 2 | Short Career courses ignore skill | Part-charged Rush, one real crest each, upgrade advice | Good habits from minute one | High | Medium | P0 | V15 |
| 3 | Horizon glows at dusk and night | Match distant ground to the sky on every quality level | Scenes look finished | Medium | Low | P1 | V15 |
| 4 | Hard is steep for a stock Jeep | Show a recommended upgrade level; check that Rush pays off | Losses feel fair | High | Low | P1 | V15 |
| 5 | Abilities are hard to see | Visible wheelie, climb grip and traction effects | Vehicles gain character | Medium | Medium | P1 | V16 |
| 6 | No decisions about where to go | Route forks with clear risk and reward | Discovery and replay | Very High | High | P1 | V16 |
| 7 | Missed goals cost nothing | A streak multiplier that a miss resets | Every sign matters | High | Low | P1 | V16 |
| 8 | Little to chase after the cup | Harder cups with rules, and rarer achievements | Reasons to return | High | Medium | P2 | V16 |
| 9 | Jungle looks like Countryside | Own trees, light and one landmark per map | Maps worth visiting | Medium | Medium | P2 | V16 |
| 10 | Expedition pays and plays modestly | Raise rewards; carry damage and fuel between stages | A real journey | High | Medium | P2 | V16 |

## H. V16 creative opportunities

Build on what already works: rivals, the cup, and nose control in the air. Start with the first two.

1. **Grudge Cup.** Each rival learns one habit from your last cup. Always Rush early, and Maverick blocks that crest with his own. You can read his plan before the race and change yours.
2. **Split Ridge.** One fork per race: a short cliff line that punishes a high nose, or a longer safe road with fuel. A rival takes the other side, and you see who rejoins first.
3. **One Tank, Three Peaks.** An Expedition where fuel, cargo and damage carry across all three stages. Coasting well on stage one buys a bold line on stage three.
4. **Second Chance Line.** After a wreck, a five-second window lets you win back lost places by landing the next jump clean. It turns the best accident of this round into a mechanic.
5. **Coach’s Ghost.** The ghost is your own best run, and it flashes where you braked or lifted better. Gold becomes a lesson, not a wall.
6. **Tow Home.** When the tank runs dry, tap the throttle to coast as far as you can to a depot marker. A dull ending becomes one last decision.
7. **Rule of the Day.** The Festival bends one rule for everyone: no Rush, ice everywhere, or the Hauler only. Cheap to run, and different tomorrow.

## I. Final acceptance verdict

**Overall verdict: READY WITH MINOR IMPROVEMENTS** (as a public beta)

**V15 acceptance: PROCEED TO V16**

| Area | Assessment |
| --- | --- |
| Functional quality | Good. 16 of 19 bugs fixed, no new serious defect |
| Vehicle physics | Good. Braking is trustworthy and the air needs attention |
| Gameplay balancing | Good on Medium and contracts; weak on the shortest courses; Hard needs guidance |
| Economy and progression | Much improved; repeat pay needs one more pass |
| UI/UX | Good on desktop; phone layout looks right but needs a real device |
| Performance | Steady at about 32 FPS on this machine |
| Stability | Good across about 47 minutes; longer play unproven |
| Player enjoyment | Above average, with real peaks |
| Replayability | Good for a few evenings, not yet for weeks |
| Public beta readiness | Ready after improvements 1 to 4 |
| Commercial release readiness | Not ready. It needs more content, audio review, real-phone tests and human playtests |

### Why proceed

The Round 1 blockers are gone. Brakes work, skill wins races, purchases take effort, and the garage tells the truth. The remaining defects are small, and the biggest gaps (route forks, missing modes, deeper rivals) are new content, which is V16 work.

### Conditions

- Fix N-01, N-02 and BUG-10 at the start of V16, and retest them.
- Check the original 35,306-coin save against the new prices. It could buy every vehicle at once.
- Before commercial release, watch at least five people play for 30 minutes without help, with sound, including on a phone.
