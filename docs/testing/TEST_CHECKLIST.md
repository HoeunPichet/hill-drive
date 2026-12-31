# Test checklist

Status date: 2026-12-31.

## Automated

| Item | Status | Evidence |
| --- | --- | --- |
| `pnpm check` | VERIFIED | 0 errors, 0 warnings |
| Unit tests | VERIFIED | 66 passed |
| Production build | VERIFIED | `pnpm build` succeeded |
| Browser startup and drive | VERIFIED | Playwright |
| Pause, resume, restart | VERIFIED | Playwright |
| Garage purchase and mute persistence | VERIFIED | Playwright, including v1 fixture load |
| Map select and extra settings | VERIFIED | Playwright |
| Career start, practice, records, rotation panel, weekly button | VERIFIED | Playwright |
| Mobile viewport pedals and rotate hint | VERIFIED | Playwright 390×844 |
| Vehicle catalog and wheel interpolation | VERIFIED | `tests/unit/vehicle-v3.test.ts` |

## Implemented features

| Feature | Implementation | Verification |
| --- | --- | --- |
| Countryside adventure | Implemented | Browser drive and unit terrain tests |
| Desert, Snow, Jungle, Volcanic | Implemented | Browser visual checks after unlocking maps |
| Hill Challenge, Time Trial, Practice | Implemented | Unit finish/medal tests; practice HUD checked |
| Five vehicles, brakes, tuning | Implemented | Unit catalog and tuning tests; garage UI checked |
| V3 vehicle bodies and wheels | Implemented | Garage and gameplay screenshots in `docs/testing/v3-after/` |
| Cosmetics | Implemented | Unit purchase test; garage UI present |
| Save v3 migration | Implemented | Unit v1/v2 fixture tests and Playwright v1 load |
| Save v4 migration, weekly challenge, tutorial skip, ferries, local stats | Implemented | Unit v4 tests; browser career, weekly, tutorial, ferry, and records checks |
| Surfaces and obstacles | Implemented | Unit surface, fairness, placement, mesh-slope, and traversal tests; stock jeep browser drive passed 384 m and reached 600 m |
| Career, 12 challenges, mastery | Implemented | Unit unlock/settlement tests; starter jeep completed all 12 in playtests |
| Daily rotation | Implemented | Unit once-per-date reward test; career screen checked |
| Ghosts and records | Implemented | Unit incompatible-ghost test; records screen checked |
| Adaptive quality | Implemented | Unit hysteresis/override test |
| SVG icons, coin, fuel, favicon | Implemented | Unit catalog coverage; browser HUD icon check |
| Gamepad | Implemented | Hardware test NOT RUN |
| Tire marks | Not implemented | Config flag only |
| Momentum Mastery | Not implemented | Deferred optional metric |
| Branching routes | Deferred | Terrain architecture kept a single track |
| PWA, weather, photo mode, save export | Deferred | Not in current build |
| Second obstacle family | Deferred | Ferry family shipped first |

## Performance and device

| Item | Status |
| --- | --- |
| Low-quality draw calls under 100 | VERIFIED | V4 ferry sample: Draws 88, Tris 13854, Quality low |
| 30 restart cycles | VERIFIED | 30 restarts completed, errors `[]` |
| 30 garage/career/restart cycles | VERIFIED | 30 cycles completed, errors `[]` |
| 30-minute soak | VERIFIED | Final-build soak completed, errors `[]`; live samples FPS 100; later samples included empty results HUD |
| 60 FPS at 1080p | UNVERIFIED | Overlay and rAF samples reported FPS 100 / 10.0 ms on this host; this is not a separate 60 Hz panel certification |
| Mid-range mobile 30 FPS | NOT RUN |
| Real touch device | NOT RUN |

## Manual notes

Browser checks on the production preview and the Vite dev server confirmed menu, garage previews for all five vehicles, and countryside practice driving. Before screenshots are in `docs/testing/v3-before/`. After screenshots are in `docs/testing/v3-after/`. Those checks are observational, not device benchmarks.

P0 obstacle check on 2026-12-31: a stock Trail Jeep on countryside adventure held gas past the former 384 m stall, passed the remaining ramps, and reached 600 m. After the slope-clamp change, the same stock jeep again passed 384 m and reached 478 m. Reverse recovered a slow climb. A stock Ridge Rally passed the countryside ramp and log and crested the later climb. A stock Trail Jeep on Desert reached 336 m past rock obstacles.
