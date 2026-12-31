## Priority

P2

## Reproduction

1. Start a Hill Challenge or adventure run so chunks, a finish gate, and decorations exist.
2. Leave to the menu.
3. Repeat Play and leave.

## Expected

Disposing a run releases chunk extras, finish-gate geometry, ghost mesh, water, mountains, and shadow maps.

## Actual

`WorldView.dispose()` released shared materials and chunk terrain geometry, but left several scene objects allocated.

## Root cause

Dispose did not walk remaining chunk extras or the optional finish, ghost, water, mountain, and shadow resources.

## Affected components

- `src/game/rendering/worldView.ts`

## Fix

Dispose now releases those resources. Chunk unload and biome swaps reuse the same chunk-release path.

## Verification

Repeated Play/leave cycles completed with console errors `[]`. `pnpm check` and the production build passed.

Local fix only. Not committed or released.
