# Summit Rush — Evolution Progress V12

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V12.md`](./GAME_EVOLUTION_PLAN_V12.md).

GitHub tracking: milestone `V12 Project Velocity`. Local fixes are not released until they are committed and deployed.

V11 remains incomplete locally: `#12`, soak, 10 km live race, and physical device / gamepad / 60 Hz checks are still unverified. V12 does not treat V11 as released.

## Phase A — Baseline — 2027-01-01

Inspected the V12 specification, V11 progress tracker, open GitHub issues, race revival timing, pause navigation, vehicle roster, obstacle generation, and the achievement catalog.

| Area | Classification | Notes |
| --- | --- | --- |
| Terrain / race obstacles | Partial, then locally fixed | Race solids already spanned the track. Puddles were 1.6 m half-width, so outer Bot Race lanes could miss the visual hazard. Canonical race-course descriptor was missing. |
| Revival | Present, wrong duration | `RACE_REVIVAL_SECONDS` was 3. Player and bots shared the same timer. |
| Pause navigation | Partial | Adventure pause could return to Main menu. Bot Race pause offered Race settings and had no dedicated Return to Main Menu action. |
| Vehicles | Five four-wheel classes | Trail Jeep, Dune Buggy, Rock Crawler, Ridge Rally, Crag Hauler. No motorcycle or modern-car class. |
| Achievements | 14 entries | Records list used repeated trophy/lock icons. Existing IDs must be preserved. |
| Saves | Version 8 | New vehicle IDs parse from the catalog. Unknown achievement IDs are dropped; known unlocked IDs stay. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

## Mandatory order

| Phase | Priority | Status |
| --- | --- | --- |
| A. Terrain and obstacle engineering | P0 | IMPLEMENTED locally; maps not declared defect-free |
| B. One-second revival and Return to Main Menu | P0 | IMPLEMENTED locally; live revival HUD showed 1.0 s and cleared within 2.5 s |
| C. Motorcycles and modern cars | P1 | IMPLEMENTED locally; all six new classes browser-driven on countryside adventure |
| D. Achievement catalog and UI | P1 | IMPLEMENTED locally; 116 IDs, existing 14 preserved |
| E. Regression, browser, performance, save gates | P0 | IN PROGRESS |

## Implementation notes

- Race puddles now use `hz = TRACK_HALF_WIDTH` so every lane meets the same visual hazard.
- `describeRaceCourse()` records seed, biome, mode, lane samples, and obstacle signatures. Lane signatures matched on the default jungle race seed in unit tests.
- Mandatory envelopes now include jeep, rally, dirt bike, and modern hatch. Engine force was not raised to hide terrain problems.
- Revival duration is exactly 1 second of active race time for player and bots.
- Pause Return to Main Menu asks for confirmation. Cancel restores the paused race. Confirm disposes the engine. Unfinished Bot Races abandon without a finish award. Adventure abandon still settles driven distance.
- Six new vehicles are in the catalog: Ridge Dirt Bike, Trail Adventure Bike, Apex Hatch, Range SUV, Haul Pickup, Volt Ridge. Motorcycles use two centerline raycast wheels, rear-biased drive, balance assist, visual lean, and inverted recovery. They are not four-wheel chassis with a bike mesh.
- Achievement catalog is 116 entries with categories, tiers, original SVG badges, filters, progress, and results unlock names. Existing IDs remain. Unlock evaluation no longer awards air-time, weather, biome-line, or flawless achievements from unrelated events.
- Motorcycle clean landings accept one grounded wheel. Motorcycle revival spawn height includes the same extra clearance used at race start.

## Verification log

| Check | Result | Notes |
| --- | --- | --- |
| Baseline inspection | Done | Spec, roster, revival, pause, obstacles, and achievements inspected. |
| `pnpm check` | Passed | 0 errors, 0 warnings after ferry clearance, bike recovery, and achievement updates. |
| `pnpm test` | 173 passed | 29 files. Includes V12 course, revival, vehicle, achievement, bike flip, and new-class opening traversal. |
| `pnpm build` | Passed | `index` JS gzip 79.76 kB, CSS gzip 7.75 kB, Game chunk gzip 1,694.20 kB. |
| Playwright 24/24 | Passed | Rebuilt preview, 9.2 m. Includes Easy/Medium/Hard 1,000 m finishes and championship. |
| Adventure bike ferry stall | Reproduced and fixed | Stock Trail Adventure Bike wedged at countryside adventure ferry `o-39` near 948.8 m. Jeep, dirt bike, hatch, and rally passed the same ferry. Raising the two-wheel chassis collider restored clearance without raising engine force. |
| Upgraded dirt bike snow rock | Reproduced and fixed | Fully upgraded dirt bike flipped on snow adventure rock `o-9` at 230 m. Short-launch pitch recovery now lets that bike finish 1,000 m. A held-throttle long jump can still complete a flip. |
| All catalog vehicles, 1,000 m adventure | Unit passed | Stock and fully upgraded balanced vehicles finished every adventure biome after the two fixes. |
| Jungle Bot Race, Ridge Dirt Bike | Browser drive | Medium 1,000 m. Countdown, matched dirt-bike grid, 31 m / 52 km/h, pause Return to Main Menu, cancel, confirm, `data-engine-live=false`. |
| Jungle Adventure, Apex Hatch | Browser drive | Seed `5374317`. 130 m, 81 km/h, puddle at 86.4 m, weather HUD `Haze · slightly heavier rolling`. Pause return settled the run. Records showed Apex Hatch 130 m and 44 / 116 achievements. |
| Countryside Adventure, Ridge Dirt Bike | Browser drive | Production preview `http://127.0.0.1:4173/`. 84–91 m, 76 km/h, ramp passed, no `?perf=1` overlay. Pause return disposed the engine. Menu preview showed the dirt bike. |
| Garage models | Browser preview | Dirt bike is two-wheel with rider and bars. Apex Hatch is a four-wheel hatch silhouette. Both remain low-poly and still read as blocky. |
| Achievement UI | Browser records | Category filters, tier labels, progress bars, and locked/unlocked badges rendered. Records showed 49 / 116. Trail Regular showed 250 / 250 after the progress fix. |
| New class countryside drives | Playwright Chromium | Dirt bike 25 m / 62 km/h, adventure bike 22–38 m, Apex Hatch 36 m / 79 km/h, Range SUV 23 m, Haul Pickup 27 m, Volt Ridge 23 m. Fuel dropped on the adventure bike from 96 to 94 after 4 s. |
| Live revival | Debug drop on `localhost:5173/?debug=1` | HUD showed `Revival 1.0 s` then `0.8 s`. Overlay cleared within 2.5 s. Respawn sat on the track, not under it. Debug overlay was on only because `?debug=1` was set. |
| V12 Playwright drive/revival spec | Passed | `tests/e2e/v12-velocity.spec.ts` drove all six new classes past 8 m. |
| Host overlay FPS | Not certification | Dev overlay on localhost reported about 14–18 FPS during jungle drives. This is not 60 Hz panel certification. |
| Production menu preview | Loaded after wait | First 4173 screenshot showed a blank canvas; after 2 s the jeep preview rendered. |

## Remaining limitations

- V12 is not complete.
- Maps are not declared defect-free. Carry-over terrain issues `#63`–`#69` still need live re-verification after V12 course changes.
- Named Weather now requires a named HUD weather effect. Existing unlocks on the 5173 save remain, including a previously awarded Named Weather.
- Vehicle models remain low-poly and still read as blocky in the garage and on the track.
- Carry-over map issues `#63`–`#69` still need a full live re-verification pass. The revival screenshot showed the jeep back on the track after a debug drop.
- 10 km Bot Race, soak, physical device, gamepad, and 60 Hz checks remain unverified. Issue `#12` stays open.
- Local implementation is not released until committed and deployed.
