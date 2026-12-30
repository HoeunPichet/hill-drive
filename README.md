# Summit Rush

Lightweight single-player 3D hill-climbing game that runs entirely in the browser. Drive original low-poly vehicles across seeded countryside, desert, and snow ridges, collect fuel and coins, upgrade the garage, and chase longer runs or timed finishes.

The game is fully client-side. It has no backend and no database server. Progress stays in the browser’s IndexedDB save slot.

Documentation index: [`docs/README.md`](docs/README.md)

Current next development specification: [`docs/roadmap/GAME_EVOLUTION_PLAN_V1.md`](docs/roadmap/GAME_EVOLUTION_PLAN_V1.md)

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

- Start from the menu, or choose a map and mode first.
- Gas: `D`, `Right Arrow`, `W`, or `Up Arrow` on the standard layout. Touch: **Gas**.
- Brake / reverse: `A`, `Left Arrow`, `S`, or `Down Arrow`. Touch: **Brake**.
- Pause: `Esc`, `P`, or Pause. Restart: `R`.
- Settings include volume buses, mute, quality, camera shake, reduced motion, and control layout.

Landscape is the intended mobile layout. Portrait remains playable and shows a rotate hint.

## Current feature status

Implemented:

- Countryside, Desert, and Snow Highlands
- Endless Adventure, Hill Challenge, and Time Trial
- Trail Jeep, Dune Buggy, and Rock Crawler, plus upgrades and cosmetics
- Local save schema v2 with version 1 migration

Unverified or incomplete:

- 60 FPS desktop target is unconfirmed on the current ~32 Hz host
- Mid-range mobile performance and real-device touch testing were not run
- Tire marks and Momentum Mastery are not implemented
- Ghosts, PWA, weather, photo mode, and save export remain deferred

Details: [`docs/GAME_EVOLUTION_PROGRESS.md`](docs/GAME_EVOLUTION_PROGRESS.md) and [`docs/testing/TEST_CHECKLIST.md`](docs/testing/TEST_CHECKLIST.md).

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
