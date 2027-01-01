import { CHUNK_LENGTH, CHUNKS_AHEAD, CHUNKS_BEHIND } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';


export function chunkIndexAt(x: number): number {
  return Math.floor(x / CHUNK_LENGTH);
}

export function courseChunkSignature(seed: number, biome: BiomeId, mode: ModeId): string {
  return `${seed}:${biome}:${mode}`;
}

export function activeChunkRange(x: number): { min: number; max: number } {
  const current = Math.max(0, chunkIndexAt(x));
  return {
    min: Math.max(0, current - CHUNKS_BEHIND),
    max: current + CHUNKS_AHEAD,
  };
}

export function activeChunkIndices(x: number): number[] {
  return activeChunkIndicesForSpan(x, x);
}

export function activeChunkIndicesForSpan(minX: number, maxX: number): number[] {
  const lead = Math.max(minX, maxX);
  const trail = Math.min(minX, maxX);
  const min = Math.max(0, chunkIndexAt(trail) - CHUNKS_BEHIND);
  const max = chunkIndexAt(lead) + CHUNKS_AHEAD;
  const ids: number[] = [];
  for (let i = min; i <= max; i += 1) ids.push(i);
  return ids;
}

export function isChunkCountBounded(count: number, span = 0): boolean {
  const extra = Math.max(0, Math.ceil(span / CHUNK_LENGTH));
  return count <= CHUNKS_AHEAD + CHUNKS_BEHIND + 1 + extra;
}

export function chunksCoveringDistance(distance: number): number {
  return Math.ceil((6 + Math.max(0, distance)) / CHUNK_LENGTH) + 2;
}
