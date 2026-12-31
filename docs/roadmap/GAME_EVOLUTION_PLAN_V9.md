# Summit Rush V9 — Project Rivals

**Status:** Proposed development specification | **Date:** 2026-12-31

## 1. Mission and scope

Deliver competitive offline bot racing, improve the entire player-facing UI/UX, and systematically investigate and resolve defects. Preserve the existing technology stack, client-only architecture, saved progress, visual identity and established performance budgets. No backend, authentication, online multiplayer or external AI services.

Review V1–V8 roadmaps, progress trackers, actual code, dependencies, assets and GitHub issues before implementation. Verify previous functionality rather than assuming completion. Capture baseline gameplay screenshots and performance measurements. Reuse existing systems; do not duplicate working features.

## 2. Requirements and proposed defaults

| Setting | Requirement or proposed default |
|---|---|
| Difficulty | Easy, Medium, Hard (required); Medium default proposed |
| Distance | Minimum and default 1,000 m (required) |
| Custom distance | Integer meters; presets 1,000 / 2,000 / 3,000 / 5,000 / 10,000 m where supported |
| Maximum distance | Determine through terrain streaming and numerical stability testing |
| Opponents | Proposed three bots; configurable count within measured performance limits |
| Revival | Automatic, always enabled in Bot Race for all racers |
| Revival delay | Proposed three seconds, unlimited revivals, race clock continues |
| Opponent collision | Proposed non-blocking opponents initially |
| Connectivity | Offline, local persistence only |

Proposed defaults are engineering recommendations, not fixed user requirements. Document any adjustments and supporting evidence.

## 3. Phase A — Baseline and defect triage (P0)

- Inspect actual gameplay in the browser using normal controls, including new-player and advanced progression.
- Audit V8 features, terrain, physics, input, state management, rendering, assets, saves and existing UI.
- Reproduce known issues, establish baseline tests and profile frame times, CPU/GPU load, memory and loading.
- Resolve critical blockers first; continue independent work while dependencies are blocked.

## 4. Phase B — Race engine (P0)

Implement a dedicated Bot Race mode with vehicle, environment, difficulty, opponent count and distance configuration. Validate finite integer distance values at the domain boundary and in the UI; reject values below 1,000 m and above the measured supported maximum. Provide clear validation feedback and default to 1,000 m for new configurations.

Use an explicit race lifecycle: configuration, loading, countdown, running, finished, results and disposal. Keep individual racer recovery states separate from the race lifecycle. Synchronize starting conditions and countdown. Measure progress relative to a common start line using a consistent track-distance coordinate; never use cumulative wheel travel or reverse movement to award forward progress. Place the finish at the configured distance. Use interpolated crossing times or a documented deterministic tie policy for close finishes. Finalize each racer once; prevent duplicate rewards and stale callbacks. Define a bounded post-finish policy so the player never waits indefinitely for opponents. Support restart, rematch, pause and exit.

## 5. Phase C — Bot intelligence and fairness (P0)

Use lightweight deterministic controllers, state machines or utility-based decisions. Bots must drive through the same vehicle control interface and obey the same physics, traction, terrain, fuel and revival rules as the player. Do not use hidden speed boosts, teleportation, invulnerability or privileged future information. Separate controller decision frequency from fixed-step physics.

| Behavior | Easy | Medium | Hard |
|---|---|---|---|
| Reaction | Slower | Balanced | Faster |
| Acceleration/braking | Conservative | Adaptive | Precise |
| Terrain anticipation | Limited | Competent | Advanced within allowed observation |
| Airborne control | Basic | Competent | Skilled |
| Mistakes | More frequent | Occasional | Rare |
| Recovery | Basic | Efficient | Optimized |

Use bounded, seeded variation rather than arbitrary difficulty boosts. Ensure Hard remains beatable. Test difficulty statistically over matched vehicles and terrain seeds; compare completion rates, median finish times, revival counts and failure modes. Document overlapping distributions and outliers instead of forcing every individual race to rank by difficulty.

All participants use equivalent terrain from the same seed and comparable starting conditions. If vehicle selection or upgrades differ, clearly define the race class and fairness policy. Prefer non-blocking opponents unless shared collisions are demonstrated to be stable and fair. Support readable visual separation without altering effective terrain difficulty.

## 6. Phase D — Automatic revival (P0)

Automatically recover players and bots from destruction, irrecoverable overturning, falling outside valid terrain, invalid physics states and confirmed stuck conditions. Avoid treating normal braking, temporary stalls or intentional reverse driving as crashes.

- Proposed three-second countdown; race timer continues, unlimited revivals.
- Respawn at a validated safe position at or behind legitimate progress, with clearance, valid orientation and stable contact.
- Reset invalid velocity, forces and input state; prevent repeated immediate collisions and revival loops.
- Preserve legitimate race state and rewards; never advance racers unfairly or permit revival-based reward farming.
- Define equivalent fuel depletion and replenishment rules so races remain finishable.
- Make recovery idempotent and cancel pending callbacks on restart or exit.
- Preserve failure mechanics in other game modes.

## 7. Phase E — Premium UI/UX (P0/P1)

Audit every existing screen and interaction, not only Bot Race. Preserve the established V6 visual identity where effective, but replace poor layouts and inconsistent components. Avoid generic dashboard styling, excessive cards, glassmorphism and decorative effects. Use reusable components, semantic tokens, original optimized assets and clear typography.

### Race configuration
- Prominent Bot Race entry in the main menu.
- Large vehicle/environment previews; compact configuration panel.
- Clearly differentiated Easy, Medium and Hard options with concise descriptions.
- Editable distance in meters, presets and inline validation; show automatic revival as always enabled.
- Opponent count within supported limits; clear primary Start Race action.
- Preserve last valid configuration where appropriate; new players start at 1,000 m.

### Live race HUD
- Current position (e.g. 2/4), elapsed time, progress, remaining distance and essential fuel/speed information.
- Compact opponent progress indicators, with readable labels and color-independent identification.
- Synchronized countdown, finish-line feedback and clear revival countdown.
- Avoid obscuring the vehicle, upcoming terrain or mobile controls. Update HUD at an appropriate bounded frequency rather than forcing unnecessary per-frame DOM updates.

### Results and podium
- Show final ranking, completion times, revival counts, difficulty, distance, rewards and personal records.
- Distinguish unfinished racers from finishers. Never invent finish times.
- Provide prominent Rematch and Change Race Settings actions, plus return to menu.
- Use restrained animations and support reduced motion.

### Existing UI improvements
Audit main menu, garage, upgrades, environment selection, career, achievements, settings, tutorials, pause, results, notifications and loading/error/empty/locked states. Improve navigation, visual hierarchy, readability, interaction feedback and consistency. Replace missing icons, coin/fuel assets, thumbnails and placeholders. Preserve existing functionality and saved progress.

Verify desktop, tablet and mobile portrait/landscape layouts, keyboard focus, touch targets, contrast, safe areas, reduced motion and gamepad navigation where supported. Capture before/after screenshots of major screens and inspect rendered results in the browser.

## 8. Phase F — Progression and replayability (P1)

Integrate race rewards with existing progression where appropriate. Balance rewards by difficulty, distance and finish position without encouraging exploit farming. Finalize rewards idempotently. Track local wins, losses, completion times, revival counts and personal bests by meaningful race configuration. Preserve saved data with compatible migrations and recovery tests. Reuse existing replay systems if compatible; do not make new replay infrastructure a release blocker.

## 9. Phase G — Systematic bug investigation (P0, continuous)

Actively discover defects throughout the game, not only reported issues. Inspect vehicle physics, suspension, wheels, traction, terrain seams, impossible obstacles, collider mismatch, ground penetration, tunneling, stuck vehicles, camera, keyboard/touch/gamepad input, fuel, coins, rewards, upgrades, saves, UI, accessibility, audio, assets, browser errors, race conditions and lifecycle cleanup.

Race-specific investigation must cover bots driving backwards or stalling, unfair difficulty, incorrect ranking, false finishes, revival loops, invalid respawns, long-distance streaming failures, multi-vehicle instability, reward duplication, stale race state and memory leaks.

For each reproducible defect: record reproduction and expected behavior; identify root cause; assess severity and related systems; implement a maintainable fix; add regression coverage; verify actual behavior; record evidence. Never suppress errors, weaken tests or disable functionality merely to pass checks.

P0: gameplay blockers, crashes, data loss, severe performance failures. P1: major functionality, fairness, progression or usability defects. P2: minor functionality and visual defects. P3: cosmetic improvements. Prioritize P0/P1 before optional features. Do not declare the game bug-free.

Terrain traversability is a permanent invariant: every mandatory obstacle must be physically achievable with the minimum vehicle capabilities available at that stage. Validate geometry, slopes, transitions, gaps, clearance, colliders, traction and fuel. Use representative fixed seeds and actual traversal with the starter vehicle without upgrades. Do not solve unfair terrain simply by increasing power or removing all challenge.

## 10. Phase H — Performance engineering (P0)

Preserve established budgets from earlier approved roadmaps; recover actual baseline measurements before comparing. Target stable 60 FPS desktop and supported mobile quality targets, fixed-step physics, bounded memory and responsive input. Profile representative devices or explicitly identify emulated/unavailable devices.

Share models, materials and textures; use bounded terrain streaming and caches; minimize allocations and reactive updates; dispose physics bodies, GPU resources, audio, listeners and timers on exit. Keep bot decision cost bounded and measure supported opponent counts. Do not cull simulation in a way that changes race outcomes or fairness. Keep development diagnostics out of production gameplay. Measure frame-time distributions, memory, loading and bundle sizes before/after. Simplify optional effects that exceed budgets; never silently relax requirements.

## 11. Phase I — Verification and release gates (P0)

Run relevant unit, integration, browser tests, type checks, lint and production builds. Add deterministic regression scenarios for distance boundaries, countdown, progress, finish ordering, bot control, revival idempotency, rewards and lifecycle cleanup.

Browser playtesting matrix:
- Easy/Medium/Hard; default 1,000 m, custom and supported long distances; invalid inputs.
- Different vehicles, environments, fixed seeds and graphics settings; starter vehicle traversal.
- Player/bot crashes, repeated revivals, fuel depletion, stuck recovery and finish-line edge cases.
- Close finishes, pause/resume, focus loss, restart, rematch and exit.
- New and existing saves, reward idempotency, desktop/mobile controls and accessibility.
- All redesigned screens, actual rendered screenshots and navigation flows.
- Long-session gameplay and repeated restart/menu cycles; use prior roadmap thresholds where available.

Record commands, environment, results, failures, skipped tests and limitations. Distinguish automated checks from actual browser gameplay. Do not claim physical-device or human playtesting unless performed. V9 is not complete with unresolved known P0/P1 defects, failed mandatory tests or unverified mandatory acceptance criteria. Report blockers honestly and continue independent tasks.

## 12. GitHub Issues and documentation (continuous)

Autonomous issue management is authorized for Summit Rush. Audit existing issues, create/manage V9 milestone, create actionable issues, update priorities/labels/dependencies/acceptance criteria, comment with evidence, reopen regressions and close duplicates/obsolete issues with explanations. Close implementation issues only when acceptance criteria and the required delivery state are verified; clearly label local-only fixes and do not imply they are merged or released. Avoid duplicates, excessive fragmentation and notifications. Do not expose credentials.

Maintain `docs/roadmap/GAME_EVOLUTION_PROGRESS_V9.md`, architecture, testing and performance documentation and persistent instructions in `AGENTS.md` where appropriate. Track requirements, issue references, status, evidence and blockers.

## 13. Execution and final report

Continue autonomously in dependency order; do not stop after planning or the first fix. Make reasonable implementation and design decisions independently. Ask only for genuine blockers or significant scope/architecture decisions. Preserve existing uncommitted work. Do not commit, push, merge, deploy or modify repository security settings without authorization.

Final report: implemented features, UI before/after screenshots, defect/root-cause summaries, bot difficulty comparisons, revival and terrain verification, GitHub milestone status, test results, performance comparisons, save compatibility, remaining limitations and release-readiness assessment. Never fabricate evidence.
