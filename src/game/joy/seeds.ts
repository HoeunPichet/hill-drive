import { DEFAULT_SEED } from '../../shared/config';
import type { BiomeId, ModeId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { starterFitsCourse } from '../terrain/director';
import { validateCourse } from '../terrain/validate';
import { encountersForCourse } from './director';
import type { EncounterKind } from './state';
import { themeFor, type ThemeId } from './themes';

const MAX_COURSE_RESULTS = 96;
const courseResults = new Map<string, boolean>();

export function defaultAdventureSeed(biome: BiomeId): number {
  return (DEFAULT_SEED + BIOMES[biome].seedSalt) >>> 0;
}

export function courseOk(seed: number, biome: BiomeId, mode: ModeId): boolean {
  const key = `${seed >>> 0}:${biome}:${mode}`;
  const known = courseResults.get(key);
  if (known !== undefined) return known;
  const ok = validateCourse(seed >>> 0, biome, mode, mode === 'adventure' ? 16 : 22).ok && starterFitsCourse(seed >>> 0, mode, biome);
  if (courseResults.size >= MAX_COURSE_RESULTS) courseResults.delete(courseResults.keys().next().value!);
  courseResults.set(key, ok);
  return ok;
}

export function adventureCourseOk(seed: number, biome: BiomeId): boolean {
  return courseOk(seed, biome, 'adventure');
}

/** First valid course at or after a wanted seed. A dated or staged activity gets the same one on every start. */
export function courseSeedFrom(wanted: number, biome: BiomeId, mode: ModeId): number {
  for (let i = 0; i < 48; i += 1) {
    const seed = (wanted + i * 7907) >>> 0;
    if (courseOk(seed, biome, mode)) return seed;
  }
  return defaultAdventureSeed(biome);
}

export function resolveAdventureSeed(biome: BiomeId, requested: number | null | undefined): number {
  if (typeof requested === 'number' && Number.isFinite(requested) && adventureCourseOk(requested >>> 0, biome)) {
    return requested >>> 0;
  }
  const fallback = defaultAdventureSeed(biome);
  if (adventureCourseOk(fallback, biome)) return fallback;
  return pickFreshAdventureSeed(biome, fallback);
}

/**
 * A new valid ridge. It has a theme the player has not just seen, and opens with different goals from the last run when one
 * of the next few seeds allows it.
 */
export function pickFreshAdventureSeed(biome: BiomeId, previous: number | null, recent: EncounterKind[] = [], avoid: ThemeId[] = []): number {
  let spare: number | null = null;
  const origin = ((previous ?? defaultAdventureSeed(biome)) + 6151) >>> 0;
  for (let i = 0; i < 64; i += 1) {
    const seed = (origin + i * 97327) >>> 0;
    const theme = themeFor(seed, biome);
    // Cheaper than a course check, so it goes first.
    if (i < 40 && avoid.includes(theme.id)) continue;
    if (seed === previous || !adventureCourseOk(seed, biome)) continue;
    spare ??= seed;
    const opening = encountersForCourse(seed, biome, 'adventure', { distance: 420, theme }).map((item) => item.kind);
    if (opening.slice(0, 3).join() !== recent.slice(0, 3).join()) return seed;
    if (i > 44) break;
  }
  return spare ?? defaultAdventureSeed(biome);
}
