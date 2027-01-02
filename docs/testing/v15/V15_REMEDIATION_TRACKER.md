# Summit Rush V15 — Remediation tracker

Source: [`CHROME_QA_ROUND_1.md`](./CHROME_QA_ROUND_1.md). Causes and measurements: [`CODE_AUDIT_ROUND_1.md`](./CODE_AUDIT_ROUND_1.md).

The work is committed locally on `main`. It is not pushed or released.

**Status:** FIXED means changed and checked by the evidence named. PARTLY means some of it is open. **Evidence:** U is a unit or simulation test, B is a permanent browser test, P is a look at the running game by the developer. None of it is a human playtest.

**Issues:** #116 BUG-01 and driving. #117 BUG-03. #118 BUG-02. #119 BUG-04 to 09, 12, 13, 14, 16, 18, 19. #120 BUG-10, 11, 15, 17 and most UX rows. #121 what is left of UX-02, 03, 08. They stay open until the change is released.

## Bugs

| ID | Severity | Kind | Root cause | Main files | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| BUG-01 | Critical | Defect | Brake force ignored wheel load and grip | `physics/vehicle.ts` | U `v15-braking`: 11 vehicles, stock and full upgrades, flat, 28% up and down, dry and loose. About 1,500 stops on real road, at most one rollover in 110 drives | FIXED |
| BUG-02 | High | Defect | The stage was dressed once, and its variable was not reactive | `App.svelte`, `vehicleThumbs.ts` | B `v15-remediation`, P | FIXED |
| BUG-03 | High | Balance | Every source paid too much, not only coins | `config.ts`, `economy.ts`, `rewards.ts` | U `v15-economy` | FIXED |
| BUG-04 | Medium | Defect | Lying on the roof counted as flying, and a revival kept the air time | `gameplay/run.ts`, `Game.ts` | U `v15-driving` | FIXED |
| BUG-05 | Medium | Defect | Peak Flow was never saved. Older runs cannot be credited, because the value does not exist | `economy.ts`, `schema.ts`, `achievements.ts` | U `v15-remediation` | FIXED |
| BUG-06 | Medium | Defect | The record was shown beside the selected vehicle | `progression/profile.ts`, `App.svelte` | U `v15-remediation`, P | FIXED |
| BUG-07 | Medium | Defect | Setup and Records looked records up in two ways | `progression/profile.ts` | U `v15-remediation` | FIXED |
| BUG-08 | Medium | Defect | The Lab ghost key left out gravity, weather, and hazards | `Game.ts` | P: light, heavy, then light again on seed 777. Only the third run had a ghost | FIXED |
| BUG-09 | Medium | Defect | The last replayed day stayed in the save | `App.svelte` | B `v15-remediation` | FIXED |
| BUG-10 | Medium | Defect | The quality change reset the fog to daytime. Adaptive quality judged start-up frames | `worldView.ts`, `adaptive.ts` | U `v15-remediation` for adaptive quality, P: night Desert looks the same on Low and High | FIXED |
| BUG-11 | Medium | Usability | Hints, notices, and pedals shared no layout | `app.css`, `App.svelte`, `camera.ts` | B `v15-remediation` at 375 by 667 and 667 by 375, P | FIXED |
| BUG-12 | Medium | Defect | Timed modes compared distance | `Game.ts` | P: 33.8 s, then 29.8 s, which shows New best | FIXED |
| BUG-13 | Medium | Defect | Same cause as BUG-04 | `flow.ts` | U `v15-driving` | FIXED |
| BUG-14 | Low | Defect | The headline ignored the activity | `App.svelte` | P | FIXED |
| BUG-15 | Low | Defect | Contradicting text | `events/director.ts` | Text read | FIXED |
| BUG-16 | Low | Defect | The cup was settled after achievements were checked | `App.svelte` | P: last race of a prepared series. The cup and its 300 coins show at the podium | FIXED |
| BUG-17 | Low | Defect | Escape always resumed | `App.svelte` | B `v15-remediation` | FIXED |
| BUG-18 | Low | Defect | The seed was clamped before it was checked | `uncharted/lab.ts` | U, B `v15-remediation` | FIXED |
| BUG-19 | Low | Defect | A borrowed vehicle was saved as the choice | `play/selection.ts`, `App.svelte` | U, B `v15-remediation` | FIXED |

## Interface

| ID | Severity | What changed | Evidence | Status |
| --- | --- | --- | --- | --- |
| UX-01 | High | Diagnostics need `?perf` | B | FIXED |
| UX-02 | High | New outlines, wheels, glass, and a jointed rider. Paint still applies to every vehicle at once | U `v15-models`, P | PARTLY |
| UX-03 | High | Two-column cards, goal icon, Done stamp. Best result per contract is not stored | P | PARTLY |
| UX-04 | High | "Contract complete" at once, with Finish or Keep driving | P: Survivor at 1,500 m, then Finish | FIXED |
| UX-05 | High | One message slot, touch wording, vehicle framed above the pedals | B | FIXED |
| UX-06 | High | Every failed run names its cause. A failed contract shows what you had and what it needed | P. The "had and needed" line was added last and is covered by the type check only | FIXED |
| UX-07 | High | Podium about 0.8 s after the finish was noticed. The rest of the field is still driven for real, faster | P | FIXED |
| UX-08 | Medium | Cup ceremony with standings, a rival's line, and the trophy. No 3D cup in the garage | P | PARTLY |
| UX-09 | Medium | One callout at a time, routine praise left out | P | FIXED |
| UX-10 | Medium | Race, Explore, Create and train. Back keeps the scroll position | P | FIXED |
| UX-11 | Medium | Terrain strip, gravity slider, Surprise me, named courses | B for Surprise me, P | FIXED |
| UX-12 | Low | "Almost there" shows the three nearest goals | U, P | FIXED |
| UX-13 | Medium | Medal gaps and pace by quarter | U, P | FIXED |
| UX-14 | Low | Shake is off and locked with reduced motion, with a note | B | FIXED |

## Failed or unavailable scenarios

| ID | Result |
| --- | --- |
| T-02 Academy | FIXED. Lessons finish when the skill is shown. Two lessons needed jumps that practice roads lacked |
| T-03 Practice braking | FIXED with BUG-01 |
| T-04 Endless, no fuel pressure | FIXED. Simulated: a held throttle runs dry |
| T-05 Bike needs no balance | PARTLY. Crests, landings, and wheelspin now matter to bikes. How it feels needs people |
| T-14 Gravity | Works as built. See the audit |
| T-23 Gas taps | Incorrect observation |
| T-25 Forks | Present as Expedition overlays |
| T-26, T-27 | Never built. Deferred in #81 |

## Open

1. Boss, Elimination, Stunt Arena, Cargo Delivery, power-ups, Treasure: #81.
2. Real phone, gamepad, and 60 Hz panel: #12.
3. 32 FPS was not reproduced.
4. Every PARTLY row above: #121.
5. Round 2 by an independent tester. Questions worth asking: is braking trusted, do crests feel fair, is 13 minutes to the first vehicle right, do vehicles feel different?
