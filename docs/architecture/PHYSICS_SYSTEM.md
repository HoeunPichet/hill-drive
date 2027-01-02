# Physics system

Physics uses `@dimforge/rapier3d-compat` 0.21. The installed API was checked against `DynamicRayCastVehicleController`.

## World

- Gravity is `-18` on Y.
- World timestep matches the fixed 60 Hz loop.
- Terrain chunks are static trimesh colliders built from the same samples as the visual mesh.
- Active physics chunks stay bounded by the terrain window.

## Vehicle

`src/game/physics/vehicle.ts` spawns a dynamic chassis with:

- translation locked on Z. In steered runs the place across the road is set by the steering layer
- rotation locked on X and Y
- `constrainPlanar()` reapplied after every physics step so a leaked Rapier lock cannot leave the chassis rolled, yawed, or drifted off Z
- CCD enabled
- center-of-mass offset from vehicle tuning
- four raycast wheels

Drive uses Rapier engine force, brake, and friction slip. Each vehicle has its own torque curve, top speed, mass, suspension, and air torque.

Wheel mounts are shared by physics and rendering through `wheelLayout()`. Visual wheels read chassis connection, suspension length, spin, and contact from the raycast controller. Cosmetic wheel styles change width and rim look only.

V3 handling tweaks stayed small: Trail Jeep brake force 36 → 38 and suspension relaxation 3.5 → 3.7; Dune Buggy relaxation 3.0 → 3.15. V4 keeps those vehicle values. Generator version 5 versions records because ferry obstacles change course identity.

Cars use a box chassis. Motorcycles use a hull with a shorter nose and a cut lower corner, so an edge that the front wheel is climbing does not stop the frame; the rear stays square because it limits wheelies. Held throttle that is not an intentional wheelie also gets a mild nose-down recovery, because a lifted front wheel let a log or rock hit the chassis. V7 handling keeps the same engine-force values. Keyboard and touch throttle/brake ramp over a few physics steps. Reverse starts only after the vehicle is nearly stopped. Speed-dependent slip remains, with a slightly smaller grip reduction. Suspension compression and relaxation rose modestly for landing stability. Airborne throttle and brake still pitch the vehicle; with no pitch input the chassis applies a small leveling torque. Held throttle uses a ramped air-authority curve, a settle assist, and a grounded wheelie limiter so stock and upgraded vehicles can survive mandatory crests without removing intentional flips. Dune Buggy and Crag Hauler centers of mass sit slightly lower so upgraded launches stay recoverable.

| Save ID | Display name | Handling identity |
| --- | --- | --- |
| `ridge-runner` | Trail Jeep | Balanced starter |
| `summit-buggy` | Dune Buggy | Higher top speed and air control, less climb stability |
| `peak-hauler` | Rock Crawler | Stronger low-speed torque and suspension, lower top speed |
| `rally-car` | Ridge Rally | Faster launch and top speed, less clearance |
| `monster-truck` | Crag Hauler | More travel and clearance, higher rollover risk |

Upgrades scale engine, tires/grip, suspension, brakes, and fuel. Tuning presets apply bounded multipliers and do not replace upgrade levels. Cosmetic paint and wheels do not change physics.

## Steering and contact (V16)

Races, Endless Adventure, Time Trial, Practice, Cargo, Treasure, expeditions, and the festival are steered. Hill Challenge, the career, own courses, the Academy, and the Stunt Arena are not: they are Classic Hill Climb, with the old track, keys, and physics. `isSteered()` in `modes/modes.ts` decides.

The engine still owns X, Y, and pitch, with the body locked to its plane. Steering adds a second, small state for each vehicle and never frees the locks. Terrain height stays a function of x alone, so colliders, envelopes, and course checks are unchanged, and the ground mesh is only wider. A free 3D body was rejected: it would need new terrain, new checks for every course, and new tuning for 11 vehicles, and it would end the hill-climb handling.

| Module | Job |
| --- | --- |
| `terrain/corridor.ts` | Where the road lies, how wide it is, and where obstacles and boulders stand on it. A pure function of seed, biome, and x |
| `physics/steering.ts` | Place, sideways speed, nose angle, roll, and balance of one vehicle, with values for each kind of vehicle |
| `physics/contact.ts` | Contact between racers and with boulders, and the slipstream |
| `physics/steered.ts` | Joins both to the rigid body: one step before the engine, one after it |
| `race/lines.ts` | How a rival picks its line. It gets a wheel to turn and nothing else |

Order in a step: pedals, `steerStep()`, engine step, `contactStep()`, which also replaces `constrainPlanar()`.

- The largest steering angle falls with speed. Sideways grip depends on surface, weather, and verge. In the air 16% of it is left.
- Contact is solved as turned boxes with an impulse by mass, so momentum is kept. Below 2.2 m/s it only pushes. What a vehicle feels is its own change of speed, divided by its steadiness: first it is unsettled, then it spins for 0.85 s, and after a far heavier blow it rolls and is revived.
- Nobody gains speed from contact that the other did not lose, and there is no reward for it.
- After a revival a racer cannot be touched for 1.4 s, and longer if it is still inside somebody. Racers that stay nose to tail for 1.1 s pass through each other for 0.7 s. Finished and reviving racers are protected.
- `freeLine()` brings a racer back beside others and not in front of a boulder.
- The slipstream gives at most 12% engine and 5.5% top speed, by the same rule for the player and rivals.
- The edge of the ground is a soft bank that turns a vehicle back.
- Side roads are narrow: 2.9 m to each side, no boulders, no verge.

Solo and race steps stay separate paths (`stepPhysics()` and `stepRacePhysics()`), and both call the same steering functions.

## Surfaces

`src/game/terrain/surfaces.ts` defines grass, sand, ice, mud, and rock. Each profile has bounded grip and rolling resistance. Surface choice is deterministic from seed, biome, and distance. Biome grip still multiplies the result. Speed-dependent slip remains in the drive step. V8 weather can apply a small deterministic grip or rolling change after 48 m. Gusts use grip 0.96 and rolling 1.04. Haze uses grip 0.98 and rolling 1.02. The opening stretch stays Clear.

## Terrain fairness

`src/game/terrain/envelopes.ts` derives grade, step, curvature, obstacle rise, landing, grip, and fuel-gap limits from vehicle clearance, torque, grip, and suspension. Course envelopes take the tighter of the starter Trail Jeep and Ridge Rally limits, then tighten further on snow, desert, and jungle.

`src/game/terrain/height.ts` blends a safe opening, then generates biome-specific hills in recovery, rhythm, technical, rolling, and stunt sections. Slope is clamped against the previous sample. Chunks that still exceed the envelope are smoothed and reclamped. The height cache keeps at most 8 seed/biome/mode keys.

`src/game/terrain/validate.ts` checks seams, grade, curvature, obstacle fairness, and fuel spacing. A representative near-vertical fixture (`rise 1.35`, `run 0.45`) is steeper than the course envelope.

Solid obstacles use the same profile for rendering and Rapier colliders. Ramps are terrain-following wedges with a 4.6 m length and 0.22 m rise. Trail-goal jumps are a separate kind: 13.5 m long and 1.5 m high with a shaped landing, in free Adventure and Bot Race only. Logs use radius 0.09 and rocks expose 0.11 m. Placement is rejected on slopes above 0.28 or when the combined ramp slope exceeds 0.46. Career seeds may spawn validated mild obstacles after chunk 3, in addition to authored ferries. Practice skips solid obstacles.

Stuck recovery remains available on the practice course only. Seeded challenges do not receive a silent recovery impulse.

Generator version is `8` in `src/game/terrain/biomes.ts`. Career challenge seeds use a milder slope and jump scale so starter-vehicle courses stay finishable.

Moving ferries are kinematic cuboids. Each physics step sets the next Y from `ferryHeight()`, a bounded sine around the deck rest height. Ferries spawn only on flatter ground, with a nearby placement search if the first sample is too steep. Open Trail (`seed 111`) and Soft Hands (`seed 231`) place one authored ferry. Adventure courses may place ferries from chunk 4 onward.

Fuel placement retries flatter samples and guarantees a pickup if the previous two chunks had none.

## Limits

This is a constrained raycast vehicle, not a full damage or drivetrain simulation. Cross-platform physics replay is not assumed to be deterministic.
