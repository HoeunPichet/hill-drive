## Priority

P3

## Reproduction

1. Set the viewport to 360×800.
2. Open Garage on a save that still has a locked vehicle.
3. Look for the first Unlock button without scrolling.

## Expected

Unlock remains easy to find on a short phone viewport.

## Actual

The first Unlock button starts near y=794 on an 800 px viewport, so it sits on the bottom edge until a short scroll. After scroll it is fully visible at y=753.

## Root cause

The garage vehicle list is taller than the 360×800 viewport. Unlock is below the first screen.

## Affected components

- `src/app/App.svelte`
- `src/app.css`

## Status

Open. The control is reachable after scroll. This is a low-impact layout issue, not a progression blocker.
