import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED } from '../../src/shared/config';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { constrainPlanar, pitchFromPose, readPose, spawnVehicle } from '../../src/game/physics/vehicle';
import { VEHICLES } from '../../src/shared/config';

describe('physics terrain', () => {
  it('keeps a vehicle on generated chunk collision', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    for (let i = 0; i < 3; i += 1) {
      const mesh = buildChunkMesh(i, DEFAULT_SEED);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(
          mesh.colliderVertices,
          mesh.colliderIndices,
          RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
        ).setFriction(1.05),
        body,
      );
    }
    const startY = heightAt(6, DEFAULT_SEED) + 1.35;
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, startY);
    for (let i = 0; i < 120; i += 1) {
      vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
    }
    const y = vehicle.body.translation().y;
    world.free();
    expect(y).toBeGreaterThan(heightAt(6, DEFAULT_SEED) - 0.2);
  });

  it('restores 2.5D pose after roll, yaw, and Z drift', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, 4);
    vehicle.body.setTranslation({ x: 6, y: 4, z: 0.4 }, true);
    vehicle.body.setRotation({ x: 0.42, y: 0.18, z: Math.sin(0.175), w: Math.cos(0.175) }, true);
    vehicle.body.setLinvel({ x: 3, y: 0.2, z: 1.4 }, true);
    vehicle.body.setAngvel({ x: 1.1, y: 0.7, z: 0.4 }, true);
    const expectedPitch = pitchFromPose(readPose(vehicle));
    constrainPlanar(vehicle);
    const pose = readPose(vehicle);
    expect(pose.z).toBeCloseTo(0, 5);
    expect(pose.qx).toBeCloseTo(0, 5);
    expect(pose.qy).toBeCloseTo(0, 5);
    expect(vehicle.body.linvel().z).toBeCloseTo(0, 5);
    expect(vehicle.body.angvel().x).toBeCloseTo(0, 5);
    expect(vehicle.body.angvel().y).toBeCloseTo(0, 5);
    expect(pitchFromPose(pose)).toBeCloseTo(expectedPitch, 5);
    world.free();
  });

  it('keeps the chassis planar after a roll impulse', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    for (let i = 0; i < 3; i += 1) {
      const mesh = buildChunkMesh(i, DEFAULT_SEED);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(
          mesh.colliderVertices,
          mesh.colliderIndices,
          RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
        ).setFriction(1.05),
        body,
      );
    }
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, heightAt(6, DEFAULT_SEED) + 1.35);
    for (let i = 0; i < 90; i += 1) {
      vehicle.body.applyTorqueImpulse({ x: 18, y: 8, z: 0 }, true);
      vehicle.body.applyImpulse({ x: 0, y: 0, z: 6 }, true);
      vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
      constrainPlanar(vehicle);
      const pose = readPose(vehicle);
      expect(Math.abs(pose.z)).toBeLessThan(0.001);
      expect(Math.abs(pose.qx)).toBeLessThan(0.001);
      expect(Math.abs(pose.qy)).toBeLessThan(0.001);
    }
    world.free();
  });
});
