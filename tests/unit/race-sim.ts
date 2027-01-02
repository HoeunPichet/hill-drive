import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, VEHICLES } from '../../src/shared/config';
import type { BiomeId, VehicleId, VehicleTuning } from '../../src/shared/types';
import {
  applyDrive,
  clampVehicleSpeed,
  constrainPlanar,
  groundedCount,
  isFlying,
  isGrounded,
  isResting,
  settleTouchdown,
  travelSpeed,
  wheelspin,
  pitchFromPose,
  readPose,
  resetVehicle,
  spawnVehicle,
  upYFromPose,
} from '../../src/game/physics/vehicle';
import { BIOMES } from '../../src/game/terrain/biomes';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { createBotMemory, decideBot, observeLanding, observeTerrain, type BotObservation, type BotProfile } from '../../src/game/race/bots';
import { rushAirScale, rushEngineScale, rushSpeedCap, rushTopScale, createRush, updateRush, awardRushGoal } from '../../src/game/gameplay/rush';
import { clearAirState, createRun, updateRaceRunProgress, noteAirVelocity } from '../../src/game/gameplay/run';
import { obstacleIsFair, type Obstacle } from '../../src/game/terrain/obstacles';
import { courseObstacles, encountersForCourse, jumpsFromEncounters } from '../../src/game/joy/director';
import { createGoalTracker, goalPace, stepGoals, ENCOUNTER_RUSH, type GoalOutcome } from '../../src/game/joy/goals';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, safeRespawnY, tickRevival } from '../../src/game/race/revival';

const DT = 1 / 60;

export type Driver = (view: BotObservation, step: number) => { throttle: number; brake: number };

/** What a new player does: hold the throttle from start to finish. */
export const holdThrottle: Driver = () => ({ throttle: 1, brake: 0 });

export function botDriver(profile: BotProfile, seed: number, botIndex: number): Driver {
  const memory = createBotMemory();
  return (view, step) => decideBot(profile, view, memory, DT, seed, botIndex, step * DT);
}

/** One racer alone on a race course with the race revival rules. Obstacles are left out unless asked for. */
export function driveCourse(options: {
  seed: number;
  biome: BiomeId;
  vehicle: VehicleId;
  distance: number;
  lookAhead: number;
  driver: Driver;
  /** Upgraded tuning. Stock without it. */
  tuning?: VehicleTuning;
  /** Full race rules: the course jumps, encounter goals, and a Rush meter pressed when this returns true. */
  rush?: (view: BotObservation, readySeconds: number) => boolean;
  /** Put the logs, rocks, ramps, and moving ferries of the course on the road. */
  obstacles?: boolean;
  gravity?: number;
  /** Charge of the Rush meter at the start. */
  startRush?: number;
  /** Goals of a boss duel. */
  strict?: boolean;
  /** Called after each step, for tests that follow one place on the course. */
  onStep?: (x: number, speed: number, time: number) => void;
}): { time: number; finished: boolean; revivals: number; rushes: number; goals: GoalOutcome[]; landings: number } {
  const { seed, biome, distance, lookAhead, driver } = options;
  const tuning = options.tuning ?? VEHICLES[options.vehicle];
  const world = new RAPIER.World({ x: 0, y: options.gravity ?? -18, z: 0 });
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
  const encounters = options.rush ? encountersForCourse(seed, biome, 'race', { distance, strict: options.strict }) : [];
  for (const jump of jumpsFromEncounters(encounters, seed, 'race')) spawnObstacleBody(RAPIER, world, jump);
  const ferries: { body: RAPIER.RigidBody; obstacle: Obstacle }[] = [];
  if (options.obstacles) {
    const jumps = jumpsFromEncounters(encounters, seed, 'race');
    for (let index = 0; index <= Math.ceil((distance + 6) / CHUNK_LENGTH); index += 1) {
      for (const obstacle of courseObstacles(index, seed, biome, 'race', jumps)) {
        if (!obstacle.solid || obstacle.kind === 'jump' || !obstacleIsFair(obstacle, seed, biome, 'race')) continue;
        const body = spawnObstacleBody(RAPIER, world, obstacle);
        if (obstacle.kind === 'ferry') ferries.push({ body, obstacle });
      }
    }
  }
  const tracker = createGoalTracker();
  const goals: GoalOutcome[] = [];
  const meter = createRush(Boolean(options.rush), options.startRush);
  const run = createRun('sim', seed, 9999, biome, 'race', distance);
  let readySeconds = 0;
  let flying = 0;
  const ground = (x: number) => heightAt(x, seed, biome, 'race');
  sync(6);
  const vehicle = spawnVehicle(RAPIER, world, tuning, 6, ground(6) + 1.35);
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
      resetVehicle(vehicle, x, safeRespawnY(x, seed, biome, 'race', false, tuning.vehicleClass === 'bike'));
      constrainPlanar(vehicle);
      completeRevival(revival);
      clearAirState(run);
    }
    const view: BotObservation = {
            x: pose.x,
            speed: travelSpeed(vehicle),
            pitch: pitchFromPose(pose),
            grounded: isGrounded(vehicle),
            upY: upYFromPose(pose),
            fuelRatio: 1,
            slip: wheelspin(vehicle),
            ...observeLanding(pose, vehicle.body.linvel(), vehicle.body.angvel().z, ground),
            ...observeTerrain(pose.x, lookAhead, ground),
    };
    input = revival.active ? { throttle: 0, brake: 0 } : driver(view, step);
    const surface = surfaceProfile(pose.x, seed, biome);
    const grip = boundedGrip(surface.grip * BIOMES[biome].grip);
    applyDrive(vehicle, input.throttle, input.brake, DT, grip, surface.rolling, { engine: rushEngineScale(meter), top: rushTopScale(meter), air: rushAirScale(meter) });
    for (const ferry of ferries) stepFerryBody(ferry.body, ferry.obstacle, step * DT);
    vehicle.controller.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    const touchdown = settleTouchdown(vehicle);
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle, rushSpeedCap(tuning.maxSpeed + 3.2, meter));
    const next = readPose(vehicle);
    if (options.rush) {
      const speed = travelSpeed(vehicle);
      const vy = vehicle.body.linvel().y;
      noteAirVelocity(run, vy);
      const grounded = isGrounded(vehicle);
      const landedAirTime = grounded ? flying : 0;
      flying = grounded ? 0 : flying + DT;
      updateRaceRunProgress(run, next.x, pitchFromPose(next), upYFromPose(next), speed, grounded, input.throttle, DT, 0, groundedCount(vehicle), vy, true, tuning.wheelCount === 2 ? 1 : 2, { flying: isFlying(vehicle) && !revival.active, touchdown }, wheelspin(vehicle));
      readySeconds = meter.ready ? readySeconds + DT : 0;
      updateRush(meter, {
        dt: DT, distance: run.distance, speed, grounded, throttle: input.throttle, cleanLandings: run.cleanLandings, flips: run.flips,
        landedAirTime, activate: !revival.active && meter.ready && options.rush(view, readySeconds), paused: false,
      });
      const outcome = stepGoals(tracker, encounters, {
        dt: DT, x: next.x, speed, maxSpeed: goalPace(tuning), throttle: input.throttle, cleanLandings: run.cleanLandings, slip: wheelspin(vehicle),
      });
      if (outcome) {
        goals.push(outcome);
        if (outcome.cleared) awardRushGoal(meter, ENCOUNTER_RUSH);
      }
    }
    maxX = Math.max(maxX, next.x);
    options.onStep?.(next.x, travelSpeed(vehicle), step * DT);
    if (revival.active) continue;
    const reason = detectRevivalReason({
      x: next.x, y: next.y, z: next.z, upY: upYFromPose(next), speed: travelSpeed(vehicle), grounded: isGrounded(vehicle), resting: isResting(vehicle),
      throttle: input.throttle, brake: input.brake, fuelEmpty: false, progress: maxX - 6, dt: DT, seed, biome, mode: 'race', state: revival,
    });
    if (reason) beginRevival(revival, reason);
  }
  world.free();
  return { time: step * DT, finished: maxX >= distance + 6, revivals: revival.count, rushes: meter.activations, goals, landings: run.cleanLandings };
}
