import {
  AIRTIME_BONUS_PER_SEC,
  CLEAN_LANDING_BONUS,
  COIN_VALUE,
  DISTANCE_COIN_RATE,
  FLIP_BONUS,
  PAINTS,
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
  PaintId,
  SaveData,
  UpgradeId,
  VehicleId,
  WheelStyleId,
} from '../../shared/types';
import { BIOMES, recordKey } from '../terrain/biomes';
import { betterMedal } from '../modes/modes';
import { unlockAchievements } from '../progression/achievements';
import { defaultRecord } from '../../storage/schema';

export interface ScoreInput {
  distance: number;
  coinsCollected: number;
  airtime: number;
  flips: number;
  cleanLandings?: number;
  stuntChains?: number;
}

export interface ScoreBreakdown {
  coinsCollected: number;
  distanceBonus: number;
  airtimeBonus: number;
  flipBonus: number;
  landingBonus: number;
  stuntBonus: number;
  totalAward: number;
}

export function scoreRun(input: ScoreInput): ScoreBreakdown {
  const coinsCollected = Math.max(0, Math.floor(input.coinsCollected)) * COIN_VALUE;
  const distanceBonus = Math.max(0, Math.floor(input.distance * DISTANCE_COIN_RATE));
  const airtimeBonus = Math.max(0, Math.floor(input.airtime * AIRTIME_BONUS_PER_SEC));
  const flipBonus = Math.max(0, Math.floor(input.flips)) * FLIP_BONUS;
  const landingBonus = Math.max(0, Math.floor(input.cleanLandings ?? 0)) * CLEAN_LANDING_BONUS;
  const stuntBonus = Math.min(STUNT_CHAIN_CAP, Math.max(0, Math.floor(input.stuntChains ?? 0))) * STUNT_CHAIN_BONUS;
  return {
    coinsCollected,
    distanceBonus,
    airtimeBonus,
    flipBonus,
    landingBonus,
    stuntBonus,
    totalAward: coinsCollected + distanceBonus + airtimeBonus + flipBonus + landingBonus + stuntBonus,
  };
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
  cleanLandings: number;
  flips: number;
  finished: boolean;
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
  const key = recordKey(biome, mode);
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

  const bestDistance = Math.max(save.bestDistance, distance);
  const unlockedBiomes = [...save.unlockedBiomes];
  for (const id of Object.keys(BIOMES) as BiomeId[]) {
    if (bestDistance >= BIOMES[id].unlockDistance && !unlockedBiomes.includes(id)) unlockedBiomes.push(id);
  }

  const candidates = ['first-ride'];
  if (distance >= 100) candidates.push('century');
  if ((extra?.cleanLandings ?? 0) > 0) candidates.push('clean-landing');
  if ((extra?.flips ?? 0) > 0) candidates.push('flip-master');
  if (biome === 'countryside' && distance >= 250) candidates.push('trail-regular');
  if (biome === 'desert' || unlockedBiomes.includes('desert')) candidates.push('dune-crosser');
  if (biome === 'snow' || unlockedBiomes.includes('snow')) candidates.push('snow-line');
  if (save.unlockedVehicles.length >= 3) candidates.push('vehicle-mastery');
  const achievements = unlockAchievements(save.achievements, candidates);

  return {
    ...save,
    currency: save.currency + Math.max(0, Math.floor(award)),
    bestDistance,
    lastSettledRunId: runId,
    unlockedBiomes,
    achievements: achievements.next,
    records: {
      ...save.records,
      [key]: {
        bestDistance: Math.max(previous.bestDistance, distance),
        bestTime,
        medal: betterMedal(previous.medal, medal),
      },
    },
  };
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
  const achievements = unlockAchievements(save.achievements, ['garage-hand']);
  return {
    ...save,
    currency: save.currency - cost,
    upgrades: { ...save.upgrades, [id]: level + 1 },
    achievements: achievements.next,
  };
}

export function canUnlockVehicle(save: SaveData, id: VehicleId): boolean {
  if (save.unlockedVehicles.includes(id)) return false;
  return save.currency >= VEHICLES[id].unlockCost;
}

export function unlockVehicle(save: SaveData, id: VehicleId): SaveData {
  if (!canUnlockVehicle(save, id)) return save;
  const unlockedVehicles = [...save.unlockedVehicles, id];
  const achievements = unlockAchievements(
    save.achievements,
    unlockedVehicles.length >= 3 ? ['vehicle-mastery'] : [],
  );
  return {
    ...save,
    currency: save.currency - VEHICLES[id].unlockCost,
    unlockedVehicles,
    selectedVehicle: id,
    achievements: achievements.next,
  };
}

export function selectVehicle(save: SaveData, id: VehicleId): SaveData {
  if (!save.unlockedVehicles.includes(id)) return save;
  return { ...save, selectedVehicle: id };
}

export function selectBiome(save: SaveData, id: BiomeId): SaveData {
  if (!save.unlockedBiomes.includes(id)) return save;
  return { ...save, selectedBiome: id };
}

export function selectMode(save: SaveData, id: ModeId): SaveData {
  return { ...save, selectedMode: id };
}

export function canBuyPaint(save: SaveData, id: PaintId): boolean {
  if (save.cosmetics.unlockedPaints.includes(id)) return false;
  return save.currency >= PAINTS[id].cost;
}

export function buyPaint(save: SaveData, id: PaintId): SaveData {
  if (save.cosmetics.unlockedPaints.includes(id)) {
    return { ...save, cosmetics: { ...save.cosmetics, paint: id } };
  }
  if (!canBuyPaint(save, id)) return save;
  return {
    ...save,
    currency: save.currency - PAINTS[id].cost,
    cosmetics: {
      ...save.cosmetics,
      paint: id,
      unlockedPaints: [...save.cosmetics.unlockedPaints, id],
    },
  };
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
  return {
    ...save,
    currency: save.currency - WHEEL_STYLES[id].cost,
    cosmetics: {
      ...save.cosmetics,
      wheels: id,
      unlockedWheels: [...save.cosmetics.unlockedWheels, id],
    },
  };
}
