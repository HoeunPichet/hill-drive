## Priority

P1

## Reproduction

1. Open the production preview.
2. Click Play and wait for the HUD.
3. Pause and choose Main menu.
4. Inspect the gameplay canvas `data-engine-live` flag and remaining animation/audio activity.

## Expected

Leaving a run disposes the gameplay engine, renderer, physics world, input listeners, and audio. The menu preview may keep its own canvas.

## Actual

Before the fix, leaving a run kept the Game loop alive. Canvas count rose and the engine stayed live on the menu.

## Root cause

Pause and results navigation changed the Svelte screen without calling `Game.dispose()`.

## Affected components

- `src/app/App.svelte`
- `src/game/core/Game.ts`
- `src/game/audio/sfx.ts`

## Fix

`leaveGameplay()` now disposes the engine. Results Garage and pause Settings suspend instead of disposing, then unsuspend on Back.

## Verification

- Playwright `leaving a run disposes the gameplay engine` passed.
- Six Play/leave cycles left `data-engine-live=false` and canvas count 2.
- Live IDE pause-to-menu after a 404 m adventure left the engine disposed.

Local fix only. Not committed or released.
