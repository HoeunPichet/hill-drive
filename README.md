# Summit Rush

Lightweight single-player 3D hill-climbing game that runs entirely in the browser. Drive original low-poly vehicles across seeded countryside, desert, snow, jungle, and volcanic ridges, collect fuel and coins, upgrade the garage, and chase career challenges or timed finishes.

The game is fully client-side. It has no backend and no database server. Progress stays in the browser’s IndexedDB save slot.

Documentation index: [`docs/README.md`](docs/README.md)

Current development specification: [`docs/roadmap/GAME_EVOLUTION_PLAN_V15.md`](docs/roadmap/GAME_EVOLUTION_PLAN_V15.md)

## Setup

Requirements: Node.js 22.12+ and pnpm 10+.

```bash
pnpm install
pnpm dev
```

Then open the local URL printed by Vite.

## Commands

```bash
pnpm build
pnpm preview
pnpm check
pnpm test
pnpm test:e2e
pnpm test:all
```

`pnpm test:e2e` serves the production build through `pnpm preview` on port 4173. Install browsers once with `pnpm exec playwright install chromium` if needed.

## Play

- Start from the menu, practice, career, or choose a map and mode first.
- Gas: `D`, `Right Arrow`, `W`, or `Up Arrow` on the standard layout. Touch: **Gas**.
- Brake / reverse: `A`, `Left Arrow`, `S`, or `Down Arrow`. Touch: **Brake**.
- Pause: `Esc`, `P`, or Pause. Restart: `R`.
- Settings include volume buses, mute, quality, adaptive quality, camera shake, reduced motion, control layout, and touch size.

Landscape is the intended mobile layout. Portrait remains playable and shows a rotate hint.

## Current feature status

Implemented:

- Countryside, Desert, Snow Highlands, Jungle Trail, and Volcanic Ridge
- Endless Adventure, Hill Challenge, Time Trial, Practice, and a 12-challenge career
- Bot Race against three named rivals, a championship, Summit Festival, and a three-stage Expedition
- Trail goals with gates on every ridge, jumps, and a Rush meter that rivals use too
- 11 vehicles, including two motorcycles, plus upgrades, brakes, tuning, and cosmetics
- Local save schema v9 with migration from earlier versions
- Personal-best ghosts, records, daily rotation, weekly challenge, and local challenges
- V6 racing interface and V7 driving, camera, combo, and lifecycle polish

Unverified or incomplete:

- 60 FPS desktop confirmation on a dedicated 60 Hz panel
- Mid-range mobile performance and real-device touch testing were not run
- Gamepad hardware testing was not run
- Boss Race, Elimination, Stunt Arena, Cargo Delivery, and arcade power-ups are not implemented
- Tire marks, branching routes, PWA, and save export are not implemented

Details: [`docs/roadmap/GAME_EVOLUTION_PROGRESS_V15.md`](docs/roadmap/GAME_EVOLUTION_PROGRESS_V15.md) and [`docs/testing/TEST_CHECKLIST.md`](docs/testing/TEST_CHECKLIST.md).

## Documentation

- Architecture: [`docs/architecture/OVERVIEW.md`](docs/architecture/OVERVIEW.md)
- Stack: [`docs/architecture/TECH_STACK.md`](docs/architecture/TECH_STACK.md)
- Tests: [`docs/testing/TEST_STRATEGY.md`](docs/testing/TEST_STRATEGY.md)
- Performance targets: [`docs/performance/PERFORMANCE_BUDGET.md`](docs/performance/PERFORMANCE_BUDGET.md)
- Measured results: [`docs/performance/BENCHMARKS.md`](docs/performance/BENCHMARKS.md)

## Known limitations

- Progress is local to this browser profile.
- Procedural audio is lightweight rather than a full mix.
- No service worker or offline install flow.
