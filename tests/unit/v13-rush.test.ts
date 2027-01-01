import { describe, expect, it } from 'vitest';
import {
  RUSH_DURATION,
  RUSH_MAX,
  awardRushOvertake,
  createRush,
  noteRushRevival,
  rushEnabledForMode,
  tryActivateRush,
  updateRush,
} from '../../src/game/gameplay/rush';

function drive(rush: ReturnType<typeof createRush>, distance: number, steps = 1): void {
  for (let i = 0; i < steps; i += 1) {
    updateRush(rush, {
      dt: 1 / 60,
      distance,
      speed: 12,
      grounded: true,
      throttle: 1,
      cleanLandings: 0,
      flips: 0,
      landedAirTime: 0,
      activate: false,
      paused: false,
    });
  }
}

describe('V13 Rush Mode', () => {
  it('disables Rush in classic Bot Race and enables it in solo driving', () => {
    expect(rushEnabledForMode('race')).toBe(false);
    expect(rushEnabledForMode('adventure')).toBe(true);
    expect(rushEnabledForMode('challenge')).toBe(true);
  });

  it('does not charge Rush while stationary', () => {
    const rush = createRush(true);
    for (let i = 0; i < 90; i += 1) {
      updateRush(rush, {
        dt: 1 / 60,
        distance: 0.4,
        speed: 0.2,
        grounded: true,
        throttle: 1,
        cleanLandings: 0,
        flips: 0,
        landedAirTime: 0,
        activate: false,
        paused: false,
      });
    }
    expect(rush.value).toBe(0);
  });

  it('charges clean driving and validated landings without duplicate credit', () => {
    const rush = createRush(true);
    drive(rush, 12);
    expect(rush.value).toBeGreaterThan(0);
    const before = rush.value;
    updateRush(rush, {
      dt: 1 / 60,
      distance: 16,
      speed: 12,
      grounded: true,
      throttle: 0.4,
      cleanLandings: 1,
      flips: 0,
      landedAirTime: 0.4,
      activate: false,
      paused: false,
    });
    expect(rush.value).toBeGreaterThanOrEqual(before + 10);
    const afterLanding = rush.value;
    updateRush(rush, {
      dt: 1 / 60,
      distance: 16.2,
      speed: 12,
      grounded: true,
      throttle: 0.4,
      cleanLandings: 1,
      flips: 0,
      landedAirTime: 0,
      activate: false,
      paused: false,
    });
    expect(rush.value).toBeLessThan(afterLanding + 10);
  });

  it('activates only at full charge and expires after five seconds', () => {
    const rush = createRush(true);
    expect(tryActivateRush(rush)).toBe(false);
    rush.value = RUSH_MAX;
    expect(tryActivateRush(rush)).toBe(true);
    expect(rush.active).toBe(true);
    expect(rush.value).toBe(0);
    for (let i = 0; i < 60 * RUSH_DURATION + 2; i += 1) {
      updateRush(rush, {
        dt: 1 / 60,
        distance: 40,
        speed: 14,
        grounded: true,
        throttle: 1,
        cleanLandings: 0,
        flips: 0,
        landedAirTime: 0,
        activate: false,
        paused: false,
      });
    }
    expect(rush.active).toBe(false);
    expect(rush.remaining).toBe(0);
    expect(rush.activations).toBe(1);
  });

  it('freezes an active Rush while paused and suppresses revival farming', () => {
    const rush = createRush(true);
    rush.value = RUSH_MAX;
    tryActivateRush(rush);
    updateRush(rush, {
      dt: 1,
      distance: 20,
      speed: 10,
      grounded: true,
      throttle: 1,
      cleanLandings: 0,
      flips: 0,
      landedAirTime: 0,
      activate: false,
      paused: true,
    });
    expect(rush.remaining).toBe(RUSH_DURATION);
    noteRushRevival(rush, 20);
    expect(rush.active).toBe(false);
    updateRush(rush, {
      dt: 1 / 60,
      distance: 22,
      speed: 12,
      grounded: true,
      throttle: 1,
      cleanLandings: 2,
      flips: 1,
      landedAirTime: 0.9,
      activate: false,
      paused: false,
    });
    expect(rush.value).toBe(0);
  });

  it('awards a valid overtake only after meaningful travel', () => {
    const rush = createRush(true);
    awardRushOvertake(rush, 1, 12);
    expect(rush.value).toBe(0);
    awardRushOvertake(rush, 18, 12);
    expect(rush.value).toBe(10);
    awardRushOvertake(rush, 18.4, 12);
    expect(rush.value).toBe(10);
  });
});
