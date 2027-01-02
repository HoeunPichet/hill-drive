# V16 guide for auditors, browser testers, and players

Start: `pnpm build`, then `pnpm preview --port 4173`. Use a fresh browser profile for a first impression, and an old one to check that a V15 save survives.

## For a code audit

Start with the parts where a mistake costs most:

| Area | Files | Ask |
| --- | --- | --- |
| Steering and contact | `physics/steering.ts`, `contact.ts`, `steered.ts`, `terrain/corridor.ts` | Is momentum kept? Can anybody gain from a crash, or be trapped against an edge, a jump, or a rival? |
| Rival lines | `race/lines.ts` | Does a rival use anything a player could not see or do? |
| Side roads | `terrain/sideRoad.ts`, `Game.takeRoute`, `Game.refreshGround` | Do the collider and the drawn road always match? Can a vehicle reach ground that is still waiting? |
| Save 11 | `storage/schema.ts`, `legends/state.ts` | Does a damaged or older save keep coins, vehicles, and records? |
| Settlement | `Game.ts`, `legends/*` | Can any reward be paid twice? |
| Goals | `joy/goals.ts` `goalPace` | Is each goal possible in each vehicle, for player and bots alike? |
| Replay | `legends/replay.ts` | Is everything restored after it, and released on leaving? |

## For a browser test

1. First visit: how long until you drive? Do you know what to do?
2. Endless Adventure to the first fork, three times, one road each. Is the choice clear before it must be made?
3. Finish, then press Enter. Does the suggestion make sense?
4. Watch the best moment. Find it again as a postcard in the Passport.
5. Race three rivals, lose closely, rematch. After enough races, duel one from the Passport.
6. Expedition: arrive at camp low on fuel and damaged. Which job do you pick, and was it hard to decide?
7. Festival: today, then an older day.
8. Repeat 1 to 3 at 390×844 and 844×390, with the keyboard only, and with reduced motion on.

9. Race on Medium and on Hard. Lean on somebody, get hit from behind, and crash in the middle of the field. Is every outcome what you expected?
10. Compare Hill Challenge with a race. Is it clear why the keys differ?

## For a human player

Play for 20 minutes without instructions. Then:

- What did you do last, and why did you stop?
- Did you start a run you had not planned? What made you?
- Which moment would you tell somebody about?
- In a race: when did you decide to pass, and did it work? Did a rival do something you remember?
- What felt unfair, slow, or confusing?
- Would you open it again tomorrow? For what?

Write down the answers as given. Do not turn one person's answers into a score.
