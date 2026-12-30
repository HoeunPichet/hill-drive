# Test checklist

Status date: 2026-12-30.

## Automated

| Item | Status | Evidence |
| --- | --- | --- |
| `pnpm check` | VERIFIED | 0 errors, 0 warnings |
| Unit tests | VERIFIED | 34 passed |
| Production build | VERIFIED | `pnpm build` succeeded |
| Browser startup and drive | VERIFIED | Playwright |
| Pause, resume, restart | VERIFIED | Playwright |
| Garage purchase and mute persistence | VERIFIED | Playwright, including v1 fixture load |
| Map select and extra settings | VERIFIED | Playwright |

## Implemented features

| Feature | Implementation | Verification |
| --- | --- | --- |
| Countryside adventure | Implemented | Browser drive and unit terrain tests |
| Desert and Snow Highlands | Implemented | Browser visual check after unlocking maps |
| Hill Challenge and Time Trial | Implemented | Unit finish/medal tests; challenge HUD checked in browser |
| Three vehicles and upgrades | Implemented | Unit catalog tests; garage UI checked |
| Cosmetics | Implemented | Unit purchase test; garage UI present |
| Save v2 migration | Implemented | Unit v1 fixture test and Playwright v1 load |
| Clean landing and stunt chains | Implemented | Unit scoring tests |
| Achievements | Implemented | Unit idempotent unlock test |
| Keyboard remap and input restore | Implemented | Unit mapping test; restart hold check |
| Gamepad | Implemented | Hardware test NOT RUN |
| Tire marks | Not implemented | Config flag only |
| Momentum Mastery | Not implemented | Deferred optional metric |
| Ghosts, PWA, weather, photo mode | Deferred | Not in current build |

## Performance and device

| Item | Status |
| --- | --- |
| 20 restart cycles | VERIFIED on this desktop session |
| 10-minute soak | VERIFIED on this desktop session |
| 60 FPS at 1080p | UNVERIFIED; host cadence measured ~32 Hz |
| Mid-range mobile 30 FPS | NOT RUN |
| Real touch device | NOT RUN |

## Manual notes

Browser checks on the production preview confirmed menu, maps, challenge HUD, garage preview, settings, countryside driving, desert visuals, and snow visuals. Those checks are observational, not device benchmarks.
