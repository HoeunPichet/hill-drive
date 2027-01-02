import type { VehicleId } from '../../shared/types';

export const ABILITY_MAX = 100;
export const ABILITY_COST = 100;
export const ABILITY_DURATION = 2.4;
export const ABILITY_RECHARGE_PER_METER = 0.55;

export interface AbilityDef {
  id: string;
  name: string;
  blurb: string;
}

export interface AbilityState {
  enabled: boolean;
  vehicleId: VehicleId;
  def: AbilityDef;
  energy: number;
  active: boolean;
  remaining: number;
  cooldown: number;
  lastDriveX: number;
  activations: number;
  label: string;
}

export const VEHICLE_ABILITIES: Record<VehicleId, AbilityDef> = {
  'ridge-runner': { id: 'climb-assist', name: 'Climb Assist', blurb: 'Adds bounded torque on steep climbs.' },
  'summit-buggy': { id: 'air-control', name: 'Air Trim', blurb: 'Adds bounded airborne pitch control.' },
  'peak-hauler': { id: 'low-range', name: 'Low Range', blurb: 'Trades speed for climbing torque.' },
  'rally-car': { id: 'turbo', name: 'Turbo', blurb: 'Short bounded acceleration burst.' },
  'monster-truck': { id: 'traction', name: 'Traction Lock', blurb: 'Adds bounded grip on loose ground.' },
  'dirt-bike': { id: 'wheelie', name: 'Wheelie', blurb: 'Adds bounded stunt pitch while grounded.' },
  'adventure-bike': { id: 'stability', name: 'Stability', blurb: 'Adds bounded two-wheel balance assist.' },
  'modern-rally': { id: 'burst', name: 'Launch Burst', blurb: 'Short bounded acceleration burst.' },
  'adventure-suv': { id: 'surefoot', name: 'Surefoot', blurb: 'Adds bounded climb and landing control.' },
  'performance-pickup': { id: 'haul', name: 'Haul Pull', blurb: 'Adds bounded pulling torque.' },
  'electric-offroader': { id: 'surge', name: 'Torque Surge', blurb: 'Instant bounded torque burst.' },
};

export function abilityEnabledForMode(mode: string): boolean {
  return mode !== 'race';
}

export function createAbility(vehicleId: VehicleId, enabled: boolean): AbilityState {
  return {
    enabled,
    vehicleId,
    def: VEHICLE_ABILITIES[vehicleId],
    energy: 35,
    active: false,
    remaining: 0,
    cooldown: 0,
    lastDriveX: 0,
    activations: 0,
    label: '',
  };
}

export function tryActivateAbility(ability: AbilityState): boolean {
  if (!ability.enabled || ability.active || ability.cooldown > 0 || ability.energy < ABILITY_COST) return false;
  ability.active = true;
  ability.remaining = ABILITY_DURATION;
  ability.energy = 0;
  ability.activations += 1;
  ability.label = ability.def.name;
  return true;
}

export function updateAbility(
  ability: AbilityState,
  input: {
    dt: number;
    distance: number;
    speed: number;
    throttle: number;
    activate: boolean;
    paused: boolean;
  },
): void {
  if (!ability.enabled) return;
  if (input.paused) return;
  ability.cooldown = Math.max(0, ability.cooldown - input.dt);
  if (ability.active) {
    ability.remaining = Math.max(0, ability.remaining - input.dt);
    if (ability.remaining <= 0) {
      ability.active = false;
      ability.remaining = 0;
      ability.cooldown = 1.2;
      ability.label = '';
    }
    return;
  }
  if (Math.abs(input.speed) >= 5.2 && input.throttle > 0.08 && input.distance > ability.lastDriveX + 1) {
    ability.energy = Math.min(ABILITY_MAX, ability.energy + (input.distance - ability.lastDriveX) * ABILITY_RECHARGE_PER_METER);
    ability.lastDriveX = input.distance;
  }
  if (input.activate) tryActivateAbility(ability);
}

export interface AbilityMods {
  engine: number;
  air: number;
  grip: number;
  /** Top speed multiplier while active. */
  speed?: number;
  /** Nose-up angle in radians that a grounded motorcycle balances toward. */
  wheelie?: number;
}

export function abilityDriveMods(
  ability: AbilityState | null | undefined,
  slope: number,
  grounded: boolean,
): AbilityMods {
  if (!ability?.active) return { engine: 1, air: 1, grip: 1 };
  switch (ability.def.id) {
    case 'climb-assist':
      return { engine: slope > 0.12 ? 1.16 : 1.06, air: 1, grip: 1.04 };
    case 'air-control':
      return { engine: 1, air: grounded ? 1.04 : 1.28, grip: 1 };
    case 'low-range':
      return { engine: slope > 0.06 ? 1.26 : 1.1, air: 1, grip: 1.06, speed: 0.72 };
    case 'turbo':
    case 'burst':
    case 'surge':
      return { engine: 1.2, air: 1, grip: 1 };
    case 'traction':
    case 'haul':
      return { engine: 1.08, air: 1, grip: 1.14 };
    case 'wheelie':
      return { engine: 1.06, air: 1.18, grip: 1, wheelie: 0.27 };
    case 'stability':
    case 'surefoot':
      return { engine: 1.05, air: 1.08, grip: 1.08 };
    default:
      return { engine: 1.08, air: 1.08, grip: 1.04 };
  }
}
