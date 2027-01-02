import type { BiomeId } from '../../src/shared/types';
import { pickFreshAdventureSeed } from '../../src/game/joy/seeds';

/** Ridges a player would meet in a row, per environment. */
export function courseForkSeeds(each: number): { biome: BiomeId; seed: number }[] {
  const out: { biome: BiomeId; seed: number }[] = [];
  for (const biome of ['countryside', 'desert', 'snow', 'jungle', 'volcanic'] as BiomeId[]) {
    let seed: number | null = null;
    for (let i = 0; i < each; i += 1) {
      seed = pickFreshAdventureSeed(biome, seed);
      out.push({ biome, seed });
    }
  }
  return out;
}
