import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_SEED, VEHICLES } from '../../src/shared/config';
import { courseSeed } from '../../src/game/core/Game';
import { applyDrive, clampVehicleSpeed, readPose, spawnVehicle, upYFromPose } from '../../src/game/physics/vehicle';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { CAREER_CHALLENGES } from '../../src/game/progression/career';
import { BLOCKER_FIXTURE, courseEnvelope, envelopeFor } from '../../src/game/terrain/envelopes';
import { heightAt, heightCacheSize, slopeAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { obstaclesForChunk, type Obstacle } from '../../src/game/terrain/obstacles';
import { pickupsForChunk } from '../../src/game/gameplay/pickups';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import { blockerFixtureGrade, validateCourse } from '../../src/game/terrain/validate';
import { defaultSave, migrateSave } from '../../src/storage/schema';
import { makeCustomChallenge, parseCustomChallenges } from '../../src/game/progression/custom';
import { settleRun } from '../../src/game/gameplay/economy';
import type { BiomeId, ModeId, VehicleId } from '../../src/shared/types';

const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

function driveCourse(
  vehicleId: VehicleId,
  seed: number,
  biome: BiomeId,
  targetX: number,
  mode: ModeId = 'adventure',
): { x: number; stuck: boolean } {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = 1 / 60;
  const bodies = new Map<number, RAPIER.RigidBody>();
  const spawned = new Set<string>();
  const ferries = new Map<string, { body: RAPIER.RigidBody; obstacle: Obstacle }>();
  let elapsed = 0;
  const friction = 1.05 * BIOMES[biome].grip;
  const sync = (x: number) => {
    const center = Math.floor(x / 24);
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
  };
  const startY = heightAt(6, seed, biome, mode) + 1.35 + (VEHICLES[vehicleId].archetype === 'monster' ? 0.2 : 0);
  const vehicle = spawnVehicle(RAPIER, world, VEHICLES[vehicleId], 6, startY);
  sync(6);
  let lastX = 6;
  let stall = 0;
  let stuck = false;
  for (let i = 0; i < 60 * 50; i += 1) {
    const poseNow = readPose(vehicle);
    sync(poseNow.x);
    const surface = surfaceProfile(poseNow.x, seed, biome);
    applyDrive(vehicle, 1, 0, 1 / 60, boundedGrip(surface.grip * BIOMES[biome].grip), surface.rolling);
    vehicle.controller.updateVehicle(1 / 60, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    elapsed += 1 / 60;
    for (const ferry of ferries.values()) stepFerryBody(ferry.body, ferry.obstacle, elapsed);
    world.step();
    clampVehicleSpeed(vehicle);
    const pose = readPose(vehicle);
    if (pose.x > lastX + 0.04) {
      lastX = pose.x;
      stall = 0;
    } else {
      stall += 1;
    }
    if (pose.x >= targetX) break;
    if (stall > 120 || upYFromPose(pose) < 0.2) {
      stuck = true;
      break;
    }
  }
  const pose = readPose(vehicle);
  world.free();
  return { x: pose.x, stuck };
}

describe('v5 terrain fairness and envelopes', () => {
  it('derives tighter envelopes for the starter and rally than the monster truck', () => {
    const jeep = envelopeFor('ridge-runner', 'introductory');
    const rally = envelopeFor('rally-car', 'introductory');
    const monster = envelopeFor('monster-truck', 'adventure');
    expect(rally.maxStep).toBeLessThan(monster.maxStep);
    expect(jeep.maxGrade).toBeGreaterThan(0.5);
    expect(courseEnvelope(101, 'challenge', 'countryside').tier).toBe('introductory');
    expect(blockerFixtureGrade()).toBeGreaterThan(courseEnvelope(DEFAULT_SEED, 'adventure', 'countryside').maxGrade);
    expect(BLOCKER_FIXTURE.rise).toBeGreaterThan(VEHICLES['ridge-runner'].wheelRadius);
  });

  it('validates 100 fixed seeds per biome without unresolved mandatory issues', () => {
    const failures: string[] = [];
    for (const biome of BIOME_IDS) {
      for (let seed = 1; seed <= 100; seed += 1) {
        const result = validateCourse(seed, biome, 'adventure', 16);
        if (!result.ok) failures.push(`${biome}:${seed}:${result.issues[0]?.reason}`);
      }
    }
    expect(failures, failures.slice(0, 8).join(' | ')).toEqual([]);
  }, 20000);

  it('keeps career courses within envelope and fuel reach', () => {
    for (const challenge of CAREER_CHALLENGES) {
      const result = validateCourse(challenge.seed, challenge.biome, challenge.mode, 14);
      expect(result.ok, `${challenge.id} ${result.issues[0]?.reason ?? ''}`).toBe(true);
    }
  });

  it('guarantees fuel spacing on a long countryside sample', () => {
    const seed = courseSeed(DEFAULT_SEED, 'countryside', 'adventure');
    let last = 0;
    for (let chunk = 1; chunk < 24; chunk += 1) {
      const fuel = pickupsForChunk(chunk, seed, 'countryside', 'adventure').find((item) => item.kind === 'fuel');
      if (!fuel) continue;
      expect(fuel.x - last).toBeLessThan(168);
      expect(Math.abs(slopeAt(fuel.x, seed, 0.4, 'countryside', 'adventure'))).toBeLessThanOrEqual(0.72);
      last = fuel.x;
    }
    expect(last).toBeGreaterThan(80);
  });

  it('bounds the height cache across many seeds', () => {
    for (let seed = 1; seed <= 20; seed += 1) heightAt(80, seed, 'countryside', 'adventure');
    expect(heightCacheSize()).toBeLessThanOrEqual(8);
  });
});

describe('v5 stratified traversal', () => {
  it('lets the stock jeep finish every career seed to the authored distance', async () => {
    await RAPIER.init();
    for (const challenge of CAREER_CHALLENGES) {
      const target = Math.min(challenge.finishDistance ?? challenge.target, 200);
      const result = driveCourse('ridge-runner', challenge.seed, challenge.biome, target, challenge.mode);
      expect(result.stuck, `${challenge.id} x=${result.x.toFixed(1)}`).toBe(false);
      expect(result.x, challenge.id).toBeGreaterThan(target - 1);
    }
  });

  it('lets the stock jeep and rally traverse representative biome seeds', async () => {
    await RAPIER.init();
    for (const biome of BIOME_IDS) {
      const jeep = driveCourse('ridge-runner', 17, biome, 160);
      expect(jeep.stuck, `jeep ${biome} x=${jeep.x.toFixed(1)}`).toBe(false);
      expect(jeep.x).toBeGreaterThan(160);
    }
    const rally = driveCourse('rally-car', courseSeed(DEFAULT_SEED, 'countryside', 'adventure'), 'countryside', 150);
    expect(rally.stuck, `rally x=${rally.x.toFixed(1)}`).toBe(false);
    expect(rally.x).toBeGreaterThan(150);
  });
});

describe('v5 economy and save compatibility', () => {
  it('keeps version 4 progress when validating a current save', () => {
    const save = migrateSave({
      ...defaultSave(),
      version: 4,
      currency: 77,
      career: { completed: ['intro-ridge'], medals: { 'intro-ridge': 'gold' }, best: {}, claimed: ['intro-ridge'] },
    });
    expect(save.currency).toBe(77);
    expect(save.version).toBe(10);
    expect(save.career.completed).toContain('intro-ridge');
    expect(save.customChallenges).toEqual([]);
  });

  it('accepts a validated local challenge and rejects an oversized import list', () => {
    const made = makeCustomChallenge('countryside', 'challenge', 42);
    expect(made?.seed).toBe(42);
    const parsed = parseCustomChallenges([
      made,
      { biome: 'moon', mode: 'challenge', seed: 1 },
      ...Array.from({ length: 12 }, (_, i) => makeCustomChallenge('countryside', 'adventure', 50 + i)),
    ]);
    expect(parsed.length).toBeLessThanOrEqual(8);
    expect(parsed.every((item) => item.biome === 'countryside')).toBe(true);
  });

  it('does not settle the same run twice', () => {
    const once = settleRun(defaultSave(), 'run-a', 20, 120, {
      biome: 'countryside',
      mode: 'adventure',
      vehicleId: 'ridge-runner',
      medal: 'none',
      finished: false,
      fuelLeft: 40,
      challengeId: null,
      practice: false,
      rotationDate: null,
      weeklyKey: null,
      stuntChains: 0,
      cleanLandings: 0,
      flips: 0,
    });
    const twice = settleRun(once, 'run-a', 20, 120);
    expect(twice.currency).toBe(once.currency);
  });
});
