import type {
  BiomeId,
  ControlLayout,
  ModeId,
  PaintId,
  QualityPreset,
  UpgradeId,
  UpgradeLevels,
  VehicleId,
  VehicleTuning,
  WheelStyleId,
} from './types';

export const GAME_TITLE = 'Summit Rush';
export const SAVE_VERSION = 2;
export const SAVE_DB_NAME = 'summit-rush';
export const SAVE_STORE = 'saves';
export const SAVE_SLOT = 'slot-1';

export const PHYSICS_HZ = 60;
export const PHYSICS_DT = 1 / PHYSICS_HZ;
export const MAX_CATCHUP_STEPS = 4;
export const MAX_FRAME_DT = 0.1;
export const HUD_HZ = 8;

export const TRACK_HALF_WIDTH = 4.2;
export const CHUNK_LENGTH = 24;
export const CHUNK_SEGMENTS_X = 24;
export const CHUNK_SEGMENTS_Z = 4;
export const CHUNKS_AHEAD = 8;
export const CHUNKS_BEHIND = 3;
export const DEFAULT_SEED = 0x51f15e;

export const START_FLAT_DISTANCE = 38;
export const MAX_SLOPE = 0.92;

export const GRAVITY = -18;
export const COIN_VALUE = 8;
export const DISTANCE_COIN_RATE = 0.35;
export const AIRTIME_BONUS_PER_SEC = 6;
export const FLIP_BONUS = 40;
export const CLEAN_LANDING_BONUS = 18;
export const STUNT_CHAIN_BONUS = 12;
export const STUNT_CHAIN_WINDOW = 2.4;
export const STUNT_CHAIN_CAP = 8;
export const FUEL_PICKUP_AMOUNT = 32;
export const PICKUP_RADIUS = 1.55;
export const PICKUP_MAX_SLOPE = 0.72;

export const ROLLOVER_DOT = 0.12;
export const ROLLOVER_SECONDS = 2.15;
export const STOP_SPEED = 0.55;
export const CRASH_BELOW_TERRAIN = 6;

export const UPGRADE_MAX_LEVEL = 5;
export const UPGRADE_BASE_COST: Record<UpgradeId, number> = {
  engine: 40,
  grip: 35,
  suspension: 35,
  fuel: 30,
};
export const UPGRADE_COST_GROWTH = 1.55;

export const QUALITY: Record<
  QualityPreset,
  { pixelRatioCap: number; shadows: boolean; decorations: number; fogFar: number; particles: number; tireMarks: boolean }
> = {
  low: { pixelRatioCap: 1.15, shadows: false, decorations: 0.45, fogFar: 78, particles: 0, tireMarks: false },
  medium: { pixelRatioCap: 1.5, shadows: true, decorations: 0.75, fogFar: 96, particles: 28, tireMarks: false },
  high: { pixelRatioCap: 2, shadows: true, decorations: 1, fogFar: 120, particles: 48, tireMarks: true },
};

export const STARTER_VEHICLE: VehicleId = 'ridge-runner';
export const STARTER_BIOME: BiomeId = 'countryside';
export const STARTER_MODE: ModeId = 'adventure';

export const VEHICLES: Record<VehicleId, VehicleTuning> = {
  'ridge-runner': {
    id: 'ridge-runner',
    name: 'Trail Jeep',
    archetype: 'jeep',
    blurb: 'Balanced starter with moderate speed and grip.',
    mass: 165,
    engineForce: 455,
    brakeForce: 36,
    reverseForce: 250,
    frictionSlip: 13.6,
    suspensionStiffness: 36,
    suspensionCompression: 2.7,
    suspensionRelaxation: 3.5,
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
    suspensionCompression: 2.15,
    suspensionRelaxation: 3.0,
    suspensionRest: 0.4,
    maxSuspensionTravel: 0.26,
    maxSuspensionForce: 5400,
    airTorque: 14.4,
    wheelRadius: 0.4,
    halfExtents: { x: 1.02, y: 0.2, z: 0.46 },
    comOffsetY: -0.1,
    fuelCapacity: 90,
    fuelBurnRate: 3.15,
    unlockCost: 180,
    maxSpeed: 22.4,
    color: 0xd4572a,
    accent: 0x1f2a33,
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
    suspensionCompression: 3.2,
    suspensionRelaxation: 3.9,
    suspensionRest: 0.38,
    maxSuspensionTravel: 0.28,
    maxSuspensionForce: 7800,
    airTorque: 8.6,
    wheelRadius: 0.44,
    halfExtents: { x: 1.2, y: 0.28, z: 0.5 },
    comOffsetY: -0.24,
    fuelCapacity: 120,
    fuelBurnRate: 2.85,
    unlockCost: 280,
    maxSpeed: 15.4,
    color: 0x3d7ea6,
    accent: 0x243028,
  },
};

export const PAINTS: Record<PaintId, { id: PaintId; name: string; color: number; cost: number }> = {
  stock: { id: 'stock', name: 'Stock', color: 0, cost: 0 },
  ember: { id: 'ember', name: 'Ember', color: 0xc4452d, cost: 45 },
  tide: { id: 'tide', name: 'Tide', color: 0x2f7f9a, cost: 45 },
  moss: { id: 'moss', name: 'Moss', color: 0x3f8f4a, cost: 45 },
};

export const WHEEL_STYLES: Record<WheelStyleId, { id: WheelStyleId; name: string; width: number; hub: number; cost: number }> = {
  stock: { id: 'stock', name: 'Stock', width: 0.28, hub: 0.42, cost: 0 },
  rally: { id: 'rally', name: 'Rally', width: 0.24, hub: 0.5, cost: 40 },
  heavy: { id: 'heavy', name: 'Heavy', width: 0.34, hub: 0.36, cost: 40 },
};

export const DEFAULT_UPGRADES: UpgradeLevels = {
  engine: 0,
  grip: 0,
  suspension: 0,
  fuel: 0,
};

export const CONTROL_LAYOUTS: Record<ControlLayout, { gas: string[]; brake: string[]; label: string }> = {
  standard: {
    gas: ['KeyD', 'ArrowRight', 'KeyW', 'ArrowUp'],
    brake: ['KeyA', 'ArrowLeft', 'KeyS', 'ArrowDown'],
    label: 'WASD / arrows',
  },
  arrows: {
    gas: ['ArrowRight', 'ArrowUp'],
    brake: ['ArrowLeft', 'ArrowDown'],
    label: 'Arrows only',
  },
};

export function upgradeCost(id: UpgradeId, currentLevel: number): number {
  if (currentLevel >= UPGRADE_MAX_LEVEL) return Number.POSITIVE_INFINITY;
  return Math.round(UPGRADE_BASE_COST[id] * UPGRADE_COST_GROWTH ** currentLevel);
}

export function applyUpgrades(base: VehicleTuning, upgrades: UpgradeLevels): VehicleTuning {
  const engine = 1 + upgrades.engine * 0.08;
  const grip = 1 + upgrades.grip * 0.07;
  const suspension = 1 + upgrades.suspension * 0.08;
  const fuel = 1 + upgrades.fuel * 0.1;
  return {
    ...base,
    engineForce: base.engineForce * engine,
    reverseForce: base.reverseForce * engine,
    frictionSlip: base.frictionSlip * grip,
    suspensionStiffness: base.suspensionStiffness * suspension,
    maxSuspensionForce: base.maxSuspensionForce * suspension,
    fuelCapacity: base.fuelCapacity * fuel,
    fuelBurnRate: base.fuelBurnRate * (1 - upgrades.fuel * 0.03),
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
