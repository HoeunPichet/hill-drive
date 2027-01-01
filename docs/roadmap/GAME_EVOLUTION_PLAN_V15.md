# Summit Rush V15 — Project Uncharted
Date: 2027-01-01

## Mission
Improve discovery, player agency and replayability. V14 is reported complete by the owner; independently verify the baseline before changing it. Reuse V1–V14 systems, especially Adventure Director, Expedition Journey, Festival, rivals and Legendary Moments. Do not duplicate them. No monetization, backend, online multiplayer or new dependencies without demonstrated need.

## P0 — Baseline and game feel
Inspect code, roadmap, progress, issues and working tree. Preserve active changes and local saves. Play representative races and document handling, boredom, friction, frame times and bugs. Fix blocking terrain, collision, motorcycle, bot fairness, navigation and save defects. Preserve one-second automatic Bot Race revival and safe respawns. Measure baseline on available hardware; distinguish measured from unverified targets.

## P1 — Adventure contracts
Extend existing adventure objectives with reusable contract definitions: Mountain Rescue, Fuel Crisis, Fragile Cargo, Storm Escape, Collector, Perfect Driver, Giant Leap, Against All Odds, Night Expedition and Survivor. Prototype three distinct contracts first; expand only after playtesting. Define eligibility, success/failure, clear instructions, progress, deterministic seed and bounded rewards. Reuse existing cargo, hazard and stunt systems. No mandatory daily attendance or artificial grind. Contracts remain available offline. Test completion, cancellation, restart, reward idempotency and impossible objective prevention.

## P1 — Risk/reward routes
Extend Expedition Journey with optional safe, risky and exploration choices at designated junctions. Preserve constrained side-view physics; prototype route selection rather than unrestricted open world. Preview risk and reward before commitment. Guarantee traversability for eligible stock vehicles, safe transitions and deterministic route generation. Use equivalent routes and rules for competitive bots; disable asymmetric route choices in standard competition unless fairness is demonstrated. Proposed reward multipliers are balancing candidates, not fixed requirements. Test junctions, streaming, colliders, respawns and seed reproducibility.

## P1 — Vehicle mastery
Create vehicle-specific skill challenges: Dirt Bike stunts, Rock Crawler climbs, Rally precision, Electric efficiency, Hauler cargo and Buggy jumps, where vehicles exist. Use stable IDs and versioned save migration. Reward cosmetic liveries, trophies and effects, not hidden competitive boosts. Avoid repetitive mileage grinding. Show clear progress and next objectives. Verify rewards cannot be duplicated and prior progress is preserved.

## P1 — Summit Lab
Create a custom challenge builder using existing race configuration: environment, supported distance (proposed 1000–10000 m), weather, gravity presets, hazards and arcade power-ups. Validate combinations and disable unsupported choices with explanation. Keep custom records separate from standard competitive records; prevent reward farming. Use versioned, bounded, validated shareable configuration/seed strings, no executable imports. Default to existing physics settings. Test invalid imports, incompatible modes, restart, deterministic courses and UI responsiveness. No full terrain editor in V15.

## P1 — Ghost challenges
Audit existing ghost/replay features and extend them instead of rebuilding. Support personal-best ghosts, vehicle/configuration-specific records and sector comparisons. Use bounded, versioned local replay samples with interpolation; ghosts are non-colliding and cannot affect physics or rewards. Reject incompatible course, rules or physics versions. Test playback, pause, restart, corrupt data, storage limits and old saves. Seed sharing is offline text export/import, not online multiplayer.

## P2 — Cinematic highlights
Extend Legendary Moments with near misses, spectacular jumps, close finishes, boss victories and perfect landings. Prioritize lightweight feedback; optional post-race highlight playback only after ghost/replay foundation is stable. No camera interruption during active control. Respect reduced-motion and audio settings; bound effects and replay storage. Defer expensive replay features if performance suffers.

## UI/UX
Integrate contracts, mastery and Summit Lab into existing navigation without adding unnecessary top-level menus. Provide original icons, clear objective previews, accessible controls, responsive layouts, fast rematches and clear failure/reward explanations. Inspect actual rendered screens on desktop and mobile viewport. Capture before/after evidence. No placeholder assets in mandatory flows.

## Performance and reliability
Preserve existing stack, fixed-step physics, offline functionality and local saves. Target existing budgets; if absent, propose 60 FPS desktop and 30 FPS minimum on representative mobile hardware, with measured frame-time distributions and device details. Avoid expensive simulation, unbounded event queues, replay buffers or allocations. Test long sessions, 30 restart/menu cycles, representative seeds, all eligible vehicle classes and resource cleanup. No claims of mobile performance without device evidence.

## Execution order
A baseline and blockers; B contracts prototype and playtest; C route choices; D mastery; E Summit Lab; F ghosts; G optional highlights; H integrated QA and human feedback if available. Parallelize independent work only when safe. P2 may be deferred with reason. Do not expand a prototype that fails to improve gameplay; document alternatives and decisions.

## Acceptance gates
All mandatory P0/P1 criteria verified or explicitly blocked (blocked means not complete). No known Critical/High defects. Existing race fairness, save integrity and one-second revival preserved. Relevant unit/integration/browser tests, type checks, lint and production build pass where available. Actual browser playtesting with reproducible scenarios and evidence. Compare baseline and final game feel, route variety, time to gameplay, rematch friction and performance. AI observations are not human player feedback; invite independent players if available, report sample size and limitations. No invented retention or satisfaction metrics.

## Documentation and authorization
Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V15.md, relevant architecture, testing and performance docs. Manage GitHub issues and milestone autonomously, avoid duplicates, close only verified work. Preserve Cursor/Claude concurrent changes. No commit, push, merge or deploy without owner authorization. Continue independent tasks when blocked. Report implementation, tests, performance, remaining risks and deferred scope separately.
