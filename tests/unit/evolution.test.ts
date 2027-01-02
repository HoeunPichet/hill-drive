import { describe, expect, it } from 'vitest';
import {
  AIRTIME_BONUS_PER_SEC,
  CLEAN_LANDING_BONUS,
  COIN_VALUE,
  DISTANCE_COIN_RATE,
  FLIP_BONUS,
  PAINTS, paintFor,
  STUNT_CHAIN_BONUS,
  upgradeCost,
} from '../../src/shared/config';
import { VEHICLES } from '../../src/shared/config';
import { defaultSave } from '../../src/storage/schema';
import { buyPaint, buyUpgrade, scoreRun, settleRun } from '../../src/game/gameplay/economy';
import { createRun, updateRunProgress } from '../../src/game/gameplay/run';
import { medalForTime, medalTimes } from '../../src/game/modes/modes';
import { unlockAchievements } from '../../src/game/progression/achievements';
import { resolveDriveInput } from '../../src/game/input/controls';
import { heightAt, slopeAt } from '../../src/game/terrain/height';
import { chunkSeamHeights } from '../../src/game/terrain/mesh';
import { CHUNK_LENGTH } from '../../src/shared/config';

describe('vehicle catalog', () => {
  it('keeps three distinct archetypes with different limits', () => {
    expect(VEHICLES['ridge-runner'].name).toBe('Trail Jeep');
    expect(VEHICLES['summit-buggy'].maxSpeed).toBeGreaterThan(VEHICLES['ridge-runner'].maxSpeed);
    expect(VEHICLES['peak-hauler'].maxSpeed).toBeLessThan(VEHICLES['ridge-runner'].maxSpeed);
    expect(VEHICLES['peak-hauler'].engineForce).toBeGreaterThan(VEHICLES['ridge-runner'].engineForce);
    expect(VEHICLES['summit-buggy'].airTorque).toBeGreaterThan(VEHICLES['peak-hauler'].airTorque);
    expect(VEHICLES['rally-car'].maxSpeed).toBeGreaterThan(VEHICLES['ridge-runner'].maxSpeed);
    expect(VEHICLES['monster-truck'].maxSuspensionTravel).toBeGreaterThan(VEHICLES['ridge-runner'].maxSuspensionTravel);
  });
});

describe('biomes', () => {
  it('keeps each biome deterministic and distinct', () => {
    expect(heightAt(180, 9, 'countryside')).toBe(heightAt(180, 9, 'countryside'));
    expect(heightAt(180, 9, 'desert')).not.toBe(heightAt(180, 9, 'countryside'));
    expect(heightAt(180, 9, 'snow')).not.toBe(heightAt(180, 9, 'desert'));
    expect(heightAt(180, 9, 'jungle')).not.toBe(heightAt(180, 9, 'volcanic'));
  });

  it('matches seams and slope bounds in every biome', () => {
    for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as const) {
      for (let i = 0; i < 6; i += 1) {
        const seam = chunkSeamHeights(i, 7, biome);
        const next = chunkSeamHeights(i + 1, 7, biome);
        expect(seam.right).toBeCloseTo(next.left, 8);
        expect(seam.right).toBeCloseTo(heightAt((i + 1) * CHUNK_LENGTH, 7, biome), 8);
      }
      for (let x = 0; x < 400; x += 4) {
        expect(Math.abs(slopeAt(x, 42, 0.4, biome))).toBeLessThan(1.15);
      }
    }
  });
});

describe('modes, scoring and achievements', () => {
  it('awards clean landing and stunt bonuses', () => {
    const score = scoreRun({
      distance: 100,
      coinsCollected: 3,
      airtime: 2,
      flips: 1,
      cleanLandings: 1,
      stuntChains: 2,
    });
    expect(score.landingBonus).toBe(CLEAN_LANDING_BONUS);
    expect(score.stuntBonus).toBe(2 * STUNT_CHAIN_BONUS);
    expect(score.totalAward).toBe(
      3 * COIN_VALUE + Math.floor(100 * DISTANCE_COIN_RATE) + Math.floor(2 * AIRTIME_BONUS_PER_SEC) + FLIP_BONUS + CLEAN_LANDING_BONUS + 2 * STUNT_CHAIN_BONUS,
    );
  });

  it('ends a challenge at the finish distance', () => {
    const run = createRun('c1', 1, 100, 'countryside', 'challenge');
    updateRunProgress(run, 330, 8, 0, 1, 8, true, 1, 0.016, 2);
    expect(run.ended).toBe(true);
    expect(run.reason).toBe('finish');
  });

  it('maps finish times to medals', () => {
    expect(medalForTime('challenge', 22)).toBe('gold');
    expect(medalForTime('challenge', 23.5)).toBe('silver');
    expect(medalForTime('challenge', 28)).toBe('bronze');
    expect(medalForTime('time-trial', 90)).toBe('none');
    // The same time is worth less in a faster car.
    expect(medalForTime('challenge', 22, medalTimes('challenge', 'countryside', 'ridge-runner'))).toBe('gold');
    expect(medalForTime('challenge', 22, medalTimes('challenge', 'countryside', 'rally-car'))).toBe('bronze');
    expect(medalTimes('adventure', 'countryside', 'ridge-runner')).toBeNull();
  });

  it('unlocks achievements only once', () => {
    const first = unlockAchievements([], ['first-ride', 'century']);
    const second = unlockAchievements(first.next, ['first-ride']);
    expect(first.gained).toEqual(['first-ride', 'century']);
    expect(second.gained).toEqual([]);
  });

  it('settles records and currency once', () => {
    const save = defaultSave();
    const once = settleRun(save, 'run-b', 40, 130, {
      biome: 'countryside',
      mode: 'adventure',
      elapsed: 20,
      medal: 'none',
      finished: false,
      cleanLandings: 1,
      flips: 0,
    });
    const twice = settleRun(once, 'run-b', 40, 130);
    expect(once.currency).toBe(40);
    expect(twice.currency).toBe(40);
    expect(once.achievements).toContain('first-ride');
    expect(once.achievements).toContain('century');
  });

  it('does not let cosmetics change vehicle unlock rules', () => {
    const save = { ...defaultSave(), currency: PAINTS.ember.cost };
    const painted = buyPaint(save, 'ember');
    expect(paintFor(painted, painted.selectedVehicle)).toBe('ember');
    expect(painted.currency).toBe(0);
    expect(buyPaint(painted, 'ember').currency).toBe(0);
  });
});

describe('input mapping', () => {
  it('honors layout remapping and simultaneous pedals', () => {
    const standard = resolveDriveInput(['KeyD', 'KeyA'], 'standard', false, false, 0, 0);
    expect(standard).toEqual({ throttle: 1, brake: 1, rush: false, ability: false, steer: 0 });
    const arrows = resolveDriveInput(['KeyD'], 'arrows', false, false, 0, 0);
    expect(arrows.throttle).toBe(0);
    const touch = resolveDriveInput([], 'standard', true, true, 0, 0);
    expect(touch).toEqual({ throttle: 1, brake: 1, rush: false, ability: false, steer: 0 });
    const ability = resolveDriveInput(['KeyQ'], 'standard', false, false, 0, 0);
    expect(ability.ability).toBe(true);
    const rush = resolveDriveInput(['KeyE'], 'standard', false, false, 0, 0);
    expect(rush.rush).toBe(true);
  });
});

describe('upgrade bounds', () => {
  it('applies a purchase without going negative', () => {
    const save = { ...defaultSave(), currency: upgradeCost('engine', 0) };
    const next = buyUpgrade(save, 'engine');
    expect(next.currency).toBe(0);
    expect(next.achievements).toContain('garage-hand');
  });
});
