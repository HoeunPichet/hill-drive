# Summit Rush — V8: Project Apex

Date: 2026-12-31
Status: Proposed roadmap; implementation and verification pending.

## Mission
Deliver a distinctive, polished, reliable client-side 3D driving game. Prioritize player value, fair physics, proactive defect discovery and measured performance over feature count.

## A — Baseline and defect triage (P0)
- Inspect V1–V7 roadmaps, actual code, GitHub issues, dependencies, saves and assets. Identify existing equivalents of proposed features; improve rather than duplicate them.
- Play the game in a real browser. Record screenshots, reproducible defects, terrain seeds, vehicle configuration, browser/device and performance baseline.
- Audit input, physics, terrain, camera, progression, economy, persistence, audio, rendering, accessibility, navigation and lifecycle behavior.
- Fix gameplay blockers, crashes, data loss and major regressions before optional expansion. Continue independent work when blocked.

## B — Intelligent Terrain Director (P0)
- Derive conservative obstacle envelopes from actual vehicle geometry, clearance, wheel radius, torque, traction and suspension. Validate mandatory routes against the minimum available vehicle capability; optional advanced routes may require upgrades.
- Generate deterministic varied routes with readable transitions, recovery areas and appropriate difficulty. Ensure visible terrain and colliders agree. Reject invalid candidates with bounded retries and safe fallback generation.
- Test at least 100 fixed seeds per environment with structural checks, plus representative physics traversal and real browser gameplay using normal controls. Record seeds and inputs for failures. Generator checks alone do not prove traversability.

## C — Apex Flow and vehicle personality (P1)
- Prototype a skill-feedback system rewarding smooth climbs, controlled landings, momentum management and recovery. Use bounded rewards and cooldowns; prevent stationary farming and reward duplication.
- Improve distinct vehicle handling using measured tuning rather than arbitrary power increases. Preserve fair starter progression and existing saves.
- Make feedback readable, optional where appropriate, and non-obstructive. Avoid forced camera changes during driving.
- Verify score behavior, progression balance and restart/reset semantics. Defer the prototype if it does not improve playtesting outcomes.

## D — Dynamic world and personal rival (P1)
- Reuse existing environments and assets. Prototype surface/weather variation with clearly communicated traction effects and deterministic generation. Never introduce impossible mandatory terrain or unpredictable control loss.
- Improve engine, tire and landing audio with bounded concurrent voices; respect mute, reduced-motion and quality settings.
- Improve existing ghost replay if present; otherwise implement a lightweight local personal-best ghost with versioned seed, vehicle configuration and physics compatibility metadata. Ghosts are non-colliding. Bound storage and reject incompatible recordings gracefully.
- Avoid online services, multiplayer, additional vehicles or environments unless separately authorized. Defer expensive effects if performance regresses.

## E — Developer diagnostics and defect elimination (P0)
- Add development-only toggles for colliders, contact points, suspension travel, wheel slip, velocity, seed, simulation timing and resource counters where useful. Keep diagnostics out of normal production gameplay and avoid leaking user data.
- Provide reproducible scenarios for stuck vehicles, tunneling, invalid terrain, lost input, duplicate rewards, corrupt saves, audio overlap, resource leaks and lifecycle races. These are investigation targets, not confirmed bugs.
- Capture console errors, deterministic input traces where practical, and minimal reproduction steps. Identify root cause, implement targeted fixes, add regression tests, and verify in browser. Do not suppress errors or weaken tests.
- Exercise rapid input, focus loss, pause/resume, resize, orientation changes, repeated restarts, different quality settings, fresh and migrated saves. Inspect related code for recurring defect classes.

## F — Premium polish (P1)
- Preserve V6 design identity while fixing actual visual and usability defects. Audit all screens, controls, icons, models, textures and feedback. Ensure clear HUD and accessible keyboard/touch interactions.
- Capture before/after screenshots and test representative desktop and mobile layouts. Use original or appropriately licensed optimized assets.

## G — Performance and release gates (P0)
- Preserve current stack and client-only architecture; no backend, database server, authentication or external runtime dependency. Preserve local progress and fixed-step physics.
- Respect existing approved budgets; previous planning targets include 60 desktop FPS, 30–60 mobile FPS, 60 Hz physics, compressed initial menu below 300 KB, first-play transfer below 5 MB, low-quality draw calls below 100 and visible triangles below 150k. Confirm definitions and baseline against repository docs; report conflicts rather than silently relaxing targets.
- Measure frame-time distribution, loading, memory/resource trends and rendering counts on documented devices and scenarios. Run 30-minute sessions and 30 restart/menu cycles. Avoid unbounded caches, listeners, audio voices, replay storage and GPU resources.
- Run relevant tests, lint, type checks and production build. Record exact commands, results, skipped tests and limitations. Actual browser playtesting is mandatory; do not claim manual testing that was not performed.
- No known unresolved P0/P1 defects for V8 completion. If a gate cannot be verified, report V8 as incomplete and explain the blocker. Optional prototypes may be deferred with reasons.

## H — GitHub and documentation (continuous)
- Authorized: manage Summit Rush GitHub issues, labels, milestones, dependencies, comments and status; create V8 milestone; deduplicate and reopen regressions. Close implementation issues only after acceptance criteria are verified and clearly distinguish local fixes from merged changes.
- P0: blockers/crashes/data loss/severe performance failures; P1: major functionality or usability; P2: minor defects; P3: cosmetic/low impact. Record expected/actual behavior, reproduction, root cause, fix, tests and remaining limitations.
- Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V8.md and relevant architecture/testing/performance documentation. Keep verified evidence and issue links synchronized. Preserve existing work.
- Do not commit, push, merge, deploy or modify repository security settings without explicit authorization. Do not expose credentials.

## Completion report
Summarize implemented and deferred features, confirmed defects and fixes, issue status, screenshots, browser scenarios, test commands/results, performance comparisons, unresolved limitations and release readiness. Never fabricate results. Continue autonomously through mandatory phases; ask only for genuine blockers or major architectural decisions.
