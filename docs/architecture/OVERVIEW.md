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
    terrain/      seeded heightfield, biomes, envelopes, chunk meshes
    gameplay/     fuel, pickups, scoring, run rules
    modes/        adventure, challenge, time trial, practice, race
    race/         Bot Race config, bots, revival, ranking, rewards
    progression/  achievements, career challenges, ghosts, local challenges
    joy/          adventure encounters, Festival, Expedition, moments, rival stories
    uncharted/    contracts, mastery, Summit Lab, share strings, route choices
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
- Save schema is version 10, with migrations from versions 0–9. Version 6 adds Bot Race configuration and local race records. Version 7 adds Quick Play memory, the last race seed, and named race presets. Version 8 adds Summit Championship, cosmetic collection, driver portraits, time of day, and trophies. Version 9 adds Joy state for Festival, Expedition, rival stories, and adventure seed variety. Version 10 adds Uncharted state for contracts, mastery, and Summit Lab.
- Generator version is 8. Terrain envelopes, chunk validation, and a deterministic fallback keep mandatory routes within starter and rally limits. Jump faces stay wide enough for starter and rally traversal.
- Weekly challenges use local ISO week keys `YYYY-Www`.
- Local challenges reuse validated seeds. They do not award career, daily, or weekly rewards.
- V6 player-facing screens share semantic CSS tokens and racing layouts in `src/app.css`. The menu lazy-loads the same vehicle preview used by the garage and disposes it on leave.
- Pause restart and garage spending ask for confirmation. R still requests restart through the existing game event path.
- V7 keeps the V6 interface and adds throttle/brake ramping, landing stability, crest camera look-ahead, combo feedback, and a small low-quality particle pool. Engine force values were not raised to hide terrain problems.
- Hidden tabs pause a running session and resume it when the tab is visible again, unless the player had already paused. WebGL context loss opens the pause menu. IndexedDB access failures fall back to memory storage.
- Leaving gameplay disposes the engine. Unfinished non-race runs settle driven distance on leave so best distance and biome unlocks persist. Career starts do not unlock a biome early. Free play never keeps a locked biome selected.
- V8 keeps the V6/V7 interface and adds Terrain Director inspection, Apex Flow, deterministic weather, a readable personal-best ghost, and `?debug=1` diagnostics. Idle vehicles no longer burn fuel. WebGL probe contexts and disposed renderers release their contexts so repeated menu starts stay available.
- V9 adds offline Bot Race. Racers share the adventure generator with a race seed salt, matched vehicle class and automatic revival. Lanes did not block until V16, which added steering and contact. Low-quality race rendering merges vehicle bodies, instances wheels and pickups, and rebuilds vehicle views when adaptive quality changes.
- The V9 UI overhaul replaces the earlier dashboard layout with the Ridge Plate identity, self-hosted fonts, illustrated environment art, and redesigned screens. See [VISUAL_IDENTITY.md](./VISUAL_IDENTITY.md).
- V10 replaces separate Maps and Bot Race menu entries with a Play Hub. Play chooses a mode, then a context-aware configuration, then Start Game. Career stays a separate progression entry.
- V11 turns the home screen into an Adventure Hub, names the Bot Race rivals Blaze, Atlas, and Maverick, and adds a local Summit Championship. Cosmetics stay independent of physics.
- V15 adds Adventure Contracts, Expedition route choices, vehicle mastery liveries, Summit Lab, and Lab-only records. Competitive Bot Race keeps matched class, shared terrain, and no junction.

## Related documents

- [TECH_STACK.md](./TECH_STACK.md)
- [GAME_ENGINE.md](./GAME_ENGINE.md)
- [PHYSICS_SYSTEM.md](./PHYSICS_SYSTEM.md)
- [RENDERING_SYSTEM.md](./RENDERING_SYSTEM.md)
- [SAVE_SYSTEM.md](./SAVE_SYSTEM.md)
- [VISUAL_IDENTITY.md](./VISUAL_IDENTITY.md)
