## Priority

P2

## Reproduction

1. Start a career challenge such as Dune Gate.
2. Leave to Career, then reload the page.
3. Read the main-menu kicker.

## Expected

The menu presents free-play biome and mode, or clearly says a career course is selected.

## Actual

After the V8 baseline Dune Gate session, a reload showed `Desert · Hill Challenge` on the menu because the career biome and mode remained selected.

## Affected components

- `src/app/App.svelte`
- `src/game/gameplay/economy.ts`
