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
    // Averages over two ridges for each pairing. One landing can turn a single race either way, as it should.
    const times: Record<'player' | RaceDifficulty, number[]> = { player: [], easy: [], medium: [], hard: [] };
    for (const [biome, vehicle] of COURSES) {
      for (const salt of [11, 2011]) {
        const seed = pickFreshRaceSeed(biome, salt, 1000);
        const course = { seed, biome, vehicle, distance: 1000 };
        times.player.push(driveCourse({ ...course, lookAhead: 14, driver: holdThrottle }).time);
        for (const difficulty of ['easy', 'medium', 'hard'] as const) {
          const runs = (['aggressive', 'consistent', 'risk'] as const).map((personality, index) => {
            const profile = applyPersonality(BOT_PROFILES[difficulty], personality);
            const run = driveCourse({ ...course, lookAhead: profile.lookAhead, driver: botDriver(profile, seed, index + 1) });
            expect(run.finished, `${biome} ${difficulty} ${personality}`).toBe(true);
            return run.time;
          });
          times[difficulty].push(Math.min(...runs));
        }
      }
    }
    const mean = (key: keyof typeof times) => times[key].reduce((sum, time) => sum + time, 0) / times[key].length;
    const label = JSON.stringify(times);
    expect(mean('easy'), label).toBeGreaterThan(mean('medium') + 4);
    expect(mean('medium'), label).toBeGreaterThan(mean('hard') + 0.8);
    expect(mean('hard'), label).toBeLessThan(mean('player'));
  }, 60_000);
});
