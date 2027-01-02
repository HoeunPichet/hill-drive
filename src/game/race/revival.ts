import { CHUNK_LENGTH, CRASH_BELOW_TERRAIN, ROLLOVER_DOT, ROLLOVER_SECONDS, STOP_SPEED, WRECK_DOT, WRECK_RATE } from '../../shared/config';

export const RACE_FALL_CLEARANCE = 1.35;
import { onSideRoad, roadHeightAt, type SideRoad } from '../terrain/sideRoad';
import { obstaclesForChunk } from '../terrain/obstacles';
import type { BiomeId, ModeId } from '../../shared/types';
import { RACE_REVIVAL_GRACE_SECONDS, RACE_REVIVAL_SECONDS, RACE_START_X, RACE_STUCK_SECONDS } from './config';

export type RevivalReason = 'crash' | 'rollover' | 'fuel' | 'stuck' | 'invalid';

export interface RevivalState {
  active: boolean;
  remaining: number;
  grace: number;
  reason: RevivalReason | null;
  rolloverTimer: number;
  stuckTimer: number;
  stallTimer: number;
  stallProgress: number;
  count: number;
}

export function createRevivalState(): RevivalState {
  return {
    active: false,
    remaining: 0,
    grace: 0,
    reason: null,
    rolloverTimer: 0,
    stuckTimer: 0,
    stallTimer: 0,
    stallProgress: 0,
    count: 0,
  };
}

export function poseIsInvalid(x: number, y: number, z: number): boolean {
  return ![x, y, z].every((value) => Number.isFinite(value));
}

export function detectRevivalReason(input: {
  x: number;
  y: number;
  z: number;
  upY: number;
  speed: number;
  grounded: boolean;
  /** On the ground with the wheels or the body. Past WRECK_DOT that is a wreck, also when it still rolls along on its nose. */
  resting?: boolean;
  throttle: number;
  brake: number;
  fuelEmpty: boolean;
  progress?: number;
  dt: number;
  seed: number;
  biome: BiomeId;
  mode: ModeId;
  state: RevivalState;
  road?: SideRoad | null;
}): RevivalReason | null {
  if (input.state.active || input.state.grace > 0) return null;
  if (poseIsInvalid(input.x, input.y, input.z)) return 'invalid';
  const terrainY = roadHeightAt(input.x, input.seed, input.biome, input.mode, input.road);
  const fallLimit = input.mode === 'race' ? RACE_FALL_CLEARANCE : CRASH_BELOW_TERRAIN;
  if (input.y < terrainY - fallLimit) return 'crash';
  if (input.resting && input.upY < WRECK_DOT) input.state.rolloverTimer += input.dt * WRECK_RATE;
  else if (input.upY < ROLLOVER_DOT) input.state.rolloverTimer += input.dt;
  else input.state.rolloverTimer = Math.max(0, input.state.rolloverTimer - input.dt * 1.4);
  if (input.state.rolloverTimer >= ROLLOVER_SECONDS) return 'rollover';
  if (input.fuelEmpty && Math.abs(input.speed) <= STOP_SPEED) return 'fuel';

  const reversing = input.brake > 0.2 && input.throttle < 0.08;
  const stalled =
    input.grounded &&
    input.throttle > 0.42 &&
    Math.abs(input.speed) < 0.55 &&
    input.upY > 0.45 &&
    !reversing;
  input.state.stuckTimer = stalled ? input.state.stuckTimer + input.dt : 0;
  if (input.state.stuckTimer >= RACE_STUCK_SECONDS) return 'stuck';

  // Measured from where the racer stands, not from its best distance. A racer put back a few metres is moving again long
  // before it reaches new road, and judging it by new road revived it in the same place for good.
  const progress = Math.min(input.progress ?? 0, input.x - RACE_START_X);
  if (progress > input.state.stallProgress + 1) {
    input.state.stallProgress = progress;
    input.state.stallTimer = 0;
  } else if (input.throttle > 0.2 || input.brake > 0.2 || !input.grounded) {
    // Waiting on the wheels with no input is a choice. Hanging with the wheels in the air is a stall.
    input.state.stallTimer += input.dt;
  }
  const stallLimit = reversing ? RACE_STUCK_SECONDS + 2.4 : RACE_STUCK_SECONDS;
  if (input.state.stallTimer >= stallLimit) return 'stuck';
  return null;
}

export function beginRevival(state: RevivalState, reason: RevivalReason): RevivalState {
  if (state.active) return state;
  state.active = true;
  state.remaining = RACE_REVIVAL_SECONDS;
  state.reason = reason;
  state.rolloverTimer = 0;
  state.stuckTimer = 0;
  state.stallTimer = 0;
  state.count += 1;
  return state;
}

export function tickRevival(state: RevivalState, dt: number): boolean {
  if (state.grace > 0) state.grace = Math.max(0, state.grace - dt);
  if (!state.active) return false;
  state.remaining = Math.max(0, state.remaining - dt);
  return state.remaining <= 0;
}

export function completeRevival(state: RevivalState): void {
  state.active = false;
  state.remaining = 0;
  state.reason = null;
  state.grace = RACE_REVIVAL_GRACE_SECONDS;
  state.rolloverTimer = 0;
  state.stuckTimer = 0;
  state.stallTimer = 0;
  state.stallProgress = 0;
}

function localSlope(x: number, seed: number, biome: BiomeId, mode: ModeId, road: SideRoad | null): number {
  const ahead = roadHeightAt(x + 1.4, seed, biome, mode, road);
  const behind = roadHeightAt(x - 1.2, seed, biome, mode, road);
  return Math.abs(ahead - behind) / 2.6;
}

function upcomingGrade(x: number, seed: number, biome: BiomeId, mode: ModeId, road: SideRoad | null): number {
  let worst = 0;
  for (let i = 1; i <= 6; i += 1) {
    const grade = (roadHeightAt(x + i * 1.4, seed, biome, mode, road) - roadHeightAt(x + (i - 1) * 1.4, seed, biome, mode, road)) / 1.4;
    worst = Math.max(worst, grade);
  }
  return worst;
}

function blockedByObstacle(x: number, seed: number, biome: BiomeId, mode: ModeId, road: SideRoad | null): boolean {
  // The stones of the trail are not on the side road.
  if (onSideRoad(road, x)) return false;
  const chunk = Math.floor(x / CHUNK_LENGTH);
  for (const index of [chunk - 1, chunk, chunk + 1]) {
    if (index < 0) continue;
    for (const obstacle of obstaclesForChunk(index, seed, biome, mode)) {
      if (obstacle.solid && Math.abs(x - obstacle.x) < obstacle.hx + 1.8) return true;
    }
  }
  return false;
}

function respawnRunnable(x: number, seed: number, biome: BiomeId, mode: ModeId, maxSlope: number, maxClimb: number, road: SideRoad | null): boolean {
  const y = roadHeightAt(x, seed, biome, mode, road);
  return (
    Number.isFinite(y) &&
    localSlope(x, seed, biome, mode, road) < maxSlope &&
    upcomingGrade(x, seed, biome, mode, road) < maxClimb &&
    !blockedByObstacle(x, seed, biome, mode, road)
  );
}

export function safeRespawnX(progress: number, seed: number, biome: BiomeId, mode: ModeId, road: SideRoad | null = null): number {
  const back = Math.max(RACE_START_X, RACE_START_X + progress - 1.6);
  // Nearly flat ground close by first: a standing start halfway up a climb costs far more than a few metres.
  for (let i = 0; i < 12; i += 1) {
    const flat = back - i * 2;
    if (flat < RACE_START_X) break;
    if (respawnRunnable(flat, seed, biome, mode, 0.14, 0.2, road)) return flat;
  }
  let x = back;
  for (let i = 0; i < 22; i += 1) {
    if (respawnRunnable(x, seed, biome, mode, 0.28, 0.32, road)) return x;
    x = Math.max(RACE_START_X, x - 2.4);
  }
  x = Math.max(RACE_START_X, RACE_START_X + progress - 1.6);
  for (let i = 0; i < 22; i += 1) {
    if (respawnRunnable(x, seed, biome, mode, 0.42, 0.48, road)) return x;
    x = Math.max(RACE_START_X, x - 2.4);
  }
  return Math.max(RACE_START_X, RACE_START_X + Math.max(0, progress - 12));
}

export function safeRespawnY(x: number, seed: number, biome: BiomeId, mode: ModeId, monster: boolean, bike = false, road: SideRoad | null = null): number {
  return roadHeightAt(x, seed, biome, mode, road) + 1.38 + (monster ? 0.2 : 0) + (bike ? 0.18 : 0);
}

export function racerBelowTrack(y: number, terrainY: number): boolean {
  return y < terrainY - RACE_FALL_CLEARANCE;
}
