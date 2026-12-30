import { CHUNK_LENGTH, FUEL_PICKUP_AMOUNT, PICKUP_RADIUS } from '../../shared/config';
import { heightAt } from '../terrain/height';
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

export function pickupsForChunk(chunkIndex: number, seed: number): Pickup[] {
  if (chunkIndex < 1) return [];
  const start = chunkIndex * CHUNK_LENGTH;
  const items: Pickup[] = [];
  const coinCount = 2 + Math.floor(hash2(chunkIndex, seed + 3) * 3);
  for (let i = 0; i < coinCount; i += 1) {
    const x = start + 3 + hash2(chunkIndex * 17 + i, seed + 11) * (CHUNK_LENGTH - 6);
    const y = heightAt(x, seed) + 1.15 + hash2(chunkIndex * 31 + i, seed + 21) * 0.55;
    items.push({
      id: `c-${chunkIndex}-${i}`,
      kind: 'coin',
      x,
      y,
      z: 0,
      collected: false,
    });
  }
  if (hash2(chunkIndex, seed + 404) > 0.38) {
    const x = start + 6 + hash2(chunkIndex, seed + 505) * (CHUNK_LENGTH - 12);
    items.push({
      id: `f-${chunkIndex}`,
      kind: 'fuel',
      x,
      y: heightAt(x, seed) + 1.2,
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
