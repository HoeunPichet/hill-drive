# Summit Rush — Evolution Progress V3

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V3.md`](./GAME_EVOLUTION_PLAN_V3.md).

## V2 audit — 2026-12-31

| Area | Classification | Notes |
| --- | --- | --- |
| V2 mandatory gameplay, career, saves, assets | Implemented | Previous V2 checks passed again at the start of V3: `pnpm check` 0 errors, 48 unit tests. |
| Vehicle bodies | Partial | All five vehicles were stacked boxes with small cabin boxes. |
| Wheels | Partial | Black cylinders with a flat hub disc. No tread, sidewall, or rim detail. |
| Wheel animation | Partial | Suspension length and Rapier `wheelRotation` were read, but spin was applied on the tire mesh after a 90° axle rotation. |
| Garage preview | Partial | Shared `VehicleView`, but the canvas was only `h-44` and the vehicle read as a small box. |
| 60 FPS desktop | Unverified | Previous host cadence was ~32 Hz. Overlay snapshots on 2026-12-31 reported 100 FPS / 10.0 ms; this is not a full percentile sample. |
| Mobile FPS / real touch | NOT RUN | No mid-range phone was available. |

## V3 baseline — 2026-12-31, before vehicle redesign

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 48 unit tests passed |
| `pnpm build` | Menu JS 41.68 KB gzip, CSS 4.54 KB gzip, game chunk 1,684.95 KB gzip, vehicle view 139.59 KB gzip |
| Practice overlay snapshot | FPS 100, Frame 10.0 ms, Draws 80, Tris 10598, Chunks 9, Bodies 10, Quality medium |
| Before screenshots | `docs/testing/v3-before/` |

## Current status

| Phase | Feature | Priority | Dependencies | Status | Evidence | Tests | Performance impact | Known issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | Vehicle audit and reference standard | P0 | — | VERIFIED | Before garage and jeep gameplay shots in `docs/testing/v3-before/` | Baseline check/test/build | Baseline recorded | Bodies were boxes; wheels were cylinders |
| B | Vehicle body redesign | P0 | A | IMPLEMENTED | After garage/gameplay shots for all five vehicles in `docs/testing/v3-after/` | Visual browser review | Bodies merged by material | Silhouettes are still stylized and somewhat boxy |
| C | Wheel redesign and animation | P0 | A | IMPLEMENTED | Wheel close-ups in garage shots; debug contact markers in gameplay shots | `vehicle-v3.test.ts` wrap/interpolation | Shared wheel geometry | Cosmetic width does not change physics radius |
| D | Physics, handling, driving feel | P0 | B, C | IMPLEMENTED | Stock jeep countryside drive passed the former 384 m stall and reached 600 m | `obstacle-traversal.test.ts`; physics smoke test still passes | No second physics engine | Handling tweaks are modest; generator version is now 4 |
| E | Camera, presentation, feedback | P1 | D | IMPLEMENTED | Closer camera, larger garage preview, brake tone | Browser garage/drive | Garage still one canvas | Tire marks still unimplemented |
| F | Asset completeness and interface polish | P1 | E | IMPLEMENTED | Vehicle SVG icons updated; inventory lists procedural bodies/wheels | Playwright mobile viewport test passed | Menu gzip 41.94 KB | Raster thumbnails still not shipped |
| G | Performance and resource gates | P0 | Throughout | VERIFIED | Low overlay: Draws 45, Tris 6684. Medium: Draws 73, Tris 11444. High: Draws 75, Tris 11732. Soak play sample fpsMean 98.42 | Overlay samples; 20 restarts; 10-minute soak | Low draws under 100 | 60 Hz confirmation still open |
| H | Verification and production readiness | P0/P1 | All | IN PROGRESS | `pnpm check` 0 errors; 57 unit tests; 6 Playwright tests; `pnpm build` | See tests column | Build sizes recorded below | Mobile/gamepad/60 Hz confirmation still open |

## After build — 2026-12-31

| Asset | Gzip size |
| --- | --- |
| Menu JS | 41.94 KB |
| CSS | 4.56 KB |
| Garage preview JS | 1.09 KB |
| Vehicle view JS | 152.55 KB |
| Game chunk | 1,685.23 KB |

## Visual notes

- Before: yellow/orange/blue/purple boxes on black cylinders.
- After: Trail Jeep has an upright cabin, hood, grille, round lamps, spare tire, and rimmed wheels. Dune Buggy has a roll cage. Rock Crawler has a cab and cargo bed. Ridge Rally is lower with a rear wing. Crag Hauler sits higher on larger tires.
- Gameplay shots show four wheels following the terrain, with `?debug=1` contact markers.
- User-reported car/wheel quality remains open for user review.

## P0 obstacle traversability — 2026-12-31

The attached stall showed the stock Trail Jeep pitched up at 384 m on the countryside ramp. The visible ramp was a tilted plank, but the Rapier collider was an unrotated box with a vertical face. A later rotated plank still beached the jeep at gameplay speed on the climb.

The fix keeps challenging obstacles and does not raise engine force:

- Ramps are terrain-following wedges, 4.6 m long with a 0.22 m rise.
- Logs and rocks are sized to the rally wheel and clearance envelope.
- Placement is rejected on steep approaches.
- Visible ramp geometry uses the same profile as the convex hull.
- Slope clamping now uses the previous clamped sample. Generator version is 4.
- A short stuck-recovery impulse helps a grounded vehicle that holds throttle and stops.

Verified evidence:

- `pnpm check` 0 errors; 57 unit tests; 6 Playwright tests; `pnpm build`.
- Stock jeep countryside browser drive passed 384 m and reached 600 m before the generator bump.
- After the slope-clamp and generator 4 change, a stock jeep countryside drive again passed 384 m and reached 478 m at 56 km/h.
- Stock Ridge Rally passed the countryside ramp and log.
- Stock jeep Desert drive reached 336 m.

## Known limitations

- Vehicle art is original procedural geometry, not authored GLB models.
- 60 FPS desktop confirmation, mid-range mobile FPS, real phone touch, and gamepad hardware remain unverified or NOT RUN.
- Tire marks, branching routes, PWA, photo mode, and save export remain unimplemented or deferred.
