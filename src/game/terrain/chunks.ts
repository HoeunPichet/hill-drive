import { CHUNK_LENGTH, CHUNKS_AHEAD, CHUNKS_BEHIND } from '../../shared/config';

export function chunkIndexAt(x: number): number {
  return Math.floor(x / CHUNK_LENGTH);
}

export function activeChunkRange(x: number): { min: number; max: number } {
  const current = Math.max(0, chunkIndexAt(x));
  return {
    min: Math.max(0, current - CHUNKS_BEHIND),
    max: current + CHUNKS_AHEAD,
  };
}

export function activeChunkIndices(x: number): number[] {
  const { min, max } = activeChunkRange(x);
  const ids: number[] = [];
  for (let i = min; i <= max; i += 1) ids.push(i);
  return ids;
}

export function isChunkCountBounded(count: number): boolean {
  return count <= CHUNKS_AHEAD + CHUNKS_BEHIND + 1;
}
