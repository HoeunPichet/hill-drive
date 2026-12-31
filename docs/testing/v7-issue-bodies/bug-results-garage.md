## Priority

P1

## Reproduction

1. Finish First Gate.
2. On the results screen, open Garage.
3. Click Back.
4. Click Drive again.

## Expected

Garage can be used from results. Back restores the same settled results. Drive again starts a new run. The results award is not paid twice.

## Actual

An earlier lifecycle fix disposed the engine when opening Garage from results, which removed the paused run behind the results screen.

## Root cause

Results Garage reused the leave-gameplay dispose path.

## Affected components

- `src/app/App.svelte`
- `src/game/core/Game.ts`

## Fix

Results Garage suspends the engine. Garage Back unsuspends and returns to results.

## Verification

Playwright First Gate finish awarded a stable results total, Garage kept `data-engine-live=true`, Back restored the same award, and Drive again showed `0 m`.

Local fix only. Not committed or released.
