## Priority

P1

## Reproduction

1. Open the production preview.
2. Start a run, pause, return to the menu.
3. Repeat about 8 times.

## Expected

Each later start still opens the HUD and keeps WebGL available.

## Actual

The ninth start showed `UNABLE TO START` with `Cannot read properties of null (reading 'precision')`. Console: `THREE.WebGLRenderer: Cannot read properties of null (reading 'precision')`. Screenshot: `docs/testing/v8-after/v8-crash-restart.png`.

## Root cause

`webglAvailable()` created a probe WebGL context and never released it. Each `Game.init()` leaked one context. After the browser context limit, `WebGLRenderer` received a null context. Disposed gameplay and preview renderers also kept their contexts until garbage collection.

## Fix

- Lose the probe context after the availability check.
- Call `forceContextLoss()` after disposing gameplay and garage-preview renderers.
- Remount the gameplay canvas after dispose so the next start can create a fresh context.

## Verification

Local working tree only. Not committed or released.

- Playwright `repeated menu starts keep WebGL available` passed 10 cycles.
- Headed script completed 30 restart/menu cycles with errors `[]`. Evidence: `docs/testing/v8-lifecycle.json`.
