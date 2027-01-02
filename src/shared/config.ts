import type {
  BiomeId,
  ControlLayout,
  ModeId,
  PaintId,
  QualityPreset,
  SaveData,
  TuningPreset,
  UpgradeId,
  UpgradeLevels,
  VehicleId,
  VehicleTuning,
  WheelStyleId,
} from './types';

export const GAME_TITLE = 'Summit Rush';
export const SAVE_VERSION = 11;
export const SCORING_VERSION = 1;
export const SAVE_DB_NAME = 'summit-rush';
export const SAVE_STORE = 'saves';
export const SAVE_SLOT = 'slot-1';
export const GHOST_VERSION = 1;
export const GHOST_SAMPLE_DT = 0.1;
export const GHOST_MAX_SAMPLES = 480;
export const GHOST_MAX_RECORDS = 12;
export const ROTATION_REWARD = 60;
export const ROTATION_CLAIM_CAP = 60;
export const ROTATION_HISTORY_DAYS = 7;
export const WEEKLY_REWARD = 150;
export const WEEKLY_CLAIM_CAP = 24;

export const PHYSICS_HZ = 60;
export const PHYSICS_DT = 1 / PHYSICS_HZ;
export const MAX_CATCHUP_STEPS = 4;
export const MAX_FRAME_DT = 0.1;
export const HUD_HZ = 8;

export const TRACK_HALF_WIDTH = 4.2;
export const SHOULDER_OUTER = 11.2;
export const WATER_PLANE_LENGTH = 80;
export const WATER_PLANE_WIDTH = 56;
export const CHUNK_LENGTH = 24;
export const CHUNK_SEGMENTS_X = 24;
export const CHUNK_SEGMENTS_Z = 4;
export const CHUNKS_AHEAD = 8;
export const CHUNKS_BEHIND = 3;
export const DEFAULT_SEED = 0x51f15e;

export const START_FLAT_DISTANCE = 38;
export const MAX_SLOPE = 0.92;

export const GRAVITY = -18;
/**
 * Run income. Coins on the road and distance are what everybody gets, so they stay small. Landings, goals, and medals
 * are what driving well adds. One coin on the road is one coin in the wallet.
 */
export const COIN_VALUE = 1;
export const DISTANCE_COIN_RATE = 0.05;
export const AIRTIME_BONUS_PER_SEC = 1;
export const FLIP_BONUS = 12;
export const CLEAN_LANDING_BONUS = 3;
export const PERFECT_LANDING_BONUS = 4;
export const STUNT_CHAIN_BONUS = 4;
/** Paid on every finish of a timed course. */
export const MEDAL_COINS = { none: 0, bronze: 6, silver: 12, gold: 32 } as const;
export const STUNT_CHAIN_WINDOW = 3.2;
export const STUNT_CHAIN_DISTANCE = 2.4;
export const STUNT_CHAIN_CAP = 8;
export const FUEL_PICKUP_AMOUNT = 32;
export const PICKUP_RADIUS = 1.55;
export const PICKUP_MAX_SLOPE = 0.72;
export const PRACTICE_REWARD_CAP = 0;

export const ROLLOVER_DOT = 0.12;
export const ROLLOVER_SECONDS = 2.15;
/** A vehicle on the ground below this upright value is a wreck, and its rollover clock runs faster. */
export const WRECK_DOT = 0.5;
export const WRECK_RATE = 1.7;
export const STOP_SPEED = 0.55;
export const CRASH_BELOW_TERRAIN = 6;

export const UPGRADE_MAX_LEVEL = 5;
export const UPGRADE_BASE_COST: Record<UpgradeId, number> = {
  engine: 140,
  grip: 120,
  suspension: 120,
  brakes: 90,
  fuel: 110,
};
export const UPGRADE_COST_GROWTH = 1.55;

export const QUALITY: Record<
  QualityPreset,
  { pixelRatioCap: number; shadows: boolean; decorations: number; fogFar: number; particles: number; tireMarks: boolean; speedLines: number }
> = {
  low: { pixelRatioCap: 1.15, shadows: false, decorations: 0.45, fogFar: 78, particles: 10, tireMarks: false, speedLines: 8 },
  medium: { pixelRatioCap: 1.5, shadows: true, decorations: 0.75, fogFar: 96, particles: 32, tireMarks: false, speedLines: 16 },
  high: { pixelRatioCap: 2, shadows: true, decorations: 1, fogFar: 120, particles: 56, tireMarks: true, speedLines: 24 },
};

export const STARTER_VEHICLE: VehicleId = 'ridge-runner';
export const STARTER_BIOME: BiomeId = 'countryside';
export const STARTER_MODE: ModeId = 'adventure';

export const VEHICLE_PERSONALITY: Record<VehicleId, string> = {
  'ridge-runner': 'Balanced climber',
  'summit-buggy': 'Air agile, rough-climb nervous',
  'peak-hauler': 'Low-speed torque crawler',
  'rally-car': 'Fast launch, low clearance',
  'monster-truck': 'Tall travel, high rollover risk',
  'dirt-bike': 'Light two-wheel climber',
  'adventure-bike': 'Stable dual-sport tourer',
  'modern-rally': 'Planted modern hatch',
  'adventure-suv': 'Comfortable all-road climber',
  'performance-pickup': 'Loaded bed, strong pull',
  'electric-offroader': 'Instant torque, quiet launch',
};

export const VEHICLE_CLASS_LABEL: Record<VehicleTuning['vehicleClass'], string> = {
  trail: 'Trail',
  bike: 'Motorcycle',
  modern: 'Modern',
};

export const VEHICLES: Record<VehicleId, VehicleTuning> = {
  'ridge-runner': {
    id: 'ridge-runner',
    name: 'Trail Jeep',
    archetype: 'jeep',
    blurb: 'Balanced starter with moderate speed and grip.',
    mass: 165,
    engineForce: 455,
    brakeForce: 38,
    reverseForce: 250,
    frictionSlip: 13.6,
    suspensionStiffness: 36,
    suspensionCompression: 2.92,
    suspensionRelaxation: 4.08,
    suspensionRest: 0.34,
    maxSuspensionTravel: 0.22,
    maxSuspensionForce: 6400,
    airTorque: 11.8,
    wheelRadius: 0.38,
    halfExtents: { x: 1.08, y: 0.24, z: 0.42 },
    comOffsetY: -0.18,
    fuelCapacity: 100,
    fuelBurnRate: 2.35,
    unlockCost: 0,
    maxSpeed: 18.6,
    color: 0xe0a126,
    accent: 0x2c3a2e,
    wheelCount: 4,
    vehicleClass: 'trail',
  },
  'summit-buggy': {
    id: 'summit-buggy',
    name: 'Dune Buggy',
    archetype: 'buggy',
    blurb: 'Fast and agile in the air. Less stable on rough climbs.',
    mass: 138,
    engineForce: 510,
    brakeForce: 34,
    reverseForce: 270,
    frictionSlip: 10.2,
    suspensionStiffness: 28,
    suspensionCompression: 2.28,
    suspensionRelaxation: 3.42,
    suspensionRest: 0.4,
    maxSuspensionTravel: 0.26,
    maxSuspensionForce: 5400,
    airTorque: 12.4,
    wheelRadius: 0.4,
    halfExtents: { x: 1.02, y: 0.2, z: 0.46 },
    comOffsetY: -0.22,
    fuelCapacity: 90,
    fuelBurnRate: 3.15,
    unlockCost: 2200,
    maxSpeed: 22.4,
    color: 0xd4572a,
    accent: 0x1f2a33,
    wheelCount: 4,
    vehicleClass: 'trail',
  },
  'peak-hauler': {
    id: 'peak-hauler',
    name: 'Rock Crawler',
    archetype: 'crawler',
    blurb: 'Strong low-speed torque and long suspension. Lower top speed.',
    mass: 204,
    engineForce: 560,
    brakeForce: 52,
    reverseForce: 310,
    frictionSlip: 15.1,
    suspensionStiffness: 42,
    suspensionCompression: 3.28,
    suspensionRelaxation: 4.12,
    suspensionRest: 0.38,
    maxSuspensionTravel: 0.28,
    maxSuspensionForce: 7800,
    airTorque: 8.6,
    wheelRadius: 0.44,
    halfExtents: { x: 1.2, y: 0.28, z: 0.5 },
    comOffsetY: -0.24,
    fuelCapacity: 120,
    fuelBurnRate: 2.85,
    unlockCost: 2800,
    maxSpeed: 15.4,
    color: 0x3d7ea6,
    accent: 0x243028,
    wheelCount: 4,
    vehicleClass: 'trail',
  },
  'rally-car': {
    id: 'rally-car',
    name: 'Ridge Rally',
    archetype: 'rally',
    blurb: 'Quick launch and smooth-course speed. Low clearance on rough ground.',
    mass: 148,
    engineForce: 530,
    brakeForce: 40,
    reverseForce: 260,
    frictionSlip: 12.4,
    suspensionStiffness: 40,
    suspensionCompression: 3.02,
    suspensionRelaxation: 3.82,
    suspensionRest: 0.32,
    maxSuspensionTravel: 0.2,
    maxSuspensionForce: 6000,
    airTorque: 12.6,
    wheelRadius: 0.34,
    halfExtents: { x: 1.12, y: 0.18, z: 0.4 },
    comOffsetY: -0.17,
    fuelCapacity: 92,
    fuelBurnRate: 2.7,
    unlockCost: 3000,
    maxSpeed: 23.2,
    color: 0xf0d36a,
    accent: 0x1c2830,
    wheelCount: 4,
    vehicleClass: 'trail',
  },
  'monster-truck': {
    id: 'monster-truck',
    name: 'Crag Hauler',
    archetype: 'monster',
    blurb: 'Tall clearance and long travel. Higher center of mass and rollover risk.',
    mass: 228,
    engineForce: 575,
    brakeForce: 40,
    reverseForce: 300,
    frictionSlip: 14.2,
    suspensionStiffness: 30,
    suspensionCompression: 3,
    suspensionRelaxation: 5.2,
    suspensionRest: 0.5,
    maxSuspensionTravel: 0.38,
    maxSuspensionForce: 8200,
    airTorque: 15,
    wheelRadius: 0.56,
    halfExtents: { x: 1.22, y: 0.32, z: 0.54 },
    comOffsetY: -0.18,
    fuelCapacity: 118,
    fuelBurnRate: 3.05,
    unlockCost: 3800,
    maxSpeed: 16.8,
    color: 0x6b3fa0,
    accent: 0x22182c,
    wheelCount: 4,
    vehicleClass: 'trail',
  },
  'dirt-bike': {
    id: 'dirt-bike',
    name: 'Ridge Dirt Bike',
    archetype: 'bike',
    blurb: 'Light two-wheel climber with quick air control and a narrow stance.',
    mass: 92,
    engineForce: 430,
    brakeForce: 32,
    reverseForce: 180,
    frictionSlip: 12.8,
    suspensionStiffness: 34,
    suspensionCompression: 2.7,
    suspensionRelaxation: 3.9,
    suspensionRest: 0.38,
    maxSuspensionTravel: 0.26,
    maxSuspensionForce: 4200,
    airTorque: 13.4,
    wheelRadius: 0.38,
    halfExtents: { x: 0.92, y: 0.15, z: 0.16 },
    comOffsetY: -0.28,
    fuelCapacity: 78,
    fuelBurnRate: 2.05,
    unlockCost: 1800,
    maxSpeed: 21.2,
    color: 0xe24b2a,
    accent: 0x1a1f24,
    wheelCount: 2,
    vehicleClass: 'bike',
  },
  'adventure-bike': {
    id: 'adventure-bike',
    name: 'Trail Adventure Bike',
    archetype: 'adventure-bike',
    blurb: 'Heavier dual-sport with calmer balance assist and longer travel.',
    mass: 118,
    engineForce: 448,
    brakeForce: 36,
    reverseForce: 200,
    frictionSlip: 13.4,
    suspensionStiffness: 32,
    suspensionCompression: 2.84,
    suspensionRelaxation: 4.02,
    suspensionRest: 0.4,
    maxSuspensionTravel: 0.28,
    maxSuspensionForce: 5000,
    airTorque: 12.2,
    wheelRadius: 0.41,
    halfExtents: { x: 1.02, y: 0.16, z: 0.18 },
    comOffsetY: -0.3,
    fuelCapacity: 96,
    fuelBurnRate: 2.2,
    unlockCost: 2500,
    maxSpeed: 19.4,
    color: 0x3f8f6a,
    accent: 0x1c2822,
    wheelCount: 2,
    vehicleClass: 'bike',
  },
  'modern-rally': {
    id: 'modern-rally',
    name: 'Apex Hatch',
    archetype: 'modern',
    blurb: 'Modern rally hatch with a planted chassis and sharp launch.',
    mass: 142,
    engineForce: 518,
    brakeForce: 42,
    reverseForce: 255,
    frictionSlip: 12.8,
    suspensionStiffness: 42,
    suspensionCompression: 3.08,
    suspensionRelaxation: 3.88,
    suspensionRest: 0.33,
    maxSuspensionTravel: 0.2,
    maxSuspensionForce: 6100,
    airTorque: 12.4,
    wheelRadius: 0.35,
    halfExtents: { x: 1.1, y: 0.19, z: 0.42 },
    comOffsetY: -0.18,
    fuelCapacity: 90,
    fuelBurnRate: 2.55,
    unlockCost: 3600,
    maxSpeed: 23.6,
    color: 0x2f6fdb,
    accent: 0x121820,
    wheelCount: 4,
    vehicleClass: 'modern',
  },
  'adventure-suv': {
    id: 'adventure-suv',
    name: 'Range SUV',
    archetype: 'suv',
    blurb: 'Modern adventure SUV with composed grip and moderate clearance.',
    mass: 186,
    engineForce: 478,
    brakeForce: 44,
    reverseForce: 270,
    frictionSlip: 13.8,
    suspensionStiffness: 35,
    suspensionCompression: 2.96,
    suspensionRelaxation: 4.04,
    suspensionRest: 0.38,
    maxSuspensionTravel: 0.24,
    maxSuspensionForce: 7000,
    airTorque: 10.4,
    wheelRadius: 0.4,
    halfExtents: { x: 1.16, y: 0.28, z: 0.48 },
    comOffsetY: -0.2,
    fuelCapacity: 112,
    fuelBurnRate: 2.6,
    unlockCost: 3200,
    maxSpeed: 18.8,
    color: 0xc9b48a,
    accent: 0x243028,
    wheelCount: 4,
    vehicleClass: 'modern',
  },
  'performance-pickup': {
    id: 'performance-pickup',
    name: 'Haul Pickup',
    archetype: 'pickup',
    blurb: 'Performance pickup with a long bed, strong pull, and steady landings.',
    mass: 210,
    engineForce: 545,
    brakeForce: 50,
    reverseForce: 295,
    frictionSlip: 14.4,
    suspensionStiffness: 38,
    suspensionCompression: 3.1,
    suspensionRelaxation: 4.1,
    suspensionRest: 0.4,
    maxSuspensionTravel: 0.26,
    maxSuspensionForce: 7600,
    airTorque: 9.4,
    wheelRadius: 0.43,
    halfExtents: { x: 1.28, y: 0.28, z: 0.5 },
    comOffsetY: -0.22,
    fuelCapacity: 124,
    fuelBurnRate: 2.9,
    unlockCost: 3700,
    maxSpeed: 17.6,
    color: 0xc45a2a,
    accent: 0x241810,
    wheelCount: 4,
    vehicleClass: 'modern',
  },
  'electric-offroader': {
    id: 'electric-offroader',
    name: 'Volt Ridge',
    archetype: 'electric',
    blurb: 'Electric off-roader with instant low-speed torque and a quiet cabin.',
    mass: 198,
    engineForce: 500,
    brakeForce: 46,
    reverseForce: 280,
    frictionSlip: 13.9,
    suspensionStiffness: 37,
    suspensionCompression: 2.98,
    suspensionRelaxation: 4.06,
    suspensionRest: 0.37,
    maxSuspensionTravel: 0.24,
    maxSuspensionForce: 7200,
    airTorque: 11.2,
    wheelRadius: 0.39,
    halfExtents: { x: 1.14, y: 0.26, z: 0.46 },
    comOffsetY: -0.23,
    fuelCapacity: 108,
    fuelBurnRate: 2.15,
    unlockCost: 4500,
    maxSpeed: 20.4,
    color: 0x7ad0c4,
    accent: 0x142428,
    wheelCount: 4,
    vehicleClass: 'modern',
  },
};

export const PAINTS: Record<PaintId, { id: PaintId; name: string; color: number; cost: number }> = {
  stock: { id: 'stock', name: 'Stock', color: 0, cost: 0 },
  ember: { id: 'ember', name: 'Ember', color: 0xc4452d, cost: 140 },
  tide: { id: 'tide', name: 'Tide', color: 0x2f7f9a, cost: 140 },
  moss: { id: 'moss', name: 'Moss', color: 0x3f8f4a, cost: 140 },
  sand: { id: 'sand', name: 'Sand', color: 0xc4a15a, cost: 180 },
  night: { id: 'night', name: 'Night', color: 0x2a3344, cost: 180 },
  ridge: { id: 'ridge', name: 'Ridge', color: 0x6b7c3a, cost: 0 },
  dusk: { id: 'dusk', name: 'Dusk', color: 0x8a4b6b, cost: 0 },
  volt: { id: 'volt', name: 'Volt', color: 0x3ecfbf, cost: 0 },
  drover: { id: 'drover', name: 'Drover', color: 0x8c5a2e, cost: 0 },
  mirage: { id: 'mirage', name: 'Mirage', color: 0xe09a3e, cost: 0 },
  glacier: { id: 'glacier', name: 'Glacier', color: 0xa9d4e8, cost: 0 },
  thorn: { id: 'thorn', name: 'Thorn', color: 0x1f5c3a, cost: 0 },
  cinder: { id: 'cinder', name: 'Cinder', color: 0x8f1f1a, cost: 0 },
  aurum: { id: 'aurum', name: 'Aurum', color: 0xe3b62f, cost: 0 },
};

/** The paint a vehicle wears: its own, or the shared one that older saves have. */
export function paintFor(save: Pick<SaveData, 'cosmetics'>, vehicle: VehicleId): PaintId {
  return save.cosmetics.vehiclePaints[vehicle] ?? save.cosmetics.paint;
}

export const WHEEL_STYLES: Record<WheelStyleId, { id: WheelStyleId; name: string; width: number; hub: number; cost: number }> = {
  stock: { id: 'stock', name: 'Stock', width: 0.28, hub: 0.42, cost: 0 },
  rally: { id: 'rally', name: 'Rally', width: 0.24, hub: 0.5, cost: 120 },
  heavy: { id: 'heavy', name: 'Heavy', width: 0.34, hub: 0.36, cost: 120 },
  knobby: { id: 'knobby', name: 'Knobby', width: 0.38, hub: 0.32, cost: 160 },
};

export const TUNING_PRESETS: Record<
  TuningPreset,
  { id: TuningPreset; name: string; blurb: string; engine: number; grip: number; suspension: number; brakes: number; maxSpeed: number }
> = {
  balanced: {
    id: 'balanced',
    name: 'Balanced',
    blurb: 'Stock trade-offs. No hidden bonuses.',
    engine: 1,
    grip: 1,
    suspension: 1,
    brakes: 1,
    maxSpeed: 1,
  },
  climbing: {
    id: 'climbing',
    name: 'Climbing',
    blurb: 'More pull and bite. Slightly lower top speed.',
    engine: 1.08,
    grip: 1.06,
    suspension: 1.04,
    brakes: 1.02,
    maxSpeed: 0.94,
  },
  speed: {
    id: 'speed',
    name: 'Speed',
    blurb: 'Higher top speed. Softer climb and landing manners.',
    engine: 1.02,
    grip: 0.96,
    suspension: 0.94,
    brakes: 0.98,
    maxSpeed: 1.08,
  },
};

export const DEFAULT_UPGRADES: UpgradeLevels = {
  engine: 0,
  grip: 0,
  suspension: 0,
  brakes: 0,
  fuel: 0,
};

export const CONTROL_LAYOUTS: Record<ControlLayout, { gas: string[]; brake: string[]; label: string; /** Runs that are steered. Gas and brake are up and down there. */ steered: { gas: string[]; brake: string[]; left: string[]; right: string[] } }> = {
  standard: {
    gas: ['KeyD', 'ArrowRight', 'KeyW', 'ArrowUp'],
    brake: ['KeyA', 'ArrowLeft', 'KeyS', 'ArrowDown'],
    label: 'WASD / arrows',
    steered: { gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'] },
  },
  arrows: {
    gas: ['ArrowRight', 'ArrowUp'],
    brake: ['ArrowLeft', 'ArrowDown'],
    label: 'Arrows only',
    steered: { gas: ['ArrowUp'], brake: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] },
  },
};

export function upgradeCost(id: UpgradeId, currentLevel: number): number {
  if (currentLevel >= UPGRADE_MAX_LEVEL) return Number.POSITIVE_INFINITY;
  return Math.round(UPGRADE_BASE_COST[id] * UPGRADE_COST_GROWTH ** currentLevel);
}

export function applyTuningPreset(base: VehicleTuning, preset: TuningPreset): VehicleTuning {
  const tune = TUNING_PRESETS[preset] ?? TUNING_PRESETS.balanced;
  return {
    ...base,
    engineForce: base.engineForce * tune.engine,
    reverseForce: base.reverseForce * tune.engine,
    frictionSlip: base.frictionSlip * tune.grip,
    suspensionStiffness: base.suspensionStiffness * tune.suspension,
    maxSuspensionForce: base.maxSuspensionForce * tune.suspension,
    brakeForce: base.brakeForce * tune.brakes,
    maxSpeed: base.maxSpeed * tune.maxSpeed,
  };
}

const SUSPENSION_DAMPING = 0.1;
const SUSPENSION_AIR = 0.05;

export function applyUpgrades(base: VehicleTuning, upgrades: UpgradeLevels, preset: TuningPreset = 'balanced'): VehicleTuning {
  const tuned = applyTuningPreset(base, preset);
  const engine = 1 + upgrades.engine * 0.08;
  const grip = 1 + upgrades.grip * 0.07;
  const suspension = 1 + upgrades.suspension * 0.08;
  const brakes = 1 + upgrades.brakes * 0.08;
  const fuel = 1 + upgrades.fuel * 0.1;
  return {
    ...tuned,
    engineForce: tuned.engineForce * engine,
    reverseForce: tuned.reverseForce * engine,
    frictionSlip: tuned.frictionSlip * grip,
    suspensionStiffness: tuned.suspensionStiffness * suspension,
    // Stiffer springs need stronger dampers, or the upgrade throws the car off the next crest nose first.
    suspensionRelaxation: tuned.suspensionRelaxation * (1 + upgrades.suspension * SUSPENSION_DAMPING),
    suspensionCompression: tuned.suspensionCompression * (1 + upgrades.suspension * SUSPENSION_DAMPING),
    // The same upgrade lets the driver correct the nose faster, to match the speed the engine upgrade adds.
    airTorque: tuned.airTorque * (1 + upgrades.suspension * SUSPENSION_AIR),
    maxSuspensionForce: tuned.maxSuspensionForce * suspension,
    brakeForce: tuned.brakeForce * brakes,
    fuelCapacity: tuned.fuelCapacity * fuel,
    fuelBurnRate: tuned.fuelBurnRate * (1 - upgrades.fuel * 0.03),
  };
}

export function paintColor(vehicle: VehicleTuning, paint: PaintId): number {
  return paint === 'stock' ? vehicle.color : PAINTS[paint].color;
}

export function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

export function defaultQuality(): QualityPreset {
  if (typeof window === 'undefined') return 'medium';
  if (isMobileViewport() || window.innerWidth < 900) return 'low';
  return 'medium';
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function wantsPerfOverlay(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('perf');
}

export function wantsDebugOverlay(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('debug');
}
