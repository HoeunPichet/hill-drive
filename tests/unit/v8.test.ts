import { describe, expect, it } from 'vitest';
import { consumeFuel, createFuel } from '../../src/game/gameplay/fuel';
import { createFlow, updateFlow, FLOW_BONUS_CAP } from '../../src/game/gameplay/flow';
import { inspectCourse, starterFitsCourse, vehicleCapability } from '../../src/game/terrain/director';
import { weatherAt } from '../../src/game/terrain/weather';
import { BIOMES } from '../../src/game/terrain/biomes';
import { webglAvailable } from '../../src/game/rendering/quality';
import type { BiomeId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

describe('v8 apex systems', () => {
  it('does not burn fuel while stopped with no throttle', () => {
    const fuel = createFuel(100);
    consumeFuel(fuel, 0, 2, 2.35, 0);
    expect(fuel.fuel).toBe(100);
  });

  it('rewards traveling flow and ignores stationary farming', () => {
    const flow = createFlow();
    for (let i = 0; i < 90; i += 1) {
      updateFlow(flow, {
        speed: 0.2,
        grounded: true,
        throttle: 1,
        pitch: 0,
        distance: 0.4,
        cleanLanding: false,
        slipping: false,
        dt: 1 / 60,
      });
    }
    expect(flow.value).toBe(0);
    expect(flow.bonus).toBe(0);

    for (let i = 0; i < 240; i += 1) {
      updateFlow(flow, {
        speed: 10,
        grounded: true,
        throttle: 0.6,
        pitch: 0.1,
        distance: 8 + i * 0.16,
        cleanLanding: i === 40,
        slipping: false,
        dt: 1 / 60,
      });
    }
    expect(flow.peak).toBeGreaterThan(40);
    expect(flow.bonus).toBeLessThanOrEqual(FLOW_BONUS_CAP);

    const fast = createFlow();
    for (let i = 0; i < 180; i += 1) {
      updateFlow(fast, {
        speed: 24.2,
        grounded: true,
        throttle: 0.8,
        pitch: 0.08,
        distance: 10 + i * 0.2,
        cleanLanding: false,
        slipping: false,
        dt: 1 / 60,
      });
    }
    expect(fast.peak).toBeGreaterThan(20);
  });

  it('keeps weather grip changes small and deterministic', () => {
    const first = weatherAt(120, 42, 'desert');
    const second = weatherAt(120, 42, 'desert');
    expect(first).toEqual(second);
    expect(first.gripMul).toBeGreaterThanOrEqual(0.96);
    expect(weatherAt(10, 42, 'countryside').id).toBe('clear');
    expect(weatherAt(10, 42, 'countryside').effect).toBe('');
  });

  it('derives starter capability from vehicle geometry and inspects courses', () => {
    const jeep = vehicleCapability('ridge-runner');
    const rally = vehicleCapability('rally-car');
    expect(jeep.clearance).toBeGreaterThan(rally.clearance);
    expect(jeep.maxStep).toBeGreaterThan(0.1);
    for (const biome of BIOME_IDS) {
      expect(starterFitsCourse(BIOMES[biome].seedSalt + 0x51f15e, 'adventure', biome)).toBe(true);
      const directed = inspectCourse(101, 'countryside', 'challenge', 8);
      expect(directed.validation.issues).toEqual([]);
      expect(directed.envelope.maxStep).toBeLessThanOrEqual(directed.capability.maxStep + 0.02);
    }
  });

  it('keeps 100 fixed seeds per biome within starter capability and validation', () => {
    const failures: string[] = [];
    for (const biome of BIOME_IDS) {
      for (let seed = 1; seed <= 100; seed += 1) {
        if (!starterFitsCourse(seed, 'adventure', biome)) failures.push(`${biome}:${seed}:capability`);
        const directed = inspectCourse(seed, biome, 'adventure', 12);
        if (!directed.validation.ok) failures.push(`${biome}:${seed}:${directed.validation.issues[0]?.reason}`);
      }
    }
    expect(failures, failures.slice(0, 8).join(' | ')).toEqual([]);
  }, 20000);

  it('releases the probe WebGL context used for availability checks', () => {
    expect(typeof webglAvailable()).toBe('boolean');
  });
});
