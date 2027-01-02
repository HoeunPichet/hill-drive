# Rendering system

Rendering uses Three.js 0.188 directly. There is no scene graph framework.

## Scene

`WorldView` owns the gameplay renderer, lights, sky, distant mountains, terrain chunks, pickups, finish gate, and particles. Disposing a run releases chunk extras, the finish gate, ghost mesh, water, mountains, and the shadow map along with the shared materials.

- Terrain uses vertex colors from the active biome and surface profile.
- Decorations are instanced and recycled with chunks.
- Desert and volcanic biomes use rocks. Countryside, snow, and jungle use trees or pines.
- Coins are gold discs with a rim and summit mark. Fuel cans have a cap, handle, and stripe. Live pickups render through instanced meshes.
- Distant mountains and the finish gate merge into single meshes.
- Logs, rocks, and puddles reuse shared geometry. Ramps build a wedge from the same terrain-following profile as the physics hull.
- Ferries use a deck, rails, amber stripe, posts, and a small flag. The deck follows the kinematic physics height; posts stay near the rest height so the lift reads clearly.
- `backdrop.ts` draws the gradient sky, sun or moon, stars, clouds, and two parallax ridge lines. The garage stage and the menu use the same class.
- Roadside ground is a vertex-coloured strip sampled from the driving line, with an apron behind the start line. Instanced posts mark the track edge, and painted zones with boards mark course events.
- Particles are pooled. The low preset keeps a small pool of 10 so landing and slip dust still appear.

## Camera

`FollowCamera` uses a 50° FOV and a 10.4 side offset in landscape so the vehicle and upcoming terrain stay readable. Aspects below 1.2, which covers phones and tablets held upright, use FOV 70 and a 16.2 side offset, with a shorter look-ahead, so the vehicle stays in frame on narrow phones. Bot Race pulls the camera farther back and higher, looks at the player lane, and keeps a shorter look-ahead so the pack stays readable. Speed-dependent look-ahead remains bounded, and `lookAheadFor()` is the only place that computes it, so the camera aims at the road height it was given. The camera also lifts toward upcoming crest height so the next hill stays visible. Landing shake is capped at 0.2. Settings can disable shake and enable reduced motion. Steered runs use a second view from behind and to one side (`setChase()`): it follows the vehicle across the road with a delay, looks into the next bend, widens with speed, and sits closer to the driving line on upright phones. Reduced motion removes the widening and the shake. Camera-side decorations sit farther from the driving line so trees and rocks are less likely to hide the vehicle.

## Vehicles

`VehicleView` builds original procedural bodies per archetype in `vehicleModels.ts` and a shared wheel assembly in `wheelMesh.ts`. Bodies merge paint, dark trim, glass, lamps, and metal into one mesh per material. Wheels share tire, rim, and disc geometry across the four mounts. Low quality merges the body into one vertex-colored mesh, instances the four tires, and hides rims, discs, and struts. Adaptive quality rebuilds live vehicle views so a drop to low actually reduces draw calls.

Wheel contract:

- Chassis-local mounts come from `wheelLayout()`.
- Each wheel has a mount group for suspension travel and a spin group for axle rotation.
- Visual radius matches the physics `wheelRadius`. Cosmetic width does not change that radius.
- Rapier `wheelRotation`, suspension length, and contact state drive the pose.
- Rendering interpolates wheel pose and wrapped spin between 60 Hz snapshots.
- Garage preview uses the same `VehicleView` at rest pose, with a larger canvas and drag-to-orbit. The menu reuses that preview at 30 Hz and stops it when the menu is left. Reduced motion disables auto-orbit.

`?debug=1` shows contact markers, a terrain collider wireframe, and a diagnostics overlay with seed, contacts, suspension, geometry/texture counts, and course validation. `?perf=1` enables the runtime overlay on production builds. Camera-side decorations sit farther from the driving line. The personal-best ghost is a translucent vehicle silhouette offset toward the camera so it stays readable beside the player.

Adaptive quality can change pixel ratio, shadows, and decorative cost with hysteresis. It does not change physics.

## Quality presets

| Preset | Pixel ratio cap | Shadows | Particles | Tire marks flag |
| --- | --- | --- | --- | --- |
| Low | 1.15 | off | 10 | off |
| Medium | 1.5 | on | 28 | off |
| High | 2.0 | on | 48 | on |

Tire marks are flagged in config for high quality but are not currently drawn.

Quality changes pixel ratio, shadows, decoration density, fog distance, and particles. It does not change physics.

## Loading

The menu bundle does not include the gameplay engine. `Game` and the vehicle preview are dynamic imports. The Rapier compatibility build inlines WASM into the game chunk.
