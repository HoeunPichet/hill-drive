# Test checklist

Status date: 2026-12-30.

## Automated

| Item | Status | Evidence |
| --- | --- | --- |
| `pnpm check` | VERIFIED | 0 errors, 0 warnings |
| Unit tests | VERIFIED | 48 passed |
| Production build | VERIFIED | `pnpm build` succeeded |
| Browser startup and drive | VERIFIED | Playwright |
| Pause, resume, restart | VERIFIED | Playwright |
| Garage purchase and mute persistence | VERIFIED | Playwright, including v1 fixture load |
| Map select and extra settings | VERIFIED | Playwright |
| Career start, practice, records, rotation panel | VERIFIED | Playwright |
| Mobile viewport pedals and rotate hint | VERIFIED | Playwright 390×844 |

## Implemented features

| Feature | Implementation | Verification |
| --- | --- | --- |
| Countryside adventure | Implemented | Browser drive and unit terrain tests |
| Desert, Snow, Jungle, Volcanic | Implemented | Browser visual checks after unlocking maps |
| Hill Challenge, Time Trial, Practice | Implemented | Unit finish/medal tests; practice HUD checked |
| Five vehicles, brakes, tuning | Implemented | Unit catalog and tuning tests; garage UI checked |
| Cosmetics | Implemented | Unit purchase test; garage UI present |
| Save v3 migration | Implemented | Unit v1/v2 fixture tests and Playwright v1 load |
| Surfaces and obstacles | Implemented | Unit surface, fairness, and placement tests |
| Career, 12 challenges, mastery | Implemented | Unit unlock/settlement tests; starter jeep completed all 12 in playtests |
| Daily rotation | Implemented | Unit once-per-date reward test; career screen checked |
| Ghosts and records | Implemented | Unit incompatible-ghost test; records screen checked |
| Adaptive quality | Implemented | Unit hysteresis/override test; host dropped to low because cadence is ~32 Hz |
| SVG icons, coin, fuel, favicon | Implemented | Unit catalog coverage; browser HUD icon check |
| Gamepad | Implemented | Hardware test NOT RUN |
| Tire marks | Not implemented | Config flag only |
| Momentum Mastery | Not implemented | Deferred optional metric |
| Branching routes | Deferred | Terrain architecture kept a single track |
| PWA, weather, photo mode, save export | Deferred | Not in current build |

## Performance and device

| Item | Status |
| --- | --- |
| 20 restart cycles | VERIFIED on this desktop session; no console errors |
| 10-minute soak | VERIFIED on this desktop session; no console errors |
| 60 FPS at 1080p | UNVERIFIED; host cadence measured ~32 Hz |
| Mid-range mobile 30 FPS | NOT RUN |
| Real touch device | NOT RUN |

## Manual notes

Browser checks on the production preview confirmed menu, career, maps, garage, settings, countryside driving, jungle visuals, and volcanic visuals. Coins and fuel cans were distinguishable at gameplay camera distance. Those checks are observational, not device benchmarks.
