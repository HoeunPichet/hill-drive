import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, VEHICLES } from '../../src/shared/config';
import type { BiomeId, VehicleId } from '../../src/shared/types';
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
import { createBotMemory, decideBot, observeTerrain, type BotObservation, type BotProfile } from '../../src/game/race/bots';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, safeRespawnY, tickRevival } from '../../src/game/race/revival';

const DT = 1 / 60;

export type Driver = (view: BotObservation, step: number) => { throttle: number; brake: number };

/** What a new player does: hold the throttle from start to finish. */
export const holdThrottle: Driver = () => ({ throttle: 1, brake: 0 });

export function botDriver(profile: BotProfile, seed: number, botIndex: number): Driver {
  const memory = createBotMemory();
  return (view, step) => decideBot(profile, view, memory, DT, seed, botIndex, step * DT);
}

/** One racer alone on a race course with the race revival rules. Obstacles and grip zones are left out. */
export function driveCourse(options: {
  seed: number;
  biome: BiomeId;
  vehicle: VehicleId;
  distance: number;
  lookAhead: number;
  driver: Driver;
}): { time: number; finished: boolean; revivals: number } {
  const { seed, biome, distance, lookAhead, driver } = options;
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = DT;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const sync = (x: number) => {
    const center = Math.floor(x / CHUNK_LENGTH);
    for (let i = Math.max(0, center - 1); i <= center + 2; i += 1) {
      if (bodies.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, biome, 'race');
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05 * BIOMES[biome].grip),
        body,
      );
      bodies.set(i, body);
    }
    for (const [i, body] of bodies) {
      if (i < center - 2) {
        world.removeRigidBody(body);
        bodies.delete(i);
      }
    }
  };
  const ground = (x: number) => heightAt(x, seed, biome, 'race');
  sync(6);
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES[options.vehicle], 6, ground(6) + 1.35);
  const revival = createRevivalState();
  let maxX = 6;
  let input = { throttle: 0, brake: 0 };
  const limit = 60 * 200;
  let step = 0;
  for (; step < limit && maxX < distance + 6; step += 1) {
    const pose = readPose(vehicle);
    sync(pose.x);
    if (tickRevival(revival, DT)) {
      const x = safeRespawnX(maxX - 6, seed, biome, 'race');
      resetVehicle(vehicle, x, safeRespawnY(x, seed, biome, 'race', false, VEHICLES[options.vehicle].vehicleClass === 'bike'));
      constrainPlanar(vehicle);
      completeRevival(revival);
    }
    input = revival.active
      ? { throttle: 0, brake: 0 }
      : driver(
          {
            x: pose.x,
            speed: vehicle.controller.currentVehicleSpeed(),
            pitch: pitchFromPose(pose),
            grounded: isGrounded(vehicle),
            upY: upYFromPose(pose),
            fuelRatio: 1,
            ...observeTerrain(pose.x, lookAhead, ground),
          },
          step,
        );
    applyDrive(vehicle, input.throttle, input.brake, DT, 1, 1);
    vehicle.controller.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
    const next = readPose(vehicle);
    maxX = Math.max(maxX, next.x);
    if (revival.active) continue;
    const reason = detectRevivalReason({
      x: next.x, y: next.y, z: next.z, upY: upYFromPose(next), speed: vehicle.controller.currentVehicleSpeed(), grounded: isGrounded(vehicle),
      throttle: input.throttle, brake: input.brake, fuelEmpty: false, progress: maxX - 6, dt: DT, seed, biome, mode: 'race', state: revival,
    });
    if (reason) beginRevival(revival, reason);
  }
  world.free();
  return { time: step * DT, finished: maxX >= distance + 6, revivals: revival.count };
}
