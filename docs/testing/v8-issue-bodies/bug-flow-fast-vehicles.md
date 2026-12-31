## Priority

P1

## Reproduction

1. Drive Dune Buggy or Ridge Rally on Countryside adventure with hold-gas.
2. Watch the Flow HUD after 40–90 m.

## Expected

Apex Flow should be reachable on every vehicle when the player is climbing under control.

## Actual

Trail Jeep reached Flow 81 by 90 m. Dune Buggy stayed at Flow 0–8 through 114 m. Ridge Rally stayed at Flow 0 until a clean landing. Debug samples showed buggy cruise slip 3.7–5.3 and rally speed 24.0–24.25.

## Root cause

Flow treated `averageSlip > 3.4` as slipping and capped managed speed at 24 m/s. Those thresholds match jeep cruise, but they exclude the buggy’s normal cruise slip and the rally car’s top speed.

## Fix

Raise the managed-speed cap to 28 m/s and the flow slip cutoff to 5.2. Launch wheelspin still blocks flow. Engine force values were not changed.
