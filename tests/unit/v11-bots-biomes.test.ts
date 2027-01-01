import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { VEHICLES } from '../../src/shared/config';
import {
  applyDrive,
  clampVehicleSpeed,
  constrainPlanar,
  isGrounded,
  pitchFromPose,
  readPose,
  resetVehicle,
  spawnVehicle,
  upYFromPose,
} from '../../src/game/physics/vehicle';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { obstaclesForChunk, type Obstacle } from '../../src/game/terrain/obstacles';
import { BOT_PROFILES, createBotMemory, decideBot, observeTerrain } from '../../src/game/race/bots';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, safeRespawnY, tickRevival } from '../../src/game/race/revival';
import { defaultRaceSeed, raceCourseOk } from '../../src/game/race/seed';
import { validateCourse } from '../../src/game/terrain/validate';
import { chunksCoveringDistance } from '../../src/game/terrain/chunks';
import type { BiomeId, RaceDifficulty } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

function driveBot(biome: BiomeId, difficulty: RaceDifficulty, targetX: number, maxSteps: number) {
  const seed = defaultRaceSeed(biome);
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const spawned = new Set<string>();
  const ferries = new Map<string, { body: RAPIER.RigidBody; obstacle: Obstacle }>();
  let elapsed = 0;
  const sync = (x: number) => {
    const center = Math.floor(x / 24);
    for (let i = Math.max(0, center - 2); i <= center + 6; i += 1) {
      if (bodies.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, biome, 'race');
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(
          1.05 * BIOMES[biome].grip,
        ),
        body,
      );
      bodies.set(i, body);
      for (const obstacle of obstaclesForChunk(i, seed, biome, 'race')) {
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
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, heightAt(6, seed, biome, 'race') + 1.35);
  const memory = createBotMemory();
  const profile = BOT_PROFILES[difficulty];
  const revival = createRevivalState();
  let maxX = 6;
  sync(6);
  for (let step = 0; step < maxSteps; step += 1) {
    const pose = readPose(vehicle);
    sync(pose.x);
    if (tickRevival(revival, 1 / 60)) {
      const progress = Math.max(0, maxX - 6);
      const x = safeRespawnX(progress, seed, biome, 'race');
      const y = safeRespawnY(x, seed, biome, 'race', false);
      resetVehicle(vehicle, x, y);
      constrainPlanar(vehicle);
      completeRevival(revival);
    } else if (!revival.active) {
      const terrain = observeTerrain(pose.x, profile.lookAhead, (x) => heightAt(x, seed, biome, 'race'));
      const input = decideBot(
        profile,
        {
          x: pose.x,
          speed: vehicle.controller.currentVehicleSpeed(),
          pitch: pitchFromPose(pose),
          grounded: isGrounded(vehicle),
          upY: upYFromPose(pose),
          fuelRatio: 1,
          ...terrain,
        },
        memory,
        1 / 60,
        seed,
        1,
        step / 60,
      );
      applyDrive(vehicle, input.throttle, input.brake, 1 / 60, 1, 1);
    } else {
      applyDrive(vehicle, 0, 0, 1 / 60, 1, 1);
    }
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    elapsed += 1 / 60;
    for (const ferry of ferries.values()) stepFerryBody(ferry.body, ferry.obstacle, elapsed);
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
    const next = readPose(vehicle);
    maxX = Math.max(maxX, next.x);
    if (!revival.active) {
      const reason = detectRevivalReason({
        x: next.x,
        y: next.y,
        z: next.z,
        upY: upYFromPose(next),
        speed: vehicle.controller.currentVehicleSpeed(),
        grounded: isGrounded(vehicle),
        throttle: memory.throttle,
        brake: memory.brake,
        fuelEmpty: false,
        progress: Math.max(0, maxX - 6),
        dt: 1 / 60,
        seed,
        biome,
        mode: 'race',
        state: revival,
      });
      if (reason) beginRevival(revival, reason);
    }
    if (maxX >= targetX) {
      world.free();
      return { finished: true, distance: maxX - 6, revivals: revival.count };
    }
  }
  world.free();
  return { finished: false, distance: maxX - 6, revivals: revival.count };
}

describe('V11 bot biome races', () => {
  it('validates default race seeds through 10 km and finishes medium bots on every biome', async () => {
    await RAPIER.init();
    for (const biome of BIOME_IDS) {
      const seed = defaultRaceSeed(biome);
      expect(raceCourseOk(seed, biome, 10000), biome).toBe(true);
      expect(validateCourse(seed, biome, 'race', chunksCoveringDistance(10000)).ok, biome).toBe(true);
      const result = driveBot(biome, 'medium', 1006, 60 * 120);
      expect(result.finished, `${biome} dist=${result.distance.toFixed(1)} revivals=${result.revivals}`).toBe(true);
    }
  }, 180000);
});
