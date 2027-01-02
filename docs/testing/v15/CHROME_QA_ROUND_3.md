# Summit Rush V15 — Independent Browser QA & Player Experience Report — Round 3

Jan 2, 2027

## A. Executive summary

**Verdict: ACCEPT V15 WITH DOCUMENTED MINOR ISSUES.** All seven new features exist, run from start to finish and pay out. Eight of the ten rechecked findings are fixed and two are partly fixed. I found no crash, freeze or lost progress in about 50 driving starts over roughly 53 minutes.

The weakest of the seven is route forks. The choice is real and its rewards work, but all options appear to run along the same road for nearly the same pay. Accept it as a working feature, not as a finished one.

| Question | Answer |
| --- | --- |
| 1. Are all seven features genuinely implemented and playable? | Yes. Six are strong. Route forks work but are shallow. |
| 2. Are the remaining Round 1 and 2 defects resolved? | Mostly. N-01 (solo pay) and N-02 (short courses) are only partly fixed. |
| 3. Are the new features distinctive and enjoyable? | Yes. Boss Race, Elimination Race and Treasure Expedition each ask for a different kind of play. |
| 4. Does the game reward skill, strategy, exploration and mastery? | Mostly. Boss races, a stock-vehicle contract and treasure digging do. The 180–200 m Career courses still do not for an upgraded vehicle. |
| 5. Is it significantly more enjoyable than before? | Yes. My overall fun score goes from 4 to 6 to 7. |
| 6. Are there compelling reasons to continue? | Yes. Four unbeaten bosses, 20 relics, three cargo jobs, five gold stunt medals and seven vehicles remained open. |
| 7. Is V15 ready for acceptance and V16? | Yes, with the three small fixes in section G scheduled first. |

## B. Previous finding verification

Eight of ten are fixed. No remediation report was supplied, so every status rests on what I saw in the game.

| ID | Round 2 | Round 3 | Status | Evidence |
| --- | --- | --- | --- | --- |
| N-01 | Failed or repeated solo runs out-earned races (up to about 435 coins/min) | Repeats with no improvement now pay half, and the results screen explains why | PARTIALLY FIXED | Repeat contract: 167 coins fell to 83. On Against All Odds, a failed repeat paid 94 coins but finishing it paid 76. |
| N-02 | Skill did not matter on 180–200 m Career courses | Rush starts 70% charged and now helps, but gas only still takes Gold in the upgraded Trail Jeep | PARTIALLY FIXED | Table below |
| N-03 | Quick Play overwrote the chosen vehicle | The garage choice carries through | FIXED | Chose Ridge Rally; Quick Play raced the Ridge Rally |
| N-04 | Results labelled another map’s distance “best here” | Both values are named | FIXED | “Best in Snow Highlands with the Trail Jeep 1453 m · longest drive anywhere 1681 m” |
| N-05 | Wheelie did not lift the bike | The front wheel rises clearly | FIXED | Screenshot below |
| BUG-07 | “Your best” disagreed with Records | The two records are explained | FIXED | “835 m · 1681 m on a set course” |
| BUG-10 | Glowing horizon at dusk and night | The horizon blends into the haze | FIXED | Countryside dusk and Desert night both checked |
| BUG-15 | Ice bridge said both “stay above 60” and “brake early” | “No wheelspin, stay above 25 km/h” and “Keep the speed and ease off if the wheels spin” | FIXED | Snow Highlands, Endless |
| UX-06 | Practice rollover gave no cause | The cause and the correction are shown | FIXED | “The vehicle rolled onto its roof. Ease off before a crest…” |
| UX-10 | Mode list lost its scroll position on Back | The position is kept exactly | FIXED | 821 px before and after |

![Ridge Dirt Bike standing nearly upright on its rear wheel during a wheelie](images/image-8f018bcd7a64675f.jpeg)

![Desert at night with the horizon blending into the haze](images/image-b7278be2155598d4.jpeg)

![Endless results naming the local best and the longest drive separately](images/image-f2b1efee3cf34fcc.jpeg)

### Gas only against a timed Rush

All rows use the Trail Jeep, one run per entry unless noted. Timing Rush now helps by 0.1–0.9 s, but it does not change the medal on the short Career courses.

| Course | Gas only | With Rush | Gold |
| --- | --- | --- | --- |
| First Gate, 180 m | 11.8 s, Gold | 11.4 s, Gold | 12.8 s |
| Steady Clock, 200 m | 12.5 s, Gold | 12.4 s, Gold | 13.8 s |
| Dune Gate, 180 m | 12.7 s, Gold | 11.8 s, Gold | 12.7 s |
| Fuel Crisis, 320 m | 22.6 s, Silver | 22.4–23.9 s, Gold in 3 of 4 runs | 22.5 s |
| Against All Odds, 320 m, no upgrades | Rolled at 293 m, failed | 23.2 s, passed | 22.5 s |

The last row is the good news: without upgrades, holding gas failed, while lifting plus one Rush passed.

### Physics

Braking hard from 74–77 km/h stopped the vehicle in 1.5–2.6 s over 16–20 m with no flip. That covers the upgraded Trail Jeep, the Ridge Dirt Bike and the newly bought Ridge Rally. The Crag Hauler was not tested at that speed.

### Economy

| Activity | Coins | Time | Coins/min |
| --- | --- | --- | --- |
| Drover boss, first win | 560 | 60 s | 563 |
| Cargo, first grade S | 260 | 37 s | 422 |
| Treasure, first full set | 620 | about 120 s | 310 |
| Endless, new best of 1,453 m | 434 | about 100 s | 260 |
| Failed repeat contract | 94 | 22 s | 260 |
| Repeat contract, no improvement | 83 | 22.5 s | 221 |
| Elimination, Easy win | 180 | 57 s | 189 |
| Arcade Run, 2,325 m | 320 | 160 s | 120 |
| Bot Race, Hard, 2,000 m, 4th | 281 | 146 s | 116 |
| Bot Race, Medium, 1,000 m, 4th | 133 | 73 s | 110 |

First-time achievements now pay best, which is right. A failed repeat still out-earning an Elimination win is not. I won no standard Bot Race this round, so its winning rate is unmeasured.

## C. New feature acceptance matrix

All seven features are available and complete a full cycle. Two are accepted with a defect to fix, and route forks are accepted with a reservation. No feature showed a performance problem.

| Feature | Works correctly | Complete | UI/UX | Enjoyment | Remaining defects | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Boss Race | Yes | Five bosses in a chain; two raced | Excellent | Excellent | None found | ACCEPTED |
| Elimination Race | Yes | Three difficulties; Hard not run | Excellent | Excellent | R3-01 | ACCEPTED, fix text or courses |
| Stunt Arena | Yes | Five parks; one played | Good | Good | R3-04 | ACCEPTED |
| Cargo Delivery | Yes | Six jobs; three played | Good | Very good | R3-07 | ACCEPTED |
| Treasure Expedition | Yes | 25 relics; one map cleared | Very good | Very good | R3-06 | ACCEPTED |
| Route forks | Choice and rewards work | Endless only, as far as I saw | Good | Weak | R3-02 | ACCEPTED WITH RESERVATION |
| Arcade power-ups | Yes | All six items | Very good | Good | R3-03, R3-05 | ACCEPTED, fix item order |

### Scores

Scores are my judgement from 0 to 10.

| Feature | Enjoyment potential | Originality | Depth | Challenge and fairness | UI/UX | Replayability | Overall |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Boss Race | 9 | 7 | 8 | 8 | 9 | 8 | 8 |
| Elimination Race | 9 | 6 | 7 | 8 | 8 | 6 | 8 |
| Treasure Expedition | 8 | 8 | 6 | 7 | 8 | 6 | 8 |
| Cargo Delivery | 8 | 6 | 7 | 7 | 8 | 7 | 7 |
| Stunt Arena | 7 | 5 | 7 | 7 | 8 | 7 | 7 |
| Arcade power-ups | 7 | 4 | 5 | 7 | 8 | 6 | 7 |
| Route forks | 5 | 5 | 3 | 5 | 7 | 4 | 5 |

### Boss Race

This is the best addition. The boss drives your vehicle with your upgrades, so a win comes from driving.

I raced Drover six times on the same course. Gas only lost at 63.35 s, reckless Rush lost at 68.34 s with two wrecks, and over-careful driving lost at 64.08 s. Timing Rush and lifting for one crest at about 520 m won at 59.68 s with all three gates.

Mirage, the second boss, felt clearly harder. It led by 9.5 s at mid-course and beat me to all three gates. Glacier, Thorn and Cinder stay locked until you beat the one before, so I did not race them.

![Drover Beaten results screen with three stars](images/image-81124e6f0b131c4d.jpeg)

### Elimination Race

A 24-second clock that removes last place creates immediate pressure. On Medium, gas only was cut first. Using Rush and items reached second, and lost the final cut by about 5 m. On Easy I won.

![Last One Standing results screen](images/image-158e022fd580402a.jpeg)

### Stunt Arena

Backflips score only after a landing, and wrecks lose the combo, so points cannot be faked. Holding gas still earned Bronze with 4,897 points, three flips and four wrecks. My own timed script scored less (3,980), so I could not show that skill wins here.

### Cargo Delivery

Glass, water and crates behave differently. Glass arrived at 78% when I held gas and 87% when I drove gently. Deliberate abuse lost the load and paid 26 coins. The opening crate job is too easy: gas only earned grade S.

![Trail Jeep carrying seed crates on its roof](images/image-8ace3199bbec0730.jpeg)

### Treasure Expedition

This is the most distinctive mode. A detector guides you to stop and dig, or to jump for relics in the air. I cleared all five Countryside relics in about two minutes. A second trip became a supply run worth 88 coins, with no duplicate relics.

![Treasure set complete screen showing five relics](images/image-05fe848fc3729d66.jpeg)

### Route forks

The prompt appears about 75 m ahead with three clear choices, and it picks the marked trail if you do nothing.

- **Marked trail:** 42 coins and 18.5 s from 300 m to 600 m.
- **Ridge line:** 47 coins and 18.6 s, with looser grip.
- **Overlook:** three caches that open below 20 km/h. I opened two at 9 coins each.

Ridge line and Overlook showed the same surface at all 27 points I compared. The view looked the same too. I saw no separate shortcut or hidden road. A 2,000 m Hard race offered no fork, so bots never had to choose.

![Fork prompt offering Marked trail, Ridge line and Overlook](images/image-488793e900f20cec.jpeg)

### Arcade power-ups

Shield, Magnet, Nitro, Time warp, Double coins and Repair all collected, activated and showed a timer. I collected 23 items in one 2,325 m run. The order never changed, which removes the surprise.

![Arcade Run results screen](images/image-4bbc29e68ce58f55.jpeg)

## D. New bug findings

I found eight new issues. None is Critical or High, and none blocks play. Course seeds are not shown in these modes, so I name the map instead.

| ID | Severity | Type | Feature | Finding |
| --- | --- | --- | --- | --- |
| R3-01 | Medium | Confirmed | Elimination Race | “A new ridge every time” is not true |
| R3-02 | Medium | Confirmed, design | Route forks | The routes share one road and pay almost the same |
| R3-03 | Medium | Confirmed, design | Arcade Run | Items arrive in a fixed order |
| R3-04 | Low | Confirmed | Records | Stunt flips and race landings are not counted |
| R3-05 | Low | Suspected | Arcade Run | Coin totals do not add up on screen |
| R3-06 | Low | Confirmed | Treasure Expedition | An unrelated ferry hint covers the view |
| R3-07 | Low | Design | Cargo Delivery | Water rewards rapid key tapping |
| R3-08 | Low | Confirmed | Route forks | The key badge overlaps the text |

### R3-01 · Elimination repeats the same ridge

- **Steps:** Run Elimination Race in the Desert three times.
- **Expected:** A different course each time, as the screen promises.
- **Actual:** Sandstorm at 190 m, big jump at 320 m, power climb at 450 m and speed trap at 710 m in every race.
- **Frequency:** 3 of 3, Trail Jeep, two on Medium and one on Easy.
- **Impact:** Players can memorise the course, and the promise reads as broken.
- **Improvement:** Pick a new course per race and keep “Rematch, same ridge” as an option.

### R3-02 · Fork options are not separate routes

- **Steps:** Endless Adventure, Countryside, Trail Jeep. Reach 300 m, choose each option in turn and compare to 600 m.
- **Expected:** A visibly different road, or a clear trade between risk and reward.
- **Actual:** The same surfaces at the same distances, and 47 coins against 42.
- **Frequency:** Every fork run on this ridge. I did not test forks on other maps.
- **Impact:** “High risk” earns about five extra coins, so the choice soon stops mattering.
- **Improvement:** Give each option its own slope or jumps, and make the risky one pay at least double.

### R3-03 · Arcade items follow a fixed order

- **Steps:** Arcade Run, Countryside, Trail Jeep. Collect every item.
- **Expected:** Some variety.
- **Actual:** Shield, Magnet, Nitro, Time warp, Double coins, Repair, repeated for about four cycles.
- **Frequency:** One long run of 23 items.
- **Improvement:** Shuffle each group of six.

### R3-04 · Records miss results from some modes

- **Steps:** Land three flips in Stunt Arena and nine clean landings in a Bot Race, then open Records.
- **Expected:** At least 3 flips and 9 clean landings.
- **Actual:** “Most flips in a run 0” and “Most clean landings in a run 6”.
- **Frequency:** Checked twice, Ridge Dirt Bike in Meadow Park and Trail Jeep in races.
- **Impact:** A stunt player’s best moments disappear.
- **Improvement:** Count these modes, or label which modes the record covers.

### R3-05 to R3-08

- **R3-05:** An Arcade result showed “Coins on the road 335” but “Earned 320”, with no explanation. Seen once. Add a breakdown line.
- **R3-06:** “Moving ferry ahead” appeared during a treasure trip in the Countryside. Hide driving hints that do not apply to the mode.
- **R3-07:** Holding gas at launch left 82% of the water. Rapid on-and-off tapping left about 90%. A gentler key ramp would reward smooth driving instead. I ran this with simulated keys.
- **R3-08:** The number 2 badge touches the word “richer”. It is visible at 1216×701 and at 667×375.

![Fork prompt at phone size with the key badge over the text](images/image-8764eb4adca440e5.jpeg)

## E. Player experience

The new modes give the game what it lacked: reasons to drive differently. This is my reading of the design from play. I am an AI tester, so I report no human feelings or retention figures.

| Question | Answer |
| --- | --- |
| Most enjoyable | Beating Drover after learning one crest |
| Most exciting | The last seconds before an Elimination cut |
| Most satisfying | Completing the five-relic Countryside set |
| Most memorable | Stopping to dig when the detector says “Right here” |
| Most boring | Long stretches of Endless between events while holding gas |
| Most frustrating | Leading Drover at 500 m, then wrecking on the crest at about 520 m |
| Strongest mode | Boss Race |
| Weakest mode | Route forks among the new features; short Career courses overall |

### Reasons to continue

- Four bosses remain, each with its own rule, such as thin air or whiteout.
- The relic totem shows four more sets to find.
- Losses give a specific tip, so the next attempt has a purpose.

### Reasons to stop

- Once a vehicle is upgraded, holding gas is enough for short courses and about 1,000 m of Practice.
- Speed still looks mild. Top readings stayed near 77 km/h.
- Elimination and Arcade lose surprise once the player sees the repeats.

### Timeline

Times are approximate session minutes, including menus and repeated tests.

| Minutes | What happened | Likely effect |
| --- | --- | --- |
| 0–10 | Five Drover losses, then a win | Strong: failure teaches |
| 10–15 | Three Elimination races | Strong: tension in under a minute |
| 15–18 | Stunt Arena | Good: risk of losing a combo |
| 18–22 | Three cargo jobs | Good: slower, careful driving |
| 22–24 | First relic set | Peak of discovery |
| 24–27 | Arcade Run | Good at first, then predictable |
| 27–32 | Endless forks and a 2,000 m race | Dips: little changes between routes |
| 32–53 | Rechecks, short courses, Mirage | Mirage restores the challenge |

## F. Comparative scorecard

Overall fun rises to 7 from 6, led by variety and the desire to return. Scores are my judgement from 0 to 10.

| Measure | R1 | R2 | R3 | Evidence for Round 3 |
| --- | --- | --- | --- | --- |
| First impression | 7 | 8 | 8 | Menu unchanged and clear |
| First-time experience | 5 | 7 | 7 | Carried over; I did not use a new save |
| Visual quality | 5 | 7 | 7 | Night and dusk now look right |
| UI/UX | 6 | 8 | 8 | Clearer results and saved scroll; small overlaps remain |
| Immediate enjoyment | 5 | 6 | 7 | Elimination creates tension within 24 s |
| Driving satisfaction | 4 | 6 | 7 | Lifting for one crest turned a loss into a win |
| Control responsiveness | 5 | 7 | 7 | Safe braking on three vehicles |
| Sense of speed | 4 | 4 | 4 | No visible change |
| Excitement | 5 | 7 | 8 | Boss gates and elimination cuts |
| Variety | 4 | 6 | 8 | Seven new kinds of play |
| Curiosity | 3 | 4 | 6 | Relic hunting; forks add little |
| Challenge and fairness | 4 | 7 | 7 | Bosses are fair; short courses are still easy |
| Emotional engagement | 5 | 7 | 7 | Boss quotes and cargo characters |
| Vehicle personality | 3 | 7 | 7 | Wheelie now works |
| Environment personality | 4 | 5 | 6 | Each boss adds a local rule |
| Progression | 2 | 6 | 7 | Boss chain, relics and job chain |
| Originality | 4 | 5 | 6 | Detector digging stands out |
| Replayability | 4 | 6 | 7 | Stars, medals and sets to finish |
| Desire to return | 4 | 6 | 7 | Clear unfinished goals |
| Recommendation | 3 | 5 | 7 | Now has modes worth describing to a friend |
| Performance | 8 | 8 | 8 | See below |
| Stability | 8 | 8 | 9 | No crash, freeze or lost progress |
| **Overall fun** | **4** | **6** | **7** |  |

### Performance

Frame times match Round 2, with no slowdown in the 2,000 m race or the 2,325 m Arcade Run.

| Measure | Round 2 | Round 3 |
| --- | --- | --- |
| Median frame | 31.3 ms | 31.3 ms (about 32 frames/s) |
| 99th percentile | Not recorded | 31.8 ms |
| Frames over 34 ms | 79 of 59,995 | 72 of 90,000 |
| Frames over 100 ms | Not recorded | 18, longest 1,032 ms |
| Memory used by the page | 105 MB | 99 MB |
| Page load | 503 ms | 520 ms |

I did not match the 18 long frames to events, so their cause is unknown. Console errors came only from a browser extension message channel, as in Round 2.

## G. Top 10 improvements

Three small fixes should close V15. The other seven can wait for V16.

### Mandatory for V15

1. **Make Elimination courses vary, or remove the promise (R3-01).** The screen currently states something untrue.
2. **Lower the pay for failed repeat runs (N-01).** Failing should never pay more than finishing the same contract.
3. **Make fork rewards match their risk (R3-02).** Doubling Ridge line and cache pay is enough for V15.

### Optional for V16

4. Build separate roads for forks, with one real shortcut and one hidden path.
5. Scale Career Gold times to the vehicle, or require stock vehicles, so gas only cannot win Gold (N-02).
6. Shuffle Arcade items (R3-03).
7. Count stunts and race landings in Records (R3-04).
8. Strengthen the sense of speed with camera movement, dust, wind and roadside detail.
9. Make the first cargo job need some care to reach grade S.
10. Tidy the ferry hint, fork badge, Arcade coin total and water launch (R3-05 to R3-08).

## H. V16 ideas

Each idea extends something that already works in V15.

1. **The Living Ridge.** Your wheels leave ruts that stay between runs. Good lines get faster, and careless ones turn to mud.
2. **Rope Team.** Two vehicles are tied together. You drive one and a boss you have beaten drives the other, so you win by matching pace.
3. **Avalanche Clock.** A slide follows you up the mountain. Forks become real decisions, because a shortcut buys seconds and risks a wreck.
4. **Relic Workshop.** Relics become parts with odd effects. The Shepherd bell might warn of hidden crests.
5. **Ghost Letters.** Leave a short coded note at any spot on a shared course seed. Friends see it as a roadside sign.
6. **Night Shift.** Deliver cargo with failing headlights. Coasting recharges the lamp, so speed and sight compete.
7. **Keeper’s Seat.** After beating all five bosses, you design three gates and a rule. Other players then race your ghost as the boss.

## I. Final verdict

**ACCEPT V15 WITH DOCUMENTED MINOR ISSUES.** The mandatory features are present and playable, and the remaining defects are Medium or Low. Start V16 once the three V15 fixes in section G are scheduled.

| Release | Readiness |
| --- | --- |
| Public beta | Ready. Real players should now judge fun, difficulty and sound. |
| Commercial release | Not ready. It needs testing with people, real phones and audio, a stronger sense of speed, and deeper forks. |

### Not tested

- The bosses Glacier, Thorn and Cinder, and a win against Mirage.
- Hard Elimination, four stunt parks, three cargo jobs, and relics on four maps.
- Forks on maps other than Countryside.
- Seven locked vehicles, and hard braking in the Crag Hauler.
- Full replays of Festival, Expedition and Championship. I only opened their screens this round. Summit Lab, Vehicle Mastery and the academy were only seen in the menu.
- A Shield absorbing a wreck, and pausing with an item active.
- Sound, real touch input, other browsers and a brand-new save.

### Limits of this test

- I drove with simulated key events timed by scripts, not by hand. Two keys at once worked, but human reaction and feel are not measured.
- Most comparisons are single runs, so small time gaps are indicative only.
- Phone layouts were checked in 375×625 and 667×375 frames on a desktop. All six mode screens fit without sideways scrolling.
- I did not check whether reduced motion was on, so I make no claim about camera or film effects.
- I did not inspect or change source code, repository files or GitHub Issues. Any cause suggested here is a hypothesis.

### Changes to your save

Nothing was reset or deleted. Normal play took coins from 226 to 3,293 after I bought the Ridge Rally for 3,000 in-game coins. Play also unlocked Drover’s paint, the relic totem, several achievements and new personal bests. The Ridge Rally is now owned, and the last selected vehicle is the Trail Jeep.
