import { CHUNK_LENGTH, FUEL_PICKUP_AMOUNT, PICKUP_MAX_SLOPE, PICKUP_RADIUS } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { heightAt, slopeAt } from '../terrain/height';
import { obstaclesForChunk } from '../terrain/obstacles';
import { hash2 } from '../terrain/rng';

import type { PowerUpKind } from '../specials/powerups';

export type PickupKind = 'coin' | 'fuel' | 'item' | 'cache';

export interface Pickup {
  id: string;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  /** Fuel cans only. Missing means a standard can. */
  amount?: number;
  /** Arcade item in the box. */
  item?: PowerUpKind;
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

const ADVENTURE_FUEL_CHUNKS = 6;
const ADVENTURE_FUEL_AMOUNT = 14;
/** Small enough that coasting between cans cannot keep an empty vehicle going. */
const ADVENTURE_FUEL_FLOOR = 3;

/**
 * Endless Adventure keeps the cans evenly spaced but fills them less the farther they stand.
 * A full-throttle run burns more than a can holds from the first one on, so throttle control and upgrades decide how far it goes.
 */
export function fuelInCan(x: number, mode: ModeId): number {
  if (mode !== 'adventure') return FUEL_PICKUP_AMOUNT;
  return Math.max(ADVENTURE_FUEL_FLOOR, ADVENTURE_FUEL_AMOUNT - Math.floor(x / 150));
}

function chunkHasFuel(chunkIndex: number, seed: number, mode: ModeId): boolean {
  if (chunkIndex < 1) return false;
  if (mode === 'adventure') return chunkIndex % ADVENTURE_FUEL_CHUNKS === 0;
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
  if (chunkHasFuel(chunkIndex, seed, mode)) {
    const x = fairX(start, seed, chunkIndex + 505, biome, mode);
    items.push({
      id: `f-${chunkIndex}`,
      kind: 'fuel',
      x,
      y: heightAt(x, seed, biome, mode) + 1.2,
      z: 0,
      collected: false,
      amount: fuelInCan(x, mode),
    });
  }
  return items;
}

/** Rivals pass `ownsPickups = false` so they collect on their own sheet without removing the player's pickups. */
/** Generous, so that aiming at a coin is enough to get it. */
const PICKUP_SIDE = 1.5;

export function collectNearby(
  pickups: Pickup[],
  x: number,
  y: number,
  collectedIds: Set<string>,
  ownsPickups = true,
  /** Reach for coins and fuel. Item boxes keep the usual one. */
  reach = PICKUP_RADIUS,
  /** Place across the road, for runs that are steered. Without it everything lies in the one line. */
  z: number | null = null,
): { coins: number; fuel: number; item: PowerUpKind | null } {
  let coins = 0;
  let fuel = 0;
  let item: PowerUpKind | null = null;
  for (const pickup of pickups) {
    if ((ownsPickups && pickup.collected) || collectedIds.has(pickup.id)) continue;
    // A cache is opened by rolling past slowly, not by touching it.
    if (pickup.kind === 'cache') continue;
    if (z != null && Math.abs(pickup.z - z) > PICKUP_SIDE + reach - PICKUP_RADIUS) continue;
    const dx = pickup.x - x;
    const dy = pickup.y - y;
    const range = pickup.kind === 'item' ? PICKUP_RADIUS : reach;
    if (dx * dx + dy * dy <= range * range) {
      if (ownsPickups) pickup.collected = true;
      collectedIds.add(pickup.id);
      if (pickup.kind === 'coin') coins += 1;
      else if (pickup.kind === 'item') item = pickup.item ?? null;
      else fuel += pickup.amount ?? FUEL_PICKUP_AMOUNT;
    }
  }
  return { coins, fuel, item };
}
