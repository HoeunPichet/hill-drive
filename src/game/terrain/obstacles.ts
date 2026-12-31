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
  solid: boolean;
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
  if (Math.abs(slopeAt(x, seed, 0.5, biome, mode)) > 0.55) return [];
  const y = heightAt(x, seed, biome, mode);
  const kind = pickKind(biome, hash2(chunkIndex, seed + 719));
  const placed =
    kind === 'puddle'
      ? { id: `o-${chunkIndex}`, kind, x, y: y + 0.04, z: 0, hx: 1.4, hy: 0.04, hz: 1.6, solid: false }
      : kind === 'ramp'
        ? { id: `o-${chunkIndex}`, kind, x, y: y + 0.28, z: 0, hx: 1.5, hy: 0.28, hz: 1.3, solid: true }
        : kind === 'log'
          ? { id: `o-${chunkIndex}`, kind, x, y: y + 0.22, z: 0, hx: 0.9, hy: 0.22, hz: 1.5, solid: true }
          : { id: `o-${chunkIndex}`, kind: 'rock' as const, x, y: y + 0.32, z: 0, hx: 0.55, hy: 0.32, hz: 0.55, solid: true };
  return obstacleIsFair(placed, seed, biome, mode) ? [placed] : [];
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
  return Math.abs(ahead - here) < 2.4 && obstacle.hy <= 0.4;
}
