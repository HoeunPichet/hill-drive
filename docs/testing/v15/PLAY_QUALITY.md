# V15: making the driving itself more fun

Date: 2027-01-02. The owner asked for player enjoyment to lead the design. This page records what was flat, what changed, and what was measured.

**Limit of this page:** nobody has judged whether the game is fun. The numbers come from simulated drivers, and the browser notes from a scripted driver that holds the gas and presses Rush. They show closer races and more rewarded skill. They do not show enjoyment.

## What was flat

- On Easy the rivals fell behind at once, and the rest of the race was driven alone.
- On Medium, holding the gas won 11 of 12 races.
- In Endless, the power climb, speed trap, and rival sprint asked for more than a skilled driver could reach.
- Endless jumps rolled the vehicle over a hump instead of throwing it.
- Rivals said nothing during a race. A wreck in a race had no sound. Every vehicle shared one engine note, and speed did not show in the camera.

## What changed

| Area | Change |
| --- | --- |
| Close races | A rival that falls more than 4 m behind drives better, up to the skill of a Hard rival. One with a long lead relaxes. Only its driving and Rush timing change. Power, grip, and fuel do not. The setup screen says so. Bosses keep their own pace |
| Rivals | Blaze, Atlas, and Maverick each have their own lines for passing, being passed, wrecking, seeing you wreck, and the final stretch. At most one line in 7 seconds |
| Speed | The view widens with speed, the camera steps back on high jumps, and wind grows louder. Reduced motion keeps the camera still |
| Landings | Dust and sound grow with the impact. A perfect landing has its own chime, higher for each one in a row |
| Wrecks | Sound, debris, and a camera shake, in every mode |
| Engines | Eleven notes, one per vehicle type, with gear changes. The electric one has none |
| Crag Hauler | It barely leaves the ground, so it got a strength of its own: at speed it flattens logs and rocks |
| Endless | A first jump within about 90 m when the ground allows one. From 320 m jumps throw the vehicle, with coins on the line of a good jump |
| Goals | Speed goals ask for what skill can reach. Boss duels keep the stricter ones |
| Close calls | Jumping over an obstacle or a rival is named, charges Rush, and can happen more than once |

## Measured, simulated stock Trail Jeep, 12 race courses of 1,000 m

"Gas" holds the throttle. "Skilled" eases off, lands level, and times Rush.

| | Before | Now |
| --- | --- | --- |
| Easy, seconds with no rival within 20 m, gas / skilled | 59 / 58 | 19 / 27 |
| Medium, same | 19 / 24 | 4 / 5 |
| Medium, passes per race, gas | 0.4 | 3.7 |
| Medium, gap at the finish, gas | 2.3 s | 0.9 s |
| Medium, races won, gas | 11 of 12 | 8 of 12 |
| Medium, races won, skilled | not recorded | 12 of 12 |
| Hard, races won, gas / skilled | not recorded | 3 / 4 of 12 |

Endless, 32 drives: four vehicles, four maps, two drivers.

| | Before | Now |
| --- | --- | --- |
| Goals cleared, skilled | 39 of 146 | 98 of 157 |
| Goals cleared, gas | 18 of 105 | 43 of 120 |
| Perfect landings per minute, skilled / gas | 5.1 / 0.8 | 6.5 / 0.8 |
| Longest quiet stretch, skilled / gas | 28 s / 29 s | 21 s / 27 s |
| Distance, skilled / gas | 1,254 m / 931 m | 1,254 m / 913 m |

## Sense of speed, Round 3

Round 3 gave it 4 of 10 for the third time and saw no change. No vehicle became faster. What changed:

| Part | Change |
| --- | --- |
| Roadside | Grass, reeds, or stones between the road and the camera and behind the road, and ruts on the track. What stands near the camera passes faster than the road. It is part of the ground mesh, so no extra draw call |
| Camera | The view widens by 13 degrees at top speed, was 7. It sinks by up to 0.75 m, lags a launch by up to 0.9 m, and closes in on a stop |
| Air | Thin streaks that stay still in the world, from 62% of the top speed. One draw call |
| Dust | Denser and wider above 75% of the top speed |
| Sound | Louder wind, and tyre noise that depends on the surface and stops in the air |

With reduced motion the camera effects, the streaks, the ruts, and the new plants between the road and the camera are off. Low graphics shows fewer of each.

How much of the picture changes from one frame to the next, lower half, same course and held gas, High, before and after:

| Countryside | Desert | Snow | Jungle | Volcanic |
| --- | --- | --- | --- | --- |
| 2.18 to 2.91 | 1.09 to 1.67 | 2.63 to 3.33 | 1.88 to 2.54 | 1.70 to 2.78 |

With reduced motion, Countryside went from 2.07 to 2.20. Pictures of the same place: [before](./images/final/speed-before.jpg), [after](./images/final/speed-after.jpg).

That shows more movement on the screen. It does not show that the game feels faster.

## Tried and changed again

- **Throwing jumps from the start.** Drivers who hold the gas were wrecked within 300 m in 10 of 110 drives, against 2 before. Starting them at 320 m brought this to 3.
- **Easier goals in boss duels.** Holding the gas became as quick as good driving against Thorn. Bosses went back to the strict goals and their earlier settings.

## Still flat

- On Easy a skilled driver still spends 27 of 64 s alone and is never passed. That is the easiest level, and Medium is one step away.
- The Crag Hauler still has quiet stretches of 25 to 66 s in Endless.
- Endless wrecks within 60 s, all 11 vehicles on five maps: 18 of 110 with the gas held (15 before), 8 of 110 skilled (3 before). The throwing jumps ask for more.
