import type { BiomeId, ModeId, SaveData } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { validateCourse } from '../terrain/validate';
import { raceCourseOk } from '../race/seed';
import { RACE_MAX_DISTANCE, RACE_MIN_DISTANCE, validateRaceDistance } from '../race/config';
import { CUSTOM_SEED_MAX, CUSTOM_SEED_MIN, clampCustomSeed } from '../progression/custom';
import { GRAVITY } from '../../shared/config';
import type { GravityPreset, LabConfig, LabWeather } from './state';
import { LAB_CONFIG_CAP, unchartedOf } from './state';

export const LAB_MODES: ModeId[] = ['challenge', 'time-trial', 'adventure'];
export const LAB_FIRST_CLEAR_COINS = 12;
export const GRAVITY_PRESETS: Record<GravityPreset, { id: GravityPreset; name: string; value: number; blurb: string }> = {
  standard: { id: 'standard', name: 'Standard', value: GRAVITY, blurb: 'The usual Summit Rush gravity.' },
  light: { id: 'light', name: 'Light', value: -14, blurb: 'Longer air, softer landings. Records stay in the Lab.' },
  heavy: { id: 'heavy', name: 'Heavy', value: -22, blurb: 'Shorter air, harder climbs. Records stay in the Lab.' },
};

const BIOME_IDS = new Set(Object.keys(BIOMES));
const WEATHER_IDS = new Set<LabWeather>(['seeded', 'clear', 'gust', 'haze']);
const GRAVITY_IDS = new Set<GravityPreset>(['standard', 'light', 'heavy']);

export function labDistanceFor(mode: ModeId, distance: number): number {
  if (mode === 'challenge') return 320;
  if (mode === 'time-trial') return distance >= RACE_MIN_DISTANCE ? distance : 480;
  if (mode === 'adventure') return 0;
  return distance;
}

export function labCourseOk(config: Pick<LabConfig, 'seed' | 'biome' | 'mode' | 'distance'>): boolean {
  if (config.mode === 'adventure') return validateCourse(config.seed, config.biome, 'adventure', 12).ok;
  if (config.distance >= RACE_MIN_DISTANCE) return raceCourseOk(config.seed, config.biome, config.distance);
  return validateCourse(config.seed, config.biome, config.mode, 12).ok;
}

export function makeLabConfig(input: Partial<LabConfig> & { biome: BiomeId; mode: ModeId; seed: number }): { ok: true; config: LabConfig } | { ok: false; error: string } {
  if (!BIOME_IDS.has(input.biome)) return { ok: false, error: 'Choose a known environment.' };
  if (!LAB_MODES.includes(input.mode)) return { ok: false, error: 'Summit Lab supports Hill Challenge, Time Trial, and Endless Adventure.' };
  // Checked before clamping. A seed of -5 used to become 1 without a word.
  const wanted = Math.floor(Number(input.seed));
  if (!(wanted >= CUSTOM_SEED_MIN && wanted <= CUSTOM_SEED_MAX)) return { ok: false, error: 'Seed must be between 1 and 99999.' };
  const seed = clampCustomSeed(wanted);
  const weather = WEATHER_IDS.has(input.weather as LabWeather) ? (input.weather as LabWeather) : 'seeded';
  const gravity = GRAVITY_IDS.has(input.gravity as GravityPreset) ? (input.gravity as GravityPreset) : 'standard';
  if (input.powerUps) return { ok: false, error: 'Arcade power-ups are not available in this build.' };
  let distance = labDistanceFor(input.mode, Number(input.distance) || 0);
  if (input.mode === 'time-trial' && Number(input.distance) >= RACE_MIN_DISTANCE) {
    const checked = validateRaceDistance(Number(input.distance));
    if (!checked.ok) return { ok: false, error: checked.error };
    distance = checked.distance;
  }
  const draft: LabConfig = {
    id: `lab-${input.biome}-${input.mode}-${seed}-${weather}-${gravity}-${input.hazards === false ? 'calm' : 'hazards'}-${distance}`,
    name: input.name?.trim().slice(0, 28) || `Lab ${BIOMES[input.biome].name} ${seed}`,
    biome: input.biome,
    mode: input.mode,
    seed,
    distance,
    weather,
    gravity,
    hazards: input.hazards !== false,
    powerUps: false,
  };
  if (!labCourseOk(draft)) return { ok: false, error: 'That seed failed terrain validation. Try another seed.' };
  return { ok: true, config: draft };
}

export function parseLabConfigs(value: unknown, unlockedBiomes: BiomeId[]): LabConfig[] {
  if (!Array.isArray(value)) return [];
  const items: LabConfig[] = [];
  for (const raw of value.slice(0, LAB_CONFIG_CAP)) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const biome = typeof entry.biome === 'string' && BIOME_IDS.has(entry.biome) ? (entry.biome as BiomeId) : null;
    const mode = typeof entry.mode === 'string' && LAB_MODES.includes(entry.mode as ModeId) ? (entry.mode as ModeId) : null;
    if (!biome || !mode) continue;
    if (!unlockedBiomes.includes(biome) && biome !== 'countryside') continue;
    const made = makeLabConfig({
      biome,
      mode,
      seed: Number(entry.seed),
      name: typeof entry.name === 'string' ? entry.name : undefined,
      distance: Number(entry.distance),
      weather: entry.weather as LabWeather,
      gravity: entry.gravity as GravityPreset,
      hazards: entry.hazards !== false,
      powerUps: Boolean(entry.powerUps),
    });
    if (!made.ok) continue;
    if (items.some((item) => item.id === made.config.id)) continue;
    items.push(made.config);
  }
  return items;
}

export function upsertLabConfig(list: LabConfig[], next: LabConfig): LabConfig[] {
  return [next, ...list.filter((item) => item.id !== next.id)].slice(0, LAB_CONFIG_CAP);
}

export function labRecordKey(config: LabConfig, vehicleId: string): string {
  return `${config.id}:${vehicleId}`;
}

export function labIsStandardPhysics(config: LabConfig): boolean {
  return config.gravity === 'standard' && config.weather === 'seeded' && config.hazards;
}

/** Lab runs keep their own records and pay a small first-clear purse only. */
export function settleLabRun(
  save: SaveData,
  config: LabConfig,
  vehicleId: string,
  distance: number,
  elapsed: number,
  finished: boolean,
): SaveData {
  const state = unchartedOf(save);
  const key = labRecordKey(config, vehicleId);
  const previous = state.labRecords[key] ?? { bestDistance: 0, bestTime: null };
  const adventureClear = config.mode === 'adventure' && distance + 1e-6 >= 320;
  const cleared = finished || adventureClear;
  const bestTime = finished && elapsed > 0 ? (previous.bestTime == null ? elapsed : Math.min(previous.bestTime, elapsed)) : previous.bestTime;
  const alreadyPaid = config.mode === 'adventure' ? previous.bestDistance + 1e-6 >= 320 : previous.bestTime != null;
  const coins = cleared && !alreadyPaid ? LAB_FIRST_CLEAR_COINS : 0;
  const labRecords = { ...state.labRecords, [key]: { bestDistance: Math.max(previous.bestDistance, distance), bestTime } };
  const keys = Object.keys(labRecords);
  if (keys.length > 24) delete labRecords[keys[0]!];
  return {
    ...save,
    currency: save.currency + coins,
    uncharted: { ...state, labRecords, selectedLabId: config.id },
  };
}

export function selectLab(save: SaveData, id: string | null): SaveData {
  const state = unchartedOf(save);
  if (id && !state.lab.some((item) => item.id === id)) return save;
  return { ...save, uncharted: { ...state, selectedLabId: id } };
}
