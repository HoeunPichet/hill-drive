# Summit Rush — Game Evolution Plan V3

## 1. Execution mandate

Act as a senior game engineer, vehicle physics specialist and technical artist. Deliver a polished vehicle-first evolution of Summit Rush. The user reports that the cars and wheels do not look good yet. Treat this as the primary problem, not a request to add more content. The exact defects must be established by inspecting and playing the current build; do not assume a particular implementation error.

Read `docs/CURSOR_GAME_PROMPT.md`, `docs/roadmap/GAME_EVOLUTION_PLAN_V1.md`, `docs/roadmap/GAME_EVOLUTION_PLAN_V2.md`, progress trackers and architecture/testing/performance docs. Inspect the working tree, existing vehicle catalog, asset pipeline, physics controller, renderer and installed dependency APIs. Preserve unrelated changes. Audit V2 mandatory work and resolve critical defects before dependent changes. Optional prior features remain optional. Continue beyond planning into implementation and verification. Do not commit, push or deploy without authorization.

## 2. Non-negotiable constraints

- Retain Svelte 5, TypeScript, Vite, Three.js, Rapier 3D, Tailwind CSS, IndexedDB, Web Audio API, pnpm, Vitest and Playwright; verify actual installed APIs. No new engine or wholesale rewrite.
- Entirely client-side, static hosting, no backend, database server, accounts, telemetry or external runtime asset service.
- True 3D graphics and physics with constrained 2.5D gameplay. Preserve simple accelerator/brake controls and existing gameplay modes.
- Keep the V2 content caps (five vehicles, five biomes, twelve career challenges); no new vehicles or biomes in V3. Improve shipped content first.
- Preserve save data, unlocks, upgrades, cosmetics, records and economy. Version incompatible physics/recording changes; never silently invalidate personal records.
- Fixed 60 Hz simulation, interpolated rendering, bounded catch-up, single gameplay loop and low-frequency UI snapshots. Quality settings must not change gameplay physics.
- Original art and audio, or appropriately licensed assets with attribution. Do not copy Hill Climb Racing models or branding.

## 3. Phase A — Vehicle audit and reference standard (P0)

Capture before screenshots of every shipped vehicle in the garage and at normal gameplay camera distance, including side, front three-quarter and rear three-quarter views. Record short driving observations on flat terrain, steep slopes, bumps, jumps and landings. Inspect wireframes, collider debug views, local axes, wheel pivots, contact points and material settings. Identify whether problems arise from geometry, proportions, shading, camera, transforms, physics or a combination. Record exact files and reproducible steps.

Establish an original stylized off-road art direction: coherent low-poly forms with intentional bevels, believable proportions, readable silhouettes and a restrained palette. Prefer a polished stylized game over photorealism. Use the starter vehicle as a vertical slice: body, wheels, suspension, materials, physics alignment and garage preview must work together before applying the design to the remaining vehicles. Continue autonomously; capture evidence for user review without blocking routine work.

Acceptance: baseline screenshots and metrics exist, defects are documented, and the starter vehicle establishes a reusable visual and technical standard.

## 4. Phase B — Vehicle body redesign (P0)

Redesign each shipped vehicle according to its intended identity, not merely by recoloring a generic box. Inspect the actual catalog; examples below apply only if those vehicles exist.

| Vehicle type | Visual identity |
|---|---|
| Jeep | Upright cabin, short overhangs, exposed off-road details |
| Buggy | Lightweight frame, roll cage, exposed suspension |
| Pickup | Distinct cab, cargo bed, robust chassis |
| Rally car | Compact aerodynamic body, wider stance, lower clearance |
| Monster truck | Raised chassis, oversized tires, visible suspension travel |

- Model coherent body panels, hood, cabin, fenders, bumpers, grille, lights, windows, underbody and wheel arches where appropriate. Add small details only when readable at gameplay distance. Avoid excessive primitive-box appearance, floating parts and intersecting geometry.
- Use consistent units, coordinate conventions, forward/up axes, chassis origin and wheel mount definitions. Derive proportions from per-vehicle authored data. Keep render dimensions and physics dimensions explicit; do not silently alter handling to accommodate art.
- Prefer reusable procedural geometry with intentional silhouettes or compact locally bundled GLB assets if justified. Do not require a paid tool or external download at runtime. Record source files, generation steps and licenses. Do not pretend a primitive placeholder is finished art.
- Use shared materials, flat/smooth normals intentionally, selective bevels and restrained metallic/roughness values. Windows should read as glass without costly transparency layers. Avoid high-resolution textures unless profiling justifies them.
- Keep paint and cosmetic customization working; separate paintable surfaces from glass, tires, rims and chassis. Thumbnails must reflect actual shipped models.

Acceptance: all shipped vehicles have distinct silhouettes, coherent body construction, no obvious floating or clipping parts at rest, and consistent appearance in garage and gameplay. Compare screenshots before/after for each vehicle.

## 5. Phase C — Wheel redesign and animation (P0)

Wheels are a mandatory quality gate. Inspect actual wheel implementation before replacing it.

### Geometry and materials

- Build a reusable wheel assembly with rubber tire, sidewall, tread, rim, hub and optional brake disc. Use believable width, radius and rim-to-tire ratio for each vehicle. Avoid thin flat discs, excessively cylindrical tires, square silhouettes or generic black cylinders without detail.
- Use a rounded tire profile with adequate radial segments at normal camera distance. Model tread with inexpensive repeated geometry, a small shared texture or simplified profile; choose by visual results and profiling. Avoid individual high-poly tread blocks on every wheel.
- Distinguish rubber and metal with roughness, color and shading. Provide off-road and rally wheel variants where appropriate. Preserve existing wheel cosmetics and ensure cosmetics do not change physical radius unless explicitly designed as a gameplay upgrade.
- Verify near and far wheels, correct axle width, wheel arch clearance, wheel orientation and mirroring. Show four wheels where appropriate for the vehicle design, even if the constrained simulation uses fewer effective contact points. Document how visual wheels map to physics contacts; do not create unnecessary rigid bodies just for visual symmetry.

### Transform and animation contract

- Define chassis-local mount points, suspension travel direction, axle rotation axis and mesh orientation. Separate mount/suspension transform, optional steering transform and spin transform. Apply each transform once; avoid double application of chassis rotation or world/local conversion errors.
- Read wheel contact, suspension displacement and angular state from the actual physics controller where supported. If a raycast controller does not expose wheel spin, derive a bounded visual angular state from longitudinal motion and driven-wheel behavior; document the approximation. Do not use chassis speed alone as proof of traction or slip.
- Interpolate visual transforms between simulation snapshots. Spin in the correct direction during forward and reverse movement, maintain continuous angle across wrapping, and reset cleanly on restart. Airborne wheel behavior must be plausible and consistent with available simulation state.
- Keep visual wheel radius and contact geometry aligned. Test ground contact at rest, compression, extension, slope transitions and landing. Avoid visibly sinking or floating tires, jitter, detached wheels and body clipping during full suspension travel. Do not hide a collider mismatch by arbitrary mesh offsets.
- Keep suspension motion independent of wheel spin. Add visible axle, control arms or coilovers only where appropriate; animate using mount and wheel endpoints without per-frame mesh creation. No full mechanical simulation solely for cosmetics.

Acceptance: all wheel variants are recognizable, correctly oriented, visually attached, rotate correctly forward/reverse, and follow suspension smoothly. Debug overlays demonstrate alignment with effective contact geometry. Test every shipped vehicle at minimum and maximum relevant upgrade levels. Document any approximation and its visual limitations.

## 6. Phase D — Physics, handling and driving feel (P0)

- Verify current Rapier controller and contact model before choosing changes. Retain the existing controller if adequate; do not introduce a second physics engine or replace stable code solely for visual improvements.
- Tune mass, center of mass, torque, braking, grip, spring stiffness, damping, travel and clearance per vehicle using bounded data-driven parameters. Preserve meaningful differences and avoid unrealistic bounce, excessive rollovers, sudden acceleration or unstable resting behavior.
- Validate visual chassis versus collision envelope. Prefer simple colliders over detailed render-mesh colliders. Keep constrained movement stable and verify no lateral drift beyond intended limits.
- Check steep climbs, reverse transitions, braking downhill, terrain seams, airborne pitch, landings, rollover detection, fuel use, pickup collisions and restart. Preserve existing scoring and reward idempotency.
- Add optional developer-only telemetry for speed, contact state, suspension displacement, pitch, angular velocity and available slip indicators. Disable by default in production; do not allocate per-frame UI state unnecessarily.
- If tuning changes course difficulty or record comparability, version relevant configuration and retest career thresholds. Preserve old records as historical rather than comparing incompatible runs.

Acceptance: seeded tests cover representative terrain and vehicle configurations; manual playtests compare handling before/after; no known critical collision, control or settlement regressions. Vehicle art and physics remain aligned at every supported quality setting.

## 7. Phase E — Camera, presentation and feedback (P1)

- Refine side/three-quarter gameplay framing so the vehicle and upcoming terrain are visible. Use bounded look-ahead, damped follow and sensible zoom; avoid abrupt camera changes and excessive shake. Preserve reduced-motion settings.
- Improve contact shadows, directional lighting, ambient fill and material contrast. Avoid mandatory post-processing, real-time reflections and expensive transparency. Keep shadows optional and bounded by quality preset.
- Add inexpensive dust, surface-specific particles and landing feedback only when supported by actual gameplay state. Pool effects and cap counts. Keep pickups and hazards readable.
- Refine engine pitch/load, braking, tire slip and landing sounds using available physics signals. Respect mute, volume and browser audio restrictions. No copyrighted recordings.
- Improve garage presentation with a single reusable on-demand preview, clear vehicle selection, accurate thumbnails and useful upgrade comparisons. Allow bounded orbit/rotation in garage if practical; no multiple continuously rendered card canvases.

Acceptance: vehicle remains readable on every biome, camera does not obscure hazards, feedback matches gameplay events, and garage preview matches the selected vehicle and cosmetics.

## 8. Phase F — Asset completeness and interface polish (P1)

Retain V2 Phase G as mandatory. Audit coins, fuel cans, rewards, HUD, vehicle thumbnails, upgrade icons, map cards, achievements, controls, settings and branding. Fix broken references, inconsistent icons, placeholder models and misleading previews. Use original SVG icons, optimized WebP thumbnails and reusable geometry. Keep text labels and accessible names for essential actions. Record asset source, license, format, size and usage.

Refine menu, garage, career, results and pause flows without expanding scope. Verify keyboard, simultaneous touch pedals, cancellation on blur, safe-area layout, reduced motion and audio settings. Ensure controls remain responsive during asset loading and resizing. Preserve existing accessibility features.

Acceptance: no missing mandatory assets or broken references; all shipped screens and states visually reviewed at representative desktop and mobile sizes; no overlapping controls or stuck input.

## 9. Phase G — Performance and resource gates (P0 throughout)

Retain V1/V2 budgets; do not silently relax them.

| Metric | Target |
|---|---|
| Desktop 1080p | 60 FPS on representative hardware |
| Mid-range mobile | At least 30 FPS; aim for 60 |
| Physics | Fixed 60 Hz, bounded catch-up |
| Initial menu compressed transfer | Under 300 KB |
| First-play compressed transfer | Under 5 MB including WASM and assets |
| Low-quality draw calls | Under 100 |
| Low-quality visible triangles | Under 150,000 |
| Long sessions | Bounded resources and memory trends |

- Record per-vehicle triangle counts, material counts, draw calls and asset transfer size before/after. Establish a vehicle-specific budget from measured remaining scene headroom; do not assume an arbitrary polygon count guarantees performance.
- Share wheel geometries and materials; batch compatible static parts where useful while retaining independent wheel/suspension animation. Avoid per-frame geometry generation, material cloning, allocations and reactive DOM updates. Cache only bounded resources and dispose them on lifecycle transitions.
- Use simpler wheel tread, shadows and decorative effects on lower presets without changing tire radius, contact behavior or scoring. Lazy-load optional models and reuse shared assets.
- Measure production builds using identical seed, vehicle, upgrades, resolution, preset, browser and hardware. Report FPS, p50/p95/p99 frame times, draw calls, triangles, active bodies/chunks, transfer sizes and available memory indicators. Record device and method. Do not equate emulated mobile with physical mobile measurements.
- Run at least a 10-minute gameplay soak and 20 restart/menu cycles, including repeated garage vehicle switches. Check for GPU, physics and audio resource growth. Mark unavailable measurements NOT RUN.
- Optimize, simplify or defer costly effects before requesting any budget exception. Any exception requires user review; do not claim release readiness with failed mandatory gates.

## 10. Phase H — Verification and production readiness (P0/P1)

Add focused tests using existing infrastructure:

| Area | Required verification |
|---|---|
| Vehicle catalog | Valid dimensions, mount points, finite values and tuning ranges |
| Wheel transforms | Forward/reverse spin, angle wrap, chassis rotation, suspension limits and restart |
| Physics | Flat ground, slopes, bumps, jumps, landing, braking, reverse and constrained movement |
| Cosmetics | Correct paint/rim selection, unchanged physics for cosmetic-only options |
| Persistence | V2 save fixtures, unlocks, upgrades, records and migration |
| Browser | Garage selection, run, pause/resume, restart, results, touch/keyboard and resize |
| Assets | Valid local references, no failed loads, accurate thumbnails |
| Performance | Repeatable benchmark and resource lifecycle checks |

Use tolerances appropriate for floating-point physics. Avoid brittle pixel-perfect assertions across GPU/browser configurations. Capture visual evidence separately: every shipped vehicle in garage and gameplay, wheel close-ups, debug contact overlays, compressed/extended suspension, representative slopes and jumps. Review actual browser screenshots and perform manual driving checks when possible. Automated tests alone do not establish art quality. If manual or device testing is unavailable, state the limitation and leave that gate unverified.

Run actual project equivalents of `pnpm check`, lint, `pnpm test`, `pnpm build` and Playwright. Verify commands from package scripts. Record pass/fail/skipped counts and exact failures; never fabricate results. Test clean startup, missing/corrupt local saves, unavailable WebGL or asset load failure using existing graceful error paths. Avoid adding speculative infrastructure.

## 11. Documentation and delivery

Create `docs/roadmap/GAME_EVOLUTION_PROGRESS_V3.md` with phase, priority, dependency, status, evidence, tests, performance impact and known limitations. Use NOT STARTED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED and DEFERRED. Update existing architecture, testing and performance documents and docs index. Document vehicle asset conventions, mount/axis contract, collider mapping, tuning rationale, asset licenses and reproducible benchmark commands. Preserve V1 and V2 as historical specifications.

Execution order: A first; B/C/D starter vehicle vertical slice next; extend verified approach to remaining shipped vehicles; E/F polish; G profiling throughout; H final verification. Continue independent tasks when blocked. Do not expand content to compensate for unfinished vehicle quality.

Release gates: all shipped vehicles and wheels visually reviewed; no known critical alignment, rotation, suspension or handling defects; V2 mandatory assets complete; existing saves preserved; no critical regressions; performance budgets verified or limitations explicitly reported. User-reported car/wheel quality remains open until visual evidence is available for review. Do not claim subjective user approval without receiving it.

Final report: changed files and features, before/after vehicle screenshots, wheel/contact evidence, handling changes, test results, performance comparison, outstanding limitations and exact local play commands. Ask only for genuine blockers or major scope/architecture decisions. Do not commit, push or deploy without explicit authorization.
