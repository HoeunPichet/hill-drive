import { describe, expect, it } from 'vitest';
import type { BiomeId, ModeId } from '../../src/shared/types';
import { courseObstacles, encountersForCourse, jumpLiftAt, jumpsFromEncounters, type Encounter } from '../../src/game/joy/director';
import { ENCOUNTER_COIN_CAP, createGoalTracker, goalHud, goalPace, rivalSprintTime, stepGoals, type GoalInput } from '../../src/game/joy/goals';
import { scoreRun } from '../../src/game/gameplay/economy';
import { JUMP_RISE, jumpWorldProfile } from '../../src/game/terrain/obstacles';
import { heightAt } from '../../src/game/terrain/height';
import { CHUNK_LENGTH } from '../../src/shared/config';

const BIOMES: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const SEEDS = [11, 5370206, 90210];

function encounter(kind: Encounter['kind'], targetRatio = 1): Encounter {
  return { ...encountersForCourse(11, 'countryside', 'adventure')[0]!, kind, startX: 100, endX: 160, warnX: 60, targetRatio, coins: 20 };
}

/** Drives one goal at a steady speed and returns its outcome. */
function drive(item: Encounter, over: Partial<GoalInput> = {}) {
  const tracker = createGoalTracker();
  const speed = over.speed ?? 20;
  for (let x = 90; x < 170; x += speed / 60) {
    const outcome = stepGoals(tracker, [item], { dt: 1 / 60, x, speed, maxSpeed: 20, throttle: 1, cleanLandings: 0, ...over });
    if (outcome) return outcome;
  }
  return null;
}

describe('trail goals', () => {
  it('fills the whole run without overlaps or long empty stretches', () => {
    for (const biome of BIOMES) {
      for (const seed of SEEDS) {
        const items = encountersForCourse(seed, biome, 'adventure');
        for (let i = 1; i < items.length; i += 1) {
          expect(items[i]!.startX).toBeGreaterThanOrEqual(items[i - 1]!.endX);
          expect(items[i]!.startX - items[i - 1]!.endX).toBeLessThan(420);
        }
        expect(items.at(-1)!.startX).toBeGreaterThan(5000);
        expect(new Set(items.map((item) => item.kind)).size).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('never repeats the same goal straight away when the ground offers another', () => {
    const repeats = BIOMES.flatMap((biome) => SEEDS.map((seed) => encountersForCourse(seed, biome, 'adventure'))).map(
      (items) => items.filter((item, i) => i > 0 && item.kind === items[i - 1]!.kind).length / items.length,
    );
    expect(Math.max(...repeats)).toBeLessThan(0.15);
  });

  it('leaves recorded courses free of solid jumps, so old records and ghosts stay valid', () => {
    for (const mode of ['challenge', 'time-trial', 'adventure'] as ModeId[]) {
      const items = encountersForCourse(11, 'desert', mode, { fixedCourse: true, distance: 480 });
      expect(jumpsFromEncounters(items, 11, mode)).toHaveLength(0);
    }
    expect(jumpsFromEncounters(encountersForCourse(11, 'desert', 'time-trial', { distance: 480 }), 11, 'time-trial')).toHaveLength(0);
  });

  it('sets jumps on the road surface, clears the run-up, and lifts pickups over them', () => {
    const seed = 11;
    const items = encountersForCourse(seed, 'countryside', 'adventure');
    const jumps = jumpsFromEncounters(items, seed, 'adventure');
    expect(jumps.length).toBeGreaterThan(0);
    for (const jump of jumps) {
      const profile = jumpWorldProfile(jump);
      const first = profile[0]!;
      expect(Math.abs(first.y - heightAt(first.x, seed, 'countryside', 'adventure'))).toBeLessThan(0.25);
      const near = courseObstacles(Math.floor(jump.x / CHUNK_LENGTH), seed, 'countryside', 'adventure', jumps).filter(
        (item) => item.kind !== 'jump' && item.solid && Math.abs(item.x - jump.x) < jump.hx + 4,
      );
      expect(near).toHaveLength(0);
      const lifts = Array.from({ length: 40 }, (_, i) => jumpLiftAt(jumps, jump.x - jump.hx + (i * jump.hx) / 20));
      expect(Math.max(...lifts)).toBeGreaterThan(JUMP_RISE * 0.6);
    }
  });

  it('judges each kind of goal by what the driver did', () => {
    expect(drive(encounter('shortcut', 1))?.cleared).toBe(true);
    expect(drive(encounter('shortcut', 1.14))?.cleared).toBe(false);
    expect(drive(encounter('technical', 0.9), { speed: 15 })?.cleared).toBe(false);
    expect(drive(encounter('hazard', 0.9), { speed: 19 })?.cleared).toBe(true);
    expect(drive(encounter('scenic'), { throttle: 0 })).toMatchObject({ cleared: true });
    expect(drive(encounter('scenic'), { throttle: 1 })).toMatchObject({ cleared: false, coins: 0, fuel: 0 });
    expect(drive(encounter('rival', 0.9))?.cleared).toBe(true);
    expect(drive(encounter('rival', 0.9), { speed: 16 })?.cleared).toBe(false);
    expect(rivalSprintTime(encounter('rival', 1), 20)).toBeCloseTo(3);
  });

  it('asks each vehicle for a share of its own top speed', () => {
    const item = encounter('shortcut', 1);
    const tracker = createGoalTracker();
    expect(goalHud(tracker, [item], 90, 10, 20, true)?.goal).toBe('Hit 72 km/h');
    expect(goalHud(tracker, [item], 90, 10, 30, true)?.goal).toBe('Hit 108 km/h');
  });

  it('skips a goal that a respawn jumped over instead of failing it', () => {
    const tracker = createGoalTracker();
    tracker.streak = 3;
    expect(stepGoals(tracker, [encounter('shortcut')], { dt: 1 / 60, x: 400, speed: 10, maxSpeed: 20, throttle: 1, cleanLandings: 0 })).toBeNull();
    expect(tracker).toMatchObject({ index: 1, attempted: 0, streak: 3 });
  });

  it('caps the coins of a very long run, in the tracker and again at settlement', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...encounter('shortcut'), id: `${i}`, startX: 100 + i * 100, endX: 150 + i * 100, warnX: 90 + i * 100 }));
    const tracker = createGoalTracker();
    for (let x = 90; x < 6300; x += 0.5) stepGoals(tracker, many, { dt: 1 / 60, x, speed: 20, maxSpeed: 20, throttle: 1, cleanLandings: 0 });
    expect(tracker.cleared).toBe(60);
    expect(tracker.coins).toBe(ENCOUNTER_COIN_CAP);
    const base = { distance: 100, coinsCollected: 0, airtime: 0, flips: 0 };
    const score = scoreRun({ ...base, goalCoins: 99_999 } as Parameters<typeof scoreRun>[0]);
    expect(score.goalBonus).toBe(ENCOUNTER_COIN_CAP);
  });
});

describe('goal pace', () => {
  const pace = (maxSpeed: number, vehicleClass: 'trail' | 'bike' | 'modern' = 'trail') => goalPace({ maxSpeed, vehicleClass });
  it('leaves the Trail Jeep and slower vehicles as they were, and asks less than the full top speed of a fast one', () => {
    expect(pace(18.6)).toBe(18.6);
    expect(pace(15.4)).toBe(15.4);
    expect(pace(23.2)).toBeLessThan(21);
    expect(pace(23.2)).toBeGreaterThan(pace(20));
    expect(pace(21.2, 'bike')).toBeLessThan(pace(21.2));
  });
});
