# Summit Rush — Evolution Progress V11

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V11.md`](./GAME_EVOLUTION_PLAN_V11.md).

GitHub tracking: milestone `V11 Project Odyssey`. Epic `#55`. Follow-on issues `#56`–`#62`. Carry-over `#12`, `#18`, `#32`, `#44`–`#54`.

Local V11 work is not committed, merged, or deployed.

## Phase A — Baseline — 2026-12-31

Inspected the V11 specification, V10 progress tracker, architecture docs, save schema v7, Play Hub, Bot Race roster, photo pause camera, open GitHub issues, and the live development server.

| Area | Classification | Notes |
| --- | --- | --- |
| V10 Play Hub | Present | Main menu is Play plus Garage, Career, Records, Settings. Play chooses mode, then configuration. |
| Saves | Version 7 at baseline | V11 migrates to version 8. |
| Bot Race | Present | Easy/Medium/Hard, 1,000 m minimum/default, automatic revival. Roster names were Ridge, Dust, and Vale. |
| Photo Mode | Partial | Pause-only yaw/pitch/zoom and PNG download existed. Hide-HUD was missing. |
| Menu preview | Timing | First capture after navigation can be blank; the Trail Jeep appears after the preview mounts. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

Before screenshots: `docs/testing/v11-before/`. Live menu capture confirmed the jeep after the preview mounted.

## Engineering defaults adopted

| Setting | Adopted value | Reason |
| --- | --- | --- |
| Home screen | Adventure Hub | V11 asks for a mountain-world home. Play still opens the V10 mode journey. |
| Hub destinations | Play, Bot Race, Championship, Garage, Career, Maps, Records, Settings | Maps opens Play configuration. Bot Race opens race configuration. |
| Rivals | Blaze, Atlas, Maverick | Personality is separate from difficulty. Vehicle physics stay matched. |
| Championship | Three 1,000 m races, four racers, points 10/6/4/2 | Uses unlocked biomes and falls back to Countryside. |
| Tie-break | Points, wins, aggregate finish time, then shared rank | Matches the V11 specification. |
| DNF | 0 championship points | Unfinished racers are explicit. |
| Time of day | Seeded, dawn, day, dusk, night | Night enables headlights. |
| Cosmetics | Paint, wheels, accessory, helmet, outfit | Independent of physics. |
| Save schema | Version 8 | Adds championship, collection, driver, atmosphere, and trophies. |
| Optional P2 | Deferred until core gates | Seed share, shortcuts, replay, custom rules, delivery, mystery, museum. |

## Phase B–E — Implemented locally

- Adventure Hub with Play, Bot Race, Championship, Maps, Garage, Career, Records, and Settings.
- Odyssey Plate wordmark and rival portraits.
- Living garage workshop preview, collection tab, accessories, helmets, and outfits.
- Named rivals Blaze, Atlas, and Maverick. Personality is separate from Easy/Medium/Hard.
- Summit Championship: three races, points, standings, resume, abandon, and trophy award.
- Seeded or selected time of day, headlights, and non-colliding landmarks.
- Photo Mode hide-HUD, orbit, zoom, and PNG download.

## Verification log

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm check` | Passed | After championship and Game type fixes. |
| `pnpm test` | 124 passed | Includes `tests/unit/v11-odyssey.test.ts`. |
| `pnpm build` | Passed | Menu JS gzip 71.05 kB; CSS gzip 7.63 kB. |
| Playwright `game.spec.ts` + `v10-play.spec.ts` + `v11-odyssey.spec.ts` hub | 15 passed | Includes Adventure Hub navigation. |
| Playwright `race-play.spec.ts` | 8 passed | Easy, medium, and hard 1,000 m finishes with named rivals. |
| Championship series | Passed | Playwright finished three Easy races. Final standings: You 30 pts, Blaze 14 pts. |
| Browser Photo Mode | Exercised | Pause, yaw, hide HUD, return to pause. |
| Garage collection | Exercised | Accessories, helmets, and outfits visible. Purchases stay disabled at 0 coins. |
| Race overlay sample | Recorded | Playwright Chromium, low quality, `?perf=1`: FPS 49, 22.5 ms, 45 draws, 18,958 tris. Not 60 Hz certification. |
| Physical device / gamepad / 60 Hz | Unverified | `#12` stays open. |
| 30-minute soak / 10 km race | Unverified | Not run in this session. |

After screenshots: `docs/testing/v11-after/`.

## Map and environment investigation — 2026-12-31 / 2027-01-01

Local only. Not committed or deployed. Maps are not declared defect-free.

| Check | Result | Notes |
| --- | --- | --- |
| Stale course chunks on race start | Local fix | `#67`. `spawnRun()` now clears physics chunks, obstacle bodies, and visual course chunks. Visuals, colliders, and obstacle views rebuild when `seed:biome:mode` changes. |
| Bot Race revival under the track | Local fix | `#69`. Medium 1,000 m screenshot at 220 m showed the jeep frozen under the terrain slab. Race crash revival now starts at 1.35 m below the track, fallen racers recover onto a safe respawn, and the camera stays above the terrain. Jungle seed `5391793` at 224 m stayed grounded, clearance 0.81. A forced fall recovered the jeep onto the track during `REVIVAL`. |
| Jungle Bot Race Medium 1,000 m seed `5391793` | Browser finish | After the chunk fix, all four racers finished. First run: player 64.55 s, 1 revival. Rematch: player 58.65 s, 0 revivals. Course overlay `5391793:jungle:race`. |
| Countryside Bot Race Medium 1,000 m seed `5387682` | Browser finish | All four racers finished. Player 59.46 s, 0 revivals. Maverick 2 revivals. Course overlay `5387682:countryside:race`. |
| Desert Bot Race Medium 1,000 m seed `5389383` | Partial browser | Player reached 853 m grounded with course `5389383:desert:race`. The 1,000 m finish was not observed in that throttled browser session. |
| Race HUD surface name | Browser start-line check | `#68`. After the local fix, Desert Bot Race HUD showed `sand · Clear` at the start line. |
| `pnpm check` | Passed | After revival recovery and camera-floor fixes. |
| `pnpm test` | 157 passed | Includes race fall revival and camera-floor checks. |
| `pnpm build` | Passed | Menu JS gzip 72.21 kB. |
| Playwright 24/24 | Passed | Re-run against the build that includes chunk rebuild, race surface HUD, and revival recovery. |
| Jungle / volcanic water, volcanic readability, remaining vehicles and distances | Unverified | Still in progress. |

## Remaining limitations

- V11 is not complete. Long-session soak, 10 km race, gamepad, physical device, and 60 Hz checks remain unverified.
- Overlay FPS in development is not 60 Hz panel certification.
- Optional P2 features remain deferred.
- Issue `#12` remains open.
- Local implementation is not released until committed and deployed.
