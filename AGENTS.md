# Summit Rush engineering instructions

Summit Rush is a client-side 3D hill-climb racer. Keep the current stack: Svelte 5, TypeScript, Vite, Three.js, Rapier, IndexedDB, and Web Audio. Do not add a backend, database server, authentication, or extra runtime services.

## Runtime rules

- Keep one gameplay `requestAnimationFrame` loop and fixed 60 Hz physics.
- Keep the rigid body planar: X forward, Y vertical, Z / roll / yaw locked in the engine. In steered runs the place across the road, heading, and roll belong to the steering layer (`src/game/physics/steering.ts`, `steered.ts`). Do not free the locks.
- Classic Hill Climb (Hill Challenge, career, own courses, Academy, Stunt Arena) is not steered. `isSteered()` decides.
- Terrain visuals and colliders must come from the same height samples.
- Preserve save IDs, schema migrations, and existing vehicle IDs.
- Dispose GPU, physics, input, audio, and WebGL contexts when leaving a run or preview.
- `webglAvailable()` must release its probe context. Recreate the gameplay canvas after a forced context loss.
- Keep `?debug=1` and `?perf=1` diagnostics out of normal production play.

## Gameplay rules

- Mandatory routes must stay within starter and rally capability. Reuse envelopes, validation, and fallback generation instead of duplicating a second generator.
- Idle vehicles with no throttle must not drain fuel.
- Apex Flow rewards traveling skill with a bounded bonus. Stationary farming must not award flow.
- Weather grip and rolling changes stay small and deterministic, and the HUD must name the effect.
- Personal-best ghosts stay non-colliding, versioned, and readable as a vehicle silhouette.
- Do not raise engine force to hide terrain or camera problems.

## Verification rules

- Run `pnpm check`, `pnpm test`, `pnpm build`, and relevant Playwright tests after gameplay or lifecycle changes.
- Verify player-facing changes in a real browser. Automated assertions are not enough.
- Record measurements. Do not treat host overlay FPS as 60 Hz panel certification.
- Do not mark a milestone complete while known P0 or P1 defects remain unresolved.
- Do not commit, push, merge, or deploy unless the user explicitly asks.

## Tracking

- Roadmap progress lives in `docs/roadmap/`.
- GitHub milestone `V11 Project Odyssey` tracks Project Odyssey. Local fixes are not released until they are committed and deployed.
- Bot Race uses matched class, steering with physical contact, start-line progress, and automatic revival with a short contact guard. Rivals follow the same physics as the player. Other modes keep their current failure rules.
- Issue `#12` stays open until physical device, gamepad, and 60 Hz checks are actually run.
