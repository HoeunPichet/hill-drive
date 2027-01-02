import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import type { BiomeId, VehicleId } from '../../src/shared/types';
import { courseSeed } from '../../src/game/core/Game';
import { applyDrive, constrainPlanar, readPose, settleTouchdown, spawnVehicle, type Touchdown } from '../../src/game/physics/vehicle';
import { createRun, updateRunProgress } from '../../src/game/gameplay/run';
import { createFlow, updateFlow } from '../../src/game/gameplay/flow';
import { consumeFuel, createFuel } from '../../src/game/gameplay/fuel';
import { CAREER_CHALLENGES } from '../../src/game/progression/career';
import { driveSolo, gasOnly, skilled } from './drive-sim';

const BIOMES: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];

describe('V15 skill against a held throttle', () => {
  beforeAll(() => RAPIER.init());

  it('rewards a skilled driver on most timed courses', () => {
    let faster = 0;
    let total = 0;
    let saved = 0;
    for (const vehicle of ['ridge-runner', 'rally-car', 'dirt-bike', 'peak-hauler'] as const) {
      for (const biome of BIOMES) {
        const course = { seed: courseSeed(DEFAULT_SEED, biome, 'time-trial'), biome, mode: 'time-trial' as const, vehicle };
        const gas = driveSolo({ ...course, driver: gasOnly });
        const good = driveSolo({ ...course, driver: skilled() });
        const gasTime = gas.reason === 'finish' ? gas.time : 60;
        const goodTime = good.reason === 'finish' ? good.time : 60;
        total += 1;
        if (goodTime < gasTime) faster += 1;
        saved += gasTime - goodTime;
      }
    }
    expect(faster / total).toBeGreaterThanOrEqual(0.75);
    expect(saved / total).toBeGreaterThan(0.6);
  }, 30_000);

  it('carries a driver who saves fuel much farther in Endless Adventure', () => {
    for (const biome of ['countryside', 'snow'] as const) {
      const course = { seed: courseSeed(DEFAULT_SEED, biome, 'adventure'), biome, mode: 'adventure' as const, vehicle: 'ridge-runner' as const, maxSeconds: 260 };
      const gas = driveSolo({ ...course, driver: gasOnly });
      const saver = driveSolo({ ...course, driver: skilled({ fuelSaver: true }) });
      expect(gas.distance).toBeGreaterThan(300);
      expect(saver.distance, biome).toBeGreaterThan(gas.distance * 1.4);
    }
  }, 30_000);

  it('keeps practice and the career courses open to a player who only holds the throttle', () => {
    const fails: string[] = [];
    for (const challenge of CAREER_CHALLENGES) {
      if (challenge.finishDistance == null) continue;
      const run = driveSolo({ seed: challenge.seed, biome: challenge.biome, mode: challenge.mode, vehicle: 'ridge-runner', driver: gasOnly, fixedCourse: true, finish: challenge.finishDistance });
      if (run.reason !== 'finish') fails.push(`${challenge.id} ${run.reason} ${run.distance.toFixed(0)}`);
    }
    for (const biome of BIOMES) {
      const run = driveSolo({ seed: courseSeed(DEFAULT_SEED, biome, 'practice'), biome, mode: 'practice', vehicle: 'ridge-runner', driver: gasOnly, finish: 400 });
      if (run.reason !== 'finish') fails.push(`practice ${biome} ${run.reason} ${run.distance.toFixed(0)}`);
    }
    expect(fails).toEqual([]);
  });
});

describe('V15 pulling away on a climb', () => {
  beforeAll(() => RAPIER.init());

  it('lets every stock vehicle restart halfway up the steepest race climb, also on loose ground', () => {
    for (const id of VEHICLE_IDS) {
      for (const grip of [1, 0.72]) {
        const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
        world.timestep = 1 / 60;
        const angle = Math.atan(0.3);
        world.createCollider(
          RAPIER.ColliderDesc.cuboid(200, 1, 20)
            .setTranslation(0, -1 / Math.cos(angle), 0)
            .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) }),
        );
        const vehicle = spawnVehicle(RAPIER, world, VEHICLES[id], 0, 1.35);
        for (let step = 0; step < 300; step += 1) {
          applyDrive(vehicle, step < 20 ? 0 : 1, 0, 1 / 60, grip, 1.05);
          vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
          world.step();
          settleTouchdown(vehicle);
          constrainPlanar(vehicle);
        }
        const { x } = readPose(vehicle);
        world.free();
        expect(x, `${id} grip ${grip}`).toBeGreaterThan(4);
      }
    }
  });
});

describe('V15 landings and wrecks (BUG-04, BUG-13)', () => {
  const step = (run: ReturnType<typeof createRun>, x: number, pitch: number, upY: number, contact: { flying: boolean; touchdown: Touchdown | null }) =>
    updateRunProgress(run, x, 5, pitch, upY, 12, !contact.flying, 1, 1 / 60, 1, contact.flying ? 0 : 4, 0, 2, contact);

  it('counts a real jump and a clean landing', () => {
    const run = createRun('jump', 1, 90, 'countryside', 'adventure');
    for (let i = 0; i < 40; i += 1) step(run, 20 + i * 0.2, 0, 1, { flying: true, touchdown: null });
    step(run, 29, 0, 1, { flying: false, touchdown: { angle: 0.02, airTime: 0.66, impact: 4, lost: 0, perfect: true } });
    expect(run.cleanLandings).toBe(1);
    expect(run.peakAir).toBeGreaterThan(0.5);
  });

  it('gives a car on its roof no jump, no landing, and no air time', () => {
    const run = createRun('roof', 1, 90, 'countryside', 'adventure');
    for (let i = 0; i < 60; i += 1) step(run, 20 + i * 0.02, 3, -0.98, { flying: false, touchdown: null });
    expect(run.cleanLandings).toBe(0);
    expect(run.airtime).toBe(0);
    expect(run.peakAir).toBe(0);
    expect(run.flips).toBe(0);
  });

  it('does not raise Flow while the car slides on its roof', () => {
    const flow = createFlow();
    const base = { speed: 12, throttle: 1, pitch: 3, cleanLanding: false, slipping: false, dt: 1 / 60 };
    for (let i = 0; i < 120; i += 1) updateFlow(flow, { ...base, grounded: false, flying: false, distance: 20 + i * 0.2 });
    expect(flow.value).toBe(0);
  });
});

describe('V15 fuel', () => {
  const burn = (throttle: number, slip = 0) => {
    const tank = createFuel(100);
    for (let i = 0; i < 600; i += 1) consumeFuel(tank, throttle, 1 / 60, 1, 14, slip);
    return 100 - tank.fuel;
  };

  it('makes part throttle clearly cheaper, and spinning wheels dearer', () => {
    expect(burn(0.6) / 0.6).toBeLessThan(burn(1));
    expect(burn(0.6)).toBeLessThan(burn(1) * 0.55);
    expect(burn(1, 1)).toBeGreaterThan(burn(1) * 1.3);
  });
});
