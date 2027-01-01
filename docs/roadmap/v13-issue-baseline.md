## Summary
P0 foundation for V13. Reproduce impassable obstacles and inconsistent Bot Race lanes. Validate mandatory paths for minimum eligible vehicles, including motorcycles. Verify one-second revival, safe respawns, equal race rules, pause/home navigation, and resource cleanup.

## Acceptance
- Seed, vehicle, upgrades, position, and input traces for any remaining impassable obstacle.
- Deterministic course manifests compared across racers, chunk order, and graphics settings.
- Mandatory paths traversable without flattening maps or disabling collision.
- Baseline browser gameplay and recorded CPU/GPU/frame-time, memory, and bundle measurements.
- Existing P0/P1 defects fixed before dynamic hazards expand.

## Carry-over
Open map issues `#63`–`#69` and V12 gates `#70`–`#76` remain in scope until live re-verification.
