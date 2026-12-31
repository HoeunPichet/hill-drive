## Priority

P2

## Reproduction

1. Complete Dune Gate on a save whose global best distance is 600 m.
2. Read the results Best line.

## Expected

Challenge results show the best time or best for this course and setup.

## Actual

The Dune Gate finish showed `Best: 600 m` after a 180 m course complete. That value is the global adventure best, not the challenge record.

## Affected components

- `src/game/core/Game.ts`
- `src/app/App.svelte`
