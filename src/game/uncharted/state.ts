import type { BiomeId, ModeId, SaveData, VehicleId } from '../../shared/types';
import type { WeatherId } from '../terrain/weather';

export type GravityPreset = 'standard' | 'light' | 'heavy';
export type LabWeather = 'seeded' | WeatherId;
export type RouteChoice = 'safe' | 'risky' | 'explore';

export interface LabConfig {
  id: string;
  name: string;
  biome: BiomeId;
  mode: ModeId;
  seed: number;
  distance: number;
  weather: LabWeather;
  gravity: GravityPreset;
  hazards: boolean;
  powerUps: boolean;
}

export interface LabRecord {
  bestDistance: number;
  bestTime: number | null;
}

export interface UnchartedState {
  contracts: string[];
  mastery: string[];
  rewards: string[];
  lab: LabConfig[];
  selectedLabId: string | null;
  labRecords: Record<string, LabRecord>;
}

export const LAB_CONFIG_CAP = 8;
export const CONTRACT_CLEAR_CAP = 32;
export const MASTERY_CLEAR_CAP = 48;
export const REWARD_CAP = 24;
export const LAB_RECORD_CAP = 24;

export function defaultUncharted(): UnchartedState {
  return {
    contracts: [],
    mastery: [],
    rewards: [],
    lab: [],
    selectedLabId: null,
    labRecords: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asIds(value: unknown, cap: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 48).filter((id, index, arr) => arr.indexOf(id) === index).slice(-cap);
}

export function parseUncharted(raw: unknown, unlockedBiomes: BiomeId[], parseLab: (value: unknown, unlocked: BiomeId[]) => LabConfig[]): UnchartedState {
  const fallback = defaultUncharted();
  if (!isRecord(raw)) return fallback;
  const lab = parseLab(raw.lab, unlockedBiomes);
  const labRecords: Record<string, LabRecord> = {};
  if (isRecord(raw.labRecords)) {
    for (const [key, value] of Object.entries(raw.labRecords).slice(-LAB_RECORD_CAP)) {
      if (!isRecord(value)) continue;
      const bestDistance = typeof value.bestDistance === 'number' && Number.isFinite(value.bestDistance) ? Math.max(0, value.bestDistance) : 0;
      const bestTime = typeof value.bestTime === 'number' && Number.isFinite(value.bestTime) && value.bestTime > 0 ? value.bestTime : null;
      labRecords[key.slice(0, 80)] = { bestDistance, bestTime };
    }
  }
  const selectedLabId = typeof raw.selectedLabId === 'string' && lab.some((item) => item.id === raw.selectedLabId) ? raw.selectedLabId : null;
  return {
    contracts: asIds(raw.contracts, CONTRACT_CLEAR_CAP),
    mastery: asIds(raw.mastery, MASTERY_CLEAR_CAP),
    rewards: asIds(raw.rewards, REWARD_CAP),
    lab,
    selectedLabId,
    labRecords,
  };
}

export function unchartedOf(save: SaveData): UnchartedState {
  return save.uncharted ?? defaultUncharted();
}
