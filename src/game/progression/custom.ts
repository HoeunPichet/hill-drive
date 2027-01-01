import type { BiomeId, CustomChallenge, ModeId } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { validateCourse } from '../terrain/validate';

export const CUSTOM_CHALLENGE_CAP = 8;
export const CUSTOM_SEED_MIN = 1;
export const CUSTOM_SEED_MAX = 99999;

const BIOME_IDS = new Set(Object.keys(BIOMES));
const MODE_IDS = new Set<ModeId>(['adventure', 'challenge', 'time-trial']);

export function clampCustomSeed(seed: number): number {
  if (!Number.isFinite(seed)) return CUSTOM_SEED_MIN;
  return Math.min(CUSTOM_SEED_MAX, Math.max(CUSTOM_SEED_MIN, Math.floor(seed)));
}

const MAX_COURSE_RESULTS = 64;
const courseResults = new Map<string, boolean>();

/** Saves re-parse local courses on every write, so each course is validated once per session. */
function localCourseOk(seed: number, biome: BiomeId, mode: ModeId): boolean {
  const key = `${seed}:${biome}:${mode}`;
  const known = courseResults.get(key);
  if (known !== undefined) return known;
  const ok = validateCourse(seed, biome, mode, 12).ok;
  if (courseResults.size >= MAX_COURSE_RESULTS) courseResults.delete(courseResults.keys().next().value!);
  courseResults.set(key, ok);
  return ok;
}

export function makeCustomChallenge(biome: BiomeId, mode: ModeId, seed: number): CustomChallenge | null {
  if (!BIOME_IDS.has(biome) || !MODE_IDS.has(mode)) return null;
  const safeSeed = clampCustomSeed(seed);
  if (!localCourseOk(safeSeed, biome, mode)) return null;
  return {
    id: `local-${biome}-${mode}-${safeSeed}`,
    name: `Local ${BIOMES[biome].name} ${safeSeed}`,
    biome,
    mode,
    seed: safeSeed,
  };
}

export function parseCustomChallenges(value: unknown): CustomChallenge[] {
  if (!Array.isArray(value)) return [];
  const items: CustomChallenge[] = [];
  for (const raw of value.slice(0, CUSTOM_CHALLENGE_CAP)) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const biome = typeof entry.biome === 'string' && BIOME_IDS.has(entry.biome) ? (entry.biome as BiomeId) : null;
    const mode = typeof entry.mode === 'string' && MODE_IDS.has(entry.mode as ModeId) ? (entry.mode as ModeId) : null;
    const seed = clampCustomSeed(Number(entry.seed));
    if (!biome || !mode) continue;
    const made = makeCustomChallenge(biome, mode, seed);
    if (!made) continue;
    if (items.some((item) => item.id === made.id)) continue;
    items.push(made);
  }
  return items;
}

export function upsertCustomChallenge(list: CustomChallenge[], next: CustomChallenge): CustomChallenge[] {
  const without = list.filter((item) => item.id !== next.id);
  return [next, ...without].slice(0, CUSTOM_CHALLENGE_CAP);
}
