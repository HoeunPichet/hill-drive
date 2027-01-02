# Save system

Progress is stored in one IndexedDB slot. There is no remote save service.

## Location

- Database: `summit-rush`
- Object store: `saves`
- Key: `slot-1`
- Current schema version: `10`

If IndexedDB is unavailable, blocked, or throws on access, the game uses an in-memory fallback and shows a warning.

## Version 2 fields

Version 2 keeps version 1 currency, upgrades, unlocks, selected vehicle, best distance, settings, and `lastSettledRunId`. It adds:

- selected biome and mode
- unlocked biomes
- cosmetics
- per-biome/mode records
- achievements
- music volume, effects volume, camera shake, reduced motion, and control layout

Vehicle IDs remain `ridge-runner`, `summit-buggy`, and `peak-hauler`. V2 adds `rally-car` and `monster-truck`.

## Version 3 fields

Version 3 keeps version 2 progress and adds:

- brakes upgrade level
- tuning preset
- career completion, medals, and claimed rewards
- per-vehicle mastery counters
- bounded ghost recordings
- adaptive quality, touch scale, and tutorial flag
- daily rotation claim dates

Legacy `biome:mode` records are copied onto generator-versioned keys.

## Version 4 fields

Version 4 keeps version 3 progress and adds:

- `tutorialSkipped`
- weekly challenge selection and claimed week keys
- local statistics for settled runs, flips, clean landings, and stunt chains

Version 3 saves migrate without losing career completion, daily claims, unlocks, cosmetics, or records.

## Version 5 fields

Version 5 keeps version 4 progress and adds:

- `customChallenges`, capped at 8 local courses
- `selectedCustomId`

Version 4 saves migrate without losing career completion, weekly claims, unlocks, cosmetics, records, or statistics. Local challenges do not award career, daily, or weekly rewards.

## Version 6 fields

Version 6 keeps version 5 progress and adds:

- `raceConfig`: difficulty, integer distance, opponent count, biome, and vehicle
- `raceStats`: races, wins, podiums, and best times keyed by race configuration

Version 5 saves migrate with Medium / 1,000 m / 3 opponents defaults and empty race records. Existing vehicle IDs, unlocks, career, and records stay intact.

## Version 7 fields

Version 7 keeps version 6 progress and adds:

- `lastPlay`: last valid mode, biome, and vehicle for Quick Play
- `lastRaceSeed`: seed used by Rematch
- `racePresets`: up to five named Bot Race configurations

Version 6 saves migrate with empty play memory and no presets. Existing race configuration, records, unlocks, and vehicle IDs stay intact.

## Version 8 fields

Version 8 keeps version 7 progress and adds:

- `championship`: local Summit Championship series state
- `driver`: helmet and outfit collection
- `cosmetics.accessory` and unlocked accessories
- `timeOfDay` and `headlights`
- `trophies`

Version 7 saves migrate with an idle championship, starter driver cosmetics, seeded time of day, and no trophies. Existing vehicle IDs, unlocks, race records, and presets stay intact.

## Version 9 fields

Version 9 keeps version 8 progress and adds `joy`:

- dismissible onboarding
- last adventure seed and recent encounter kinds
- Festival clears and optional replay date
- local rival stories
- Expedition stage progress
- last legendary moments
- granted look-only reward IDs
- optional counters added later in version 9: win streak for each rival, bold routes of the current Expedition, and finished Expeditions. A save without them reads as zero, except that a completed Expedition counts as one finished trip

Version 8 saves migrate with empty Joy state. Existing vehicle IDs, unlocks, race records, championship, and cosmetics stay intact.

## Version 10 fields

Version 10 keeps version 9 progress and adds `uncharted`:

- cleared Adventure Contract IDs
- cleared vehicle mastery IDs
- mastery reward IDs
- saved Summit Lab courses, capped at 8
- selected Lab course
- Lab records, kept apart from competitive records

Version 9 saves migrate with empty Uncharted state. Existing vehicle IDs, unlocks, race records, Joy progress, and cosmetics stay intact. Night contracts do not write `timeOfDay` or headlights onto the save.

Version 11 adds the `legends` slice: recent ridge themes and the longest drive on each, rivalries, the expedition pack, postcards (12 at most), places found, explorer tools, and Festival medals. A version 10 save gets an empty slice, and its rival history becomes rivalry points. The best-moment replay is never saved. Settings gain `steerSensitivity` (0.6 to 1.4, default 1) and `steerAssist` (default on). Ghost samples may carry `z`, the place across the road. Ghosts without it stay valid.

## Validation and migration

`src/storage/schema.ts`:

- migrates version 0 to 10 payloads to version 11
- clamps currency and upgrade levels
- drops unknown vehicle, biome, paint, wheel, and achievement IDs
- keeps schema version 11; V12 vehicle IDs `dirt-bike`, `adventure-bike`, `modern-rally`, `adventure-suv`, `performance-pickup`, and `electric-offroader` parse from the catalog without dropping existing unlocks or achievement IDs
- drops ghost recordings whose version or generator version does not match
- unlocks biomes from best distance when appropriate
- preserves version 1 and version 2 fixtures’ currency, upgrades, records, and settings
- revalidates imported local challenges against the current generator

Purchases and run settlement write the whole validated save. Currency cannot go negative through the purchase helpers. A run reward is ignored if `lastSettledRunId` already matches.

## Limits

Browser data clearing removes the save. This is local profile storage, not a permanent account. Save export/import is not implemented.
