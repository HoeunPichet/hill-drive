# Summit Rush V14 — Project Joy

Date: 2027-01-01 | Status: proposed | Focus: player enjoyment and replayability

## 1. Mission
Make driving intrinsically satisfying and each session memorable. This is not a feature-count milestone. Reuse V1–V13 systems, remove friction, and validate enjoyment through playtesting. No monetization, forced daily streaks, artificial scarcity, pay-to-win, backend, authentication or online multiplayer.

## 2. Phase A — Baseline and critical defects (P0)
Inspect actual code, prior roadmaps, open issues, saves and browser gameplay. Record current controls, time to first race, frame times, race completion, frustrating moments and existing mode coverage. Verify rather than assume V13 completion. Fix impassable obstacles, mismatched racer terrain/colliders, invalid respawns, motorcycle instability, input loss, incorrect rewards and navigation. Preserve 1-second active-race automatic revival and minimum/default 1,000 m Bot Race distance. All eligible racers receive equivalent courses and rules. Validate mandatory obstacles with minimum eligible vehicle capabilities. Capture seeds and configurations for reproduction.

## 3. Phase B — Game feel and first five minutes (P0)
Make the first race reachable in at most two intentional actions from the main menu for a returning player. Offer a clear recommended first activity and contextual, dismissible onboarding for new players. Preserve access to configuration. Tune acceleration, braking, airborne control, camera look-ahead, suspension feedback and audio through measured playtests. Refine Rush Mode and vehicle abilities rather than duplicating them. Skill actions must have legible cause and effect, bounded rewards and fair bot rules. Avoid excessive HUD clutter, forced tutorials and repeated interruptions. Offer immediate rematch and clear home navigation.

## 4. Phase C — Adventure Director (P1)
Reuse deterministic terrain and V13 event systems to schedule authored encounter patterns: scenic recovery, technical climb, optional stunt opportunity, optional shortcut, rival encounter and dynamic hazard. Choose compatible events by environment, mode, vehicle capability and difficulty. Use bounded event budgets, cooldowns, warning cues and safe recovery sections. Do not create mandatory impossible configurations. Separate random streams from rendering and racer order; competitive participants receive equivalent event conditions. Prevent excessive repetition across consecutive runs while keeping seed reproduction possible. Start with a small validated encounter library; expand only after playtesting.

## 5. Phase D — Summit Festival (P1)
Create a curated activity hub using existing modes: quick race, boss duel, stunt challenge, cargo delivery and adventure event where implemented. Offer short, medium and longer sessions with clear objectives and rewards. Use local deterministic rotations and allow replay of previous activities; no real-time deadlines, mandatory streaks or penalties for absence. Prefer a small set of polished activities over a large menu. Reuse existing mode implementations and defer unavailable modes rather than presenting broken entries.

## 6. Phase E — Legendary Moments and rival stories (P1)
Recognize clean landings, controlled recoveries, close finishes, overtakes and stunt combinations using validated gameplay events. Provide restrained audiovisual feedback and a post-race highlights summary. Reuse replay systems where available; avoid expensive continuous recording. Track local rival encounters, wins, close finishes and rematches. Rival personality remains separate from difficulty. No hidden speed boosts, rubber-banding or unfair physics. Provide rematch opportunities and meaningful boss rewards. Use concise authored messages rather than external AI services.

## 7. Phase F — Expedition Journey (P1 prototype)
Build a small multi-stage adventure from existing environments and modes. Offer route choices with transparent difficulty, objectives and rewards. Preserve local progress between stages and allow safe exit/resume. Include optional discovery or stunt goals and fair recovery. Prototype three stages before expanding; do not create a second campaign engine if existing career/championship infrastructure can be reused. Defer if the prototype is not enjoyable or exceeds performance budgets.

## 8. Phase G — Rewards and presentation (P1)
Reward meaningful accomplishments with original liveries, wheels, helmets, trophies and garage decorations where supported. Avoid repetitive filler achievements and excessive grinding. Preserve existing IDs and saves; make reward grants idempotent. Improve activity cards, artwork, icons, typography, HUD and results screens. Use original or appropriately licensed optimized assets, consistent visual identity and accessible responsive controls. Show understandable progress and reward previews. Keep optional rewards separate from competitive performance advantages.

## 9. Phase H — Playtesting and measurement (P0)
Run baseline and post-change browser sessions as new and returning players. Test short and long races, all supported vehicle classes and environments, representative seeds, bot difficulties and input methods. Use at least five distinct scripted session scenarios, including crash/revival, repeated races, optional route choices, reward claiming and exit/resume. Record time to first playable activity, completion, retries, abandonment reasons, repeated encounters, frame times and qualitative observations. These are local observations, not real-user retention statistics. If independent players are available, ask whether they would voluntarily play again and what felt boring or frustrating; never invent feedback. Compare variants and simplify or remove weak mechanics. Keep optional local instrumentation bounded and resettable; no external telemetry by default.

## 10. Engineering gates
Preserve existing Svelte/TypeScript/Three.js/Rapier architecture where verified, fixed-step physics, offline operation and save compatibility. Profile CPU/GPU/memory, asset loading and repeated restart cleanup. Maintain existing approved performance budgets; target stable 60 FPS desktop and supported mobile quality tiers, report actual device/browser and limitations. Run relevant unit, integration, browser, lint, type and build checks. Add regression tests for deterministic events, fairness, terrain traversal, reward duplication, save migration, revival and navigation. Verify actual rendered UI and gameplay, not assertions alone.

## 11. GitHub and execution
Audit existing issues, create V14 milestone and actionable tasks, prioritize P0/P1, record root causes and evidence, reopen regressions and close only verified completed work. Preserve concurrent Cursor/Claude changes and avoid duplicate implementation. Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V14.md plus architecture, gameplay, testing and performance docs. Continue independent work when blocked. Do not commit, push, merge or deploy without authorization. GitHub issue management is authorized.

## 12. Definition of done
- Critical and major known defects resolved; mandatory requirements verified or milestone explicitly incomplete.
- First-race and rematch flows verified; driving feedback improved through documented comparisons.
- Adventure Director produces varied, fair, reproducible encounters.
- Festival activities work end to end without fake entries or forced engagement.
- Legendary Moments and rival history work with existing race rules.
- Expedition prototype evaluated and either validated or explicitly deferred with evidence.
- Rewards, saves, accessibility and performance regression gates pass.
- Browser screenshots, test results, benchmark comparisons and remaining limitations recorded.
- Independent player feedback, if unavailable, is explicitly marked unverified; no claim that the game is proven fun or commercially ready.

## 13. Scope decisions
Mandatory: reliability, game feel, Adventure Director, curated Festival, meaningful feedback and playtesting. Conditional: Expedition expansion, additional cosmetics and replay enhancements. Deferred: new vehicle/map count targets, monetization, multiplayer and complex new modes. Proposed tuning values and creative direction are subject to actual playtesting.
