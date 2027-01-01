# Summit Rush V13 — Project Overdrive

Date: 2027-01-01
Status: Proposed specification; implementation and prior-version status unverified.
Theme: Beyond ordinary racing.

## 1. Mission and constraints
Make driving itself rewarding through skill, anticipation, risk/reward decisions and memorable events. Preserve the existing client-only stack, offline operation, saves, accessibility and performance budgets. No backend, online multiplayer, paid loot boxes or external runtime services. Inspect V1–V12 code, roadmaps, issues and tests before changes; reuse existing Apex Flow, stunts, rivals and other overlapping systems rather than duplicating them.

## 2. P0 — Stabilize the foundation
- Reproduce impassable obstacles and inconsistent Bot Race lanes with seed, vehicle, upgrades, position and input trace. Inspect geometry, collider dimensions, wheel radius, clearance, suspension, torque and traction. Compare deterministic course manifests across racers, chunk order and graphics settings.
- Validate mandatory paths for minimum eligible vehicle capabilities, including motorcycles. Preserve challenge; do not flatten maps or disable collision to hide defects.
- Verify V12 one-second automatic revival, safe respawns, equal race rules, pause/home navigation and resource cleanup. Fix existing P0/P1 defects before expanding hazards.
- Establish baseline browser gameplay, CPU/GPU/frame-time, memory and bundle measurements. Record actual results only.

## 3. P0 — Signature Rush Mode
Prototype a skill-driven meter from 0 to 100. Proposed initial awards: perfect landing +10, backflip +15, valid overtake +10, long jump +20. Tune from playtests. Award only validated actions; prevent repeated stationary tricks, duplicate events, revival farming and replay abuse. Charge through clean driving, obstacle traversal and meaningful stunts. At full charge, allow explicit activation via keyboard, touch and existing gamepad controls. Proposed duration 5 seconds, with bounded acceleration and airborne-control assistance, clear audio/visual feedback and reduced-motion alternatives. Do not alter global physics time or grant invulnerability. Define reset/pause/revival behavior. Integrate existing flow mechanics if present. Standard competitive mode must remain fair: equivalent bot access or disable Rush for classic rules. Test activation, expiration, pause, restart, save and reward boundaries.

## 4. P1 — Dynamic adventure events
Implement a deterministic, bounded event director. Start with one event per existing environment; expand only after playtesting. Events require visible/audio warnings, reachable safe paths, cooldowns, sensible placement and no unavoidable failure. Do not spawn hazards on top of racers or safe revival points. Shared race events must use equivalent course conditions and timing rules for every racer. Use simple bounded colliders and pooled effects.

| Environment | Event and gameplay identity |
|---|---|
| Countryside | Unstable wooden bridges, farm obstacles, rolling hills |
| Desert | Sandstorms, shifting dunes, ruins; momentum management |
| Snow Highlands | Avalanche escape, ice bridges and controlled braking |
| Jungle Trail | Falling trees, waterfalls, muddy river crossings |
| Volcanic Ridge | Lava escape, geysers, unstable rocks |

Provide deterministic replayable event seeds. Prefer scripted state transitions over expensive destruction simulation. Escape events must have feasible routes and timing; avoid arbitrary difficulty spikes. Respect reduced motion and readable warnings.

## 5. P1 — Vehicle special abilities
Prototype one distinctive ability per eligible vehicle, using bounded energy/cooldowns and clear feedback. Trail Jeep: climbing assist; Dune Buggy: airborne control; Rock Crawler: low-range mode; Ridge Rally: turbo; Crag Hauler: traction assist; Dirt Bike: wheelie/stunt control; Adventure Motorcycle: stability assist; Modern Rally Car: acceleration burst; Electric Off-Roader: torque surge. Inspect actual roster and define abilities for remaining vehicles, including SUV/pickup if present. No hidden stat boosts, collision bypass or infinite energy. Separate abilities from Rush or unify their resource model if playtests show excessive complexity. Preserve matched-class fairness and bot access. Verify stock and upgraded vehicles.

## 6. P1 — New game modes
### Boss Race
Named legendary rivals with original appearance, signature driving style and themed challenges. Unlock through existing progression. Bosses must be beatable without hidden physics advantages. Offer exclusive cosmetic rewards and rematches. Reuse V11 rival system.
### Elimination Race
Last eligible racer is eliminated at clearly announced intervals. Prototype timing and minimum participant count; define ties, revival during elimination, final winner and timeout. No duplicate settlement or unfair spawn advantage.
### Stunt Arena
Seeded ramps and safe landing zones. Score validated flips, wheelies, jumps and combinations; reward controlled landings and variety. Prevent farming repeated invalid actions. Provide clear score breakdown and local records.
### Cargo Delivery
Transport cargo across traversable terrain. Use bounded cargo integrity based on actual impacts and driving behavior; show damage feedback and delivery grade. Avoid expensive unconstrained rigid-body piles. Test cargo loss, revival and finish settlement.
### P2 — Treasure Expedition
Discover seeded hidden collectibles, optional routes and rare cosmetics. Ensure mandatory routes remain traversable and discoveries persist without duplicate rewards. No backend or paid randomness.

## 7. P1 — Arcade power-ups
Separate arcade rules from standard competitive racing. Prototype Nitro (bounded speed boost), Magnet (nearby coin attraction), Shield (one eligible crash protection), Repair (restore supported condition), Multiplier (bounded coin bonus), Time Warp (local arcade-only effect, no unfair shared-clock changes). Defer or redesign items incompatible with actual damage/physics architecture. Define duration, stacking, cooldown, pickup ownership, pause/revival behavior and reward limits. Use original icons and distinct feedback. Bots follow equivalent rules where applicable. Never bypass collision validation.

## 8. P2 — Additional environments
Only after existing maps and core modes pass validation: Neon City (rooftops, tunnels, moving platforms), Moon Base (bounded low-gravity rules), Canyon Valley (cliffs, rope bridges), Tropical Island (coastal roads, tidal crossings). Each needs original optimized artwork, distinct driving strategy, deterministic generation, safe routes, correct colliders and measured performance. Introduce incrementally, not all at once. Do not mark deferred maps implemented.

## 9. P1 — Meaningful progression
Connect achievements, bosses, championships and mastery to unlockable original liveries, wheels, helmets, garage decorations, trophies and vehicle effects. Keep rewards earnable through gameplay. Preserve existing IDs and save migrations; use idempotent settlement. Avoid excessive grind, pay-to-win and cosmetic effects that obscure terrain. Show unlock conditions and progress clearly.

## 10. UI/UX and audiovisual direction
Maintain the established Summit Rush identity but improve weak screens. Create a readable Rush meter, ability controls/cooldowns, hazard warnings, boss introductions, elimination countdown, stunt score, cargo integrity and arcade item indicators. Use contextual HUD elements rather than displaying everything at once. Provide original icons, badges, thumbnails, typography, audio cues and responsive touch controls. Support keyboard focus, contrast, reduced motion, mute and safe areas. Capture actual browser screenshots; avoid generic admin layouts and unnecessary animation. Keep diagnostics development-only by default.

## 11. Architecture and performance
Use existing fixed-step simulation and deterministic seeded generation. Separate mode rules, event scheduling, ability state, presentation and reward settlement where useful; avoid unnecessary frameworks. Bound active events, particles, colliders, caches and AI updates. Pool resources and dispose on restart/menu exit. Preserve prior budgets; measure desktop/mobile where available, including long races and repeated restart cycles. Report hardware/browser and limitations. Do not claim a performance improvement without comparable measurements.

## 12. Delivery sequence and gates
1. Baseline, V12 regression fixes and deterministic terrain validation.
2. Rush prototype and browser playtest; iterate before expansion.
3. Vehicle abilities and one dynamic event prototype; verify fairness and performance.
4. Boss Race and Elimination Race; verify settlement and bot behavior.
5. Stunt Arena, Cargo Delivery and arcade power-ups; test isolated rule sets.
6. Cosmetic rewards, UI/UX polish and regression sweep.
7. P2 treasure and additional environments only if core gates pass; document deferrals.

## 13. Verification and acceptance
- Run relevant automated tests, type checks, lint and production build; report skipped/blocked tests separately.
- Browser playtest with starter and upgraded cars/motorcycles, all existing environments, representative seeds, all bot difficulties and supported input methods.
- Verify Rush/ability state transitions, hazard warning/escape windows, equivalent racer course manifests, one-second revival, mode scoring, ties, rewards, save migration, pause/restart/home and resource disposal.
- Compare baseline and final frame-time, FPS, memory and loading metrics; test long sessions and repeated restarts. No material regressions against established budgets without explicit review.
- Capture before/after screenshots and gameplay evidence. Evaluate whether players have meaningful decisions, varied driving strategies and understandable feedback. Record subjective playtest observations separately from measured results; do not invent player feedback.
- No known unresolved P0/P1 defects or unverified mandatory criteria at completion. Optional work may be deferred transparently.

## 14. GitHub and documentation
Autonomously manage Summit Rush GitHub Issues, V13 milestone, labels, priorities, dependencies and evidence. Audit before creating issues; avoid duplicates. Close verified completed issues with evidence and clearly distinguish local fixes from merged/released changes. Reopen regressions. Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V13.md plus architecture, testing, performance and design documentation. Record root causes, decisions, test results, blockers and remaining scope. No commit, push, merge or deployment without explicit authorization.

## 15. Execution policy
Continue autonomously through mandatory phases, not just planning or scaffolding. Investigate related bugs, implement root-cause fixes and regression tests, continue independent work when blocked. Ask only for genuine blockers or major scope decisions. Never fabricate implementation, test or performance evidence. Proposed tuning values, mode rules and priorities are starting points, not verified balance. Simplify mechanics that fail playtests rather than adding complexity for its own sake.
