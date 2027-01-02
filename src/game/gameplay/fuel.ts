import { STOP_SPEED } from '../../shared/config';
import { clamp } from '../../shared/math';

export interface FuelState {
  fuel: number;
  capacity: number;
  emptyTimer: number;
  /** Seconds since the tank ran dry. */
  emptyFor: number;
}

export function createFuel(capacity: number): FuelState {
  return { fuel: capacity, capacity, emptyTimer: 0, emptyFor: 0 };
}

export function consumeFuel(
  state: FuelState,
  throttle: number,
  dt: number,
  burnRate: number,
  speed = 0,
  slip = 0,
): void {
  const throttleLoad = Math.min(1, Math.abs(throttle));
  const moving = Math.abs(speed) > 0.45;
  // A wide-open throttle is the thirsty part, and a spinning wheel burns fuel without moving anyone.
  const load = throttleLoad > 0.04 ? (0.22 + throttleLoad * throttleLoad * 0.78) * (1 + slip * 0.5) : moving ? 0.05 : 0;
  if (load <= 0) return;
  state.fuel = clamp(state.fuel - burnRate * load * dt, 0, state.capacity);
}

export function addFuel(state: FuelState, amount: number): number {
  const before = state.fuel;
  state.fuel = clamp(state.fuel + amount, 0, state.capacity);
  return state.fuel - before;
}

/** After this long on an empty tank, a vehicle slower than `ROLL_SPEED` has arrived. */
const ROLL_SECONDS = 5;
const ROLL_SPEED = 3.5;

export function updateFuelDepletion(state: FuelState, speed: number, dt: number): boolean {
  if (state.fuel > 0) {
    state.emptyTimer = 0;
    state.emptyFor = 0;
    return false;
  }
  state.emptyFor += dt;
  // Rolling on is part of the drive while it gets somewhere. Rocking in a dip for twenty seconds is not.
  if (state.emptyFor >= ROLL_SECONDS && Math.abs(speed) < ROLL_SPEED) return true;
  if (Math.abs(speed) <= STOP_SPEED) {
    state.emptyTimer += dt;
  } else {
    state.emptyTimer = Math.max(0, state.emptyTimer - dt * 0.5);
  }
  return state.emptyTimer >= 0.85;
}
