# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The runtime, gameplay, verification, and tracking rules live in AGENTS.md and apply here in full:

@AGENTS.md

The repository is named `hill-drive`; the game and package are named Summit Rush (`summit-rush`).

## Commands

Requires Node 22.12+ and pnpm 10+.

```bash
pnpm dev          # Vite dev server, port 5173 or the next free one
pnpm check        # svelte-check + tsc; there is no separate linter
pnpm test         # Vitest, tests/unit only, Node environment
pnpm build
pnpm test:e2e     # Playwright (Chromium), tests/e2e/*.spec.ts
pnpm test:all     # check, test, build, then e2e

pnpm exec vitest run tests/unit/save.test.ts            # one file
pnpm exec vitest run tests/unit/lifecycle.test.ts -t "pause"   # by test name
pnpm exec playwright test tests/e2e/v10-play.spec.ts -g "quick play"
pnpm exec playwright install chromium                   # once, if the browser is missing
```

- `pnpm test:e2e` serves the existing `dist/` through `pnpm preview` on port 4173 and does not build. Run `pnpm build` first or it tests old code. Outside CI it also reuses any server already on that port.
- The `.mjs` files in `tests/e2e/` are manual capture, measurement, and investigation scripts run with `node`. Playwright does not pick them up.
- Some specs write screenshots into `docs/testing/`, so check `git status` after an e2e run.

## Architecture

**UI and simulation are separate.** `src/app/App.svelte` holds every screen, the navigation state, and the live `SaveData`. `src/game/core/Game.ts` orchestrates a run: loop, Rapier world, renderer, input, and audio. Nothing in `src/game` imports from `src/app`. The app calls methods on `Game` (`applySave`, `restart`, `beginRace`, `pause`, `dispose`), and `Game` answers through the `GameEvents` callbacks in `src/shared/types.ts`. HUD snapshots arrive at 8 Hz, so per-frame state must not go through Svelte. `Game` and the garage preview are dynamic imports; a static import of either from the app would pull the engine into the menu bundle.

**There are two physics step paths.** `Game.stepPhysics()` handles solo modes and hands over to `stepRacePhysics()` for Bot Race, which drives the player and bots through `driveActor()`. A driving or scoring change in one does not reach the other. Both use `physics/steered.ts` for steering and contact when `isSteered()` says so.

**Terrain is a pure function of seed, biome, and mode.** Where the wide road lies across the ground comes from `corridorAt()` in `terrain/corridor.ts`, which never changes the height. `heightAt()` in `src/game/terrain/height.ts` is the single source for meshes, colliders, obstacles, pickups, bots, and crash checks. Limits come from `envelopes.ts`, which derives them from vehicle tuning in `src/shared/config.ts`, so changing a vehicle's stats can change the terrain. Envelope tier is looked up by matching the career challenge seed. `director.ts` and `validate.ts` check courses, and race seeds must pass `raceCourseOk()` in `race/seed.ts`.

**Versions in code are authoritative.** `GENERATOR_VERSION` (`terrain/biomes.ts`) is part of record and ghost keys: bumping it starts new records and discards stored ghosts. `SAVE_VERSION`, `GHOST_VERSION`, and `SCORING_VERSION` are in `src/shared/config.ts`.

**Saves are immutable values.** Purchase, selection, and settlement helpers (`gameplay/economy.ts`, `race/rewards.ts`, `progression/`) take a `SaveData` and return a new one. Only `App.svelte`'s `persist()` writes to storage. Settlement is idempotent through `lastSettledRunId`. `validateSave()` in `src/storage/schema.ts` rebuilds the object field by field on every load and write, so a new field that is missing there is silently dropped. Adding one means updating `SaveData`, `defaultSave()`, `migrateSave()`, and `validateSave()`.

**Tuning is data.** Constants and the vehicle catalog are in `src/shared/config.ts`, biomes in `terrain/biomes.ts`, modes in `modes/modes.ts`, and career challenges in `progression/career.ts`.

## Debugging

`?debug=1` (add `&clean=1` to hide the lines and the box) exposes `window.__SR` (live run state), `__SR_DROP()` (drops the vehicle below the terrain), and `__SR_RUSH()` (fills the Rush meter). `?perf=1` shows the performance overlay in production builds.

## Documentation

`docs/README.md` indexes the docs. Work is organised in numbered evolution versions, each with a `GAME_EVOLUTION_PLAN_V*.md` and `GAME_EVOLUTION_PROGRESS_V*.md` in `docs/roadmap/`; the highest number is the current one. Some docs lag behind: `README.md` and `docs/README.md` still name older versions as current, and `PHYSICS_SYSTEM.md` gives an older generator version.
