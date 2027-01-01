import type RAPIER from '@dimforge/rapier3d-compat';
import type { VehicleTuning } from '../../shared/types';
import { clamp } from '../../shared/math';
import type { RapierModule } from './rapier';

export interface VehicleHandles {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.DynamicRayCastVehicleController;
  tuning: VehicleTuning;
  airTime: number;
}

export interface VehiclePose {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

export interface WheelVisual {
  x: number;
  y: number;
  z: number;
  spin: number;
  contact: boolean;
}

export function wheelLayout(tuning: VehicleTuning): { wheelX: number; wheelZ: number; connectionY: number } {
  const hx = tuning.halfExtents.x;
  const hy = tuning.halfExtents.y;
  const hz = tuning.halfExtents.z;
  const twoWheel = tuning.wheelCount === 2;
  return {
    wheelX: Math.min(twoWheel ? 0.78 : 0.86, hx * 0.74),
    wheelZ: twoWheel ? 0 : Math.min(0.46, hz * 0.95),
    connectionY: twoWheel ? -0.02 : -hy + 0.02,
  };
}

export function wheelStations(tuning: VehicleTuning): { x: number; z: number }[] {
  const layout = wheelLayout(tuning);
  if (tuning.wheelCount === 2) {
    return [
      { x: layout.wheelX, z: 0 },
      { x: -layout.wheelX, z: 0 },
    ];
  }
  return [
    { x: layout.wheelX, z: layout.wheelZ },
    { x: layout.wheelX, z: -layout.wheelZ },
    { x: -layout.wheelX, z: layout.wheelZ },
    { x: -layout.wheelX, z: -layout.wheelZ },
  ];
}

export const RACER_COLLISION_GROUPS = (0x0002 << 16) | 0x0001;

/**
 * Cars use a box. Motorcycles ride lower over their wheels, so the nose is shorter and its lower corner is cut away:
 * a square corner stopped them dead on a log or a bridge that the front wheel was already climbing.
 * The cut stays high enough that a held-throttle wheelie still clears a log instead of hitting the chassis.
 * The rear stays square because it limits wheelies.
 */
function chassisShape(rapier: RapierModule, tuning: VehicleTuning): RAPIER.ColliderDesc {
  const { x: hx, y: hy, z: hz } = tuning.halfExtents;
  if (tuning.wheelCount !== 2) return rapier.ColliderDesc.cuboid(hx, hy, hz);
  const nose = hx * 0.8;
  const points: number[] = [];
  for (const z of [-hz, hz]) points.push(-hx, hy, z, -hx, -hy, z, hx * 0.5, -hy, z, nose, hy * 0.72, z, nose, hy, z);
  return rapier.ColliderDesc.convexHull(new Float32Array(points)) ?? rapier.ColliderDesc.cuboid(hx, hy, hz);
}

export function spawnVehicle(
  rapier: RapierModule,
  world: RAPIER.World,
  tuning: VehicleTuning,
  x: number,
  y: number,
  z = 0,
  isolateRacers = false,
): VehicleHandles {
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .enabledTranslations(true, true, false)
      .enabledRotations(false, false, true)
      .setLinearDamping(0.16)
      .setAngularDamping(tuning.wheelCount === 2 ? 2.4 : 1.22)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  const colliderDesc = chassisShape(rapier, tuning)
    .setDensity(0)
    .setFriction(tuning.wheelCount === 2 ? 0.5 : 0.7)
    .setRestitution(0.03)
    .setTranslation(0, tuning.wheelCount === 2 ? 0.1 : 0.04, 0);
  if (isolateRacers) {
    colliderDesc.setCollisionGroups(RACER_COLLISION_GROUPS);
    colliderDesc.setSolverGroups(RACER_COLLISION_GROUPS);
  }
  const collider = world.createCollider(colliderDesc, body);

  const inertiaZ =
    tuning.archetype === 'crawler' || tuning.archetype === 'monster' || tuning.archetype === 'pickup'
      ? 22
      : tuning.archetype === 'bike' || tuning.archetype === 'adventure-bike'
        ? 11
        : tuning.archetype === 'buggy' || tuning.archetype === 'rally' || tuning.archetype === 'modern'
          ? 13
          : 16;
  body.setAdditionalMassProperties(
    tuning.mass,
    { x: 0, y: tuning.comOffsetY, z: 0 },
    { x: 18, y: 22, z: inertiaZ },
    { x: 0, y: 0, z: 0, w: 1 },
    true,
  );
  lockPlanarAxes(body);

  const controller = world.createVehicleController(body);
  controller.indexUpAxis = 1;
  controller.setIndexForwardAxis = 0;

  const layout = wheelLayout(tuning);
  const wheels = wheelStations(tuning);

  for (const wheel of wheels) {
    controller.addWheel(
      { x: wheel.x, y: layout.connectionY, z: wheel.z },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 0, z: 1 },
      tuning.suspensionRest,
      tuning.wheelRadius,
    );
  }

  applyWheelTuning(controller, tuning, 1);

  return { body, collider, controller, tuning, airTime: 0 };
}

export function applyWheelTuning(
  controller: RAPIER.DynamicRayCastVehicleController,
  tuning: VehicleTuning,
  surfaceGrip: number,
): void {
  for (let i = 0; i < controller.numWheels(); i += 1) {
    controller.setWheelSuspensionStiffness(i, tuning.suspensionStiffness);
    controller.setWheelSuspensionCompression(i, tuning.suspensionCompression);
    controller.setWheelSuspensionRelaxation(i, tuning.suspensionRelaxation);
    controller.setWheelMaxSuspensionTravel(i, tuning.maxSuspensionTravel);
    controller.setWheelMaxSuspensionForce(i, tuning.maxSuspensionForce);
    controller.setWheelFrictionSlip(i, tuning.frictionSlip * surfaceGrip);
    controller.setWheelSideFrictionStiffness(i, 1.15);
  }
}

export function destroyVehicle(world: RAPIER.World, vehicle: VehicleHandles): void {
  world.removeVehicleController(vehicle.controller);
  world.removeRigidBody(vehicle.body);
}

function torqueCurve(speed: number, maxSpeed: number, archetype: VehicleTuning['archetype']): number {
  const n = clamp(Math.abs(speed) / Math.max(1, maxSpeed), 0, 1.25);
  if (archetype === 'crawler' || archetype === 'monster' || archetype === 'pickup') {
    if (n < 0.35) return 1.18 - n * 0.2;
    return Math.max(0.22, 1.05 - (n - 0.35) * 1.15);
  }
  if (archetype === 'buggy' || archetype === 'bike') {
    if (n < 0.28) return 0.7 + n * 1.15;
    return Math.max(0.18, 1.08 - (n - 0.28) * 0.82);
  }
  if (archetype === 'rally' || archetype === 'modern') {
    if (n < 0.22) return 0.92 + n * 0.9;
    return Math.max(0.2, 1.12 - (n - 0.22) * 0.78);
  }
  if (archetype === 'electric') {
    if (n < 0.4) return 1.16 - n * 0.12;
    return Math.max(0.2, 1.08 - (n - 0.4) * 1.05);
  }
  if (archetype === 'adventure-bike' || archetype === 'suv') {
    if (n < 0.32) return 0.96 + n * 0.55;
    return Math.max(0.18, 1.04 - (n - 0.32) * 0.9);
  }
  if (n < 0.3) return 0.82 + n * 0.7;
  return Math.max(0.16, 1.02 - (n - 0.3) * 0.95);
}

export function applyDrive(
  vehicle: VehicleHandles,
  throttle: number,
  brake: number,
  dt: number,
  surfaceGrip = 1,
  rolling = 1,
  rush: { engine?: number; top?: number; air?: number; grip?: number; wheelie?: number; fuelled?: boolean } = {},
): void {
  const speed = vehicle.controller.currentVehicleSpeed();
  const grounded = isGrounded(vehicle);
  const { tuning, controller, body } = vehicle;
  const maxSpeed = tuning.maxSpeed * (rush.top ?? 1);
  const curve = torqueCurve(speed, maxSpeed, tuning.archetype);

  let engine = 0;
  let brakeForce = 0.7;
  if (throttle > 0.05) {
    engine = (tuning.engineForce * throttle * curve * (rush.engine ?? 1)) / Math.max(0.85, rolling);
    brakeForce = 0;
  } else if (brake > 0.05) {
    if (speed > 0.42) {
      brakeForce = tuning.brakeForce * brake * (0.82 + Math.min(1, speed / 9) * 0.28);
    } else {
      engine = -tuning.reverseForce * brake * 0.88;
      brakeForce = 0;
    }
  }
  // An empty tank gives no drive in either direction. Pitch control in the air still works.
  if (rush.fuelled === false && engine !== 0) {
    engine = 0;
    brakeForce = 0.7;
  }

  const speedRatio = clamp(Math.abs(speed) / maxSpeed, 0, 1);
  const slipDemand = (Math.abs(throttle) * 0.42 + Math.abs(brake) * 0.24) * speedRatio;
  const grip = tuning.frictionSlip * surfaceGrip * (rush.grip ?? 1) * (1 - slipDemand * 0.18);

  for (let i = 0; i < controller.numWheels(); i += 1) {
    const bikeRear = tuning.wheelCount === 2 && i === 1;
    const bikeFront = tuning.wheelCount === 2 && i === 0;
    const wheelEngine = bikeFront ? engine * 0.18 : bikeRear ? engine * 1.82 : engine;
    controller.setWheelEngineForce(i, wheelEngine);
    controller.setWheelBrake(i, brakeForce);
    controller.setWheelSteering(i, 0);
    controller.setWheelFrictionSlip(i, grip);
  }

  const pitch = pitchFromPose(readPose(vehicle));
  const ang = body.angvel().z;
  const bikeFlipIntent = tuning.wheelCount === 2 && !grounded && vehicle.airTime > 0.28 && throttle > 0.55 && brake < 0.2;
  if (tuning.wheelCount === 2 && upYFromPose(readPose(vehicle)) < 0.35 && !bikeFlipIntent) {
    const upright = clamp(-pitch * 10.5 - ang * 3.2, -16, 16);
    body.applyTorqueImpulse({ x: 0, y: 0, z: upright * tuning.airTorque * dt * 0.9 }, true);
  }
  if (!grounded) {
    vehicle.airTime += dt;
    const pitchInput = throttle - brake;
    const resist = clamp(1 - Math.abs(ang) / 7.5, 0.25, 1);
    const authority = clamp(0.2 + Math.max(0, vehicle.airTime - 0.34) * 1.35, 0.2, 1) * (rush.air ?? 1);
    if (Math.abs(pitchInput) > 0.05) {
      body.applyTorqueImpulse({ x: 0, y: 0, z: pitchInput * tuning.airTorque * dt * 14.4 * resist * authority }, true);
      const settle = clamp(-pitch * 4.6 - ang * 1.55, -5.4, 5.4);
      body.applyTorqueImpulse({ x: 0, y: 0, z: settle * tuning.airTorque * dt * 0.62 }, true);
    } else {
      const level = clamp(-pitch * 7.4 - ang * 2.35, -9.5, 9.5);
      body.applyTorqueImpulse({ x: 0, y: 0, z: level * tuning.airTorque * dt * 0.92 }, true);
    }
    if (tuning.wheelCount === 2 && vehicle.airTime < 0.34 && pitch > 0.58 && throttle < 0.55) {
      const recover = clamp(-(pitch - 0.42) * 11.5 - Math.max(0, ang) * 2.8, -14, 0);
      body.applyTorqueImpulse({ x: 0, y: 0, z: recover * tuning.airTorque * dt * 0.86 }, true);
    }
  } else {
    vehicle.airTime = 0;
    if (pitch > 0.54) {
      const recover = clamp(-(pitch - 0.38) * 9.2 - Math.max(0, ang) * 2.0, -12, 0);
      body.applyTorqueImpulse({ x: 0, y: 0, z: recover * tuning.airTorque * dt * 0.64 }, true);
    }
    if (tuning.wheelCount === 2) {
      const assist = tuning.archetype === 'adventure-bike' ? 1.28 : 1.12;
      // The balance assist aims for level, or for the bounded nose-up angle of an active wheelie.
      const balance = clamp(-(pitch - (rush.wheelie ?? 0)) * 8.4 * assist - ang * 2.6 * assist, -12, 12);
      body.applyTorqueImpulse({ x: 0, y: 0, z: balance * tuning.airTorque * dt * 0.72 }, true);
      if (pitch > 0.62) {
        const recover = clamp(-(pitch - 0.4) * 13.5 - Math.max(0, ang) * 3.4, -16, 0);
        body.applyTorqueImpulse({ x: 0, y: 0, z: recover * tuning.airTorque * dt }, true);
      }
      // Held throttle was lifting the front wheel, so a log or rock hit the chassis and threw the bike back.
      if (!rush.wheelie && pitch < -0.26) {
        const recover = clamp(-(pitch + 0.16) * 15.5 - Math.min(0, ang) * 3.6, 0, 16);
        body.applyTorqueImpulse({ x: 0, y: 0, z: recover * tuning.airTorque * dt }, true);
      }
    }
  }
}

export function reacquireWheelContact(vehicle: VehicleHandles, terrainY: number): void {
  if (isGrounded(vehicle)) return;
  const pose = readPose(vehicle);
  if (upYFromPose(pose) < 0.72) return;
  const clearance = pose.y - terrainY;
  if (clearance > 0.46 || clearance < -0.35) return;
  const ride = vehicle.tuning.wheelRadius + vehicle.tuning.suspensionRest + 0.24;
  vehicle.body.setTranslation({ x: pose.x, y: terrainY + ride, z: pose.z }, true);
  const linvel = vehicle.body.linvel();
  vehicle.body.setLinvel({ x: linvel.x, y: Math.max(linvel.y, 0.4), z: 0 }, true);
}

export function isGrounded(vehicle: VehicleHandles): boolean {
  for (let i = 0; i < vehicle.controller.numWheels(); i += 1) {
    if (vehicle.controller.wheelIsInContact(i)) return true;
  }
  return false;
}

export function readPose(vehicle: VehicleHandles): VehiclePose {
  const t = vehicle.body.translation();
  const r = vehicle.body.rotation();
  return { x: t.x, y: t.y, z: t.z, qx: r.x, qy: r.y, qz: r.z, qw: r.w };
}

export function pitchFromPose(pose: VehiclePose): number {
  const fx = 1 - 2 * (pose.qy * pose.qy + pose.qz * pose.qz);
  const fy = 2 * (pose.qx * pose.qy + pose.qw * pose.qz);
  return Math.atan2(fy, fx);
}

function lockPlanarAxes(body: RAPIER.RigidBody): void {
  body.setEnabledTranslations(true, true, false, true);
  body.setEnabledRotations(false, false, true, true);
}

export function constrainPlanar(vehicle: VehicleHandles, laneZ = 0): void {
  const body = vehicle.body;
  lockPlanarAxes(body);
  const translation = body.translation();
  if (translation.z !== laneZ) {
    body.setTranslation({ x: translation.x, y: translation.y, z: laneZ }, true);
  }
  const pitch = pitchFromPose(readPose(vehicle));
  const half = pitch * 0.5;
  body.setRotation({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) }, true);
  const linvel = body.linvel();
  if (linvel.z !== 0) body.setLinvel({ x: linvel.x, y: linvel.y, z: 0 }, true);
  const angvel = body.angvel();
  if (angvel.x !== 0 || angvel.y !== 0) body.setAngvel({ x: 0, y: 0, z: angvel.z }, true);
}

export function upYFromPose(pose: VehiclePose): number {
  const { qx, qy, qz, qw } = pose;
  return 1 - 2 * (qx * qx + qz * qz);
}

export function resetVehicle(vehicle: VehicleHandles, x: number, y: number, z = 0): void {
  vehicle.body.setTranslation({ x, y, z }, true);
  vehicle.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  vehicle.airTime = 0;
  lockPlanarAxes(vehicle.body);
}

export function clampVehicleSpeed(vehicle: VehicleHandles, maxSpeed = vehicle.tuning.maxSpeed + 3.2): void {
  const v = vehicle.body.linvel();
  const speed = Math.hypot(v.x, v.y);
  if (speed > maxSpeed) {
    const s = maxSpeed / speed;
    vehicle.body.setLinvel({ x: v.x * s, y: v.y * s, z: 0 }, true);
  }
}

export function applyStuckRecovery(vehicle: VehicleHandles): void {
  const v = vehicle.body.linvel();
  vehicle.body.setLinvel({ x: Math.max(v.x, 2.6), y: Math.max(v.y, 0.7), z: 0 }, true);
}

export function wheelVisual(vehicle: VehicleHandles, index: number): WheelVisual {
  const connection = vehicle.controller.wheelChassisConnectionPointCs(index) ?? { x: 0, y: 0, z: 0 };
  const length = vehicle.controller.wheelSuspensionLength(index) ?? vehicle.tuning.suspensionRest;
  const spin = vehicle.controller.wheelRotation(index) ?? 0;
  return {
    x: connection.x,
    y: connection.y - length,
    z: connection.z,
    spin,
    contact: vehicle.controller.wheelIsInContact(index),
  };
}

export function readWheelVisuals(vehicle: VehicleHandles): WheelVisual[] {
  const wheels: WheelVisual[] = [];
  for (let i = 0; i < vehicle.controller.numWheels(); i += 1) {
    wheels.push(wheelVisual(vehicle, i));
  }
  return wheels;
}

export function restWheelVisuals(tuning: VehicleTuning): WheelVisual[] {
  const layout = wheelLayout(tuning);
  return wheelStations(tuning).map((station) => ({
    x: station.x,
    y: layout.connectionY - tuning.suspensionRest,
    z: station.z,
    spin: 0,
    contact: true,
  }));
}

export function wrapAngle(delta: number): number {
  let value = delta;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

export function interpolateWheels(prev: WheelVisual[], next: WheelVisual[], alpha: number): WheelVisual[] {
  return next.map((wheel, index) => {
    const from = prev[index] ?? wheel;
    return {
      x: from.x + (wheel.x - from.x) * alpha,
      y: from.y + (wheel.y - from.y) * alpha,
      z: from.z + (wheel.z - from.z) * alpha,
      spin: from.spin + wrapAngle(wheel.spin - from.spin) * alpha,
      contact: wheel.contact,
    };
  });
}

export function groundedCount(vehicle: VehicleHandles): number {
  let n = 0;
  for (let i = 0; i < vehicle.controller.numWheels(); i += 1) {
    if (vehicle.controller.wheelIsInContact(i)) n += 1;
  }
  return n;
}

export function averageSlip(vehicle: VehicleHandles): number {
  let slip = 0;
  let n = 0;
  for (let i = 0; i < vehicle.controller.numWheels(); i += 1) {
    if (!vehicle.controller.wheelIsInContact(i)) continue;
    slip += Math.abs(vehicle.controller.wheelForwardImpulse(i) ?? 0);
    n += 1;
  }
  return n === 0 ? 0 : slip / n;
}
