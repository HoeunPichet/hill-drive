import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { BOT_PROFILES } from '../../src/game/race/bots';
import { applyPersonality } from '../../src/game/race/rivals';
import { pickFreshRaceSeed } from '../../src/game/race/seed';
import type { RaceDifficulty } from '../../src/shared/types';
import { botDriver, driveCourse, holdThrottle } from './race-sim';

const COURSES = [
  ['countryside', 'ridge-runner'],
  ['desert', 'dirt-bike'],
  ['snow', 'rally-car'],
  ['jungle', 'modern-rally'],
] as const;

describe('rival pace', () => {
  beforeAll(() => RAPIER.init());

  it('makes each difficulty faster, and Hard a real match for a driver who only holds the throttle', () => {
    for (const [biome, vehicle] of COURSES) {
      const seed = pickFreshRaceSeed(biome, 11, 1000);
      const course = { seed, biome, vehicle, distance: 1000 };
      const player = driveCourse({ ...course, lookAhead: 14, driver: holdThrottle });
      const best = (difficulty: RaceDifficulty) =>
        Math.min(
          ...(['aggressive', 'consistent', 'risk'] as const).map((personality, index) => {
            const profile = applyPersonality(BOT_PROFILES[difficulty], personality);
            const run = driveCourse({ ...course, lookAhead: profile.lookAhead, driver: botDriver(profile, seed, index + 1) });
            expect(run.finished, `${biome} ${difficulty} ${personality}`).toBe(true);
            return run.time;
          }),
        );
      const [easy, medium, hard] = [best('easy'), best('medium'), best('hard')];
      expect(easy, biome).toBeGreaterThan(medium + 2);
      expect(medium, biome).toBeGreaterThan(hard + 0.5);
      expect(hard - player.time, biome).toBeLessThan(1.5);
    }
  }, 60_000);
});
