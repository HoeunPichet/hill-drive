import { CHUNK_LENGTH } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { heightAt, slopeAt } from './height';
import { hash2 } from './rng';

export type ObstacleKind = 'log' | 'rock' | 'ramp' | 'puddle';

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
};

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

export function obstaclesForChunk(
  chunkIndex: number,
  seed: number,
  biome: BiomeId,
  mode: ModeId = 'adventure',
): Obstacle[] {
  if (chunkIndex < 2 || mode === 'practice') return [];
  if ([101, 111, 121, 131, 211, 221, 231, 241, 311, 321, 331, 341].includes(seed)) return [];
  const start = chunkIndex * CHUNK_LENGTH;
  const roll = hash2(chunkIndex, seed + 701);
  if (roll < 0.42) return [];
  const x = start + 8 + hash2(chunkIndex, seed + 709) * 8;
  if (Math.abs(slopeAt(x, seed, 0.5, biome, mode)) > OBSTACLE_LIMITS.maxPlacementSlope) return [];
  const kind = pickKind(biome, hash2(chunkIndex, seed + 719));
  const placed = makeObstacle(chunkIndex, kind, x, seed, biome, mode);
  return obstacleIsFair(placed, seed, biome, mode) ? [placed] : [];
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
    return {
      id: `o-${chunkIndex}`,
      kind,
      x,
      y: ground + 0.04,
      z: 0,
      hx: 1.4,
      hy: 0.04,
      hz: 1.6,
      angle: 0,
      radius: OBSTACLE_LIMITS.puddleRadius,
      rise: 0,
      startY: ground,
      endY: ground,
      solid: false,
    };
  }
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
      hz: OBSTACLE_LIMITS.rampHalfWidth,
      angle: Math.atan2(endY + rise - startY, hx * 2),
      radius: 0,
      rise,
      startY,
      endY,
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
      hz: OBSTACLE_LIMITS.logHalfLength,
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
    hz: radius,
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
  const ahead = heightAt(obstacle.x + 6, seed, biome, mode);
  const here = heightAt(obstacle.x, seed, biome, mode);
  const approach = Math.abs(slopeAt(obstacle.x - obstacle.hx - 1.4, seed, 0.5, biome, mode));
  const leave = Math.abs(slopeAt(obstacle.x + obstacle.hx + 1.4, seed, 0.5, biome, mode));
  const local = Math.abs(slopeAt(obstacle.x, seed, 0.5, biome, mode));
  const combined =
    obstacle.kind === 'ramp' ? Math.abs(Math.tan(obstacle.angle)) : local + obstacle.rise / Math.max(0.4, obstacle.hx * 2);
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
    obstacle.rise <= 0.26 &&
    chordError <= OBSTACLE_LIMITS.maxChordError
  );
}

export function quatFromAxisAngle(ax: number, ay: number, az: number, angle: number): { x: number; y: number; z: number; w: number } {
  const half = angle * 0.5;
  const s = Math.sin(half);
  return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(half) };
}
