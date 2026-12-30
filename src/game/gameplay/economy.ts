import {
  AIRTIME_BONUS_PER_SEC,
  COIN_VALUE,
  DISTANCE_COIN_RATE,
  FLIP_BONUS,
  UPGRADE_MAX_LEVEL,
  VEHICLES,
  upgradeCost,
} from '../../shared/config';
import type { SaveData, UpgradeId, VehicleId } from '../../shared/types';

export interface ScoreInput {
  distance: number;
  coinsCollected: number;
  airtime: number;
  flips: number;
}

export interface ScoreBreakdown {
  coinsCollected: number;
  distanceBonus: number;
  airtimeBonus: number;
  flipBonus: number;
  totalAward: number;
}

export function scoreRun(input: ScoreInput): ScoreBreakdown {
  const coinsCollected = Math.max(0, Math.floor(input.coinsCollected)) * COIN_VALUE;
  const distanceBonus = Math.max(0, Math.floor(input.distance * DISTANCE_COIN_RATE));
  const airtimeBonus = Math.max(0, Math.floor(input.airtime * AIRTIME_BONUS_PER_SEC));
  const flipBonus = Math.max(0, Math.floor(input.flips)) * FLIP_BONUS;
  return {
    coinsCollected,
    distanceBonus,
    airtimeBonus,
    flipBonus,
    totalAward: coinsCollected + distanceBonus + airtimeBonus + flipBonus,
  };
}

export function settleRun(save: SaveData, runId: string, award: number, distance: number): SaveData {
  if (save.lastSettledRunId === runId) return save;
  const bestDistance = Math.max(save.bestDistance, distance);
  return {
    ...save,
    currency: save.currency + Math.max(0, Math.floor(award)),
    bestDistance,
    lastSettledRunId: runId,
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
  return {
    ...save,
    currency: save.currency - cost,
    upgrades: { ...save.upgrades, [id]: level + 1 },
  };
}

export function canUnlockVehicle(save: SaveData, id: VehicleId): boolean {
  if (save.unlockedVehicles.includes(id)) return false;
  return save.currency >= VEHICLES[id].unlockCost;
}

export function unlockVehicle(save: SaveData, id: VehicleId): SaveData {
  if (!canUnlockVehicle(save, id)) return save;
  return {
    ...save,
    currency: save.currency - VEHICLES[id].unlockCost,
    unlockedVehicles: [...save.unlockedVehicles, id],
    selectedVehicle: id,
  };
}

export function selectVehicle(save: SaveData, id: VehicleId): SaveData {
  if (!save.unlockedVehicles.includes(id)) return save;
  return { ...save, selectedVehicle: id };
}
