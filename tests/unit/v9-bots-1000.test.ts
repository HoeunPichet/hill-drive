import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import {
  applyDrive,
  clampVehicleSpeed,
  constrainPlanar,
  isGrounded,
  pitchFromPose,
  readPose,
  spawnVehicle,
  upYFromPose,
} from '../../src/game/physics/vehicle';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { BOT_PROFILES, createBotMemory, decideBot, observeTerrain } from '../../src/game/race/bots';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, safeRespawnY, tickRevival } from '../../src/game/race/revival';
import { resetVehicle } from '../../src/game/physics/vehicle';
import type { RaceDifficulty } from '../../src/shared/types';

function driveBot(difficulty: RaceDifficulty, seed: number, targetX: number, maxSteps: number) {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const sync = (x: number) => {
    const center = Math.floor(x / 24);
    for (let i = Math.max(0, center - 2); i <= center + 6; i += 1) {
      if (bodies.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, 'countryside', 'race');
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(
          1.05 * BIOMES.countryside.grip,
        ),
        body,
      );
      bodies.set(i, body);
    }
  };
  const startY = heightAt(6, seed, 'countryside', 'race') + 1.35;
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, startY);
  const memory = createBotMemory();
  const profile = BOT_PROFILES[difficulty];
  const revival = createRevivalState();
  let maxX = 6;
  let lastY = startY;
  let lastSpeed = 0;
  let lastUp = 1;
  for (let step = 0; step < maxSteps; step += 1) {
    const pose = readPose(vehicle);
    sync(pose.x);
    if (tickRevival(revival, 1 / 60)) {
      const progress = Math.max(0, maxX - 6);
      const x = safeRespawnX(progress, seed, 'countryside', 'race');
      const y = safeRespawnY(x, seed, 'countryside', 'race', false);
      resetVehicle(vehicle, x, y);
      constrainPlanar(vehicle);
      completeRevival(revival);
    } else if (!revival.active) {
      const terrain = observeTerrain(pose.x, profile.lookAhead, (x) => heightAt(x, seed, 'countryside', 'race'));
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
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
    const next = readPose(vehicle);
    maxX = Math.max(maxX, next.x);
    lastY = next.y;
    lastSpeed = vehicle.controller.currentVehicleSpeed();
    lastUp = upYFromPose(next);
    if (!revival.active) {
      const reason = detectRevivalReason({
        x: next.x,
        y: next.y,
        z: next.z,
        upY: lastUp,
        speed: lastSpeed,
        grounded: isGrounded(vehicle),
        throttle: memory.throttle,
        brake: memory.brake,
        fuelEmpty: false,
        progress: Math.max(0, maxX - 6),
        dt: 1 / 60,
        seed,
        biome: 'countryside',
        mode: 'race',
        state: revival,
      });
      if (reason) beginRevival(revival, reason);
    }
    if (maxX >= targetX) {
      world.free();
      return { finished: true, time: step / 60, distance: maxX - 6, lastY, lastSpeed, lastUp, revivals: revival.count };
    }
  }
  world.free();
  return { finished: false, time: maxSteps / 60, distance: maxX - 6, lastY, lastSpeed, lastUp, revivals: revival.count };
}

describe('V9 bot 1000 m sample', () => {
  it('records Easy, Medium, and Hard progress on a 1000 m countryside race seed', async () => {
    await RAPIER.init();
    const seeds = [courseSeed(DEFAULT_SEED, 'countryside', 'race'), DEFAULT_SEED, 2026];
    const rows = [];
    for (const seed of seeds) {
      for (const difficulty of ['easy', 'medium', 'hard'] as RaceDifficulty[]) {
        rows.push({ seed, difficulty, ...driveBot(difficulty, seed, 1006, 60 * 110) });
      }
    }
    writeFileSync('docs/testing/v9-bot-1000-sample.json', JSON.stringify({ rows }, null, 2));
    for (const row of rows) {
      expect(row.distance, JSON.stringify(rows)).toBeGreaterThan(80);
    }
    expect(rows.some((row) => row.finished), JSON.stringify(rows)).toBe(true);
    const raceSeed = courseSeed(DEFAULT_SEED, 'countryside', 'race');
    for (const difficulty of ['medium', 'hard'] as RaceDifficulty[]) {
      const row = rows.find((item) => item.seed === raceSeed && item.difficulty === difficulty);
      expect(row?.finished, JSON.stringify(rows)).toBe(true);
    }
  }, 120_000);
});
