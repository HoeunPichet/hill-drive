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
];

function race({ biome, vehicle }: (typeof COURSES)[number], index: number) {
  const course = { seed: pickFreshRaceSeed(biome, 300 + index * 977, 1000), biome, vehicle, distance: 1000 };
  const bot = (difficulty: RaceDifficulty) => {
    const profile = applyPersonality(BOT_PROFILES[difficulty], 'consistent');
    return driveCourse({
      ...course,
      lookAhead: profile.lookAhead,
      driver: botDriver(profile, course.seed, 2),
      rush: (view, ready) => decideBotRush('consistent', difficulty, ready, view),
    });
  };
  return {
    hold: driveCourse({ ...course, lookAhead: 14, driver: holdThrottle, rush: () => false }),
    rush: driveCourse({ ...course, lookAhead: 14, driver: holdThrottle, rush: () => true }),
    medium: bot('medium'),
    hard: bot('hard'),
  };
}

describe('Rush and jumps in Bot Race', () => {
  let races: ReturnType<typeof race>[];
  beforeAll(async () => {
    await RAPIER.init();
    races = COURSES.map(race);
  }, 90_000);

  const total = (key: 'hold' | 'rush' | 'medium' | 'hard') => races.reduce((sum, item) => sum + item[key].time, 0) / races.length;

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
    expect(total('hold') - total('rush')).toBeGreaterThan(1.5);
    expect(total('hard')).toBeLessThan(total('hold'));
    expect(total('rush')).toBeLessThan(total('medium'));
    expect(Math.abs(total('medium') - total('hold'))).toBeLessThan(2.5);
  });
});
