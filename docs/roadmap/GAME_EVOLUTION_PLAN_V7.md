# Summit Rush — Game Evolution Plan V7

**Status:** Implemented and verified locally; not committed, released, or device-certified.

## Objective
Deliver distinctive, satisfying, fair and replayable driving with polished audiovisual feedback and measurable performance. Build on V6 rather than replace its design system. This is a small client-side game, not an open-world simulator.

## Constraints
- Read the original specification, V1–V6 roadmaps, actual code, progress trackers and test evidence. Reconcile overlaps; do not repeat completed work.
- Preserve the existing Svelte, TypeScript, Three.js and Rapier architecture where confirmed in the repository. No backend, database server, authentication or external runtime service. Preserve local saves and provide migration tests if schemas change.
- Retain existing vehicle, environment and career content limits. No major new dependencies or content expansion without justification.
- Preserve V6 visual identity, vehicle and wheel quality, and established performance budgets. Do not silently relax earlier acceptance criteria.

## Phase A — Baseline and triage (P0)
Inventory all player-facing flows, physics systems, assets, known issues and previous milestone gaps. Play the actual game using normal controls. Record screenshots, reproducible seeds, vehicle configurations, device/browser details, frame times, FPS, memory trends, draw calls and load sizes. Prioritize gameplay blockers before dependent features. Record unavailable measurements as unverified.

## Phase B — Driving feel and terrain fairness (P0)
- Tune throttle, braking, reverse, suspension damping, traction and airborne control using measured behavior, not arbitrary power increases. Preserve distinct vehicle characteristics.
- Verify visual wheel rotation, contact, collider alignment, suspension travel and landing stability.
- Validate mandatory obstacles against minimum available vehicle capabilities, including clearance, slope, transitions, gaps, traction and fuel. Provide recovery space and deterministic fallback generation for invalid candidates.
- Reuse prior terrain regression seeds, including the previously reported impassable obstacle where reproducible. Run at least 100 fixed generator seeds per environment, representative physics traversal tests and actual browser driving. Generator tests alone do not establish physical traversability.
- Keep optional skill routes challenging; ensure mandatory routes never require unavailable upgrades or exploits.
- Acceptance: normal controls can traverse representative mandatory routes; failures are reproducible and tracked; no known P0 terrain blocker remains.

## Phase C — Game feel and immersion (P1)
- Improve RPM-linked engine audio, tire slip, suspension impacts, landing feedback and surface-specific particles. Reuse existing assets and pooled effects; cap simultaneous audio voices and particles.
- Improve camera look-ahead, smoothing and visibility of upcoming obstacles. Respect reduced-motion settings and avoid excessive shake.
- Refine stunts and combos with clear feedback and deterministic scoring. Prevent repeated stationary exploits and double rewards.
- Acceptance: feedback is synchronized with simulation, mute/settings work, effects can be reduced, and low-quality mode remains performant.

## Phase D — Replayability and progression (P1)
- Audit existing adventure, career, time trial, ghost and seeded challenge features before adding anything. Improve existing modes first.
- Add a small set of skill-based objectives using existing tracks: clean landings, fuel efficiency, precision climbing and distance goals. Prefer data-driven configurations over new subsystems.
- Balance reward curves and upgrades against actual play sessions; avoid mandatory grinding. Ensure local challenge seeds and records remain reproducible and versioned where necessary.
- Make restart and retry fast. Explain failure reasons and progression requirements clearly.
- Acceptance: rewards are granted once, objectives are achievable with eligible vehicles, records survive reload, and progression remains compatible with existing saves.

## Phase E — UX and assets (P1)
- Preserve V6 design tokens and components. Audit main menu, garage, selection, gameplay HUD, pause, results, settings and accessibility flows for remaining defects.
- Improve actionable feedback, input hints, locked states and upgrade comparisons. Ensure controls do not obscure terrain or overlap safe areas.
- Replace missing icons, thumbnails, models and placeholders with original or appropriately licensed optimized assets. Keep a license inventory.
- Validate keyboard, touch and supported gamepad input, focus, contrast, reduced motion, portrait and landscape layouts. Release input on blur, pause and pointer cancellation.
- Acceptance: all primary flows work in actual browser interaction, no missing critical assets or blocked navigation, and no unnecessary continuous menu rendering.

## Phase F — Performance and resilience (P0)
- Profile simulation, rendering, UI updates, asset decoding and lifecycle behavior. Optimize measured bottlenecks first.
- Preserve fixed-step 60 Hz physics and bounded catch-up. Graphics quality must not change gameplay outcomes. Pool transient objects, bound terrain chunks and dispose GPU/audio resources correctly.
- Retain previous targets: desktop 60 FPS, mid-range mobile 30–60 FPS, initial menu under 300 KB compressed, first-play under 5 MB compressed, low-quality draw calls under 100 and visible triangles under 150,000, subject to any stricter repository requirements. Record device, scene, measurement method and frame-time percentiles; do not claim universal FPS.
- Run 30-minute gameplay and 30 restart/menu cycles; compare retained resources and memory trends after warm-up. Test tab visibility, resize, context loss/recovery where supported, and corrupted or unavailable local storage.
- Acceptance: no known critical leaks, crashes or regressions; unmet budgets are documented and block completion unless explicitly accepted by the owner.

## Phase G — GitHub Issues and documentation (continuous)
The owner authorizes autonomous issue and project tracking for Summit Rush. Inspect existing issues, labels and milestones; create or reuse V7 milestone; create focused actionable issues with reproduction, priority and acceptance criteria; update, comment, link, reopen and close issues as appropriate. Close implementation issues only with verified evidence, distinguish local fixes from released fixes, and avoid duplicate notifications. Do not expose secrets. If GitHub access is unavailable, record the blocker and continue locally.

Update docs/architecture/, docs/testing/, docs/performance/ and docs/roadmap/GAME_EVOLUTION_PROGRESS_V7.md. Track requirement, issue, status, evidence, limitations and next action. Do not invent results. No commit, push, merge, deployment or repository security changes without owner authorization.

## Phase H — Release assessment (P0)
Run relevant unit/integration tests, type checks, lint and production build using actual repository commands. Perform browser end-user sessions in addition to automated tests: start game, drive, collect rewards, fail/retry, upgrade, change environment, pause/resume and reload. Capture representative before/after screenshots. Test desktop and mobile viewport sizes; distinguish emulation from real hardware testing.

Completion requires verified mandatory criteria, no unresolved P0 blockers, preserved saves, no known mandatory-route failures, and documented performance comparison. Optional features may be deferred with reasons. Report implemented changes, GitHub issue status, test counts, benchmark methodology/results, screenshots, remaining limitations and release recommendation. Never mark unrun tests as passed.

## Execution order
A → B → C/D/E (independent work may proceed in parallel) → F/H; G throughout. Continue autonomously without routine confirmations. Ask only for genuine blockers or significant scope/architecture decisions; continue unrelated work. Do not start another evolution milestone automatically.
