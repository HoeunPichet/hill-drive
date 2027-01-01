import type { BiomeId, ModeId, RaceDifficulty, SaveData, VehicleId } from '../../shared/types';
import { hash2 } from '../terrain/rng';
import { localDateKey, shiftDateKey } from '../progression/rotation';
import type { FestivalLength } from './state';

export interface FestivalActivity {
  id: string;
  title: string;
  blurb: string;
  length: FestivalLength;
  mode: ModeId;
  biome: BiomeId;
  vehicleId: VehicleId;
  raceDistance?: number;
  raceDifficulty?: RaceDifficulty;
  rewardHint: string;
}

const LENGTH_COPY: Record<FestivalLength, string> = {
  short: 'About two minutes',
  medium: 'A focused ridge run',
  long: 'A full race session',
};

export function festivalDateKey(save: SaveData, today = localDateKey()): string {
  return save.joy.festivalReplayDate && /^\d{4}-\d{2}-\d{2}$/.test(save.joy.festivalReplayDate) ? save.joy.festivalReplayDate : today;
}

export function festivalBoard(save: SaveData, dateKey = festivalDateKey(save)): FestivalActivity[] {
  const unlocked = save.unlockedBiomes;
  const vehicleId = save.unlockedVehicles.includes(save.selectedVehicle) ? save.selectedVehicle : save.unlockedVehicles[0]!;
  const pick = (salt: number, fallback: BiomeId): BiomeId => {
    const pool = unlocked.length ? unlocked : [fallback];
    return pool[Math.floor(hash2(hashDate(dateKey), salt) * pool.length)] ?? fallback;
  };
  return [
    {
      id: `${dateKey}-short`,
      title: 'Gate dash',
      blurb: `${LENGTH_COPY.short}. Reach the Hill Challenge gate.`,
      length: 'short',
      mode: 'challenge',
      biome: pick(11, 'countryside'),
      vehicleId,
      rewardHint: 'Finish to keep the festival paint in reach.',
    },
    {
      id: `${dateKey}-medium`,
      title: 'Clocked ridge',
      blurb: `${LENGTH_COPY.medium}. A Time Trial with a clear finish.`,
      length: 'medium',
      mode: 'time-trial',
      biome: pick(23, 'countryside'),
      vehicleId,
      rewardHint: 'A clean finish counts. Pause does not.',
    },
    {
      id: `${dateKey}-long`,
      title: 'Rival heat',
      blurb: `${LENGTH_COPY.long}. A 1,000 m Bot Race with revival on.`,
      length: 'long',
      mode: 'race',
      biome: pick(37, 'countryside'),
      vehicleId,
      raceDistance: 1000,
      raceDifficulty: 'medium',
      rewardHint: 'Beat the field or rematch immediately.',
    },
    {
      id: `${dateKey}-adventure`,
      title: 'Open encounter',
      blurb: 'Endless Adventure with warned encounters and recovery sections.',
      length: 'medium',
      mode: 'adventure',
      biome: pick(41, 'countryside'),
      vehicleId,
      rewardHint: 'Drive for moments, not a forced streak.',
    },
  ];
}

export function previousFestivalDates(today = localDateKey(), days = 6): string[] {
  return Array.from({ length: days }, (_, index) => shiftDateKey(today, -(index + 1)));
}

export function festivalCleared(save: SaveData, activityId: string): boolean {
  return save.joy.festivalClears.some((item) => item.activityId === activityId);
}

export function markFestivalClear(save: SaveData, activityId: string, dateKey: string): SaveData {
  if (festivalCleared(save, activityId)) return save;
  return {
    ...save,
    joy: {
      ...save.joy,
      festivalClears: [...save.joy.festivalClears, { activityId, dateKey }].slice(-48),
    },
  };
}

export function festivalComplete(save: SaveData, dateKey: string): boolean {
  return festivalBoard(save, dateKey).every((activity) => festivalCleared(save, activity.id));
}

function hashDate(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
