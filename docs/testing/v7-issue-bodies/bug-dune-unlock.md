## Priority

P1

## Reproduction

1. Load a save with First Gate, Open Trail, and Steady Clock completed, best distance 80 m, and only Countryside unlocked.
2. Start Dune Gate from Career.
3. Pause, return to Career, then Back to the menu.
4. Open Maps and click Play.

## Expected

Dune Gate can be driven as a career course. Desert stays locked until the challenge is completed or best distance reaches 120 m. Play starts Countryside free play.

## Actual

Starting Dune Gate immediately added Desert to `unlockedBiomes`. Maps showed Desert Selected. Play started Desert Hill Challenge with a 320 m finish.

## Root cause

`startCareer()` persisted a biome unlock before the run. `selectChallenge()` also left Desert and Hill Challenge selected, and Play reused that free-play selection.

## Affected components

- `src/app/App.svelte`
- `src/game/gameplay/economy.ts`

## Fix

Career start no longer unlocks the biome. Returning to the menu sanitizes free play: event selection is cleared, and a locked biome falls back to Countryside Endless Adventure.

## Verification

- Headed Playwright: after Dune Gate, `unlockedBiomes` remained `['countryside']`, Desert stayed Locked, Play HUD showed `Drive farther`.
- Unit test covers `selectChallenge('intro-dunes')` plus `sanitizeFreePlay()`.
- Playwright `starting Dune Gate does not unlock Desert for free play` passed.

Local fix only. Not committed or released.
