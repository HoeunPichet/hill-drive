# Summit Rush — Game Evolution Plan V2

## 1. Cursor execution mandate

Act as a senior browser game engineer, gameplay designer and technical artist. Deliver a focused second evolution of Summit Rush: more distinctive driving, richer environments and meaningful progression without turning it into a large game.

Read `docs/CURSOR_GAME_PROMPT.md`, `docs/roadmap/GAME_EVOLUTION_PLAN_V1.md`, the architecture, testing and performance documentation, and inspect the actual code, working tree and installed dependency APIs. Locate moved files if necessary. V2 extends V1; it does not replace its architectural constraints or excuse unfinished mandatory work.

Audit V1 features as verified, implemented but unverified, partial, missing or deferred. Establish a reproducible baseline before changes. Resolve critical V1 defects first; do not duplicate existing features. Optional V1 features remain optional unless explicitly selected here. Implement in dependency order, continuing independent work when blocked. Do not stop after planning. Preserve unrelated work and existing saves. Do not commit, push or deploy without authorization.

## 2. Scope and architecture constraints

- Retain Svelte 5, strict TypeScript, Vite, Three.js, Rapier 3D, Tailwind CSS, IndexedDB, Web Audio API, pnpm, Vitest and Playwright. Verify installed APIs and use compatible versions; avoid unnecessary upgrades.
- Entirely client-side and statically hosted. No backend, database server, accounts, telemetry, ads, paid currency or online multiplayer.
- True 3D graphics and physics with constrained 2.5D driving. No open world or additional game engine. Use original art, branding and audio.
- Keep fixed 60 Hz physics, interpolated rendering, bounded catch-up, a single gameplay loop and low-frequency UI snapshots. Do not tie simulation to UI reactivity.
- Extend existing typed catalogs and shared lifecycle. No speculative ECS, plugin framework or wholesale rewrite.
- Content cap for V2: at most five vehicles and five biomes total, including V1 content. Career is a progression layer over existing modes, not another engine. Ship fewer additions if quality or performance suffers.

## 3. Phase A — Driving refinement and reliability (P0)

- Profile and tune throttle response, braking, traction, suspension, landing stability, airborne pitch and reverse transitions on representative seeded courses.
- Introduce data-driven surface profiles (grass, sand, ice, mud, rock) with bounded grip and rolling resistance. Use contact information supported by the installed physics API. Keep surface changes readable through color, particles and audio. Avoid random or abrupt grip loss.
- Improve engine load and slip audio, suspension animation and speed-dependent camera framing. Keep shake optional and avoid camera-induced motion sickness.
- Fix terrain collision seams, tunneling, stuck input, unfair rollovers, duplicate pickups and run settlement defects found during the audit.
- Provide an optional lightweight practice course for tuning and learning controls. No rewards farming in practice.

Acceptance: reproducible seeded tests cover surface transitions, steep climbs, jumps, braking and restart; no known critical lifecycle or scoring defects; manual playtest notes compare handling before and after. All quality presets preserve identical gameplay rules.

## 4. Phase B — Visual identity and environmental interaction (P1)

- Improve existing biomes before adding new ones. Use coherent color palettes, layered scenery, low-poly terrain details, simple fog and restrained lighting. Preserve visibility of the upcoming track and pickups.
- Add Jungle Trail and Volcanic Ridge only after the existing terrain pipeline is stable. Jungle uses muddy sections and roots; volcanic terrain uses rocky slopes and clearly marked hazards. Avoid expensive fluid, fire or vegetation simulations.
- Add lightweight water visuals where useful, using simple geometry/materials rather than real-time reflections. If water affects driving, use bounded surface parameters and clearly communicate them.
- Add a small obstacle catalog: logs, rocks, ramps and shallow puddles. Prefer static colliders; cap dynamic objects. Ensure hazards are visible with sufficient reaction distance and do not generate impossible courses.
- Prototype route choice only in authored challenge courses: a clearly signposted safe route versus a harder reward route. Keep a constrained track model; do not add free steering or intersecting physics paths. If existing terrain architecture cannot support this cheaply, defer branching and use optional stunt lines on a single track.
- Pool decorations and effects, use instancing, shared geometry/materials and distance culling. No mandatory post-processing or volumetric effects.

Acceptance: new environments differ in both appearance and handling; seed/version reproduces terrain; obstacles have matching visuals/colliders and valid placement; no unbounded object growth or invisible hazards. Compare draw calls and frame times against V1.

## 5. Phase C — Vehicles, tuning and garage (P1)

Add up to two distinct vehicles if V1 already has three:

| Vehicle | Strength | Trade-off |
|---|---|---|
| Rally car | Acceleration and smooth-course speed | Limited clearance on rough terrain |
| Monster truck | Obstacle clearance and suspension travel | Higher center of mass and rollover risk |

- Reuse the existing vehicle catalog and physics controller. Tune mass, torque, suspension and traction within documented ranges; avoid per-vehicle engine forks.
- Add optional tuning presets (balanced, climbing, speed) using bounded parameter adjustments. Preserve upgrade levels; prevent presets from bypassing progression. Show understandable stat trade-offs rather than misleading precision.
- Expand original paint palettes and wheel cosmetics. Cosmetic changes must not secretly alter physics. Keep asset reuse and download budgets.
- Improve garage comparison, upgrade previews, purchase confirmation where appropriate, selected-state feedback and affordable/unaffordable states. Render garage previews on demand or at a bounded rate.
- Preserve unlocks, currency, upgrades and selected vehicle across migration. Purchases and reward settlement must remain atomic and idempotent.

Acceptance: vehicles feel materially different on identical seeded courses; tuning has testable bounded effects; no negative balances or duplicate purchases; existing saves migrate correctly; garage resources are released when gameplay starts.

## 6. Phase D — Career and skill progression (P1)

Build a compact local career layer using existing Hill Challenge, Time Trial and Endless Adventure modes. Do not replace existing free-play access.

- Start with 12 authored seeded challenges total across available biomes, including existing compatible challenges. Organize into introductory, intermediate and advanced tiers. Use explicit objectives and bronze/silver/gold thresholds tuned by playtesting.
- Objectives may include reaching a finish, fuel efficiency, controlled landings, climbing a steep section or completing a course within time. Avoid adding a separate mode for every objective.
- Introduce vehicle mastery milestones based on valid completed runs and skill achievements. Rewards are local coins or cosmetics; avoid daily-login pressure and excessive grinding.
- Add a clear career overview showing next challenge, completion, best result, rewards and unlock conditions. Provide quick retry and return to garage.
- Keep first-play experience short: teach throttle/brake, fuel and landing control through contextual hints or an optional tutorial; allow skipping and replaying.
- Balance economy using documented example progression paths. Ensure starter vehicle can complete introductory challenges without purchases. Cap exploit-prone rewards; settle once per run.

Acceptance: challenge definitions are validated, all shipped challenges are manually completable, unlock rules have no dead ends, pause does not advance active time, records are keyed by course/generator version and rewards survive reload without duplication.

## 7. Phase E — Replayability and local competition (P2)

- If not already implemented, add local personal-best ghost racing for fixed courses. Use bounded sampled transforms and interpolation, not a second simulated vehicle. Include seed, generator version, vehicle/tuning configuration and recording format version. Reject incompatible data gracefully.
- Add a seeded challenge rotation that works offline. Use local date only as a convenience; clock changes must not corrupt progression or grant unlimited rewards. Allow replay of previous seeds without repeat milestone rewards.
- Add a compact personal records screen filtered by mode, biome and vehicle. No global leaderboard claims or remote services.
- Optional: replay viewer and photo mode using existing sampled transforms, one active camera and bounded storage. No video recording pipeline.
- Optional: gamepad, offline PWA and save export/import if deferred in V1. Validate imported data and size, confirm replacement, handle cache updates and storage failures. Do not add these merely to meet a feature count.

Acceptance: ghosts never influence collisions or rewards, storage remains bounded, incompatible recordings fail safely, local records persist, and all optional features have explicit status and performance evidence.

## 8. Phase F — UX, accessibility and mobile (P0/P1)

- Refine menu navigation, garage, map selection, career, HUD, pause and results into a consistent original visual system. Avoid unnecessary UI animation and large asset downloads.
- Prioritize readable speed/fuel/distance, clear objective progress and unobtrusive stunt feedback. Show only relevant mode-specific HUD elements.
- Support keyboard, simultaneous touch pedals, input cancellation on blur/pause and optional gamepad. Offer adjustable touch control size and placement within safe bounds, reduced motion, audio controls and accessible contrast. Ensure settings actually affect behavior.
- Test landscape and portrait/rotate hint, safe-area padding, resizing, focus management, visibility changes and browser audio restrictions. Pause safely on backgrounding; avoid giant catch-up steps on resume.
- Add adaptive rendering quality with hysteresis and cooldown to avoid oscillation. Let users override it. Adjust DPR, shadows and decorative effects only, never physics frequency or gameplay rules. Do not continuously recreate GPU resources.

Acceptance: representative desktop/mobile layouts have no overlapping controls, stuck inputs or inaccessible navigation; adaptive quality stabilizes under synthetic load and respects manual override; pause/resume and restart release or retain resources appropriately.

## 8A. Phase G — Complete game assets and visual identity (mandatory P1)

Audit every existing screen, state, catalog entry and in-world item for missing icons, images, models, inconsistent styling, broken asset references and temporary placeholders. The coin is a known user-reported example; verify its actual implementation. Maintain an asset inventory with identifier, usage, format, source/license, size and status. Reuse suitable existing assets before creating new ones.

| Category | Required visual coverage |
|---|---|
| Collectibles | Gold coin, fuel can, bonus rewards; distinct in-world models and matching HUD icons |
| HUD | Currency, fuel, speed, distance, timer, score, pause, objective and stunt indicators |
| Vehicles | Accurate thumbnails for each shipped vehicle, locked and selected states |
| Upgrades | Engine, suspension, tires, brakes and fuel tank where supported |
| Garage | Paint, wheels, tuning presets and customization controls |
| Environments | Distinct thumbnails and biome icons for every shipped map |
| Progression | Bronze/silver/gold medals, trophies, mastery and achievement badges |
| Game modes | Adventure, time trial, career and challenge cards |
| Controls and settings | Accelerator, brake, restart, camera, audio, graphics and accessibility |
| Branding | Original game logo, favicon and application icon |

- Establish an original cohesive stylized low-poly art direction, consistent icon stroke/shape, palette, spacing and state treatments. Avoid copied Hill Climb Racing assets, branding, emoji substitutes and generic placeholder boxes. Keep useful text labels and accessible names; icons must not be the sole means of communicating important states.
- Make coins immediately recognizable: gold disc with embossed original symbol, readable silhouette, matching HUD currency icon and optional inexpensive rotation/collection feedback. Fuel cans must be visually distinct from coins and hazards. Preserve collision and reward semantics; animation is cosmetic only.
- Use local SVG for interface icons, optimized WebP for raster thumbnails and shared low-poly Three.js geometry or compact GLB only where justified. Prefer authored procedural geometry and original vector assets; use existing licensed icon sets only if already suitable. Record licenses and attribution for any third-party assets. Do not hotlink images or require external services at runtime.
- Generate vehicle and biome previews from actual shipped content where practical; render once or offline rather than maintaining live canvases for every card. Avoid misleading previews. Provide graceful fallbacks for failed asset loads without treating fallback placeholders as finished art.
- Use shared geometry/materials, instancing for repeated pickups, bounded particle pools and lazy loading for optional content. Avoid per-object textures, expensive shaders, large texture atlases without evidence, and per-frame allocations. Keep all assets within the existing compressed transfer, draw-call and triangle budgets. Measure asset transfer and runtime impact; do not relax budgets.
- Add asset reference validation and browser checks for missing resources, correct icon rendering, locked/selected/disabled states, responsive layout and accessible names. Capture representative desktop/mobile screenshots and manually review visual consistency. Test pickup visibility across all shipped biomes and quality presets.

Acceptance: every shipped gameplay item and relevant UI action has an appropriate final visual or a deliberate documented text-only treatment; no missing or broken asset references, placeholder art or emoji used as core game assets; coin and fuel are distinguishable at gameplay camera distance; previews match shipped content; asset inventory and licenses are documented; no material performance regression. Unimplemented features do not need speculative assets. Record incomplete visual work explicitly rather than claiming completion.

## 9. Performance gates (P0 throughout)

Retain V1 targets; do not silently relax them. Measure production builds, not just development mode.

| Metric | Target |
|---|---|
| Desktop at 1080p | 60 FPS on representative hardware |
| Mid-range mobile | At least 30 FPS; aim for 60 |
| Physics | Fixed 60 Hz, bounded catch-up |
| Initial menu compressed transfer | Under 300 KB |
| First-play compressed transfer | Under 5 MB including WASM/assets |
| Low-quality draw calls | Under 100 |
| Low-quality visible triangles | Under 150,000 |
| Long sessions | Bounded chunks, bodies, particles, recordings and resource trends |

- Measure before and after major phases with identical seed, vehicle, resolution, preset and device. Report p50/p95/p99 frame time, FPS, draw calls, triangles, active physics bodies, chunks and transfer size. Identify hardware, browser and measurement method. Separate CPU/GPU metrics where tooling supports it.
- Run at least a 10-minute gameplay soak and 20 restart/menu cycles. Inspect resource counts and available memory indicators. Do not infer leak-free behavior from one snapshot.
- Lazy-load additional biomes and vehicles; avoid loading all content on first play. Share resources, bound caches and dispose unused GPU/physics/audio resources. Avoid per-frame allocation, storage writes and high-frequency DOM updates.
- Record actual mobile results only when hardware is available; emulation is not a real-device benchmark. Mark missing measurements NOT RUN.
- If a feature causes material regression, optimize, make optional or defer it. Any budget exception requires documented rationale and user review before release readiness is claimed.

## 10. Save compatibility and testing

- Version schemas and migrate actual V1 fixtures. Preserve currency, records, settings, vehicles, cosmetics and upgrades. Validate IDs, ranges and imported data; use safe defaults for removed content. Handle storage quota/corruption and unavailable IndexedDB gracefully.
- Add focused unit tests for surface profiles, tuning bounds, obstacle placement, career definitions/unlocks, reward idempotency, save migration, ghost compatibility and adaptive quality transitions.
- Add browser tests for menu-to-career-to-run-to-results, garage purchases, persistence, pause/resume, input cancellation, resize, restart and optional offline behavior. Reuse existing test infrastructure.
- Run project equivalents of `pnpm check`, `pnpm test`, `pnpm build` and Playwright tests. Record skipped/failed tests honestly. Manual driving, visual and real touch assessments are separate from automated verification.

## 11. Documentation and delivery

Maintain the existing docs structure. Create `docs/roadmap/GAME_EVOLUTION_PROGRESS_V2.md` with phase, feature, priority, dependencies, status, evidence, tests, performance impact and known issues. Use NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED and DEFERRED. Update existing architecture, testing and performance docs rather than duplicating them. Keep README commands and controls accurate. Preserve V1 as historical specification; leave V3 unplanned.

Execution order: A and critical F fixes first; Begin G asset audit alongside A and F; implement core collectible and HUD assets early. B and C next with G visual coverage integrated into each feature; D after stable content and economy; finish G visual verification before release; E only after mandatory work and performance gates. Continue independent tasks when blocked. Do not ship a partially functional option just to fill a menu.

Release criteria: mandatory features verified or explicitly incomplete; no known critical defects; all shipped challenges and controls functional; mandatory G asset coverage and visual verification complete; existing saves preserved; no duplicate rewards; performance gates measured with limitations disclosed. Do not claim release readiness when mandatory gates fail.

At completion report actual changes, before/after measurements, test results, manual playtest findings, deferred features, blockers and exact local play commands. Ask only for significant scope/architecture decisions or genuine blockers requiring user input. Do not commit, push or deploy without explicit authorization.
