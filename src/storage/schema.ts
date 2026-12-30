import {
  DEFAULT_SEED,
  DEFAULT_UPGRADES,
  SAVE_VERSION,
  STARTER_VEHICLE,
  UPGRADE_MAX_LEVEL,
  VEHICLES,
  defaultQuality,
} from '../shared/config';
import type { GameSettings, QualityPreset, SaveData, UpgradeLevels, VehicleId } from '../shared/types';

const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];
const QUALITIES: QualityPreset[] = ['low', 'medium', 'high'];

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    currency: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    unlockedVehicles: [STARTER_VEHICLE],
    selectedVehicle: STARTER_VEHICLE,
    bestDistance: 0,
    settings: {
      masterVolume: 0.7,
      mute: false,
      quality: defaultQuality(),
    },
    lastSettledRunId: null,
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

function parseSettings(value: unknown): GameSettings {
  const src = isRecord(value) ? value : {};
  const quality = QUALITIES.includes(src.quality as QualityPreset)
    ? (src.quality as QualityPreset)
    : defaultQuality();
  return {
    masterVolume: Math.min(1, Math.max(0, asFiniteNumber(src.masterVolume, 0.7))),
    mute: Boolean(src.mute),
    quality,
  };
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
  return {
    version: SAVE_VERSION,
    currency: Math.max(0, Math.floor(asFiniteNumber(raw.currency, 0))),
    upgrades: parseUpgrades(raw.upgrades),
    unlockedVehicles: unlocked,
    selectedVehicle: unlocked.includes(selected) ? selected : STARTER_VEHICLE,
    bestDistance: Math.max(0, asFiniteNumber(raw.bestDistance, 0)),
    settings: parseSettings(raw.settings),
    lastSettledRunId: typeof raw.lastSettledRunId === 'string' ? raw.lastSettledRunId : null,
  };
}

export { DEFAULT_SEED };
