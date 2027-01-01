import { DEFAULT_SEED } from '../../shared/config';
import type { BiomeId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { starterFitsCourse } from '../terrain/director';
import { validateCourse } from '../terrain/validate';

const MAX_COURSE_RESULTS = 96;
const courseResults = new Map<string, boolean>();

export function defaultAdventureSeed(biome: BiomeId): number {
  return (DEFAULT_SEED + BIOMES[biome].seedSalt) >>> 0;
}

export function adventureCourseOk(seed: number, biome: BiomeId): boolean {
  const key = `${seed >>> 0}:${biome}`;
  const known = courseResults.get(key);
  if (known !== undefined) return known;
  const ok = validateCourse(seed >>> 0, biome, 'adventure', 16).ok && starterFitsCourse(seed >>> 0, 'adventure', biome);
  if (courseResults.size >= MAX_COURSE_RESULTS) courseResults.delete(courseResults.keys().next().value!);
  courseResults.set(key, ok);
  return ok;
}

export function resolveAdventureSeed(biome: BiomeId, requested: number | null | undefined): number {
  if (typeof requested === 'number' && Number.isFinite(requested) && adventureCourseOk(requested >>> 0, biome)) {
    return requested >>> 0;
  }
  const fallback = defaultAdventureSeed(biome);
  if (adventureCourseOk(fallback, biome)) return fallback;
  return pickFreshAdventureSeed(biome, fallback);
}

export function pickFreshAdventureSeed(biome: BiomeId, previous: number | null): number {
  const origin = ((previous ?? defaultAdventureSeed(biome)) + 6151) >>> 0;
  for (let i = 0; i < 64; i += 1) {
    const seed = (origin + i * 97327) >>> 0;
    if (seed !== previous && adventureCourseOk(seed, biome)) return seed;
  }
  return defaultAdventureSeed(biome);
}
