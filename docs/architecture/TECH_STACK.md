# Technology stack

Versions below are the ones declared in `package.json` at documentation time.

## Runtime

| Package | Version | Role |
| --- | --- | --- |
| `three` | 0.188.0 | WebGL rendering |
| `@dimforge/rapier3d-compat` | 0.21.0 | 3D physics and raycast vehicle controller |

Svelte is compiled into the client bundle. There is no application server.

## Application and tooling

| Package | Version | Role |
| --- | --- | --- |
| `svelte` | 5.64.0 | Menus, HUD, garage, settings |
| `vite` | 8.4.6 | Dev server and production build |
| `tailwindcss` | 4.3.5 | UI styling |
| `typescript` | 6.0.3 | Strict type checking |
| `@sveltejs/vite-plugin-svelte` | 7.4.0 | Svelte Vite integration |
| `@tailwindcss/vite` | 4.3.5 | Tailwind Vite integration |
| `svelte-check` | 4.8.2 | Svelte diagnostics |
| `vitest` | 5.1.2 | Unit tests |
| `@playwright/test` | 1.66.1 | Browser tests |
| `jsdom` | 31.3.0 | Available DOM test environment |
| `pnpm` | 10.26.1 | Package manager |

Node.js requirement: `>=22.12.0`.

## Browser APIs

- WebGL for rendering
- IndexedDB for the local save slot
- Web Audio API for procedural sound
- Gamepad API, polled once per frame when a pad is present

## Constraints

- Keep this stack. Do not add React, Phaser, Matter.js, Unity, or a second physics engine.
- No backend, remote database, accounts, analytics, ads, or multiplayer.
- TypeScript 6.0.3 is used because newer TypeScript 7 needs an experimental Svelte content mapper.
- Rapier WASM is loaded through the compatibility package, which inlines the binary and increases the first-play chunk size.

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm preview
pnpm check
pnpm test
pnpm test:e2e
```
