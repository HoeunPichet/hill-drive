# Summit Rush — Evolution Progress V2

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V2.md`](./GAME_EVOLUTION_PLAN_V2.md).

## V1 audit — 2026-12-30

| Area | Classification | Notes |
| --- | --- | --- |
| Driving, camera, input restore | Implemented, partially verified | Automated input tests passed. Manual handling notes remain separate. |
| Three vehicles, garage, save v2 | Verified | Migration fixture and garage persistence tests passed. |
| Countryside, desert, snow | Implemented | Browser map screen checked. |
| Adventure, challenge, time trial | Implemented | Finish and medal unit tests passed. |
| Gamepad | Implemented but unverified | Hardware gamepad testing NOT RUN. |
| Tire marks | Missing | High-quality flag exists; marks are not drawn. |
| Momentum Mastery | Missing | Not implemented in V1. |
| Ghosts, PWA, weather, photo mode, save export | Deferred | Optional V1 items. Ghosts were later implemented in V2. |
| Coin visual | Partial at audit | Was a plain gold cylinder. Replaced in V2. |
| Fuel visual | Partial at audit | Was a red box. Replaced in V2. |
| UI icons | Missing at audit | Replaced with original SVG icons in V2. |
| 60 FPS desktop | Unverified | Host `requestAnimationFrame` cadence is about 32 Hz. |
| Mobile FPS / real touch | NOT RUN | No mid-range phone was available. |

## V2 baseline — 2026-12-30, before V2 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors |
| `pnpm test` | 34 unit tests passed |
| `pnpm build` | Menu JS 30.42 KB gzip, CSS 4.30 KB gzip, game chunk 1,680.39 KB gzip, vehicle view 139.13 KB gzip |
| `pnpm test:e2e` | 4 browser tests passed |
| 1080p headed Chromium play sample | 32.00 FPS mean, frame p50 31.2 ms, p95 31.6 ms, p99 31.7 ms, distance 79 m, heap 18.6 MB |
| Draw calls / triangles | NOT RUN; production overlay was disabled |
| Mid-range mobile | NOT RUN |
| 60 FPS desktop | Unconfirmed on this ~32 Hz host |

Method: production preview at `http://127.0.0.1:4173`, headed Chromium, 1920×1080, countryside adventure, 1.5 s warm-up, 1.5 s gas, then 4 s of `requestAnimationFrame` samples.

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Audit | V1 review and V2 baseline | P0 | — | VERIFIED | Checks above | Baseline check/test/build/e2e | Baseline recorded | 32 Hz host |
| A | Driving, surfaces, practice, reliability | P0 | Audit | VERIFIED | Surface HUD, practice course, eased career seeds | Unit surface/practice tests; Playwright practice HUD | No extra runtime dependency | Hold-gas soak samples previously lingered near 226 m; later 18 s sample reached 278 m |
| F | UX, mobile, adaptive quality | P0/P1 | A | VERIFIED | Menu, settings, mobile HUD screenshots | Playwright mobile viewport; unit adaptive override | Adaptive dropped to low on this ~32 Hz host | Real phone NOT RUN |
| G | Asset audit and collectible/HUD assets | P1 | Audit | VERIFIED | Coin disc/rim/mark, fuel can, SVG HUD icons, favicon | Unit icon coverage; browser HUD SVG check | Shared geometry; menu JS 41.68 KB gzip | Raster thumbnails not shipped; SVG silhouettes used |
| B | Jungle, volcanic, obstacles, scenery | P1 | A | VERIFIED | Jungle and volcanic screenshots; obstacle fairness tests | Unit biome/obstacle tests | Jungle 89 draws / 11,296 tris; volcanic 85 / 12,494 on low | Branching routes deferred |
| C | Rally car, monster truck, tuning, garage | P1 | A | VERIFIED | Garage preview, brakes, tuning presets | Unit tuning bounds; garage Playwright | Vehicle view chunk unchanged at 139.59 KB gzip | Vehicle feel comparison is observational |
| D | Career, 12 challenges, tutorial, mastery | P1 | B, C | VERIFIED | Career screen; starter jeep playtests completed all 12 | Unit unlock/settlement; Playwright career start | Career seeds skip solid obstacles | Medal thresholds tuned on this desktop session |
| G | Full visual coverage and verification | P1 | B, C, D | VERIFIED | Asset inventory; desktop/mobile screenshots | Icon unit test; visual review | Low-quality draws stayed under 100 in recorded samples | Tire marks still unimplemented |
| E | Ghosts, records, daily rotation | P2 | Mandatory work | VERIFIED | Records screen; rotation panel; ghost compatibility tests | Unit ghost/rotation tests | Ghost is one translucent mesh | PWA, photo mode, save export deferred |
| Verify | Soak, docs, performance comparison | P0 | All mandatory | VERIFIED | Final soak: 20 restarts and 10 minutes, no page errors | 48 unit tests, 6 e2e tests | Soak overlay Draws 83–93, Tris 11480–12872 | 60 FPS unconfirmed; hold-gas soak often ended near 226 m |

## Latest automated checks — 2026-12-30

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 48 unit tests passed |
| `pnpm build` | Menu JS 41.68 KB gzip, CSS 4.47 KB gzip, game chunk 1,684.95 KB gzip, vehicle view 139.59 KB gzip |
| `pnpm test:e2e` | 6 browser tests passed |
| 1080p countryside sample after 18 s gas | Distance 278 m, overlay FPS 32, Draws 85, Tris 11400, Chunks 12, Bodies 18, Quality low |
| Jungle sample | Draws 89, Tris 11296, Quality low |
| Volcanic sample | Draws 85, Tris 12494, Quality low |

Career playtests with the starter jeep and no purchases completed all 12 challenges in at least one verified run during this session. Hold-gas completed several finish courses; paced driving was used where hold-gas rolled the vehicle.

## Deferred

- Branching challenge routes
- Tire marks
- Momentum Mastery
- PWA, weather, photo mode, save export/import
- Real-device mobile and gamepad hardware verification
