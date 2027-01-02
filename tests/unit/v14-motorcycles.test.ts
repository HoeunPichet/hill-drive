import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { botDriver, driveCourse, holdThrottle } from './race-sim';
import { BOT_PROFILES } from '../../src/game/race/bots';
import { resolveRaceSeed } from '../../src/game/race/seed';
import { obstacleIsFair, obstaclesForChunk, type Obstacle } from '../../src/game/terrain/obstacles';
import type { BiomeId, VehicleId } from '../../src/shared/types';

const BIKES: VehicleId[] = ['dirt-bike', 'adventure-bike'];
// Courses where a motorcycle used to hit the near edge of a ferry and bounce back.
const FERRY_COURSES: [BiomeId, number][] = [
  ['countryside', 55433],
  ['snow', 79190],
  ['jungle', 31676],
  ['volcanic', 23757],
];

const ferryOn = (seed: number, biome: BiomeId): Obstacle =>
  [2, 3, 4, 5, 6, 7]
    .flatMap((chunk) => obstaclesForChunk(chunk, seed, biome, 'race'))
    .find((item) => item.kind === 'ferry' && obstacleIsFair(item, seed, biome, 'race'))!;

beforeAll(async () => {
  await RAPIER.init();
});

describe('motorcycles and road obstacles', () => {
  it.each(BIKES)('%s crosses a ferry without being stopped or thrown back', (vehicle) => {
    for (const [biome, seed] of FERRY_COURSES) {
      const ferry = ferryOn(seed, biome);
      let slowest = Infinity;
      const run = driveCourse({
        seed, biome, vehicle, distance: ferry.x + 14, lookAhead: 20, driver: holdThrottle, obstacles: true,
        onStep: (x, speed) => {
          if (Math.abs(x - ferry.x) < 5) slowest = Math.min(slowest, speed);
        },
      });
      expect(run.finished, `${biome} ${seed}`).toBe(true);
      expect(slowest, `${biome} ${seed}`).toBeGreaterThan(6);
    }
  }, 60_000);

  it.each(BIKES)('%s is not stopped by logs, rocks, and ramps', (vehicle) => {
    let stops = 0;
    let revivals = 0;
    for (const biome of ['desert', 'countryside', 'snow', 'jungle', 'volcanic'] as BiomeId[]) {
      for (const salt of [1, 5]) {
        let previous = 0;
        const seed = resolveRaceSeed(biome, salt * 7919, 1000);
        // A rider who eases off. Held gas can now tip a motorcycle over backwards, which says nothing about the obstacles.
        const run = driveCourse({
          seed, biome, vehicle, distance: 300, lookAhead: 20, driver: botDriver(BOT_PROFILES.hard, seed, 1), obstacles: true,
          onStep: (_x, speed) => {
            if (previous > 8 && speed < previous * 0.4) stops += 1;
            previous = speed;
          },
        });
        revivals += run.revivals;
      }
    }
    expect(revivals).toBe(0);
    expect(stops).toBe(0);
  }, 60_000);

  it('lets a dirt bike cross the countryside log that used to throw it back', () => {
    let previous = 0;
    let stops = 0;
    const run = driveCourse({
      seed: 63352,
      biome: 'countryside',
      vehicle: 'dirt-bike',
      distance: 120,
      lookAhead: 20,
      driver: holdThrottle,
      obstacles: true,
      onStep: (_x, speed) => {
        if (previous > 8 && speed < previous * 0.4) stops += 1;
        previous = speed;
      },
    });
    expect(run.finished).toBe(true);
    expect(run.revivals).toBe(0);
    expect(stops).toBe(0);
  }, 30_000);
});
