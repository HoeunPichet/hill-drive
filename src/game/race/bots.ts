import type { RaceDifficulty } from '../../shared/types';
import { clamp } from '../../shared/math';
import { hash2 } from '../terrain/rng';

export interface BotProfile {
  reaction: number;
  lookAhead: number;
  cruise: number;
  climb: number;
  brakeSlope: number;
  airSkill: number;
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
    airSkill: 0.28,
    mistakeRate: 0.22,
    recover: 0.45,
  },
  medium: {
    reaction: 0.16,
    lookAhead: 14,
    cruise: 0.78,
    climb: 0.9,
    brakeSlope: 0.46,
    airSkill: 0.62,
    mistakeRate: 0.08,
    recover: 0.72,
  },
  hard: {
    reaction: 0.09,
    lookAhead: 20,
    cruise: 0.9,
    climb: 0.98,
    brakeSlope: 0.56,
    airSkill: 0.88,
    mistakeRate: 0.025,
    recover: 0.9,
  },
};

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
    const target = clamp(-observation.pitch * profile.airSkill, -1, 1);
    if (target > 0.12) throttle = clamp(0.35 + target * 0.6, 0, 1);
    else if (target < -0.12) {
      throttle = 0;
      brake = clamp(-target, 0.2, 0.95);
    } else {
      throttle = 0.18 * profile.airSkill;
    }
  } else {
    if (observation.slope > 0.12) throttle = profile.climb;
    const dropLimit = profile.recover > 0.8 ? 2.15 : profile.recover > 0.6 ? 1.85 : 1.35;
    if (observation.slope < -profile.brakeSlope || observation.height - observation.dropHeight > dropLimit) {
      throttle = 0.08;
      brake = clamp(0.35 + Math.abs(observation.slope), 0.35, 0.92);
    }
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
