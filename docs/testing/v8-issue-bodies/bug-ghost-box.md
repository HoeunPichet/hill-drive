## Priority

P1

## Reproduction

1. Finish a Hill Challenge or Time Trial so a personal-best ghost is stored.
2. Restart the same course with the same vehicle and tuning.

## Expected

The personal rival reads as a vehicle ghost, stays non-colliding, and remains compatible with versioned seed, vehicle, and physics metadata.

## Actual

The current ghost is a translucent box (`BoxGeometry(1.6, 0.5, 0.7)`), not a vehicle silhouette. Adventure has no personal-best ghost.

## Affected components

- `src/game/rendering/worldView.ts`
- `src/game/core/Game.ts`
- `src/game/progression/ghosts.ts`
