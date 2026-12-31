# Summit Rush V10 — Project Momentum

## Mission
Unify the player journey, improve creative presentation and remove friction between launching the game and driving. Preserve the existing offline client-only architecture, technology stack, saves and performance budgets. Verify V9 and its visual overhaul before building on them.

## A. Unified Play Hub (P0)
- Main menu: Play, Garage, Career, Personal Records, Settings. Remove separate Maps & Modes and Bot Race main-menu entries; preserve their functionality inside Play.
- Play opens mode selection: Endless Adventure, Bot Race, Hill Challenge, Time Trial. Use original mode artwork, concise descriptions and accessible selection states.
- Selecting a mode opens contextual configuration: environment, vehicle and relevant mode-specific options. Use visual environment and vehicle selectors with locked states and clear selection feedback. Keep configuration editable before Start Game.
- Back navigation preserves selections; returning to the main menu never launches a run. Avoid unnecessary intermediate screens; support keyboard, touch and existing gamepad navigation.
- Preserve Career as a separate progression entry. Reuse shared configuration components where appropriate.
- Bot Race retains Easy/Medium/Hard, opponent count, minimum/default distance 1,000 m, validated custom distances and automatic revival. Preserve existing verified maximum distance and race rules. Other modes retain their own rules.
- Acceptance: a new player can launch each mode from Play without visiting another main-menu screen; invalid or locked selections cannot launch; all back and cancel paths work.

## B. Quick Play and race convenience (P1)
- Offer Quick Play inside the Play Hub using the last valid configuration; first-time users get normal setup. Revalidate saved selections against unlocks and current rules.
- Rematch repeats the same seed and configuration; Race Again uses a fresh valid seed. Label the difference clearly. Prevent duplicate settlement and rewards.
- Allow a small bounded collection of named local race presets with edit/delete actions and save-compatible migration. Never silently overwrite a preset.
- Acceptance: rematch, fresh race and preset restoration preserve intended settings, with no stale state or duplicate rewards.

## C. Player experience and presentation (P0/P1)
- Preserve and refine V9 art direction; inspect rendered screens rather than assuming the overhaul succeeded. Use original or licensed optimized artwork, consistent custom icons, distinctive typography, visual hierarchy and meaningful feedback. No raw internal IDs, colored-square placeholders or generic form-only layouts.
- Improve vehicle comparisons with truthful speed, torque, grip and upgrade deltas from actual game data. Keep locked vehicles and costs understandable.
- Improve Personal Records into a player profile with existing achievements, medals, wins, personal bests and readable race history; do not invent statistics. Avoid duplicate navigation or unnecessary new screens.
- Improve loading, empty, error, disabled and confirmation states; preserve accessible focus, contrast, reduced motion and mobile safe areas.
- Acceptance: before/after browser screenshots for all changed screens, responsive checks, no clipped content, no loss of existing functionality.

## D. Optional experiments (P2)
- Driving academy: short practical tutorials for acceleration, braking, airborne control and safe recovery, reusing existing mechanics. Keep skippable and avoid blocking experienced players.
- Photo mode: paused local camera composition and screenshot capture, with no gameplay advantage or external service. Restore camera and input on exit. Defer if performance or browser compatibility is inadequate.
- Do not expand vehicle/environment counts or introduce online multiplayer, backend, authentication or external runtime services.

## E. Proactive defect investigation (P0)
- Audit actual V1–V9 implementation, open issues, browser console and gameplay. Reproduce defects, identify root causes, implement maintainable fixes, add regression tests and verify browser behavior. Inspect related systems for similar problems.
- Cover terrain traversability, vehicle physics, bots, ranking, revival, input/focus, camera, HUD, navigation, persistence, rewards, audio, rendering, lifecycle and resource disposal.
- Every mandatory obstacle must be traversable by the minimum available vehicle capabilities. Do not weaken tests, hide symptoms or simply boost engine power.
- Prioritize crashes, data loss, gameplay blockers and major defects over optional features. Report genuine blockers and continue independent work.

## F. Performance and verification (P0)
- Establish measured V9 baseline; preserve existing approved budgets, fixed-step physics and save compatibility. Profile frame pacing, CPU/GPU, allocations, loading and resource disposal. Avoid unnecessary dependencies, continuous idle menu rendering and oversized assets.
- Run relevant unit/integration/browser tests, type checks, lint and production build. Exercise all modes, distance validation, difficulty, revival, back navigation, locked selections, rematch, presets, reward settlement, migration and focus loss. Test desktop/tablet/mobile and supported inputs.
- Perform representative terrain-seed tests, actual browser gameplay, long-session and repeated restart/menu lifecycle tests. Compare performance under equivalent conditions. Record device/browser/quality and limitations; never fabricate evidence.

## G. GitHub and documentation (continuous)
- Autonomously manage GitHub Issues, labels, priorities, milestones, dependencies and acceptance criteria for this game. Audit existing issues first; avoid duplicates. Close verified issues with evidence and distinguish local fixes from merged/released changes.
- Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V10.md, architecture, testing and performance documentation. Record screenshots, issue links, results and decisions.
- Continue autonomously through mandatory phases; defer optional experiments if justified. Do not mark V10 complete with unresolved known P0/P1 defects or unverified mandatory acceptance criteria. Report blockers, remaining limitations and release readiness.
- GitHub issue management is authorized. Do not commit, push, merge or deploy without explicit authorization.
