export const RUSH_MAX = 100;
export const RUSH_DURATION = 5;
export const RUSH_LANDING = 18;
export const RUSH_FLIP = 24;
export const RUSH_OVERTAKE = 10;
export const RUSH_LONG_JUMP = 20;
export const RUSH_LONG_JUMP_AIR = 0.7;
export const RUSH_DRIVE_PER_METER = 0.34;
export const RUSH_MIN_TRAVEL = 2.4;
export const RUSH_ENGINE_SCALE = 1.7;
export const RUSH_AIR_SCALE = 1;
export const RUSH_SPEED_SCALE = 1.3;

export interface RushState {
  enabled: boolean;
  value: number;
  peak: number;
  active: boolean;
  remaining: number;
  activations: number;
  lastAwardX: number;
  lastDriveX: number;
  lastLandings: number;
  lastFlips: number;
  suppressUntilX: number;
  label: string;
  ready: boolean;
}

/** Every mode has Rush. In a race the rivals charge and spend the same meter as the player. */
export function rushEnabledForMode(_mode: string): boolean {
  return true;
}

export function createRush(enabled: boolean, start = 0): RushState {
  return {
    enabled,
    value: start,
    peak: start,
    active: false,
    remaining: 0,
    activations: 0,
    lastAwardX: 0,
    lastDriveX: 0,
    lastLandings: 0,
    lastFlips: 0,
    suppressUntilX: 0,
    label: '',
    ready: false,
  };
}

export function noteRushRevival(rush: RushState, distance: number): void {
  rush.active = false;
  rush.remaining = 0;
  rush.suppressUntilX = distance + 8;
  rush.label = '';
  rush.ready = rush.enabled && rush.value >= RUSH_MAX;
}

export function tryActivateRush(rush: RushState): boolean {
  if (!rush.enabled || rush.active || rush.value < RUSH_MAX) return false;
  rush.active = true;
  rush.remaining = RUSH_DURATION;
  rush.value = 0;
  rush.ready = false;
  rush.activations += 1;
  rush.label = 'Rush';
  return true;
}

export function updateRush(
  rush: RushState,
  input: {
    dt: number;
    distance: number;
    speed: number;
    grounded: boolean;
    throttle: number;
    cleanLandings: number;
    flips: number;
    landedAirTime: number;
    activate: boolean;
    paused: boolean;
  },
): void {
  if (!rush.enabled) {
    rush.ready = false;
    return;
  }
  if (input.paused) return;

  if (rush.active) {
    rush.remaining = Math.max(0, rush.remaining - input.dt);
    if (rush.remaining <= 0) {
      rush.active = false;
      rush.remaining = 0;
      rush.label = 'Rush ended';
    }
    // Stunts landed during Rush are not banked for the next meter.
    rush.lastLandings = input.cleanLandings;
    rush.lastFlips = input.flips;
    return;
  }

  if (input.activate && tryActivateRush(rush)) return;

  const traveling = Math.abs(input.speed) >= 5.2 && input.distance > rush.suppressUntilX;
  if (traveling && input.grounded && input.throttle > 0.08 && input.distance > rush.lastDriveX + 1) {
    const gained = Math.min(4, (input.distance - rush.lastDriveX) * RUSH_DRIVE_PER_METER);
    rush.value = Math.min(RUSH_MAX, rush.value + gained);
    rush.lastDriveX = input.distance;
  }

  // One touchdown can be both a clean landing and a flip, so both share this travel check.
  const canAward = traveling && input.distance > rush.lastAwardX + RUSH_MIN_TRAVEL;
  if (canAward && input.cleanLandings > rush.lastLandings) {
    rush.value = Math.min(RUSH_MAX, rush.value + RUSH_LANDING);
    rush.label = 'Clean landing';
    rush.lastAwardX = input.distance;
    if (input.landedAirTime >= RUSH_LONG_JUMP_AIR) {
      rush.value = Math.min(RUSH_MAX, rush.value + RUSH_LONG_JUMP);
      rush.label = 'Long jump';
    }
  }
  rush.lastLandings = input.cleanLandings;

  if (canAward && input.flips > rush.lastFlips) {
    rush.value = Math.min(RUSH_MAX, rush.value + RUSH_FLIP);
    rush.label = 'Flip rush';
    rush.lastAwardX = input.distance;
  }
  rush.lastFlips = input.flips;

  rush.peak = Math.max(rush.peak, rush.value);
  rush.ready = rush.value >= RUSH_MAX;
  if (rush.ready) rush.label = 'Rush ready';
}

export function awardRushOvertake(rush: RushState, distance: number, speed: number): void {
  if (!rush.enabled || rush.active) return;
  if (distance <= rush.suppressUntilX || Math.abs(speed) < 5.2) return;
  if (distance <= rush.lastAwardX + RUSH_MIN_TRAVEL) return;
  rush.value = Math.min(RUSH_MAX, rush.value + RUSH_OVERTAKE);
  rush.label = 'Overtake';
  rush.lastAwardX = distance;
  rush.peak = Math.max(rush.peak, rush.value);
  rush.ready = rush.value >= RUSH_MAX;
}

/** Charge from a cleared encounter goal. It fills while Rush is running too, so a goal cleared on Rush is never wasted. */
export function awardRushGoal(rush: RushState, amount: number): void {
  if (!rush.enabled) return;
  rush.value = Math.min(RUSH_MAX, rush.value + amount);
  rush.peak = Math.max(rush.peak, rush.value);
  rush.ready = !rush.active && rush.value >= RUSH_MAX;
}

export function rushEngineScale(rush: RushState | null | undefined): number {
  return rush?.active ? RUSH_ENGINE_SCALE : 1;
}

export function rushAirScale(rush: RushState | null | undefined): number {
  return rush?.active ? RUSH_AIR_SCALE : 1;
}

/** Pull keeps going past the normal top speed, or Rush would only be felt on climbs. */
export function rushTopScale(rush: RushState | null | undefined): number {
  return rush?.active ? RUSH_SPEED_SCALE : 1;
}

export function rushSpeedCap(base: number, rush: RushState | null | undefined): number {
  return rush?.active ? base * RUSH_SPEED_SCALE : base;
}
