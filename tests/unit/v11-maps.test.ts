import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, DEFAULT_SEED, SHOULDER_OUTER, VEHICLES, WATER_PLANE_WIDTH } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import { applyDrive, clampVehicleSpeed, constrainPlanar, reacquireWheelContact, readPose, spawnVehicle, upYFromPose } from '../../src/game/physics/vehicle';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt, resetHeightCache, slopeAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { obstacleSignature, obstaclesForChunk, type Obstacle } from '../../src/game/terrain/obstacles';
import { pickupsForChunk } from '../../src/game/gameplay/pickups';
import { boundedGrip, surfaceAt, surfaceProfile } from '../../src/game/terrain/surfaces';
import { validateCourse } from '../../src/game/terrain/validate';
import { starterFitsCourse } from '../../src/game/terrain/director';
import { chunksCoveringDistance, courseChunkSignature } from '../../src/game/terrain/chunks';
import { BOT_ROSTER, RACE_PLAYER_LANE_Z } from '../../src/game/race/config';
import { defaultRaceSeed, raceCourseOk, raceInspectChunks } from '../../src/game/race/seed';
import { createRevivalState, detectRevivalReason, racerBelowTrack, safeRespawnX, safeRespawnY } from '../../src/game/race/revival';
import { finishX, RACE_MAX_DISTANCE } from '../../src/game/race/config';
import type { BiomeId, ModeId, VehicleId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const MODES: ModeId[] = ['adventure', 'challenge', 'time-trial', 'practice', 'race'];

function driveCourse(
  vehicleId: VehicleId,
  seed: number,
  biome: BiomeId,
  targetX: number,
  mode: ModeId = 'adventure',
): { x: number; stuck: boolean; minClearance: number } {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const spawned = new Set<string>();
  const ferries = new Map<string, { body: RAPIER.RigidBody; obstacle: Obstacle }>();
  let elapsed = 0;
  const friction = 1.05 * BIOMES[biome].grip;
  const sync = (x: number) => {
    const center = Math.floor(x / CHUNK_LENGTH);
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
  const startY = heightAt(6, seed, biome, mode) + 1.35 + (VEHICLES[vehicleId].archetype === 'monster' ? 0.2 : 0);
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES[vehicleId], 6, startY);
  sync(6);
  let lastX = 6;
  let stall = 0;
  let stuck = false;
  let minClearance = Number.POSITIVE_INFINITY;
  const steps = Math.ceil((targetX / 6) * 60) + 600;
  for (let i = 0; i < steps; i += 1) {
    const poseNow = readPose(vehicle);
    sync(poseNow.x);
    const surface = surfaceProfile(poseNow.x, seed, biome);
    applyDrive(vehicle, 1, 0, 1 / 60, boundedGrip(surface.grip * BIOMES[biome].grip), surface.rolling);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    elapsed += 1 / 60;
    for (const ferry of ferries.values()) stepFerryBody(ferry.body, ferry.obstacle, elapsed);
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
    reacquireWheelContact(vehicle, heightAt(readPose(vehicle).x, seed, biome, mode));
    const pose = readPose(vehicle);
    minClearance = Math.min(minClearance, pose.y - heightAt(pose.x, seed, biome, mode));
    if (pose.x > lastX + 0.04) {
      lastX = pose.x;
      stall = 0;
    } else {
      stall += 1;
    }
    if (pose.x >= targetX) break;
    if (stall > 150 || upYFromPose(pose) < 0.18 || pose.y < heightAt(pose.x, seed, biome, mode) - 4) {
      stuck = true;
      break;
    }
  }
  const pose = readPose(vehicle);
  world.free();
  return { x: pose.x, stuck, minClearance };
}

describe('V11 map investigation', () => {
  it('keeps jungle and volcanic water wider than the visual shoulders', () => {
    expect(WATER_PLANE_WIDTH).toBeGreaterThan(SHOULDER_OUTER * 2);
  });

  it('changes the course signature when seed, biome, or mode changes', () => {
    const adventure = courseChunkSignature(courseSeed(DEFAULT_SEED, 'jungle', 'adventure'), 'jungle', 'adventure');
    const race = courseChunkSignature(defaultRaceSeed('jungle'), 'jungle', 'race');
    expect(adventure).not.toBe(race);
    expect(courseChunkSignature(1, 'jungle', 'race')).not.toBe(courseChunkSignature(2, 'jungle', 'race'));
  });

  it('does not reuse a jungle adventure puddle signature for the default race log', () => {
    const adventure = obstaclesForChunk(3, courseSeed(DEFAULT_SEED, 'jungle', 'adventure'), 'jungle', 'adventure')[0];
    const race = obstaclesForChunk(3, defaultRaceSeed('jungle'), 'jungle', 'race')[0];
    expect(adventure?.kind).toBe('puddle');
    expect(race?.kind).toBe('log');
    expect(obstacleSignature(adventure!)).not.toBe(obstacleSignature(race!));
    expect(Math.abs(heightAt(86.5, courseSeed(DEFAULT_SEED, 'jungle', 'adventure'), 'jungle', 'adventure') - heightAt(86.5, defaultRaceSeed('jungle'), 'jungle', 'race'))).toBeGreaterThan(0.4);
  });

  it('lets four isolated race jeeps pass the jungle default log', async () => {
    await RAPIER.init();
    const seed = defaultRaceSeed('jungle');
    const biome = 'jungle' as const;
    const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
    world.timestep = 1 / 60;
    for (let i = 0; i <= 8; i += 1) {
      const mesh = buildChunkMesh(i, seed, biome, 'race');
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05 * BIOMES[biome].grip),
        body,
      );
      for (const obstacle of obstaclesForChunk(i, seed, biome, 'race')) {
        if (obstacle.solid) spawnObstacleBody(RAPIER, world, obstacle);
      }
    }
    const lanes = [RACE_PLAYER_LANE_Z, ...BOT_ROSTER.map((bot) => bot.laneZ)];
    const vehicles = lanes.map((z) => spawnVehicle(RAPIER, world, VEHICLES['ridge-runner'], 6, heightAt(6, seed, biome, 'race') + 1.35, z, true));
    for (let i = 0; i < 60 * 16; i += 1) {
      for (const vehicle of vehicles) applyDrive(vehicle, 1, 0, 1 / 60, 1, 1);
      for (const vehicle of vehicles) vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      world.step();
      vehicles.forEach((vehicle, index) => {
        constrainPlanar(vehicle, lanes[index]!);
        clampVehicleSpeed(vehicle);
        reacquireWheelContact(vehicle, heightAt(readPose(vehicle).x, seed, biome, 'race'));
      });
    }
    for (const vehicle of vehicles) {
      expect(readPose(vehicle).x).toBeGreaterThan(120);
    }
    world.free();
  }, 20000);

  it('spans race obstacles across every bot lane', () => {
    for (const biome of BIOME_IDS) {
      const seed = defaultRaceSeed(biome);
      for (let chunk = 2; chunk < 40; chunk += 1) {
        for (const obstacle of obstaclesForChunk(chunk, seed, biome, 'race')) {
          if (!obstacle.solid) continue;
          expect(obstacle.hz, `${biome} ${obstacle.kind}@${obstacle.x.toFixed(1)}`).toBeGreaterThanOrEqual(3.7);
        }
      }
    }
  });

  it('keeps revival spawns off solid race obstacles', () => {
    const seed = defaultRaceSeed('jungle');
    for (let progress = 70; progress <= 90; progress += 1) {
      const x = safeRespawnX(progress, seed, 'jungle', 'race');
      for (let chunk = 2; chunk < 6; chunk += 1) {
        for (const obstacle of obstaclesForChunk(chunk, seed, 'jungle', 'race')) {
          if (!obstacle.solid) continue;
          expect(Math.abs(x - obstacle.x), `progress ${progress} ${obstacle.kind}`).toBeGreaterThan(obstacle.hx + 1.6);
        }
      }
    }
  });

  it('keeps visual mesh samples aligned with collider samples and heightAt', () => {
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (let chunk = 0; chunk < 8; chunk += 1) {
        const mesh = buildChunkMesh(chunk, seed, biome, 'adventure');
        expect(mesh.colliderVertices).toEqual(mesh.positions);
        for (let i = 0; i < mesh.positions.length; i += 3) {
          const x = mesh.positions[i]!;
          const y = mesh.positions[i + 1]!;
          expect(y).toBeCloseTo(heightAt(x, seed, biome, 'adventure'), 5);
        }
      }
    }
  });

  it('keeps height samples independent of chunk query order', () => {
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      resetHeightCache();
      const sequential = [];
      for (let chunk = 0; chunk < 10; chunk += 1) sequential.push(buildChunkMesh(chunk, seed, biome, 'adventure').positions[1]!);
      resetHeightCache();
      buildChunkMesh(9, seed, biome, 'adventure');
      buildChunkMesh(1, seed, biome, 'adventure');
      for (let chunk = 0; chunk < 10; chunk += 1) {
        expect(heightAt(chunk * CHUNK_LENGTH, seed, biome, 'adventure')).toBeCloseTo(sequential[chunk]!, 5);
      }
    }
  });

  it('validates every biome and mode through a 1,000 m course', () => {
    const failures: string[] = [];
    for (const biome of BIOME_IDS) {
      for (const mode of MODES) {
        const seed = mode === 'race' ? defaultRaceSeed(biome) : courseSeed(DEFAULT_SEED, biome, mode);
        const chunks = mode === 'race' ? chunksCoveringDistance(1000) : 24;
        const result = validateCourse(seed, biome, mode, chunks);
        if (!result.ok) failures.push(`${biome}:${mode}:${seed}:${result.issues[0]?.reason}@${result.issues[0]?.chunkIndex}`);
        if (!starterFitsCourse(seed, mode, biome)) failures.push(`${biome}:${mode}:capability`);
      }
    }
    expect(failures, failures.slice(0, 12).join(' | ')).toEqual([]);
  }, 30000);

  it('accepts race seeds only after inspecting the configured race distance', () => {
    expect(raceInspectChunks(1000)).toBeGreaterThan(12);
    expect(raceInspectChunks(RACE_MAX_DISTANCE)).toBeGreaterThan(raceInspectChunks(1000));
    for (const biome of BIOME_IDS) {
      const seed = defaultRaceSeed(biome);
      expect(raceCourseOk(seed, biome, 1000), biome).toBe(true);
      expect(validateCourse(seed, biome, 'race', chunksCoveringDistance(1000)).ok, biome).toBe(true);
    }
  }, 20000);

  it('places coins and fuel on reachable slopes away from solid obstacles', () => {
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (let chunk = 1; chunk < 42; chunk += 1) {
        const obstacles = obstaclesForChunk(chunk, seed, biome, 'adventure').filter((item) => item.solid);
        for (const pickup of pickupsForChunk(chunk, seed, biome, 'adventure')) {
          expect(Math.abs(slopeAt(pickup.x, seed, 0.4, biome, 'adventure'))).toBeLessThanOrEqual(0.72);
          expect(pickup.y).toBeGreaterThan(heightAt(pickup.x, seed, biome, 'adventure') + 0.9);
          for (const obstacle of obstacles) {
            expect(Math.abs(pickup.x - obstacle.x)).toBeGreaterThan(1.15);
          }
        }
      }
    }
  });

  it('keeps revival and finish positions on finite terrain for every biome', () => {
    for (const biome of BIOME_IDS) {
      const seed = defaultRaceSeed(biome);
      for (const progress of [0, 120, 480, 999, 1999, 4999]) {
        const x = safeRespawnX(progress, seed, biome, 'race');
        const y = safeRespawnY(x, seed, biome, 'race', false);
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
        expect(y).toBeGreaterThan(heightAt(x, seed, biome, 'race'));
      }
      const finish = finishX(1000);
      expect(Number.isFinite(heightAt(finish, seed, biome, 'race'))).toBe(true);
    }
  });

  it('revives a race jeep as soon as it drops through the track', () => {
    const seed = defaultRaceSeed('jungle');
    const terrain = heightAt(220, seed, 'jungle', 'race');
    const state = createRevivalState();
    const fallen = detectRevivalReason({
      x: 220,
      y: terrain - 1.5,
      z: 0,
      upY: 1,
      speed: 0,
      grounded: false,
      throttle: 0,
      brake: 0,
      fuelEmpty: false,
      progress: 214,
      dt: 1 / 60,
      seed,
      biome: 'jungle',
      mode: 'race',
      state,
    });
    expect(fallen).toBe('crash');
    expect(racerBelowTrack(terrain - 1.5, terrain)).toBe(true);
    expect(safeRespawnY(220, seed, 'jungle', 'race', false)).toBeGreaterThan(terrain);
  });

  it('starts each biome on its declared opening surface', () => {
    expect(surfaceAt(6, defaultRaceSeed('countryside'), 'countryside')).toBe('grass');
    expect(surfaceAt(6, defaultRaceSeed('desert'), 'desert')).toBe('sand');
    expect(surfaceAt(6, defaultRaceSeed('snow'), 'snow')).toBe('ice');
    expect(surfaceAt(6, defaultRaceSeed('jungle'), 'jungle')).toBe('mud');
    expect(surfaceAt(6, defaultRaceSeed('volcanic'), 'volcanic')).toBe('rock');
  });

  it('keeps biome surfaces inside the declared surface set', () => {
    const allowed: Record<BiomeId, string[]> = {
      countryside: ['grass', 'rock', 'mud'],
      desert: ['sand', 'rock'],
      snow: ['ice', 'rock', 'grass'],
      jungle: ['mud', 'grass', 'rock'],
      volcanic: ['rock', 'sand'],
    };
    for (const biome of BIOME_IDS) {
      const seed = courseSeed(DEFAULT_SEED, biome, 'adventure');
      for (let x = 0; x < 800; x += 7) {
        expect(allowed[biome]).toContain(surfaceAt(x, seed, biome));
      }
    }
  });

  it('lets the stock jeep traverse 320 m on every biome adventure and race seed', async () => {
    await RAPIER.init();
    for (const biome of BIOME_IDS) {
      const adventure = driveCourse('ridge-runner', courseSeed(DEFAULT_SEED, biome, 'adventure'), biome, 320, 'adventure');
      expect(adventure.stuck, `${biome} adventure jeep x=${adventure.x.toFixed(1)}`).toBe(false);
      expect(adventure.x, biome).toBeGreaterThan(320);
      expect(adventure.minClearance, `${biome} clearance`).toBeGreaterThan(-0.35);
      const race = driveCourse('ridge-runner', defaultRaceSeed(biome), biome, 320, 'race');
      expect(race.stuck, `${biome} race jeep x=${race.x.toFixed(1)}`).toBe(false);
      expect(race.x, biome).toBeGreaterThan(320);
    }
  }, 60000);

  it('lets the rally car traverse 320 m on every biome race seed', async () => {
    await RAPIER.init();
    for (const biome of BIOME_IDS) {
      const result = driveCourse('rally-car', defaultRaceSeed(biome), biome, 320, 'race');
      expect(result.stuck, `${biome} rally x=${result.x.toFixed(1)}`).toBe(false);
      expect(result.x, biome).toBeGreaterThan(320);
    }
  }, 60000);

  it('lets the stock jeep traverse previously failing race seeds', async () => {
    await RAPIER.init();
    const seeds: { biome: BiomeId; seed: number }[] = [
      { biome: 'snow', seed: 5390686 },
      { biome: 'snow', seed: 99 },
      { biome: 'jungle', seed: 2026 },
      { biome: 'countryside', seed: 5387699 },
    ];
    for (const item of seeds) {
      const result = driveCourse('ridge-runner', item.seed, item.biome, 320, 'race');
      expect(result.stuck, `${item.biome} ${item.seed} x=${result.x.toFixed(1)}`).toBe(false);
      expect(result.x).toBeGreaterThan(320);
    }
  }, 60000);

  it('lets jeep and rally traverse representative race seeds on every biome', async () => {
    await RAPIER.init();
    const fails: string[] = [];
    for (const biome of BIOME_IDS) {
      for (const seed of [defaultRaceSeed(biome), defaultRaceSeed(biome) + 17, 99, 2026]) {
        const jeep = driveCourse('ridge-runner', seed, biome, 320, 'race');
        const rally = driveCourse('rally-car', seed, biome, 320, 'race');
        if (jeep.stuck || jeep.x < 320) fails.push(`jeep ${biome} ${seed} x=${jeep.x.toFixed(1)}`);
        if (rally.stuck || rally.x < 320) fails.push(`rally ${biome} ${seed} x=${rally.x.toFixed(1)}`);
      }
    }
    expect(fails, fails.join(' | ')).toEqual([]);
  }, 60000);

  it('keeps solid obstacles off nearby crest climbs and steep landing drops', () => {
    for (const biome of BIOME_IDS) {
      for (const seed of [defaultRaceSeed(biome), courseSeed(DEFAULT_SEED, biome, 'adventure')]) {
        const mode = seed === defaultRaceSeed(biome) ? 'race' : 'adventure';
        for (let chunk = 0; chunk < 80; chunk += 1) {
          for (const obstacle of obstaclesForChunk(chunk, seed, biome, mode)) {
            if (!obstacle.solid) continue;
            let nearbyClimb = 0;
            let nearbyDrop = 0;
            for (let dx = -6; dx <= 8; dx += 1) {
              const nearby = slopeAt(obstacle.x + dx, seed, 0.4, biome, mode);
              nearbyClimb = Math.max(nearbyClimb, nearby);
              nearbyDrop = Math.min(nearbyDrop, nearby);
            }
            expect(nearbyClimb, `${biome} ${seed} ${obstacle.kind}@${obstacle.x.toFixed(1)}`).toBeLessThanOrEqual(0.22);
            expect(nearbyDrop, `${biome} ${seed} ${obstacle.kind}@${obstacle.x.toFixed(1)}`).toBeGreaterThanOrEqual(-0.18);
          }
        }
      }
    }
  });

  it('keeps ferries off steep climb approaches and sharp landing drops', () => {
    for (const biome of BIOME_IDS) {
      for (const seed of [defaultRaceSeed(biome), courseSeed(DEFAULT_SEED, biome, 'adventure')]) {
        const mode = seed === defaultRaceSeed(biome) ? 'race' : 'adventure';
        for (let chunk = 0; chunk < 80; chunk += 1) {
          for (const obstacle of obstaclesForChunk(chunk, seed, biome, mode)) {
            if (obstacle.kind !== 'ferry') continue;
            let approachClimb = 0;
            for (let dx = 2; dx <= 10; dx += 1) {
              approachClimb = Math.max(approachClimb, slopeAt(obstacle.x - dx, seed, 0.4, biome, mode));
            }
            expect(approachClimb, `${biome} ${seed} ferry@${obstacle.x.toFixed(1)}`).toBeLessThanOrEqual(0.14);
            expect(slopeAt(obstacle.x + obstacle.hx + 2.2, seed, 0.4, biome, mode)).toBeGreaterThanOrEqual(-0.14);
          }
        }
      }
    }
  });

  it('lets jeep and rally finish 1,000 m on every default race seed', async () => {
    await RAPIER.init();
    for (const biome of BIOME_IDS) {
      const seed = defaultRaceSeed(biome);
      const jeep = driveCourse('ridge-runner', seed, biome, 1006, 'race');
      const rally = driveCourse('rally-car', seed, biome, 1006, 'race');
      expect(jeep.stuck, `${biome} jeep x=${jeep.x.toFixed(1)}`).toBe(false);
      expect(jeep.x, biome).toBeGreaterThan(1006);
      expect(rally.stuck, `${biome} rally x=${rally.x.toFixed(1)}`).toBe(false);
      expect(rally.x, biome).toBeGreaterThan(1006);
    }
  }, 90000);
});
