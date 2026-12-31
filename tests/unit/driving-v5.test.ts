import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { VEHICLES } from '../../src/shared/config';
import { applyDrive, clampVehicleSpeed, readPose, spawnVehicle } from '../../src/game/physics/vehicle';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';

async function measure(vehicleId: keyof typeof VEHICLES) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  for (let i = 0; i < 4; i += 1) {
    const mesh = buildChunkMesh(i, 11, 'countryside', 'practice');
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05),
      body,
    );
  }
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES[vehicleId], 6, heightAt(6, 11, 'countryside', 'practice') + 1.35);
  for (let i = 0; i < 20; i += 1) {
    applyDrive(vehicle, 0, 0, 1 / 60, 1, 1);
    vehicle.controller.updateVehicle(1 / 60);
    world.step();
  }
  let accelSteps = 0;
  while (accelSteps < 240 && Math.abs(vehicle.controller.currentVehicleSpeed()) < 10) {
    applyDrive(vehicle, 1, 0, 1 / 60, 1, 1);
    vehicle.controller.updateVehicle(1 / 60);
    world.step();
    clampVehicleSpeed(vehicle);
    accelSteps += 1;
  }
  const cruise = Math.abs(vehicle.controller.currentVehicleSpeed());
  let brakeSteps = 0;
  const brakeStart = readPose(vehicle).x;
  while (brakeSteps < 240 && Math.abs(vehicle.controller.currentVehicleSpeed()) > 1.2) {
    applyDrive(vehicle, 0, 1, 1 / 60, 1, 1);
    vehicle.controller.updateVehicle(1 / 60);
    world.step();
    brakeSteps += 1;
  }
  const brakeDistance = readPose(vehicle).x - brakeStart;
  world.free();
  return { accelSteps, cruise, brakeSteps, brakeDistance };
}

describe('v5 driving measurements', () => {
  it('keeps starter acceleration, braking, and vehicle distinction measurable', async () => {
    const jeep = await measure('ridge-runner');
    const rally = await measure('rally-car');
    const crawler = await measure('peak-hauler');
    expect(jeep.accelSteps).toBeLessThan(180);
    expect(jeep.brakeDistance).toBeGreaterThan(0.4);
    expect(jeep.brakeDistance).toBeLessThan(28);
    expect(rally.cruise).toBeGreaterThan(jeep.cruise - 0.4);
    expect(crawler.accelSteps).toBeLessThan(200);
  });
});
