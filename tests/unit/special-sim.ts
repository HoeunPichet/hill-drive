import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, VEHICLES } from '../../src/shared/config';
import { damp } from '../../src/shared/math';
import type { RunEndReason, VehicleId } from '../../src/shared/types';
import {
  applyDrive, clampVehicleSpeed, constrainPlanar, groundedCount, isFlying, isGrounded, isResting, pitchFromPose, reacquireWheelContact, readPose, resetVehicle,
  settleTouchdown, spawnVehicle, travelSpeed, upYFromPose, wheelspin,
} from '../../src/game/physics/vehicle';
import { spawnObstacleBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { heightAt, slopeAt } from '../../src/game/terrain/height';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { obstacleIsFair } from '../../src/game/terrain/obstacles';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import { weatherAt } from '../../src/game/terrain/weather';
import { courseObstacles } from '../../src/game/joy/director';
import { applyPickupRewards, clearAirState, createRun, updateRaceRunProgress } from '../../src/game/gameplay/run';
import { collectNearby, pickupsForChunk, type Pickup } from '../../src/game/gameplay/pickups';
import { beginRevival, completeRevival, createRevivalState, detectRevivalReason, safeRespawnX, safeRespawnY, tickRevival } from '../../src/game/race/revival';
import { createPowers } from '../../src/game/specials/powerups';
import { followPedal, type SoloEvent, type SoloRules } from '../../src/game/specials/solo';
import type { SpecialHud } from '../../src/game/specials/types';

const DT = 1 / 60;

export interface SpecialView {
  x: number;
  y: number;
  speed: number;
  pitch: number;
  turning: number;
  vy: number;
  grounded: boolean;
  airTime: number;
  slip: number;
  fuel: number;
  gravity: number;
  slope: (x: number) => number;
  height: (x: number) => number;
  hud: SpecialHud;
  time: number;
}

export type SpecialDriver = (view: SpecialView) => { throttle: number; brake: number };

/** A special solo run without a browser, in the order Game.stepSolo() uses. */
export function driveSpecial(rules: SoloRules, options: { vehicle: VehicleId; driver: SpecialDriver; maxSeconds?: number; onEvent?: (event: SoloEvent, view: SpecialView) => void }) {
  const { seed, biome, mode } = rules;
  const tuning = VEHICLES[options.vehicle];
  const gravity = rules.gravity ?? -18;
  const world = new RAPIER.World({ x: 0, y: gravity, z: 0 });
  world.timestep = DT;
  const ground = (x: number) => heightAt(x, seed, biome, mode);
  for (const ramp of rules.ramps) spawnObstacleBody(RAPIER, world, ramp);
  const chunks = new Map<number, RAPIER.RigidBody[]>();
  const pickups: Pickup[] = [];
  const sync = (x: number) => {
    const center = Math.floor(x / CHUNK_LENGTH);
    for (let i = Math.max(0, center - 1); i <= center + 3; i += 1) {
      if (chunks.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, biome, mode);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05 * BIOMES[biome].grip), body);
      const own = [body];
      if (rules.obstacles) {
        for (const obstacle of courseObstacles(i, seed, biome, mode, rules.ramps)) {
          if (obstacle.solid && obstacle.kind !== 'jump' && obstacleIsFair(obstacle, seed, biome, mode)) own.push(spawnObstacleBody(RAPIER, world, obstacle));
        }
      }
      chunks.set(i, own);
      if (rules.pickups && !pickups.some((item) => item.id.endsWith(`-${i}`) || item.id.startsWith(`c-${i}-`))) pickups.push(...pickupsForChunk(i, seed, biome, mode));
    }
    for (const [i, own] of chunks) {
      if (Math.abs(i - center) <= 4) continue;
      for (const body of own) world.removeRigidBody(body);
      chunks.delete(i);
    }
  };
  sync(6);
  const bike = tuning.wheelCount === 2;
  const vehicle = spawnVehicle(RAPIER, world, tuning, 6, ground(6) + 1.35 + (tuning.archetype === 'monster' ? 0.2 : bike ? 0.18 : 0));
  const run = createRun('special-sim', seed, tuning.fuelCapacity * rules.fuel, biome, mode, rules.finish);
  const powers = createPowers(rules.powerUps);
  const revival = createRevivalState();
  let throttle = 0;
  let brake = 0;
  let reason: RunEndReason | 'timeout' = 'timeout';
  const limit = (options.maxSeconds ?? 300) * 60;
  for (let step = 0; step < limit; step += 1) {
    if (tickRevival(revival, DT)) {
      const x = safeRespawnX(run.distance, seed, biome, mode);
      resetVehicle(vehicle, x, safeRespawnY(x, seed, biome, mode, tuning.archetype === 'monster', bike));
      constrainPlanar(vehicle);
      completeRevival(revival);
      clearAirState(run);
    }
    const pose = readPose(vehicle);
    sync(pose.x);
    const view: SpecialView = {
      x: pose.x, y: pose.y, speed: travelSpeed(vehicle), pitch: pitchFromPose(pose), turning: vehicle.body.angvel().z, vy: vehicle.body.linvel().y,
      grounded: isGrounded(vehicle), airTime: vehicle.airTime, slip: wheelspin(vehicle), fuel: run.fuel.fuel / run.fuel.capacity, gravity: -gravity,
      slope: (x) => slopeAt(x, seed, 0.5, biome, mode), height: ground, hud: rules.hud(run.distance, run.elapsed), time: run.elapsed,
    };
    const input = revival.active ? { throttle: 0, brake: 0 } : options.driver(view);
    throttle = followPedal(throttle, input.throttle, 15, DT, rules.pedal);
    brake = damp(brake, input.brake, 18, DT);
    const surface = surfaceProfile(pose.x, seed, biome);
    const weather = weatherAt(pose.x, seed, biome, null);
    applyDrive(vehicle, throttle, brake, DT, boundedGrip(surface.grip * BIOMES[biome].grip * weather.gripMul), surface.rolling * weather.rollingMul, { ...rules.drive, fuelled: run.fuel.fuel > 0 });
    vehicle.controller.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    const touchdown = settleTouchdown(vehicle);
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle, tuning.maxSpeed * rules.drive.top + 3.2);
    reacquireWheelContact(vehicle, ground(readPose(vehicle).x));
    const next = readPose(vehicle);
    const speed = travelSpeed(vehicle);
    const grounded = isGrounded(vehicle);
    const got = collectNearby(pickups, next.x, next.y, run.collectedIds);
    applyPickupRewards(run, got.coins, got.fuel);
    updateRaceRunProgress(run, next.x, pitchFromPose(next), upYFromPose(next), speed, grounded, throttle, DT, rules.burnsFuel ? tuning.fuelBurnRate : 0, groundedCount(vehicle), vehicle.body.linvel().y, true, bike ? 1 : 2, { flying: isFlying(vehicle) && !revival.active, touchdown }, wheelspin(vehicle));
    let wreck = false;
    if (!revival.active) {
      const why = detectRevivalReason({
        x: next.x, y: next.y, z: next.z, upY: upYFromPose(next), speed, grounded, resting: isResting(vehicle), throttle, brake, fuelEmpty: false,
        progress: next.x - 6, dt: DT, seed, biome, mode, state: revival,
      });
      if (why) {
        beginRevival(revival, why);
        wreck = true;
      }
    }
    const event = rules.step({
      dt: DT, x: next.x, y: next.y, pitch: pitchFromPose(next), upY: upYFromPose(next), speed, distance: run.distance, elapsed: run.elapsed, grounded,
      flying: isFlying(vehicle) && !revival.active, impact: touchdown?.impact ?? null, perfect: touchdown?.perfect ?? false, wreck, reviving: revival.active,
    });
    options.onEvent?.(event, view);
    if (event.end) reason = event.end;
    else if (rules.finish != null && run.distance >= rules.finish) reason = 'finish';
    else if (rules.burnsFuel && run.fuel.fuel <= 0 && Math.abs(speed) < 0.4 && grounded) reason = 'fuel';
    if (reason !== 'timeout') break;
  }
  world.free();
  return { reason, distance: run.distance, time: run.elapsed, coins: run.coins, powers, revivals: revival.count, fuel: run.fuel.fuel / run.fuel.capacity, hud: rules.hud(run.distance, run.elapsed) };
}

/** Lands along the slope, eases off a spinning wheel, and slows for crests that bend more than `crest` allows. */
export function levelDriver(options: { gas?: number; crest?: number; smooth?: boolean; saver?: boolean } = {}): SpecialDriver {
  const gas = options.gas ?? 1;
  const crest = options.crest ?? 99;
  let pedal = 0;
  return (view) => {
    if (!view.grounded && view.airTime > 0.05) {
      const drop = Math.max(0, view.y - view.height(view.x) - 0.8);
      const fall = (view.vy + Math.sqrt(Math.max(0, view.vy * view.vy + 2 * view.gravity * drop))) / view.gravity;
      const error = Math.atan(view.slope(view.x + view.speed * Math.min(1.5, Math.max(0, fall)))) - view.pitch - view.turning * Math.min(0.35, fall);
      if (error > 0.08) return { throttle: 1, brake: 0 };
      if (error < -0.08 && fall > 0.14) return { throttle: 0, brake: 1 };
      return { throttle: 0, brake: 0 };
    }
    let limit = Infinity;
    for (let d = 2; d <= 26; d += 1.5) {
      const bend = (view.slope(view.x + d - 2) - view.slope(view.x + d + 2)) / 4;
      if (bend > 0.01) limit = Math.min(limit, Math.sqrt((view.gravity * crest) / bend + 16 * Math.max(0, d - 2)));
    }
    const want = view.speed > limit + 1.5 ? -1 : view.speed > limit ? 0 : view.slip > 0.3 ? gas * 0.6 : gas;
    if (options.saver && want > 0) {
      const slope = view.slope(view.x);
      const downhill = slope < -0.05 && view.speed > 6;
      return { throttle: downhill ? 0 : slope > 0.06 ? 0.85 : 0.6, brake: 0 };
    }
    pedal = options.smooth ? damp(pedal, want, 2.2, DT) : want;
    return { throttle: Math.max(0, pedal), brake: Math.max(0, -pedal) };
  };
}

/** Holds Gas in the air until the spin is nearly done, then levels out. */
export function flipDriver(rules: SoloRules): SpecialDriver {
  const level = levelDriver();
  let spin = 0;
  let last = 0;
  let flip = false;
  let count = 0;
  return (view) => {
    const turn = Math.atan2(Math.sin(view.pitch - last), Math.cos(view.pitch - last));
    last = view.pitch;
    const ramp = rules.ramps.some((item) => Math.abs(view.x - item.x) < 14);
    if (view.grounded) {
      if (spin !== 0) count += 1;
      spin = 0;
      flip = false;
      return level(view);
    }
    if (view.airTime < 0.1 && ramp && view.speed > 11) flip = true;
    spin += turn;
    if (!flip) return level(view);
    const back = count % 2 === 0;
    const left = Math.PI * 2 - Math.abs(spin) - Math.abs(view.turning) * 0.28;
    if (left > 0) return back ? { throttle: 1, brake: 0 } : { throttle: 0, brake: 1 };
    return level(view);
  };
}
