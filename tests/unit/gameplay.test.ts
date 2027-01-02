import { describe, expect, it } from 'vitest';
import { COIN_VALUE, FLIP_BONUS, UPGRADE_BASE_COST, upgradeCost } from '../../src/shared/config';
import { defaultSave } from '../../src/storage/schema';
import { buyUpgrade, sanitizeFreePlay, scoreRun, selectChallenge, settleRun } from '../../src/game/gameplay/economy';
import { addFuel, consumeFuel, createFuel, updateFuelDepletion } from '../../src/game/gameplay/fuel';
import { collectNearby, pickupsForChunk } from '../../src/game/gameplay/pickups';
import { createRun, updateRunProgress } from '../../src/game/gameplay/run';

describe('scoring and economy', () => {
  it('awards coins, distance, airtime and flips', () => {
    const score = scoreRun({ distance: 100, coinsCollected: 3, airtime: 2, flips: 1 });
    expect(score.coinsCollected).toBe(3 * COIN_VALUE);
    expect(score.distanceBonus).toBe(5);
    expect(score.airtimeBonus).toBe(2);
    expect(score.flipBonus).toBe(FLIP_BONUS);
    expect(score.landingBonus).toBe(0);
    expect(score.stuntBonus).toBe(0);
    expect(score.flowBonus).toBe(0);
    expect(score.totalAward).toBe(3 * COIN_VALUE + 5 + 2 + FLIP_BONUS);
  });

  it('settles a run only once', () => {
    const save = defaultSave();
    const once = settleRun(save, 'run-a', 50, 120);
    const twice = settleRun(once, 'run-a', 50, 120);
    expect(once.currency).toBe(50);
    expect(twice.currency).toBe(50);
    expect(twice.bestDistance).toBe(120);
  });

  it('uses bounded upgrade costs', () => {
    expect(upgradeCost('engine', 0)).toBe(UPGRADE_BASE_COST.engine);
    expect(upgradeCost('engine', 1)).toBeGreaterThan(upgradeCost('engine', 0));
    const save = { ...defaultSave(), currency: upgradeCost('engine', 0) };
    const upgraded = buyUpgrade(save, 'engine');
    expect(upgraded.upgrades.engine).toBe(1);
    expect(upgraded.currency).toBe(0);
    expect(buyUpgrade(upgraded, 'engine').upgrades.engine).toBe(1);
  });

  it('does not unlock a career biome until the challenge is settled', () => {
    const save = {
      ...defaultSave(),
      bestDistance: 80,
      career: {
        completed: ['intro-ridge', 'intro-distance', 'intro-clock'],
        medals: {},
        best: {},
        claimed: ['intro-ridge', 'intro-distance', 'intro-clock'],
      },
    };
    const started = selectChallenge(save, 'intro-dunes');
    expect(started.selectedBiome).toBe('desert');
    expect(started.unlockedBiomes).toEqual(['countryside']);
    const restored = sanitizeFreePlay(started);
    expect(restored.selectedBiome).toBe('countryside');
    expect(restored.selectedMode).toBe('adventure');
    expect(restored.selectedChallenge).toBeNull();
    expect(restored.unlockedBiomes).toEqual(['countryside']);
    const unlockedDesert = sanitizeFreePlay({
      ...started,
      unlockedBiomes: ['countryside', 'desert'],
    });
    expect(unlockedDesert.selectedBiome).toBe('desert');
    expect(unlockedDesert.selectedMode).toBe('adventure');
    expect(unlockedDesert.selectedChallenge).toBeNull();
  });
});

describe('fuel and pickups', () => {
  it('burns fuel faster under throttle and never goes negative', () => {
    const idle = createFuel(100);
    const gas = createFuel(100);
    consumeFuel(idle, 0, 1, 3, 0);
    consumeFuel(gas, 1, 1, 3, 8);
    expect(idle.fuel).toBe(100);
    expect(gas.fuel).toBeLessThan(idle.fuel);
    const coast = createFuel(100);
    consumeFuel(coast, 0, 1, 3, 6);
    expect(coast.fuel).toBeLessThan(100);
    expect(coast.fuel).toBeGreaterThan(gas.fuel);
    consumeFuel(gas, 1, 100, 3);
    expect(gas.fuel).toBe(0);
  });

  it('refills without exceeding capacity', () => {
    const fuel = createFuel(50);
    fuel.fuel = 40;
    expect(addFuel(fuel, 32)).toBe(10);
    expect(fuel.fuel).toBe(50);
  });

  it('ends a dry run only after stopping', () => {
    const fuel = createFuel(10);
    fuel.fuel = 0;
    expect(updateFuelDepletion(fuel, 8, 1)).toBe(false);
    expect(updateFuelDepletion(fuel, 0.1, 1)).toBe(true);
    // A vehicle that only rocks in a dip has arrived too. One that still rolls goes on.
    const rolling = createFuel(0);
    for (let i = 0; i < 8; i += 1) expect(updateFuelDepletion(rolling, 6, 1)).toBe(false);
    expect(updateFuelDepletion(rolling, 2.5, 1)).toBe(true);
  });

  it('prevents duplicate pickup collection', () => {
    const pickups = pickupsForChunk(2, 11);
    expect(pickups.length).toBeGreaterThan(0);
    const first = pickups[0]!;
    const collected = new Set<string>();
    const a = collectNearby(pickups, first.x, first.y, collected);
    const b = collectNearby(pickups, first.x, first.y, collected);
    expect(a.coins + a.fuel).toBeGreaterThan(0);
    expect(b.coins + b.fuel).toBe(0);
  });
});

describe('run rules', () => {
  it('counts a completed landed flip', () => {
    const run = createRun('r1', 1, 100);
    updateRunProgress(run, 10, 8, 0, 1, 6, false, 0, 0.2, 3);
    updateRunProgress(run, 12, 9, Math.PI, 1, 6, false, 0, 0.2, 3);
    updateRunProgress(run, 14, 9, Math.PI * 2, 1, 6, false, 1, 0.2, 3);
    updateRunProgress(run, 16, 7, Math.PI * 2, 1, 4, true, 0, 0.05, 3);
    expect(run.flips).toBeGreaterThanOrEqual(1);
  });
});
