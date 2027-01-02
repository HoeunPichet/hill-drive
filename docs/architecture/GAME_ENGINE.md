# Game engine

`src/game/core/Game.ts` is the runtime orchestrator. Svelte creates it after the player starts a run and talks to it through typed events.

## Loop

- One `requestAnimationFrame` loop.
- Fixed physics at 60 Hz (`PHYSICS_DT = 1/60`).
- Catch-up is capped at 4 steps per frame.
- Frame delta is clamped to 0.1 s.
- Rendering interpolates between the previous and current physics poses and wheel states.
- Pause, hidden tabs, and WebGL context loss stop simulation and clear held input.
- Returning to a visible tab resumes a run that was paused only because the tab was hidden. A player pause stays paused.
- WebGL context loss opens the pause menu. Context restore resizes the renderer and leaves the run paused until the player resumes.
- Resume restores keyboard keys that are still physically held.

## Lifecycle

`src/game/core/lifecycle.ts` tracks `idle`, `running`, `paused`, and `disposed`. Hidden tabs pause simulation. Restart rebuilds the vehicle, chunks, pickups, and run state without creating a second loop.

Leaving a run for the menu or career disposes the gameplay engine, renderer, input, physics world, and audio. Results Garage and pause Settings suspend the loop instead, so Back can restore the same session. Returning to the menu also clears career, daily, weekly, and local-challenge selection. If that leaves a locked biome selected, free play falls back to Countryside Endless Adventure. Starting a career challenge does not unlock its biome; settlement still unlocks the biome when the challenge is completed.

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

A clean landing or landed flip can start a stunt chain if the vehicle has traveled more than 2.4 m since the previous credited landing. A later skill within 3.2 s continues the chain. Nearby bounce landings do not add chain credit. Adventure HUD shows clean-landing and combo counts.

V14 Joy systems reuse the same run settlement path.

**Trail goals.** `src/game/joy/director.ts` places encounters over the whole run, and `src/game/joy/goals.ts` judges them. Every encounter is a goal with a gate at each end: power climb (exit speed), speed trap (peak speed), big jump (clean landing), coast zone (no gas, pays fuel), rival sprint (beat a pace car), and hazard (keep momentum). Targets are a share of the vehicle's own top speed. A cleared goal pays 30 Rush and, outside Bot Race, coins that grow with a streak up to a cap of 360 per run. A miss costs nothing. A goal that a respawn jumps over is skipped, not failed.

**Jumps.** A big jump is a solid kicker on the road, built from the same profile for the mesh and the collider. Free Adventure and Bot Race have them. Ordinary Challenge, Time Trial, career, daily, weekly, and local courses keep their recorded ground, so `GENERATOR_VERSION` did not change. Contract, mastery, and Summit Lab courses may place launch jumps so air and landing objectives stay possible. `courseObstacles()` clears other obstacles around a jump, and a racer who falls on one respawns in front of it.

**Activities.** `Game.setJoyContext()` says why a run was started. Every start sets it. A Festival activity or Expedition stage is credited only when the run has its mode, environment, and result, so a run started for something else cannot clear it. Activities do not change Ride again or the Bot Race setup.

Rush is a separate skill meter from Apex Flow. Every mode has it, and in Bot Race the rivals charge and spend it by the same functions as the player. It charges from traveling throttle, clean landings, long jumps, landed flips, trail goals, and overtakes. Stationary throttle and revival windows do not charge Rush. At 100 the player can activate a five-second Rush with E, Shift, the touch Rush button, or gamepad X. Rush adds bounded acceleration (1.35), top speed (1.2), and airborne control. Difficulty decides only how long a rival waits before using a full meter. It does not change global physics time or grant invulnerability. Pause freezes the Rush timer.

End conditions:

- fuel depleted after the vehicle stops. An empty tank gives no drive in any mode, for the player and for rivals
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
| Bot Race | player finish plus a bounded wait for remaining racers | best time by difficulty, distance, biome, and vehicle |

Career challenges reuse these modes with authored seeds, finish distances, and objectives. Course identity uses `DEFAULT_SEED` plus biome and mode salts, or the challenge seed when a career event is active. Local challenges use the saved seed and do not attach a career, daily, or weekly reward.

## Skill rewards

Implemented:

- Clean landing bonus from grounded contact, pitch, and impact
- Stunt chains within a 3.2 s window and 2.4 m travel gate, with a reward cap
- Adventure skill counts on the HUD and results skill line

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

Also implemented in V9:

- Bot Race uses a 3 s countdown, start-line progress, interpolated finish times, and a post-finish wait of 28 s, extended to 46 s when a remaining racer is close or reviving.
- Automatic revival is always on in Bot Race for the player and bots. Revival lasts one second of active race time. Other modes keep crash, rollover, and empty-fuel failure.
- Race courses use a canonical seed, biome, and mode signature. The generator makes every solid obstacle and puddle as wide as the track. Since V16 `placeAcross()` then gives each one a side of the wide road, with a free line beside it. All racers meet the same ones.
- Pause includes Return to Main Menu with confirmation. Unfinished Bot Races abandon without a finish award.
- Race rewards settle once and scale with difficulty, distance, and finishing place.
- Motorcycles use two centerline wheels, balance assistance, and visual lean. The chassis collider sits slightly higher than a car so ferry lips stay climbable. Short obstacle launches recover pitch; a held-throttle long jump can still complete a flip. Modern cars keep four-wheel physics with distinct handling.
- Achievement unlocks use settled run or race events. Restart, revival, and abandonment do not duplicate rewards.

Also implemented in V8:

- Apex Flow rewards traveling climbs, air control, and clean landings. The bonus is capped and ignored in Practice.
- Vehicle personality labels describe existing handling identities. Engine force values were not raised.
- Deterministic weather can slightly change grip or rolling resistance after the opening stretch. The HUD names the weather and its effect.
- Challenge and time-trial results show the course best time.

Scoring version remains 1. A finish slower than bronze still completes the stage and awards `none`.

Not implemented:

- Momentum Mastery

## Audio and HUD

Audio uses persistent Web Audio nodes and separate music/effects buses. `src/game/audio/music.ts` generates a different short score for each environment. Notes are scheduled from the game loop, so a paused run is silent. Countdown, goals, combos, overtakes, a full Rush meter, and the finish have their own sounds. HUD values publish at 8 Hz. The overlay can show FPS, frame time, draw calls, triangles, chunks, and bodies in development, or in production when the URL contains `?perf=1`. `?debug=1` adds seed, pose, slip, contacts, suspension, weather, flow, geometry/texture counts, course validation, and the nearest obstacle. Leaving an unfinished adventure, challenge, time-trial, or practice run settles the driven distance so biome unlocks and best distance are kept. Pause offers resume, restart confirmation, settings, and exit. Low fuel adds the text `LOW` beside the fuel meter. Idle vehicles with no throttle do not burn fuel.
