# Game engine

`src/game/core/Game.ts` is the runtime orchestrator. Svelte creates it after the player starts a run and talks to it through typed events.

## Loop

- One `requestAnimationFrame` loop.
- Fixed physics at 60 Hz (`PHYSICS_DT = 1/60`).
- Catch-up is capped at 4 steps per frame.
- Frame delta is clamped to 0.1 s.
- Rendering interpolates between the previous and current physics poses and wheel states.
- Pause, hidden tabs, and WebGL context loss stop simulation and clear held input.
- Resume restores keyboard keys that are still physically held.

## Lifecycle

`src/game/core/lifecycle.ts` tracks `idle`, `running`, `paused`, and `disposed`. Hidden tabs pause simulation. Restart rebuilds the vehicle, chunks, pickups, and run state without creating a second loop.

## Input

Touch pedals capture the pointer and release on pointer up, cancel, lost capture, blur, and hidden tabs.

`src/game/input/controls.ts` supports:

- Standard layout: WASD and arrows
- Arrows-only layout
- Simultaneous touch pedals
- Optional gamepad: right trigger or A for gas, left trigger or B for brake, Start for pause
- Input clear on pause, blur, and hidden tabs

## Run rules

A run tracks distance, fuel, coins, airtime, flips, clean landings, stunt chains, and elapsed simulation time. Pause does not advance elapsed time because physics steps stop.

End conditions:

- fuel depleted after the vehicle stops
- sustained rollover
- falling well below the terrain
- reaching the finish distance in Hill Challenge or Time Trial

Rewards settle once per `runId` through `lastSettledRunId`.

## Modes

Defined in `src/game/modes/modes.ts`:

| Mode | End rule | Records |
| --- | --- | --- |
| Endless Adventure | fuel, rollover, or crash | best distance |
| Hill Challenge | finish at 320 m, or fail earlier | best time and medal |
| Time Trial | finish at 480 m, or fail earlier | best time and medal |
| Practice Course | fuel, rollover, or crash | none; no currency |

Career challenges reuse these modes with authored seeds, finish distances, and objectives. Course identity uses `DEFAULT_SEED` plus biome and mode salts, or the challenge seed when a career event is active. Local challenges use the saved seed and do not attach a career, daily, or weekly reward.

## Skill rewards

Implemented:

- Clean landing bonus from grounded contact, pitch, and impact
- Stunt chains within a bounded window, with a reward cap

Also implemented in V2:

- Career rewards settled once per challenge
- Vehicle mastery run counters
- Personal-best ghosts on fixed courses
- Offline daily rotation keyed by local date, with one reward per date

Also implemented in V4:

- Skippable tutorial lesson: gas, brake, balance, fuel, and landing
- Offline weekly challenge keyed by local ISO week `YYYY-Www`, with one reward per week
- Local statistics for settled runs and selected stunt records
- Clean-landing checks that reject short contact jitter

Also implemented in V5:

- Local challenge creator using validated biome, mode, and seed values
- Garage upgrade comparisons that show the next-level torque, grip, suspension, brakes, or fuel
- Results next-stage guidance after a settled run

Scoring version remains 1. A finish slower than bronze still completes the stage and awards `none`.

Not implemented:

- Momentum Mastery

## Audio and HUD

Audio uses persistent Web Audio nodes and separate music/effects buses. HUD values publish at 8 Hz. The overlay can show FPS, frame time, draw calls, triangles, chunks, and bodies in development, or in production when the URL contains `?perf=1`. Pause offers resume, restart confirmation, settings, and exit. Low fuel adds the text `LOW` beside the fuel meter.
