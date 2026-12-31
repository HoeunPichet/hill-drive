import { describe, expect, it } from 'vitest';
import { DEFAULT_SEED } from '../../src/shared/config';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import type { BiomeId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

describe('terrain mesh slopes', () => {
  it('keeps adjacent 1 m samples within each biome slope cap', () => {
    for (const biome of BIOME_IDS) {
      const cap = BIOMES[biome].maxSlope + 0.08;
      for (let x = 1; x < 720; x += 1) {
        const slope = heightAt(x, DEFAULT_SEED, biome, 'adventure') - heightAt(x - 1, DEFAULT_SEED, biome, 'adventure');
        expect(Math.abs(slope), `${biome} x=${x}`).toBeLessThanOrEqual(cap);
      }
    }
  });
});
