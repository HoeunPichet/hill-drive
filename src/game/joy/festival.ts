import type { BiomeId, ModeId, RaceDifficulty, SaveData, VehicleId } from '../../shared/types';
import { hash2 } from '../terrain/rng';
import { localDateKey, shiftDateKey } from '../progression/rotation';
import type { FestivalLength } from './state';

export interface FestivalActivity {
  id: string;
  title: string;
  blurb: string;
  length: FestivalLength;
  /** Honest length for a first attempt. */
  time: string;
  mode: ModeId;
  biome: BiomeId;
  vehicleId: VehicleId;
  /** Starting point for the day's own course. The start flow moves on to the next seed that passes validation. */
  seed: number;
  raceDistance?: number;
  raceDifficulty?: RaceDifficulty;
  /** Encounter goals to clear in one Adventure run. */
  goals?: number;
  coins: number;
}

/** What a run must prove before it may clear an activity. */
export interface FestivalRun {
  mode: ModeId;
  biome: BiomeId;
  finished: boolean;
  goalsCleared: number;
}

export const FESTIVAL_DAY_BONUS = 250;

export function festivalDateKey(save: SaveData, today = localDateKey()): string {
  return save.joy.festivalReplayDate && /^\d{4}-\d{2}-\d{2}$/.test(save.joy.festivalReplayDate) ? save.joy.festivalReplayDate : today;
}

export function festivalBoard(save: SaveData, dateKey = festivalDateKey(save)): FestivalActivity[] {
  const day = hashDate(dateKey);
  const biomes = save.unlockedBiomes.length ? save.unlockedBiomes : (['countryside'] as BiomeId[]);
  const vehicleId = save.unlockedVehicles.includes(save.selectedVehicle) ? save.selectedVehicle : save.unlockedVehicles[0]!;
  // Walking the list from a daily start spreads the four activities over as many environments as are open.
  const first = Math.floor(hash2(day, 11) * biomes.length);
  const biome = (slot: number) => biomes[(first + slot) % biomes.length]!;
  const seed = (slot: number) => (1 + Math.floor(hash2(day, 101 + slot) * 0x3fffffff)) >>> 0;
  const long = hash2(day, 37) > 0.6;
  const difficulty: RaceDifficulty = save.raceStats.wins === 0 ? 'easy' : hash2(day, 43) > 0.55 ? 'hard' : 'medium';
  const goals = 3 + Math.floor(hash2(day, 53) * 3);
  return [
    {
      id: `${dateKey}-short`,
      title: 'Gate dash',
      blurb: 'One short climb. Reach the finish gate.',
      length: 'short',
      time: 'About 30 seconds',
      mode: 'challenge',
      biome: biome(0),
      vehicleId,
      seed: seed(0),
      coins: 80,
    },
    {
      id: `${dateKey}-medium`,
      title: 'Clocked ridge',
      blurb: 'A 480 m Time Trial on a course nobody has driven before today.',
      length: 'medium',
      time: 'Under a minute',
      mode: 'time-trial',
      biome: biome(1),
      vehicleId,
      seed: seed(1),
      coins: 110,
    },
    {
      id: `${dateKey}-long`,
      title: 'Rival heat',
      blurb: `Race Blaze, Atlas, and Maverick over ${long ? '2,000' : '1,000'} m. Finish to clear it.`,
      length: 'long',
      time: long ? 'About two minutes' : 'About a minute',
      mode: 'race',
      biome: biome(2),
      vehicleId,
      seed: seed(2),
      raceDistance: long ? 2000 : 1000,
      raceDifficulty: difficulty,
      coins: long ? 260 : 180,
    },
    {
      id: `${dateKey}-adventure`,
      title: 'Goal hunt',
      blurb: `Clear ${goals} trail goals in one Adventure run.`,
      length: 'medium',
      time: 'One to two minutes',
      mode: 'adventure',
      biome: biome(3),
      vehicleId,
      seed: seed(3),
      goals,
      coins: 100 + goals * 25,
    },
  ];
}

export function previousFestivalDates(today = localDateKey(), days = 6): string[] {
  return Array.from({ length: days }, (_, index) => shiftDateKey(today, -(index + 1)));
}

export function festivalCleared(save: SaveData, activityId: string): boolean {
  return save.joy.festivalClears.some((item) => item.activityId === activityId);
}

export function festivalRunClears(activity: FestivalActivity, run: FestivalRun): boolean {
  if (run.mode !== activity.mode || run.biome !== activity.biome) return false;
  return activity.goals ? run.goalsCleared >= activity.goals : run.finished;
}

/** Records the clear and pays it once. The fourth clear of a day also pays the day bonus. */
export function markFestivalClear(save: SaveData, activityId: string, dateKey: string): SaveData {
  if (festivalCleared(save, activityId)) return save;
  const activity = festivalBoard(save, dateKey).find((item) => item.id === activityId);
  if (!activity) return save;
  const next = {
    ...save,
    joy: {
      ...save.joy,
      festivalClears: [...save.joy.festivalClears, { activityId, dateKey }].slice(-48),
    },
  };
  const bonus = festivalComplete(next, dateKey) ? FESTIVAL_DAY_BONUS : 0;
  return { ...next, currency: next.currency + activity.coins + bonus };
}

export function festivalProgress(save: SaveData, dateKey: string): number {
  return new Set(save.joy.festivalClears.filter((item) => item.dateKey === dateKey).map((item) => item.activityId)).size;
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
