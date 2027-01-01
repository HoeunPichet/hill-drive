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

const MAX_COURSE_RESULTS = 128;
const courseResults = new Map<string, boolean>();

/** Validation is a pure function of its inputs, and one race start asks for the same answer several times. */
export function raceCourseOk(seed: number, biome: BiomeId, distance = RACE_MAX_DISTANCE): boolean {
  const key = `${seed}:${biome}:${raceInspectChunks(distance)}`;
  const known = courseResults.get(key);
  if (known !== undefined) return known;
  const directed = inspectCourse(seed, biome, 'race', raceInspectChunks(distance));
  const ok = directed.validation.ok && starterFitsCourse(seed, 'race', biome);
  if (courseResults.size >= MAX_COURSE_RESULTS) courseResults.delete(courseResults.keys().next().value!);
  courseResults.set(key, ok);
  return ok;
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
