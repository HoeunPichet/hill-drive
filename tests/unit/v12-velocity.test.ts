import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { TRACK_HALF_WIDTH, VEHICLES } from '../../src/shared/config';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import { ACHIEVEMENTS, evaluateAchievements, unlockAchievements } from '../../src/game/progression/achievements';
import { safeRespawnY } from '../../src/game/race/revival';
import { settleRun } from '../../src/game/gameplay/economy';
import { settleRace } from '../../src/game/race/rewards';
import { RACE_REVIVAL_SECONDS } from '../../src/game/race/config';
import { beginRevival, createRevivalState, tickRevival } from '../../src/game/race/revival';
import { describeRaceCourse, raceObstacleSpansTrack } from '../../src/game/race/course';
import { defaultRaceSeed, raceCourseOk } from '../../src/game/race/seed';
import { obstaclesForChunk } from '../../src/game/terrain/obstacles';
import { applyDrive, clampVehicleSpeed, constrainPlanar, pitchFromPose, readPose, reacquireWheelContact, spawnVehicle, upYFromPose, wheelStations } from '../../src/game/physics/vehicle';
import { spawnObstacleBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import type { BiomeId, VehicleId } from '../../src/shared/types';

const BIOMES_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const LEGACY_IDS = [
  'first-ride',
  'century',
  'clean-landing',
  'flip-master',
  'trail-regular',
  'dune-crosser',
  'snow-line',
  'jungle-trail',
  'ash-ridge',
  'garage-hand',
  'vehicle-mastery',
  'vehicle-regular',
  'career-start',
  'career-summit',
];

describe('V12 race course fairness', () => {
  it('uses a one-second revival for every racer', () => {
    expect(RACE_REVIVAL_SECONDS).toBe(1);
    const state = createRevivalState();
    beginRevival(state, 'crash');
    expect(state.remaining).toBe(1);
    let done = false;
    for (let i = 0; i < 59; i += 1) done = tickRevival(state, 1 / 60) || done;
    expect(done).toBe(false);
    expect(tickRevival(state, 1 / 60)).toBe(true);
  });

  // Races are steered since V16. Every racer meets the same obstacles, and v16-racing.test.ts checks the free line beside them.
  it('gives every racer the same obstacles and lets nobody start inside one', () => {
    for (const biome of BIOMES_IDS) {
      const seed = defaultRaceSeed(biome);
      const course = describeRaceCourse(seed, biome, 'race', 1000);
      for (const obstacle of course.obstacles) {
        expect(raceObstacleSpansTrack(obstacle) || obstacle.kind === 'puddle', `${biome} ${obstacle.kind}`).toBe(true);
        if (obstacle.kind === 'puddle') expect(obstacle.hz).toBe(TRACK_HALF_WIDTH);
        expect(obstacle.x - obstacle.hx, `${biome} ${obstacle.kind}`).toBeGreaterThan(12);
      }
    }
  });

  it('keeps race obstacle generation independent of chunk visit order', () => {
    for (const biome of BIOMES_IDS) {
      const seed = defaultRaceSeed(biome);
      const forward: ReturnType<typeof obstaclesForChunk> = [];
      const reverse: ReturnType<typeof obstaclesForChunk> = [];
      for (let chunk = 0; chunk <= 42; chunk += 1) forward.push(...obstaclesForChunk(chunk, seed, biome, 'race'));
      for (let chunk = 42; chunk >= 0; chunk -= 1) reverse.push(...obstaclesForChunk(chunk, seed, biome, 'race'));
      const signature = (items: ReturnType<typeof obstaclesForChunk>) =>
        items
          .map((obstacle) => `${obstacle.id}:${obstacle.kind}:${obstacle.x.toFixed(3)}:${obstacle.hz.toFixed(3)}`)
          .sort()
          .join('|');
      expect(signature(reverse), biome).toBe(signature(forward));
    }
  });

  it('validates 100 race seeds in every environment', () => {
    for (const biome of BIOMES_IDS) {
      let ok = 0;
      for (let i = 0; i < 100; i += 1) {
        const seed = (defaultRaceSeed(biome) + i * 9973) >>> 0;
        if (raceCourseOk(seed, biome, 1000)) ok += 1;
      }
      expect(ok, biome).toBeGreaterThan(90);
    }
  }, 60000);

  it('keeps default race puddles as wide as the track', () => {
    for (const biome of BIOMES_IDS) {
      const seed = defaultRaceSeed(biome);
      for (let chunk = 2; chunk < 20; chunk += 1) {
        for (const obstacle of obstaclesForChunk(chunk, seed, biome, 'race')) {
          if (obstacle.kind === 'puddle') expect(obstacle.hz).toBeGreaterThanOrEqual(TRACK_HALF_WIDTH);
          if (obstacle.solid) expect(obstacle.hz).toBeGreaterThanOrEqual(TRACK_HALF_WIDTH);
        }
      }
    }
  });
});

describe('V12 vehicles and achievements', () => {
  it('adds two-wheel motorcycles and modern cars without replacing legacy IDs', () => {
    expect(VEHICLES['ridge-runner'].id).toBe('ridge-runner');
    expect(VEHICLES['dirt-bike'].wheelCount).toBe(2);
    expect(VEHICLES['adventure-bike'].wheelCount).toBe(2);
    expect(VEHICLES['modern-rally'].wheelCount).toBe(4);
    expect(wheelStations(VEHICLES['dirt-bike'])).toHaveLength(2);
    expect(wheelStations(VEHICLES['dirt-bike']).every((wheel) => wheel.z === 0)).toBe(true);
    expect(wheelStations(VEHICLES['ridge-runner'])).toHaveLength(4);
  });

  it('spawns a motorcycle with two raycast wheels', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    const bike = spawnVehicle(RAPIER, world, VEHICLES['dirt-bike'], 6, 3);
    expect(bike.controller.numWheels()).toBe(2);
    world.free();
  });

  it('keeps at least 100 achievements and preserves legacy IDs', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(100);
    for (const id of LEGACY_IDS) expect(ACHIEVEMENTS.some((item) => item.id === id)).toBe(true);
    const unlocked = unlockAchievements(['first-ride'], ['first-ride', 'century']);
    expect(unlocked.next).toEqual(['first-ride', 'century']);
    expect(unlocked.gained).toEqual(['century']);
  });

  it('does not duplicate achievement unlocks across repeated settlement', () => {
    const first = settleRun(defaultSave(), 'run-v12', 20, 140, { biome: 'countryside', mode: 'adventure', vehicleId: 'ridge-runner' });
    const second = settleRun(first, 'run-v12', 20, 140, { biome: 'countryside', mode: 'adventure', vehicleId: 'ridge-runner' });
    expect(second.achievements).toEqual(first.achievements);
    expect(second.currency).toBe(first.currency);
  });

  it('unlocks race achievements once when a race settles', () => {
    const save = defaultSave();
    const settled = settleRace(
      save,
      'race-v12',
      40,
      { ...save.raceConfig, difficulty: 'hard', distance: 1000 },
      [{ id: 'player', name: 'You', mark: 'Y', place: 1, progress: 1000, finishTime: 80, finished: true, dnf: false, revivals: 0, isPlayer: true }],
      80,
      0,
    );
    expect(settled.achievements).toContain('race-win');
    expect(settled.achievements).toContain('race-hard-win');
    const again = settleRace(settled, 'race-v12', 40, settled.raceConfig, [], 80, 0);
    expect(again.achievements).toEqual(settled.achievements);
    expect(again.currency).toBe(settled.currency);
  });

  it('preserves unlocked achievements when migrating a version 8 save', () => {
    const save = migrateSave({ ...defaultSave(), version: 8, achievements: ['first-ride', 'century'], unlockedVehicles: ['ridge-runner', 'rally-car'] });
    expect(save.achievements).toEqual(['first-ride', 'century']);
    expect(save.unlockedVehicles).toContain('rally-car');
    expect(save.unlockedVehicles).not.toContain('dirt-bike');
  });

  it('lets every new vehicle class pass the default countryside race opening', async () => {
    await RAPIER.init();
    for (const vehicleId of ['dirt-bike', 'adventure-bike', 'modern-rally', 'adventure-suv', 'performance-pickup', 'electric-offroader'] as VehicleId[]) {
      const result = await driveOpening(vehicleId, defaultRaceSeed('countryside'), 'countryside');
      expect(result.x, `${vehicleId} x=${result.x.toFixed(1)}`).toBeGreaterThan(80);
      expect(result.up).toBeGreaterThan(0.2);
    }
  }, 30000);

  it('lets every new vehicle class pass the default jungle race opening', async () => {
    await RAPIER.init();
    for (const vehicleId of ['dirt-bike', 'adventure-bike', 'modern-rally', 'adventure-suv', 'performance-pickup', 'electric-offroader'] as VehicleId[]) {
      const result = await driveOpening(vehicleId, defaultRaceSeed('jungle'), 'jungle');
      expect(result.x, `${vehicleId} x=${result.x.toFixed(1)}`).toBeGreaterThan(80);
      expect(result.up).toBeGreaterThan(0.2);
    }
  }, 30000);

  it('does not award stunt or weather achievements from unrelated events', () => {
    const save = defaultSave();
    expect(evaluateAchievements(save, { cleanLandings: 1, distance: 40 })).not.toContain('air-time');
    expect(evaluateAchievements(save, { airtime: 4.2, distance: 40 })).toContain('air-time');
    expect(evaluateAchievements(save, { biome: 'jungle', distance: 20 })).not.toContain('mud-run');
    expect(evaluateAchievements(save, { biome: 'jungle', distance: 320, finished: true })).toContain('mud-run');
    expect(evaluateAchievements(save, { biome: 'countryside', distance: 520 })).not.toContain('weather-named');
    expect(evaluateAchievements(save, { biome: 'countryside', distance: 520, weather: 'Clear' })).not.toContain('weather-named');
    expect(evaluateAchievements(save, { biome: 'countryside', distance: 520, weather: 'Haze', weatherEffect: 'slightly heavier rolling' })).toContain('weather-named');
    expect(evaluateAchievements(save, { finished: true, cleanLandings: 3, flips: 1 })).not.toContain('flawless-run');
    expect(evaluateAchievements(save, { finished: true, cleanLandings: 3, flips: 0 })).toContain('flawless-run');
    expect(evaluateAchievements(save, { vehicleId: 'dirt-bike', distance: 0 })).not.toContain('drive-bike');
    expect(evaluateAchievements(save, { vehicleId: 'dirt-bike', distance: 12 })).toContain('drive-bike');
  });

  it('lets a dirt bike complete a held-throttle flip in a long jump', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    const vehicle = spawnVehicle(RAPIER, world, VEHICLES['dirt-bike'], 6, 12);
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

  it('raises motorcycle revival clearance above the car respawn height', () => {
    const seed = defaultRaceSeed('jungle');
    const car = safeRespawnY(40, seed, 'jungle', 'race', false, false);
    const bike = safeRespawnY(40, seed, 'jungle', 'race', false, true);
    expect(bike).toBeGreaterThan(car);
  });
});

async function driveOpening(vehicleId: VehicleId, seed: number, biome: BiomeId): Promise<{ x: number; up: number }> {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const friction = 1.05 * BIOMES[biome].grip;
  for (let i = 0; i <= 8; i += 1) {
    const mesh = buildChunkMesh(i, seed, biome, 'race');
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(friction),
      body,
    );
    for (const obstacle of obstaclesForChunk(i, seed, biome, 'race')) {
      if (obstacle.solid) spawnObstacleBody(RAPIER, world, obstacle);
    }
  }
  const startY = heightAt(6, seed, biome, 'race') + 1.4 + (VEHICLES[vehicleId].wheelCount === 2 ? 0.18 : 0);
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES[vehicleId], 6, startY);
  for (let step = 0; step < 60 * 18; step += 1) {
    applyDrive(vehicle, 1, 0, 1 / 60, 1, 1);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    clampVehicleSpeed(vehicle);
    constrainPlanar(vehicle);
    reacquireWheelContact(vehicle, heightAt(readPose(vehicle).x, seed, biome, 'race'));
    if (readPose(vehicle).x >= 80 && upYFromPose(readPose(vehicle)) > 0.45) break;
  }
  const pose = readPose(vehicle);
  world.free();
  return { x: pose.x, up: upYFromPose(pose) };
}
