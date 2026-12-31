# Physics system

Physics uses `@dimforge/rapier3d-compat` 0.21. The installed API was checked against `DynamicRayCastVehicleController`.

## World

- Gravity is `-18` on Y.
- World timestep matches the fixed 60 Hz loop.
- Terrain chunks are static trimesh colliders built from the same samples as the visual mesh.
- Active physics chunks stay bounded by the terrain window.

## Vehicle

`src/game/physics/vehicle.ts` spawns a dynamic chassis with:

- translation locked on Z
- rotation locked on X and Y
- CCD enabled
- center-of-mass offset from vehicle tuning
- four raycast wheels

Drive uses Rapier engine force, brake, and friction slip. Each vehicle has its own torque curve, top speed, mass, suspension, and air torque.

Wheel mounts are shared by physics and rendering through `wheelLayout()`. Visual wheels read chassis connection, suspension length, spin, and contact from the raycast controller. Cosmetic wheel styles change width and rim look only.

V3 handling tweaks stayed small: Trail Jeep brake force 36 → 38 and suspension relaxation 3.5 → 3.7; Dune Buggy relaxation 3.0 → 3.15. V4 keeps those vehicle values. Generator version 5 versions records because ferry obstacles change course identity.

| Save ID | Display name | Handling identity |
| --- | --- | --- |
| `ridge-runner` | Trail Jeep | Balanced starter |
| `summit-buggy` | Dune Buggy | Higher top speed and air control, less climb stability |
| `peak-hauler` | Rock Crawler | Stronger low-speed torque and suspension, lower top speed |
| `rally-car` | Ridge Rally | Faster launch and top speed, less clearance |
| `monster-truck` | Crag Hauler | More travel and clearance, higher rollover risk |

Upgrades scale engine, tires/grip, suspension, brakes, and fuel. Tuning presets apply bounded multipliers and do not replace upgrade levels. Cosmetic paint and wheels do not change physics.

## Surfaces

`src/game/terrain/surfaces.ts` defines grass, sand, ice, mud, and rock. Each profile has bounded grip and rolling resistance. Surface choice is deterministic from seed, biome, and distance. Biome grip still multiplies the result. Speed-dependent slip remains in the drive step.

## Terrain fairness

`src/game/terrain/height.ts` blends a safe opening, then generates biome-specific hills. Slope is clamped against the previous clamped sample so mesh neighbors cannot exceed the biome cap. Pickups retry placement when the local slope is too steep.

Solid obstacles use the same profile for rendering and Rapier colliders. Ramps are terrain-following wedges with a 4.6 m length and 0.22 m rise. Logs use radius 0.09 and rocks expose 0.11 m. Placement is rejected on slopes above 0.28 or when the combined ramp slope exceeds 0.46. If a grounded vehicle holds throttle and stays nearly stopped for 0.9 s, a small recovery impulse helps it leave a climb or obstacle without raising engine force.

Generator version is `5` in `src/game/terrain/biomes.ts`. Career challenge seeds use a milder slope and jump scale so starter-vehicle courses stay finishable. Practice uses a gentler heightfield and skips solid obstacles.

Moving ferries are kinematic cuboids. Each physics step sets the next Y from `ferryHeight()`, a bounded sine around the deck rest height. Ferries spawn only on flatter ground, with a nearby placement search if the first sample is too steep. Open Trail (`seed 111`) and Soft Hands (`seed 231`) place one authored ferry. Adventure courses may place ferries from chunk 4 onward.

## Limits

This is a constrained raycast vehicle, not a full damage or drivetrain simulation. Cross-platform physics replay is not assumed to be deterministic.
