# Cursor Prompt — Lightweight 3D Hill Climbing Game

Act as a senior browser game engineer, gameplay designer and performance specialist. Build a complete, polished, lightweight single-player browser game inspired by the core gameplay of Hill Climb Racing, with original branding, assets, UI and mechanics. Working title: **Summit Rush** (rename if needed). The goal is to learn a new technology stack and deliver a genuinely enjoyable small game, not a large simulation or a technology demo.

## Technology stack and constraints

- Svelte 5 (runes) for menus, garage, HUD and settings; TypeScript in strict mode; Vite; Tailwind CSS; pnpm.
- Three.js with WebGL rendering for true 3D graphics. Use direct Three.js integration rather than adding a rendering framework unless justified.
- Rapier 3D (`@dimforge/rapier3d-compat` or a verified Vite-compatible WASM package) for rigid bodies, collision and vehicle suspension. Verify the actual installed vehicle-controller API before using it. Prefer its raycast vehicle controller if suitable; otherwise implement a small raycast suspension system. Do not implement a full physics engine.
- IndexedDB for local versioned saves, with a small typed wrapper. No backend, remote database, accounts, analytics, external APIs, multiplayer or paid services. Web Audio API for lightweight original procedural sound effects.
- Vitest and Playwright for focused tests. Choose mutually compatible stable package versions and commit the lockfile only when authorized.
- Do not use Phaser, Matter.js, React, Next.js, Unity or Unreal. Phaser and Matter.js are 2D tools. Avoid unnecessary dependencies. If GitHub portfolio access is available, inspect existing projects read-only and report whether this stack introduces new technologies; do not claim novelty without evidence or change the chosen stack silently.

## Game vision

Build 2.5D gameplay with actual 3D rendering and physics: drive along a hilly track on the X axis, Y is vertical, Z is constrained to the track. Use a smooth side-on perspective camera with slight depth and look-ahead. Keep roll/yaw and lateral drift constrained without suppressing pitch, suspension travel or flips. The game must feel responsive, forgiving and skill-based, with attractive low-poly art and quick restarts. Improve on the inspiration through satisfying suspension, meaningful traction, smooth camera movement, readable terrain, original environments and skill rewards. Do not copy proprietary assets, sounds, names, levels or UI.

## MVP scope

- One endless seeded procedural countryside track with rolling hills, steep climbs, dips, jumps and safe initial terrain. Generate continuous terrain with matching visual and collision geometry; use bounded chunks ahead of and behind the vehicle. Difficulty increases gradually without impossible gaps or abrupt slopes.
- One polished starter vehicle with independently animated wheels, suspension, acceleration, braking, reverse, air pitch control and a tuned center of mass. Add two unlockable vehicles only after the starter feels good and the performance budget passes. Use original low-poly procedural geometry, shared materials and simple lighting.
- Gas and brake controls, keyboard (D/right and A/left, with documented alternatives), touch pedals supporting simultaneous presses, pause and restart. Clear held inputs on blur, pause and pointer cancellation. Support landscape mobile and desktop, with a usable portrait layout or rotate hint.
- Fuel consumption, fuel pickups, coins, distance, best distance, airtime and flip bonuses (reward only completed, landed flips). End a run on fuel depletion after stopping, sustained rollover or unrecoverable crash; make rules clear. Award currency exactly once per run and prevent duplicate pickups.
- Garage with meaningful engine, grip, suspension and fuel upgrades, bounded levels and clear costs. Persist currency, upgrades, unlocks, records and settings. One local save slot is enough. No real-money purchases or grind-heavy economy.
- Main menu, gameplay HUD, pause, results, garage and settings. Include master volume, mute, graphics quality and reset progress with confirmation. Use a consistent original visual identity, responsive layout, readable contrast, accessible menu controls and large touch targets.
- Optional second biome (desert) only after the core game is complete and measured. Do not add multiplayer, open-world exploration, complex damage simulation, weather systems, online leaderboards or a large asset pipeline.

## Architecture

Keep the simulation independent from Svelte. Suggested structure:

```text
src/
  app/          # Svelte screens, UI state and navigation
  game/
    core/       # lifecycle, fixed timestep, game state
    rendering/  # scene, camera, materials, quality settings
    physics/    # Rapier world, vehicle and collision handling
    terrain/    # seeded generation and chunk lifecycle
    gameplay/   # fuel, pickups, scoring, progression
    input/      # keyboard and touch
    audio/      # Web Audio lifecycle
  storage/      # IndexedDB schema, migrations and save validation
  shared/       # typed contracts and configuration
```

Use a single requestAnimationFrame loop, a fixed 60 Hz physics timestep, bounded catch-up (e.g. maximum 4 steps per frame), clamped elapsed time and interpolated rendering. Pause simulation on hidden tabs and reset accumulated time on resume. Keep per-frame transforms and physics state outside reactive Svelte state; publish HUD snapshots at roughly 5–10 Hz and events immediately when necessary. Separate simulation, rendering, input and persistence through small typed interfaces. Avoid premature ECS, dependency injection frameworks, workers or abstractions. Centralize vehicle tuning and difficulty parameters. Keep all state transitions explicit and ensure restart/unmount disposes listeners, physics handles, GPU resources and audio nodes. Initialize WASM asynchronously with a loading/error state; provide a useful message if WebGL is unavailable.

## Performance is a release requirement

Target 60 FPS at 1080p on a representative desktop and at least 30 FPS on a representative mid-range mobile device. These are targets, not assumed results. Use a low quality preset and cap device pixel ratio (e.g. 1–1.5 on mobile, up to 2 on desktop). Prefer instancing, shared geometry/materials, pooled pickups, bounded terrain chunks, distance culling, simple lighting, optional shadows and no expensive post-processing by default. Avoid per-frame allocations, synchronous storage in the game loop and unnecessary DOM updates. Lazy-load the game engine and WASM after the menu where practical. Self-host all assets; use no runtime CDN dependencies. Aim for initial menu transfer under 300 KB compressed and total first-play transfer under 5 MB compressed (including WASM/assets); measure actual production output and explain exceptions rather than sacrificing correctness. Aim for fewer than 100 draw calls and 150k visible triangles on low quality; tune based on profiling. Include an optional development-only overlay for FPS, frame time, draw calls, triangles and active chunks/bodies. Measure frame-time percentiles after warm-up, and check resource counts and memory trends over a 10-minute run and repeated restarts. Report device, browser, resolution, quality and test method. Never invent FPS or mobile measurements; label unavailable hardware tests as not run.

## Persistence and reliability

Use a versioned IndexedDB schema, validate loaded data, migrate old saves, handle corrupted saves and storage errors gracefully. Save at run completion, purchases and settings changes; make currency updates atomic and avoid duplicate run settlement. Allow play with an in-memory fallback and a clear warning if persistence is unavailable. Do not promise permanent storage across browser data clearing. Handle resize, orientation, visibility, audio autoplay restrictions and WebGL context loss gracefully. Do not rely on network access during gameplay once assets are loaded. A service worker/PWA is optional and out of MVP scope.

## Implementation workflow

1. Inspect the current repository, existing files, package configuration and Git status. Preserve unrelated changes. If empty, scaffold the project. Write a concise architecture and milestone plan in the README or docs, then implement immediately; do not stop after planning.
2. Build a playable vertical slice: terrain, vehicle physics, camera, controls and restart. Tune driving before adding features. Verify terrain seams, slopes, braking, jumps and stable landing.
3. Implement the complete run loop, scoring, pickups, HUD, pause and results. Add local persistence, garage, upgrades and settings.
4. Polish original visuals, audio and mobile controls. Profile and optimize before adding optional content. If budget or time is limited, prioritize one excellent vehicle and one environment.
5. Run type checking, unit tests, production build and browser tests. Fix failures and inspect actual gameplay using browser tooling if available. Document controls, setup, architecture, tuning, save format, performance measurements and known limitations.

## Acceptance criteria

- `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm preview`, `pnpm check`, `pnpm test` and a documented E2E command work (provide the corresponding scripts).
- A player can start, drive, climb, jump, collect pickups, run out of fuel or crash, see results, buy an upgrade and start again. Progress survives reload and no currency is duplicated.
- Keyboard and touch controls work, pause/resume and restart do not leak resources, terrain generation is deterministic for a given seed, chunk counts remain bounded, and collision surfaces match rendered terrain.
- Unit tests cover deterministic terrain, scoring, fuel, upgrade costs, save validation/migration and lifecycle logic. Browser tests cover startup, input, pause/restart, progression and persistence. Distinguish automated checks from manual driving-feel and device tests.
- No backend, remote services, proprietary assets, unnecessary packages, console errors during normal play or unresolved critical defects. Performance results are measured and documented; unmet targets remain explicit blockers or follow-ups.

Continue autonomously through independent tasks without routine confirmations. Make sensible reversible decisions, document trade-offs and report genuine blockers. Do not commit, push, deploy, create remote repositories or overwrite unrelated work without my authorization. At completion, summarize implemented features, architecture decisions, actual test results, measured performance, remaining limitations and exact commands to play locally. Prioritize a fun, smooth, finished small game over feature count.
