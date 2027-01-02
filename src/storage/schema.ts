import {
  DEFAULT_UPGRADES,
  GHOST_MAX_SAMPLES,
  GHOST_VERSION,
  ROTATION_CLAIM_CAP,
  SAVE_VERSION,
  WEEKLY_CLAIM_CAP,
  STARTER_BIOME,
  STARTER_MODE,
  STARTER_VEHICLE,
  UPGRADE_MAX_LEVEL,
  VEHICLES,
  defaultQuality,
  prefersReducedMotion,
} from '../shared/config';
import { BIOMES, GENERATOR_VERSION, recordKey } from '../game/terrain/biomes';
import { ACHIEVEMENTS } from '../game/progression/achievements';
import { CAREER_CHALLENGES } from '../game/progression/career';
import { parseCustomChallenges } from '../game/progression/custom';
import { trimGhosts } from '../game/progression/ghosts';
import { isDateKey, isWeekKey, parseDateKeys, parseWeekKeys } from '../game/progression/rotation';
import type {
  BiomeId,
  CareerProgress,
  ControlLayout,
  CosmeticState,
  GameSettings,
  GhostRecording,
  GhostSample,
  Medal,
  ModeId,
  LocalStats,
  CustomChallenge,
  ModeRecord,
  PaintId,
  QualityPreset,
  RaceConfig,
  RaceStats,
  SaveData,
  TimeOfDaySetting,
  TuningPreset,
  UpgradeLevels,
  VehicleId,
  VehicleMastery,
  WheelStyleId,
  AccessoryId,
  HelmetId,
  OutfitId,
  DriverState,
} from '../shared/types';
import { defaultRaceConfig, parseRaceConfig } from '../game/race/config';
import { parseLastPlay, parseRacePresets } from '../game/play/hub';
import { idleChampionship, parseChampionship } from '../game/race/championship';
import { defaultDriver } from '../game/progression/collection';
import { defaultJoy, parseJoy } from '../game/joy/state';
import { defaultUncharted, parseUncharted } from '../game/uncharted/state';
import { parseLabConfigs } from '../game/uncharted/lab';
import { defaultLegends, defaultRivalry, parseLegends, type Rivalry } from '../game/legends/state';

/** The plan each rival likes best. */
const FIRST_PLAN = { 'bot-1': 'frontrun', 'bot-2': 'steady', 'bot-3': 'air' } as const;

/** Rivals who raced the player before V16 remember it. */
function rivalriesFromStories(joy: unknown): Record<string, Rivalry> {
  const stories = isRecord(joy) && isRecord(joy.rivals) ? joy.rivals : {};
  const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0);
  return Object.fromEntries((['bot-1', 'bot-2', 'bot-3'] as const).map((id) => {
    const story = isRecord(stories[id]) ? stories[id] : {};
    return [id, { ...defaultRivalry(), plan: FIRST_PLAN[id], points: number(story.races) + number(story.wins) + number(story.close) + number(story.rematches) }];
  }));
}

const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];
const QUALITIES: QualityPreset[] = ['low', 'medium', 'high'];
const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];
const MODE_IDS: ModeId[] = ['adventure', 'challenge', 'time-trial', 'practice', 'race'];
const PAINT_IDS: PaintId[] = ['stock', 'ember', 'tide', 'moss', 'sand', 'night', 'ridge', 'dusk', 'volt', 'drover', 'mirage', 'glacier', 'thorn', 'cinder', 'aurum'];
const WHEEL_IDS: WheelStyleId[] = ['stock', 'rally', 'heavy', 'knobby'];
const ACCESSORY_IDS: AccessoryId[] = ['none', 'rack', 'spare', 'banner', 'totem'];
const HELMET_IDS: HelmetId[] = ['trail', 'ember', 'night'];
const OUTFIT_IDS: OutfitId[] = ['ranger', 'rally', 'dusk'];
const TIME_SETTINGS: TimeOfDaySetting[] = ['seeded', 'dawn', 'day', 'dusk', 'night'];
const LAYOUTS: ControlLayout[] = ['standard', 'arrows'];
const MEDALS: Medal[] = ['none', 'bronze', 'silver', 'gold'];
const PRESETS: TuningPreset[] = ['balanced', 'climbing', 'speed'];
const CHALLENGE_IDS = new Set(CAREER_CHALLENGES.map((item) => item.id));

export function defaultCosmetics(): CosmeticState {
  return {
    paint: 'stock',
    vehiclePaints: {},
    wheels: 'stock',
    accessory: 'none',
    unlockedPaints: ['stock'],
    unlockedWheels: ['stock'],
    unlockedAccessories: ['none'],
  };
}

export function defaultRecord(): ModeRecord {
  return { bestDistance: 0, bestTime: null, medal: 'none' };
}

export function defaultCareer(): CareerProgress {
  return { completed: [], medals: {}, best: {}, claimed: [] };
}

export function defaultMastery(): Record<string, VehicleMastery> {
  return { [STARTER_VEHICLE]: { runs: 0, finishes: 0, bestDistance: 0 } };
}

export function defaultSettings(): GameSettings {
  return {
    masterVolume: 0.7,
    musicVolume: 0.45,
    effectsVolume: 0.8,
    mute: false,
    quality: defaultQuality(),
    adaptiveQuality: true,
    cameraShake: true,
    vibration: true,
    reducedMotion: prefersReducedMotion(),
    controlLayout: 'standard',
    steerSensitivity: 1,
    steerAssist: true,
    touchScale: 1,
    tutorialSeen: false,
    tutorialSkipped: false,
  };
}

export function defaultStats(): LocalStats {
  return { bestFlips: 0, bestCleanLandings: 0, bestStuntChains: 0, bestFlow: 0, bestCoins: 0, totalRuns: 0 };
}

export function defaultRaceStats(): RaceStats {
  return {
    races: 0,
    wins: 0,
    losses: 0,
    podiums: 0,
    lastPlace: 0,
    lastRevivals: 0,
    bestTimes: {},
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
    tuningPreset: 'balanced',
    selectedChallenge: null,
    career: defaultCareer(),
    mastery: defaultMastery(),
    ghosts: {},
    selectedRotationDate: null,
    rotationClaimed: [],
    selectedWeeklyKey: null,
    weeklyClaimed: [],
    stats: defaultStats(),
    customChallenges: [],
    selectedCustomId: null,
    raceConfig: defaultRaceConfig(),
    raceStats: defaultRaceStats(),
    lastPlay: null,
    lastRaceSeed: null,
    racePresets: [],
    championship: idleChampionship(),
    driver: defaultDriver(),
    timeOfDay: 'seeded',
    headlights: false,
    trophies: [],
    joy: defaultJoy(),
    uncharted: defaultUncharted(),
    legends: defaultLegends(),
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
    brakes: clampLevel(src.brakes),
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

function parseAccessoryId(value: unknown): AccessoryId {
  return typeof value === 'string' && ACCESSORY_IDS.includes(value as AccessoryId) ? (value as AccessoryId) : 'none';
}

function parseHelmetId(value: unknown): HelmetId {
  return typeof value === 'string' && HELMET_IDS.includes(value as HelmetId) ? (value as HelmetId) : 'trail';
}

function parseOutfitId(value: unknown): OutfitId {
  return typeof value === 'string' && OUTFIT_IDS.includes(value as OutfitId) ? (value as OutfitId) : 'ranger';
}

function parsePreset(value: unknown): TuningPreset {
  return typeof value === 'string' && PRESETS.includes(value as TuningPreset) ? (value as TuningPreset) : 'balanced';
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
    adaptiveQuality: src.adaptiveQuality === undefined ? fallback.adaptiveQuality : Boolean(src.adaptiveQuality),
    cameraShake: src.cameraShake === undefined ? fallback.cameraShake : Boolean(src.cameraShake),
    vibration: src.vibration === undefined ? fallback.vibration : Boolean(src.vibration),
    reducedMotion: src.reducedMotion === undefined ? fallback.reducedMotion : Boolean(src.reducedMotion),
    controlLayout,
    steerSensitivity: Math.min(1.4, Math.max(0.6, asFiniteNumber(src.steerSensitivity, fallback.steerSensitivity))),
    steerAssist: src.steerAssist === undefined ? fallback.steerAssist : Boolean(src.steerAssist),
    touchScale: Math.min(1.3, Math.max(0.85, asFiniteNumber(src.touchScale, fallback.touchScale))),
    tutorialSeen: Boolean(src.tutorialSeen),
    tutorialSkipped: Boolean(src.tutorialSkipped),
  };
}

function parseStats(value: unknown): LocalStats {
  const src = isRecord(value) ? value : {};
  return {
    bestFlips: Math.max(0, Math.floor(asFiniteNumber(src.bestFlips, 0))),
    bestCleanLandings: Math.max(0, Math.floor(asFiniteNumber(src.bestCleanLandings, 0))),
    bestStuntChains: Math.max(0, Math.floor(asFiniteNumber(src.bestStuntChains, 0))),
    bestFlow: Math.max(0, asFiniteNumber(src.bestFlow, 0)),
    bestCoins: Math.max(0, Math.floor(asFiniteNumber(src.bestCoins, 0))),
    totalRuns: Math.max(0, Math.floor(asFiniteNumber(src.totalRuns, 0))),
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
  const unlockedAccessories = Array.isArray(src.unlockedAccessories)
    ? src.unlockedAccessories.map(parseAccessoryId).filter((id, index, arr) => arr.indexOf(id) === index)
    : ['none' as AccessoryId];
  if (!unlockedAccessories.includes('none')) unlockedAccessories.unshift('none');
  const paint = parsePaintId(src.paint);
  const vehiclePaints: CosmeticState['vehiclePaints'] = {};
  if (isRecord(src.vehiclePaints)) {
    for (const id of VEHICLE_IDS) {
      const own = src.vehiclePaints[id] as PaintId;
      if (PAINT_IDS.includes(own) && unlockedPaints.includes(own)) vehiclePaints[id] = own;
    }
  }
  const wheels = parseWheelId(src.wheels);
  const accessory = parseAccessoryId(src.accessory);
  return {
    paint: unlockedPaints.includes(paint) ? paint : 'stock',
    vehiclePaints,
    wheels: unlockedWheels.includes(wheels) ? wheels : 'stock',
    accessory: unlockedAccessories.includes(accessory) ? accessory : 'none',
    unlockedPaints,
    unlockedWheels,
    unlockedAccessories,
  };
}

function parseDriver(value: unknown): DriverState {
  const fallback = defaultDriver();
  const src = isRecord(value) ? value : {};
  const unlockedHelmets = Array.isArray(src.unlockedHelmets)
    ? src.unlockedHelmets.map(parseHelmetId).filter((id, index, arr) => arr.indexOf(id) === index)
    : [...fallback.unlockedHelmets];
  if (!unlockedHelmets.includes('trail')) unlockedHelmets.unshift('trail');
  const unlockedOutfits = Array.isArray(src.unlockedOutfits)
    ? src.unlockedOutfits.map(parseOutfitId).filter((id, index, arr) => arr.indexOf(id) === index)
    : [...fallback.unlockedOutfits];
  if (!unlockedOutfits.includes('ranger')) unlockedOutfits.unshift('ranger');
  const helmet = parseHelmetId(src.helmet);
  const outfit = parseOutfitId(src.outfit);
  return {
    helmet: unlockedHelmets.includes(helmet) ? helmet : 'trail',
    outfit: unlockedOutfits.includes(outfit) ? outfit : 'ranger',
    unlockedHelmets,
    unlockedOutfits,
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
      const legacy = key.match(/^(countryside|desert|snow):(adventure|challenge|time-trial)$/);
      if (legacy) {
        const migrated = recordKey(legacy[1] as BiomeId, legacy[2]!);
        const current = records[migrated] ?? defaultRecord();
        records[migrated] = {
          bestDistance: Math.max(current.bestDistance, records[key]!.bestDistance),
          bestTime:
            current.bestTime == null
              ? records[key]!.bestTime
              : records[key]!.bestTime == null
                ? current.bestTime
                : Math.min(current.bestTime, records[key]!.bestTime),
          medal: current.medal,
        };
      }
    }
  }
  const adventureKey = recordKey(STARTER_BIOME, STARTER_MODE);
  const current = records[adventureKey] ?? records[`${STARTER_BIOME}:${STARTER_MODE}`] ?? defaultRecord();
  records[adventureKey] = {
    ...current,
    bestDistance: Math.max(current.bestDistance, bestDistance),
  };
  return records;
}

function parseCareer(value: unknown): CareerProgress {
  const src = isRecord(value) ? value : {};
  const completed = Array.isArray(src.completed)
    ? src.completed.filter((id): id is string => typeof id === 'string' && CHALLENGE_IDS.has(id))
    : [];
  const claimed = Array.isArray(src.claimed)
    ? src.claimed.filter((id): id is string => typeof id === 'string' && CHALLENGE_IDS.has(id))
    : [];
  const medals: Record<string, Medal> = {};
  if (isRecord(src.medals)) {
    for (const [id, medal] of Object.entries(src.medals)) {
      if (CHALLENGE_IDS.has(id) && MEDALS.includes(medal as Medal)) medals[id] = medal as Medal;
    }
  }
  const best: CareerProgress['best'] = {};
  if (isRecord(src.best)) {
    for (const [id, entry] of Object.entries(src.best)) {
      if (!CHALLENGE_IDS.has(id) || !isRecord(entry)) continue;
      best[id] = {
        distance: Math.max(0, asFiniteNumber(entry.distance, 0)),
        time: typeof entry.time === 'number' && Number.isFinite(entry.time) ? Math.max(0, entry.time) : null,
      };
    }
  }
  return { completed: [...new Set(completed)], medals, best, claimed: [...new Set(claimed)] };
}

function parseMastery(value: unknown): Record<string, VehicleMastery> {
  const mastery = defaultMastery();
  if (!isRecord(value)) return mastery;
  for (const id of VEHICLE_IDS) {
    const entry = value[id];
    if (!isRecord(entry)) continue;
    mastery[id] = {
      runs: Math.max(0, Math.floor(asFiniteNumber(entry.runs, 0))),
      finishes: Math.max(0, Math.floor(asFiniteNumber(entry.finishes, 0))),
      bestDistance: Math.max(0, asFiniteNumber(entry.bestDistance, 0)),
    };
  }
  return mastery;
}

function parseGhosts(value: unknown): Record<string, GhostRecording> {
  if (!isRecord(value)) return {};
  const ghosts: Record<string, GhostRecording> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!isRecord(raw) || !Array.isArray(raw.samples)) continue;
    const samples: GhostSample[] = [];
    for (const sample of raw.samples.slice(0, GHOST_MAX_SAMPLES)) {
      if (!isRecord(sample)) continue;
      samples.push({
        t: Math.max(0, asFiniteNumber(sample.t, 0)),
        x: asFiniteNumber(sample.x, 0),
        y: asFiniteNumber(sample.y, 0),
        pitch: asFiniteNumber(sample.pitch, 0),
        ...(sample.z === undefined ? {} : { z: asFiniteNumber(sample.z, 0) }),
      });
    }
    if (samples.length < 2) continue;
    ghosts[key] = {
      version: Math.floor(asFiniteNumber(raw.version, 0)),
      generatorVersion: Math.floor(asFiniteNumber(raw.generatorVersion, 0)),
      seed: Math.floor(asFiniteNumber(raw.seed, 0)),
      biome: parseBiomeId(raw.biome, STARTER_BIOME),
      mode: parseModeId(raw.mode, STARTER_MODE),
      vehicleId: parseVehicleId(raw.vehicleId, STARTER_VEHICLE),
      tuning: parsePreset(raw.tuning),
      samples,
    };
    if (ghosts[key]!.version !== GHOST_VERSION || ghosts[key]!.generatorVersion !== GENERATOR_VERSION) {
      delete ghosts[key];
    }
  }
  return trimGhosts(ghosts);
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

  if (version < 3) {
    migrated.version = 3;
    if (isRecord(migrated.upgrades) && migrated.upgrades.brakes === undefined) migrated.upgrades.brakes = 0;
    if (typeof migrated.tuningPreset !== 'string') migrated.tuningPreset = 'balanced';
    if (migrated.selectedChallenge === undefined) migrated.selectedChallenge = null;
    if (!isRecord(migrated.career)) migrated.career = defaultCareer();
    if (!isRecord(migrated.mastery)) migrated.mastery = defaultMastery();
    if (!isRecord(migrated.ghosts)) migrated.ghosts = {};
    if (migrated.selectedRotationDate === undefined) migrated.selectedRotationDate = null;
    if (!Array.isArray(migrated.rotationClaimed)) migrated.rotationClaimed = [];
    if (isRecord(migrated.settings)) {
      migrated.settings = { ...fallback.settings, ...migrated.settings };
    }
  }

  if (version < 4) {
    migrated.version = 4;
    if (migrated.selectedWeeklyKey === undefined) migrated.selectedWeeklyKey = null;
    if (!Array.isArray(migrated.weeklyClaimed)) migrated.weeklyClaimed = [];
    if (!isRecord(migrated.stats)) migrated.stats = defaultStats();
    if (isRecord(migrated.settings)) {
      migrated.settings = { ...fallback.settings, ...migrated.settings };
    }
  }

  if (version < 5) {
    migrated.version = 5;
    if (!Array.isArray(migrated.customChallenges)) migrated.customChallenges = [];
    if (migrated.selectedCustomId === undefined) migrated.selectedCustomId = null;
  }

  if (version < 6) {
    migrated.version = 6;
    if (!migrated.raceConfig) migrated.raceConfig = defaultRaceConfig();
    if (!migrated.raceStats) migrated.raceStats = defaultRaceStats();
  }

  if (version < 7) {
    migrated.version = 7;
    if (migrated.lastPlay === undefined) migrated.lastPlay = null;
    if (migrated.lastRaceSeed === undefined) migrated.lastRaceSeed = null;
    if (!Array.isArray(migrated.racePresets)) migrated.racePresets = [];
  }

  if (version < 8) {
    migrated.version = 8;
    if (!isRecord(migrated.championship)) migrated.championship = idleChampionship();
    if (!isRecord(migrated.driver)) migrated.driver = defaultDriver();
    if (typeof migrated.timeOfDay !== 'string') migrated.timeOfDay = 'seeded';
    if (migrated.headlights === undefined) migrated.headlights = false;
    if (!Array.isArray(migrated.trophies)) migrated.trophies = [];
    if (isRecord(migrated.cosmetics)) {
      migrated.cosmetics = {
        ...defaultCosmetics(),
        ...migrated.cosmetics,
        accessory: (migrated.cosmetics as { accessory?: unknown }).accessory ?? 'none',
        unlockedAccessories: (migrated.cosmetics as { unlockedAccessories?: unknown }).unlockedAccessories ?? ['none'],
      };
    }
  }

  if (version < 9) {
    migrated.version = 9;
    if (!isRecord(migrated.joy)) migrated.joy = defaultJoy();
  }

  if (version < 10) {
    migrated.version = 10;
    if (!isRecord(migrated.uncharted)) migrated.uncharted = defaultUncharted();
  }

  if (version < 11) {
    migrated.version = 11;
    if (!isRecord(migrated.legends)) migrated.legends = { ...defaultLegends(), rivals: rivalriesFromStories(migrated.joy) };
  }

  return validateSave(migrated);
}

function parseRaceStats(raw: unknown): RaceStats {
  const fallback = defaultRaceStats();
  if (!isRecord(raw)) return fallback;
  const bestTimes: Record<string, number> = {};
  if (isRecord(raw.bestTimes)) {
    for (const [key, value] of Object.entries(raw.bestTimes)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) bestTimes[key] = value;
    }
  }
  return {
    races: Math.max(0, Math.floor(asFiniteNumber(raw.races, 0))),
    wins: Math.max(0, Math.floor(asFiniteNumber(raw.wins, 0))),
    losses: Math.max(0, Math.floor(asFiniteNumber(raw.losses, 0))),
    podiums: Math.max(0, Math.floor(asFiniteNumber(raw.podiums, 0))),
    lastPlace: Math.max(0, Math.floor(asFiniteNumber(raw.lastPlace, 0))),
    lastRevivals: Math.max(0, Math.floor(asFiniteNumber(raw.lastRevivals, 0))),
    bestTimes,
  };
}

function parseStoredRaceConfig(raw: unknown, biome: SaveData['selectedBiome'], vehicle: SaveData['selectedVehicle']): RaceConfig {
  const parsed = parseRaceConfig(raw, biome, vehicle);
  return {
    ...parsed,
    biome: BIOME_IDS.includes(parsed.biome) ? parsed.biome : biome,
    vehicleId: VEHICLE_IDS.includes(parsed.vehicleId) ? parsed.vehicleId : vehicle,
  };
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

  const selectedMode = parseModeId(raw.selectedMode, STARTER_MODE);
  const selectedChallenge =
    typeof raw.selectedChallenge === 'string' && CHALLENGE_IDS.has(raw.selectedChallenge) ? raw.selectedChallenge : null;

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
    selectedMode: selectedMode === 'practice' || selectedMode === 'race' ? 'adventure' : selectedMode,
    unlockedBiomes,
    cosmetics: parseCosmetics(raw.cosmetics),
    records: parseRecords(raw.records, bestDistance),
    achievements,
    tuningPreset: parsePreset(raw.tuningPreset),
    selectedChallenge,
    career: parseCareer(raw.career),
    mastery: parseMastery(raw.mastery),
    ghosts: parseGhosts(raw.ghosts),
    selectedRotationDate: typeof raw.selectedRotationDate === 'string' && isDateKey(raw.selectedRotationDate) ? raw.selectedRotationDate : null,
    rotationClaimed: parseDateKeys(raw.rotationClaimed, ROTATION_CLAIM_CAP),
    selectedWeeklyKey: typeof raw.selectedWeeklyKey === 'string' && isWeekKey(raw.selectedWeeklyKey) ? raw.selectedWeeklyKey : null,
    weeklyClaimed: parseWeekKeys(raw.weeklyClaimed, WEEKLY_CLAIM_CAP),
    stats: parseStats(raw.stats),
    customChallenges: parseCustomChallenges(raw.customChallenges),
    selectedCustomId:
      typeof raw.selectedCustomId === 'string' && parseCustomChallenges(raw.customChallenges).some((item: CustomChallenge) => item.id === raw.selectedCustomId)
        ? raw.selectedCustomId
        : null,
    raceConfig: parseStoredRaceConfig(raw.raceConfig, unlockedBiomes.includes(selectedBiome) ? selectedBiome : STARTER_BIOME, unlocked.includes(selected) ? selected : STARTER_VEHICLE),
    raceStats: parseRaceStats(raw.raceStats),
    lastPlay: parseLastPlay(raw.lastPlay, {
      unlockedBiomes,
      unlockedVehicles: unlocked,
      selectedBiome: unlockedBiomes.includes(selectedBiome) ? selectedBiome : STARTER_BIOME,
      selectedVehicle: unlocked.includes(selected) ? selected : STARTER_VEHICLE,
    }),
    lastRaceSeed: typeof raw.lastRaceSeed === 'number' && Number.isFinite(raw.lastRaceSeed) ? raw.lastRaceSeed >>> 0 : null,
    racePresets: parseRacePresets(
      raw.racePresets,
      unlockedBiomes.includes(selectedBiome) ? selectedBiome : STARTER_BIOME,
      unlocked.includes(selected) ? selected : STARTER_VEHICLE,
    ),
    championship: parseChampionship(raw.championship, unlockedBiomes, unlocked),
    driver: parseDriver(raw.driver),
    timeOfDay: TIME_SETTINGS.includes(raw.timeOfDay as TimeOfDaySetting) ? (raw.timeOfDay as TimeOfDaySetting) : 'seeded',
    headlights: Boolean(raw.headlights),
    trophies: Array.isArray(raw.trophies)
      ? raw.trophies
          .filter((id): id is string => typeof id === 'string' && (id === 'summit-cup' || /^(mastery|boss|relics)-/.test(id)))
          .filter((id, index, arr) => arr.indexOf(id) === index)
          .slice(0, 32)
      : [],
    joy: (() => {
      const joy = parseJoy(raw.joy);
      const vehicleId = unlocked.includes(joy.expedition.vehicleId) ? joy.expedition.vehicleId : STARTER_VEHICLE;
      return { ...joy, expedition: { ...joy.expedition, vehicleId } };
    })(),
    uncharted: parseUncharted(raw.uncharted, unlockedBiomes, parseLabConfigs),
    legends: parseLegends(raw.legends),
  };
}
