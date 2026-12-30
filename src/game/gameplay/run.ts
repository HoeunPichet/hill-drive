import { CRASH_BELOW_TERRAIN, FLIP_BONUS, ROLLOVER_DOT, ROLLOVER_SECONDS } from '../../shared/config';
import type { RunEndReason } from '../../shared/types';
import { wrapAngle } from '../../shared/math';
import { heightAt } from '../terrain/height';
import { createFuel, consumeFuel, addFuel, updateFuelDepletion, type FuelState } from './fuel';
import { scoreRun, type ScoreBreakdown } from './economy';

export interface RunState {
  runId: string;
  seed: number;
  distance: number;
  coins: number;
  airtime: number;
  flips: number;
  fuel: FuelState;
  airborne: boolean;
  airTimer: number;
  pitchAccum: number;
  lastPitch: number;
  rolloverTimer: number;
  ended: boolean;
  reason: RunEndReason | null;
  collectedIds: Set<string>;
}

export function createRun(runId: string, seed: number, fuelCapacity: number): RunState {
  return {
    runId,
    seed,
    distance: 0,
    coins: 0,
    airtime: 0,
    flips: 0,
    fuel: createFuel(fuelCapacity),
    airborne: false,
    airTimer: 0,
    pitchAccum: 0,
    lastPitch: 0,
    rolloverTimer: 0,
    ended: false,
    reason: null,
    collectedIds: new Set(),
  };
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
): void {
  if (run.ended) return;
  run.distance = Math.max(run.distance, Math.max(0, x - 6));
  consumeFuel(run.fuel, throttle, dt, burnRate);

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
  } else if (run.airborne) {
    run.airtime += run.airTimer;
    const completed = Math.floor(Math.abs(run.pitchAccum) / (Math.PI * 2) + 0.12);
    if (completed > 0 && run.airTimer > 0.45) {
      run.flips += completed;
    }
    run.airborne = false;
    run.airTimer = 0;
    run.pitchAccum = 0;
  }

  if (upY < ROLLOVER_DOT) run.rolloverTimer += dt;
  else run.rolloverTimer = Math.max(0, run.rolloverTimer - dt * 1.4);

  const terrainY = heightAt(x, run.seed);
  if (y < terrainY - CRASH_BELOW_TERRAIN) {
    endRun(run, 'crash');
    return;
  }
  if (run.rolloverTimer >= ROLLOVER_SECONDS) {
    endRun(run, 'rollover');
    return;
  }
  if (updateFuelDepletion(run.fuel, speed, dt)) {
    endRun(run, 'fuel');
  }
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
  });
}

export { FLIP_BONUS };
