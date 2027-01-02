import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, DEFAULT_UPGRADES, VEHICLES, applyUpgrades } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import {
  applyDrive,
  constrainPlanar,
  pitchFromPose,
  readPose,
  spawnVehicle,
} from '../../src/game/physics/vehicle';
import { defaultRaceSeed } from '../../src/game/race/seed';
import { driveCarefully as driveCourse } from './drive-sim';
import type { BiomeId, TuningPreset, VehicleId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];
const PRESETS: TuningPreset[] = ['balanced', 'climbing', 'speed'];

describe('V11 vehicle and tuning traversal', () => {
  it('lets every stock vehicle traverse 320 m adventure on every biome', async () => {
    await RAPIER.init();
    const fails: string[] = [];
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (const vehicleId of VEHICLE_IDS) {
        const result = driveCourse(VEHICLES[vehicleId], seed, biome, 320, 'adventure');
        if (result.stuck || result.x < 320) fails.push(`${vehicleId} ${biome} x=${result.x.toFixed(1)}`);
        if (result.minClearance < -0.35) fails.push(`${vehicleId} ${biome} clearance=${result.minClearance.toFixed(2)}`);
      }
    }
    expect(fails, fails.join(' | ')).toEqual([]);
  }, 240000);

  it('lets the stock jeep traverse speed and climbing presets on every biome race seed', async () => {
    await RAPIER.init();
    const fails: string[] = [];
    for (const biome of BIOME_IDS) {
      const seed = defaultRaceSeed(biome);
      for (const preset of PRESETS) {
        const tuning = applyUpgrades(VEHICLES['ridge-runner'], DEFAULT_UPGRADES, preset);
        const result = driveCourse(tuning, seed, biome, 320, 'race');
        if (result.stuck || result.x < 320) fails.push(`${preset} ${biome} x=${result.x.toFixed(1)}`);
      }
    }
    expect(fails, fails.join(' | ')).toEqual([]);
  }, 90000);

  it('lets a fully upgraded jeep finish 1,000 m on every default race seed', async () => {
    await RAPIER.init();
    const upgrades = { engine: 5, grip: 5, suspension: 5, brakes: 5, fuel: 5 };
    for (const biome of BIOME_IDS) {
      const tuning = applyUpgrades(VEHICLES['ridge-runner'], upgrades, 'balanced');
      const result = driveCourse(tuning, defaultRaceSeed(biome), biome, 1006, 'race');
      expect(result.stuck, `${biome} upgraded jeep x=${result.x.toFixed(1)}`).toBe(false);
      expect(result.x, biome).toBeGreaterThan(1006);
    }
  }, 120000);

  it('keeps enough air torque for a held-throttle flip', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, 12);
    vehicle.body.setLinvel({ x: 8, y: 9, z: 0 }, true);
    let pitchAccum = 0;
    let last = 0;
    for (let i = 0; i < 180; i += 1) {
      applyDrive(vehicle, 1, 0, 1 / 60, 1, 1);
      vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
      constrainPlanar(vehicle);
      const pitch = pitchFromPose(readPose(vehicle));
      if (i > 0) {
        let delta = pitch - last;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        pitchAccum += delta;
      }
      last = pitch;
    }
    world.free();
    expect(Math.abs(pitchAccum)).toBeGreaterThan(Math.PI * 2);
  });

  it('lets a fully upgraded jeep drive through countryside race crests', async () => {
    await RAPIER.init();
    const tuning = applyUpgrades(VEHICLES['ridge-runner'], { engine: 5, grip: 5, suspension: 5, brakes: 5, fuel: 5 }, 'balanced');
    const result = driveCourse(tuning, defaultRaceSeed('countryside'), 'countryside', 1006, 'race');
    expect(result.stuck, `upgraded jeep x=${result.x.toFixed(1)}`).toBe(false);
    expect(result.x).toBeGreaterThan(1006);
  }, 30000);

  it('lets every stock vehicle finish 1,000 m on every adventure biome', async () => {
    await RAPIER.init();
    const fails: string[] = [];
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (const vehicleId of VEHICLE_IDS) {
        const result = driveCourse(VEHICLES[vehicleId], seed, biome, 1000, 'adventure');
        if (result.stuck || result.x < 1000) fails.push(`${vehicleId} ${biome} x=${result.x.toFixed(1)}`);
      }
    }
    expect(fails, fails.join(' | ')).toEqual([]);
  }, 360000);

  it('lets the dune buggy finish 1,000 m on climbing and speed presets', async () => {
    await RAPIER.init();
    const upgrades = { engine: 5, grip: 5, suspension: 5, brakes: 5, fuel: 5 };
    const fails: string[] = [];
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (const preset of ['climbing', 'speed'] as const) {
        const stock = driveCourse(applyUpgrades(VEHICLES['summit-buggy'], DEFAULT_UPGRADES, preset), seed, biome, 1000, 'adventure');
        const maxed = driveCourse(applyUpgrades(VEHICLES['summit-buggy'], upgrades, preset), seed, biome, 1000, 'adventure');
        if (stock.stuck || stock.x < 1000) fails.push(`stock ${preset} ${biome} x=${stock.x.toFixed(1)}`);
        if (maxed.stuck || maxed.x < 1000) fails.push(`max ${preset} ${biome} x=${maxed.x.toFixed(1)}`);
      }
    }
    expect(fails, fails.join(' | ')).toEqual([]);
  }, 180000);

  it('lets fully upgraded balanced vehicles finish 1,000 m on every adventure biome', async () => {
    await RAPIER.init();
    const upgrades = { engine: 5, grip: 5, suspension: 5, brakes: 5, fuel: 5 };
    const fails: string[] = [];
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (const vehicleId of VEHICLE_IDS) {
        const result = driveCourse(applyUpgrades(VEHICLES[vehicleId], upgrades, 'balanced'), seed, biome, 1000, 'adventure');
        if (result.stuck || result.x < 1000) fails.push(`${vehicleId} ${biome} x=${result.x.toFixed(1)}`);
      }
    }
    expect(fails, fails.join(' | ')).toEqual([]);
  }, 360000);
});
