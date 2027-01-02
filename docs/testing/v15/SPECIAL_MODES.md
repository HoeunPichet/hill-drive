# V15 special modes, route forks, and power-ups

Rules live in `src/game/specials/`, forks in `src/game/uncharted/routes.ts`. The run loop in `Game.ts` knows one interface for the solo modes (`SoloRules`) and two small hooks for the race modes. Every mode has its own result card, its own records under `uncharted.specials` in the save, and no influence on normal course records, ghosts, or Bot Race statistics.

| Mode | Goal and rules | End | Pays | Record |
| --- | --- | --- | --- | --- |
| Boss Race | Five duels over 1,000 to 1,300 m. Three gates: first through takes Rush. The boss drives the player's vehicle with the player's upgrades. One course rule per boss, for both sides | First at the finish | 380 to 760 coins, one paint, one trophy. Rematch 45%, 60 for each new star | Wins, losses, best time, stars |
| Elimination Race | Four racers. Whoever is last goes out after 24, 18, and 15 s. Ties: more revivals goes out, then the rival. A racer being revived keeps its distance | One racer left, or the finish line at 2,000 m | 180, 250, or 330 for a win, a share for places, 20 more per win in a row up to 3. Nothing under 150 m or for leaving | Runs, wins, streak |
| Stunt Arena | 75 s. Flips, big air, and wheelies count after 0.6 s back on the wheels. Painted zones and perfect landings add points. The same trick again pays 70, 50, 35, then 25% | The clock. A jump in the air still counts | 110, 190, or 300 for a medal, 45% on repeats | Best score, medal |
| Cargo Delivery | Six jobs, four loads. Crates take knocks, glass breaks on hard landings, water spills when the pull of the vehicle changes quickly, stone is heavy with a short tank. A wreck costs 30% | The gate, an empty tank, or no load left | Grades S, A, B, C pay 130, 100, 70, 40%. 45% on repeats | Grade, load, time |
| Treasure Expedition | Five relics on each of five ridges. The detector says how close, not which way. Three are dug up at a standstill, two hang over a ramp | The gate or an empty tank. Relics stay found either way | 60 a relic, half without the gate, 250 for a set. Afterwards supply boxes in new places | Relics, trips |
| Arcade Run | 32 s on the clock and a checkpoint every 200 m that gives less each time. Six items | The clock or the tank | Up to 260, and 60 for a new best | Best distance per ridge |

**Ridges and items.** Elimination draws a new ridge after every race, checked like a Bot Race course, and offers a rematch on the same one. Arcade keeps its course, so distances compare, and shuffles the items anew each run: every kind once per round, never twice in a row.

**Power-ups.** Nitro, Magnet, Shield, Repair, Double coins, Time warp. One slot. The same item again restarts its clock and never stacks. 0.8 s between two uses. Clocks run in game time, so a pause stops them. A wreck ends Nitro and spends the Shield. Double coins adds at most 40 coins a run. Nothing moves a vehicle or skips a collision. They exist only in Arcade Run, Elimination Race (Nitro, Shield, Repair, the same rules for rivals), and Lab courses with the switch on.

**Route forks.** Endless Adventure has a fork at 300 m and every 600 m after it. The choice opens 75 m before and does not stop the run: keys 1 to 3, the directional pad, or a tap. No answer takes the marked trail. An Expedition stage has one fork at 168 m that pauses.

| Route | Risk | On the road |
| --- | --- | --- |
| Marked trail | Low | Logs and rocks cleared, one fuel can |
| Ridge line | High | Up to two launch ramps with coin arcs, 12% less grip, no fuel can. Every coin counts double, goals pay 40% more, and a stretch without a hard landing adds 15 |
| Overlook | Medium | Three caches of 15 coins that open below 20 km/h |

There is one road. A choice changes what stands on the next 220 m and how it pays, not where the road goes.

Measured on 30 Endless courses, first two forks, stock Trail Jeep:

| Route | Driver | Coins | Time | Runs that ended on it |
| --- | --- | --- | --- | --- |
| Marked | Gas held | 47 | 15.4 s | 2 of 58 |
| Marked | Skilled | 58 | 14.3 s | 0 of 60 |
| Ridge | Gas held | 96, and 15 more in 9 of 28 | 15.4 s | 27 of 55, mostly with an empty tank |
| Ridge | Skilled | 122, and 15 more in 35 of 60 | 14.7 s | 0 of 60 |
| Overlook | Careful | 76 | 22.9 s | 0 of 60 |

**Water.** Dry well, stock Trail Jeep, load that arrives:

| Driving | Load | Time | Grade |
| --- | --- | --- | --- |
| Gas held | 86% | 42 s | A |
| Gas tapped 4 to 8 times a second | 84 to 86% | similar | A |
| Gas off before downhills | 90 to 95% | 42 to 46 s | S |

## Balance, from simulated drivers in the stock Trail Jeep

| Boss | Boss | Good driver | Full gas |
| --- | --- | --- | --- |
| Drover | 73.3 s | 63.9 s | 66.0 s |
| Mirage | 72.1 s | 69.7 s | 72.8 s |
| Glacier | 75.4 s | 73.4 s | 76.8 s |
| Thorn | 79.1 s | 77.2 s | 80.0 s |
| Cinder | 88.0 s | 86.1 s | 94.2 s |

- Elimination, 57 s: full gas is ahead of an Easy rival and behind a Hard one.
- Every cargo job reaches grade B or better in the stock Jeep.
- All five treasure ridges and ten risky routes can be crossed in the stock Jeep.
- No repeated mode pays more per minute than winning a Hard Bot Race (unit test).

These are models. No person has judged whether any mode is fun.
