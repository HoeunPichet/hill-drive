# Save system

Progress is stored in one IndexedDB slot. There is no remote save service.

## Location

- Database: `summit-rush`
- Object store: `saves`
- Key: `slot-1`
- Current schema version: `2`

If IndexedDB is unavailable, the game uses an in-memory fallback and shows a warning.

## Version 2 fields

Version 2 keeps version 1 currency, upgrades, unlocks, selected vehicle, best distance, settings, and `lastSettledRunId`. It adds:

- selected biome and mode
- unlocked biomes
- cosmetics
- per-biome/mode records
- achievements
- music volume, effects volume, camera shake, reduced motion, and control layout

Vehicle IDs remain `ridge-runner`, `summit-buggy`, and `peak-hauler`.

## Validation and migration

`src/storage/schema.ts`:

- migrates version 0 and version 1 payloads to version 2
- clamps currency and upgrade levels
- drops unknown vehicle, biome, paint, wheel, and achievement IDs
- unlocks biomes from best distance when appropriate
- preserves a version 1 fixture’s currency, upgrades, records, and settings

Purchases and run settlement write the whole validated save. Currency cannot go negative through the purchase helpers. A run reward is ignored if `lastSettledRunId` already matches.

## Limits

Browser data clearing removes the save. This is local profile storage, not a permanent account. Save export/import is not implemented.
