# Architecture overview

Summit Rush is a single-player 3D hill-climbing game that runs entirely in the browser. The production build is static files. Persistence uses IndexedDB in the player’s browser.

## Runtime split

Svelte owns screens, HUD snapshots, garage, maps, and settings. The simulation is independent of Svelte reactivity.

```text
src/
  app/            Svelte screens and navigation
  game/
    core/         lifecycle, fixed timestep, Game orchestrator
    rendering/    Three.js scene, camera, quality, garage preview
    physics/      Rapier world and raycast vehicle
    terrain/      seeded heightfield, biomes, chunk meshes
    gameplay/     fuel, pickups, scoring, run rules
    modes/        adventure, challenge, time trial, practice
    progression/  achievements, career challenges, ghosts
    effects/      pooled particles
    input/        keyboard, touch, gamepad
    audio/        procedural Web Audio
  storage/        versioned IndexedDB save slot
  shared/         tuning, types, math
```

## Main flow

1. `src/main.ts` mounts `App.svelte`.
2. The app loads the local save and shows the menu.
3. Starting a run lazy-loads `Game` and Rapier WASM.
4. `Game` owns the single `requestAnimationFrame` loop, physics world, renderer, input, and audio.
5. HUD snapshots publish at 8 Hz. Run results settle once through the save slot.

## Implementation decisions

- Direct Three.js, no rendering framework.
- Rapier 3D compatibility build with `DynamicRayCastVehicleController`.
- 2.5D driving: X forward, Y vertical, Z / roll / yaw locked.
- Terrain visuals and collision come from the same height samples.
- Chunks stream ahead of and behind the vehicle and stay bounded.
- Tuning lives in data files rather than UI code.
- Existing vehicle IDs (`ridge-runner`, `summit-buggy`, `peak-hauler`) were kept so older saves still load. Display names are Trail Jeep, Dune Buggy, and Rock Crawler. V2 adds `rally-car` (Ridge Rally) and `monster-truck` (Crag Hauler).
- Career is a progression layer over the existing modes. Practice awards no currency.
- Save schema is version 4, with migrations from versions 0–3.
- Generator version is 5. Moving ferries are kinematic decks stepped at 60 Hz.
- Weekly challenges use local ISO week keys `YYYY-Www`.

## Related documents

- [TECH_STACK.md](./TECH_STACK.md)
- [GAME_ENGINE.md](./GAME_ENGINE.md)
- [PHYSICS_SYSTEM.md](./PHYSICS_SYSTEM.md)
- [RENDERING_SYSTEM.md](./RENDERING_SYSTEM.md)
- [SAVE_SYSTEM.md](./SAVE_SYSTEM.md)
