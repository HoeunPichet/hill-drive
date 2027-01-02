import {
  AIRTIME_BONUS_PER_SEC,
  CLEAN_LANDING_BONUS,
  COIN_VALUE,
  DISTANCE_COIN_RATE,
  FLIP_BONUS,
  PAINTS,
  PERFECT_LANDING_BONUS,
  ROTATION_CLAIM_CAP,
  ROTATION_REWARD,
  STARTER_BIOME,
  STARTER_MODE,
  WEEKLY_CLAIM_CAP,
  WEEKLY_REWARD,
  STUNT_CHAIN_BONUS,
  STUNT_CHAIN_CAP,
  UPGRADE_MAX_LEVEL,
  VEHICLES,
  WHEEL_STYLES,
  upgradeCost,
} from '../../shared/config';
import type {
  BiomeId,
  Medal,
  ModeId,
  ModeRecord,
  PaintId,
  SaveData,
  TuningPreset,
  UpgradeId,
  VehicleId,
  WheelStyleId,
} from '../../shared/types';
import { BIOMES, recordKey } from '../terrain/biomes';
import { betterMedal } from '../modes/modes';
import { applyAchievementUnlocks } from '../progression/achievements';
import { challengeById, evaluateChallenge } from '../progression/career';
import { isDateKey, isWeekKey, rotationChallenge, weeklyChallenge } from '../progression/rotation';
import { ENCOUNTER_COIN_CAP } from '../joy/goals';
import { defaultRecord } from '../../storage/schema';

export interface ScoreInput {
  distance: number;
  coinsCollected: number;
  airtime: number;
  flips: number;
  cleanLandings?: number;
  /** Share of the clean landings that also earned a push. */
  perfectLandings?: number;
  stuntChains?: number;
  flowBonus?: number;
  /** Coins from cleared trail goals. */
  goalCoins?: number;
}

export interface ScoreBreakdown {
  coinsCollected: number;
  distanceBonus: number;
  airtimeBonus: number;
  flipBonus: number;
  landingBonus: number;
  stuntBonus: number;
  flowBonus: number;
  goalBonus: number;
  totalAward: number;
}

export function scoreRun(input: ScoreInput): ScoreBreakdown {
  const coinsCollected = Math.max(0, Math.floor(input.coinsCollected)) * COIN_VALUE;
  const distanceBonus = Math.max(0, Math.floor(input.distance * DISTANCE_COIN_RATE));
  const airtimeBonus = Math.max(0, Math.floor(input.airtime * AIRTIME_BONUS_PER_SEC));
  const flipBonus = Math.max(0, Math.floor(input.flips)) * FLIP_BONUS;
  const landingBonus = Math.max(0, Math.floor(input.cleanLandings ?? 0)) * CLEAN_LANDING_BONUS + Math.max(0, Math.floor(input.perfectLandings ?? 0)) * PERFECT_LANDING_BONUS;
  const stuntBonus = Math.min(STUNT_CHAIN_CAP, Math.max(0, Math.floor(input.stuntChains ?? 0))) * STUNT_CHAIN_BONUS;
  const flowBonus = Math.max(0, Math.min(36, Math.floor(input.flowBonus ?? 0)));
  const goalBonus = Math.max(0, Math.min(ENCOUNTER_COIN_CAP, Math.floor(input.goalCoins ?? 0)));
  return {
    coinsCollected,
    distanceBonus,
    airtimeBonus,
    flipBonus,
    landingBonus,
    stuntBonus,
    flowBonus,
    goalBonus,
    totalAward: goalBonus + coinsCollected + distanceBonus + airtimeBonus + flipBonus + landingBonus + stuntBonus + flowBonus,
  };
}

/** Share of the run pay for another go at a course this vehicle has already driven, unless the run sets a new best. */
export const REPEAT_SHARE = 0.5;
/** Share for another failed try at a job. It stays well under the repeat share, so finishing always pays more than failing. */
export const FAILED_SHARE = 0.25;

/**
 * Run pay after the repeat rule. A fixed course pays in full the first time and whenever it is driven better, so learning
 * it is worth more than repeating it. Endless Adventure on the open ridge is new ground and always pays in full.
 */
export function repeatPay(
  earned: number,
  run: { previous: ModeRecord | null | undefined; fixedCourse: boolean; improved: boolean; failedJob: boolean },
): { award: number; cut: number } {
  const full = Math.max(0, Math.floor(earned));
  const before = Boolean(run.previous && run.previous.bestDistance > 0);
  if (!run.fixedCourse || !before || (run.improved && !run.failedJob)) return { award: full, cut: 0 };
  const award = Math.floor(full * (run.failedJob ? FAILED_SHARE : REPEAT_SHARE));
  return { award, cut: full - award };
}

export interface SettleInput {
  runId: string;
  award: number;
  distance: number;
  elapsed: number;
  biome: BiomeId;
  mode: ModeId;
  medal: Medal;
  vehicleId: VehicleId;
  courseSeed?: number | null;
  cleanLandings: number;
  flips: number;
  finished: boolean;
  fuelLeft: number;
  challengeId: string | null;
  practice: boolean;
  rotationDate: string | null;
  weeklyKey: string | null;
  stuntChains: number;
  coinsCollected: number;
  flowPeak: number;
  airtime?: number;
  weather?: string;
  weatherEffect?: string;
  isolated?: boolean;
  hardLandings?: number;
  /** Gold time of this vehicle on a timed Career course. */
  careerGold?: number;
}

/**
 * Records count the same feats in every mode that is not practice or the Lab: a flip in the Stunt Arena is a flip, and a
 * clean landing in a race is a clean landing.
 */
export function noteRunBests(
  save: SaveData,
  run: { flips: number; cleanLandings: number; stuntChains: number; flowPeak: number; coinsCollected: number },
): SaveData {
  const { stats } = save;
  return {
    ...save,
    stats: {
      ...stats,
      bestFlips: Math.max(stats.bestFlips, run.flips),
      bestCleanLandings: Math.max(stats.bestCleanLandings, run.cleanLandings),
      bestStuntChains: Math.max(stats.bestStuntChains, run.stuntChains),
      bestFlow: Math.max(stats.bestFlow, run.flowPeak),
      bestCoins: Math.max(stats.bestCoins, run.coinsCollected),
    },
  };
}

export function settleRun(
  save: SaveData,
  runId: string,
  award: number,
  distance: number,
  extra?: Partial<SettleInput>,
): SaveData {
  if (save.lastSettledRunId === runId) return save;
  const biome = extra?.biome ?? save.selectedBiome;
  const mode = extra?.mode ?? save.selectedMode;
  const practice = extra?.practice ?? mode === 'practice';
  const isolated = Boolean(extra?.isolated);
  const vehicleId = extra?.vehicleId ?? save.selectedVehicle;
  const key = recordKey(biome, mode, vehicleId, extra?.courseSeed);
  const previous = save.records[key] ?? defaultRecord();
  const elapsed = extra?.elapsed ?? 0;
  const medal = extra?.medal ?? 'none';
  const finished = extra?.finished ?? false;
  const bestTime =
    finished && elapsed > 0
      ? previous.bestTime == null
        ? elapsed
        : Math.min(previous.bestTime, elapsed)
      : previous.bestTime;

  const bestDistance = practice || isolated ? save.bestDistance : Math.max(save.bestDistance, distance);
  const unlockedBiomes = [...save.unlockedBiomes];
  for (const id of Object.keys(BIOMES) as BiomeId[]) {
    if (bestDistance >= BIOMES[id].unlockDistance && !unlockedBiomes.includes(id)) unlockedBiomes.push(id);
  }

  const rotationDate = extra?.rotationDate ?? save.selectedRotationDate;
  const weeklyKey = extra?.weeklyKey ?? save.selectedWeeklyKey;
  const rotationRun = Boolean(rotationDate && isDateKey(rotationDate));
  const weeklyRun = Boolean(weeklyKey && isWeekKey(weeklyKey));
  const challenge = challengeById(extra?.challengeId ?? save.selectedChallenge);
  let career = save.career;
  let careerBonus = 0;
  let rotationClaimed = [...save.rotationClaimed];
  let rotationBonus = 0;
  if (!practice && challenge && !rotationRun && !weeklyRun) {
    const outcome = evaluateChallenge(challenge, {
      gold: extra?.careerGold,
      hardLandings: extra?.hardLandings,
      finished,
      distance,
      elapsed,
      cleanLandings: extra?.cleanLandings ?? 0,
      fuelLeft: extra?.fuelLeft ?? 0,
    });
    const prevBest = career.best[challenge.id] ?? { distance: 0, time: null };
    career = {
      ...career,
      best: {
        ...career.best,
        [challenge.id]: {
          distance: Math.max(prevBest.distance, distance),
          time: finished ? (prevBest.time == null ? elapsed : Math.min(prevBest.time, elapsed)) : prevBest.time,
        },
      },
      medals: {
        ...career.medals,
        [challenge.id]: betterMedal(career.medals[challenge.id] ?? 'none', outcome.medal),
      },
    };
    if (outcome.complete && !career.completed.includes(challenge.id)) {
      career = { ...career, completed: [...career.completed, challenge.id] };
    }
    if (outcome.complete && !career.claimed.includes(challenge.id)) {
      careerBonus = challenge.reward;
      career = { ...career, claimed: [...career.claimed, challenge.id] };
    }
    if (outcome.complete && !unlockedBiomes.includes(challenge.biome)) unlockedBiomes.push(challenge.biome);
    const nextBiome = challenge.id === 'intro-dunes' ? 'snow' : challenge.id === 'mid-snow' ? 'jungle' : challenge.id === 'mid-desert-time' ? 'volcanic' : null;
    if (outcome.complete && nextBiome && !unlockedBiomes.includes(nextBiome)) unlockedBiomes.push(nextBiome);
  }

  let weeklyClaimed = [...save.weeklyClaimed];
  let weeklyBonus = 0;
  if (!practice && weeklyRun && challenge && weeklyKey) {
    const expected = weeklyChallenge(weeklyKey);
    const outcome = evaluateChallenge(challenge, {
      finished,
      distance,
      elapsed,
      cleanLandings: extra?.cleanLandings ?? 0,
      fuelLeft: extra?.fuelLeft ?? 0,
    });
    if (expected.id === challenge.id && outcome.complete && !weeklyClaimed.includes(weeklyKey)) {
      weeklyBonus = WEEKLY_REWARD;
      weeklyClaimed = [...weeklyClaimed, weeklyKey].slice(-WEEKLY_CLAIM_CAP);
    }
  }

  if (!practice && rotationRun && challenge && rotationDate) {
    const expected = rotationChallenge(rotationDate);
    const outcome = evaluateChallenge(challenge, {
      finished,
      distance,
      elapsed,
      cleanLandings: extra?.cleanLandings ?? 0,
      fuelLeft: extra?.fuelLeft ?? 0,
    });
    if (expected.id === challenge.id && outcome.complete && !rotationClaimed.includes(rotationDate)) {
      rotationBonus = ROTATION_REWARD;
      rotationClaimed = [...rotationClaimed, rotationDate].slice(-ROTATION_CLAIM_CAP);
    }
  }

  const mastery = { ...save.mastery };
  const stats = { ...save.stats };
  if (!practice && !isolated) {
    const current = mastery[vehicleId] ?? { runs: 0, finishes: 0, bestDistance: 0 };
    mastery[vehicleId] = {
      runs: current.runs + 1,
      finishes: current.finishes + (finished ? 1 : 0),
      bestDistance: Math.max(current.bestDistance, distance),
    };
    stats.totalRuns += 1;
    stats.bestFlips = Math.max(stats.bestFlips, extra?.flips ?? 0);
    stats.bestCleanLandings = Math.max(stats.bestCleanLandings, extra?.cleanLandings ?? 0);
    stats.bestStuntChains = Math.max(stats.bestStuntChains, extra?.stuntChains ?? 0);
    stats.bestFlow = Math.max(stats.bestFlow, extra?.flowPeak ?? 0);
    stats.bestCoins = Math.max(stats.bestCoins, extra?.coinsCollected ?? 0);
  }

  const paid = practice || isolated ? 0 : Math.max(0, Math.floor(award)) + careerBonus + rotationBonus + weeklyBonus;
  const nextSave: SaveData = {
    ...save,
    currency: save.currency + paid,
    bestDistance,
    lastSettledRunId: runId,
    unlockedBiomes,
    career,
    mastery,
    stats,
    rotationClaimed,
    weeklyClaimed,
    selectedRotationDate: rotationRun ? rotationDate : save.selectedRotationDate,
    selectedWeeklyKey: weeklyRun ? weeklyKey : save.selectedWeeklyKey,
    records: practice || isolated
      ? save.records
      : {
          ...save.records,
          [key]: {
            bestDistance: Math.max(previous.bestDistance, distance),
            bestTime,
            medal: betterMedal(previous.medal, medal),
          },
        },
  };
  return applyAchievementUnlocks(nextSave, {
    distance,
    biome,
    vehicleId,
    mode,
    flips: extra?.flips,
    cleanLandings: extra?.cleanLandings,
    stuntChains: extra?.stuntChains,
    finished,
    practice,
    coinsCollected: extra?.coinsCollected,
    fuelLeft: extra?.fuelLeft,
    elapsed,
    flowPeak: extra?.flowPeak,
    airtime: extra?.airtime,
    weather: extra?.weather,
    weatherEffect: extra?.weatherEffect,
  }).save;
}

export function canBuyUpgrade(save: SaveData, id: UpgradeId): boolean {
  const level = save.upgrades[id];
  if (level >= UPGRADE_MAX_LEVEL) return false;
  return save.currency >= upgradeCost(id, level);
}

export function buyUpgrade(save: SaveData, id: UpgradeId): SaveData {
  if (!canBuyUpgrade(save, id)) return save;
  const level = save.upgrades[id];
  const cost = upgradeCost(id, level);
  return applyAchievementUnlocks({
    ...save,
    currency: save.currency - cost,
    upgrades: { ...save.upgrades, [id]: level + 1 },
  }).save;
}

export function canUnlockVehicle(save: SaveData, id: VehicleId): boolean {
  if (save.unlockedVehicles.includes(id)) return false;
  return save.currency >= VEHICLES[id].unlockCost;
}

export function unlockVehicle(save: SaveData, id: VehicleId): SaveData {
  if (!canUnlockVehicle(save, id)) return save;
  const unlockedVehicles = [...save.unlockedVehicles, id];
  return applyAchievementUnlocks({
    ...save,
    currency: save.currency - VEHICLES[id].unlockCost,
    unlockedVehicles,
    selectedVehicle: id,
  }).save;
}

export function selectVehicle(save: SaveData, id: VehicleId): SaveData {
  if (!save.unlockedVehicles.includes(id)) return save;
  return { ...save, selectedVehicle: id };
}

export function clearEventSelection(save: SaveData): SaveData {
  return {
    ...save,
    selectedChallenge: null,
    selectedRotationDate: null,
    selectedWeeklyKey: null,
    selectedCustomId: null,
  };
}

export function sanitizeFreePlay(save: SaveData): SaveData {
  const fromEvent = Boolean(
    save.selectedChallenge || save.selectedRotationDate || save.selectedWeeklyKey || save.selectedCustomId,
  );
  const next = clearEventSelection(save);
  const selectedMode =
    fromEvent && next.selectedMode !== 'practice' ? STARTER_MODE : next.selectedMode === 'race' ? STARTER_MODE : next.selectedMode;
  if (next.unlockedBiomes.includes(next.selectedBiome)) return { ...next, selectedMode };
  return {
    ...next,
    selectedBiome: STARTER_BIOME,
    selectedMode: selectedMode === 'practice' ? 'practice' : STARTER_MODE,
  };
}

export function selectBiome(save: SaveData, id: BiomeId): SaveData {
  if (!save.unlockedBiomes.includes(id)) return save;
  return { ...save, selectedBiome: id, selectedChallenge: null, selectedRotationDate: null, selectedWeeklyKey: null };
}

export function selectMode(save: SaveData, id: ModeId): SaveData {
  if (id === 'race') return save;
  return {
    ...save,
    selectedMode: id,
    selectedChallenge: id === 'practice' ? null : save.selectedChallenge,
    selectedRotationDate: id === 'practice' ? null : save.selectedRotationDate,
    selectedWeeklyKey: id === 'practice' ? null : save.selectedWeeklyKey,
  };
}

export function selectChallenge(save: SaveData, id: string | null): SaveData {
  const challenge = challengeById(id);
  if (!challenge) return { ...save, selectedChallenge: null };
  return {
    ...save,
    selectedChallenge: challenge.id,
    selectedBiome: challenge.biome,
    selectedMode: challenge.mode,
    selectedRotationDate: null,
    selectedWeeklyKey: null,
    selectedCustomId: null,
  };
}

export function selectRotation(save: SaveData, dateKey: string): SaveData {
  if (!isDateKey(dateKey)) return save;
  const challenge = rotationChallenge(dateKey);
  return {
    ...save,
    selectedChallenge: challenge.id,
    selectedBiome: challenge.biome,
    selectedMode: challenge.mode,
    selectedRotationDate: dateKey,
    selectedWeeklyKey: null,
    selectedCustomId: null,
  };
}

export function selectWeekly(save: SaveData, weekKey: string): SaveData {
  if (!isWeekKey(weekKey)) return save;
  const challenge = weeklyChallenge(weekKey);
  return {
    ...save,
    selectedChallenge: challenge.id,
    selectedBiome: challenge.biome,
    selectedMode: challenge.mode,
    selectedRotationDate: null,
    selectedWeeklyKey: weekKey,
    selectedCustomId: null,
  };
}

export function selectTuning(save: SaveData, preset: TuningPreset): SaveData {
  return { ...save, tuningPreset: preset };
}

export function canBuyPaint(save: SaveData, id: PaintId): boolean {
  if (save.cosmetics.unlockedPaints.includes(id)) return false;
  if (PAINTS[id].cost <= 0) return false;
  return save.currency >= PAINTS[id].cost;
}

function wearPaint(save: SaveData, id: PaintId, vehicle: VehicleId): SaveData {
  return { ...save, cosmetics: { ...save.cosmetics, vehiclePaints: { ...save.cosmetics.vehiclePaints, [vehicle]: id } } };
}

/** Paint is unlocked once for the whole garage and worn by one vehicle. */
export function buyPaint(save: SaveData, id: PaintId, vehicle: VehicleId = save.selectedVehicle): SaveData {
  if (save.cosmetics.unlockedPaints.includes(id)) {
    return wearPaint(save, id, vehicle);
  }
  if (!canBuyPaint(save, id)) return save;
  const bought = {
    ...save,
    currency: save.currency - PAINTS[id].cost,
    cosmetics: { ...save.cosmetics, unlockedPaints: [...save.cosmetics.unlockedPaints, id] },
  };
  return applyAchievementUnlocks(wearPaint(bought, id, vehicle)).save;
}

export function canBuyWheels(save: SaveData, id: WheelStyleId): boolean {
  if (save.cosmetics.unlockedWheels.includes(id)) return false;
  return save.currency >= WHEEL_STYLES[id].cost;
}

export function buyWheels(save: SaveData, id: WheelStyleId): SaveData {
  if (save.cosmetics.unlockedWheels.includes(id)) {
    return { ...save, cosmetics: { ...save.cosmetics, wheels: id } };
  }
  if (!canBuyWheels(save, id)) return save;
  return applyAchievementUnlocks({
    ...save,
    currency: save.currency - WHEEL_STYLES[id].cost,
    cosmetics: {
      ...save.cosmetics,
      wheels: id,
      unlockedWheels: [...save.cosmetics.unlockedWheels, id],
    },
  }).save;
}
