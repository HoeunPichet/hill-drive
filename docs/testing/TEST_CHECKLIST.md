# Test checklist

Status date: 2026-12-31.

## Automated

| Item | Status | Evidence |
| --- | --- | --- |
| `pnpm check` | VERIFIED | 0 errors, 0 warnings |
| Unit tests | VERIFIED | 77 passed |
| Production build | VERIFIED | `pnpm build` succeeded |
| Browser startup and drive | VERIFIED | Playwright |
| Pause, resume, restart | VERIFIED | Playwright |
| Garage purchase and mute persistence | VERIFIED | Playwright, including v1 fixture load |
| Map select and extra settings | VERIFIED | Playwright |
| Career start, practice, records, rotation panel, weekly button, local challenge panel | VERIFIED | Playwright |
| Mobile viewport pedals and rotate hint | VERIFIED | Playwright 390×844 |
| Vehicle catalog and wheel interpolation | VERIFIED | `tests/unit/vehicle-v3.test.ts` |
| Terrain envelopes, 100 seeds per biome, career traversal | VERIFIED | `tests/unit/v5.test.ts` |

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
| Surfaces and obstacles | Implemented | Unit surface, fairness, placement, mesh-slope, and traversal tests |
| Career, 12 challenges, mastery | Implemented | Unit unlock/settlement tests; stock jeep traversal of all 12 career seeds |
| Daily rotation | Implemented | Unit once-per-date reward test; career screen checked |
| Weekly challenge | Implemented | Unit once-only reward test; career screen checked |
| Ghosts and records | Implemented | Unit incompatible-ghost test; records screen checked |
| Adaptive quality | Implemented | Unit hysteresis/override test |
| SVG icons, coin, fuel, favicon | Implemented | Unit catalog coverage; browser HUD icon check |
| Terrain envelopes, fallback, fuel spacing | Implemented | 100-seed generator suite and career validation |
| Local challenges | Implemented | Unit cap/validation tests; browser save-and-drive of seed 42 |
| Gamepad | Implemented | Hardware test NOT RUN |
| Tire marks | Not implemented | Config flag only |
| Momentum Mastery | Not implemented | Deferred optional metric |
| Branching routes | Deferred | Terrain architecture kept a single track |
| PWA, weather, photo mode, save export | Deferred | Not in current build |
| Second obstacle family | Deferred | Ferry family shipped first |

## Performance and device

| Item | Status |
| --- | --- |
| Low-quality draw calls under 100 | VERIFIED | V5 Open Trail sample: Draws 43, Tris 6924, Quality low |
| 30 garage/career/restart cycles | VERIFIED | 30 cycles completed, errors `[]` |
| 30 restart cycles | VERIFIED | 30 restarts completed, errors `[]` |
| 30-minute soak | VERIFIED | Final-build soak completed, errors `[]`; live samples mostly FPS 100; later samples included empty results HUD and FPS dips to 50–82 |
| 60 FPS at 1080p | UNVERIFIED | Overlay samples reported FPS 50 / 20.0 ms and earlier FPS 100 / 10.0 ms on this host; this is not a separate 60 Hz panel certification |
| Mid-range mobile 30 FPS | NOT RUN |
| Real touch device | NOT RUN |

## Manual notes

Browser checks on the production preview confirmed menu, garage upgrade comparisons, Open Trail ferry passage to 600 m, local challenge finish, results next-stage guidance, and 390×844 pedals. Before screenshots are in `docs/testing/v5-before/`. After screenshots are in `docs/testing/v5-after/`. Those checks are observational, not device benchmarks.
