# Summit Rush — Game Evolution Plan V6

Status: Implemented in the working tree; user visual acceptance and device gates pending. Release is not ready.
Primary objective: redesign the entire player-facing interface into a cohesive, responsive, performant indie racing game experience.

## 1. Scope and prerequisites (P0)
Read the original specification and V1–V5 roadmaps and progress trackers. Inspect the actual Svelte components, styles, game state, assets, navigation, input handling and renderer lifecycle. Inventory every screen, modal and interaction state. Capture baseline screenshots at desktop and mobile sizes and measure performance. Identify actual usability defects rather than assuming the current implementation matches earlier plans. Resolve critical gameplay blockers; do not duplicate completed work. Preserve terrain traversability, vehicle physics, progression, save compatibility and all working features. Do not expand vehicle, environment or challenge counts merely for V6.

## 2. Design system (P0)
Create a cohesive automotive-inspired visual language: dark neutral surfaces, amber accent as a proposed default, strong readable typography, restrained decoration, consistent spacing and original iconography. Adapt the palette if existing branding warrants it. Define semantic CSS tokens for surfaces, text, accent, success, warning, danger, focus, spacing, radius, typography and motion. Ensure text contrast of at least 4.5:1 for normal text and 3:1 for large text; ensure meaningful controls and focus indicators meet applicable contrast requirements. Use locally hosted optimized fonts or system fonts. Build reusable buttons, tabs, dialogs, badges, stat bars, selection cards and tooltips only where repeated patterns justify them. Avoid dashboard-like card grids, excessive rounded containers, glass blur and decorative animations. Use Svelte 5, TypeScript and existing Tailwind/CSS tooling; no new UI framework.

## 3. Screen redesign (P0/P1)
- Main menu: dominant Play/Continue action, vehicle and environment hero, compact navigation to garage, career, challenges and settings. Show progress without overwhelming the player. Reuse an existing 3D scene only if it fits budgets; otherwise use an optimized preview. Never run multiple continuous render loops for decoration.
- Garage: large interactive vehicle preview with bounded orbit controls, clear selected/locked states, concise vehicle stats and accessible purchase/equip actions. Compare current versus proposed upgrade values and prices; prevent accidental spending. Preserve customization and unlocks.
- Environment selection: recognizable preview images, difficulty, terrain traits, unlock conditions and personal records. Clear selected state and direct start action.
- Career/challenges: understandable objectives, progress, rewards and completion states; avoid nested navigation and unnecessary clicks. Keep existing offline challenge semantics.
- Gameplay HUD: prioritize unobstructed terrain and vehicle visibility. Compact fuel gauge, distance, coins and relevant objective; secondary telemetry optional. Make low fuel and critical warnings visible without relying on color alone. Pause and restart must be discoverable. Do not add unnecessary HUD widgets.
- Mobile controls: thumb-friendly accelerator/brake, safe-area support, adjustable layout where feasible, landscape and portrait handling without clipping. Use pointer capture and release on pointercancel, blur, pause and visibility changes. Prevent stuck throttle and unintended page scrolling during play; preserve browser accessibility outside gameplay.
- Pause: resume first, restart with confirmation where progress would be lost, settings and exit. Correctly suspend simulation and audio.
- Results: distance, rewards, records and objective outcome; prominent retry, next challenge and garage actions. Avoid duplicate reward grants on repeated navigation.
- Settings: grouped audio, graphics, controls and accessibility; clear defaults and reset behavior. Explain settings that affect performance. Persist settings using existing save system.
- Tutorial and dialogs: concise contextual instructions, clear primary action, dismissible noncritical tips, keyboard focus management. Handle empty, locked, loading, error and disabled states throughout.

## 4. Asset and presentation audit (P1)
Inventory every icon, image, thumbnail, model and placeholder. Replace missing or inconsistent assets, including coin, fuel, upgrade, reward, control and navigation icons. Use original or appropriately licensed SVG icons, optimized WebP previews and reusable low-poly models. Record provenance. Provide accessible names for icon-only controls; decorative images should not be announced. Ensure coin and fuel visuals match in-game collectibles. Preserve V3 vehicle and wheel quality. No external runtime asset services or proprietary copied assets.

## 5. Responsive and accessible interaction (P0)
Validate at 360x800, 390x844, 844x390, 768x1024, 1280x720 and 1920x1080 CSS pixels, plus representative actual devices where available. No horizontal overflow, overlapping controls, clipped dialogs or inaccessible actions. Use at least 44x44 CSS pixel targets for primary touch controls, visible keyboard focus, semantic buttons and appropriate labels. Support keyboard navigation and existing gamepad input where implemented. Respect reduced motion; do not announce rapidly changing telemetry continuously. Keep gameplay controls separate from menu shortcuts. Test safe areas and orientation changes.

## 6. Architecture and performance (P0)
Keep the existing Svelte 5, TypeScript, Vite, Three.js, Rapier, Tailwind, IndexedDB and pnpm architecture where confirmed in code. No backend, database server, authentication or external runtime services. Separate simulation state from presentation; throttle noncritical HUD updates (e.g. 5–10 Hz where appropriate), avoid per-frame reactive updates and DOM layout thrashing. Use CSS transform/opacity for small transitions; disable costly effects on low quality. Lazy-load nonessential screens and previews, dispose Three.js resources and listeners, pause hidden scenes, avoid duplicate animation loops. Preserve fixed 60 Hz physics independent of UI quality. Preserve existing budgets: target desktop 60 FPS, mobile 30–60 FPS, initial menu under 300 KB compressed, first-play under 5 MB compressed, low-quality draw calls under 100 and visible triangles under 150,000. Verify definitions against prior specs; do not silently relax them. Measure on named hardware/browser/settings with repeatable scenarios; report unavailable measurements as unverified. Track frame-time percentiles, memory trends, bundle size, draw calls and menu interaction latency. Optimize or simplify regressions before adding effects.

## 7. Implementation order
A (P0): audit, baseline, navigation map, visual direction and tokens.
B (P0): reusable UI primitives and main menu; establish visual standard.
C (P0): HUD, mobile controls, pause and input lifecycle.
D (P1): garage, upgrades, environment selection and career/challenges.
E (P1): results, settings, tutorial, dialogs and asset completeness.
F (P0): accessibility, responsive QA, performance and regression fixes.
G (P0): documentation and release assessment.
Work autonomously; do not stop after mockups. Apply changes to the actual game. Avoid unrelated gameplay refactors.

## 8. Validation and release gates
Run relevant unit tests, type checks, lint, production build and Playwright/browser tests. Exercise menu-to-game-to-results-to-retry, garage purchase/equip, environment unlock, settings persistence, pause/resume, keyboard/touch controls and save migration where applicable. Test input cancellation, orientation changes and repeated navigation. Run 30 restart/menu cycles and a 30-minute gameplay session where feasible; inspect resource trends. Verify starter vehicle traversal on representative seeds and retain previous terrain regression tests. Capture before/after screenshots of every major screen at desktop and mobile sizes, including gameplay HUD and garage. Inspect actual rendered screenshots for contrast, alignment, hierarchy, clipping, consistency and visual quality; automated tests alone are insufficient. Document subjective design decisions and remaining limitations. No mandatory screen may retain broken assets, inaccessible primary actions or known blocking regressions. Do not claim release readiness when mandatory checks are unverified.

## 9. Documentation and handover
Maintain docs/roadmap/GAME_EVOLUTION_PROGRESS_V6.md with requirement, status, evidence and blockers. Update docs/README.md and relevant architecture, testing and performance documentation. Record baseline and final screenshots, benchmark conditions, actual results and deviations. Preserve prior roadmap history. Provide a final report of implemented screens, design decisions, tests, performance comparison, known issues and release recommendation. Never invent results. Continue independent work around genuine blockers. Do not commit, push or deploy without explicit authorization.
