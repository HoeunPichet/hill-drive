import { STOP_SPEED } from '../../shared/config';
import { clamp } from '../../shared/math';

export interface FuelState {
  fuel: number;
  capacity: number;
  emptyTimer: number;
}

export function createFuel(capacity: number): FuelState {
  return { fuel: capacity, capacity, emptyTimer: 0 };
}

export function consumeFuel(
  state: FuelState,
  throttle: number,
  dt: number,
  burnRate: number,
): void {
  const load = 0.28 + Math.abs(throttle) * 0.72;
  state.fuel = clamp(state.fuel - burnRate * load * dt, 0, state.capacity);
}

export function addFuel(state: FuelState, amount: number): number {
  const before = state.fuel;
  state.fuel = clamp(state.fuel + amount, 0, state.capacity);
  return state.fuel - before;
}

export function updateFuelDepletion(state: FuelState, speed: number, dt: number): boolean {
  if (state.fuel > 0) {
    state.emptyTimer = 0;
    return false;
  }
  if (Math.abs(speed) <= STOP_SPEED) {
    state.emptyTimer += dt;
  } else {
    state.emptyTimer = Math.max(0, state.emptyTimer - dt * 0.5);
  }
  return state.emptyTimer >= 0.85;
}
