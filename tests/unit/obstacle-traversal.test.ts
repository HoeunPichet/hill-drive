import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import {
  applyDrive,
  clampVehicleSpeed,
  readPose,
  spawnVehicle,
  upYFromPose,
} from '../../src/game/physics/vehicle';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import {
  OBSTACLE_LIMITS,
  obstacleIsFair,
  obstaclesForChunk,
  rampRise,
  rampWorldProfile,
  type Obstacle,
} from '../../src/game/terrain/obstacles';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import type { BiomeId, ModeId, VehicleId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const VEHICLE_IDS: VehicleId[] = ['ridge-runner', 'summit-buggy', 'peak-hauler', 'rally-car', 'monster-truck'];
const SEEDS = [DEFAULT_SEED, 11, 42, 99, 2026];

interface DriveWorld {
  world: RAPIER.World;
  sync: (x: number) => void;
  stepFerries: () => void;
  free: () => void;
}

function createDriveWorld(seed: number, biome: BiomeId, mode: ModeId = 'adventure'): DriveWorld {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const spawned = new Set<string>();
  const ferries = new Map<string, { body: RAPIER.RigidBody; obstacle: Obstacle }>();
  let elapsed = 0;
  const friction = 1.05 * BIOMES[biome].grip;
  const sync = (x: number) => {
    const center = Math.floor(x / 24);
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
        const body = spawnObstacleBody(RAPIER, world, obstacle);
        spawned.add(obstacle.id);
        if (obstacle.kind === 'ferry') ferries.set(obstacle.id, { body, obstacle });
      }
    }
  };
  return {
    world,
    sync,
    stepFerries: () => {
      elapsed += 1 / 60;
      for (const ferry of ferries.values()) stepFerryBody(ferry.body, ferry.obstacle, elapsed);
    },
    free: () => world.free(),
  };
}

function driveCourse(
  vehicleId: VehicleId,
  seed: number,
  biome: BiomeId,
  targetX: number,
  throttle = 1,
): { x: number; minUp: number; stuck: boolean } {
  const drive = createDriveWorld(seed, biome);
  const startY = heightAt(6, seed, biome, 'adventure') + 1.35 + (VEHICLES[vehicleId].archetype === 'monster' ? 0.2 : 0);
  const vehicle = spawnVehicle(RAPIER, drive.world, VEHICLES[vehicleId], 6, startY);
  drive.sync(6);
  let minUp = 1;
  let stuck = false;
  let lastX = 6;
  let stall = 0;
  for (let i = 0; i < 60 * 55; i += 1) {
    const poseNow = readPose(vehicle);
    drive.sync(poseNow.x);
    const surface = surfaceProfile(poseNow.x, seed, biome);
    applyDrive(vehicle, throttle, 0, 1 / 60, boundedGrip(surface.grip * BIOMES[biome].grip), surface.rolling);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    drive.stepFerries();
    drive.world.step();
    clampVehicleSpeed(vehicle);
    const pose = readPose(vehicle);
    minUp = Math.min(minUp, upYFromPose(pose));
    if (pose.x > lastX + 0.04) {
      lastX = pose.x;
      stall = 0;
    } else {
      stall += 1;
    }
    if (pose.x >= targetX) break;
    if (stall > 90 || upYFromPose(pose) < 0.2) {
      stuck = true;
      break;
    }
  }
  const pose = readPose(vehicle);
  drive.free();
  return { x: pose.x, minUp, stuck };
}

function passObstacle(
  vehicleId: VehicleId,
  seed: number,
  biome: BiomeId,
  obstacle: Obstacle,
): { x: number; minUp: number; passed: boolean } {
  const drive = createDriveWorld(seed, biome);
  const startX = obstacle.x - 11;
  const startY = heightAt(startX, seed, biome, 'adventure') + 1.45 + (VEHICLES[vehicleId].archetype === 'monster' ? 0.25 : 0);
  const vehicle = spawnVehicle(RAPIER, drive.world, VEHICLES[vehicleId], startX, startY);
  drive.sync(startX);
  let minUp = 1;
  for (let i = 0; i < 24; i += 1) {
    drive.sync(readPose(vehicle).x);
    applyDrive(vehicle, 0, 0, 1 / 60, 1, 1);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    drive.stepFerries();
    drive.world.step();
  }
  for (let i = 0; i < 60 * 8; i += 1) {
    const poseNow = readPose(vehicle);
    drive.sync(poseNow.x);
    const surface = surfaceProfile(poseNow.x, seed, biome);
    applyDrive(vehicle, 1, 0, 1 / 60, boundedGrip(surface.grip * BIOMES[biome].grip), surface.rolling);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    drive.stepFerries();
    drive.world.step();
    clampVehicleSpeed(vehicle);
    const pose = readPose(vehicle);
    minUp = Math.min(minUp, upYFromPose(pose));
    if (pose.x > obstacle.x + 6 && upYFromPose(pose) > 0.4) break;
  }
  const pose = readPose(vehicle);
  const passed = pose.x > obstacle.x + 6 && upYFromPose(pose) > 0.4 && minUp > 0.28;
  drive.free();
  return { x: pose.x, minUp, passed };
}

function solidObstacles(seed: number, biome: BiomeId, chunks: number): Obstacle[] {
  const found: Obstacle[] = [];
  for (let chunk = 2; chunk < chunks; chunk += 1) {
    found.push(...obstaclesForChunk(chunk, seed, biome, 'adventure').filter((item) => item.solid));
  }
  return found;
}

describe('obstacle generation fairness', () => {
  it('keeps generated solid obstacles within the stock-vehicle envelope', () => {
    expect(rampRise()).toBeLessThanOrEqual(0.26);
    expect(OBSTACLE_LIMITS.logRadius * 2 - OBSTACLE_LIMITS.logBury).toBeLessThan(VEHICLES['rally-car'].wheelRadius);
    expect(OBSTACLE_LIMITS.rockExpose).toBeLessThan(VEHICLES['rally-car'].wheelRadius * 0.4);
    for (const seed of SEEDS) {
      for (const biome of BIOME_IDS) {
        for (let chunk = 0; chunk < 36; chunk += 1) {
          for (const obstacle of obstaclesForChunk(chunk, seed, biome, 'adventure')) {
            expect(obstacleIsFair(obstacle, seed, biome, 'adventure')).toBe(true);
            if (obstacle.kind === 'ramp') {
              const profile = rampWorldProfile(obstacle);
              expect(profile[1]!.y - obstacle.endY).toBeCloseTo(OBSTACLE_LIMITS.rampRise, 5);
              expect(profile[0]!.y - obstacle.startY).toBeCloseTo(OBSTACLE_LIMITS.rampClearance, 5);
              expect(Math.abs(Math.tan(obstacle.angle))).toBeLessThanOrEqual(OBSTACLE_LIMITS.maxCombinedSlope + 0.02);
            }
            if (obstacle.kind === 'log' || obstacle.kind === 'rock') {
              expect(obstacle.rise).toBeLessThanOrEqual(0.18);
            }
          }
        }
      }
    }
  });
});

describe('obstacle traversal', () => {
  it('lets the stock jeep drive past the countryside ramp that stalled at 384 m', async () => {
    await RAPIER.init();
    const result = driveCourse('ridge-runner', DEFAULT_SEED, 'countryside', 420, 1);
    expect(result.stuck).toBe(false);
    expect(result.x).toBeGreaterThan(420);
    expect(result.minUp).toBeGreaterThan(0.4);
  });

  it('lets every stock vehicle pass generated countryside obstacles', async () => {
    await RAPIER.init();
    const obstacles = solidObstacles(DEFAULT_SEED, 'countryside', 44);
    expect(obstacles.length).toBeGreaterThan(3);
    for (const vehicleId of VEHICLE_IDS) {
      for (const obstacle of obstacles) {
        const result = passObstacle(vehicleId, DEFAULT_SEED, 'countryside', obstacle);
        expect(result.passed, `${vehicleId} ${obstacle.kind}@${obstacle.x.toFixed(1)} x=${result.x.toFixed(1)}`).toBe(true);
      }
    }
  });

  it('lets the stock jeep pass obstacles in other biomes and seeds', async () => {
    await RAPIER.init();
    for (const biome of BIOME_IDS) {
      for (const obstacle of solidObstacles(DEFAULT_SEED, biome, 16)) {
        const result = passObstacle('ridge-runner', DEFAULT_SEED, biome, obstacle);
        expect(result.passed, `${biome} ${obstacle.kind}@${obstacle.x.toFixed(1)}`).toBe(true);
      }
    }
    for (const obstacle of solidObstacles(2026, 'volcanic', 14)) {
      const result = passObstacle('ridge-runner', 2026, 'volcanic', obstacle);
      expect(result.passed, `volcanic 2026 ${obstacle.kind}@${obstacle.x.toFixed(1)}`).toBe(true);
    }
  });

  it('lets the stock jeep drive the countryside adventure seed past the first ferry', async () => {
    await RAPIER.init();
    const seed = courseSeed(DEFAULT_SEED, 'countryside', 'adventure');
    const result = driveCourse('ridge-runner', seed, 'countryside', 150, 1);
    expect(result.stuck, `x=${result.x.toFixed(1)} minUp=${result.minUp.toFixed(2)}`).toBe(false);
    expect(result.x).toBeGreaterThan(150);
  });

  it('lets every stock vehicle pass the authored career ferries', async () => {
    await RAPIER.init();
    const ferries = [
      obstaclesForChunk(5, 111, 'countryside', 'adventure')[0],
      obstaclesForChunk(4, 231, 'countryside', 'adventure')[0],
    ];
    for (const ferry of ferries) {
      expect(ferry?.kind).toBe('ferry');
      for (const vehicleId of VEHICLE_IDS) {
        const result = passObstacle(vehicleId, ferry!.id === 'o-5' ? 111 : 231, 'countryside', ferry!);
        expect(result.passed, `${vehicleId} career ferry@${ferry!.x.toFixed(1)} x=${result.x.toFixed(1)}`).toBe(true);
      }
    }
  });

  it('lets the stock jeep reverse off a slow ramp approach', async () => {
    await RAPIER.init();
    const ramp = solidObstacles(DEFAULT_SEED, 'countryside', 22).find((item) => item.kind === 'ramp');
    expect(ramp).toBeTruthy();
    const drive = createDriveWorld(DEFAULT_SEED, 'countryside');
    const startX = ramp!.x - 2.4;
    const vehicle = spawnVehicle(
      RAPIER,
      drive.world,
      VEHICLES['ridge-runner'],
      startX,
      heightAt(startX, DEFAULT_SEED, 'countryside', 'adventure') + 1.35,
    );
    drive.sync(startX);
    for (let i = 0; i < 50; i += 1) {
      drive.sync(readPose(vehicle).x);
      applyDrive(vehicle, 0.4, 0, 1 / 60, 1, 1);
      vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      drive.stepFerries();
      drive.world.step();
    }
    const stalledX = readPose(vehicle).x;
    for (let i = 0; i < 90; i += 1) {
      applyDrive(vehicle, 0, 1, 1 / 60, 1, 1);
      vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      drive.stepFerries();
      drive.world.step();
    }
    expect(readPose(vehicle).x).toBeLessThan(stalledX - 0.4);
    drive.free();
  });
});
