import type { RaceConfig, RaceDifficulty, SaveData } from '../../shared/types';
import { applyAchievementUnlocks, type AchievementContext } from '../progression/achievements';
import { raceRecordKey } from './config';
import type { RankedRacer } from './progress';

const DIFFICULTY_MUL: Record<RaceDifficulty, number> = {
  easy: 0.82,
  medium: 1,
  hard: 1.32,
};

export interface RaceStanding extends RankedRacer {
  place: number;
}

export function raceAward(config: RaceConfig, place: number, playerFinished: boolean, fieldSize: number): number {
  // A third more than the first V15 prizes: a won race has to beat another lap of a short solo course.
  const base = 80 + Math.floor(config.distance / 100) * 12;
  const difficulty = DIFFICULTY_MUL[config.difficulty];
  if (!playerFinished) return Math.max(8, Math.floor(base * difficulty * 0.22));
  // Second place out of two is last place, and pays like it.
  const placeMul = place === 1 ? 1.65 : place === fieldSize ? 0.64 : place === 2 ? 1.22 : place === 3 ? 0.92 : 0.64;
  const fieldMul = 0.88 + fieldSize * 0.04;
  return Math.max(12, Math.floor(base * difficulty * placeMul * fieldMul));
}

export function settleRace(
  save: SaveData,
  runId: string,
  award: number,
  config: RaceConfig,
  standing: RaceStanding[],
  playerTime: number | null,
  playerRevivals: number,
  extra: AchievementContext = {},
): SaveData {
  if (save.lastSettledRunId === runId) return save;
  const player = standing.find((row) => row.isPlayer);
  const place = player?.place ?? standing.length;
  const won = Boolean(player?.finished && place === 1);
  const key = raceRecordKey(config);
  const previous = save.raceStats.bestTimes[key] ?? null;
  const bestTimes = { ...save.raceStats.bestTimes };
  if (player?.finished && playerTime != null && playerTime > 0) {
    bestTimes[key] = previous == null ? playerTime : Math.min(previous, playerTime);
  }
  const paid = Math.max(0, Math.floor(award));
  const next: SaveData = {
    ...save,
    currency: save.currency + paid,
    lastSettledRunId: runId,
    stats: { ...save.stats, totalRuns: save.stats.totalRuns + 1 },
    raceConfig: config,
    raceStats: {
      races: save.raceStats.races + 1,
      wins: save.raceStats.wins + (won ? 1 : 0),
      podiums: save.raceStats.podiums + (player?.finished && place <= 3 ? 1 : 0),
      losses: save.raceStats.losses + (won ? 0 : 1),
      lastPlace: place,
      lastRevivals: playerRevivals,
      bestTimes,
    },
  };
  return applyAchievementUnlocks(next, {
    distance: player?.progress ?? 0,
    biome: config.biome,
    vehicleId: config.vehicleId,
    mode: 'race',
    finished: Boolean(player?.finished),
    racePlace: place,
    raceWon: won,
    raceDifficulty: config.difficulty,
    raceDistance: config.distance,
    revivals: playerRevivals,
    flips: extra.flips,
    cleanLandings: extra.cleanLandings,
    stuntChains: extra.stuntChains,
    coinsCollected: extra.coinsCollected,
    fuelLeft: extra.fuelLeft,
    flowPeak: extra.flowPeak,
    airtime: extra.airtime,
    weather: extra.weather,
    weatherEffect: extra.weatherEffect,
  }).save;
}
