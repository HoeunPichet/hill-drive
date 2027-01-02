import type { BiomeId, RaceConfig, RaceDifficulty, VehicleId } from '../../shared/types';
import { STARTER_BIOME, STARTER_VEHICLE } from '../../shared/config';

export const RACE_MIN_DISTANCE = 1000;
export const RACE_DEFAULT_DISTANCE = 1000;
export const RACE_MAX_DISTANCE = 10000;
export const RACE_DISTANCE_PRESETS = [1000, 2000, 3000, 5000, 10000] as const;
export const RACE_DEFAULT_DIFFICULTY: RaceDifficulty = 'medium';
export const RACE_MIN_OPPONENTS = 1;
export const RACE_MAX_OPPONENTS = 3;
export const RACE_DEFAULT_OPPONENTS = 3;
export const RACE_COUNTDOWN_SECONDS = 3;
export const RACE_REVIVAL_SECONDS = 1;
export const RACE_REVIVAL_GRACE_SECONDS = 0.7;
/** Seconds of coasting over the line before the rest of the field is fast-forwarded to the gate. */
export const RACE_FINISH_BEAT = 1.2;
/** Work per frame while it catches up. Low enough to keep the picture moving. */
export const RACE_FAST_FORWARD_MS = 9;
export const RACE_POST_FINISH_WAIT = 28;
export const RACE_POST_FINISH_HARD_CAP = 46;
export const RACE_CLOSE_FINISH_METERS = 28;
export const RACE_PLAYER_LANE_Z = 1.5;
export const RACE_START_X = 6;
export const RACE_STUCK_SECONDS = 2.8;
export const RACE_FUEL_FLOOR = 24;
export const RACE_SEED_SALT = 0x4444;

export const RACE_DIFFICULTIES: RaceDifficulty[] = ['easy', 'medium', 'hard'];

export const RACE_DIFFICULTY_COPY: Record<RaceDifficulty, { name: string; blurb: string }> = {
  easy: {
    name: 'Easy',
    blurb: 'Rivals stay close enough to race, but ease off as soon as they lead.',
  },
  medium: {
    name: 'Medium',
    blurb: 'Rivals answer you: they push when you lead, and relax when they are far ahead.',
  },
  hard: {
    name: 'Hard',
    blurb: 'Full gas alone usually finishes last. Press Rush with the wheels down and match the slope when you land.',
  },
};

export const BOT_ROSTER = [
  { id: 'bot-1', name: 'Blaze', mark: 'B', paint: 'ember' as const, personality: 'aggressive' as const, laneZ: -1.5 },
  { id: 'bot-2', name: 'Atlas', mark: 'A', paint: 'tide' as const, personality: 'consistent' as const, laneZ: 4.5 },
  { id: 'bot-3', name: 'Maverick', mark: 'M', paint: 'sand' as const, personality: 'risk' as const, laneZ: -4.5 },
] as const;

export function defaultRaceConfig(): RaceConfig {
  return {
    difficulty: RACE_DEFAULT_DIFFICULTY,
    distance: RACE_DEFAULT_DISTANCE,
    opponents: RACE_DEFAULT_OPPONENTS,
    biome: STARTER_BIOME,
    vehicleId: STARTER_VEHICLE,
  };
}

export function isRaceDifficulty(value: unknown): value is RaceDifficulty {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

export function validateRaceDistance(raw: unknown): { ok: true; distance: number } | { ok: false; error: string; distance: number } {
  const fallback = RACE_DEFAULT_DISTANCE;
  if (typeof raw === 'string' && raw.trim() === '') {
    return { ok: false, error: 'Enter a race distance in meters.', distance: fallback };
  }
  const numeric = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : Number.NaN;
  if (!Number.isFinite(numeric)) {
    return { ok: false, error: 'Distance must be a finite number of meters.', distance: fallback };
  }
  if (!Number.isInteger(numeric)) {
    return { ok: false, error: 'Distance must be a whole number of meters.', distance: fallback };
  }
  if (numeric < RACE_MIN_DISTANCE) {
    return { ok: false, error: `Distance must be at least ${RACE_MIN_DISTANCE} m.`, distance: fallback };
  }
  if (numeric > RACE_MAX_DISTANCE) {
    return { ok: false, error: `Distance cannot exceed ${RACE_MAX_DISTANCE} m.`, distance: fallback };
  }
  return { ok: true, distance: numeric };
}

export function clampOpponents(value: unknown): number {
  const n = Math.floor(typeof value === 'number' && Number.isFinite(value) ? value : RACE_DEFAULT_OPPONENTS);
  return Math.min(RACE_MAX_OPPONENTS, Math.max(RACE_MIN_OPPONENTS, n));
}

export function parseRaceConfig(raw: unknown, fallbackBiome: BiomeId = STARTER_BIOME, fallbackVehicle: VehicleId = STARTER_VEHICLE): RaceConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const distance = validateRaceDistance(src.distance);
  return {
    difficulty: isRaceDifficulty(src.difficulty) ? src.difficulty : RACE_DEFAULT_DIFFICULTY,
    distance: distance.ok ? distance.distance : RACE_DEFAULT_DISTANCE,
    opponents: clampOpponents(src.opponents),
    biome: typeof src.biome === 'string' ? (src.biome as BiomeId) : fallbackBiome,
    vehicleId: typeof src.vehicleId === 'string' ? (src.vehicleId as VehicleId) : fallbackVehicle,
  };
}

export function raceFuelCapacity(baseCapacity: number, distance: number): number {
  const extraTank = baseCapacity + Math.ceil(distance / 250) * 12;
  const finishable = Math.ceil((distance / 8.5) * 2.35 + 32);
  return Math.max(extraTank, finishable);
}

export function raceRecordKey(config: Pick<RaceConfig, 'biome' | 'vehicleId' | 'difficulty' | 'distance' | 'opponents'>): string {
  return `${config.biome}:${config.vehicleId}:${config.difficulty}:${config.distance}:${config.opponents}`;
}

export function trackDistance(x: number): number {
  return Math.max(0, x - RACE_START_X);
}

export function finishX(distance: number): number {
  return RACE_START_X + distance;
}

export function generationMode(mode: string): 'adventure' | 'challenge' | 'time-trial' | 'practice' {
  if (mode === 'practice') return 'practice';
  if (mode === 'challenge') return 'challenge';
  if (mode === 'time-trial') return 'time-trial';
  return 'adventure';
}
