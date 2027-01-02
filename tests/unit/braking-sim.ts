import RAPIER from '@dimforge/rapier3d-compat';
import type { VehicleTuning } from '../../src/shared/types';
import { damp } from '../../src/shared/math';
import {
  applyDrive,
  clampVehicleSpeed,
  constrainPlanar,
  isGrounded,
  pitchFromPose,
  readPose,
  spawnVehicle,
  upYFromPose,
  wheelLayout,
} from '../../src/game/physics/vehicle';

const DT = 1 / 60;
const LENGTH = 260;

export interface BrakeResult {
  entrySpeed: number;
  stopSeconds: number;
  stopDistance: number;
  deceleration: number;
  /** Largest nose-down and nose-up angle against the slope, in radians. */
  noseDown: number;
  noseUp: number;
  rolled: boolean;
  stopped: boolean;
  /** How far the lowest point of a wheel went below the road, in metres. */
  wheelSink: number;
  chassisHit: boolean;
}

/**
 * One vehicle on a straight slope. It reaches a speed, then the driver holds the brake until it stops.
 * The pedal is damped the way Game.stepPhysics() damps it. A positive grade is uphill.
 */
export function brakeTest(
  tuning: VehicleTuning,
  options: { grade: number; speed: number; grip: number; rolling?: number; coast?: boolean },
): BrakeResult {
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  world.timestep = DT;
  const angle = Math.atan(options.grade);
  const road = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const slab = RAPIER.ColliderDesc.cuboid(LENGTH, 1, 6)
    .setTranslation(Math.sin(angle), -Math.cos(angle), 0)
    .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) })
    .setFriction(1.05 * options.grip);
  world.createCollider(slab, road);
  const startX = options.grade < 0 ? -60 : -60;
  const ground = (x: number) => x * options.grade;
  const vehicle = spawnVehicle(RAPIER, world, tuning, startX, ground(startX) + 1.25 + (tuning.archetype === 'monster' ? 0.2 : 0));
  vehicle.body.setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) }, true);
  const layout = wheelLayout(tuning);
  let throttle = 0;
  let brake = 0;
  const step = (gas: number, pedal: number) => {
    throttle = damp(throttle, gas, 15, DT);
    brake = damp(brake, pedal, 18, DT);
    applyDrive(vehicle, throttle, brake, DT, options.grip, options.rolling ?? 1);
    vehicle.controller.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle);
  };
  for (let i = 0; i < 40; i += 1) step(0, 0);
  for (let i = 0; i < 60 * 12 && vehicle.controller.currentVehicleSpeed() < options.speed; i += 1) {
    step(1, 0);
    // A slope the engine cannot hold at this speed still gets a test at the speed the driver arrives with.
    if (i > 240) vehicle.body.setLinvel({ x: options.speed * Math.cos(angle) * 1.01, y: options.speed * Math.sin(angle) * 1.01, z: 0 }, true);
  }
  for (let i = 0; i < 12; i += 1) step(0.6, 0);
  const entrySpeed = vehicle.controller.currentVehicleSpeed();
  const startAt = readPose(vehicle).x;
  const result: BrakeResult = {
    entrySpeed, stopSeconds: 0, stopDistance: 0, deceleration: 0, noseDown: 0, noseUp: 0, rolled: false, stopped: false, wheelSink: 0, chassisHit: false,
  };
  let slowAt = -1;
  for (let i = 0; i < 60 * 8; i += 1) {
    step(0, options.coast ? 0 : 1);
    const pose = readPose(vehicle);
    const pitch = pitchFromPose(pose) - angle;
    result.noseDown = Math.max(result.noseDown, -pitch);
    result.noseUp = Math.max(result.noseUp, pitch);
    if (upYFromPose(pose) < 0.35) result.rolled = true;
    for (let w = 0; w < vehicle.controller.numWheels(); w += 1) {
      const length = vehicle.controller.wheelSuspensionLength(w) ?? tuning.suspensionRest;
      const wx = w < vehicle.controller.numWheels() / 2 ? layout.wheelX : -layout.wheelX;
      const wy = layout.connectionY - length;
      const world2 = { x: pose.x + wx * Math.cos(pitch + angle) - wy * Math.sin(pitch + angle), y: pose.y + wx * Math.sin(pitch + angle) + wy * Math.cos(pitch + angle) };
      const gap = (world2.y - ground(world2.x)) * Math.cos(angle) - tuning.wheelRadius;
      result.wheelSink = Math.max(result.wheelSink, -gap);
    }
    const speed = vehicle.controller.currentVehicleSpeed();
    if (speed < 1 && slowAt < 0) {
      slowAt = i;
      result.stopped = true;
      result.stopSeconds = (i + 1) * DT;
      result.stopDistance = (pose.x - startAt) / Math.cos(angle);
      result.deceleration = (entrySpeed - speed) / result.stopSeconds;
    }
    if (slowAt >= 0 && i > slowAt + 20) break;
    if (!isGrounded(vehicle) && upYFromPose(pose) < 0) break;
  }
  world.free();
  return result;
}
