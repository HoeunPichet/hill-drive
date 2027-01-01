import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, DEFAULT_SEED, DEFAULT_UPGRADES, VEHICLES, applyUpgrades } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import {
  applyDrive,
  clampVehicleSpeed,
  constrainPlanar,
  reacquireWheelContact,
  pitchFromPose,
  readPose,
  spawnVehicle,
  upYFromPose,
} from '../../src/game/physics/vehicle';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { obstaclesForChunk, type Obstacle } from '../../src/game/terrain/obstacles';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import { defaultRaceSeed } from '../../src/game/race/seed';
import type { BiomeId, TuningPreset, VehicleId, VehicleTuning } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const VEHICLE_IDS = Object.keys(VEHICLES) as VehicleId[];
const PRESETS: TuningPreset[] = ['balanced', 'climbing', 'speed'];

function driveCourse(
  tuning: VehicleTuning,
  seed: number,
  biome: BiomeId,
  targetX: number,
  mode: 'adventure' | 'race' = 'adventure',
): { x: number; stuck: boolean; minClearance: number } {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const spawned = new Set<string>();
  const ferries = new Map<string, { body: RAPIER.RigidBody; obstacle: Obstacle }>();
  let elapsed = 0;
  const friction = 1.05 * BIOMES[biome].grip;
  const sync = (x: number) => {
    const center = Math.floor(x / CHUNK_LENGTH);
    for (let i = Math.max(0, center - 2); i <= center + 6; i += 1) {
      if (bodies.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, biome, mode);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(friction),
        body,
      );
      bodies.set(i, body);
      for (const obstacle of obstaclesForChunk(i, seed, biome, mode)) {
        if (!obstacle.solid || spawned.has(obstacle.id)) continue;
        const obstacleBody = spawnObstacleBody(RAPIER, world, obstacle);
        spawned.add(obstacle.id);
        if (obstacle.kind === 'ferry') ferries.set(obstacle.id, { body: obstacleBody, obstacle });
      }
    }
    for (const [index, body] of bodies) {
      if (index < center - 3) {
        world.removeRigidBody(body);
        bodies.delete(index);
      }
    }
  };
  const startY = heightAt(6, seed, biome, mode) + 1.35 + (tuning.archetype === 'monster' ? 0.2 : tuning.wheelCount === 2 ? 0.18 : 0);
  const vehicle = spawnVehicle(RAPIER, world, tuning, 6, startY);
  sync(6);
  let lastX = 6;
  let stall = 0;
  let stuck = false;
  let minClearance = Number.POSITIVE_INFINITY;
  const steps = Math.ceil((targetX / 6) * 60) + 720;
  for (let i = 0; i < steps; i += 1) {
    const poseNow = readPose(vehicle);
    sync(poseNow.x);
    const surface = surfaceProfile(poseNow.x, seed, biome);
    applyDrive(vehicle, 1, 0, 1 / 60, boundedGrip(surface.grip * BIOMES[biome].grip), surface.rolling);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    elapsed += 1 / 60;
    for (const ferry of ferries.values()) stepFerryBody(ferry.body, ferry.obstacle, elapsed);
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
    reacquireWheelContact(vehicle, heightAt(readPose(vehicle).x, seed, biome, mode));
    const pose = readPose(vehicle);
    minClearance = Math.min(minClearance, pose.y - heightAt(pose.x, seed, biome, mode));
    if (pose.x > lastX + 0.04) {
      lastX = pose.x;
      stall = 0;
    } else {
      stall += 1;
    }
    if (pose.x >= targetX) break;
    if (stall > 150 || upYFromPose(pose) < 0.18 || pose.y < heightAt(pose.x, seed, biome, mode) - 4) {
      stuck = true;
      break;
    }
  }
  const pose = readPose(vehicle);
  world.free();
  return { x: pose.x, stuck, minClearance };
}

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

  it('lets a fully upgraded jeep hold throttle through countryside race crests', async () => {
    await RAPIER.init();
    const tuning = applyUpgrades(VEHICLES['ridge-runner'], { engine: 5, grip: 5, suspension: 5, brakes: 5, fuel: 5 }, 'balanced');
    const result = driveCourse(tuning, defaultRaceSeed('countryside'), 'countryside', 1006, 'race');
    expect(result.stuck, `upgraded jeep x=${result.x.toFixed(1)}`).toBe(false);
    expect(result.x).toBeGreaterThan(1006);
  }, 30000);

  it('lets every stock vehicle hold throttle for 1,000 m on every adventure biome', async () => {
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

  it('lets the dune buggy hold throttle for 1,000 m on climbing and speed presets', async () => {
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

  it('lets fully upgraded balanced vehicles hold throttle for 1,000 m on every adventure biome', async () => {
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
