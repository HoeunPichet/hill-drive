import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, VEHICLES } from '../../src/shared/config';
import type { BiomeId, RaceDifficulty, VehicleId } from '../../src/shared/types';
import {
  applyDrive, clampVehicleSpeed, groundedCount, isFlying, isGrounded, isResting, pitchFromPose, readPose, reacquireWheelContact, resetVehicle,
  settleTouchdown, spawnVehicle, travelSpeed, upYFromPose, wheelspin,
} from '../../src/game/physics/vehicle';
import { DRAFT_ENGINE, DRAFT_TOP, type Entangled, type Hit } from '../../src/game/physics/contact';
import { contactStep, createSteered, freeLine, steerStep, vergeAt, type Steered } from '../../src/game/physics/steered';
import { resetLateral } from '../../src/game/physics/steering';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { bouldersBetween, placeAcross } from '../../src/game/terrain/corridor';
import { BIOMES } from '../../src/game/terrain/biomes';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import { heightAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { obstacleIsFair } from '../../src/game/terrain/obstacles';
import { courseObstacles, encountersForCourse, jumpsFromEncounters } from '../../src/game/joy/director';
import { applyPersonality } from '../../src/game/race/rivals';
import { BOT_PROFILES, createBotMemory, decideBot, decideBotRush, observeLanding, observeTerrain, pacedProfile, racePace } from '../../src/game/race/bots';
import { BOT_ROSTER, RACE_PLAYER_LANE_Z } from '../../src/game/race/config';
import { createLineMemory, lineStyle, steerRival } from '../../src/game/race/lines';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, safeRespawnY, tickRevival } from '../../src/game/race/revival';
import { awardRushGoal, createRush, rushAirScale, rushEngineScale, rushSpeedCap, rushTopScale, updateRush } from '../../src/game/gameplay/rush';
import { createRun, noteAirVelocity, updateRaceRunProgress } from '../../src/game/gameplay/run';
import { createGoalTracker, ENCOUNTER_RUSH, goalPace, stepGoals } from '../../src/game/joy/goals';

const DT = 1 / 60;

/** gas: full throttle, hands off the wheel, no Rush. steer: full throttle and a good line. skilled: a good line, pedals, and Rush like a hard rival. */
export type PlayerStyle = 'gas' | 'steer' | 'skilled';

export interface FieldResult {
  finished: boolean;
  time: number;
  place: number;
  revivals: number[];
  hits: Hit[];
  spins: number;
  /** Place changes of the player, both ways. */
  changes: number;
  /** Metres between the first and the last racer when the player finished. */
  spread: number;
  /** Longest time two racers stayed in contact, in seconds. */
  longestTouch: number;
  offRoadShare: number;
  trace: string;
}

/** A whole steered race with the modules the game uses. */
export function raceField(options: {
  seed: number;
  biome: BiomeId;
  vehicle: VehicleId;
  difficulty: RaceDifficulty;
  player: PlayerStyle;
  distance?: number;
  collide?: boolean;
  stones?: boolean;
}): FieldResult {
  const { seed, biome, difficulty, player } = options;
  const distance = options.distance ?? 1000;
  const tuning = VEHICLES[options.vehicle];
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = DT;
  const ground = (x: number) => heightAt(x, seed, biome, 'race');
  const place = { seed, biome, ground };
  const encounters = encountersForCourse(seed, biome, 'race', { distance });
  const jumps = jumpsFromEncounters(encounters, seed, 'race').map((jump) => placeAcross(jump, seed, biome));
  for (const jump of jumps) spawnObstacleBody(RAPIER, world, jump);
  const ferries: { body: RAPIER.RigidBody; obstacle: (typeof jumps)[number] }[] = [];
  const solid = [...jumps];
  for (let index = 0; index <= Math.ceil((distance + 6) / CHUNK_LENGTH); index += 1) {
    for (const raw of courseObstacles(index, seed, biome, 'race', jumps)) {
      if (!raw.solid || raw.kind === 'jump' || !obstacleIsFair(raw, seed, biome, 'race')) continue;
      const obstacle = placeAcross(raw, seed, biome);
      solid.push(obstacle);
      const body = spawnObstacleBody(RAPIER, world, obstacle);
      if (obstacle.kind === 'ferry') ferries.push({ body, obstacle });
    }
  }
  const blocked = (x: number) => Math.abs(x - distance - 6) < 16 || jumps.some((j) => x > j.x - j.hx - 12 && x < j.x + j.hx + 22) || solid.some((o) => Math.abs(o.x - x) < o.hx + 8);
  const stones = options.stones === false ? [] : bouldersBetween(60, distance, seed, biome, ground, blocked);
  const lineJumps = solid.filter((o) => o.kind === 'jump' || o.kind === 'ramp').map((o) => ({ startX: o.x - o.hx, z: o.z, hz: o.hz }));

  const roster = [{ id: 'player', laneZ: RACE_PLAYER_LANE_Z as number, personality: 'consistent' as const }, ...BOT_ROSTER];
  const racers = roster.map((item, index) => {
    const vehicle = spawnVehicle(RAPIER, world, tuning, 6, ground(6) + 1.35, item.laneZ, true);
    const own = index === 0;
    return {
      id: item.id, own, index, vehicle, personality: item.personality, steered: createSteered(item.id, vehicle, tuning, item.laneZ),
      profile: own ? BOT_PROFILES.hard : applyPersonality(BOT_PROFILES[difficulty], item.personality),
      style: own ? lineStyle('hard', 'consistent') : lineStyle(difficulty, item.personality),
      line: createLineMemory(item.laneZ), memory: createBotMemory(), revival: createRevivalState(), rush: createRush(true), goals: createGoalTracker(),
      run: createRun(item.id, seed, 9999, biome, 'race', distance), readyFor: 0, flying: 0, progress: 0, throttle: 0, brake: 0, steer: 0, wantsRush: false, time: null as number | null,
    };
  });
  const bodies = new Map<number, RAPIER.RigidBody>();
  const sync = () => {
    const xs = racers.map((racer) => racer.steered.racer.x);
    const lo = Math.max(0, Math.floor(Math.min(...xs) / CHUNK_LENGTH) - 1);
    const hi = Math.floor(Math.max(...xs) / CHUNK_LENGTH) + 2;
    for (let i = lo; i <= hi; i += 1) {
      if (bodies.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, biome, 'race', null, true);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05 * BIOMES[biome].grip), body);
      bodies.set(i, body);
    }
    for (const [i, body] of bodies) if (i < lo) { world.removeRigidBody(body); bodies.delete(i); }
  };
  const tangled: Entangled = new Map();
  const hits: Hit[] = [];
  const respawn = (racer: (typeof racers)[number]) => {
    let x = safeRespawnX(racer.progress, seed, biome, 'race');
    const jump = jumps.find((item) => Math.abs(x - item.x) < item.hx + 2.2);
    if (jump) x = jump.x - jump.hx - 9;
    const { racer: body } = racer.steered;
    const z = freeLine(x, body.lateral.z, body.handling.halfWidth, racers.filter((item) => item !== racer).map((item) => item.steered.racer), stones, place);
    resetLateral(body.lateral, z, 1.4);
    resetVehicle(racer.vehicle, x, safeRespawnY(x, seed, biome, 'race', tuning.archetype === 'monster', tuning.wheelCount === 2), z);
    completeRevival(racer.revival);
  };
  let changes = 0;
  let lastPlace = 0;
  let spins = 0;
  let touching = 0;
  let longestTouch = 0;
  let verge = 0;
  let step = 0;
  const me = racers[0]!;
  const trace: string[] = [];
  for (; step < 60 * 170 && me.time == null; step += 1) {
    const time = step * DT;
    sync();
    for (const racer of racers) {
      const { vehicle, steered } = racer;
      const side = steered.racer.lateral;
      if (tickRevival(racer.revival, DT)) respawn(racer);
      if (racer.revival.active || racer.time != null) side.guard = Math.max(side.guard, 0.1);
      const pose = readPose(vehicle);
      const grounded = isGrounded(vehicle);
      const terrain = observeTerrain(pose.x, racer.profile.lookAhead, ground);
      const pace = racer.own ? 0 : racePace(racer.progress - me.progress);
      racer.throttle = racer.brake = racer.steer = 0;
      racer.wantsRush = false;
      if (!racer.revival.active && racer.time == null) {
        const pedals = decideBot(racer.own ? racer.profile : pacedProfile(racer.profile, difficulty, pace), {
          x: pose.x, speed: travelSpeed(vehicle), pitch: pitchFromPose(pose), grounded, upY: upYFromPose(pose), fuelRatio: 1, slip: wheelspin(vehicle),
          ...observeLanding(pose, vehicle.body.linvel(), vehicle.body.angvel().z, ground), ...terrain,
        }, racer.memory, DT, seed, racer.index, time);
        const way = steerRival(racer.style, racer.line, {
          self: steered.racer, others: racers.filter((item) => item !== racer && item.steered.racer.lateral.guard <= 0).map((item) => item.steered.racer),
          stones: stones.filter((stone) => Math.abs(stone.x - pose.x) < 60), jumps: lineJumps.filter((jump) => Math.abs(jump.startX - pose.x) < 60), seed, biome, time, botIndex: racer.index,
        }, DT);
        const gas = racer.own && player !== 'skilled';
        racer.throttle = gas ? 1 : pedals.throttle * (1 - way.ease * 0.7);
        racer.brake = gas ? 0 : pedals.brake;
        racer.steer = racer.own && player === 'gas' ? 0 : way.steer;
        racer.wantsRush = racer.own && player !== 'skilled' ? player === 'steer' && racer.readyFor > 0.5 && grounded
          : decideBotRush(racer.personality, racer.own ? 'hard' : difficulty, racer.readyFor, { grounded, ...terrain }, undefined);
      }
      const surface = surfaceProfile(pose.x, seed, biome);
      const edge = vergeAt(steered, place);
      const grip = boundedGrip(surface.grip * BIOMES[biome].grip) * edge.grip;
      if (racer.revival.active) {
        vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      } else {
        applyDrive(vehicle, side.spin > 0 ? 0 : racer.throttle, racer.brake, DT, grip * (1 - side.slide * 0.3), surface.rolling * edge.rolling, {
          engine: rushEngineScale(racer.rush) * (1 + steered.draft * DRAFT_ENGINE), top: rushTopScale(racer.rush) * (1 + steered.draft * DRAFT_TOP), air: rushAirScale(racer.rush),
        });
        steerStep(steered, racer.steer, { place, grip, assist: 1, rate: 9 }, DT);
      }
    }
    for (const ferry of ferries) stepFerryBody(ferry.body, ferry.obstacle, time);
    for (const racer of racers) racer.vehicle.controller.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    const touchdowns = racers.map((racer) => settleTouchdown(racer.vehicle));
    const field: Steered[] = racers.map((racer) => racer.steered);
    const now = contactStep(field, { place, stones, jumps, collide: options.collide !== false }, tangled, DT);
    hits.push(...now);
    touching = tangled.size > 0 ? touching + DT : 0;
    longestTouch = Math.max(longestTouch, touching);
    for (const hit of now) {
      spins += hit.spun.length;
      for (const id of hit.rolled) beginRevival(racers.find((racer) => racer.id === id)!.revival, 'rollover');
      trace.push(`${time.toFixed(1)}s ${Math.round(me.progress)}m ${hit.kind} ${hit.a}-${hit.b} ${hit.speed.toFixed(1)}${hit.spun.length ? ` spun ${hit.spun}` : ''}${hit.rolled.length ? ` rolled ${hit.rolled}` : ''}`);
    }
    for (const racer of racers) {
      const { vehicle, run } = racer;
      clampVehicleSpeed(vehicle, rushSpeedCap(tuning.maxSpeed * (1 + racer.steered.draft * DRAFT_TOP) + 3.2, racer.rush));
      reacquireWheelContact(vehicle, ground(readPose(vehicle).x));
      const pose = readPose(vehicle);
      const speed = travelSpeed(vehicle);
      const grounded = isGrounded(vehicle);
      const vy = vehicle.body.linvel().y;
      noteAirVelocity(run, vy);
      const landedAirTime = grounded ? racer.flying : 0;
      racer.flying = grounded ? 0 : racer.flying + DT;
      updateRaceRunProgress(run, pose.x, pitchFromPose(pose), upYFromPose(pose), speed, grounded, racer.throttle, DT, 0, groundedCount(vehicle), vy, true, tuning.wheelCount === 2 ? 1 : 2, { flying: isFlying(vehicle) && !racer.revival.active, touchdown: touchdowns[racer.index]! }, wheelspin(vehicle));
      racer.progress = Math.max(racer.progress, pose.x - 6);
      if (racer.time == null && racer.progress >= distance) racer.time = time;
      if (racer.revival.active) continue;
      racer.readyFor = racer.rush.ready ? racer.readyFor + DT : 0;
      updateRush(racer.rush, { dt: DT, distance: run.distance, speed, grounded, throttle: racer.throttle, cleanLandings: run.cleanLandings, flips: run.flips, landedAirTime, activate: racer.wantsRush, paused: false });
      if (stepGoals(racer.goals, encounters, { dt: DT, x: pose.x, speed, maxSpeed: goalPace(tuning), throttle: racer.throttle, cleanLandings: run.cleanLandings, slip: wheelspin(vehicle) })?.cleared) awardRushGoal(racer.rush, ENCOUNTER_RUSH);
      const reason = detectRevivalReason({
        x: pose.x, y: pose.y, z: pose.z, upY: upYFromPose(pose), speed, grounded, resting: isResting(vehicle), throttle: racer.throttle, brake: racer.brake,
        fuelEmpty: false, progress: racer.progress, dt: DT, seed, biome, mode: 'race', state: racer.revival,
      });
      if (reason && racer.time == null) {
        beginRevival(racer.revival, reason);
        trace.push(`${time.toFixed(1)}s ${racer.id} ${reason} at ${Math.round(pose.x)}`);
      }
    }
    if (vergeAt(me.steered, place).grip < 0.95) verge += 1;
    const standing = 1 + racers.filter((racer) => racer !== me && (racer.time != null || racer.progress > me.progress)).length;
    if (lastPlace && standing !== lastPlace && me.progress > 40) changes += 1;
    lastPlace = standing;
  }
  const progress = racers.map((racer) => racer.progress);
  world.free();
  return {
    finished: me.time != null, time: step * DT, place: lastPlace, revivals: racers.map((racer) => racer.revival.count), hits, spins, changes,
    spread: Math.max(...progress) - Math.min(...progress), longestTouch, offRoadShare: verge / step, trace: trace.join('\n'),
  };
}
