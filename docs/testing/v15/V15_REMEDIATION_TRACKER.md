# Summit Rush V15 — Remediation tracker

Sources: [`CHROME_QA_ROUND_1.md`](./CHROME_QA_ROUND_1.md), [`CHROME_QA_ROUND_2.md`](./CHROME_QA_ROUND_2.md), and [`CHROME_QA_ROUND_3.md`](./CHROME_QA_ROUND_3.md), all kept as received. Result: [`FINAL_ACCEPTANCE_REPORT.md`](./FINAL_ACCEPTANCE_REPORT.md). Causes and measurements: [`CODE_AUDIT_ROUND_1.md`](./CODE_AUDIT_ROUND_1.md).

Round 1 work is on GitHub `main` as `c949697`. The owner approved putting the Round 2 work, the mandatory features, and the play quality pass on `main` on 2027-01-02 (`5881b7d`). The owner approved the Round 3 work for `main` the same day.

**Status:** FIXED means changed and checked by the evidence named. PARTLY means some of it is open. **Evidence:** U is a unit or simulation test, B is a permanent browser test, P is a look at the running game by the developer. None of it is a human playtest.

**Issues:** #116 BUG-01 and driving. #117 BUG-03. #118 BUG-02. #119 BUG-04 to 09, 12, 13, 14, 16, 18, 19. #120 BUG-10, 11, 15, 17 and most UX rows. #121 UX-02, 03, 08. #81 the special modes and power-ups. #110 route forks. #118 is closed: Round 2 confirmed it. #122 N-03, N-05, and the findings of the last pass. Those issues are closed since the Round 2 work was released. #123 Round 3.

## Bugs

| ID | Severity | Kind | Root cause | Main files | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| BUG-01 | Critical | Defect | Brake force ignored wheel load and grip | `physics/vehicle.ts` | U `v15-braking`: 11 vehicles, stock and full upgrades, flat, 28% up and down, dry and loose. About 1,500 stops on real road, at most one rollover in 110 drives | FIXED |
| BUG-02 | High | Defect | The stage was dressed once, and its variable was not reactive | `App.svelte`, `vehicleThumbs.ts` | B `v15-remediation`, P | FIXED |
| BUG-03 | High | Balance | Every source paid too much, not only coins | `config.ts`, `economy.ts`, `rewards.ts` | U `v15-economy` | FIXED |
| BUG-04 | Medium | Defect | Lying on the roof counted as flying, and a revival kept the air time | `gameplay/run.ts`, `Game.ts` | U `v15-driving` | FIXED |
| BUG-05 | Medium | Defect | Peak Flow was never saved. Older runs cannot be credited, because the value does not exist | `economy.ts`, `schema.ts`, `achievements.ts` | U `v15-remediation` | FIXED |
| BUG-06 | Medium | Defect | The record was shown beside the selected vehicle | `progression/profile.ts`, `App.svelte` | U `v15-remediation`, P | FIXED |
| BUG-07 | Medium | Defect | Setup and Records looked records up in two ways | `progression/profile.ts` | U `v15-remediation` | PARTLY in Round 1. See Round 2 |
| BUG-08 | Medium | Defect | The Lab ghost key left out gravity, weather, and hazards | `Game.ts` | P: light, heavy, then light again on seed 777. Only the third run had a ghost | FIXED |
| BUG-09 | Medium | Defect | The last replayed day stayed in the save | `App.svelte` | B `v15-remediation` | FIXED |
| BUG-10 | Medium | Defect | The quality change reset the fog to daytime. Adaptive quality judged start-up frames | `worldView.ts`, `adaptive.ts` | U `v15-remediation` for adaptive quality, P: night Desert looks the same on Low and High | NOT FIXED in Round 1, although this row said so. See Round 2 |
| BUG-11 | Medium | Usability | Hints, notices, and pedals shared no layout | `app.css`, `App.svelte`, `camera.ts` | B `v15-remediation` at 375 by 667 and 667 by 375, P | FIXED |
| BUG-12 | Medium | Defect | Timed modes compared distance | `Game.ts` | P: 33.8 s, then 29.8 s, which shows New best | FIXED |
| BUG-13 | Medium | Defect | Same cause as BUG-04 | `flow.ts` | U `v15-driving` | FIXED |
| BUG-14 | Low | Defect | The headline ignored the activity | `App.svelte` | P | FIXED |
| BUG-15 | Low | Defect | Contradicting text | `events/director.ts` | Text read | FIXED |
| BUG-16 | Low | Defect | The cup was settled after achievements were checked | `App.svelte` | P: last race of a prepared series. The cup and its 300 coins show at the podium | FIXED |
| BUG-17 | Low | Defect | Escape always resumed | `App.svelte` | B `v15-remediation` | FIXED |
| BUG-18 | Low | Defect | The seed was clamped before it was checked | `uncharted/lab.ts` | U, B `v15-remediation` | FIXED |
| BUG-19 | Low | Defect | A borrowed vehicle was saved as the choice | `play/selection.ts`, `App.svelte` | U, B `v15-remediation` | FIXED |

## Round 2 and the final pass

| ID | Severity | Verified | Root cause | Main files | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| N-01 | Medium | Yes, in a model: a 24 s course paid 258 to 551 coins a minute, a won Medium race 231 | Every run of a known course paid in full, and a failed contract still paid its run | `economy.ts` `repeatPay`, `rewards.ts`, `Game.ts` | U, B | FIXED |
| N-02 | Medium | Yes: gas 12.92 s, skilled 12.72 s on 180 m | The course ends before the Rush meter can fill | `career.ts`, `rush.ts` | U, B | FIXED |
| N-03 | Low | Yes | Quick Play took the vehicle of the last run | `play/hub.ts`, `joy/state.ts` | U, B | FIXED |
| N-04 | Low | Yes | Endless results used the longest drive on any map | `Game.ts`, `App.svelte` | B | FIXED |
| N-05 | Low | Yes: front wheel up for 0% of the wheelie | The balance torque was about a tenth of what the front axle needs | `vehicle.ts`, `ability.ts` | U: above 80% | FIXED |
| BUG-07 | Medium | Yes | Setup left out a longer drive on a set course | `profile.ts`, `App.svelte` | U | FIXED |
| BUG-10 | Medium | Yes | The Round 1 line sat in the constructor, where it did nothing. Night haze also kept daylight in it | `worldView.ts`, `atmosphere.ts`, `backdrop.ts` | U, P in Desert and Countryside on High, Low, and High again | FIXED |
| BUG-15 | Low | Not a defect now: the card asks for no wheelspin above 23 km/h, and the warning asks for the same | | | U, P | VERIFIED |
| UX-06 | High | Practice names the cause and a remedy | | `App.svelte` | B | VERIFIED |
| UX-10 | Medium | Yes: only the mode list kept its place | One shared scroll value | `App.svelte` | B | FIXED |
| Key hints | Low | Yes | Touch was decided once, from the device | `App.svelte` | B | FIXED |
| Hard races | Medium | Yes: a blind Rush wrecked 6 of 16 races | Rush turned the nose up in the air | `rush.ts` | Model: blind Rush 1.2 s faster, skilled wins 14 of 16 on Hard, was 12 | FIXED |
| Gold and clean landing text | Low | Yes | Neither was explained | `App.svelte`, `run.ts`, `contracts.ts`, `race/config.ts` | P | FIXED |
| Achievement pace | Medium | Yes | Many targets were met by one run | `achievements.ts` | U: under half the list after a modelled first hour. All 116 ids kept | FIXED |
| NEW braking | High | Found here: suspension 4 and 5 took a stop from 2.0 to 4.45 s | A stiff damper moves the axle load every step, and the brake read that as a lifted rear | `vehicle.ts`, `config.ts` | U: 11 vehicles, 8 upgrade mixes, 3 grades, 2 surfaces | FIXED |
| NEW adaptive | Medium | Found here | On a screen capped near 32 FPS, quality fell to Low and stayed there | `adaptive.ts` | U | FIXED |
| 32 FPS | | Yes: a blank page shows 31.3 ms too | Remote Desktop display on the test computer | None | Measured in three browsers | NOT THE GAME |

## Round 3

Source: [`CHROME_QA_ROUND_3.md`](./CHROME_QA_ROUND_3.md), kept as received. Issue: #123. U is `v15-round3.test.ts`, B is `v15-round3.spec.ts`, P is scripted play on the production build.

| ID | Verified | Root cause | What changed | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| N-01 | Yes | A failed repeat kept half its pay and ended sooner, so it paid more per minute | A failed job pays a quarter after the first try, also when it went further than before. The first try pays in full | U: on every contract, no failed repeat pays as much as the cheapest finished one | FIXED |
| N-02 | Yes: an upgraded vehicle is simply faster than a fixed gold time | One gold time for every vehicle | Gold is scaled to the vehicle and its engine level, and needs a run without a hard landing. Silver and bronze stay the same for everybody, and a gold already won stays | U: 33 vehicle and upgrade mixes on nine courses. Gas held: gold in 0 of 297. Skilled: 278 | FIXED, 19 mixes noted below |
| R3-01 | Yes | One seed per environment | A new checked ridge after every settled race, the same one for all four racers. "New ridge" and "Rematch, same ridge" on the results | U, B | FIXED |
| R3-02 | Yes: about the same coins and time on every route | 40% on a few goals was all the ridge line gave | See [SPECIAL_MODES](./SPECIAL_MODES.md). The text says it is one road driven in three ways. It always was: there are no separate roads | U, B | FIXED |
| R3-03 | Yes | The order came from the course seed, which never changes in Arcade | A shuffled bag per round, seeded by the run: every item once per round, never twice in a row, box places unchanged | U | FIXED |
| R3-04 | Yes | The special modes and Bot Race never reported their bests | All modes report flips, clean landings, chains, Flow, and coins. Labels say "any mode" | U, B | FIXED |
| R3-05 | Yes: 335 coins shown, 320 paid | Road coins count half, distance is capped at 260, and a new best adds 60, but the card named none of it | One line per source and deduction. The lines add up to the pay. The pay itself did not change | U, B | FIXED |
| R3-06 | Yes | The ferry hint ran in every solo mode | Special modes show only their own panel | Read, P | FIXED |
| R3-07 | Yes | The spill looked at how fast the pedal moved, and short taps averaged out | Water follows the pull of the vehicle, and with a liquid load the gas follows the foot slowly | U, P: table in SPECIAL_MODES | FIXED |
| R3-08 | Yes | The badge was laid over the title | The badge has its own column | B: seven screen sizes from 1280 by 720 to 360 by 640 | FIXED |
| Speed | Yes | Little passed close to the camera, and the view hardly changed | See [PLAY_QUALITY](./PLAY_QUALITY.md) | U, P, measured picture change | CHANGED. Whether it feels fast needs people |

Found while playing the content Round 3 could not reach, and fixed:

- Elimination named the gap to the nearest rival as the gap to the last one, and could show it as negative.
- A delivery that ended with an empty tank advised slowing down before crests.
- A wreck showed its revival time twice.

Gold that none of the five simulated hands reached (19 of 297): mostly on Frozen Clock and the other clock course. In about half of them every simulated run had a hard landing, in the rest the best one was 0.1 to 0.5 s short. Whether a person can reach gold there is not known. Silver is always open.

## Interface

| ID | Severity | What changed | Evidence | Status |
| --- | --- | --- | --- | --- |
| UX-01 | High | Diagnostics need `?perf` | B | FIXED |
| UX-02 | High | New outlines, wheels, glass, and a jointed rider. Each vehicle now keeps its own paint | U `v15-models`, `v15-specials`, B `v15-remediation`, `v15-specials`, P | FIXED |
| UX-03 | High | Two-column cards, goal icon, Done stamp. The best result per contract is stored and shown | U `v15-specials`, P | FIXED |
| UX-04 | High | "Contract complete" at once, with Finish or Keep driving | P: Survivor at 1,500 m, then Finish | FIXED |
| UX-05 | High | One message slot, touch wording, vehicle framed above the pedals | B | FIXED |
| UX-06 | High | Every failed run names its cause. A failed contract shows what you had and what it needed | P. The "had and needed" line was added last and is covered by the type check only | FIXED |
| UX-07 | High | Podium about 0.8 s after the finish was noticed. The rest of the field is still driven for real, faster | P | FIXED |
| UX-08 | Medium | Cup ceremony with standings, a rival's line, and the trophy. Cups and boss trophies stand in the garage | P | FIXED |
| UX-09 | Medium | One callout at a time, routine praise left out | P | FIXED |
| UX-10 | Medium | Race, Explore, Create and train. Back keeps the scroll position | P | FIXED |
| UX-11 | Medium | Terrain strip, gravity slider, Surprise me, named courses | B for Surprise me, P | FIXED |
| UX-12 | Low | "Almost there" shows the three nearest goals | U, P | FIXED |
| UX-13 | Medium | Medal gaps and pace by quarter | U, P | FIXED |
| UX-14 | Low | Shake is off and locked with reduced motion, with a note | B | FIXED |

## Failed or unavailable scenarios

| ID | Result |
| --- | --- |
| T-02 Academy | FIXED. Lessons finish when the skill is shown. Two lessons needed jumps that practice roads lacked |
| T-03 Practice braking | FIXED with BUG-01 |
| T-04 Endless, no fuel pressure | FIXED. Simulated: a held throttle runs dry |
| T-05 Bike needs no balance | PARTLY. Crests, landings, and wheelspin now matter to bikes. How it feels needs people |
| T-14 Gravity | Works as built. See the audit |
| T-23 Gas taps | Incorrect observation |
| T-25 Forks | FIXED. Endless Adventure has a fork every 600 m, and the routes now differ on the road |
| T-26, T-27 | FIXED. Built in the final pass. See Mandatory features |

## Mandatory features

Rules and balance: [`SPECIAL_MODES.md`](./SPECIAL_MODES.md). U is `v15-specials.test.ts`, B is `v15-specials.spec.ts`, P is scripted play with screenshots that were looked at.

| Feature | Main files | Evidence | Status |
| --- | --- | --- | --- |
| Boss Race | `specials/bosses.ts` | U, B, P: Drover beaten | BUILT |
| Elimination Race | `specials/elimination.ts` | U, B, P | BUILT |
| Stunt Arena | `specials/stunt.ts` | U, B, P | BUILT |
| Cargo Delivery | `specials/cargo.ts` | U, B, P | BUILT |
| Treasure Expedition | `specials/treasure.ts` | U, B, P | BUILT |
| Arcade Run and power-ups | `specials/arcade.ts`, `powerups.ts` | U, B, P | BUILT |
| Route forks | `uncharted/routes.ts` | U, B, P | BUILT |

Found and fixed while testing them: bosses too hard at the start, the same item twice in a row, a landing that scored before it was safe, full coins for leaving an elimination race early, and modes that paid more per minute than a won Hard race.

## Play quality

Closer races, rival lines, bigger Endless jumps, reachable goals, and stronger feedback. Evidence: `v15-joy.test.ts`, simulated drives, and scripted play on desktop and phone sizes. See [`PLAY_QUALITY.md`](./PLAY_QUALITY.md). Status: BUILT, enjoyment not judged by people.

## Open

1. Playback of highlights after a race: P2, documented deferral.
2. Real phone, gamepad, and 60 Hz panel: #12.
3. 32 FPS: explained by the screen of the test computer. Measured again in the [final report](./FINAL_ACCEPTANCE_REPORT.md).
4. T-05: how the bikes feel needs people.
5. Five human playtests, which Round 2 asks for before a commercial release.
