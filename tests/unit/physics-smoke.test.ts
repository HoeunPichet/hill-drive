import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED } from '../../src/shared/config';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { spawnVehicle } from '../../src/game/physics/vehicle';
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
});
