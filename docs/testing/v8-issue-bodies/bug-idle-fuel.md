## Priority

P1

## Reproduction

1. Start Dune Gate or another stock challenge.
2. Wait on the start line without holding Gas.
3. Watch the fuel HUD.

## Expected

Fuel stays near full until the player drives, or idle drain is small enough that a short wait does not cost a meaningful amount of the tank.

## Actual

On the V8 baseline Dune Gate start, fuel fell from 100 to 96, then to 89 / 100 before the hold-gas drive began. `consumeFuel` uses `load = 0.28 + throttle * 0.72`, so a stopped vehicle still burns 28% of the throttle burn rate.

## Affected components

- `src/game/gameplay/fuel.ts`
- `src/game/gameplay/run.ts`
