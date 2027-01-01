# Test checklist

Status date: 2027-01-01. V15 evidence lives in [`GAME_EVOLUTION_PROGRESS_V15.md`](../roadmap/GAME_EVOLUTION_PROGRESS_V15.md). This older checklist is kept as history.

## V15

| Item | Status | Evidence |
| --- | --- | --- |
| `pnpm check` | VERIFIED | 0 errors, 0 warnings |
| Unit tests | VERIFIED | 255 passed, 42 files |
| Production build | VERIFIED | `pnpm build` succeeded |
| Contracts, mastery, Lab, routes | IMPLEMENTED | Browser play recorded in the V15 progress file |
| Production e2e | VERIFIED | 36 passed in 11.5 m |
| 60 Hz / phone / gamepad | NOT RUN | Issue `#12` |

## Automated

| Item | Status | Evidence |
| --- | --- | --- |
| `pnpm check` | VERIFIED | 0 errors, 0 warnings |
| Unit tests | VERIFIED | 112 passed |
| Production build | VERIFIED | `pnpm build` succeeded |
| Browser startup and drive | VERIFIED | Playwright |
| Pause, resume, restart confirmation | VERIFIED | Playwright |
| Garage purchase confirmation and mute persistence | VERIFIED | Playwright, including v1 fixture load |
| Map select and extra settings | VERIFIED | Playwright, including Endless Adventure select |
| V7 driving distinction and stunt chains | VERIFIED | `tests/unit/driving-v7.test.ts` |
| Stock Hill Challenge and adventure drives | VERIFIED | Headed Playwright hold-gas sessions |
| Career start, practice, records, rotation panel, weekly button, local challenge panel | VERIFIED | Playwright |
| Mobile viewport pedals and rotate hint | VERIFIED | Playwright 390×844 |
| Vehicle catalog and wheel interpolation | VERIFIED | `tests/unit/vehicle-v3.test.ts` |
| Terrain envelopes, 100 seeds per biome, career traversal | VERIFIED | `tests/unit/v5.test.ts` |
| Hidden-tab pause and resume after visibility returns | VERIFIED | `tests/unit/lifecycle.test.ts`, `docs/testing/v7-resilience.json` |
| Corrupt and unavailable local storage | VERIFIED | Unit save tests and `docs/testing/v7-resilience.json` |
| Leaving a run disposes the engine | VERIFIED | Playwright `data-engine-live` |
| Results Garage returns to the same award | VERIFIED | Playwright First Gate finish, Garage, Back, Drive again |
| Dune Gate start does not unlock Desert | VERIFIED | Playwright locked Desert and free-play Countryside adventure |
| V8 idle fuel, flow, weather, director | VERIFIED | `tests/unit/v8.test.ts` |
| Repeated menu starts keep WebGL available | VERIFIED | Playwright 10 cycles; 30-cycle script `docs/testing/v8-lifecycle.json` |

## Implemented features

| Feature | Implementation | Verification |
| --- | --- | --- |
| Countryside adventure | Implemented | Browser drive and unit terrain tests |
| Desert, Snow, Jungle, Volcanic | Implemented | Unit biome traversal; browser visual checks after unlocking maps |
| Hill Challenge, Time Trial, Practice | Implemented | Unit finish/medal tests; practice HUD checked |
| Five vehicles, brakes, tuning | Implemented | Unit catalog and tuning tests; garage UI checked |
| V3 vehicle bodies and wheels | Implemented | Garage and gameplay screenshots in `docs/testing/v3-after/` and `docs/testing/v5-after/` |
| Cosmetics | Implemented | Unit purchase test; garage UI present |
| Save v5 migration | Implemented | Unit v1/v2/v4 fixture tests and Playwright v1 load |
| Save v6 Bot Race migration | Implemented | Unit v9 race save tests |
| Bot Race 1,000 m Easy/Medium/Hard | Implemented | Playwright hold-gas finishes; screenshots in `docs/testing/v9-after/` |
| Surfaces and obstacles | Implemented | Unit surface, fairness, placement, mesh-slope, and traversal tests |
| Career, 12 challenges, mastery | Implemented | Unit unlock/settlement tests; stock jeep traversal of all 12 career seeds |
| Daily rotation | Implemented | Unit once-per-date reward test; career screen checked |
| Weekly challenge | Implemented | Unit once-only reward test; career screen checked |
| Ghosts and records | Implemented | Unit incompatible-ghost test; records screen checked |
| Adaptive quality | Implemented | Unit hysteresis/override test |
| SVG icons, coin, fuel, favicon | Implemented | Unit catalog coverage; browser HUD icon check |
| Terrain envelopes, fallback, fuel spacing | Implemented | 100-seed generator suite and career validation |
| Local challenges | Implemented | Unit cap/validation tests; browser save-and-drive of seed 42 |
| V6 racing UI | Implemented | Browser screenshots in `docs/testing/v6-after/` |
| V7 driving, camera, combo, audio, maps, and lifecycle polish | Implemented | `docs/roadmap/GAME_EVOLUTION_PROGRESS_V7.md` |
| V8 Terrain Director, Apex Flow, weather, ghost silhouette, diagnostics | Implemented | `docs/roadmap/GAME_EVOLUTION_PROGRESS_V8.md` |
| Gamepad | Implemented | Hardware test NOT RUN |
| Tire marks | Not implemented | Config flag only |
| Momentum Mastery | Not implemented | Deferred optional metric |
| Branching routes | Deferred | Terrain architecture kept a single track |
| Photo mode, save export, PWA | Deferred | Not in current build |
| V8 weather | Implemented | Deterministic gust/haze with HUD effect text |
| Second obstacle family | Deferred | Ferry family shipped first |

## Performance and device

| Item | Status |
| --- | --- |
| Low-quality draw calls under 100 | VERIFIED | V9 race low sample: Draws 54, Tris 39854, Quality low. Earlier race sample Draws 142 was over budget and was reduced. |
| 30 garage/career/restart cycles | VERIFIED | 30 cycles completed, errors `[]` |
| 30 restart cycles | VERIFIED | 30 restarts completed, errors `[]` |
| 30-minute soak | VERIFIED | V8 soak completed 1812 s, errors `[]`; overlay FPS 43–55. `docs/testing/v8-soak.json` |
| Tab visibility, resize, context loss/restore | VERIFIED | `docs/testing/v7-resilience.json` |
| 60 FPS at 1080p | UNVERIFIED | Play sample mean FPS 100 / p95 10.1 ms on this host; this is not a separate 60 Hz panel certification |
| Mid-range mobile 30 FPS | NOT RUN |
| Real touch device | NOT RUN |

## Manual notes

Browser checks on the production preview confirmed the V6 menu, garage, maps, career, settings, records, compact HUD, pause confirmation, and portrait framing. V7 after screenshots are in `docs/testing/v7-after/`. Live play finished Hill Challenge, selected Endless Adventure from Maps, and settled rewards. A later bug-pass drive reached 404 m with 50 coins, crossed a ferry, paused, opened Settings, resumed, and left to the menu. Screenshots are in `docs/testing/v7-bugpass/`. Those checks are observational, not device benchmarks.
