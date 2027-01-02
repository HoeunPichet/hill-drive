import type { BiomeId, LastPlay, ModeId, RaceConfig, RacePreset, SaveData, VehicleId } from '../../shared/types';
import { STARTER_BIOME, STARTER_MODE, STARTER_VEHICLE } from '../../shared/config';
import { BIOMES } from '../terrain/biomes';
import { MODES } from '../modes/modes';
import { parseRaceConfig, validateRaceDistance } from '../race/config';

export const PLAY_MODES: ModeId[] = ['adventure', 'race', 'challenge', 'time-trial', 'practice'];
export const RACE_PRESET_CAP = 5;
export const RACE_PRESET_NAME_MAX = 24;

export const PLAY_MODE_COPY: Record<ModeId, { kicker: string; summary: string }> = {
  adventure: { kicker: 'Open ridge', summary: 'Drive as far as fuel and control allow.' },
  race: { kicker: 'Matched class', summary: 'Race local rivals to a chosen distance. Revival stays on.' },
  challenge: { kicker: 'Finish gate', summary: 'Reach the short seeded course gate.' },
  'time-trial': { kicker: 'Clocked run', summary: 'A fixed course. Pause does not count toward the clock.' },
  practice: { kicker: 'No rewards', summary: 'Learn throttle, brake, and landings without spending a tank.' },
};

export function defaultLastPlay(): LastPlay {
  return { mode: STARTER_MODE, biome: STARTER_BIOME, vehicleId: STARTER_VEHICLE };
}

export function parseLastPlay(raw: unknown, save: Pick<SaveData, 'unlockedBiomes' | 'unlockedVehicles' | 'selectedBiome' | 'selectedVehicle'>): LastPlay | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const mode = PLAY_MODES.includes(src.mode as ModeId) ? (src.mode as ModeId) : null;
  const biome = typeof src.biome === 'string' && src.biome in BIOMES ? (src.biome as BiomeId) : null;
  const vehicleId = typeof src.vehicleId === 'string' ? (src.vehicleId as VehicleId) : null;
  if (!mode || !biome || !vehicleId) return null;
  if (!save.unlockedBiomes.includes(biome) || !save.unlockedVehicles.includes(vehicleId)) return null;
  return { mode, biome, vehicleId };
}

export function resolveLastPlay(save: SaveData): LastPlay | null {
  const parsed = parseLastPlay(save.lastPlay, save);
  if (!parsed) return null;
  if (parsed.mode === 'race') {
    const config = parseRaceConfig(save.raceConfig, parsed.biome, parsed.vehicleId);
    if (!validateRaceDistance(config.distance).ok) return null;
    if (!save.unlockedBiomes.includes(config.biome) || !save.unlockedVehicles.includes(config.vehicleId)) return null;
  }
  return parsed;
}

/** Quick Play repeats the last mode and place in the vehicle the player has chosen since, not the one from that run. */
export function quickPlayTarget(save: SaveData): LastPlay | null {
  const last = resolveLastPlay(save);
  if (!last) return null;
  return { ...last, vehicleId: save.unlockedVehicles.includes(save.selectedVehicle) ? save.selectedVehicle : last.vehicleId };
}

export function canStartPlay(save: SaveData, mode: ModeId, biome: BiomeId, vehicleId: VehicleId, race?: RaceConfig | null): { ok: true } | { ok: false; error: string } {
  if (!PLAY_MODES.includes(mode)) return { ok: false, error: 'Choose a game mode.' };
  if (!save.unlockedBiomes.includes(biome)) return { ok: false, error: 'That environment is still locked.' };
  if (!save.unlockedVehicles.includes(vehicleId)) return { ok: false, error: 'That vehicle is still locked.' };
  if (mode === 'race') {
    if (!race) return { ok: false, error: 'Race settings are incomplete.' };
    const checked = validateRaceDistance(race.distance);
    if (!checked.ok) return { ok: false, error: checked.error };
  }
  return { ok: true };
}

export function playSummary(mode: ModeId, biome: BiomeId, vehicleName: string, race?: RaceConfig | null): string {
  const parts = [MODES[mode].name, BIOMES[biome].name, vehicleName];
  if (mode === 'race' && race) {
    parts.push(`${race.distance} m`, race.difficulty, `${race.opponents} ${race.opponents === 1 ? 'opponent' : 'opponents'}`);
  }
  return parts.join(' · ');
}

export function normalizePresetName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, RACE_PRESET_NAME_MAX);
}

export function parseRacePresets(raw: unknown, fallbackBiome: BiomeId, fallbackVehicle: VehicleId): RacePreset[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const presets: RacePreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const src = item as Record<string, unknown>;
    const id = typeof src.id === 'string' && src.id.trim() ? src.id.trim() : '';
    const name = typeof src.name === 'string' ? normalizePresetName(src.name) : '';
    if (!id || !name || seen.has(id) || seen.has(name.toLowerCase())) continue;
    seen.add(id);
    seen.add(name.toLowerCase());
    presets.push({
      id,
      name,
      config: parseRaceConfig(src.config, fallbackBiome, fallbackVehicle),
    });
    if (presets.length >= RACE_PRESET_CAP) break;
  }
  return presets;
}

export function saveRacePreset(
  save: SaveData,
  name: string,
  config: RaceConfig,
  editingId: string | null = null,
): { ok: true; save: SaveData } | { ok: false; error: string } {
  const cleaned = normalizePresetName(name);
  if (!cleaned) return { ok: false, error: 'Name this preset before saving.' };
  const checked = validateRaceDistance(config.distance);
  if (!checked.ok) return { ok: false, error: checked.error };
  const duplicate = save.racePresets.find((item) => item.name.toLowerCase() === cleaned.toLowerCase() && item.id !== editingId);
  if (duplicate) return { ok: false, error: 'A preset with that name already exists.' };
  if (!editingId && save.racePresets.length >= RACE_PRESET_CAP) {
    return { ok: false, error: `You can keep up to ${RACE_PRESET_CAP} race presets.` };
  }
  const nextConfig = parseRaceConfig({ ...config, distance: checked.distance }, config.biome, config.vehicleId);
  if (editingId) {
    const exists = save.racePresets.some((item) => item.id === editingId);
    if (!exists) return { ok: false, error: 'That preset is no longer saved.' };
    return {
      ok: true,
      save: {
        ...save,
        racePresets: save.racePresets.map((item) => (item.id === editingId ? { ...item, name: cleaned, config: nextConfig } : item)),
      },
    };
  }
  return {
    ok: true,
    save: {
      ...save,
      racePresets: [...save.racePresets, { id: `preset-${Date.now().toString(36)}`, name: cleaned, config: nextConfig }],
    },
  };
}

export function deleteRacePreset(save: SaveData, id: string): SaveData {
  return { ...save, racePresets: save.racePresets.filter((item) => item.id !== id) };
}

export function applyRacePreset(save: SaveData, id: string): RaceConfig | null {
  const preset = save.racePresets.find((item) => item.id === id);
  if (!preset) return null;
  const biome = save.unlockedBiomes.includes(preset.config.biome) ? preset.config.biome : save.selectedBiome;
  const vehicleId = save.unlockedVehicles.includes(preset.config.vehicleId) ? preset.config.vehicleId : save.selectedVehicle;
  return parseRaceConfig({ ...preset.config, biome, vehicleId }, biome, vehicleId);
}

export const ACADEMY_LESSONS = [
  { id: 'throttle', title: 'Throttle', hint: 'Hold D or the right arrow and drive 25 m.', touch: 'Hold Gas and drive 25 m.' },
  { id: 'brake', title: 'Braking', hint: 'Get up to speed, then hold A or the left arrow until you almost stop.', touch: 'Get up to speed, then hold Brake until you almost stop.' },
  { id: 'air', title: 'Airborne control', hint: 'Drive off a crest. In the air, D lifts the nose and A lowers it.', touch: 'Drive off a crest. In the air, Gas lifts the nose and Brake lowers it.' },
  { id: 'recover', title: 'Clean landing', hint: 'Match the nose to the slope and land on all wheels.', touch: 'Match the nose to the slope and land on all wheels.' },
] as const;
