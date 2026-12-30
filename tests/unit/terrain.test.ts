import { describe, expect, it } from 'vitest';
import { CHUNK_LENGTH } from '../../src/shared/config';
import { activeChunkIndices, isChunkCountBounded } from '../../src/game/terrain/chunks';
import { heightAt, slopeAt } from '../../src/game/terrain/height';
import { chunkSeamHeights } from '../../src/game/terrain/mesh';

describe('terrain generation', () => {
  it('is deterministic for a given seed', () => {
    const seed = 12345;
    const samples = [0, 12.5, 40, 88.2, 240, 512];
    for (const x of samples) {
      expect(heightAt(x, seed)).toBe(heightAt(x, seed));
    }
  });

  it('changes with seed', () => {
    expect(heightAt(180, 1)).not.toBe(heightAt(180, 2));
  });

  it('keeps the opening stretch safe and nearly flat', () => {
    const seed = 99;
    for (let x = 0; x <= 20; x += 2) {
      expect(Math.abs(heightAt(x, seed) - heightAt(0, seed))).toBeLessThan(0.35);
    }
  });

  it('matches chunk seams', () => {
    const seed = 7;
    for (let i = 0; i < 8; i += 1) {
      const seam = chunkSeamHeights(i, seed);
      const next = chunkSeamHeights(i + 1, seed);
      expect(seam.right).toBeCloseTo(next.left, 8);
      expect(seam.right).toBeCloseTo(heightAt((i + 1) * CHUNK_LENGTH, seed), 8);
    }
  });

  it('keeps slopes within a climbable bound', () => {
    const seed = 42;
    for (let x = 0; x < 600; x += 3) {
      expect(Math.abs(slopeAt(x, seed))).toBeLessThan(1.15);
    }
  });

  it('keeps active chunks bounded', () => {
    const ids = activeChunkIndices(400);
    expect(isChunkCountBounded(ids.length)).toBe(true);
    expect(ids[0]).toBeGreaterThanOrEqual(0);
  });
});
