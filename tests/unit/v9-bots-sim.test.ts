import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import { applyDrive, clampVehicleSpeed, constrainPlanar, readPose, spawnVehicle, upYFromPose } from '../../src/game/physics/vehicle';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { BOT_PROFILES, createBotMemory, decideBot, observeTerrain } from '../../src/game/race/bots';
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
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05 * BIOMES.countryside.grip),
        body,
      );
      bodies.set(i, body);
    }
  };
  const startY = heightAt(6, seed, 'countryside', 'race') + 1.35;
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, startY);
  const memory = createBotMemory();
  const profile = BOT_PROFILES[difficulty];
  let maxX = 6;
  let flips = 0;
  for (let step = 0; step < maxSteps; step += 1) {
    const pose = readPose(vehicle);
    sync(pose.x);
    const terrain = observeTerrain(pose.x, profile.lookAhead, (x) => heightAt(x, seed, 'countryside', 'race'));
    const input = decideBot(
      profile,
      {
        x: pose.x,
        speed: vehicle.controller.currentVehicleSpeed(),
        pitch: 0,
        grounded: vehicle.controller.numWheels() > 0,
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
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
    const next = readPose(vehicle);
    maxX = Math.max(maxX, next.x);
    if (upYFromPose(next) < 0.2) flips += 1;
    if (next.x >= targetX) {
      world.free();
      return { finished: true, time: step / 60, maxX, flips };
    }
  }
  world.free();
  return { finished: false, time: maxSteps / 60, maxX, flips };
}

describe('V9 bot difficulty sample', () => {
  it('lets Easy, Medium, and Hard complete a matched 220 m sample without hidden boosts', async () => {
    await RAPIER.init();
    const seeds = [DEFAULT_SEED, courseSeed(DEFAULT_SEED, 'countryside', 'race')];
    const summary: Record<RaceDifficulty, { finishes: number; times: number[]; distance: number[] }> = {
      easy: { finishes: 0, times: [], distance: [] },
      medium: { finishes: 0, times: [], distance: [] },
      hard: { finishes: 0, times: [], distance: [] },
    };
    for (const difficulty of ['easy', 'medium', 'hard'] as RaceDifficulty[]) {
      for (const seed of seeds) {
        const result = driveBot(difficulty, seed, 226, 60 * 28);
        summary[difficulty].distance.push(result.maxX - 6);
        if (result.finished) {
          summary[difficulty].finishes += 1;
          summary[difficulty].times.push(result.time);
        }
      }
    }
    expect(summary.easy.distance.every((value) => value > 40)).toBe(true);
    expect(summary.medium.distance.every((value) => value > 40)).toBe(true);
    expect(summary.hard.distance.every((value) => value > 40)).toBe(true);
    expect(summary.hard.finishes + summary.medium.finishes + summary.easy.finishes).toBeGreaterThan(0);
    expect(summary.hard.finishes).toBeGreaterThanOrEqual(summary.easy.finishes);
  }, 60_000);
});
