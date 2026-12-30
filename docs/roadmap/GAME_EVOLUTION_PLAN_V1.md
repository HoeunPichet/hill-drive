# Summit Rush — Game Evolution Plan V1

## Cursor execution instructions

Act as a senior browser game engineer, gameplay designer, 3D technical artist and performance specialist. Evolve the existing Summit Rush game into a polished, replayable, original 3D hill climbing game. Read `docs/CURSOR_GAME_PROMPT.md` and inspect the actual implementation, Git status, dependencies, tests and existing documentation before changing anything. This document extends the original specification; its new features supersede the original MVP scope limits, not its architectural, security or performance constraints.

Do not rebuild working systems unnecessarily. Identify completed, partial and missing features; establish a measured baseline and create a tracked implementation checklist. Implement the following phases in order, continuing independent work when a task is blocked. Do not stop after planning. Prioritize quality over quantity; defer optional features if they threaten performance or stability. Preserve unrelated changes and existing saves. Do not commit, push or deploy without authorization.

## 1. Non-negotiable constraints

- Keep Svelte 5, strict TypeScript, Vite, Three.js, Rapier 3D, Tailwind CSS, IndexedDB, Web Audio API and pnpm. Retain Vitest and Playwright. Do not add another framework or physics engine.
- Entirely client-side, static hosting, no backend, database server, accounts, remote APIs, analytics, advertisements, real-money purchases or online multiplayer.
- True 3D rendering and physics with constrained 2.5D driving. No open world, full vehicle damage simulation or photorealistic asset pipeline.
- Original branding, models, UI, sounds and terrain. Do not copy proprietary game content.
- Keep simulation independent of Svelte reactivity. Preserve fixed 60 Hz physics, interpolated rendering, bounded catch-up and a single gameplay animation loop.
- Use data-driven vehicle, biome, upgrade and challenge definitions; avoid unnecessary frameworks and speculative abstractions.

## 2. Phase A — Audit and driving quality (P0)

Establish a baseline: run existing checks, build and browser tests; inspect gameplay, frame times, bundle transfer, memory/resource trends and input behavior. Record actual results in `docs/GAME_EVOLUTION_PROGRESS.md`. Fix critical regressions before expanding content.

Improve the starter vehicle:

- Tune acceleration, braking, reverse, torque curve, center of mass, suspension travel, damping, traction and airborne pitch control. Verify the installed Rapier API rather than assuming capabilities.
- Provide forgiving but skill-based landings, progressive grip loss, predictable steep climbs and clear rollover recovery/end conditions. Avoid arbitrary forces that make driving inconsistent.
- Add smooth speed-dependent camera look-ahead and restrained landing feedback. Offer reduced motion and camera shake controls.
- Ensure terrain seams, visual/collision alignment, pickup detection and run settlement are reliable. Prevent impossible generated slopes and unfair pickup placement.
- Improve touch pedals, simultaneous input, keyboard remapping and input cancellation. Add optional gamepad support after core controls are stable.

Acceptance: reproducible seeded test tracks cover climbs, dips, jumps, braking and restarts; no stuck input, tunneling in representative scenarios, duplicate rewards or obvious camera jitter. Document manual driving-feel assessment separately from automated tests.

## 3. Phase B — Visual identity, audio and UX (P0/P1)

Create an original cohesive low-poly art direction with readable silhouettes, attractive color palettes and depth. Prefer procedural meshes and shared materials over large assets.

- Improve vehicle body geometry, wheel rotation, visible suspension travel, terrain edges, sky gradient, distant scenery and lightweight ambient lighting.
- Add pooled dust, snow or sand particles, landing effects and optional tire marks. Bound particle and decal lifetimes and counts. Disable expensive effects on low quality.
- Use procedural engine audio responding to speed/load, tire slip, landing, pickups and UI actions. Avoid per-frame audio node creation; handle autoplay restrictions and mute correctly.
- Polish main menu, garage, map selection, HUD, pause and results. Use consistent typography, icons, spacing and accessible contrast. Provide clear loading and failure states.
- HUD: distance, fuel, speed, earned coins, stunt feedback and best-distance marker without clutter. Results: record comparison, reward breakdown, restart and garage actions.
- Settings: master/music/effects volume, mute, graphics preset, camera shake, reduced motion, control layout and reset confirmation. Do not show nonfunctional settings.
- Support desktop, landscape mobile and a usable portrait layout or rotate hint. Large touch targets and safe-area padding are required.

Acceptance: all screens usable at representative desktop and mobile sizes; no overlapping HUD or controls; audio and effects stop on pause/unmount; low quality remains visually readable.

## 4. Phase C — Garage and progression (P1)

Target three genuinely distinct vehicles total initially, including any already implemented. Do not add duplicates merely to meet a count.

| Vehicle archetype | Strength | Trade-off |
|---|---|---|
| Trail Jeep | Balanced starter | Moderate speed and grip |
| Dune Buggy | Fast, agile, good airborne control | Lower stability on rough climbs |
| Rock Crawler | Strong low-speed torque and suspension | Lower top speed |

Add a small, expandable vehicle catalog with original models and clear stats. Include a 3D garage preview that renders on demand or at a bounded rate, not concurrently with active gameplay.

- Engine, tires/grip, suspension and fuel capacity upgrades, initially up to five levels each; reuse existing compatible progression if present.
- Cosmetic paint palettes and wheel styles; cosmetics must not secretly affect physics.
- Clear prices, stat changes, unlock requirements and purchase feedback. Balance costs to avoid excessive grinding; no paid currency.
- Save selected vehicle, unlocks, upgrades and cosmetics atomically. Validate IDs, numeric ranges and balances. Prevent double purchases and negative currency.

Acceptance: vehicles feel materially different on the same seeded course; upgrades produce bounded, testable effects; purchases and selections survive reload; existing saves migrate without losing progress.

## 5. Phase D — Maps and procedural terrain (P1)

Target three biomes total. Reuse the same terrain/chunk pipeline and vary data, scenery and surface properties rather than duplicating the engine.

| Biome | Visual direction | Gameplay identity |
|---|---|---|
| Countryside | Green hills, trees, distant mountains | Balanced introductory terrain |
| Desert | Dunes, rocks, warm sky | Rolling slopes, lower loose-surface grip |
| Snow Highlands | Snow, pines, icy patches | Reduced traction and careful braking |

- Seeded endless terrain with biome-specific slope, roughness, pickup and difficulty parameters. Use continuous chunk boundaries and matching collision geometry.
- Add lightweight obstacles only if readable and fair; avoid clutter and expensive rigid-body populations.
- Provide map selection with preview, difficulty, best distance and unlock status. Ensure at least one immediately playable map.
- Pool and recycle terrain decorations; use instancing, shared geometry/materials and distance culling. Keep active chunks and bodies bounded.
- Optional later: static time-of-day variants and lightweight weather. No volumetric clouds, expensive dynamic reflections or mandatory real-time weather simulation.

Acceptance: each biome is visually and mechanically distinct; same seed and generator version produce the same terrain; long runs do not accumulate chunks, bodies or GPU resources.

## 6. Phase E — Replayability and original mechanics (P1/P2)

Implement modes through a shared run lifecycle, not separate game engines:

- Endless Adventure: distance, fuel management and pickups.
- Hill Challenge: short seeded courses with finish markers and bronze/silver/gold targets.
- Time Trial: fixed seeded course, elapsed active simulation time and local personal records.

Add a small set of local achievements and challenges (distance, clean landings, completed climbs and vehicle mastery). Store progress locally. Avoid mandatory daily logins and manipulative reward loops.

Original differentiators:

- Clean Landing: reward controlled landings based on grounded contact, pitch and impact; tune thresholds to be fair across vehicles.
- Momentum Mastery: optional skill bonus for sustained efficient climbing without excessive wheel slip; only implement if the metric is reliable and understandable.
- Stunt Chains: combine valid landed stunts within a bounded window, reset on crash, prevent repeated stationary farming and cap rewards.

Keep mechanics easy to learn and avoid cluttering the two-pedal control scheme. Reward skill rather than adding mandatory buttons.

Acceptance: each mode has explicit start/end rules, separate records and deterministic course identity; pause does not inflate time; rewards are settled once; achievement unlocks are idempotent.

## 7. Phase F — Optional advanced features (P2/P3)

Only implement after Phases A–E are stable and measured. Select the highest-value features first; do not treat this list as mandatory.

| Feature | Value | Complexity | Performance considerations |
|---|---|---|---|
| Gamepad controls | High | Low–medium | Poll once per frame; dead zones and disconnect handling |
| Local ghost racing | High | Medium | Record bounded sampled transforms, interpolate playback; no second physics vehicle |
| Save export/import | Medium | Low–medium | Versioned validated JSON, size limits, confirmation before replacement |
| Alternate camera | Medium | Low | One active camera; preserve terrain readability |
| Offline PWA | Medium | Medium | Versioned cache, update handling, offline reload tests |
| Day/night presets | Medium | Low | Reuse scene; simple lighting and sky changes |
| Lightweight weather | Medium | Medium | Pooled effects, optional traction modifiers, disable on low quality |
| Replay/photo mode | Medium | Medium–high | Reuse bounded ghost samples; no continuous video capture |

Ghosts and replays must include seed, generator version, vehicle configuration and mode identity; reject incompatible recordings gracefully. Cap duration, sample count and storage. Prefer sampled transforms over deterministic physics replay because cross-version/platform physics reproducibility is not guaranteed. Save imports are untrusted input; validate before writing and never execute imported content. PWA is optional and must not break static hosting or updates.

## 8. Performance budgets and profiling (release gates)

Retain the original targets unless measurements justify a documented trade-off. Do not silently relax them.

| Metric | Target |
|---|---|
| Desktop | 60 FPS at 1080p on representative hardware |
| Mid-range mobile | At least 30 FPS; aim for 60 where feasible |
| Physics | Fixed 60 Hz, bounded catch-up |
| Initial menu transfer | Under 300 KB compressed |
| First-play transfer | Under 5 MB compressed including WASM/assets |
| Low-quality draw calls | Under 100 |
| Low-quality visible triangles | Under 150,000 |
| Long run | Bounded chunks, bodies, particles and stable resource trends |

- Lazy-load game and biome content; no unnecessary network requests or runtime CDN dependencies. Reuse geometry, materials and textures; dispose resources on replacement/unmount.
- Cap device pixel ratio and shadow cost. Low preset disables expensive effects; medium/high may improve visual fidelity without changing gameplay physics. Avoid expensive post-processing by default.
- Keep per-frame allocations and DOM updates minimal. Publish HUD snapshots at a bounded rate. Never perform storage operations in the simulation loop.
- Profile before and after each major phase using the same seed, resolution, quality and device where possible. Record frame-time p50/p95/p99, FPS, draw calls, triangles, active bodies/chunks and production transfer sizes. Explain measurement methods and limitations.
- Run a 10-minute gameplay soak and at least 20 restart/menu cycles; inspect resource counts and available memory indicators. Do not claim zero leaks from a single snapshot.
- If a feature causes material regression, optimize it, make it optional, or defer it. Never invent device results; mark unavailable mobile hardware checks NOT RUN.

## 9. Architecture and save compatibility

Extend existing modules instead of forcing a rewrite. Suggested additions only where needed: `game/vehicles`, `game/modes`, `game/terrain/biomes`, `game/effects`, `game/progression` and `game/replay`. Keep UI screens in the existing Svelte structure. Use typed data definitions and explicit run state transitions. Keep tuning centralized and document units.

Version save schemas and migrations. Preserve old currency, records and upgrades; handle missing/removed IDs with safe defaults. Use atomic IndexedDB transactions for purchases and run rewards. Handle quota, corrupted data and unavailable storage gracefully; retain the existing in-memory fallback with a warning. Test migration from actual previous schema fixtures. Avoid unbounded history or recordings.

## 10. Verification and delivery

Run existing project scripts and maintain documented equivalents for `pnpm check`, `pnpm test`, `pnpm build` and E2E tests. Add focused tests for vehicle configuration, terrain seams, scoring, mode transitions, purchases, migration, ghost compatibility (if implemented), input cancellation and lifecycle cleanup. Browser tests should exercise menu-to-run-to-results-to-garage, persistence, resize, pause/resume and restart. Use manual playtesting for handling, visual quality and real touch feel; do not substitute synthetic tests for device benchmarks.

Maintain `docs/GAME_EVOLUTION_PROGRESS.md` with phase, feature, priority, dependencies, status, evidence, test results, performance impact and known issues. Use statuses NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED and DEFERRED; implementation is not verification. Update README with controls, features, setup, architecture, tuning, save format and performance results.

Release criteria: all mandatory phases are verified or explicitly reported incomplete; no known critical defects; existing progress preserved; no duplicate currency; all shipped modes and settings functional; performance targets measured with limitations disclosed. Do not claim release readiness if a mandatory gate fails.

At completion report actual changes, tests, measured performance, before/after comparisons, deferred features, blockers and exact local play commands. Continue autonomously through independent tasks without routine confirmations. Ask only for significant irreversible scope/architecture decisions or genuine blockers requiring user input. Do not commit, push or deploy without explicit authorization.
