# Summit Rush — Game Evolution Plan V5

**Status:** Prospective roadmap; implementation gated on verified V4 completion.  
**Theme:** Fair terrain, satisfying driving, balanced progression and durable performance.

## 1. Mission and prerequisites

Act as a senior game engineer, gameplay designer and performance specialist. Improve the quality of each run rather than expanding the game indiscriminately. Read `docs/CURSOR_GAME_PROMPT.md`, V1–V4 roadmaps and progress trackers, and architecture, testing and performance documentation. Inspect actual code, dependencies, assets, save schema and browser behavior. Establish an evidence-backed inventory of implemented, verified, incomplete and deferred features. Do not duplicate existing systems.

Verify V4 mandatory gates, including the V3 vehicle/wheel quality and the previously reported impassable obstacle defect. Reproduce outstanding issues before changing code. Do not assume previous plans were executed. Resolve critical defects before dependent work; continue independent tests or documentation when blocked. Preserve unrelated working-tree changes. No commit, push or deployment without explicit authorization.

## 2. Non-negotiable scope

- Preserve Svelte 5, TypeScript, Vite, Three.js, Rapier 3D, Tailwind CSS, IndexedDB, Web Audio API, pnpm, Vitest and Playwright; inspect installed versions and APIs. No engine rewrite.
- Entirely client-side, no backend, database server, accounts, telemetry, online multiplayer, monetization or remote runtime assets.
- Keep true 3D rendering and physics with constrained 2.5D driving and simple accelerator/brake controls.
- Retain five vehicles, five biomes and twelve authored career challenges as scope caps. Reuse content through carefully designed variants. Do not add new vehicles, biomes or redundant modes.
- Preserve existing saves, cosmetics, unlocks and historical records. Version generator, physics and scoring changes when compatibility requires it.
- Fixed 60 Hz physics, interpolated rendering, bounded catch-up, one gameplay loop. Graphics quality must not affect simulation outcomes.
- Original or appropriately licensed local assets only; preserve V2 asset completeness and V3 vehicle/wheel quality.

## 3. Phase A — Evidence and baseline (P0)

Play the current game before planning changes. Capture representative runs across shipped vehicles, environments, modes and quality presets. Record actual friction points: stuck vehicles, unfair obstacles, fuel starvation, confusing controls, camera occlusion, reward imbalance, input latency and resource growth. Rank defects by impact and reproducibility. Establish a baseline with fixed seeds, tuning, browser, device, resolution and build. Capture screenshots and exact test results. Record unavailable measurements as NOT RUN. Select the highest-value improvements based on evidence, not assumptions.

Acceptance: V4 gate inventory, reproducible defects, benchmark configuration and prioritized worklist. Unverified gates remain unverified.

## 4. Phase B — Terrain fairness and generation (P0)

Make traversability a permanent gameplay invariant. Every mandatory route must be achievable with the minimum vehicle configuration available at that progression stage using normal controls. Optional advanced lines may require upgrades if clearly communicated and a valid alternative exists.

Inspect actual terrain mesh, colliders, seams, obstacle dimensions, wheel radius, wheelbase, ground clearance, suspension travel, approach/departure/breakover geometry, traction, torque and fuel constraints. Reproduce the earlier near-vertical vehicle obstruction if the seed or fixture is available. If unavailable, create a representative regression fixture and label it as such. Do not merely increase torque, remove all obstacles or disable collisions.

- Define data-driven terrain envelopes per intended vehicle class and progression tier: grade, curvature, transition length, step height, gap, landing zone and surface grip. Derive bounds from measured vehicle behavior, not arbitrary universal angles.
- Validate generated chunks and adjacent seams before activation. Include moving obstacles' approach, timing, safe exit and retry opportunities. Reject unsafe combinations with bounded attempts and a deterministic safe fallback.
- Use reproducible seeded generation. Separate cosmetic randomness from gameplay randomness. Keep chunk lifecycle and memory bounded. Avoid expensive runtime searches; precompute or cache safe templates when justified.
- Add meaningful variety using existing terrain primitives: rolling hills, technical climbs, rhythm sections, recovery flats and optional stunt lines. Preserve readable silhouettes and approach visibility.
- Prevent mandatory fuel pickups from being unreachable or spaced beyond achievable range. Avoid impossible combinations of low traction, steep grades and fuel scarcity.
- Allow reversal/retry where appropriate and a clear restart when a run is genuinely lost. Do not silently teleport or award progress for recovery exploits.

Validation: geometry constraints are necessary but not sufficient. Use deterministic physics-driven test inputs and real browser gameplay with normal controls. Test starter vehicle without upgrades, minimum eligible configurations for authored stages, representative upgraded vehicles, all shipped biomes and chunk seams. Include at least 100 fixed seeds per shipped biome for inexpensive generator checks and a smaller documented stratified physics traversal suite. Record seed, configuration, failure location and reason. A finite suite is evidence, not proof that every possible seed is traversable.

Acceptance: known blocker fixtures pass; all authored mandatory routes are verified playable; sampled generator/physics suites have no unresolved mandatory traversal failures; no visible/collider mismatch or unbounded generation work.

## 5. Phase C — Driving quality and difficulty (P0/P1)

Audit existing vehicle tuning and surface profiles before changing them. Improve low-speed traction, throttle response, braking, suspension damping, wheel contact, airborne balance and landing stability where measured defects exist. Preserve distinctive vehicle strengths and visible wheel synchronization. Use data-driven tuning with documented units and limits. Cosmetic changes must not alter physics.

Introduce or refine a predictable difficulty curve based on distance or authored progression. Use readable obstacle sequences, recovery intervals and explicit difficulty tiers. If adaptive assistance is useful, make it optional, transparent and limited to noncompetitive practice; never silently alter seeded challenges, records, physics or rewards. Do not punish skilled players with hidden difficulty changes. Keep controls simple; avoid mandatory new ability buttons.

Acceptance: representative vehicles feel distinct; starter remains viable; no new rollover, tunneling, jitter, stuck-input or wheel alignment regressions. Compare repeatable acceleration, braking, climbing and landing scenarios before/after. Record subjective playtest observations separately from measured results.

## 6. Phase D — Progression and economy (P1)

Audit actual V4 career, rewards, upgrades, mastery, challenges and scoring. Model representative beginner, intermediate and skilled progression paths. Tune costs, fuel placement, objective thresholds and reward pacing to avoid grind, dead ends and dominant upgrade strategies. Keep all introductory objectives achievable without purchases. Give clear upgrade comparisons and explain practical effects. Preserve earned balances and unlocks; do not reset or devalue existing progress silently.

Keep reward settlement idempotent across retries, reloads and duplicate callbacks. Test clock changes and repeat challenge rewards. Version records affected by tuning or scoring changes; retain historical results with compatibility labels. No artificial wait timers, compulsory daily play or monetization.

Acceptance: documented economy scenarios, reachable objectives, verified reward calculations, save compatibility and no duplicate settlement.

## 7. Phase E — Premium presentation and player journeys (P1)

Review actual main menu, garage, stage selection, gameplay, pause, results and settings. Reduce unnecessary navigation and improve quick retry, resume, upgrade comparisons and next-stage guidance. Keep HUD readable at small mobile sizes. Maintain keyboard, touch, focus, contrast, reduced motion and existing gamepad behavior. Handle blur, visibility, pointer cancellation and orientation changes safely.

Refine existing camera follow, look-ahead, damping and obstacle visibility. Avoid excessive shake, clipping, sudden zoom and loss of vehicle visibility. Add restrained surface-aware dust, tire/engine audio, landing feedback and biome ambience only where they improve readability or feel. Respect mute, reduced motion and quality presets. Use pooled effects and shared resources.

Preserve original vehicle silhouettes, wheel tread/rims, suspension movement and asset coverage. Audit all new UI and gameplay elements for missing icons, thumbnails, models and placeholder text. Use local SVG, optimized images and reusable geometry. Capture before/after screenshots and inspect real rendered gameplay; do not claim artistic approval without user review.

Acceptance: complete player journeys verified at desktop/mobile viewports, no missing assets or stuck controls, camera keeps vehicle and upcoming hazards readable, no performance regression.

## 8. Phase F — Optional replayability refinements (P2)

Only after mandatory gates: improve existing local statistics and compatible ghost playback. Offer concise records by vehicle, biome and challenge, with bounded history. If justified, prototype a small local challenge creator using existing validated terrain templates and seed selection; no free-form geometry editor, online sharing service or new physics engine. Validate imported challenge definitions, bound input sizes and reject incompatible versions. User-created challenges must not corrupt career records or award duplicate progression rewards. Defer if complexity or performance exceeds scope. Existing shipped features must remain functional even if expansions are deferred.

## 9. Phase G — Performance and lifecycle (P0 throughout)

Retain existing budgets; do not silently relax them.

| Metric | Target |
|---|---|
| Desktop 1080p | 60 FPS on representative hardware |
| Mid-range mobile | At least 30 FPS; aim for 60 |
| Physics | Fixed 60 Hz with bounded catch-up |
| Initial menu compressed transfer | Under 300 KB |
| First-play compressed transfer | Under 5 MB including WASM and assets |
| Low-quality draw calls | Under 100 |
| Low-quality visible triangles | Under 150,000 |
| Long-session resources | Bounded after warm-up |

Measure p50/p95/p99 frame times, FPS, physics step cost, generator cost, draw calls, triangles, active chunks/bodies, transfer size and available memory indicators. Use identical seeds, vehicle tuning, device, browser, resolution and preset for comparisons. Record methodology and actual hardware. Mobile viewport emulation is not physical-device evidence. Investigate regressions rather than hiding them behind lower defaults. Quality adaptation affects presentation only.

Pool transient resources, reuse geometry/materials, bound chunk queues and histories, avoid per-frame allocations and excessive reactive updates, dispose GPU/physics/audio resources and lazy-load optional content. Run at least a 30-minute gameplay soak and 30 restart/menu cycles; include garage switches, challenge retries and chunk streaming. Track sustained growth after warm-up. Simplify or defer costly additions. Budget exceptions require explicit user review.

## 10. Phase H — Verification and release assessment (P0/P1)

Inspect actual package scripts. Run configured type checks, lint, unit/integration tests, production build and Playwright. Add focused regression coverage:

| Area | Required evidence |
|---|---|
| Terrain | Seed constraints, seams, fallback, blocker fixtures, physics traversal and browser play |
| Vehicles | Minimum configurations, traction, suspension, wheel transforms, landing and braking |
| Progression | Reachable objectives, economy scenarios, reward idempotency and record compatibility |
| Persistence | Prior save fixtures, migration, corrupt data and storage failure handling |
| Input/UI | Keyboard/touch, simultaneous pedals, focus, cancellation, resize, asset loads |
| Replay | Existing ghost/challenge compatibility and bounded storage |
| Performance | Comparable benchmark, soak, restart and resource trends |
| Packaging | Clean static build, offline behavior if shipped, graceful WebGL/audio/storage failures |

Manually play representative routes in the browser with normal controls; capture evidence of obstacle traversal, vehicle visuals, camera, garage and results. Report exact pass/fail/skipped counts and NOT RUN items. Never equate automated test success with complete visual or gameplay verification. No fabricated benchmarks, implementation progress or physical-device claims.

## 11. Documentation and sequencing

Create `docs/roadmap/GAME_EVOLUTION_PROGRESS_V5.md` with phase, priority, dependencies, status, evidence, tests, performance impact and limitations. Use NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED and DEFERRED. Update docs index and existing architecture, testing and performance docs. Document terrain envelopes, generator fallback, reproducible seeds, vehicle tuning, economy assumptions, compatibility versions and benchmark commands. Preserve earlier roadmaps as historical records.

Sequence: A first; B and C coordinate closely; D after relevant physics/scoring contracts; E can proceed independently where safe; G throughout; F only after mandatory gates; H final. Continue autonomously without routine confirmations, but ask for significant scope/architecture decisions or genuine blockers. Do not treat missing user approval as approval.

## 12. Completion gates and report

V5 is not complete until mandatory gates are verified: previous vehicle and asset quality preserved; known impassable obstacles fixed; authored routes playable; sampled terrain regression suites pass; no critical input, save, progression or resource regressions; performance budgets measured and met; optional work explicitly deferred or verified. Unavailable evidence remains unresolved, not a pass.

Report implemented changes, changed files, screenshots, terrain test seeds/configurations, actual test counts, benchmark comparisons, remaining limitations, deferred work, local play/build commands and READY / NOT READY recommendation with reasons. Do not commit, push or deploy without explicit authorization.
