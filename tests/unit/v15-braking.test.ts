import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { courseSeed } from '../../src/game/core/Game';
import { BIOMES } from '../../src/game/terrain/biomes';
import { DEFAULT_SEED, VEHICLES, applyUpgrades } from '../../src/shared/config';
import type { BiomeId, VehicleId } from '../../src/shared/types';
import { brakeTest } from './braking-sim';
import { careful, driveSolo } from './drive-sim';

const GRADES = [0, 0.28, -0.28];
/** Dry road, and the loosest surface of the game. */
const GRIPS = [1, 0.58];

describe('V15 braking (BUG-01)', () => {
  beforeAll(() => RAPIER.init());

  for (const id of Object.keys(VEHICLES) as VehicleId[]) {
    it(`stops the ${id} upright from speed, stock and fully upgraded`, () => {
      for (const level of [0, 5]) {
        const tuning = applyUpgrades(VEHICLES[id], { engine: level, grip: level, suspension: level, brakes: level, fuel: level });
        for (const grade of GRADES) {
          for (const grip of GRIPS) {
            const run = brakeTest(tuning, { grade, speed: 14, grip });
            const label = `${id} level ${level} grade ${grade} grip ${grip} ${JSON.stringify(run)}`;
            expect(run.rolled, label).toBe(false);
            expect(run.stopped, label).toBe(true);
            // A wheel may press into the road by a few centimetres, never sink into it.
            expect(run.wheelSink, label).toBeLessThan(0.08);
            // No tyre of this game can stop a vehicle faster than about 1.1 g.
            expect(run.deceleration, label).toBeLessThan(21);
            if (grade === 0) expect(run.deceleration, label).toBeGreaterThan(5);
          }
        }
      }
    });
  }

  it('survives hard stops every 45 m of real road, crests and obstacles included', () => {
    const rolled: string[] = [];
    const stranded: string[] = [];
    let drives = 0;
    // Three sets of stopping places, so one unlucky spot does not decide the result.
    for (const first of [60, 74, 88]) {
      for (const id of Object.keys(VEHICLES) as VehicleId[]) {
        for (const level of [0, 5]) {
          const tuning = applyUpgrades(VEHICLES[id], { engine: level, grip: level, suspension: level, brakes: level, fuel: level }, 'balanced');
          for (const biome of Object.keys(BIOMES) as BiomeId[]) {
            const cruise = careful();
            let braking = false;
            let next = first;
            const run = driveSolo({
              seed: courseSeed(DEFAULT_SEED, biome, 'adventure'), biome, mode: 'adventure', vehicle: id, tuning, finish: 700, maxSeconds: 150,
              driver: (view, step) => {
                const input = cruise(view, step);
                if (!braking && view.grounded && view.x > next) braking = true;
                if (braking && view.speed < 1) {
                  braking = false;
                  next = view.x + 45;
                }
                return braking && view.grounded ? { throttle: 0, brake: 1 } : input;
              },
            });
            drives += 1;
            const label = `${id} level ${level} ${biome} from ${first} ${run.reason} at ${run.distance.toFixed(0)} m`;
            if (run.reason === 'rollover' || run.reason === 'crash') rolled.push(label);
            else if (run.reason !== 'finish') stranded.push(label);
          }
        }
      }
    }
    // About 4,500 full stops. A tall truck may still go over when it brakes on a moving ferry.
    expect(drives).toBe(330);
    expect(rolled.length, rolled.join(' | ')).toBeLessThanOrEqual(1);
    // The gentle driver cannot always pull away again on the steepest snow. Full gas can.
    expect(stranded.length, stranded.join(' | ')).toBeLessThanOrEqual(4);
  }, 120_000);
});
