import { CHUNK_LENGTH, TRACK_HALF_WIDTH } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { CAREER_CHALLENGES } from '../progression/career';
import { courseEnvelope } from './envelopes';
import { heightAt, slopeAt } from './height';
import { hash2 } from './rng';

export type ObstacleKind = 'log' | 'rock' | 'ramp' | 'puddle' | 'ferry' | 'jump';

export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  angle: number;
  radius: number;
  rise: number;
  startY: number;
  endY: number;
  solid: boolean;
  /** Launch jumps drop after the lip so air goals stay possible. Adventure and race jumps keep the drive-over ramp. */
  launch?: boolean;
  /** Sideways place in the picture, for a ramp on a side road. Physics keeps z. */
  viewZ?: number;
}

/** Stock-vehicle envelope. Rally has the least clearance; buggy and monster are the least stable. */
export const OBSTACLE_LIMITS = {
  rampLength: 4.6,
  rampRise: 0.22,
  rampHalfWidth: 1.28,
  rampThickness: 0.14,
  rampClearance: 0.02,
  logRadius: 0.09,
  logBury: 0.03,
  logHalfLength: 1.45,
  rockRadius: 0.16,
  rockExpose: 0.11,
  puddleRadius: 1.3,
  maxPlacementSlope: 0.28,
  maxCombinedSlope: 0.46,
  maxHeightDelta: 1.6,
  maxChordError: 0.1,
  ferryHalfLength: 1.85,
  ferryHalfHeight: 0.05,
  ferryHalfWidth: 1.28,
  ferryAmplitude: 0.045,
  ferryOmega: 1.55,
};

const CAREER_SEEDS = CAREER_CHALLENGES.map((item) => item.seed);

export function rampRise(): number {
  return OBSTACLE_LIMITS.rampRise;
}

export function rampWorldProfile(obstacle: Obstacle): { x: number; y: number }[] {
  const x0 = obstacle.x - obstacle.hx;
  const x1 = obstacle.x + obstacle.hx;
  return [
    { x: x0, y: obstacle.startY + OBSTACLE_LIMITS.rampClearance },
    { x: x1, y: obstacle.endY + obstacle.rise },
    { x: x1, y: obstacle.endY - obstacle.hy },
    { x: x0, y: obstacle.startY - obstacle.hy },
  ];
}

export const JUMP_LENGTH = 13.5;
export const JUMP_RISE = 1.5;

/** Solid jump with a run-down on the far side, so a slow vehicle can also drive over it. Placed by the encounter director. */
export function jumpObstacle(startX: number, seed: number, biome: BiomeId, mode: ModeId, launch = false, length = JUMP_LENGTH, ground = (x: number) => heightAt(x, seed, biome, mode)): Obstacle {
  const hx = length * 0.5;
  const startY = ground(startX);
  const endY = ground(startX + length);
  return {
    id: `j-${Math.round(startX)}`,
    kind: 'jump',
    x: startX + hx,
    y: (startY + endY) * 0.5,
    z: 0,
    hx,
    hy: 0.5,
    hz: TRACK_HALF_WIDTH,
    angle: 0,
    radius: 0,
    rise: launch ? JUMP_RISE + 0.55 : JUMP_RISE,
    startY,
    endY,
    solid: true,
    launch,
  };
}

/** Side view in world space, clockwise from the foot of the run-up. */
export function jumpWorldProfile(obstacle: Obstacle): { x: number; y: number }[] {
  const x0 = obstacle.x - obstacle.hx;
  const length = obstacle.hx * 2;
  const road = (t: number) => obstacle.startY + (obstacle.endY - obstacle.startY) * t;
  if (obstacle.launch) {
    return [
      { x: x0, y: road(0) },
      { x: x0 + length * 0.58, y: road(0.58) + obstacle.rise },
      { x: x0 + length * 0.64, y: road(0.64) + obstacle.rise },
      { x: x0 + length * 0.7, y: road(0.7) - 0.15 },
      { x: x0 + length, y: road(1) },
      { x: x0 + length, y: road(1) - obstacle.hy },
      { x: x0, y: road(0) - obstacle.hy },
    ];
  }
  return [
    { x: x0, y: road(0) },
    { x: x0 + length * 0.52, y: road(0.52) + obstacle.rise },
    { x: x0 + length * 0.61, y: road(0.61) + obstacle.rise },
    { x: x0 + length, y: road(1) },
    { x: x0 + length, y: road(1) - obstacle.hy },
    { x: x0, y: road(0) - obstacle.hy },
  ];
}

export function ferryLocalProfile(obstacle: Obstacle): { x: number; y: number }[] {
  // A long ramp at each end, or a big wheel meets the deck as a step and the rear axle throws the vehicle onto its nose.
  const bevel = Math.min(1.1, obstacle.hx * 0.56);
  return [
    { x: -obstacle.hx, y: -obstacle.hy },
    { x: -obstacle.hx + bevel, y: obstacle.hy },
    { x: obstacle.hx - bevel, y: obstacle.hy },
    { x: obstacle.hx, y: -obstacle.hy },
  ];
}

export function obstaclesForChunk(
  chunkIndex: number,
  seed: number,
  biome: BiomeId,
  mode: ModeId = 'adventure',
): Obstacle[] {
  if (chunkIndex < 2 || mode === 'practice') return [];
  const start = chunkIndex * CHUNK_LENGTH;
  const x = start + 8 + hash2(chunkIndex, seed + 709) * 8;
  if (CAREER_SEEDS.includes(seed)) {
    const ferryChunk = seed === 231 ? 4 : seed === 111 ? 5 : -1;
    if (chunkIndex === ferryChunk) {
      const ferry = placeFerry(chunkIndex, x, seed, biome, mode);
      return ferry ? [ferry] : [];
    }
    if (chunkIndex < 3 || hash2(chunkIndex, seed + 701) < 0.58) return [];
    if (Math.abs(slopeAt(x, seed, 0.5, biome, mode)) > OBSTACLE_LIMITS.maxPlacementSlope) return [];
    const kind = pickKind(biome, hash2(chunkIndex, seed + 719));
    const placed = makeObstacle(chunkIndex, kind, x, seed, biome, mode);
    return obstacleIsFair(placed, seed, biome, mode) ? [placed] : [];
  }
  const roll = hash2(chunkIndex, seed + 701);
  if (roll < 0.42) return [];
  const wantsFerry = chunkIndex >= 4 && hash2(chunkIndex, seed + 733) > 0.64;
  if (wantsFerry) {
    const ferry = placeFerry(chunkIndex, x, seed, biome, mode);
    if (ferry) return [ferry];
  }
  if (Math.abs(slopeAt(x, seed, 0.5, biome, mode)) > OBSTACLE_LIMITS.maxPlacementSlope) return [];
  const kind = pickKind(biome, hash2(chunkIndex, seed + 719));
  const placed = makeObstacle(chunkIndex, kind, x, seed, biome, mode);
  return obstacleIsFair(placed, seed, biome, mode) ? [placed] : [];
}

function placeFerry(
  chunkIndex: number,
  x: number,
  seed: number,
  biome: BiomeId,
  mode: ModeId,
): Obstacle | null {
  for (const dx of [0, -2.4, 2.4, -4.2, 4.2]) {
    const ferry = makeObstacle(chunkIndex, 'ferry', x + dx, seed, biome, mode);
    if (obstacleIsFair(ferry, seed, biome, mode)) return ferry;
  }
  return null;
}

function makeObstacle(
  chunkIndex: number,
  kind: ObstacleKind,
  x: number,
  seed: number,
  biome: BiomeId,
  mode: ModeId,
): Obstacle {
  const ground = heightAt(x, seed, biome, mode);
  if (kind === 'puddle') {
    const raceHz = mode === 'race' ? TRACK_HALF_WIDTH : 1.6;
    return {
      id: `o-${chunkIndex}`,
      kind,
      x,
      y: ground + 0.04,
      z: 0,
      hx: 1.4,
      hy: 0.04,
      hz: raceHz,
      angle: 0,
      radius: mode === 'race' ? TRACK_HALF_WIDTH : OBSTACLE_LIMITS.puddleRadius,
      rise: 0,
      startY: ground,
      endY: ground,
      solid: false,
    };
  }
  const raceHz = mode === 'race' ? TRACK_HALF_WIDTH : null;
  if (kind === 'ramp') {
    const hx = OBSTACLE_LIMITS.rampLength * 0.5;
    const startY = heightAt(x - hx, seed, biome, mode);
    const endY = heightAt(x + hx, seed, biome, mode);
    const rise = OBSTACLE_LIMITS.rampRise;
    return {
      id: `o-${chunkIndex}`,
      kind,
      x,
      y: (startY + endY) * 0.5 + rise * 0.35,
      z: 0,
      hx,
      hy: OBSTACLE_LIMITS.rampThickness,
      hz: raceHz ?? OBSTACLE_LIMITS.rampHalfWidth,
      angle: Math.atan2(endY + rise - startY, hx * 2),
      radius: 0,
      rise,
      startY,
      endY,
      solid: true,
    };
  }
  if (kind === 'ferry') {
    const phase = hash2(chunkIndex, seed + 741) * Math.PI * 2;
    const left = heightAt(x - OBSTACLE_LIMITS.ferryHalfLength, seed, biome, mode);
    const right = heightAt(x + OBSTACLE_LIMITS.ferryHalfLength, seed, biome, mode);
    const deckY = Math.max(ground, left, right) + 0.03;
    return {
      id: `o-${chunkIndex}`,
      kind,
      x,
      y: deckY,
      z: 0,
      hx: OBSTACLE_LIMITS.ferryHalfLength,
      hy: OBSTACLE_LIMITS.ferryHalfHeight,
      hz: raceHz ?? OBSTACLE_LIMITS.ferryHalfWidth,
      angle: OBSTACLE_LIMITS.ferryOmega,
      radius: phase,
      rise: OBSTACLE_LIMITS.ferryAmplitude,
      startY: deckY,
      endY: deckY,
      solid: true,
    };
  }
  if (kind === 'log') {
    const radius = OBSTACLE_LIMITS.logRadius;
    return {
      id: `o-${chunkIndex}`,
      kind,
      x,
      y: ground + radius - OBSTACLE_LIMITS.logBury,
      z: 0,
      hx: radius,
      hy: radius,
      hz: raceHz ?? OBSTACLE_LIMITS.logHalfLength,
      angle: 0,
      radius,
      rise: radius * 2 - OBSTACLE_LIMITS.logBury,
      startY: ground,
      endY: ground,
      solid: true,
    };
  }
  const radius = OBSTACLE_LIMITS.rockRadius;
  return {
    id: `o-${chunkIndex}`,
    kind: 'rock',
    x,
    y: ground + OBSTACLE_LIMITS.rockExpose - radius,
    z: 0,
    hx: radius,
    hy: radius,
    hz: raceHz ?? radius,
    angle: 0,
    radius,
    rise: OBSTACLE_LIMITS.rockExpose,
    startY: ground,
    endY: ground,
    solid: true,
  };
}

function pickKind(biome: BiomeId, roll: number): ObstacleKind {
  if (biome === 'jungle') return roll > 0.55 ? 'log' : 'puddle';
  if (biome === 'volcanic') return roll > 0.45 ? 'rock' : 'ramp';
  if (biome === 'desert') return roll > 0.5 ? 'rock' : 'ramp';
  if (biome === 'snow') return roll > 0.5 ? 'rock' : 'log';
  return roll > 0.66 ? 'ramp' : roll > 0.33 ? 'log' : 'puddle';
}

export function obstacleIsFair(obstacle: Obstacle, seed: number, biome: BiomeId, mode: ModeId): boolean {
  const envelope = courseEnvelope(seed, mode, biome);
  const ahead = heightAt(obstacle.x + 6, seed, biome, mode);
  const here = heightAt(obstacle.x, seed, biome, mode);
  const approach = Math.abs(slopeAt(obstacle.x - obstacle.hx - 1.4, seed, 0.5, biome, mode));
  const leave = Math.abs(slopeAt(obstacle.x + obstacle.hx + 1.4, seed, 0.5, biome, mode));
  const local = Math.abs(slopeAt(obstacle.x, seed, 0.5, biome, mode));
  const combined =
    obstacle.kind === 'ramp' ? Math.abs(Math.tan(obstacle.angle)) : local + obstacle.rise / Math.max(0.4, obstacle.hx * 2);
  const leaveSlope = slopeAt(obstacle.x + obstacle.hx + 1.4, seed, 0.5, biome, mode);
  if ((obstacle.kind === 'log' || obstacle.kind === 'rock' || obstacle.kind === 'ramp') && leaveSlope < -0.16) return false;
  let aheadClimb = 0;
  for (let dx = 1.2; dx <= 6.4; dx += 1.2) {
    aheadClimb = Math.max(aheadClimb, slopeAt(obstacle.x + dx, seed, 0.4, biome, mode));
  }
  if (obstacle.solid && aheadClimb > 0.28) return false;
  let nearbyClimb = 0;
  let nearbyDrop = 0;
  for (let dx = -6; dx <= 8; dx += 1) {
    const nearby = slopeAt(obstacle.x + dx, seed, 0.4, biome, mode);
    nearbyClimb = Math.max(nearbyClimb, nearby);
    nearbyDrop = Math.min(nearbyDrop, nearby);
  }
  const career = CAREER_SEEDS.includes(seed);
  if (!career && obstacle.solid && (nearbyClimb > 0.22 || nearbyDrop < -0.18)) return false;
  if (obstacle.kind === 'ferry') {
    const left = heightAt(obstacle.x - obstacle.hx, seed, biome, mode);
    const right = heightAt(obstacle.x + obstacle.hx, seed, biome, mode);
    if (Math.abs(right - left) > 0.34 || local > 0.12) return false;
    let approachClimb = 0;
    for (let dx = 2; dx <= 10; dx += 1) {
      approachClimb = Math.max(approachClimb, slopeAt(obstacle.x - dx, seed, 0.4, biome, mode));
    }
    const ferryLeave = slopeAt(obstacle.x + obstacle.hx + 2.2, seed, 0.4, biome, mode);
    if (career) {
      if (approachClimb > 0.22 || ferryLeave < -0.18) return false;
    } else if (approachClimb > 0.14 || ferryLeave < -0.14 || nearbyClimb > 0.12 || nearbyDrop < -0.12) {
      return false;
    }
  }
  let chordError = 0;
  if (obstacle.kind === 'ramp') {
    const mid = heightAt(obstacle.x, seed, biome, mode);
    const chord = (obstacle.startY + obstacle.endY) * 0.5;
    chordError = mid - chord;
  }
  return (
    Math.abs(ahead - here) < OBSTACLE_LIMITS.maxHeightDelta &&
    approach <= OBSTACLE_LIMITS.maxPlacementSlope + 0.06 &&
    leave <= OBSTACLE_LIMITS.maxPlacementSlope + 0.06 &&
    local <= OBSTACLE_LIMITS.maxPlacementSlope &&
    combined <= OBSTACLE_LIMITS.maxCombinedSlope &&
    obstacle.rise <= envelope.maxObstacleRise + 0.02 &&
    local <= Math.min(OBSTACLE_LIMITS.maxPlacementSlope, envelope.maxGrade) &&
    chordError <= OBSTACLE_LIMITS.maxChordError
  );
}

/** Speed in m/s a monster truck needs to flatten what other vehicles climb over. */
const CRUSH_SPEED = 6;

/** A log or rock right under the front wheels of a moving monster truck. */
export function crushable(obstacle: Obstacle, x: number, speed: number): boolean {
  return (obstacle.kind === 'log' || obstacle.kind === 'rock') && speed > CRUSH_SPEED && obstacle.x - x > 0.4 && obstacle.x - x < 2.6;
}

export function obstacleSignature(obstacle: Obstacle): string {
  return [
    obstacle.kind,
    obstacle.x.toFixed(3),
    obstacle.hx.toFixed(3),
    obstacle.hy.toFixed(3),
    obstacle.hz.toFixed(3),
    obstacle.radius.toFixed(3),
    obstacle.solid ? '1' : '0',
    obstacle.rise.toFixed(3),
    obstacle.launch ? 'launch' : 'ramp',
    obstacle.z.toFixed(2),
  ].join(':');
}

export function ferryHeight(obstacle: Obstacle, elapsed: number): number {
  return obstacle.startY + obstacle.rise * Math.sin(elapsed * obstacle.angle + obstacle.radius);
}

export function quatFromAxisAngle(ax: number, ay: number, az: number, angle: number): { x: number; y: number; z: number; w: number } {
  const half = angle * 0.5;
  const s = Math.sin(half);
  return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(half) };
}
