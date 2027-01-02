# Summit Rush

Lightweight single-player 3D hill-climbing game that runs entirely in the browser. Drive original low-poly vehicles across seeded countryside, desert, snow, jungle, and volcanic ridges, collect fuel and coins, upgrade the garage, and chase career challenges or timed finishes.

The game is fully client-side. It has no backend and no database server. Progress stays in the browser’s IndexedDB save slot.

Documentation index: [`docs/README.md`](docs/README.md)

Current development specification: [`docs/roadmap/GAME_EVOLUTION_PLAN_V16.md`](docs/roadmap/GAME_EVOLUTION_PLAN_V16.md)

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
- Gas: `W` or `Up Arrow`. Brake / reverse: `S` or `Down Arrow`. Steer: `A` / `D` or `Left` / `Right Arrow`. Touch: the steering pad on the left, **Brake** and **Gas** on the right.
- Classic Hill Climb (Hill Challenge, career, own courses, Stunt Arena, academy) has no steering. `D` and `Right Arrow` are gas there as well, `A` and `Left Arrow` brake.
- Pause: `Esc`, `P`, or Pause. Restart: `R`.
- Settings include volume buses, mute, quality, adaptive quality, camera shake, reduced motion, control layout, steering sensitivity, steering assist, and touch size.

Landscape is the intended mobile layout. Portrait remains playable and shows a rotate hint.

## Current feature status

Implemented:

- Countryside, Desert, Snow Highlands, Jungle Trail, and Volcanic Ridge
- Endless Adventure, Hill Challenge, Time Trial, Practice, and a 12-challenge career
- Bot Race on a wide road with steering and physical contact against three named rivals, a championship, Summit Festival, and a three-stage Expedition
- Trail goals with gates on every ridge, jumps, and a Rush meter that rivals use too
- 11 vehicles, including two motorcycles, plus upgrades, brakes, tuning, and cosmetics
- Boss Race, Elimination, Stunt Arena, Cargo Delivery, Treasure Expedition, Arcade Run, and branching routes
- Local save schema v11 with migration from earlier versions
- Personal-best ghosts, records, daily rotation, weekly challenge, and local challenges
- V6 racing interface and V7 driving, camera, combo, and lifecycle polish

Unverified or incomplete:

- 60 FPS desktop confirmation on a dedicated 60 Hz panel
- Mid-range mobile performance and real-device touch testing were not run
- Gamepad hardware testing was not run
- Tire marks, PWA, and save export are not implemented

Details: [`docs/roadmap/GAME_EVOLUTION_PROGRESS_V16.md`](docs/roadmap/GAME_EVOLUTION_PROGRESS_V16.md) and [`docs/testing/TEST_CHECKLIST.md`](docs/testing/TEST_CHECKLIST.md).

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
