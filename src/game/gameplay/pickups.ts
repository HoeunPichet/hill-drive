import { CHUNK_LENGTH, FUEL_PICKUP_AMOUNT, PICKUP_MAX_SLOPE, PICKUP_RADIUS } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { heightAt, slopeAt } from '../terrain/height';
import { obstaclesForChunk } from '../terrain/obstacles';
import { hash2 } from '../terrain/rng';

export type PickupKind = 'coin' | 'fuel';

export interface Pickup {
  id: string;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

function clearOfObstacles(x: number, chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId): boolean {
  for (const obstacle of obstaclesForChunk(chunkIndex, seed, biome, mode)) {
    if (!obstacle.solid) continue;
    if (Math.abs(x - obstacle.x) < Math.max(1.6, obstacle.hx + 1.1)) return false;
  }
  return true;
}

function fairX(start: number, seed: number, salt: number, biome: BiomeId, mode: ModeId): number {
  const chunkIndex = Math.floor(start / CHUNK_LENGTH);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const x = start + 3 + hash2(salt + attempt * 13, seed + 11) * (CHUNK_LENGTH - 6);
    if (Math.abs(slopeAt(x, seed, 0.4, biome, mode)) <= PICKUP_MAX_SLOPE && clearOfObstacles(x, chunkIndex, seed, biome, mode)) {
      return x;
    }
  }
  let bestX = start + CHUNK_LENGTH * 0.5;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 8; i += 1) {
    const x = start + 3 + i * ((CHUNK_LENGTH - 6) / 7);
    const slope = Math.abs(slopeAt(x, seed, 0.4, biome, mode));
    const blocked = clearOfObstacles(x, chunkIndex, seed, biome, mode) ? 0 : 2;
    const score = slope + blocked;
    if (score < bestScore) {
      bestScore = score;
      bestX = x;
    }
  }
  return bestX;
}

function chunkHasFuel(chunkIndex: number, seed: number): boolean {
  if (chunkIndex < 1) return false;
  if (hash2(chunkIndex, seed + 404) > 0.38) return true;
  if (chunkIndex % 3 !== 0) return false;
  const prev1 = chunkIndex - 1 >= 1 && hash2(chunkIndex - 1, seed + 404) > 0.38;
  const prev2 = chunkIndex - 2 >= 1 && hash2(chunkIndex - 2, seed + 404) > 0.38;
  return !prev1 && !prev2;
}

export function pickupsForChunk(
  chunkIndex: number,
  seed: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
): Pickup[] {
  if (chunkIndex < 1) return [];
  const start = chunkIndex * CHUNK_LENGTH;
  const items: Pickup[] = [];
  const coinCount = 2 + Math.floor(hash2(chunkIndex, seed + 3) * 3);
  for (let i = 0; i < coinCount; i += 1) {
    const x = fairX(start, seed, chunkIndex * 17 + i, biome, mode);
    const y = heightAt(x, seed, biome, mode) + 1.15 + hash2(chunkIndex * 31 + i, seed + 21) * 0.45;
    items.push({
      id: `c-${chunkIndex}-${i}`,
      kind: 'coin',
      x,
      y,
      z: 0,
      collected: false,
    });
  }
  if (chunkHasFuel(chunkIndex, seed)) {
    const x = fairX(start, seed, chunkIndex + 505, biome, mode);
    items.push({
      id: `f-${chunkIndex}`,
      kind: 'fuel',
      x,
      y: heightAt(x, seed, biome, mode) + 1.2,
      z: 0,
      collected: false,
    });
  }
  return items;
}

export function collectNearby(
  pickups: Pickup[],
  x: number,
  y: number,
  collectedIds: Set<string>,
): { coins: number; fuel: number } {
  let coins = 0;
  let fuel = 0;
  const r2 = PICKUP_RADIUS * PICKUP_RADIUS;
  for (const pickup of pickups) {
    if (pickup.collected || collectedIds.has(pickup.id)) continue;
    const dx = pickup.x - x;
    const dy = pickup.y - y;
    if (dx * dx + dy * dy <= r2) {
      pickup.collected = true;
      collectedIds.add(pickup.id);
      if (pickup.kind === 'coin') coins += 1;
      else fuel += FUEL_PICKUP_AMOUNT;
    }
  }
  return { coins, fuel };
}
