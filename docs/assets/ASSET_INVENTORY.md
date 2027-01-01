# Asset inventory

All assets below are original to Summit Rush. No third-party icon packs, Hill Climb Racing assets, or hotlinked images are used. Runtime does not require an external service.

| Identifier | Usage | Format | Source / license | Size | Status |
| --- | --- | --- | --- | --- | --- |
| `favicon.svg` | Favicon, Apple touch icon, menu logo | SVG | Original, project-owned | ~0.7 KB | Final |
| `coin` mesh | In-world gold disc with rim and summit mark | Procedural Three.js geometry | Original | Shared geometry | Final |
| `fuel` mesh | In-world red can with cap, handle, and stripe | Procedural Three.js geometry | Original | Shared geometry | Final |
| HUD / menu icons | Currency, fuel, speed, distance, timer, pause, navigation | Inline SVG paths in `src/app/icons.ts` | Original | Bundled with menu JS | Final |
| Vehicle icons | Garage and locked/selected vehicle rows | Inline SVG | Original | Bundled | Final |
| Biome icons | Map cards and career rows | Inline SVG | Original | Bundled | Final |
| Mode icons | Adventure, challenge, time trial, practice, career | Inline SVG | Original | Bundled | Final |
| Upgrade icons | Engine, tires, suspension, brakes, fuel tank | Inline SVG | Original | Bundled | Final |
| Medal / trophy / check / lock | Results, career, achievements, locked maps | Inline SVG | Original | Bundled | Final |
| Vehicle meshes | Trail Jeep, Dune Buggy, Rock Crawler, Ridge Rally, Crag Hauler | Procedural chamfered bodies, arches, lamps, and merged materials | Original | Shared per spawn | Final |
| Wheel meshes | Stock, rally, heavy, knobby | Lathe tire, tread blocks, rim, spokes, hub, optional disc | Original | Shared per vehicle | Final |
| Terrain | Biome and surface vertex colors | Procedural mesh | Original | Per chunk | Final |
| Obstacles | Logs, rocks, ramps, puddles, ferries | Shared low-poly geometry; ferry deck, rails, posts, and flag | Original | Shared / per ferry | Final |
| V4 icons | Ferry, weekly, combo, ghost, tutorial | Inline SVG paths in `src/app/icons.ts` | Original | Bundled with menu JS | Final |
| V5 UI | Upgrade comparisons, paint swatches, local challenge panel, next-stage results | Existing SVG icons plus CSS color swatches | Original | Bundled | Final |
| V6 UI | Racing menu, compact HUD, grouped settings, confirmation dialogs | Existing original SVG icons, CSS tokens, live vehicle preview | Original | Bundled | Final |
| V7 feedback | Engine harmonic, biome ambience, landing dust, combo HUD | Procedural Web Audio and pooled particles; existing SVG icons | Original | Bundled | Final |
| Favicon | Browser tab and Apple touch icon | SVG, asphalt field with amber jeep | Original, project-owned | ~0.7 KB | Final |
| V9 UI fonts | Brand, HUD numbers, body | Self-hosted WOFF2: Barlow Condensed, Rajdhani, Manrope | SIL OFL 1.1 | ~102 KB total | Final |
| V9 logo | Menu mark and wordmark | Original SVG in `Logo.svelte` and `favicon.svg` | Original | Bundled / ~0.6 KB | Final |
| V9 biome art | Maps, career, race lobby | Original SVG landscapes in `BiomeArt.svelte` | Original | Bundled | Final |
| V9 icons | Difficulty, revival, opponents, back | Inline SVG paths in `src/app/icons.ts` | Original | Bundled | Final |
| Finish gate | Challenge / time-trial / career finish | Boxes | Original | Per run | Final |
| Ghost marker | Personal-best ghost on fixed courses | Translucent box | Original | One mesh | Final |
| Water strips | Jungle and volcanic visual water | Plane, no reflections | Original | One mesh | Final |
| V14 icons | Festival pennant and Expedition path | Inline SVG paths in `src/app/icons.ts` | Original | Bundled | Final |
| V14 cards | Festival and Expedition activity cards | Existing biome SVG art plus CSS panels | Original | Bundled | Final |

## Intentional text treatments

- Upgrade levels, prices, medal names, and challenge blurbs stay as text beside icons.
- Pause uses an icon plus the accessible name “Pause”.
- Achievement names remain text; trophy icon marks the section.

## Not shipped

- Raster WebP vehicle or biome thumbnails. Garage uses a live low-poly preview; cards use matching SVG silhouettes of the shipped vehicles and biomes. This is a deliberate vector treatment, recorded here rather than claimed as raster art.
- Tire-mark decals. Still unimplemented from V1.
- GLB models. Procedural geometry stayed inside the triangle and transfer budgets.
