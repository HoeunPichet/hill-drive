# Summit Rush — Evolution Progress V16

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification. Passing tests is not proof that the game is fun.

Specification: [`GAME_EVOLUTION_PLAN_V16.md`](./GAME_EVOLUTION_PLAN_V16.md). Evidence and limits: [`V16_EVIDENCE.md`](../testing/v16/V16_EVIDENCE.md). Guide for testers: [`PLAYTEST_GUIDE.md`](../testing/v16/PLAYTEST_GUIDE.md).

GitHub tracking: milestone `V16 Project Legends`. Epic `#124`. Work `#125` to `#128`. Dynamic racing `#130`. Audit and playtest gate `#129`. Issue `#12` stays open until physical device, gamepad, and 60 Hz checks are actually run.

**V16 is not accepted.** It is built and checked on one computer. No person has playtested it.

VERIFIED below means: covered by an automated test and seen working in a real browser on the development computer.

## V15 baseline — VERIFIED

| Check | Result on `0c7523e` |
| --- | --- |
| Types | 0 errors |
| Unit tests | 395 of 395 pass |
| Build | Passes |
| Browser tests | 67 of 67 pass |

Open from V15 and still open: no human playtest, physical devices (`#12`), the Glacier and Thorn bosses have not been beaten in a browser.

## P0: Dynamic Racing & Physical Competition

| Part | Status | What exists |
| --- | --- | --- |
| Wide road | VERIFIED | Bends, open, normal, and narrow stretches, boulders, obstacles with a free line beside them. Same heights as before |
| Steering | VERIFIED | A handling profile for each of the 11 vehicles, grip by surface and verge, little effect in the air, bikes lean into bends |
| Contact | VERIFIED | Side, rear, and boulder contact by speed, angle, mass, and balance. Wobble, spin, or roll |
| Rivals | VERIFIED | Choose lines, pass, defend, use the slipstream, avoid. Blaze leans, Maverick jumps, Atlas leaves room |
| Recovery | VERIFIED | Contact guard, free place, end of a tangle |
| Camera and controls | VERIFIED | Three-quarter view, WASD and arrows, touch pad with two thumbs, sensitivity, assist. A gamepad stick is supported and has not been tried on a real one |
| Modes | VERIFIED | Table in the plan. Races use contact, solo modes only steer |
| Balance | IMPLEMENTED | 455 simulated races. People have not judged it |

Limits:

- It is not an open world. The road is 18 m of ground at its widest, and hills do not tilt sideways.
- Arcade Run has no rivals in this game, so there is nothing to touch.
- Contact changes the order mostly in hard races with the Trail Jeep. With the bike and the crawler the number of place changes stays about the same.
- In a race, two vehicles can look alike. An arrow marks the player.
- At the entrance to a ridge road, the edge of the ground is jagged for a moment.
- Ghosts from before have no place across the road and drive in its middle.

## Systems

| # | System | Status | What exists |
| --- | --- | --- | --- |
| 1 | Adventure Director 2.0 | VERIFIED | Seven ridge themes, three new goals: outrun a rockslide, courier, glide. A new ridge avoids the last themes |
| 2 | Summit Expeditions | VERIFIED | Fuel, wear, kits, and finds carry over between stages. A camp gives one free job: refuel, repair, or scout |
| 3 | Living Rivals | VERIFIED | Rivalry points and levels, four race plans, a change of plan after two defeats in a row, duels, profiles |
| 4 | True branching routes | VERIFIED | Trail, ridge above, old road below. Own height, collider, look, and content |
| 5 | Velocity Experience | IMPLEMENTED | Near scenery, pass sounds, chase rumble. Vibration has never been felt on a real controller or phone |
| 6 | Legendary Moments 2.0 | VERIFIED | Replay of the best moment, and postcards. Races make a postcard and have no replay |
| 7 | Relic Workshop | VERIFIED | Tools built from relics, one carried at a time, explore modes only |
| 8 | Summit Passport | VERIFIED | Journal, Places, Rivals, Workshop. Career and Records open from it |
| 9 | Coach's Ghost | VERIFIED | Eight sectors against the best run, the cause of the largest loss, one tip, one thing that went well |
| 10 | Summit Festival 2.0 | VERIFIED | Seven themed days, medals, 27 past days stay open |
| 11 | One More Run | VERIFIED | Up to three next steps with reasons. Enter starts the first |
| 12 | World Secrets (P2) | VERIFIED | Landmarks on side roads, each with a short story. Two of them were visited in the browser |

Interface: the menu is Race, Explore, Challenge, Garage, and Summit Passport. VERIFIED at 1280×720, 390×844, and 844×390.

## Found and fixed on the way

| Problem | Since | Fix |
| --- | --- | --- |
| Timed goals asked for a share of the top speed, which fast vehicles and bikes cannot use on hills. A skilled simulated driver cleared 1 of 19 rival sprints on the Ridge Dirt Bike and 2 of 22 in the modern rally car | V14 | Goals use the pace a vehicle really holds: 12 of 19 and 8 of 22. The Trail Jeep is unchanged |
| An empty tank could leave a vehicle rocking in a dip for 20 s and more before the run ended | Before V16 | After 5 s without fuel, a vehicle slower than 13 km/h has arrived |
| Cargo Delivery borrows the Hill Challenge course and was therefore not steered | V16 | The activity is asked before the mode, with a test for each one |
| The water of the jungle stood above the old road, and the picture was under water | V16 | Water stays below the lowest road in view |
| Picking a side road stopped the picture for 183 ms on a processor slowed four times | V16 | Only goals that change are rebuilt, and ground and scenery are spread over several frames: 27 ms |
| The results page offered the same action twice, and the replay lay below the fold | V16 | Plain buttons give way to suggestions, and the replay sits under the distance |
| Second place in a race of two paid like second place in a full field | V16 | It pays as last place |

## Creative decisions

- The fork became real terrain before anything else was added to it. Both roads are visible before the choice.
- Rivals change what they do and never what their vehicle can do.
- Nothing expires. Past festival days stay open, and no suggestion claims urgency.
- One new screen only. Career and Records moved into the Passport.

## Scope limits

- Bot Race has no forks. Its heights and records are kept, and its road is now wide and steered, so times from before V16 were driven under other conditions.
- Bot Race has no replay. The world would have to replay every racer.
- One tool is carried at a time.
- A replay can be watched from the results of that run only. A postcard keeps a drawing, not the replay.
- Hidden routes are the two side roads and the landmarks on them. There is no separate cave or tunnel.

## Still needed

- A human playtest. Enjoyment has not been measured.
- Physical phone, controller vibration, and a 60 Hz panel (`#12`).
- An independent code audit and browser review.
- Release, which needs the owner's decision.
