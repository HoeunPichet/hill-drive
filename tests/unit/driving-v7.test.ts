import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { VEHICLES } from '../../src/shared/config';
import { applyDrive, clampVehicleSpeed, readPose, spawnVehicle } from '../../src/game/physics/vehicle';
import { createRun, updateRunProgress } from '../../src/game/gameplay/run';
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
  return { vehicleId, accelSteps, cruise, brakeSteps, brakeDistance };
}

describe('v7 driving and stunts', () => {
  it('keeps stock vehicles distinct after handling tweaks', async () => {
    const rows = [];
    for (const id of Object.keys(VEHICLES) as Array<keyof typeof VEHICLES>) {
      rows.push(await measure(id));
    }
    writeFileSync('docs/testing/v7-driving-after.json', `${JSON.stringify(rows, null, 2)}\n`);
    const jeep = rows.find((row) => row.vehicleId === 'ridge-runner')!;
    const rally = rows.find((row) => row.vehicleId === 'rally-car')!;
    const crawler = rows.find((row) => row.vehicleId === 'peak-hauler')!;
    const monster = rows.find((row) => row.vehicleId === 'monster-truck')!;
    expect(jeep.accelSteps).toBeLessThan(180);
    expect(jeep.brakeDistance).toBeGreaterThan(0.4);
    expect(jeep.brakeDistance).toBeLessThan(28);
    expect(rally.accelSteps).toBeLessThan(jeep.accelSteps);
    expect(crawler.accelSteps).toBeGreaterThan(rally.accelSteps);
    expect(monster.brakeDistance).toBeGreaterThan(jeep.brakeDistance);
  });

  it('forms a combo from two traveling clean landings and ignores a nearby bounce', () => {
    const run = createRun('stunt-v7', 1, 100);
    const land = (x: number) => {
      updateRunProgress(run, x, 5, 0, 1, 8, false, 0, 0.32, 1, 0, -3);
      updateRunProgress(run, x, 3.1, 0.04, 1, 8, true, 0, 0.05, 1, 3, -2);
    };
    land(12);
    expect(run.cleanLandings).toBe(1);
    expect(run.stuntChains).toBe(0);
    land(12.4);
    expect(run.stuntChains).toBe(0);
    land(18);
    expect(run.cleanLandings).toBeGreaterThanOrEqual(2);
    expect(run.stuntChains).toBe(1);
    expect(run.stuntLabel).toMatch(/Combo/);
  });
});
