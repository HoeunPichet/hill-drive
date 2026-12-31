# Rendering system

Rendering uses Three.js 0.188 directly. There is no scene graph framework.

## Scene

`WorldView` owns the gameplay renderer, lights, sky, distant mountains, terrain chunks, pickups, finish gate, and particles.

- Terrain uses vertex colors from the active biome and surface profile.
- Decorations are instanced and recycled with chunks.
- Desert and volcanic biomes use rocks. Countryside, snow, and jungle use trees or pines.
- Coins are gold discs with a rim and summit mark. Fuel cans have a cap, handle, and stripe.
- Obstacles reuse shared log, rock, ramp, and puddle geometry.
- A sky sphere uses a simple top/bottom gradient.
- Particles are pooled and disabled on the low preset.

## Camera

`FollowCamera` uses speed-dependent look-ahead. Landing can add restrained shake. Settings can disable shake and enable reduced motion.

## Vehicles

`VehicleView` builds original low-poly meshes per archetype, including rally and monster truck. Wheels follow Rapier suspension length and spin. Garage preview uses the same vehicle view on a separate canvas, loaded on demand, and capped near 30 Hz. It does not run during active gameplay.

Adaptive quality can change pixel ratio, shadows, and decorative cost with hysteresis. It does not change physics. A `?perf=1` query flag enables the runtime overlay on production builds for measurement.

## Quality presets

| Preset | Pixel ratio cap | Shadows | Particles | Tire marks flag |
| --- | --- | --- | --- | --- |
| Low | 1.15 | off | 0 | off |
| Medium | 1.5 | on | 28 | off |
| High | 2.0 | on | 48 | on |

Tire marks are flagged in config for high quality but are not currently drawn.

Quality changes pixel ratio, shadows, decoration density, fog distance, and particles. It does not change physics.

## Loading

The menu bundle does not include the gameplay engine. `Game` and the garage preview are dynamic imports. The Rapier compatibility build inlines WASM into the game chunk.
