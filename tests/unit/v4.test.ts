import { describe, expect, it } from 'vitest';
import { GENERATOR_VERSION } from '../../src/game/terrain/biomes';
import { WEEKLY_REWARD } from '../../src/shared/config';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import { evaluateChallenge, CAREER_CHALLENGES } from '../../src/game/progression/career';
import { localWeekKey, weeklyChallenge, isWeekKey } from '../../src/game/progression/rotation';
import { settleRun, selectWeekly } from '../../src/game/gameplay/economy';
import { createRun, updateRunProgress } from '../../src/game/gameplay/run';
import { advanceTutorial, createTutorialState } from '../../src/game/progression/tutorial';
import { ferryHeight, obstaclesForChunk } from '../../src/game/terrain/obstacles';
import { ghostKey, isCompatibleGhost, makeGhost } from '../../src/game/progression/ghosts';

describe('v4 progression, challenges, and obstacles', () => {
  it('migrates a version 3 save without losing career or daily claims', () => {
    const save = migrateSave({
      ...defaultSave(),
      version: 3,
      currency: 90,
      career: { completed: ['intro-ridge'], medals: { 'intro-ridge': 'gold' }, best: {}, claimed: ['intro-ridge'] },
      rotationClaimed: ['2026-12-30'],
    });
    expect(save.version).toBe(11);
    expect(save.currency).toBe(90);
    expect(save.career.completed).toContain('intro-ridge');
    expect(save.rotationClaimed).toContain('2026-12-30');
    expect(save.weeklyClaimed).toEqual([]);
    expect(save.stats.totalRuns).toBe(0);
  });

  it('awards weekly rewards once and ignores a second settlement', () => {
    const week = '2026-W01';
    const challenge = weeklyChallenge(week);
    const save = selectWeekly(defaultSave(), week);
    const once = settleRun(save, 'week-1', 10, challenge.finishDistance ?? 200, {
      biome: challenge.biome,
      mode: challenge.mode,
      elapsed: 12,
      medal: 'gold',
      finished: challenge.finishDistance != null,
      challengeId: challenge.id,
      fuelLeft: 40,
      cleanLandings: challenge.objective === 'landings' ? 4 : 0,
      practice: false,
      weeklyKey: week,
    });
    const twice = settleRun(once, 'week-2', 10, challenge.finishDistance ?? 200, {
      biome: challenge.biome,
      mode: challenge.mode,
      elapsed: 12,
      medal: 'gold',
      finished: challenge.finishDistance != null,
      challengeId: challenge.id,
      fuelLeft: 40,
      cleanLandings: 4,
      practice: false,
      weeklyKey: week,
    });
    expect(isWeekKey(localWeekKey(new Date(2026, 0, 1)))).toBe(true);
    expect(once.weeklyClaimed).toContain(week);
    expect(once.currency).toBe(10 + WEEKLY_REWARD);
    expect(twice.currency).toBe(once.currency + 10);
  });

  it('does not award bronze when a finish is slower than the bronze time', () => {
    const result = evaluateChallenge(CAREER_CHALLENGES[0]!, {
      finished: true,
      distance: 180,
      elapsed: 40,
      cleanLandings: 0,
      fuelLeft: 20,
    });
    expect(result.complete).toBe(true);
    expect(result.medal).toBe('none');
  });

  it('advances and can complete the tutorial lesson steps', () => {
    let state = createTutorialState();
    state = advanceTutorial(state, {
      distance: 12,
      speed: 10,
      throttle: 1,
      brake: 0,
      pitch: 0.1,
      grounded: true,
      fuelRatio: 1,
      coinsOrFuelPicked: false,
    });
    expect(state.step).toBe('brake');
    state = advanceTutorial(state, {
      distance: 16,
      speed: 8,
      throttle: 0,
      brake: 1,
      pitch: 0.1,
      grounded: true,
      fuelRatio: 1,
      coinsOrFuelPicked: false,
    });
    expect(state.step).toBe('balance');
  });

  it('places a deterministic ferry on the Soft Hands career seed', () => {
    const first = obstaclesForChunk(4, 231, 'countryside', 'adventure');
    const second = obstaclesForChunk(4, 231, 'countryside', 'adventure');
    expect(first).toHaveLength(1);
    expect(first[0]?.kind).toBe('ferry');
    expect(second[0]?.x).toBe(first[0]?.x);
    expect(obstaclesForChunk(2, 101, 'countryside', 'challenge').every((item) => item.kind !== 'ferry')).toBe(true);
    expect(obstaclesForChunk(5, 111, 'countryside', 'adventure')[0]?.kind).toBe('ferry');
    expect(Math.abs((first[0]?.endY ?? 0) - (first[0]?.startY ?? 1))).toBeLessThan(0.001);
    const ferry = first[0]!;
    expect(ferryHeight(ferry, 0)).toBeCloseTo(ferryHeight(ferry, 0));
    expect(Math.abs(ferryHeight(ferry, 0.4) - ferry.startY)).toBeLessThanOrEqual(ferry.rise + 0.001);
  });

  it('rejects jitter landings and duplicate stunt credit', () => {
    const run = createRun('stunt-1', 1, 100);
    updateRunProgress(run, 10, 4, 0, 1, 8, false, 0, 0.1, 1, 0, -2);
    updateRunProgress(run, 10.2, 3.2, 0.05, 1, 8, true, 0, 0.05, 1, 2, -1);
    expect(run.cleanLandings).toBe(0);
    expect(run.stuntChains).toBe(0);
  });

  it('rejects incompatible ghosts after the generator bump', () => {
    const ghost = makeGhost(
      { seed: 1, biome: 'countryside', mode: 'challenge', vehicleId: 'ridge-runner', tuning: 'balanced' },
      [
        { t: 0, x: 6, y: 2, pitch: 0 },
        { t: 1, x: 20, y: 2, pitch: 0 },
      ],
    );
    expect(isCompatibleGhost({ ...ghost, generatorVersion: 4 }, ghost)).toBe(false);
    expect(ghostKey('countryside', 'challenge', 'ridge-runner', 1)).toContain(`g${GENERATOR_VERSION}`);
  });
});
