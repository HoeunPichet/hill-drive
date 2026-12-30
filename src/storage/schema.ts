import {
  DEFAULT_UPGRADES,
  SAVE_VERSION,
  STARTER_BIOME,
  STARTER_MODE,
  STARTER_VEHICLE,
  UPGRADE_MAX_LEVEL,
  VEHICLES,
  defaultQuality,
  prefersReducedMotion,
} from '../shared/config';
import { BIOMES, recordKey } from '../game/terrain/biomes';
import { ACHIEVEMENTS } from '../game/progression/achievements';
import type {
  BiomeId,
  ControlLayout,
  CosmeticState,
  GameSettings,
  Medal,
  ModeId,
  ModeRecord,
  PaintId,
  QualityPreset,
  SaveData,
  UpgradeLevels,
  VehicleId,
  WheelStyleId,
} from '../shared/types';

const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];
const QUALITIES: QualityPreset[] = ['low', 'medium', 'high'];
const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];
const MODE_IDS: ModeId[] = ['adventure', 'challenge', 'time-trial'];
const PAINT_IDS: PaintId[] = ['stock', 'ember', 'tide', 'moss'];
const WHEEL_IDS: WheelStyleId[] = ['stock', 'rally', 'heavy'];
const LAYOUTS: ControlLayout[] = ['standard', 'arrows'];
const MEDALS: Medal[] = ['none', 'bronze', 'silver', 'gold'];

export function defaultCosmetics(): CosmeticState {
  return {
    paint: 'stock',
    wheels: 'stock',
    unlockedPaints: ['stock'],
    unlockedWheels: ['stock'],
  };
}

export function defaultRecord(): ModeRecord {
  return { bestDistance: 0, bestTime: null, medal: 'none' };
}

export function defaultSettings(): GameSettings {
  return {
    masterVolume: 0.7,
    musicVolume: 0.45,
    effectsVolume: 0.8,
    mute: false,
    quality: defaultQuality(),
    cameraShake: true,
    reducedMotion: prefersReducedMotion(),
    controlLayout: 'standard',
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    currency: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    unlockedVehicles: [STARTER_VEHICLE],
    selectedVehicle: STARTER_VEHICLE,
    bestDistance: 0,
    settings: defaultSettings(),
    lastSettledRunId: null,
    selectedBiome: STARTER_BIOME,
    selectedMode: STARTER_MODE,
    unlockedBiomes: [STARTER_BIOME],
    cosmetics: defaultCosmetics(),
    records: { [recordKey(STARTER_BIOME, STARTER_MODE)]: defaultRecord() },
    achievements: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampLevel(value: unknown): number {
  const n = Math.floor(asFiniteNumber(value, 0));
  return Math.min(UPGRADE_MAX_LEVEL, Math.max(0, n));
}

function parseUpgrades(value: unknown): UpgradeLevels {
  const src = isRecord(value) ? value : {};
  return {
    engine: clampLevel(src.engine),
    grip: clampLevel(src.grip),
    suspension: clampLevel(src.suspension),
    fuel: clampLevel(src.fuel),
  };
}

function parseVehicleId(value: unknown, fallback: VehicleId): VehicleId {
  return typeof value === 'string' && VEHICLE_IDS.includes(value as VehicleId)
    ? (value as VehicleId)
    : fallback;
}

function parseBiomeId(value: unknown, fallback: BiomeId): BiomeId {
  return typeof value === 'string' && BIOME_IDS.includes(value as BiomeId) ? (value as BiomeId) : fallback;
}

function parseModeId(value: unknown, fallback: ModeId): ModeId {
  return typeof value === 'string' && MODE_IDS.includes(value as ModeId) ? (value as ModeId) : fallback;
}

function parsePaintId(value: unknown): PaintId {
  return typeof value === 'string' && PAINT_IDS.includes(value as PaintId) ? (value as PaintId) : 'stock';
}

function parseWheelId(value: unknown): WheelStyleId {
  return typeof value === 'string' && WHEEL_IDS.includes(value as WheelStyleId) ? (value as WheelStyleId) : 'stock';
}

function parseSettings(value: unknown): GameSettings {
  const src = isRecord(value) ? value : {};
  const fallback = defaultSettings();
  const quality = QUALITIES.includes(src.quality as QualityPreset)
    ? (src.quality as QualityPreset)
    : fallback.quality;
  const controlLayout = LAYOUTS.includes(src.controlLayout as ControlLayout)
    ? (src.controlLayout as ControlLayout)
    : fallback.controlLayout;
  return {
    masterVolume: Math.min(1, Math.max(0, asFiniteNumber(src.masterVolume, fallback.masterVolume))),
    musicVolume: Math.min(1, Math.max(0, asFiniteNumber(src.musicVolume, fallback.musicVolume))),
    effectsVolume: Math.min(1, Math.max(0, asFiniteNumber(src.effectsVolume, fallback.effectsVolume))),
    mute: Boolean(src.mute),
    quality,
    cameraShake: src.cameraShake === undefined ? fallback.cameraShake : Boolean(src.cameraShake),
    reducedMotion: src.reducedMotion === undefined ? fallback.reducedMotion : Boolean(src.reducedMotion),
    controlLayout,
  };
}

function parseCosmetics(value: unknown): CosmeticState {
  const src = isRecord(value) ? value : {};
  const unlockedPaints = Array.isArray(src.unlockedPaints)
    ? src.unlockedPaints.map(parsePaintId).filter((id, index, arr) => arr.indexOf(id) === index)
    : ['stock' as PaintId];
  if (!unlockedPaints.includes('stock')) unlockedPaints.unshift('stock');
  const unlockedWheels = Array.isArray(src.unlockedWheels)
    ? src.unlockedWheels.map(parseWheelId).filter((id, index, arr) => arr.indexOf(id) === index)
    : ['stock' as WheelStyleId];
  if (!unlockedWheels.includes('stock')) unlockedWheels.unshift('stock');
  const paint = parsePaintId(src.paint);
  const wheels = parseWheelId(src.wheels);
  return {
    paint: unlockedPaints.includes(paint) ? paint : 'stock',
    wheels: unlockedWheels.includes(wheels) ? wheels : 'stock',
    unlockedPaints,
    unlockedWheels,
  };
}

function parseRecords(value: unknown, bestDistance: number): Record<string, ModeRecord> {
  const records: Record<string, ModeRecord> = {};
  if (isRecord(value)) {
    for (const [key, entry] of Object.entries(value)) {
      if (!isRecord(entry)) continue;
      const medal = MEDALS.includes(entry.medal as Medal) ? (entry.medal as Medal) : 'none';
      const bestTime = typeof entry.bestTime === 'number' && Number.isFinite(entry.bestTime) ? Math.max(0, entry.bestTime) : null;
      records[key] = {
        bestDistance: Math.max(0, asFiniteNumber(entry.bestDistance, 0)),
        bestTime,
        medal,
      };
    }
  }
  const adventureKey = recordKey(STARTER_BIOME, STARTER_MODE);
  const current = records[adventureKey] ?? defaultRecord();
  records[adventureKey] = {
    ...current,
    bestDistance: Math.max(current.bestDistance, bestDistance),
  };
  return records;
}

export function migrateSave(raw: unknown): SaveData {
  const fallback = defaultSave();
  if (!isRecord(raw)) return fallback;

  const version = Math.floor(asFiniteNumber(raw.version, 0));
  const migrated: Record<string, unknown> = { ...raw };

  if (version < 1) {
    migrated.version = 1;
    if (!isRecord(migrated.upgrades)) migrated.upgrades = { ...DEFAULT_UPGRADES };
    if (!Array.isArray(migrated.unlockedVehicles)) migrated.unlockedVehicles = [STARTER_VEHICLE];
    if (typeof migrated.selectedVehicle !== 'string') migrated.selectedVehicle = STARTER_VEHICLE;
    if (typeof migrated.bestDistance !== 'number') migrated.bestDistance = 0;
    if (!isRecord(migrated.settings)) migrated.settings = fallback.settings;
    if (migrated.lastSettledRunId === undefined) migrated.lastSettledRunId = null;
  }

  if (version < 2) {
    migrated.version = 2;
    if (typeof migrated.selectedBiome !== 'string') migrated.selectedBiome = STARTER_BIOME;
    if (typeof migrated.selectedMode !== 'string') migrated.selectedMode = STARTER_MODE;
    if (!Array.isArray(migrated.unlockedBiomes)) migrated.unlockedBiomes = [STARTER_BIOME];
    if (!isRecord(migrated.cosmetics)) migrated.cosmetics = defaultCosmetics();
    if (!isRecord(migrated.records)) migrated.records = {};
    if (!Array.isArray(migrated.achievements)) migrated.achievements = [];
    if (isRecord(migrated.settings)) {
      migrated.settings = { ...fallback.settings, ...migrated.settings };
    }
  }

  return validateSave(migrated);
}

export function validateSave(raw: unknown): SaveData {
  const fallback = defaultSave();
  if (!isRecord(raw)) return fallback;

  const unlocked = Array.isArray(raw.unlockedVehicles)
    ? raw.unlockedVehicles
        .map((id) => parseVehicleId(id, STARTER_VEHICLE))
        .filter((id, index, arr) => arr.indexOf(id) === index)
    : [STARTER_VEHICLE];
  if (!unlocked.includes(STARTER_VEHICLE)) unlocked.unshift(STARTER_VEHICLE);

  const selected = parseVehicleId(raw.selectedVehicle, STARTER_VEHICLE);
  const bestDistance = Math.max(0, asFiniteNumber(raw.bestDistance, 0));
  const unlockedBiomes = Array.isArray(raw.unlockedBiomes)
    ? raw.unlockedBiomes
        .map((id) => parseBiomeId(id, STARTER_BIOME))
        .filter((id, index, arr) => arr.indexOf(id) === index)
    : [STARTER_BIOME];
  if (!unlockedBiomes.includes(STARTER_BIOME)) unlockedBiomes.unshift(STARTER_BIOME);
  for (const biome of BIOME_IDS) {
    if (bestDistance >= BIOMES[biome].unlockDistance && !unlockedBiomes.includes(biome)) {
      unlockedBiomes.push(biome);
    }
  }

  const selectedBiome = parseBiomeId(raw.selectedBiome, STARTER_BIOME);
  const known = new Set(ACHIEVEMENTS.map((item) => item.id));
  const achievements = Array.isArray(raw.achievements)
    ? raw.achievements
        .filter((id): id is string => typeof id === 'string' && known.has(id))
        .filter((id, index, arr) => arr.indexOf(id) === index)
    : [];

  return {
    version: SAVE_VERSION,
    currency: Math.max(0, Math.floor(asFiniteNumber(raw.currency, 0))),
    upgrades: parseUpgrades(raw.upgrades),
    unlockedVehicles: unlocked,
    selectedVehicle: unlocked.includes(selected) ? selected : STARTER_VEHICLE,
    bestDistance,
    settings: parseSettings(raw.settings),
    lastSettledRunId: typeof raw.lastSettledRunId === 'string' ? raw.lastSettledRunId : null,
    selectedBiome: unlockedBiomes.includes(selectedBiome) ? selectedBiome : STARTER_BIOME,
    selectedMode: parseModeId(raw.selectedMode, STARTER_MODE),
    unlockedBiomes,
    cosmetics: parseCosmetics(raw.cosmetics),
    records: parseRecords(raw.records, bestDistance),
    achievements,
  };
}
