import type { QualityPreset, UpgradeId, UpgradeLevels, VehicleId, VehicleTuning } from './types';

export const GAME_TITLE = 'Summit Rush';
export const SAVE_VERSION = 1;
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
export const FUEL_PICKUP_AMOUNT = 32;
export const PICKUP_RADIUS = 1.55;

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
  { pixelRatioCap: number; shadows: boolean; decorations: number; fogFar: number }
> = {
  low: { pixelRatioCap: 1.15, shadows: false, decorations: 0.45, fogFar: 78 },
  medium: { pixelRatioCap: 1.5, shadows: true, decorations: 0.75, fogFar: 96 },
  high: { pixelRatioCap: 2, shadows: true, decorations: 1, fogFar: 120 },
};

export const STARTER_VEHICLE: VehicleId = 'ridge-runner';

export const VEHICLES: Record<VehicleId, VehicleTuning> = {
  'ridge-runner': {
    id: 'ridge-runner',
    name: 'Ridge Runner',
    mass: 165,
    engineForce: 430,
    brakeForce: 34,
    reverseForce: 280,
    frictionSlip: 13.4,
    suspensionStiffness: 38,
    suspensionCompression: 2.6,
    suspensionRelaxation: 3.4,
    suspensionRest: 0.34,
    maxSuspensionTravel: 0.2,
    maxSuspensionForce: 6200,
    airTorque: 11.5,
    wheelRadius: 0.38,
    halfExtents: { x: 1.08, y: 0.24, z: 0.42 },
    comOffsetY: -0.16,
    fuelCapacity: 100,
    fuelBurnRate: 2.35,
    unlockCost: 0,
    color: 0xe0a126,
    accent: 0x2c3a2e,
  },
  'summit-buggy': {
    id: 'summit-buggy',
    name: 'Summit Buggy',
    mass: 142,
    engineForce: 490,
    brakeForce: 38,
    reverseForce: 560,
    frictionSlip: 10.4,
    suspensionStiffness: 30,
    suspensionCompression: 2.2,
    suspensionRelaxation: 3.1,
    suspensionRest: 0.38,
    maxSuspensionTravel: 0.24,
    maxSuspensionForce: 5600,
    airTorque: 13.2,
    wheelRadius: 0.4,
    halfExtents: { x: 1.02, y: 0.22, z: 0.44 },
    comOffsetY: -0.14,
    fuelCapacity: 92,
    fuelBurnRate: 3.35,
    unlockCost: 220,
    color: 0xd4572a,
    accent: 0x1f2a33,
  },
  'peak-hauler': {
    id: 'peak-hauler',
    name: 'Peak Hauler',
    mass: 198,
    engineForce: 520,
    brakeForce: 50,
    reverseForce: 480,
    frictionSlip: 13.2,
    suspensionStiffness: 40,
    suspensionCompression: 3.1,
    suspensionRelaxation: 3.8,
    suspensionRest: 0.32,
    maxSuspensionTravel: 0.18,
    maxSuspensionForce: 7400,
    airTorque: 9.4,
    wheelRadius: 0.42,
    halfExtents: { x: 1.18, y: 0.28, z: 0.48 },
    comOffsetY: -0.2,
    fuelCapacity: 118,
    fuelBurnRate: 3.55,
    unlockCost: 360,
    color: 0x3d7ea6,
    accent: 0x243028,
  },
};

export const DEFAULT_UPGRADES: UpgradeLevels = {
  engine: 0,
  grip: 0,
  suspension: 0,
  fuel: 0,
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

export function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

export function defaultQuality(): QualityPreset {
  if (typeof window === 'undefined') return 'medium';
  if (isMobileViewport() || window.innerWidth < 900) return 'low';
  return 'medium';
}
