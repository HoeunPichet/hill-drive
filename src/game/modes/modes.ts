import type { BiomeId, Medal, ModeDefinition, ModeId, VehicleId } from '../../shared/types';

export const MODES: Record<ModeId, ModeDefinition> = {
  adventure: {
    id: 'adventure',
    name: 'Endless Adventure',
    blurb: 'Drive as far as fuel and control allow.',
    finishDistance: null,
    goldTime: null,
    silverTime: null,
    bronzeTime: null,
  },
  challenge: {
    id: 'challenge',
    name: 'Hill Challenge',
    blurb: 'Classic Hill Climb: gas and brake only, one line to the gate.',
    finishDistance: 320,
    goldTime: 22.5,
    silverTime: 23.9,
    bronzeTime: 28.8,
  },
  'time-trial': {
    id: 'time-trial',
    name: 'Time Trial',
    blurb: 'A fixed course. Pause does not count toward the clock.',
    finishDistance: 480,
    goldTime: 30.6,
    silverTime: 32.4,
    bronzeTime: 39.2,
  },
  practice: {
    id: 'practice',
    name: 'Practice Course',
    blurb: 'Learn throttle, brake, and landings. No rewards.',
    finishDistance: null,
    goldTime: null,
    silverTime: null,
    bronzeTime: null,
  },
  race: {
    id: 'race',
    name: 'Bot Race',
    blurb: 'Race local opponents to a chosen distance. Automatic revival is always on.',
    finishDistance: 1000,
    goldTime: null,
    silverTime: null,
    bronzeTime: null,
  },
};

/**
 * Gold times of the Trail Jeep by course. They come from simulated runs of all 11 vehicles: holding the throttle down
 * earns silver, and gold takes clean landings, well-timed Rush, or upgrades. See docs/testing/v15/CODE_AUDIT_ROUND_1.md.
 */
const GOLD_TIME: Partial<Record<ModeId, Record<BiomeId, number>>> = {
  challenge: { countryside: 22.5, desert: 21.1, snow: 21.0, jungle: 22.8, volcanic: 20.8 },
  'time-trial': { countryside: 30.6, desert: 30.3, snow: 30.6, jungle: 33.0, volcanic: 29.9 },
};
/** How much longer the same course takes each stock vehicle, so a medal asks the same of every driver. */
const VEHICLE_PACE: Record<VehicleId, number> = {
  'ridge-runner': 1,
  'summit-buggy': 0.904,
  'peak-hauler': 1.099,
  'rally-car': 0.878,
  'monster-truck': 1.075,
  'dirt-bike': 1.064,
  'adventure-bike': 1.113,
  'modern-rally': 0.874,
  'adventure-suv': 0.974,
  'performance-pickup': 1.032,
  'electric-offroader': 0.937,
};
const SILVER_SHARE = 1.06;
const BRONZE_SHARE = 1.28;

/**
 * Which runs have a steering wheel and the wide road. Hill Challenge, the career, own courses, the Academy, and the Stunt
 * Arena are Classic Hill Climb: one line, gas and brake, the medals and records they always had.
 */
export function isSteered(mode: ModeId, run: { career?: boolean; custom?: boolean; academy?: boolean; special?: string | null } = {}): boolean {
  if (mode === 'race') return true;
  // Cargo borrows the Hill Challenge course, so the activity is asked before the mode.
  if (run.special) return run.special !== 'stunt';
  return mode !== 'challenge' && !run.career && !run.custom && !run.academy && run.special !== 'stunt';
}

export interface MedalTimes {
  gold: number;
  silver: number;
  bronze: number;
}

export function medalTimes(mode: ModeId, biome: BiomeId, vehicleId: VehicleId): MedalTimes | null {
  const base = GOLD_TIME[mode]?.[biome];
  if (base == null) return null;
  const gold = base * VEHICLE_PACE[vehicleId];
  const tenth = (value: number) => Math.round(value * 10) / 10;
  return { gold: tenth(gold), silver: tenth(gold * SILVER_SHARE), bronze: tenth(gold * BRONZE_SHARE) };
}

export function medalForTime(mode: ModeId, elapsed: number, times?: MedalTimes | null): Medal {
  const def = MODES[mode];
  const limits =
    times ??
    (def.goldTime == null || def.silverTime == null || def.bronzeTime == null
      ? null
      : { gold: def.goldTime, silver: def.silverTime, bronze: def.bronzeTime });
  if (!limits) return 'none';
  if (elapsed <= limits.gold) return 'gold';
  if (elapsed <= limits.silver) return 'silver';
  if (elapsed <= limits.bronze) return 'bronze';
  return 'none';
}

export function betterMedal(a: Medal, b: Medal): Medal {
  const rank: Record<Medal, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };
  return rank[a] >= rank[b] ? a : b;
}
