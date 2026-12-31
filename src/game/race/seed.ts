import { DEFAULT_SEED } from '../../shared/config';
import type { BiomeId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { inspectCourse, starterFitsCourse } from '../terrain/director';
import { RACE_SEED_SALT } from './config';

export function defaultRaceSeed(biome: BiomeId): number {
  return (DEFAULT_SEED + BIOMES[biome].seedSalt + RACE_SEED_SALT) >>> 0;
}

export function raceCourseOk(seed: number, biome: BiomeId): boolean {
  const directed = inspectCourse(seed, biome, 'race', 12);
  return directed.validation.ok && starterFitsCourse(seed, 'race', biome);
}

export function resolveRaceSeed(biome: BiomeId, requested: number | null | undefined): number {
  if (typeof requested === 'number' && Number.isFinite(requested) && raceCourseOk(requested >>> 0, biome)) {
    return requested >>> 0;
  }
  const fallback = defaultRaceSeed(biome);
  if (raceCourseOk(fallback, biome)) return fallback;
  return pickFreshRaceSeed(biome, fallback);
}

export function pickFreshRaceSeed(biome: BiomeId, previous: number | null): number {
  const origin = ((previous ?? defaultRaceSeed(biome)) + 7919) >>> 0;
  for (let i = 0; i < 64; i += 1) {
    const seed = (origin + i * 104729) >>> 0;
    if (seed !== previous && raceCourseOk(seed, biome)) return seed;
  }
  return defaultRaceSeed(biome);
}
