import {
  CRASH_BELOW_TERRAIN,
  FLIP_BONUS,
  ROLLOVER_DOT,
  ROLLOVER_SECONDS,
  WRECK_DOT,
  WRECK_RATE,
  STUNT_CHAIN_DISTANCE,
  STUNT_CHAIN_WINDOW,
} from '../../shared/config';
import type { BiomeId, ModeId, RunEndReason } from '../../shared/types';
import type { Touchdown } from '../physics/vehicle';
import { wrapAngle } from '../../shared/math';
import { roadHeightAt, type SideRoad } from '../terrain/sideRoad';
import { MODES } from '../modes/modes';
import { createFuel, consumeFuel, addFuel, updateFuelDepletion, type FuelState } from './fuel';
import { createFlow, type FlowState } from './flow';
import { scoreRun, type ScoreBreakdown } from './economy';

export interface RunState {
  runId: string;
  seed: number;
  biome: BiomeId;
  mode: ModeId;
  /** The side road under the wheels, if the player left the trail. */
  road: SideRoad | null;
  distance: number;
  coins: number;
  airtime: number;
  flips: number;
  cleanLandings: number;
  stuntChains: number;
  stuntTimer: number;
  pendingStunts: number;
  lastLandingX: number;
  fuel: FuelState;
  airborne: boolean;
  airTimer: number;
  pitchAccum: number;
  lastPitch: number;
  lastAirVy: number;
  rolloverTimer: number;
  elapsed: number;
  ended: boolean;
  reason: RunEndReason | null;
  collectedIds: Set<string>;
  stuntLabel: string;
  finishDistance: number | null;
  practice: boolean;
  flow: FlowState;
  goalCoins: number;
  peakAir: number;
  hardLandings: number;
  perfectLandings: number;
  /** Perfect landings in a row. Any other real landing ends it. */
  perfectStreak: number;
  cargo: number;
}

export function createRun(
  runId: string,
  seed: number,
  fuelCapacity: number,
  biome: BiomeId = 'countryside',
  mode: ModeId = 'adventure',
  finishDistance: number | null = MODES[mode].finishDistance,
): RunState {
  return {
    runId,
    seed,
    biome,
    mode,
    road: null,
    distance: 0,
    coins: 0,
    airtime: 0,
    flips: 0,
    cleanLandings: 0,
    stuntChains: 0,
    stuntTimer: 0,
    pendingStunts: 0,
    lastLandingX: 0,
    fuel: createFuel(fuelCapacity),
    airborne: false,
    airTimer: 0,
    pitchAccum: 0,
    lastPitch: 0,
    lastAirVy: 0,
    rolloverTimer: 0,
    elapsed: 0,
    ended: false,
    reason: null,
    collectedIds: new Set(),
    stuntLabel: '',
    finishDistance,
    practice: mode === 'practice',
    flow: createFlow(),
    goalCoins: 0,
    peakAir: 0,
    hardLandings: 0,
    perfectLandings: 0,
    perfectStreak: 0,
    cargo: 100,
  };
}

/** What the wheels and the body did in one physics step. */
export interface ContactStep {
  /** True only in free flight. A vehicle lying on its roof or dropped by a respawn is not flying. */
  flying: boolean;
  touchdown: Touchdown | null;
}

/** What the rules in `stepAir` ask for, in the words the player sees. */
export const CLEAN_LANDING_HELP = 'A clean landing: a real jump, then every wheel down together with the nose along the slope. Tap Brake in the air to lower the nose, Gas to raise it.';
/** Nose angle against the road that still counts as a clean landing. */
const CLEAN_ANGLE = 0.3;
const CLEAN_IMPACT = 10.2;

function noteTouchdown(run: RunState, clean: boolean, perfect: boolean): void {
  if (run.airTimer > run.peakAir) run.peakAir = run.airTimer;
  if (run.distance <= 4 || run.airTimer <= 0.28) return;
  if (clean && perfect) run.perfectLandings += 1;
  run.perfectStreak = clean && perfect ? run.perfectStreak + 1 : 0;
  if (!clean) {
    run.hardLandings += 1;
    run.cargo = Math.max(0, run.cargo - 16);
  }
}

/** A respawn is neither a jump nor a landing, so whatever the racer was doing in the air is dropped. */
export function clearAirState(run: RunState): void {
  run.airborne = false;
  run.airTimer = 0;
  run.pitchAccum = 0;
  run.lastAirVy = 0;
  run.rolloverTimer = 0;
}

/** Airtime, flips, landings, and combos. Solo runs, the player in a race, and every rival share it. */
function stepAir(
  run: RunState,
  input: {
    x: number;
    pitch: number;
    upY: number;
    grounded: boolean;
    dt: number;
    groundedWheels: number;
    vy: number;
    minLandingWheels: number;
    contact?: ContactStep;
  },
): void {
  const { x, pitch, upY, dt, vy, contact } = input;
  if (run.stuntTimer > 0) {
    run.stuntTimer = Math.max(0, run.stuntTimer - dt);
    if (run.stuntTimer === 0) {
      run.pendingStunts = 0;
      run.stuntLabel = '';
    }
  }

  const flying = contact ? contact.flying : !input.grounded;
  if (flying) {
    if (!run.airborne) {
      run.airborne = true;
      run.airTimer = 0;
      run.pitchAccum = 0;
      run.lastPitch = pitch;
    }
    run.airTimer += dt;
    run.pitchAccum += wrapAngle(pitch - run.lastPitch);
    run.lastPitch = pitch;
    run.lastAirVy = vy;
    return;
  }
  if (!run.airborne) return;

  // Coming down on the body instead of the wheels ends the jump without paying for it.
  if (!input.grounded) {
    noteTouchdown(run, false, false);
    clearAirState(run);
    return;
  }

  run.airtime += run.airTimer;
  const completed = Math.floor(Math.abs(run.pitchAccum) / (Math.PI * 2) + 0.12);
  const landedFlips = completed > 0 && run.airTimer > 0.45 ? completed : 0;
  if (landedFlips > 0) run.flips += landedFlips;

  const touchdown = contact?.touchdown;
  const impact = touchdown ? touchdown.impact : Math.abs(run.lastAirVy);
  const matched = touchdown ? Math.abs(touchdown.angle) < CLEAN_ANGLE : Math.abs(pitch) < 0.58;
  // The vehicle is dropped onto the start line, and that touchdown is not a landing.
  const clean =
    run.distance > 4 && run.airTimer > 0.28 && input.groundedWheels >= input.minLandingWheels && matched && upY > 0.72 && impact < CLEAN_IMPACT;
  const perfect = touchdown ? touchdown.perfect : impact < 4.2;
  if (clean) {
    run.cleanLandings += 1;
    run.stuntLabel = perfect ? (run.perfectStreak > 0 ? `Perfect landing x${run.perfectStreak + 1}` : 'Perfect landing') : 'Clean landing';
  } else if (touchdown && touchdown.lost > 0.05 && run.distance > 4) {
    run.stuntLabel = touchdown.angle > 0 ? 'Nose high' : 'Nose low';
    run.stuntTimer = 1.2;
    run.pendingStunts = 0;
  }
  noteTouchdown(run, clean, perfect);

  const gained = landedFlips + (clean ? 1 : 0);
  if (gained > 0 && Math.abs(x - run.lastLandingX) > STUNT_CHAIN_DISTANCE) {
    if (run.stuntTimer > 0 && run.pendingStunts > 0) {
      run.stuntChains += 1;
      run.stuntLabel = `Combo x${run.stuntChains + 1}`;
    }
    run.pendingStunts += gained;
    run.stuntTimer = STUNT_CHAIN_WINDOW;
    run.lastLandingX = x;
    if (landedFlips > 0 && run.stuntChains === 0) {
      run.stuntLabel = landedFlips > 1 ? `${landedFlips} flips` : 'Flip landed';
    }
  }

  run.airborne = false;
  run.airTimer = 0;
  run.pitchAccum = 0;
}

export function updateRunProgress(
  run: RunState,
  x: number,
  y: number,
  pitch: number,
  upY: number,
  speed: number,
  grounded: boolean,
  throttle: number,
  dt: number,
  burnRate: number,
  groundedWheels = grounded ? 2 : 0,
  vy = 0,
  minLandingWheels = 2,
  contact?: ContactStep,
  slip = 0,
): void {
  if (run.ended) return;
  run.elapsed += dt;
  run.distance = Math.max(run.distance, Math.max(0, x - 6));
  consumeFuel(run.fuel, throttle, dt, burnRate, speed, slip);

  stepAir(run, { x, pitch, upY, grounded, dt, groundedWheels, vy, minLandingWheels, contact });

  // A wreck on its side, roof, or nose is over sooner than one still tumbling.
  if (contact && !contact.flying && upY < WRECK_DOT) run.rolloverTimer += dt * WRECK_RATE;
  else if (upY < ROLLOVER_DOT) run.rolloverTimer += dt;
  else run.rolloverTimer = Math.max(0, run.rolloverTimer - dt * 1.4);

  const terrainY = roadHeightAt(x, run.seed, run.biome, run.mode, run.road);
  if (y < terrainY - CRASH_BELOW_TERRAIN) {
    endRun(run, 'crash');
    return;
  }
  if (run.rolloverTimer >= ROLLOVER_SECONDS) {
    endRun(run, 'rollover');
    return;
  }
  const finish = run.finishDistance;
  if (finish != null && run.distance >= finish) {
    endRun(run, 'finish');
    return;
  }
  if (updateFuelDepletion(run.fuel, speed, dt)) {
    endRun(run, 'fuel');
  }
}

export function updateRaceRunProgress(
  run: RunState,
  x: number,
  pitch: number,
  upY: number,
  speed: number,
  grounded: boolean,
  throttle: number,
  dt: number,
  burnRate: number,
  groundedWheels = grounded ? 2 : 0,
  vy = 0,
  advanceClock = true,
  minLandingWheels = 2,
  contact?: ContactStep,
  slip = 0,
): void {
  if (run.ended) return;
  if (advanceClock) run.elapsed += dt;
  run.distance = Math.max(run.distance, Math.max(0, x - 6));
  consumeFuel(run.fuel, throttle, dt, burnRate, speed, slip);

  stepAir(run, { x, pitch, upY, grounded, dt, groundedWheels, vy, minLandingWheels, contact });
}

export function noteAirVelocity(run: RunState, vy: number): void {
  if (run.airborne) run.lastAirVy = vy;
}

export function applyPickupRewards(run: RunState, coins: number, fuel: number): void {
  run.coins += coins;
  if (fuel > 0) addFuel(run.fuel, fuel);
}

export function endRun(run: RunState, reason: RunEndReason): void {
  if (run.ended) return;
  run.ended = true;
  run.reason = reason;
}

export function finalizeRun(run: RunState): ScoreBreakdown {
  return scoreRun({
    distance: run.distance,
    coinsCollected: run.coins,
    airtime: run.airtime,
    flips: run.flips,
    cleanLandings: run.cleanLandings,
    perfectLandings: run.perfectLandings,
    stuntChains: run.stuntChains,
    flowBonus: run.practice ? 0 : run.flow.bonus,
    goalCoins: run.practice ? 0 : run.goalCoins,
  });
}

export { FLIP_BONUS };
