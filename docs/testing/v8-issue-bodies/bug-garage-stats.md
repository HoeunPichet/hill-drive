## Priority

P2

## Reproduction

1. Open Garage on a save with engine or tire upgrades.
2. Read the selected vehicle row.

## Expected

The vehicle row shows the current upgraded torque, grip, and related handling values, or clearly labels the numbers as stock catalog values.

## Actual

On the V8 baseline save, Trail Jeep listed `Speed 18.6 · Torque 455 · Grip 13.6` while Engine was Level 2 (`Torque 528 → 564`) and Tires were Level 4 (`Grip 17.4 → 18.4`).

## Affected components

- `src/app/App.svelte`
