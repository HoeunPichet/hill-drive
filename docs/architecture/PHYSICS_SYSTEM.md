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

| Save ID | Display name | Handling identity |
| --- | --- | --- |
| `ridge-runner` | Trail Jeep | Balanced starter |
| `summit-buggy` | Dune Buggy | Higher top speed and air control, less climb stability |
| `peak-hauler` | Rock Crawler | Stronger low-speed torque and suspension, lower top speed |

Upgrades scale engine, grip, suspension, and fuel. Cosmetic paint and wheels do not change physics.

## Surfaces

Biome grip multiplies wheel friction. Snow can apply a further icy-patch reduction. Speed-dependent slip reduces grip under heavy throttle or braking.

## Terrain fairness

`src/game/terrain/height.ts` blends a safe opening, then generates biome-specific hills. Slope is clamped per biome. Pickups retry placement when the local slope is too steep.

Generator version is `2` in `src/game/terrain/biomes.ts`.

## Limits

This is a constrained raycast vehicle, not a full damage or drivetrain simulation. Cross-platform physics replay is not assumed to be deterministic.
