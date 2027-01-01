import { DEFAULT_SEED } from '../../shared/config';
import type { BiomeId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { chunksCoveringDistance } from '../terrain/chunks';
import { inspectCourse, starterFitsCourse } from '../terrain/director';
import { RACE_MAX_DISTANCE, RACE_SEED_SALT } from './config';

export function defaultRaceSeed(biome: BiomeId): number {
  return (DEFAULT_SEED + BIOMES[biome].seedSalt + RACE_SEED_SALT) >>> 0;
}

export function raceInspectChunks(distance = RACE_MAX_DISTANCE): number {
  return chunksCoveringDistance(distance);
}

export function raceCourseOk(seed: number, biome: BiomeId, distance = RACE_MAX_DISTANCE): boolean {
  const directed = inspectCourse(seed, biome, 'race', raceInspectChunks(distance));
  return directed.validation.ok && starterFitsCourse(seed, 'race', biome);
}

export function resolveRaceSeed(biome: BiomeId, requested: number | null | undefined, distance = RACE_MAX_DISTANCE): number {
  if (typeof requested === 'number' && Number.isFinite(requested) && raceCourseOk(requested >>> 0, biome, distance)) {
    return requested >>> 0;
  }
  const fallback = defaultRaceSeed(biome);
  if (raceCourseOk(fallback, biome, distance)) return fallback;
  return pickFreshRaceSeed(biome, fallback, distance);
}

export function pickFreshRaceSeed(biome: BiomeId, previous: number | null, distance = RACE_MAX_DISTANCE): number {
  const origin = ((previous ?? defaultRaceSeed(biome)) + 7919) >>> 0;
  for (let i = 0; i < 64; i += 1) {
    const seed = (origin + i * 104729) >>> 0;
    if (seed !== previous && raceCourseOk(seed, biome, distance)) return seed;
  }
  return defaultRaceSeed(biome);
}
