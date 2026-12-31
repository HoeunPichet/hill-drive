# Summit Rush — Evolution Progress V10

Status values: NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED.

Implementation is not verification.

Specification: [`GAME_EVOLUTION_PLAN_V10.md`](./GAME_EVOLUTION_PLAN_V10.md).

GitHub tracking: milestone `V10 Project Momentum`. Epic `#49`. Follow-on issues `#50`, `#51`, `#52`, `#53`, `#54`. Carry-over `#12`, `#18`, `#32`, `#44`–`#48`.

Local V10 work is not committed, merged, or deployed.

## Phase A — Baseline — 2026-12-31

Inspected the V10 specification, V9 progress tracker, architecture docs, save schema v6, menu/maps/race screens, Game race seed path, open GitHub issues, and the current production-dev server.

| Area | Classification | Notes |
| --- | --- | --- |
| Main menu | Gap, later implemented | Maps, Bot Race, and Practice were separate menu entries. |
| Saves | Version 6 at baseline | V10 migrates to version 7. |
| Race seed | Constraint | Rematch previously reused the deterministic biome race seed. Fresh seeds needed validation. |
| Open issues | Carry-over | `#12` physical device / gamepad / 60 Hz remains unverified. V9 issues `#44`–`#48` remain open. |
| Device / gamepad / 60 Hz | Unverified | Issue `#12` remains open. |

Before screenshots: `docs/testing/v10-before/`.

## Engineering defaults adopted

| Setting | Adopted value | Reason |
| --- | --- | --- |
| Main menu | Play, Garage, Career, Records, Settings | Matches the V10 journey. Records opens Personal Records. |
| Play modes | Adventure, Bot Race, Hill Challenge, Time Trial, Practice | Practice stays reachable after leaving the main menu. |
| Academy | Four skippable practice lessons | Justified as a short optional tutorial that reuses Practice. |
| Photo mode | Pause-only local camera and PNG download | No gameplay advantage and no external service. |
| Race presets | Cap 5, unique names, no silent overwrite | Matches the bounded local collection requirement. |
| Rematch | Same configuration and `lastRaceSeed` | Repeats the ridge. |
| Race Again | Fresh validated seed | Labeled separately from Rematch. |
| Save schema | Version 7 | Adds `lastPlay`, `lastRaceSeed`, and `racePresets`. |

## Phase B — Play Hub — IMPLEMENTED, locally verified

Implemented in the local tree:

- Main menu Play opens the Play Hub.
- Mode selection, then context-aware configuration, then Start Game.
- Back preserves mode, environment, and vehicle selections.
- Locked biomes and vehicles cannot start.
- Bot Race keeps Easy/Medium/Hard, 1–3 opponents, minimum/default 1,000 m, and automatic revival.

## Phase C — Quick Play and race convenience — IMPLEMENTED, locally verified

Implemented in the local tree:

- Quick Play uses the last valid configuration after a completed setup.
- Rematch and Race Again are separate result actions.
- Named race presets can be saved, loaded, edited, and deleted.

## Phase D — Presentation — IMPLEMENTED, locally verified

- Garage comparison uses actual speed, torque, and grip deltas.
- Personal Records now includes a ridge profile from existing save stats.
- Academy and photo mode are available from Play and Pause.

## Verification log

| Check | Result | Notes |
| --- | --- | --- |
| `pnpm check` | Passed | After academy/preset type fixes. |
| `pnpm test` | 118 passed | Includes `tests/unit/v10-play.test.ts`. |
| `pnpm build` | Passed | Menu JS gzip 65.17 kB; CSS gzip 7.40 kB. |
| Playwright `race-play.spec.ts` | 8 passed | Easy, medium, and hard 1,000 m finishes. |
| Playwright `game.spec.ts` + `v10-play.spec.ts` | 14 passed | Re-run after results footer fix. |
| Browser Play Hub | Exercised | Desktop, 390 px, 768 px tablet, and 844×390 landscape captures in `docs/testing/v10-after/`. |
| Rematch / Race Again | Exercised | Easy finish, then rematch countdown and Race Again countdown. |
| Race overlay sample | Recorded | Playwright Chromium, low quality, `?perf=1`: FPS 47, 23.8 ms, 37 draws, 14,850 tris. Not 60 Hz certification. |
| Physical device / gamepad / 60 Hz | Unverified | `#12` stays open. |

## Remaining limitations

- V10 is not complete. Long-session soak, gamepad, physical device, and 60 Hz checks remain unverified. Tablet and landscape layouts were captured, not certified.
- Overlay FPS in development is not 60 Hz panel certification.
- Issue `#12` remains open.
- Local implementation is not released until committed and deployed.
- A 10 km race soak is still unverified.
