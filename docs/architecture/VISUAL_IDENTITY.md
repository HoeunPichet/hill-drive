# Visual identity

Summit Rush uses an Odyssey Plate motorsport identity: night-pine surfaces, gold race plates, ember race actions, condensed display type, and a miniature adventure-hub presentation. The identity is original to this project. No third-party game UI, icon packs, or copyrighted racing artwork are used.

## Brand

- Wordmark: `Summit Rush` in Barlow Condensed 700, uppercase.
- Mark: original peak, start-stripe, and jeep silhouette in `src/app/Logo.svelte` and `public/favicon.svg`.
- Motif: clipped plate corners, gold inset rules, and a shallow diagonal stripe field on menu screens.

## Typography

Self-hosted WOFF2 files live in `public/fonts/`. Runtime does not load fonts from a CDN.

| Role | Family | Weight |
| --- | --- | --- |
| Brand, titles, buttons, kickers | Barlow Condensed | 600 / 700 |
| Speed, distance, timers, records | Rajdhani | 600 / 700 |
| Body, descriptions, settings | Manrope | 400 / 600 |

Gameplay numbers use tabular figures through Rajdhani.

## Color tokens

| Token | Value | Use |
| --- | --- | --- |
| Ridge | `#0c1411` | App background |
| Panel | `#16201b` | Plates and dialogs |
| Line | `#3d5248` | Borders |
| Gold | `#e8b423` | Primary actions, selection, focus |
| Ember | `#d4532a` | Bot Race and danger |
| Trail | `#3f9a62` | Positive / gas |
| Sand | `#f3ead4` | Primary text |
| Muted | `#b7c0b4` | Supporting text |

Biome art uses each environment’s sky, ground, and foliage colors from the terrain definitions.

## Icons and artwork

`src/app/icons.ts` is the single SVG icon set. Icons are filled silhouettes for vehicles, biomes, modes, upgrades, race difficulty, revival, and opponents.

Environment previews are original SVG landscapes in `src/app/BiomeArt.svelte`. Vehicle presentation uses the live low-poly preview plus matching SVG silhouettes. Raster thumbnails are not shipped.

## Components

- `Logo.svelte` — mark and wordmark
- `BiomeArt.svelte` — countryside, desert, snow, jungle, volcanic previews
- `Icon.svelte` — icon renderer
- `ui/UiButton.svelte`, `ui/Meter.svelte`, `ui/Dialog.svelte`, `ui/StatPips.svelte`

## Screen composition

- Adventure Hub: centered brand, illustrated ridge diorama, live vehicle stage, Play, Bot Race, Championship, Maps, and the Garage / Career / Records / Settings dock
- Bot Race: lobby with vehicle preview, named opponents, difficulty marks, distance plates, summary
- Garage: showroom preview, vehicle chips, tabs for vehicles, upgrades, and setup
- Maps: illustrated biome cards and mode plates
- Career: recommended ticket, daily/weekly tickets, chapter nodes, collapsed local setup
- Records: stat tiles, readable race times, achievements
- Settings: Audio, Graphics, Controls, and Data categories
- HUD: speed cluster, fuel plate, pedal controls
- Results: distance hero, skill tiles, reward breakdown, award and currency, Drive again

## Asset conventions

- Fonts: WOFF2 only, latin subsets
- Icons: 24×24 viewBox, `currentColor`
- Preview scenes dispose renderer, geometry, and WebGL context when leaving the screen
- No emoji, Unicode stand-ins, or colored squares as final map art
