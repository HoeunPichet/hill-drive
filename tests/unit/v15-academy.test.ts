import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { ACADEMY_LESSONS } from '../../src/game/play/hub';
import { startLesson, watchLesson, type AcademyReading } from '../../src/game/play/academy';
import type { BiomeId } from '../../src/shared/types';
import { careful, driveSolo } from './drive-sim';

const at = (reading: Partial<AcademyReading>): AcademyReading => ({ distance: 0, speedKph: 0, airtime: 0, cleanLandings: 0, ...reading });
const index = (id: string) => ACADEMY_LESSONS.findIndex((item) => item.id === id);

beforeAll(() => RAPIER.init());

describe('driving academy', () => {
  it('completes a lesson only when the skill was shown', () => {
    let gas = startLesson(index('throttle'), at({ distance: 10 }));
    gas = watchLesson(gas, at({ distance: 30 }));
    expect(gas.done).toBe(false);
    expect(watchLesson(gas, at({ distance: 36 })).done).toBe(true);

    let brake = startLesson(index('brake'), at({}));
    brake = watchLesson(brake, at({ speedKph: 4 }));
    expect(brake.done, 'standing still is not braking').toBe(false);
    brake = watchLesson(brake, at({ speedKph: 40 }));
    expect(watchLesson(brake, at({ speedKph: 5 })).done).toBe(true);

    const air = startLesson(index('air'), at({ airtime: 3 }));
    expect(watchLesson(air, at({ airtime: 3.2 })).done).toBe(false);
    expect(watchLesson(air, at({ airtime: 3.4 })).done).toBe(true);

    const land = startLesson(index('recover'), at({ cleanLandings: 2 }));
    expect(watchLesson(land, at({ cleanLandings: 2 })).done).toBe(false);
    expect(watchLesson(land, at({ cleanLandings: 3 })).done).toBe(true);
  });

  it('keeps counting after a restart put the run back to zero', () => {
    const land = watchLesson(startLesson(index('recover'), at({ cleanLandings: 4, distance: 300 })), at({}));
    expect(watchLesson(land, at({ cleanLandings: 1 })).done).toBe(true);
  });

  it('offers real jumps within the first 600 m of an academy road', () => {
    for (const biome of ['countryside', 'snow', 'desert'] as BiomeId[]) {
      for (const seed of [5383313, 77, 90210]) {
        const run = driveSolo({ seed, biome, mode: 'practice', vehicle: 'ridge-runner', driver: careful(), allowJumps: true, finish: 600, maxSeconds: 90 });
        expect(run.peakAir, `${biome} ${seed}`).toBeGreaterThan(0.35);
        expect(run.cleanLandings, `${biome} ${seed}`).toBeGreaterThan(0);
      }
    }
  }, 30000);
});
