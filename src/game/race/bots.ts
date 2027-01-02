import type { RaceDifficulty } from '../../shared/types';
import { clamp } from '../../shared/math';
import { hash2 } from '../terrain/rng';

export interface BotProfile {
  reaction: number;
  lookAhead: number;
  cruise: number;
  climb: number;
  brakeSlope: number;
  /** Meters of drop ahead that make this driver brake. */
  dropLimit: number;
  airSkill: number;
  /** Throttle held in level flight, so the wheels land already turning. */
  airThrottle: number;
  mistakeRate: number;
  recover: number;
}

export interface BotObservation {
  x: number;
  speed: number;
  pitch: number;
  grounded: boolean;
  upY: number;
  fuelRatio: number;
  height: number;
  lookHeight: number;
  dropHeight: number;
  slope: number;
  /** Wheelspin from 0 to 1. */
  slip?: number;
  /** Road angle where the wheels will come down, and the seconds until then. */
  landAngle?: number;
  landIn?: number;
  /** How fast the nose turns, in rad/s. */
  turning?: number;
}

export interface BotMemory {
  hold: number;
  throttle: number;
  brake: number;
  mistakeTimer: number;
  runup: number;
}

export const BOT_PROFILES: Record<RaceDifficulty, BotProfile> = {
  easy: {
    reaction: 0.28,
    lookAhead: 8,
    cruise: 0.62,
    climb: 0.78,
    brakeSlope: 0.34,
    dropLimit: 1.35,
    airSkill: 0.28,
    airThrottle: 0.05,
    mistakeRate: 0.22,
    recover: 0.45,
  },
  medium: {
    reaction: 0.16,
    lookAhead: 14,
    cruise: 0.905,
    climb: 0.98,
    brakeSlope: 0.62,
    dropLimit: 3,
    airSkill: 0.62,
    airThrottle: 0.5,
    mistakeRate: 0.05,
    recover: 0.72,
  },
  // Hard drives flat out on grip, lands along the slope, and eases off spinning wheels. Mistakes stay rare.
  hard: {
    reaction: 0.09,
    lookAhead: 20,
    cruise: 1,
    climb: 1,
    brakeSlope: 0.7,
    dropLimit: 4,
    airSkill: 0.88,
    airThrottle: 0.9,
    mistakeRate: 0.01,
    recover: 0.9,
  },
};

/** Seconds a rival sits on a full meter before pressing Rush. Skill shows in the timing, never in a stronger Rush. */
export const BOT_RUSH_DELAY: Record<RaceDifficulty, number> = { easy: 7, medium: 1.4, hard: 0.4 };
const BOT_RUSH_PATIENCE = 3.5;
/** Turns an angle error in the air into pedal pressure. */
const AIR_GAIN = 1.6;
/** How far the best driver lifts off a spinning wheel. */
const SLIP_EASE = 0.35;

/**
 * When a rival presses Rush. Blaze attacks climbs, Maverick attacks drops, and Atlas goes as soon as the wheels are down.
 * Nobody waits forever for the perfect spot.
 */
export function decideBotRush(
  personality: 'aggressive' | 'consistent' | 'risk',
  difficulty: RaceDifficulty,
  readySeconds: number,
  observation: Pick<BotObservation, 'grounded' | 'slope'> & Partial<Pick<BotObservation, 'height' | 'lookHeight'>>,
  delay = BOT_RUSH_DELAY[difficulty],
): boolean {
  if (readySeconds < delay || !observation.grounded) return false;
  if (readySeconds > delay + BOT_RUSH_PATIENCE) return true;
  if (personality === 'aggressive') return observation.slope > 0.05;
  if (personality === 'risk') return observation.slope < -0.04;
  // Atlas waits for road that does not fall away, where the extra pull stays on the ground.
  return (observation.lookHeight ?? 0) - (observation.height ?? 0) > -0.4;
}

const PACE_START = 4;
const PACE_RANGE = 14;
/** How far a leading rival relaxes toward the level below. */
const PACE_EASE = 0.6;

/** -1 when a rival is far ahead of the player and takes it easy, 1 when it is far behind and drives its best. */
export function racePace(lead: number): number {
  return lead > 0 ? -clamp((lead - PACE_START) / PACE_RANGE, 0, 1) : clamp((-lead - PACE_START) / PACE_RANGE, 0, 1);
}

/**
 * Rivals race the player and not the clock: one that falls behind concentrates and drives up to the skill of a Hard rival,
 * and one with a long lead relaxes. Only the driving changes. Power, grip, fuel, and Rush stay the same as the player's.
 */
export function pacedProfile(profile: BotProfile, difficulty: RaceDifficulty, pace: number): BotProfile {
  const toward = pace > 0 ? 'hard' : difficulty === 'hard' ? 'medium' : 'easy';
  if (pace === 0 || toward === difficulty) return profile;
  const share = pace > 0 ? pace : -pace * PACE_EASE;
  const from = BOT_PROFILES[difficulty];
  const to = BOT_PROFILES[toward];
  const next = { ...profile };
  for (const key of ['reaction', 'cruise', 'climb', 'airSkill', 'airThrottle', 'mistakeRate', 'recover'] as const) {
    next[key] = clamp(profile[key] + (to[key] - from[key]) * share, 0, 1);
  }
  return next;
}

export function createBotMemory(): BotMemory {
  return { hold: 0, throttle: 0, brake: 0, mistakeTimer: 0, runup: 0 };
}

export function observeTerrain(
  x: number,
  lookAhead: number,
  heightAtX: (x: number) => number,
): Pick<BotObservation, 'height' | 'lookHeight' | 'dropHeight' | 'slope'> {
  const height = heightAtX(x);
  const lookHeight = heightAtX(x + lookAhead);
  const dropHeight = heightAtX(x + lookAhead * 0.55);
  return {
    height,
    lookHeight,
    dropHeight,
    slope: (lookHeight - height) / Math.max(1, lookAhead),
  };
}

const GRAVITY = 18;
const RIDE_HEIGHT = 0.8;

/** Where a flying racer will land. Rivals use it to match the slope, the way a good driver reads the road from the air. */
export function observeLanding(
  pose: { x: number; y: number },
  velocity: { x: number; y: number },
  turning: number,
  heightAtX: (x: number) => number,
): { landAngle: number; landIn: number; turning: number } {
  const drop = Math.max(0, pose.y - heightAtX(pose.x) - RIDE_HEIGHT);
  const landIn = clamp((velocity.y + Math.sqrt(Math.max(0, velocity.y ** 2 + 2 * GRAVITY * drop))) / GRAVITY, 0, 1.2);
  const x = pose.x + velocity.x * landIn;
  return { landAngle: Math.atan(heightAtX(x + 0.5) - heightAtX(x - 0.5)), landIn, turning };
}

export function decideBot(
  profile: BotProfile,
  observation: BotObservation,
  memory: BotMemory,
  dt: number,
  seed: number,
  botIndex: number,
  simTime: number,
): { throttle: number; brake: number } {
  memory.hold -= dt;
  memory.mistakeTimer = Math.max(0, memory.mistakeTimer - dt);
  memory.runup = Math.max(0, memory.runup - dt);
  if (memory.runup > 0) {
    memory.throttle = 0;
    memory.brake = 0.72;
    return { throttle: 0, brake: 0.72 };
  }
  if (memory.hold > 0) {
    return { throttle: memory.throttle, brake: memory.brake };
  }
  memory.hold = profile.reaction;

  let throttle = profile.cruise;
  let brake = 0;

  if (!observation.grounded) {
    const turned = (observation.turning ?? 0) * Math.min(0.22, observation.landIn ?? 0) * profile.airSkill;
    const target = clamp(((observation.landAngle ?? 0) - observation.pitch - turned) * profile.airSkill * AIR_GAIN, -1, 1);
    if (target > 0.12) throttle = clamp(0.35 + target * 0.6, 0, 1);
    else if (target < -0.12) {
      throttle = 0;
      brake = clamp(-target, 0.2, 0.95);
    } else {
      throttle = profile.airThrottle;
    }
  } else {
    if (observation.slope > 0.12) throttle = profile.climb;
    if (observation.slope < -profile.brakeSlope || observation.height - observation.dropHeight > profile.dropLimit) {
      throttle = 0.08;
      brake = clamp(0.35 + Math.abs(observation.slope), 0.35, 0.92);
    }
    // Loose ground: a good driver feels the wheels go and eases off until they bite again.
    if ((observation.slip ?? 0) > 0.3) throttle *= 1 - profile.airSkill * SLIP_EASE;
    if (observation.speed < 2.4 && observation.slope > -0.08) {
      throttle = profile.climb;
      brake = 0;
    }
    if (observation.slope > 0.26 && observation.speed < 0.45 && observation.speed > -0.15) {
      memory.runup = 0.38 + profile.reaction;
      throttle = 0;
      brake = 0.72;
    }
    if (observation.slope > 0.24 && observation.speed < 3.2) {
      throttle = Math.max(throttle, profile.climb);
      brake = 0;
    }
    if (observation.speed < -0.35) {
      throttle = profile.recover;
      brake = 0;
    }
    if (observation.upY < 0.42) {
      throttle = 0.2;
      brake = 0.55;
    }
  }

  const bucket = Math.floor(simTime / Math.max(0.2, profile.reaction * 2));
  const roll = hash2(bucket + botIndex * 17, seed + 901);
  if (roll < profile.mistakeRate) {
    memory.mistakeTimer = 0.28 + profile.reaction;
  }
  if (memory.mistakeTimer > 0) {
    throttle *= 0.35;
    if (observation.grounded && observation.speed > 7) brake = Math.max(brake, 0.4);
  }

  if (observation.fuelRatio <= 0) {
    throttle = 0;
    brake = 0.2;
  }

  memory.throttle = clamp(throttle, 0, 1);
  memory.brake = clamp(brake, 0, 1);
  return { throttle: memory.throttle, brake: memory.brake };
}
