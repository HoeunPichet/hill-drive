# Summit Rush — GAME_EVOLUTION_PLAN_V11
## Project Odyssey | 2026-12-31

**Mission:** Every race is an adventure. Build a memorable adventure motorsport world, not merely a larger collection of modes.

## 1. Baseline and constraints (P0)
- Inspect the actual repository, AGENTS.md, V1–V10 documentation, GitHub issues, saves, assets and browser gameplay. Verify previous milestones rather than assuming completion; V10 scope and implementation are not established by this plan.
- Preserve the existing client-side stack, fixed-step physics, offline operation, save compatibility and established performance budgets. No backend, authentication, online multiplayer or external runtime AI.
- Establish screenshots and measured CPU/GPU, frame-time, memory, loading and bundle baselines. Prioritize known P0/P1 defects before optional features.
- Preserve Bot Race Easy/Medium/Hard, minimum and default distance 1,000 m, configurable distance and automatic revival. Keep equal physics and recovery rules for all racers.

## 2. Signature art direction (P0)
Create an original miniature adventure motorsport aesthetic: expressive vehicle silhouettes, layered landscapes, intentional color palettes, coherent lighting, distinctive wordmark and motorsport typography. Audit every screen and asset; replace generic icons, colored-square previews, raw identifiers and placeholder imagery. Use original or licensed SVG icons, optimized environment and vehicle thumbnails, self-hosted WOFF2 fonts and reusable design tokens. Avoid generic dashboard layouts. Improve desktop/mobile navigation, contrast, focus, touch targets and reduced-motion behavior. Capture before/after screenshots of all major screens.

## 3. Adventure Hub (P1)
Create a unified mountain-world home screen linking Garage, Bot Race, Career, Maps, Records and Settings. Prefer a lightweight illustrated or on-demand rendered diorama over an always-running 3D world. Provide obvious labeled navigation, keyboard/touch access and quick race entry. Preserve existing routes and functionality. Verify every destination and return flow, including small screens.

## 4. Living Garage and collection (P1)
Create a workshop presentation with vehicle-focused lighting, tools, spare tires, trophy displays and milestone-driven cosmetic changes. Reuse existing models. Provide vehicle thumbnails, organized upgrade/customization controls, visual performance comparisons and a collection view for paint, wheels and cosmetic accessories. Keep cosmetics independent of physics unless explicitly part of existing tuning. Add optional driver helmet/outfit portraits; do not require complex character animation. Verify unlocks, purchase atomicity, saved appearance and resource cleanup.

## 5. Named rivals (P1)
Extend existing bots rather than creating another AI engine. Suggested rivals: Blaze (aggressive), Atlas (consistent), Maverick (risk-taking). Give each original portrait, color, name and driving personality. Personality is separate from Easy/Medium/Hard difficulty; all use matched vehicle capabilities and fair recovery. Use deterministic seeded decisions and bounded AI update rates. Test finish rates, difficulty separation, stuck recovery and fairness across representative terrain seeds. Avoid hidden speed boosts or teleportation.

## 6. Summit Championship (P1)
Create a local multi-race series using existing environments and Bot Race engine. Suggested initial series: three races, four racers including player, points 10/6/4/2 by finishing order (validate balance). Support clear event selection, standings, podium, trophies, next race and resume after interruption. Define deterministic tie-breaking (wins, then aggregate finish time for completed races, then shared rank if equal); handle unfinished racers explicitly. Persist series state transactionally, prevent duplicate points/rewards, and preserve existing single-race rules. Verify complete series, ties, restarts, interruption, abandon and save migration.

## 7. Living World (P1)
Improve existing environments with distinct landmarks such as cabins, waterfalls, bridges, windmills and campsites. Introduce selectable or seeded dawn/day/dusk/night palettes and optional headlights. Add bounded cosmetic dust, mud, snow and scratches using lightweight material parameters or pooled effects. Keep visual props non-colliding unless validated gameplay geometry requires otherwise. Maintain readable terrain, obstacle visibility and equivalent race conditions. No expensive photorealism or destruction simulation. Verify all quality levels and terrain/collider alignment.

## 8. Photo Mode (P1)
Provide pause-safe camera orbit, zoom, framing, hide-HUD and screenshot export where supported. Reuse renderer and scene; avoid persistent duplicate render targets. Preserve simulation state, input and race timing according to existing pause policy. Disable competitive camera advantages during active races; allow post-race or paused single-player capture. Verify entering/exiting, repeated captures, mobile controls and cleanup.

## 9. Optional extensions (P2; implement only after core gates)
- Seed sharing: versioned local share code containing environment, mode, seed and applicable rules; validate untrusted input, no executable payloads, no server.
- Risk/reward routes: prototype safe versus difficult shortcuts only if current constrained driving architecture supports route choice without major rewrite. Validate both routes and fair bot navigation.
- Replay Director: reuse bounded local replay data for jumps and close finishes; no unbounded recording.
- Custom race rules: optional separate ruleset for fuel, revival penalties and conditions; preserve default Bot Race invariants and separate incompatible records.
- Delivery and precision driving: reuse existing courses, add simple cargo integrity or clean-driving objectives; avoid complex new physics.
- Mystery events: optional seeded local challenges with clear rewards and no exploit loops.
- Vehicle museum: reuse collection, trophies and record presentation rather than duplicate storage.

## 10. Experimental backlog (not mandatory)
Evaluate track builder, local split-screen and rescue/towing mode through architecture and performance feasibility only. Do not implement automatically or expand into online multiplayer/open world. Record trade-offs and defer if core quality or scope is threatened.

## 11. Quality engineering (P0, continuous)
Play actual browser gameplay as new and experienced players. Reproduce defects, identify root causes, fix maintainably, add regression tests and verify rendered behavior. Inspect physics, terrain, wheels, camera, input, bots, revival, ranking, rewards, saves, UI, audio and lifecycle. Mandatory obstacles must be achievable with minimum available vehicle capabilities. Test representative seeds and actual traversal; do not merely increase power or suppress errors. Test repeated restarts, pause/resume, focus loss, long sessions and resource disposal. Never claim unexecuted tests passed.

## 12. Performance and accessibility gates (P0)
Maintain existing verified budgets; where prior targets remain applicable, aim for 60 FPS desktop, 30–60 FPS mobile, fixed 60 Hz physics, low-quality <100 draw calls and <150k visible triangles, initial compressed menu <300 KB and first play <5 MB. Measure on documented hardware/browser/viewport and comparable scenarios, including multiple bots. Run 30-minute sessions and 30 restart/menu cycles. Record frame-time distributions, memory trends and loading metrics. Optimize idle menu rendering, shared assets, pooling, terrain streaming and disposal. Do not silently relax budgets. Verify keyboard, touch, supported gamepad, portrait/landscape, contrast, focus and reduced motion.

## 13. Execution phases
A. Baseline, V10 verification and critical fixes (P0).
B. Art direction and Adventure Hub (P0/P1).
C. Living Garage, collection and rival identity (P1).
D. Championship and persistence (P1).
E. Living World and Photo Mode (P1).
F. Optional prototypes only after core acceptance (P2).
G. Full regression, browser visual review, performance and release assessment (P0).

## 14. GitHub and documentation
Autonomously manage Summit Rush GitHub issues, labels, milestones, dependencies and comments. Create V11 milestone, avoid duplicates, document root causes and verified evidence, reopen regressions. Distinguish locally verified fixes from merged/released work; close issues only when their completion criteria and repository workflow permit. Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V11.md plus architecture, testing and performance documentation. Update AGENTS.md where appropriate. Do not commit, push, merge or deploy without authorization.

## 15. Completion criteria
- All mandatory features verified in actual browser, not merely scaffolded.
- Coherent original art direction and before/after screenshots of major screens.
- Hub navigation, garage customization, named rivals, complete championship, environmental presentation and Photo Mode verified.
- Existing modes, saves, Bot Race rules and terrain fairness preserved.
- Relevant automated tests, type checks, lint and production build executed; results recorded honestly.
- No known unresolved P0/P1 defects within milestone scope; blocked gates explicitly reported, not waived.
- Performance comparison and accessibility checks documented; optional features deferred if necessary.
- Final report lists implemented features, issue status, defect root causes, screenshots, test evidence, performance measurements, limitations and release readiness.

Continue autonomously in dependency order. Make reasonable creative and technical decisions, but do not silently expand scope or weaken safeguards. Continue independent work when blocked. Ask only for genuine blockers or significant architectural decisions. Never fabricate evidence.
