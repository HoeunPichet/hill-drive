# Summit Rush — Evolution Progress V6

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V6.md`](./GAME_EVOLUTION_PLAN_V6.md).

GitHub tracking: milestone `V6 UI/UX Redesign`, epic issue `#1`.

## Phase A — Audit and baseline — 2026-12-31

Played the production preview at `http://127.0.0.1:4173/?perf=1&debug=1` before V6 UI changes.

| Area | Classification | Notes |
| --- | --- | --- |
| V5 terrain, career, garage comparisons, local challenges | Implemented | Existing journeys still worked. Currency in the later V6 session was 2897. |
| Main menu | Website-like | Centered stack of actions. No vehicle hero. |
| Garage, maps, career, records, settings | Dashboard-like | Card grids, native blue sliders, raw record keys. |
| HUD and pause | Incomplete racing chrome | Stacked telemetry boxes. Pause had no settings entry and no restart confirmation. |
| Portrait HUD | Defect | 390×844 baseline cropped the jeep at the left edge. Screenshot `docs/testing/v6-before/v6-before-hud-390.png`. |
| 60 FPS desktop / real device / gamepad | Unverified | Same host-cadence limits as V5. |

## V6 baseline — 2026-12-31, before V6 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 77 unit tests passed |
| `pnpm build` | Menu JS 50.57 KB gzip, CSS 4.82 KB gzip, garage 1.09 KB, vehicle view 152.52 KB, game 1,683.65 KB |
| Screenshots | `docs/testing/v6-before/` |
| 1920 captures | Cropped by the screenshot tool. 1280×720 captures were used as the desktop baseline. |

## Design direction

Dark asphalt surfaces, amber primary actions, condensed display type from system fonts (Bahnschrift / Arial Narrow / Segoe UI), list rows instead of card grids, compact HUD, and a live vehicle preview on the menu and in the garage. No new UI framework. Physics, terrain generation, economy, and save schema stayed on the V5 contracts.

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | Audit and baseline | P0 | — | VERIFIED | Baseline table and `docs/testing/v6-before/` | check/test/build | Baseline recorded | 1920 screenshots cropped by the capture tool |
| B | Design system and main menu | P0 | A | VERIFIED | Tokens in `src/app.css`. Split menu with live Trail Jeep preview. Screenshots `v6-after-menu-1280.png`, `v6-after-menu-360.png`, `v6-after-menu-768.png` | Playwright menu start | Menu JS 51.31 KB gzip | User visual approval remains open |
| C | HUD, mobile controls, pause | P0 | B | VERIFIED | Compact HUD, fuel meter, pointer-captured pedals, pause settings, restart confirmation. Portrait jeep fully visible at 360×800 and 390×844 | Playwright pause/restart and mobile pedals | HUD still publishes at 8 Hz | Landscape remains the preferred driving view |
| D | Garage, maps, career | P1 | B | VERIFIED | Two-column garage on wide screens, purchase confirmation, biome swatches, sticky Drive, career lists. Screenshots in `docs/testing/v6-after/` | Playwright garage purchase and map/career reachability | Garage preview still lazy-loaded | Unlock remains below the fold on 360×800 until scroll |
| E | Results, settings, dialogs, assets | P1 | B | VERIFIED | Scoreboard results, grouped settings, amber sliders, named achievements. Existing original SVG icons retained | Playwright settings persistence | No new raster assets | Raster biome thumbnails remain unshipped by design |
| F | Accessibility, responsive QA, performance | P0 | B–E | VERIFIED | Viewports 360×800, 390×844, 844×390, 768×1024, 1280×720 checked in the browser. 1920×1080 layout measured with no horizontal overflow. Tab focus on Play uses a 3 px amber outline. 30 lifecycle cycles and 30-minute soak completed, errors `[]` | check 0 errors; 77 unit; Playwright 6/6 | See after-build table | Device gates NOT RUN. Host cadence still varies between FPS 48 and 100 |
| G | Documentation and release assessment | P0 | F | VERIFIED | This tracker and related docs updated with recorded evidence | — | — | Release remains NOT READY while device gates are NOT RUN and user visual approval is open |

## After-build checks — 2026-12-31

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 77 unit tests passed |
| `pnpm build` | Menu JS 51.31 KB gzip, CSS 4.92 KB gzip, garage 1.13 KB, vehicle view 152.52 KB, game 1,683.73 KB |
| `pnpm test:e2e` | 6 passed after restart and upgrade confirmation updates |
| Menu | Live Trail Jeep preview, Play CTA, compact nav. Currency 2897 in the inspected save |
| Garage | Live preview, upgrade comparison Torque 455 → 491, purchase confirmation |
| Career / maps / settings / records | Lists and grouped controls readable at 1280×720 and 360×800 |
| HUD | Compact distance, speed, coins, fuel meter. Portrait 360×800 and 390×844 keep the jeep fully in frame |
| Pause | Resume, restart confirmation, settings, exit |
| Results | Earlier Hill Challenge finish 320 m in 35.5 s, silver, award 448, currency 2897 |
| Keyboard | Playwright Tab focused `start-run` with outline `3px solid rgb(232, 163, 23)` |
| Contrast | Sand on asphalt 16.50:1. Muted on asphalt 10.24:1. Amber on asphalt 8.66:1. White on danger `#c43b28` 5.25:1 |
| Overlay sample | Portrait play: FPS 50, Draws 25, Tris 3748, Quality low. Earlier 1280 sample: Draws 63, Tris 9248 |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 21,736,230–41,130,618 bytes |
| 30 pause/restart cycles | Completed, errors `[]`. Restart heap 23,560,843–37,172,423 bytes |
| 1920×1080 play sample | 361 frames, mean FPS 95.35, p50 10.0 ms, p95 20.0 ms, p99 20.1 ms, distance 76 m. Overlay FPS 99, Draws 121, Tris 20348, Quality high |
| 30-minute soak | Completed, errors `[]`. Heap 15,185,217–36,688,147 bytes, last sample 20,735,240. Overlay FPS 48–100, Quality high, Draws 88–115. Hold-gas runs repeatedly reached 689 m. 11 empty HUD samples occurred on results screens between retries |
| 1920×1080 | Layout measured: Play and Settings fully inside the viewport, no horizontal overflow. Screenshot capture cropped the right edge |

## Known limitations

- Physical mobile, gamepad hardware, and a dedicated 60 Hz panel confirmation remain NOT RUN.
- User visual approval of the V6 interface remains open.
- 1920×1080 screenshots from the IDE browser tool crop the right side; layout was checked with viewport measurements instead.
- Raw soak output: `docs/testing/v6-measure.json`. Lifecycle output: `docs/testing/v6-lifecycle.json`.
- Portrait driving remains narrower than landscape. The rotate hint stays visible during portrait play.
- PWA remains deferred from V4.
