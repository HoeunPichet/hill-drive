# Summit Rush — Evolution Plan V16: Project Legends, One More Run

Goal: a game that players want to play again, because the last run left them with a reason to.

Progress and evidence: [`GAME_EVOLUTION_PROGRESS_V16.md`](./GAME_EVOLUTION_PROGRESS_V16.md).

## What is missing after V15

- Every road is one road. A fork changes what lies on it, not where it goes.
- Two sessions differ in terrain more than in what happens on it. Trail goals come from five kinds.
- Every expedition stage starts with a fresh vehicle, so a choice at stage one never matters at stage three.
- Rivals talk, but they race the same way whatever happened before.
- The results screen offers many buttons and little advice about what is worth doing next.
- Progress is spread over the career, records, collection, festival, and mastery screens.

## Principles

1. Improve what is already played every minute before adding anything to a menu.
2. One new screen only: the Summit Passport. It replaces separate entries for career and records on the menu.
3. Nothing expires and nothing punishes a player who stays away. No streak is lost by not playing.
4. Rewards are looks, places, and stories. Power does not come from playtime in a fair race.
5. Terrain stays a pure function. A road line is part of its input, never hidden state.
6. A run never needs the network, and everything stored has a limit.

## P0: Dynamic Racing & Physical Competition

Added to the scope on 2027-01-02. It comes after the V15 baseline and before the side roads and the Director, which both have to work on the wide road.

Before: every racer drove in a fixed lane and passed through the others. A race was four separate runs next to each other.

After: one wide, bending road for everybody. You steer, choose a line, pass through real gaps, get pushed, and push back.

### Approach

Three ways were weighed:

| Way | Verdict |
| --- | --- |
| Free the body in the engine and drive in full 3D | Rejected. New terrain, new course checks, and new tuning for 11 vehicles, and the hill-climb handling would be gone |
| More lanes to switch between | Rejected. It is not steering, and contact would have no angle |
| Keep the engine for hills, jumps, and pitch, and add a small sideways state beside it | Chosen. Height stays a function of x, so every course check still holds |

Details: [`PHYSICS_SYSTEM.md`](../architecture/PHYSICS_SYSTEM.md#steering-and-contact-v16).

### What decides a race now

- **Line.** The road changes between open, normal, and narrow. Jumps and logs take one side, boulders stand in the lazy line, and each place mixes this differently: the jungle is narrow and winding, the desert open.
- **Passing.** Behind somebody you are pulled along a little. Pull out too late and you touch.
- **Weight and balance.** A hauler hardly feels what throws a bike off its line, but it turns late.
- **Characters.** Blaze leans on you when you are side by side, Maverick goes for jumps, Atlas leaves room and uses the slipstream. On Easy nobody pushes.

### Fairness rules

- Rivals get a wheel and pedals. They have the same grip, mass, slipstream, and contact as the player.
- A light touch never causes a crash. Contact never gives a reward.
- Nobody is hit in the first 1.4 s after a revival, nobody is brought back inside somebody else, and two racers that will not come apart pass through each other.
- Every obstacle leaves a line that the widest vehicle can drive.

### Where it applies

| Mode | Steering | Contact |
| --- | --- | --- |
| Bot Race, Boss Race, Elimination, Championship, duels | Yes | Yes |
| Arcade Run | Yes | No rivals in this mode |
| Endless Adventure, expeditions, festival, Practice | Yes | No rivals |
| Time Trial with a ghost | Yes | Ghosts never collide |
| Cargo Delivery, Treasure Expedition | Yes | No rivals |
| Stunt Arena, Academy | No. Pitch and landing are the whole task | No |
| Hill Challenge, career, own courses | No. This is Classic Hill Climb, with its old keys, track, medals, and records | No |

### Phases

A. Countryside, three vehicles, Bot Race. B. Balance from simulated and real races. C. All vehicles, places, and modes. D. Full regression.

## Systems

| # | System | What changes for the player | Built on |
| --- | --- | --- | --- |
| 1 | Adventure Director 2.0 | Every ridge has a theme, such as Storm Front or Courier Run, which sets its mix of trail goals. New goals: outrun a rockslide, carry a fragile parcel, stay in the air. Fresh ridges avoid recent themes | `joy/director.ts`, `joy/goals.ts`, `joy/seeds.ts` |
| 2 | Summit Expeditions | Fuel and damage carry over between stages. A camp between stages gives one action: refuel, repair, or scout | `joy/expedition.ts` |
| 3 | Living Rivals | Rivalry levels, a plan that reacts to past races, a duel, a profile for each rival | `joy/rivals.ts`, `race/rivals.ts` |
| 4 | True branching routes | Three separate roads at a fork: the trail, a ridge above it, an old road below it. Each has its own height, collider, look, and content, and they meet again | `terrain/height.ts`, `uncharted/routes.ts` |
| 5 | Velocity Experience | Near scenery that passes quickly, a pass sound, a camera that reacts to speed, controller and phone vibration | `rendering/`, `audio/` |
| 6 | Legendary Moments 2.0 | The best moment of a run can be watched again in the world. Kept moments become postcards in the Passport | `joy/moments.ts` |
| 7 | Relic Workshop | Relics build explorer tools. One is carried at a time in explore modes, and it changes what can be found | `specials/treasure.ts` |
| 8 | Summit Passport | One journal: suggested goals, places, rivals, mastery, relics, secrets, postcards | `progression/`, records, career |
| 9 | Coach's Ghost | Where time was won and lost against the best run, and one thing to try next | `uncharted/sectors.ts`, ghosts |
| 10 | Summit Festival 2.0 | Themed days, medals for each activity, and an archive that stays open | `joy/festival.ts` |
| 11 | One More Run | One clear next step after every run with the reason for it, started by one button or key | results screen |
| 12 | World Secrets (P2) | Places to find on the side roads, each with a short story | routes, Passport |

## Decisions

**Side roads.** Hills stay a function of distance. `heightAt` takes an optional list of road lines. A line has a start, an end, and its own heights, and it meets the trail with the same height and slope at both ends. The view draws each line beside the trail, the ridge behind and above, the old road in front and below, and moves the vehicle sideways along it. Both roads are visible before the choice. On the wide road they lie further out, and steering to one side at the fork takes the road that leaves there. Bot Race has no forks. Heights do not change anywhere, so `GENERATOR_VERSION` stays and records are kept.

**Fairness.** Rivals may choose a different plan. They never get engine power, grip, or speed beyond the limits of their difficulty.

**Expedition damage.** Hard landings and wrecks wear the vehicle down. Wear never ends the expedition and never costs coins: a worn-out vehicle fails the stage, and the stage can be tried again after a free emergency repair.

**Explorer tools.** They work only in explore modes, so no record or race depends on them.

**Saves.** `SAVE_VERSION` 11 adds one slice, `legends`. Limits: 12 postcards, 120 festival results, a fixed list of secrets and tools.

## Order

1. V15 baseline. 1b. Dynamic racing (P0). 2. Velocity. 3. Director. 4. Side roads. 5. One More Run. 6. Rivals. 7. Expeditions. 8. Moments. 9. Coach. 10. Workshop and Passport. 11. Festival. 12. Secrets. 13. Interface. 14. Performance and verification.

## How it is judged

- Variety: the goals, themes, and routes of 20 successive ridges are compared.
- Skill: a held throttle is compared with a skilled driver on the same seeds.
- Economy: simulated minutes until the first vehicle stay within the V15 range.
- Fair roads: every side road on a wide seed sample is drivable by the starter vehicle and passes the slope limits.
- Performance: main-thread time per frame, draw calls, and resources after repeated runs, compared with the V15 build on the same computer.
- Enjoyment can only be confirmed by people. No document in this repository claims it without a human playtest.
