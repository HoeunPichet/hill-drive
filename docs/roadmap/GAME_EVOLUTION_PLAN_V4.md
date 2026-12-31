# Summit Rush — Game Evolution Plan V4

**Status:** Proposed in advance; implementation is gated on V3 verification.

## 1. Mission and execution mandate

Act as a senior game engineer, gameplay designer and performance specialist. Make Summit Rush rewarding to replay, easy to learn and reliable enough for a small public release. Prefer depth from existing systems over content volume. This is an original stylized 3D hill-climbing game, not a clone of another game's assets or branding.

Read `docs/CURSOR_GAME_PROMPT.md`, all V1–V3 roadmaps and progress trackers, and architecture, testing and performance documentation. Inspect the actual working tree, installed dependencies, save schema, course generator, physics, rendering, assets and tests. Preserve unrelated work. Establish what is already implemented, verified, incomplete or deferred; do not duplicate features. This plan is prospective, not evidence of V3 completion.

Do not start dependent V4 gameplay changes until V3's mandatory vehicle body, wheel, suspension, asset and performance gates are verified. Continue independent documentation or test preparation if blocked. Do not treat missing user visual approval as approval. Do not commit, push or deploy without explicit authorization.

## 2. Constraints and scope

- Retain Svelte 5, TypeScript, Vite, Three.js, Rapier 3D, Tailwind CSS, IndexedDB, Web Audio API, pnpm, Vitest and Playwright; verify installed APIs. No engine rewrite.
- Entirely client-side; no backend, database server, accounts, telemetry, ads, monetization, online multiplayer or remote runtime assets.
- True 3D rendering and physics with constrained 2.5D driving. Keep accelerator/brake as the primary controls. No open world or free steering.
- Retain the V2 caps of five vehicles, five biomes and twelve authored career challenges. Reuse existing content; do not add another biome or vehicle. Seeded variants are not new authored stages.
- Preserve V3 vehicle quality, wheel synchronization, suspension, original asset coverage and accessibility. Use original or appropriately licensed local assets and record attribution.
- Preserve saved progress, records, cosmetics and unlocks. Version physics, generator and scoring changes where needed; keep historical records readable.
- Fixed 60 Hz physics, interpolated rendering, bounded catch-up, one gameplay loop. Graphics settings must not change simulation outcomes.

## 3. Phase A — Audit and release baseline (P0)

Play the current build using representative vehicles and courses. Inspect V3 visual evidence, wheel contact and rotation, controls, collision behavior, save migration, economy and performance. Inventory V1/V2 features such as ghosts, challenges, stunt rewards, gamepad and offline support; mark existing functionality rather than implementing it again. Record reproducible defects and prioritize blockers. Capture baseline screenshots, seeded run metrics and test counts. Identify the three most important gameplay friction points through actual play, not speculative redesign.

Acceptance: evidence-backed inventory, V3 gate status, baseline benchmark configuration and prioritized V4 backlog. Any unverified gate remains explicitly unverified.

## 4. Phase B — Adventure and progression refinement (P1)

Reuse the existing career catalog and its twelve-stage cap. Organize stages into introductory, intermediate and advanced tiers with clear objectives, prerequisites and bronze/silver/gold targets. Provide a compact adventure overview with the next recommended stage, personal best, completion status and rewards. Preserve existing endless and time-trial modes rather than adding redundant modes.

Introduce a small interactive tutorial inside an existing introductory stage: acceleration, braking, balancing over hills, fuel and safe landing. Use contextual prompts, allow skip/replay, and avoid blocking controls. Explain upgrades through actual driving outcomes. Add quick retry and a useful results screen showing why a run ended, objective progress, best result and earned rewards.

Balance unlocks and prices using example progression paths and actual playtests. Starter vehicle must complete introductory objectives without grinding. No artificial wait timers or compulsory daily play. Keep settlement idempotent across restart, reload and duplicate callbacks; do not reward abandoned or invalid runs unless existing rules explicitly allow it.

Acceptance: no progression dead ends; all shipped stages have reachable objectives and verified thresholds; tutorial is skippable; rewards and unlocks survive reload without duplication.

## 5. Phase C — Terrain interactions and driving depth (P1)

Prototype one interactive obstacle family first: a bounded moving platform or bridge on an authored course. Choose based on current terrain/physics architecture. Use simple colliders, fixed-step motion, deterministic activation and clear visual cues. Avoid unsafe gaps, tunneling, unpredictable seams and impossible landings. Add at most one additional obstacle family (e.g. breakaway barrier) only if the first meets performance and gameplay gates. Prefer scripted state transitions to costly fracture simulation.

Retain existing surface profiles and vehicle handling. Give vehicles distinct passive strengths through data-driven tuning (traction, clearance, acceleration, stability) rather than adding mandatory ability buttons. Optional active ability is deferred unless a compelling design can preserve simple controls and balance. Do not change cosmetic-only physics.

If V2 route choice exists, refine it; otherwise use optional stunt lines on a single track. Do not introduce branching geometry that requires free steering. Ensure obstacle placement has safe approach/exit zones and generator constraints; validate across representative seeds and vehicle configurations.

Acceptance: obstacles are readable, reproducible and traversable; no known collision or chunk-lifecycle regressions; all mandatory objectives remain completable; resource counts remain bounded.

## 6. Phase D — Stunts, feedback and scoring (P1)

Audit existing stunt detection and rewards. Improve air-time, flips, clean landings and combo feedback only where missing or inaccurate. Derive events from fixed-step simulation state, not render frames. Use unwrapped angular motion, contact transitions and bounded thresholds; reject repeated contact jitter, invalid landings and duplicate scoring. Award landing-dependent stunts only after a valid landing. Document scoring rules and version changes affecting records.

Add lightweight feedback: readable score popups, restrained camera response, pooled dust/landing particles, surface-aware audio and a clear combo indicator. Respect reduced motion, mute and quality settings. No expensive effects or UI updates at physics frequency. Keep HUD uncluttered.

Acceptance: seeded tests cover successful and failed stunts, duplicate events, pause, restart and frame-rate variation. Feedback matches actual events and scoring remains consistent across graphics presets.

## 7. Phase E — Local replayability and statistics (P1/P2)

Refine existing seeded challenge rotation or implement a minimal version if missing. Offer one daily and one weekly offline challenge using a stable date/seed convention documented in code. Allow replay of past seeds without duplicate milestone rewards. Local clock changes are expected; do not promise anti-cheat or online competition. No network requirement.

If personal-best ghost racing is already present, improve reliability and visibility. Otherwise implement only for fixed compatible courses after P0/P1 gates: bounded sampled transforms, interpolated playback, no second physics simulation, no collision or scoring influence. Store course seed, generator/physics/scoring version, vehicle/tuning configuration and recording format. Reject incompatible ghosts gracefully and preserve historical records. Bound recording duration, size and retained entries.

Provide useful local statistics: best distance/time, stage medals, vehicle mastery and selected stunt records. Avoid tracking redundant events or unbounded history. Reuse existing achievement definitions and icons. Add no global leaderboard.

Acceptance: repeatable challenge definitions, compatible ghosts play without affecting gameplay, storage remains bounded, clock changes and reloads do not duplicate rewards, statistics match settled runs.

## 8. Phase F — UX, accessibility and release packaging (P1)

Review main menu, garage, stage selection, HUD, pause, results and settings as complete player journeys. Improve navigation, focus, labels, contrast, safe areas, touch target sizes and simultaneous pedal input. Handle pointer cancellation, blur, visibility changes, resize and orientation changes without stuck input. Preserve keyboard and existing gamepad support; gamepad expansion is optional.

Retain V2 asset completeness and V3 vehicle visual gates. Add original icons and thumbnails for new interactions and challenge states; no emoji placeholders or broken references. Use local SVG, optimized images and reusable low-poly geometry. Verify actual rendered screens at desktop and mobile viewport sizes.

If offline PWA support exists, validate it. If absent, implement only after mandatory gameplay and performance gates, using minimal compatible tooling. Cache versioned build assets, avoid stale mixed-version bundles, provide safe update behavior outside active runs, and test offline launch after initial successful load. Handle unavailable storage and cache failures gracefully. Optional save export/import must validate schema and size, confirm replacement and avoid destructive defaults. No automatic deployment.

Acceptance: complete player journeys work, no missing mandatory assets, accessible controls remain usable, and optional offline features have explicit verified or deferred status.

## 9. Phase G — Performance and reliability (P0 throughout)

Retain earlier budgets; never silently relax them.

| Metric | Target |
|---|---|
| Desktop 1080p | 60 FPS on representative hardware |
| Mid-range mobile | At least 30 FPS; aim for 60 |
| Physics | Fixed 60 Hz, bounded catch-up |
| Initial menu compressed transfer | Under 300 KB |
| First-play compressed transfer | Under 5 MB including WASM and assets |
| Low-quality draw calls | Under 100 |
| Low-quality visible triangles | Under 150,000 |
| Long sessions | Bounded memory, physics, GPU and audio resources |

Use identical seeds, vehicles, tuning, browser, resolution, device and preset for before/after comparisons. Record FPS, p50/p95/p99 frame times, draw calls, triangles, active bodies/chunks, transfer sizes and available memory indicators. Report actual device and measurement method; mobile emulation is not physical-device evidence. Mark unavailable measurements NOT RUN.

Pool transient objects, cap particles and recordings, reuse geometry/materials, dispose physics and GPU resources on lifecycle transitions, avoid per-frame allocations and unnecessary reactive UI updates. Lazy-load optional assets. Adaptive quality may change presentation only. Run at least a 30-minute gameplay soak and 30 restart/menu cycles, including garage switches and challenge retries. Compare resource trends after warm-up; investigate sustained growth rather than assuming garbage collection is a leak. Simplify or defer costly features. Budget exceptions require user review.

## 10. Phase H — Verification and release candidate (P0/P1)

Use existing project scripts and testing infrastructure. Verify actual script names before execution. Run type checks, lint if configured, unit/integration tests, production build and Playwright. Add focused tests for:

| Area | Verification |
|---|---|
| V3 regression | Vehicle bodies, wheel transforms, suspension and collision alignment |
| Progression | Prerequisites, thresholds, tutorial skip, retry, unlocks and settlement |
| Terrain | Seed repeatability, obstacle motion, seams, contact and chunk cleanup |
| Stunts | Valid/invalid landing, angle wrap, duplicate events, pause and restart |
| Challenges | Date boundaries, clock changes, repeat rewards and versioning |
| Ghosts | Compatibility, bounded storage, playback and non-interference |
| Persistence | Prior save fixtures, migrations, corrupt data and storage failures |
| Browser | Full player journeys, touch/keyboard, resize, blur and asset loads |
| Performance | Reproducible benchmark, soak and resource lifecycle |
| Offline (if shipped) | First load, offline reload, cache update and recovery |

Manually play representative stages and vehicles; capture screenshots of tutorial, obstacles, stunts, progression and results. Verify existing V3 vehicle visuals remain intact. Do not claim subjective art approval or physical-device coverage without evidence. Record exact pass/fail/skipped counts, failures and limitations. Test clean static build startup and graceful handling of unavailable WebGL/audio/storage. No deployment without authorization.

## 11. Documentation, sequencing and release gates

Create `docs/roadmap/GAME_EVOLUTION_PROGRESS_V4.md` with phase, priority, dependency, status, evidence, tests, performance impact and limitations. Use NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED and DEFERRED. Update docs index and existing architecture/testing/performance docs. Document course and obstacle contracts, scoring rules, challenge seed convention, record compatibility, save migrations, asset licenses and reproducible benchmark commands. Preserve V1–V3 specifications as historical records.

Sequence: A first; B and D may proceed independently after relevant V3 gates; C prototype before expansion; E after scoring and compatibility contracts; F throughout; G throughout; H final. Optional ghosts, PWA, save import/export and second obstacle family must not block mandatory release work unless already shipped and regressed. Continue independent tasks when blocked. Ask only for genuine blockers or significant scope/architecture decisions.

Release gates: V3 vehicle/wheel and asset quality preserved; mandatory V4 objectives verified; no known critical gameplay, save, input or resource regressions; all shipped stages playable; performance budgets measured and met or explicitly unresolved; optional features clearly marked. Do not call the game release-ready with failed or unverified mandatory gates.

Final report: implemented features, changed files, screenshots, actual test results, baseline comparison, remaining limitations, deferred features, local play/build commands and release recommendation (READY / NOT READY with reasons). Do not commit, push or deploy without explicit authorization.
