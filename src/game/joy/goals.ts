import { CHASE_LEAD, GLIDE_SECONDS, type Encounter } from './director';
import type { EncounterKind } from './state';
import type { VehicleTuning } from '../../shared/types';

/** Rush charge for a cleared goal. It is the same for the player and every rival. */
export const ENCOUNTER_RUSH = 30;
export const ENCOUNTER_STREAK_COINS = 5;
export const ENCOUNTER_STREAK_CAP = 4;
export const ENCOUNTER_COIN_CAP = 200;
/** Fuel for a full coast. Smaller than the fuel the same stretch burns under power, so it cannot keep a run alive forever. */
export const COAST_FUEL = 6;
const COAST_GRACE_METERS = 6;
/** Wheelspin a slippery zone forgives, in seconds. It is long enough to feel the wheels go and lift. */
export const HAZARD_SPIN_LIMIT = 0.45;
const RESULT_SECONDS = 2.4;

export interface GoalInput {
  dt: number;
  x: number;
  /** Metres per second along the ground. */
  speed: number;
  /** The vehicle's own top speed after upgrades. */
  maxSpeed: number;
  throttle: number;
  cleanLandings: number;
  /** Wheelspin from 0 to 1. */
  slip?: number;
  hardLandings?: number;
  /** Seconds of the flight in progress, or 0 on the ground. */
  air?: number;
}

export interface GoalOutcome {
  encounter: Encounter;
  cleared: boolean;
  coins: number;
  fuel: number;
  streak: number;
}

export interface GoalTracker {
  index: number;
  active: boolean;
  time: number;
  best: number;
  worst: number;
  /** Seconds of wheelspin in this zone. */
  spin: number;
  landings: number;
  hard: number;
  /** Longest flight in this zone. */
  air: number;
  powered: boolean;
  streak: number;
  bestStreak: number;
  cleared: number;
  attempted: number;
  coins: number;
  clearedKinds: EncounterKind[];
  last: GoalOutcome | null;
  resultTime: number;
}

export function createGoalTracker(): GoalTracker {
  return {
    index: 0,
    active: false,
    time: 0,
    best: 0,
    worst: 0,
    spin: 0,
    landings: 0,
    hard: 0,
    air: 0,
    powered: false,
    streak: 0,
    bestStreak: 0,
    cleared: 0,
    attempted: 0,
    coins: 0,
    clearedKinds: [],
    last: null,
    resultTime: 0,
  };
}

/** Top speed of the Trail Jeep. Up to here a vehicle holds about 80% of its top speed on a ridge. */
const HILL_SPEED = 18.6;
const ABOVE_HILL_SPEED = 0.4;
const BIKE_PACE = 0.9;

/**
 * The speed that goals are measured by. A fast vehicle cannot use all of its top speed on hills, and a bike still less, so
 * goals that asked for a share of the top speed were close to impossible in them.
 */
export function goalPace(tuning: { maxSpeed: number; vehicleClass: VehicleTuning['vehicleClass'] }): number {
  const pace = Math.min(tuning.maxSpeed, HILL_SPEED + (tuning.maxSpeed - HILL_SPEED) * ABOVE_HILL_SPEED);
  return tuning.vehicleClass === 'bike' ? pace * BIKE_PACE : pace;
}

/** Seconds the rival needs from gate to gate. */
export function rivalSprintTime(encounter: Encounter, maxSpeed: number): number {
  return (encounter.endX - encounter.startX) / (encounter.targetRatio * maxSpeed);
}

export function stepGoals(tracker: GoalTracker, encounters: Encounter[], input: GoalInput): GoalOutcome | null {
  tracker.resultTime = Math.max(0, tracker.resultTime - input.dt);
  const encounter = encounters[tracker.index];
  if (!encounter || input.x < encounter.startX) return null;
  if (!tracker.active) {
    // A respawn or a very late start can skip a zone. It is passed over, not failed.
    if (input.x > encounter.endX) {
      tracker.index += 1;
      return null;
    }
    tracker.active = true;
    tracker.time = 0;
    tracker.best = input.speed;
    tracker.worst = input.speed;
    tracker.spin = 0;
    tracker.landings = input.cleanLandings;
    tracker.hard = input.hardLandings ?? 0;
    tracker.air = 0;
    tracker.powered = false;
  }
  tracker.time += input.dt;
  tracker.best = Math.max(tracker.best, input.speed);
  tracker.worst = Math.min(tracker.worst, input.speed);
  if ((input.slip ?? 0) > 0.2) tracker.spin += input.dt;
  if (input.throttle > 0.2 && input.x > encounter.startX + COAST_GRACE_METERS) tracker.powered = true;

  tracker.air = Math.max(tracker.air, input.air ?? 0);
  if (encounter.kind === 'chase' && chaseFront(tracker, encounter, input.maxSpeed) >= input.x) return settle(tracker, encounter, false);
  if (encounter.kind === 'courier' && (input.hardLandings ?? 0) > tracker.hard) return settle(tracker, encounter, false);
  if (encounter.kind === 'glide' && tracker.air >= (encounter.seconds ?? GLIDE_SECONDS)) return settle(tracker, encounter, true);
  const landed = encounter.kind === 'stunt' && input.cleanLandings > tracker.landings;
  if (input.x < encounter.endX && !landed) return null;
  return settle(tracker, encounter, landed || goalMet(tracker, encounter, input));
}

function goalMet(tracker: GoalTracker, encounter: Encounter, input: GoalInput): boolean {
  const target = encounter.targetRatio * input.maxSpeed;
  switch (encounter.kind) {
    case 'technical':
      return input.speed >= target;
    case 'shortcut':
      return tracker.best >= target;
    case 'hazard':
      return tracker.worst >= target && tracker.spin <= HAZARD_SPIN_LIMIT;
    case 'scenic':
      return !tracker.powered;
    case 'chase':
      return true;
    case 'courier':
      return tracker.time <= rivalSprintTime(encounter, input.maxSpeed);
    case 'rival':
      return tracker.time <= rivalSprintTime(encounter, input.maxSpeed);
    default:
      return false;
  }
}

function settle(tracker: GoalTracker, encounter: Encounter, cleared: boolean): GoalOutcome {
  tracker.index += 1;
  tracker.active = false;
  tracker.attempted += 1;
  let coins = 0;
  if (cleared) {
    coins = Math.min(
      ENCOUNTER_COIN_CAP - tracker.coins,
      encounter.coins + Math.min(ENCOUNTER_STREAK_CAP, tracker.streak) * ENCOUNTER_STREAK_COINS,
    );
    tracker.streak += 1;
    tracker.bestStreak = Math.max(tracker.bestStreak, tracker.streak);
    tracker.cleared += 1;
    tracker.coins += coins;
    tracker.clearedKinds.push(encounter.kind);
  } else {
    tracker.streak = 0;
  }
  const outcome = { encounter, cleared, coins, fuel: cleared && encounter.kind === 'scenic' ? COAST_FUEL : 0, streak: tracker.streak };
  tracker.last = outcome;
  tracker.resultTime = RESULT_SECONDS;
  return outcome;
}

/** World x of what rolls down behind the vehicle. It keeps one speed, so the whole chase can be read from the start. */
export function chaseFront(tracker: GoalTracker, encounter: Encounter, maxSpeed: number): number {
  return encounter.startX - CHASE_LEAD + tracker.time * encounter.targetRatio * maxSpeed;
}

export interface GoalHud {
  id: string;
  kind: EncounterKind;
  name: string;
  phase: 'ahead' | 'active' | 'cleared' | 'missed';
  goal: string;
  /** Metres to the gate while ahead. */
  distance: number;
  /** Way through the zone, 0 to 1. */
  progress: number;
  /** The goal is being met right now. */
  onTarget: boolean;
  coins: number;
  streak: number;
}

const kph = (metresPerSecond: number) => Math.round(metresPerSecond * 3.6);

export function goalText(encounter: Encounter, maxSpeed: number): string {
  const target = kph(encounter.targetRatio * maxSpeed);
  switch (encounter.kind) {
    case 'technical':
      return `Reach the top at ${target} km/h`;
    case 'shortcut':
      return `Hit ${target} km/h`;
    case 'hazard':
      return `No wheelspin, stay above ${target} km/h`;
    case 'stunt':
      return 'Land it clean';
    case 'scenic':
      return 'No gas to the far gate';
    case 'chase':
      return `Stay ahead, ${target} km/h is enough`;
    case 'courier':
      return `${rivalSprintTime(encounter, maxSpeed).toFixed(1)} s, no hard landing`;
    case 'glide':
      return `Stay up for ${(encounter.seconds ?? GLIDE_SECONDS).toFixed(1)} s`;
    default:
      return `Beat ${rivalSprintTime(encounter, maxSpeed).toFixed(1)} s to the gate`;
  }
}

export function goalHud(tracker: GoalTracker, encounters: Encounter[], x: number, speed: number, maxSpeed: number, paysCoins: boolean): GoalHud | null {
  const encounter = encounters[tracker.index];
  const near = encounter && x >= encounter.warnX;
  if (tracker.last && tracker.resultTime > 0 && !tracker.active) {
    const { encounter: done, cleared, coins, streak } = tracker.last;
    return {
      id: done.id,
      kind: done.kind,
      name: done.name,
      phase: cleared ? 'cleared' : 'missed',
      goal: cleared ? 'Cleared' : 'Missed. No penalty.',
      distance: 0,
      progress: 1,
      onTarget: cleared,
      coins: paysCoins ? coins : 0,
      streak,
    };
  }
  if (!encounter || !near) return null;
  const target = encounter.targetRatio * maxSpeed;
  const length = encounter.endX - encounter.startX;
  const progress = Math.min(1, Math.max(0, (x - encounter.startX) / length));
  let onTarget = true;
  if (encounter.kind === 'technical') onTarget = speed >= target;
  else if (encounter.kind === 'shortcut') onTarget = (tracker.active ? tracker.best : speed) >= target;
  else if (encounter.kind === 'hazard') onTarget = (tracker.active ? tracker.worst : speed) >= target && (!tracker.active || tracker.spin <= HAZARD_SPIN_LIMIT);
  else if (encounter.kind === 'scenic') onTarget = !tracker.active || !tracker.powered;
  else if (encounter.kind === 'chase') onTarget = !tracker.active || x - chaseFront(tracker, encounter, maxSpeed) > 8;
  else if (encounter.kind === 'rival' || encounter.kind === 'courier') onTarget = !tracker.active || tracker.time / rivalSprintTime(encounter, maxSpeed) <= progress + 0.01;
  return {
    id: encounter.id,
    kind: encounter.kind,
    name: encounter.name,
    phase: tracker.active ? 'active' : 'ahead',
    goal: goalText(encounter, maxSpeed),
    distance: Math.max(0, encounter.startX - x),
    progress: tracker.active ? progress : 0,
    onTarget,
    coins: paysCoins ? encounter.coins + Math.min(ENCOUNTER_STREAK_CAP, tracker.streak) * ENCOUNTER_STREAK_COINS : 0,
    streak: tracker.streak,
  };
}
