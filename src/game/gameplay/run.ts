import {
  CRASH_BELOW_TERRAIN,
  FLIP_BONUS,
  ROLLOVER_DOT,
  ROLLOVER_SECONDS,
  STUNT_CHAIN_DISTANCE,
  STUNT_CHAIN_WINDOW,
} from '../../shared/config';
import type { BiomeId, ModeId, RunEndReason } from '../../shared/types';
import { wrapAngle } from '../../shared/math';
import { heightAt } from '../terrain/height';
import { MODES } from '../modes/modes';
import { createFuel, consumeFuel, addFuel, updateFuelDepletion, type FuelState } from './fuel';
import { createFlow, type FlowState } from './flow';
import { scoreRun, type ScoreBreakdown } from './economy';

export interface RunState {
  runId: string;
  seed: number;
  biome: BiomeId;
  mode: ModeId;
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
    cargo: 100,
  };
}

function noteTouchdown(run: RunState, clean: boolean, impact: number): void {
  if (run.airTimer > run.peakAir) run.peakAir = run.airTimer;
  if (run.distance <= 4 || run.airTimer <= 0.28) return;
  if (clean && impact < 4.2) run.perfectLandings += 1;
  if (!clean) {
    run.hardLandings += 1;
    run.cargo = Math.max(0, run.cargo - 16);
  }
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
): void {
  if (run.ended) return;
  run.elapsed += dt;
  run.distance = Math.max(run.distance, Math.max(0, x - 6));
  consumeFuel(run.fuel, throttle, dt, burnRate, speed);

  if (run.stuntTimer > 0) {
    run.stuntTimer = Math.max(0, run.stuntTimer - dt);
    if (run.stuntTimer === 0) {
      run.pendingStunts = 0;
      run.stuntLabel = '';
    }
  }

  if (!grounded) {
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
  } else if (run.airborne) {
    run.airtime += run.airTimer;
    const completed = Math.floor(Math.abs(run.pitchAccum) / (Math.PI * 2) + 0.12);
    const landedFlips = completed > 0 && run.airTimer > 0.45 ? completed : 0;
    if (landedFlips > 0) run.flips += landedFlips;

    const impact = Math.abs(run.lastAirVy);
    // The vehicle is dropped onto the start line, and that touchdown is not a landing.
    const clean =
      run.distance > 4 &&
      run.airTimer > 0.28 &&
      groundedWheels >= minLandingWheels &&
      Math.abs(pitch) < 0.58 &&
      upY > 0.72 &&
      impact < 10.2;
    if (clean) {
      run.cleanLandings += 1;
      run.stuntLabel = 'Clean landing';
    }
    noteTouchdown(run, clean, impact);

    const gained = landedFlips + (clean ? 1 : 0);
    if (gained > 0 && Math.abs(x - run.lastLandingX) > STUNT_CHAIN_DISTANCE) {
      if (run.stuntTimer > 0) {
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

  if (upY < ROLLOVER_DOT) run.rolloverTimer += dt;
  else run.rolloverTimer = Math.max(0, run.rolloverTimer - dt * 1.4);

  const terrainY = heightAt(x, run.seed, run.biome, run.mode);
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
): void {
  if (run.ended) return;
  if (advanceClock) run.elapsed += dt;
  run.distance = Math.max(run.distance, Math.max(0, x - 6));
  consumeFuel(run.fuel, throttle, dt, burnRate, speed);

  if (run.stuntTimer > 0) {
    run.stuntTimer = Math.max(0, run.stuntTimer - dt);
    if (run.stuntTimer === 0) {
      run.pendingStunts = 0;
      run.stuntLabel = '';
    }
  }

  if (!grounded) {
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
  } else if (run.airborne) {
    run.airtime += run.airTimer;
    const completed = Math.floor(Math.abs(run.pitchAccum) / (Math.PI * 2) + 0.12);
    const landedFlips = completed > 0 && run.airTimer > 0.45 ? completed : 0;
    if (landedFlips > 0) run.flips += landedFlips;

    const impact = Math.abs(run.lastAirVy);
    // The vehicle is dropped onto the start line, and that touchdown is not a landing.
    const clean =
      run.distance > 4 &&
      run.airTimer > 0.28 &&
      groundedWheels >= minLandingWheels &&
      Math.abs(pitch) < 0.58 &&
      upY > 0.72 &&
      impact < 10.2;
    if (clean) {
      run.cleanLandings += 1;
      run.stuntLabel = 'Clean landing';
    }
    noteTouchdown(run, clean, impact);

    const gained = landedFlips + (clean ? 1 : 0);
    if (gained > 0 && Math.abs(x - run.lastLandingX) > STUNT_CHAIN_DISTANCE) {
      if (run.stuntTimer > 0) {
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
    stuntChains: run.stuntChains,
    flowBonus: run.practice ? 0 : run.flow.bonus,
    goalCoins: run.practice ? 0 : run.goalCoins,
  });
}

export { FLIP_BONUS };
