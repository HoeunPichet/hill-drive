import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, UPGRADE_BASE_COST, UPGRADE_MAX_LEVEL, VEHICLES, upgradeCost } from '../../src/shared/config';
import type { BiomeId, ModeId, RaceDifficulty, UpgradeId } from '../../src/shared/types';
import { courseSeed } from '../../src/game/core/Game';
import { canBuyUpgrade, repeatPay, settleRun, unlockVehicle } from '../../src/game/gameplay/economy';
import { raceAward } from '../../src/game/race/rewards';
import { recordKey } from '../../src/game/terrain/biomes';
import { CAREER_CHALLENGES } from '../../src/game/progression/career';
import { medalTimes } from '../../src/game/modes/modes';
import { defaultSave } from '../../src/storage/schema';
import { careful, driveSolo, gasOnly, skilled, type SoloDriver } from './drive-sim';

/** Menus, results, and the countdown between two runs. */
const BREAK_SECONDS = 30;
const first = Object.values(VEHICLES).filter((item) => item.unlockCost > 0).sort((a, b) => a.unlockCost - b.unlockCost)[0]!;

/**
 * A new save that plays the first career courses, and then a race and the two timed modes in turn until the first vehicle
 * is paid for. Without races it is the slowest way through the game: the same two courses over and over.
 */
function minutesToFirstVehicle(driver: SoloDriver, upgrades: UpgradeId[], race: { difficulty: RaceDifficulty; place: number } | null): { minutes: number; runs: number } {
  let save = defaultSave();
  let seconds = 0;
  let runs = 0;
  const paid = new Map<string, { time: number; award: number; finished: boolean; distance: number }>();
  const play = (mode: ModeId, biome: BiomeId, seed: number, finish: number | null | undefined, challengeId: string | null) => {
    const key = `${mode}:${biome}:${seed}`;
    const run = paid.get(key) ?? (() => {
      const r = driveSolo({ seed, biome, mode, vehicle: 'ridge-runner', driver, finish, fixedCourse: challengeId != null, maxSeconds: 60 });
      const made = { time: r.time, award: r.score.totalAward, finished: r.reason === 'finish', distance: r.distance };
      paid.set(key, made);
      return made;
    })();
    runs += 1;
    seconds += run.time + BREAK_SECONDS;
    const scope = challengeId ? seed : null;
    const previous = save.records[recordKey(biome, mode, 'ridge-runner', scope)];
    const improved = run.finished && (previous?.bestTime == null || run.time < previous.bestTime - 0.001);
    const pay = repeatPay(run.award, { previous, fixedCourse: true, improved, failedJob: false });
    save = settleRun(save, `run-${runs}`, pay.award, run.distance, { mode, biome, finished: run.finished, elapsed: run.time, challengeId, courseSeed: scope, vehicleId: 'ridge-runner' });
  };
  for (const item of CAREER_CHALLENGES.slice(0, 3)) play(item.mode, item.biome, item.seed, item.finishDistance, item.id);
  const wanted = [...upgrades];
  for (let i = 0; i < 80; i += 1) {
    if (wanted[0] && canBuyUpgrade(save, wanted[0])) save = { ...save, currency: save.currency - upgradeCost(wanted.shift()!, 0) };
    if (unlockVehicle(save, first.id).unlockedVehicles.includes(first.id)) break;
    if (race && i % 3 === 0) {
      runs += 1;
      seconds += 78 + BREAK_SECONDS;
      const config = { difficulty: race.difficulty, distance: 1000, opponents: 3, biome: 'countryside' as const, vehicleId: 'ridge-runner' as const };
      save = { ...save, currency: save.currency + raceAward(config, race.place, true, 4) };
      continue;
    }
    const mode: ModeId = i % 2 ? 'time-trial' : 'challenge';
    play(mode, 'countryside', courseSeed(DEFAULT_SEED, 'countryside', mode), undefined, null);
  }
  return { minutes: seconds / 60, runs };
}

describe('V15 economy', () => {
  beforeAll(() => RAPIER.init());

  it('lets a new player buy the first vehicle after about a quarter of an hour, and sooner with skill', () => {
    const casual = minutesToFirstVehicle(gasOnly, ['engine', 'grip'], { difficulty: 'easy', place: 2 });
    const good = minutesToFirstVehicle(skilled(), ['engine', 'grip'], { difficulty: 'medium', place: 1 });
    const soloOnly = minutesToFirstVehicle(gasOnly, ['engine', 'grip'], null);
    if (process.env.SHOW) console.log(JSON.stringify({ casual, good, soloOnly }));
    expect(casual.minutes, JSON.stringify(casual)).toBeGreaterThan(9);
    expect(casual.minutes, JSON.stringify(casual)).toBeLessThan(25);
    expect(good.minutes, JSON.stringify({ casual, good })).toBeLessThan(casual.minutes);
    // Never racing is slower, and still no grind.
    expect(soloOnly.minutes, JSON.stringify(soloOnly)).toBeLessThan(40);
  }, 60_000);

  it('keeps the first upgrade within a few runs', () => {
    const cheapest = Math.min(...(Object.keys(UPGRADE_BASE_COST) as UpgradeId[]).map((id) => upgradeCost(id, 0)));
    const run = driveSolo({ seed: courseSeed(DEFAULT_SEED, 'countryside', 'challenge'), biome: 'countryside', mode: 'challenge', vehicle: 'ridge-runner', driver: careful() });
    expect(run.score.totalAward * 3).toBeGreaterThan(cheapest);
    expect(run.score.totalAward * 8).toBeLessThan(first.unlockCost);
    expect(upgradeCost('engine', UPGRADE_MAX_LEVEL - 1)).toBeLessThan(first.unlockCost);
  });

  it('pays clean driving more than holding the throttle', () => {
    let gas = 0;
    let good = 0;
    for (const biome of ['countryside', 'jungle', 'volcanic'] as const) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'time-trial');
      gas += driveSolo({ seed, biome, mode: 'time-trial', vehicle: 'ridge-runner', driver: gasOnly }).score.totalAward;
      good += driveSolo({ seed, biome, mode: 'time-trial', vehicle: 'ridge-runner', driver: skilled() }).score.totalAward;
    }
    expect(good).toBeGreaterThan(gas * 1.15);
  });

  it('keeps every balance, unlock, and purchase of an older save', () => {
    const save = { ...defaultSave(), currency: 5230, unlockedVehicles: ['ridge-runner' as const, 'rally-car' as const] };
    const after = settleRun(save, 'older-save', 0, 10, { mode: 'adventure', biome: 'countryside' });
    expect(after.currency).toBeGreaterThanOrEqual(5230);
    expect(after.unlockedVehicles).toEqual(save.unlockedVehicles);
  });

  it('asks for more than a held throttle to earn gold', () => {
    let golds = 0;
    for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as const) {
      const run = driveSolo({ seed: courseSeed(DEFAULT_SEED, biome, 'time-trial'), biome, mode: 'time-trial', vehicle: 'ridge-runner', driver: gasOnly });
      if (run.reason === 'finish' && run.time <= medalTimes('time-trial', biome, 'ridge-runner')!.gold) golds += 1;
    }
    expect(golds).toBeLessThanOrEqual(1);
  });
});
