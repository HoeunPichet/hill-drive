import type { Medal, ModeDefinition, ModeId } from '../../shared/types';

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
    blurb: 'Reach the finish gate on a short seeded course.',
    finishDistance: 320,
    goldTime: 34,
    silverTime: 46,
    bronzeTime: 64,
  },
  'time-trial': {
    id: 'time-trial',
    name: 'Time Trial',
    blurb: 'A fixed course. Pause does not count toward the clock.',
    finishDistance: 480,
    goldTime: 48,
    silverTime: 64,
    bronzeTime: 86,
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

export function medalForTime(mode: ModeId, elapsed: number, finishOverride?: { gold: number; silver: number; bronze: number } | null): Medal {
  if (finishOverride) {
    if (elapsed <= finishOverride.gold) return 'gold';
    if (elapsed <= finishOverride.silver) return 'silver';
    if (elapsed <= finishOverride.bronze) return 'bronze';
    return 'none';
  }
  const def = MODES[mode];
  if (def.goldTime == null || def.silverTime == null || def.bronzeTime == null) return 'none';
  if (elapsed <= def.goldTime) return 'gold';
  if (elapsed <= def.silverTime) return 'silver';
  if (elapsed <= def.bronzeTime) return 'bronze';
  return 'none';
}

export function betterMedal(a: Medal, b: Medal): Medal {
  const rank: Record<Medal, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };
  return rank[a] >= rank[b] ? a : b;
}
