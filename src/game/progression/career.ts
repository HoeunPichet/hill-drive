import { VEHICLES } from '../../shared/config';
import type { CareerChallenge, Medal, ModeId, SaveData, VehicleId, VehicleTuning } from '../../shared/types';

/** Rush on the start line of a timed career course. They end before the meter could fill from driving alone. */
export const CAREER_START_RUSH = 70;

export function careerStartRush(challenge: CareerChallenge | null): number {
  return challenge && careerTimed(challenge) ? CAREER_START_RUSH : 0;
}

/**
 * Time on the timed courses against a factory Trail Jeep, factory and with engine level 5. Measured with the throttle held
 * on all nine courses (tests/unit/v15-round3.test.ts keeps it honest). Without it, a fast vehicle won gold by weight of
 * engine alone.
 */
const CAREER_PACE: Record<VehicleId, [number, number]> = {
  'ridge-runner': [1, 0.899],
  'summit-buggy': [0.877, 0.787],
  'peak-hauler': [1.095, 1.011],
  'rally-car': [0.851, 0.749],
  'monster-truck': [1.076, 0.985],
  'dirt-bike': [1.008, 0.871],
  'adventure-bike': [1.095, 0.95],
  'modern-rally': [0.84, 0.745],
  'adventure-suv': [0.974, 0.875],
  'performance-pickup': [1.034, 0.947],
  'electric-offroader': [0.926, 0.839],
};
/** A little under the measured pace, because on some courses a vehicle beat its average with the throttle simply held. */
const PACE_MARGIN = 0.985;
/** The steep ice of Frozen Clock holds light vehicles back more than the other courses do. */
const ICE_PACE: Partial<Record<VehicleId, number>> = { 'summit-buggy': 1.045, 'rally-car': 1.02, 'dirt-bike': 1.06, 'modern-rally': 1.035 };
/** Engine force at level 5 against the factory one. */
const PACE_ENGINE = 1.4;

export function careerTimed(challenge: CareerChallenge): boolean {
  return challenge.objective === 'finish' || challenge.objective === 'time';
}

/** Gold time for the vehicle that drives. Silver and bronze are the same for everybody, so a new player is never shut out. */
export function careerGold(challenge: CareerChallenge, tuning: VehicleTuning): number {
  if (!careerTimed(challenge)) return challenge.gold;
  const [stock, tuned] = CAREER_PACE[tuning.id];
  const engine = tuning.engineForce / VEHICLES[tuning.id].engineForce;
  const pace = stock * Math.pow(engine, Math.log(tuned / stock) / Math.log(PACE_ENGINE));
  const own = pace === 1 ? 1 : pace * PACE_MARGIN * (challenge.id === 'adv-snow-time' ? (ICE_PACE[tuning.id] ?? 1) : 1);
  return Math.min(challenge.silver, Math.round(challenge.gold * own * 10) / 10);
}

export const CAREER_CHALLENGES: CareerChallenge[] = [
  {
    id: 'intro-ridge',
    name: 'First Gate',
    blurb: 'Reach the countryside finish on a short seeded course.',
    tier: 'introductory',
    biome: 'countryside',
    mode: 'challenge',
    seed: 101,
    finishDistance: 180,
    objective: 'finish',
    target: 180,
    bronze: 18,
    silver: 14.5,
    gold: 12.8,
    reward: 72,
    requires: null,
  },
  {
    id: 'intro-distance',
    name: 'Open Trail',
    blurb: 'Drive 140 m in Endless Adventure.',
    tier: 'introductory',
    biome: 'countryside',
    mode: 'adventure',
    seed: 111,
    finishDistance: null,
    objective: 'distance',
    target: 140,
    bronze: 140,
    silver: 400,
    gold: 600,
    reward: 56,
    requires: 'intro-ridge',
  },
  {
    id: 'intro-clock',
    name: 'Steady Clock',
    blurb: 'Finish a short countryside time trial.',
    tier: 'introductory',
    biome: 'countryside',
    mode: 'time-trial',
    seed: 121,
    finishDistance: 200,
    objective: 'time',
    target: 26,
    bronze: 20,
    silver: 15.5,
    gold: 13.8,
    reward: 64,
    requires: 'intro-distance',
  },
  {
    id: 'intro-dunes',
    name: 'Dune Gate',
    blurb: 'Reach the desert finish on a stock vehicle setup.',
    tier: 'introductory',
    biome: 'desert',
    mode: 'challenge',
    seed: 131,
    finishDistance: 180,
    objective: 'finish',
    target: 180,
    bronze: 19,
    silver: 14.5,
    gold: 12.7,
    reward: 80,
    requires: 'intro-clock',
  },
  {
    id: 'mid-snow',
    name: 'Pale Ridge',
    blurb: 'Finish the snow course with controlled speed.',
    tier: 'intermediate',
    biome: 'snow',
    mode: 'challenge',
    seed: 211,
    finishDistance: 240,
    objective: 'finish',
    target: 240,
    bronze: 24,
    silver: 18.5,
    gold: 16.1,
    reward: 96,
    requires: 'intro-dunes',
  },
  {
    id: 'mid-jungle',
    name: 'Mud Line',
    blurb: 'Reach the jungle finish through wet ruts.',
    tier: 'intermediate',
    biome: 'jungle',
    mode: 'challenge',
    seed: 221,
    finishDistance: 240,
    objective: 'finish',
    target: 240,
    bronze: 25,
    silver: 19,
    gold: 16.9,
    reward: 104,
    requires: 'mid-snow',
  },
  {
    id: 'mid-landings',
    name: 'Soft Hands',
    blurb: 'Land two clean jumps on the countryside course.',
    tier: 'intermediate',
    biome: 'countryside',
    mode: 'adventure',
    seed: 231,
    finishDistance: null,
    objective: 'landings',
    target: 2,
    bronze: 2,
    silver: 4,
    gold: 6,
    reward: 88,
    requires: 'mid-jungle',
  },
  {
    id: 'mid-desert-time',
    name: 'Sand Clock',
    blurb: 'Finish the desert time trial.',
    tier: 'intermediate',
    biome: 'desert',
    mode: 'time-trial',
    seed: 241,
    finishDistance: 260,
    objective: 'time',
    target: 34,
    bronze: 26,
    silver: 20,
    gold: 16.9,
    reward: 100,
    requires: 'mid-landings',
  },
  {
    id: 'adv-volcano',
    name: 'Ash Gate',
    blurb: 'Finish the volcanic course.',
    tier: 'advanced',
    biome: 'volcanic',
    mode: 'challenge',
    seed: 311,
    finishDistance: 280,
    objective: 'finish',
    target: 280,
    bronze: 27,
    silver: 20.5,
    gold: 17.8,
    reward: 128,
    requires: 'mid-desert-time',
  },
  {
    id: 'adv-snow-time',
    name: 'Ice Clock',
    blurb: 'Finish the snow time trial.',
    tier: 'advanced',
    biome: 'snow',
    mode: 'time-trial',
    seed: 321,
    finishDistance: 280,
    objective: 'time',
    target: 38,
    bronze: 27,
    silver: 20.8,
    gold: 18.3,
    reward: 120,
    requires: 'adv-volcano',
  },
  {
    id: 'adv-fuel',
    name: 'Last Litre',
    blurb: 'Reach 200 m on Jungle Trail with fuel to spare.',
    tier: 'advanced',
    biome: 'jungle',
    mode: 'adventure',
    seed: 331,
    finishDistance: 200,
    objective: 'fuel',
    target: 18,
    bronze: 18,
    silver: 82,
    gold: 90,
    reward: 116,
    requires: 'adv-snow-time',
  },
  {
    id: 'adv-ridge',
    name: 'Summit Line',
    blurb: 'Finish the long volcanic time trial.',
    tier: 'advanced',
    biome: 'volcanic',
    mode: 'time-trial',
    seed: 341,
    finishDistance: 320,
    objective: 'time',
    target: 46,
    bronze: 31,
    silver: 23.5,
    gold: 20.3,
    reward: 144,
    requires: 'adv-fuel',
  },
];

export function challengeById(id: string | null | undefined): CareerChallenge | null {
  if (!id) return null;
  return CAREER_CHALLENGES.find((item) => item.id === id) ?? null;
}

export function challengeUnlocked(save: SaveData, challenge: CareerChallenge): boolean {
  if (!save.unlockedBiomes.includes(challenge.biome) && challenge.biome !== 'countryside') {
    if (challenge.tier === 'introductory' && challenge.biome === 'desert') {
      return save.career.completed.includes('intro-clock') || save.unlockedBiomes.includes('desert');
    }
    return save.unlockedBiomes.includes(challenge.biome);
  }
  if (!challenge.requires) return true;
  return save.career.completed.includes(challenge.requires);
}

export function nextChallenge(save: SaveData): CareerChallenge | null {
  return CAREER_CHALLENGES.find((item) => !save.career.completed.includes(item.id) && challengeUnlocked(save, item)) ?? null;
}

export function evaluateChallenge(
  challenge: CareerChallenge,
  input: { finished: boolean; distance: number; elapsed: number; cleanLandings: number; fuelLeft: number; gold?: number; hardLandings?: number },
): { complete: boolean; medal: Medal; score: number } {
  if (careerTimed(challenge)) {
    if (!input.finished) return { complete: false, medal: 'none', score: input.elapsed };
    const medal = medalFromTime(input.elapsed, { ...challenge, gold: input.gold ?? challenge.gold }, !input.hardLandings);
    return { complete: true, medal, score: input.elapsed };
  }
  if (challenge.objective === 'distance') {
    const complete = input.distance >= challenge.target;
    return { complete, medal: complete ? medalFromHigh(input.distance, challenge) : 'none', score: input.distance };
  }
  if (challenge.objective === 'landings') {
    const complete = input.cleanLandings >= challenge.target;
    return { complete, medal: complete ? medalFromHigh(input.cleanLandings, challenge) : 'none', score: input.cleanLandings };
  }
  const complete = input.distance >= 200 && input.fuelLeft >= challenge.target;
  return { complete, medal: complete ? medalFromHigh(input.fuelLeft, challenge) : 'none', score: input.fuelLeft };
}

/** Gold is a fast run that also lands softly. Speed alone is worth silver. */
function medalFromTime(elapsed: number, challenge: CareerChallenge, soft: boolean): Medal {
  if (soft && elapsed <= challenge.gold) return 'gold';
  if (elapsed <= challenge.silver) return 'silver';
  if (elapsed <= challenge.bronze) return 'bronze';
  return 'none';
}

function medalFromHigh(value: number, challenge: CareerChallenge): Medal {
  if (value >= challenge.gold) return 'gold';
  if (value >= challenge.silver) return 'silver';
  if (value >= challenge.bronze) return 'bronze';
  return 'none';
}

export function careerModeFinish(mode: ModeId, challenge: CareerChallenge | null): number | null {
  if (challenge?.finishDistance != null) return challenge.finishDistance;
  return null;
}
