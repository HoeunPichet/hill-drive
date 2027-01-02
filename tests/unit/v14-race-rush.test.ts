import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import type { BiomeId, RaceDifficulty, VehicleId } from '../../src/shared/types';
import { BOT_PROFILES, decideBotRush } from '../../src/game/race/bots';
import { applyPersonality } from '../../src/game/race/rivals';
import { pickFreshRaceSeed } from '../../src/game/race/seed';
import { botDriver, driveCourse, holdThrottle } from './race-sim';

const COURSES: { biome: BiomeId; vehicle: VehicleId }[] = [
  { biome: 'countryside', vehicle: 'ridge-runner' },
  { biome: 'snow', vehicle: 'dirt-bike' },
  { biome: 'volcanic', vehicle: 'performance-pickup' },
  // Three courses were too few: one bad landing moved the average by more than Rush does.
  { biome: 'desert', vehicle: 'rally-car' },
  { biome: 'jungle', vehicle: 'adventure-bike' },
  { biome: 'countryside', vehicle: 'adventure-suv' },
];

function race({ biome, vehicle }: (typeof COURSES)[number], index: number) {
  const course = { seed: pickFreshRaceSeed(biome, 300 + index * 977, 1000), biome, vehicle, distance: 1000 };
  const bot = (difficulty: RaceDifficulty, useRush = true) => {
    const profile = applyPersonality(BOT_PROFILES[difficulty], 'consistent');
    return driveCourse({
      ...course,
      lookAhead: profile.lookAhead,
      driver: botDriver(profile, course.seed, 2),
      rush: (view, ready) => useRush && decideBotRush('consistent', difficulty, ready, view),
    });
  };
  return {
    hold: driveCourse({ ...course, lookAhead: 14, driver: holdThrottle, rush: () => false }),
    rush: driveCourse({ ...course, lookAhead: 14, driver: holdThrottle, rush: () => true }),
    medium: bot('medium'),
    hard: bot('hard'),
    hardWithout: bot('hard', false),
  };
}

describe('Rush and jumps in Bot Race', () => {
  let races: ReturnType<typeof race>[];
  beforeAll(async () => {
    await RAPIER.init();
    races = [...COURSES, ...COURSES].map(race);
  }, 90_000);

  const total = (key: 'hold' | 'rush' | 'medium' | 'hard' | 'hardWithout') => races.reduce((sum, item) => sum + item[key].time, 0) / races.length;

  it('every racer finishes the jumps and goals of a race', () => {
    for (const item of races) for (const run of Object.values(item)) expect(run.finished).toBe(true);
  });

  it('rivals earn and use Rush too', () => {
    for (const item of races) {
      expect(item.medium.rushes).toBeGreaterThan(0);
      expect(item.hard.rushes).toBeGreaterThan(0);
    }
  });

  it('makes Rush worth using, and full gas alone not enough for a Hard field', () => {
    // Rush pays a driver who keeps the wheels down. Pressed blindly it is a gamble, because the extra speed meets the next crest.
    // Measured over 12 races: 1.4 s on average. Single races swing by more than that, so the count is checked as well.
    expect(total('hardWithout') - total('hard')).toBeGreaterThan(1);
    expect(races.filter((item) => item.hard.time < item.hardWithout.time).length).toBeGreaterThanOrEqual(8);
    expect(total('hard')).toBeLessThan(total('hold'));
    expect(Math.abs(total('medium') - total('hold'))).toBeLessThan(3);
  });
});
