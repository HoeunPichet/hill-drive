# V16 evidence

Measured on 2027-01-02 on the development computer (Windows 11, Chromium through Playwright with the graphics card on). Simulated drivers are programs. They show what is possible and what pays, not what is fun.

## Automated checks

| Check | Result on the finished build, 2027-01-03 |
| --- | --- |
| Types | 0 errors |
| Unit tests | 448 of 448 pass |
| Build | Passes |
| Browser tests | 87 of 87 pass: 77 from before the wide road, 10 for steering and contact |

There is no linter in this project. Five 1,000 m races were also driven by script with real keys. The Trail Jeep finished in Countryside and in the jungle. The Rock Crawler and the Ridge Dirt Bike in the jungle and the Crag Hauler in Countryside were stopped by the 75 s limit of the script, 16 to 79 m before the finish.

## Dynamic racing

### Places of a simulated driver

`gas` holds the throttle and never steers. `skilled` picks a line, uses the brake, and uses Rush like a hard rival. Countryside, 1,000 m, 5 races each, one digit per race:

| Vehicle | Hard, gas | Hard, skilled | Medium, skilled |
| --- | --- | --- | --- |
| Trail Jeep | 4 4 4 4 4 | 1 1 1 2 4 | 1 1 1 1 1 |
| Ridge Dirt Bike | 4 3 3 4 4 | 1 1 1 4 1 | 1 1 1 1 1 |
| Rock Crawler | 4 3 1 4 4 | 4 1 2 3 3 | 1 1 1 1 1 |

The other eight vehicles on all five places, medium and hard, gas and skilled, two races each: 320 races, and the driver finished all of them.

On Easy, holding the gas is enough to win. That is intended.

### With and without contact

Skilled driver, same 30 courses, averages for one race:

| Vehicle and level | Place changes without contact | With contact |
| --- | --- | --- |
| Trail Jeep, medium | 2.0 | 2.0 |
| Trail Jeep, hard | 2.6 | 10.2 |
| Ridge Dirt Bike, medium | 1.6 | 1.2 |
| Ridge Dirt Bike, hard | 6.0 | 5.0 |
| Rock Crawler, medium | 0.8 | 1.2 |
| Rock Crawler, hard | 6.0 | 6.2 |

So contact made one of six settings much livelier and left the others about the same. Two to five contacts happen in a race. For these three vehicles, spins and rolls stay below one each, and the longest touch averages about a second. The light buggy spins up to twice in a hard race.

### Time Trial, gas held, Trail Jeep

| Place | Before steering | After |
| --- | --- | --- |
| Countryside | 32.6 s | 33.8 s |
| Desert | 31.8 s | 35.7 s |
| Snow | 31.7 s | 33.2 s |

A scripted driver with a good line and no Rush needs 32.6 s in Countryside. Medal times did not change.

### Frames

| | Main thread median | 95% | Worst | Frame gap median |
| --- | --- | --- | --- | --- |
| Adventure, steered | 1.2 ms | 1.6 ms | 11.6 ms | 16.7 ms |
| Race, steered | 1.4 ms | 1.8 ms | 4.9 ms | 16.7 ms |
| Race, processor four times slower, phone size | 4.8 ms | 6.3 ms | 17.4 ms | not measured |

Eight races restarted one after the other: memory 29.0 to 30.4 MB and flattening, 81 geometries and 5 textures every time.

The pictures `racing-*.png` in this folder show it.

## Measured before the wide road

The sections from here to Rival plans, and the frame table of V15 against V16, were measured before steering was added. Heights, goals, themes, and rival plans have not changed since, but pay and goal results of a steered run can differ.

## Variety

20 new ridges in a row, twice:

| Place | Themes met | Same theme twice in a row | Different orders of the first eight goals |
| --- | --- | --- | --- |
| Countryside | 7 of 7 | 0 | 20 of 20 |
| Volcanic Ridge | 7 of 7 | 0 | 20 of 20 |

## Side roads

1,200 side roads over five places: the steepest single metre rises 0.30 m. In their middle, the ridge lies 4.8 m above the trail and the old road 3.4 m below it on average. One of 15 skilled simulated runs rolled over on a ridge line. It is the risky choice, and the trail is always open.

## Gas only against skilled driving

105 simulated ridges for each driver, average pay for a run:

| Vehicle | Gas held | Careful | Skilled |
| --- | --- | --- | --- |
| Trail Jeep | 385 | 496 | 589 |
| Ridge Dirt Bike | 210 | 427 | 525 |

Measured before the goal fix. The Jeep is not affected by it.

## Goals cleared by a skilled simulated driver

12 runs for each vehicle, before and after goals were measured by real pace:

| Vehicle | Rival sprint before | After |
| --- | --- | --- |
| Trail Jeep | 12 of 21 | 12 of 21 |
| Summit Buggy | 3 of 22 | 10 of 20 |
| Rally car | 3 of 22 | 10 of 22 |
| Modern rally | 2 of 22 | 8 of 22 |
| Electric | 4 of 22 | 10 of 22 |
| Ridge Dirt Bike | 1 of 19 | 12 of 19 |
| Adventure bike | 1 of 17 | 5 of 17 |

## Rival plans

Average time over four courses of 1,000 m with the Trail Jeep, each racer alone, no revivals:

| Level | No plan | Steady | Front runner | Saves it | Air |
| --- | --- | --- | --- | --- | --- |
| Easy | 79.9 s | 79.9 s | 79.9 s | 82.9 s | 80.4 s |
| Medium | 67.4 s | 67.4 s | 66.8 s | 68.5 s | 67.3 s |
| Hard | 65.2 s | 65.4 s | 65.8 s | 67.1 s | 65.0 s |

No plan gains more than 0.6 s. Saving Rush for the end costs 1 to 3 s, so that rival is easier to beat.

## Frame cost, and the 32 FPS report

`node tests/e2e/v16-perf.mjs <url> [label]`, V15 build and V16 build one after the other on the same computer:

| | Main thread median | 95% | Worst | Frame gap median |
| --- | --- | --- | --- | --- |
| V15 adventure | 1.2 ms | 1.7 ms | 13.8 ms | 16.7 ms |
| V16 adventure | 1.2 ms | 1.7 ms | 14.1 ms | 16.7 ms |
| V15 race | 1.5 ms | 2.0 ms | 6.4 ms | 16.7 ms |
| V16 race | 1.5 ms | 1.9 ms | 7.1 ms | 16.7 ms |
| Blank page | 0 ms | 0 ms | 0 ms | 16.7 ms |

The game uses about a tenth of a 60 FPS frame here and runs at 60. The 32 FPS came from a screen shared over Remote Desktop, where V15 measured a blank page just as slow. This is not proof for a physical 60 Hz panel.

Fork on a phone-sized page with the processor slowed four times (`v16-soak.mjs fork`): 95% of frames under 6.0 ms, worst 27 ms. Before the fix the worst was 183 ms.

## Repeated runs

`v16-soak.mjs runs`: 14 runs started and left in one page. Memory in the menu went from 25.6 to 29.6 MB, rising 2.5 MB over the first five and 1.5 MB over the other nine. Geometries while driving stayed between 52 and 72 and textures between 4 and 7. No page errors. An hour-long session was not measured.

Code size: the menu bundle grew from 428 to 484 kB before compression. The engine bundle stayed at 4.3 MB.

## Played in the browser by script

Before the wide road: all 11 vehicles, each in Endless Adventure, Hill Challenge, Time Trial, and Bot Race, over five places and three difficulty levels: 44 drives of 9 to 12 s without an error or warning. A second script drove all three roads of one fork, past two landmarks, through a replay, a duel with its rematch, and a camp. Screenshots are in this folder. The green lines and the grey box in some of them are the debug view.

## Not checked

- Nobody has playtested it. There are no satisfaction numbers.
- No physical phone, controller, or 60 Hz panel.
- No screen reader session. Keyboard tabs, focus, and touch sizes are tested.
- Safari and Firefox.
