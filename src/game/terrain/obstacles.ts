import { CHUNK_LENGTH } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { CAREER_CHALLENGES } from '../progression/career';
import { courseEnvelope } from './envelopes';
import { heightAt, slopeAt } from './height';
import { hash2 } from './rng';

export type ObstacleKind = 'log' | 'rock' | 'ramp' | 'puddle' | 'ferry';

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
  ferryHalfLength: 1.85,
  ferryHalfHeight: 0.07,
  ferryHalfWidth: 1.28,
  ferryAmplitude: 0.12,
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
  if (kind === 'ferry') {
    const phase = hash2(chunkIndex, seed + 741) * Math.PI * 2;
    const left = heightAt(x - OBSTACLE_LIMITS.ferryHalfLength, seed, biome, mode);
    const right = heightAt(x + OBSTACLE_LIMITS.ferryHalfLength, seed, biome, mode);
    const deckY = Math.max(ground, left, right) + 0.06;
    return {
      id: `o-${chunkIndex}`,
      kind,
      x,
      y: deckY,
      z: 0,
      hx: OBSTACLE_LIMITS.ferryHalfLength,
      hy: OBSTACLE_LIMITS.ferryHalfHeight,
      hz: OBSTACLE_LIMITS.ferryHalfWidth,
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
  const envelope = courseEnvelope(seed, mode, biome);
  const ahead = heightAt(obstacle.x + 6, seed, biome, mode);
  const here = heightAt(obstacle.x, seed, biome, mode);
  const approach = Math.abs(slopeAt(obstacle.x - obstacle.hx - 1.4, seed, 0.5, biome, mode));
  const leave = Math.abs(slopeAt(obstacle.x + obstacle.hx + 1.4, seed, 0.5, biome, mode));
  const local = Math.abs(slopeAt(obstacle.x, seed, 0.5, biome, mode));
  const combined =
    obstacle.kind === 'ramp' ? Math.abs(Math.tan(obstacle.angle)) : local + obstacle.rise / Math.max(0.4, obstacle.hx * 2);
  if (obstacle.kind === 'ferry') {
    const left = heightAt(obstacle.x - obstacle.hx, seed, biome, mode);
    const right = heightAt(obstacle.x + obstacle.hx, seed, biome, mode);
    if (Math.abs(right - left) > 0.34 || local > 0.12) return false;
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

export function ferryHeight(obstacle: Obstacle, elapsed: number): number {
  return obstacle.startY + obstacle.rise * Math.sin(elapsed * obstacle.angle + obstacle.radius);
}

export function quatFromAxisAngle(ax: number, ay: number, az: number, angle: number): { x: number; y: number; z: number; w: number } {
  const half = angle * 0.5;
  const s = Math.sin(half);
  return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(half) };
}
