import { describe, expect, it } from 'vitest';
import { DEFAULT_SEED } from '../../src/shared/config';
import { heightAt, slopeAt } from '../../src/game/terrain/height';
import { obstacleIsFair, obstaclesForChunk } from '../../src/game/terrain/obstacles';

describe('default countryside obstacles', () => {
  it('keeps default adventure obstacles fair and after the opening', () => {
    const unfair: string[] = [];
    for (let chunk = 0; chunk < 24; chunk += 1) {
      for (const obstacle of obstaclesForChunk(chunk, DEFAULT_SEED, 'countryside', 'adventure')) {
        expect(chunk).toBeGreaterThanOrEqual(2);
        expect(obstacle.x).toBeGreaterThan(48);
        if (!obstacleIsFair(obstacle, DEFAULT_SEED, 'countryside', 'adventure')) {
          unfair.push(`${chunk}:${obstacle.kind}@${obstacle.x.toFixed(1)}`);
        }
      }
    }
    expect(unfair).toEqual([]);
  });

  it('records slope near the soak stall distance', () => {
    const slope = slopeAt(226, DEFAULT_SEED, 0.5, 'countryside', 'adventure');
    const height = heightAt(226, DEFAULT_SEED, 'countryside', 'adventure');
    expect(Number.isFinite(slope)).toBe(true);
    expect(Number.isFinite(height)).toBe(true);
  });
});
