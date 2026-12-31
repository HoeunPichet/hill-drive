import type RAPIER from '@dimforge/rapier3d-compat';
import type { VehicleTuning } from '../../shared/types';
import { clamp } from '../../shared/math';
import type { RapierModule } from './rapier';

export interface VehicleHandles {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.DynamicRayCastVehicleController;
  tuning: VehicleTuning;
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
  return {
    wheelX: Math.min(0.86, hx * 0.74),
    wheelZ: Math.min(0.46, hz * 0.95),
    connectionY: -hy + 0.02,
  };
}

export const RACER_COLLISION_GROUPS = (0x0002 << 16) | 0x0001;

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
      .setAngularDamping(1.22)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  const { x: hx, y: hy, z: hz } = tuning.halfExtents;
  const colliderDesc = rapier.ColliderDesc.cuboid(hx, hy, hz)
    .setDensity(0)
    .setFriction(0.7)
    .setRestitution(0.03)
    .setTranslation(0, 0.04, 0);
  if (isolateRacers) {
    colliderDesc.setCollisionGroups(RACER_COLLISION_GROUPS);
    colliderDesc.setSolverGroups(RACER_COLLISION_GROUPS);
  }
  const collider = world.createCollider(colliderDesc, body);

  const inertiaZ =
    tuning.archetype === 'crawler' || tuning.archetype === 'monster'
      ? 22
      : tuning.archetype === 'buggy' || tuning.archetype === 'rally'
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
  const wheels = [
    { x: layout.wheelX, z: layout.wheelZ },
    { x: layout.wheelX, z: -layout.wheelZ },
    { x: -layout.wheelX, z: layout.wheelZ },
    { x: -layout.wheelX, z: -layout.wheelZ },
  ];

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

  return { body, collider, controller, tuning };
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
  if (archetype === 'crawler' || archetype === 'monster') {
    if (n < 0.35) return 1.18 - n * 0.2;
    return Math.max(0.22, 1.05 - (n - 0.35) * 1.15);
  }
  if (archetype === 'buggy') {
    if (n < 0.28) return 0.7 + n * 1.15;
    return Math.max(0.18, 1.08 - (n - 0.28) * 0.82);
  }
  if (archetype === 'rally') {
    if (n < 0.22) return 0.92 + n * 0.9;
    return Math.max(0.2, 1.12 - (n - 0.22) * 0.78);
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
): void {
  const speed = vehicle.controller.currentVehicleSpeed();
  const grounded = isGrounded(vehicle);
  const { tuning, controller, body } = vehicle;
  const maxSpeed = tuning.maxSpeed;
  const curve = torqueCurve(speed, maxSpeed, tuning.archetype);

  let engine = 0;
  let brakeForce = 0.7;
  if (throttle > 0.05) {
    engine = (tuning.engineForce * throttle * curve) / Math.max(0.85, rolling);
    brakeForce = 0;
  } else if (brake > 0.05) {
    if (speed > 0.42) {
      brakeForce = tuning.brakeForce * brake * (0.82 + Math.min(1, speed / 9) * 0.28);
    } else {
      engine = -tuning.reverseForce * brake * 0.88;
      brakeForce = 0;
    }
  }

  const speedRatio = clamp(Math.abs(speed) / maxSpeed, 0, 1);
  const slipDemand = (Math.abs(throttle) * 0.42 + Math.abs(brake) * 0.24) * speedRatio;
  const grip = tuning.frictionSlip * surfaceGrip * (1 - slipDemand * 0.18);

  for (let i = 0; i < controller.numWheels(); i += 1) {
    controller.setWheelEngineForce(i, engine);
    controller.setWheelBrake(i, brakeForce);
    controller.setWheelSteering(i, 0);
    controller.setWheelFrictionSlip(i, grip);
  }

  if (!grounded) {
    const pitchInput = throttle - brake;
    const ang = body.angvel().z;
    const resist = clamp(1 - Math.abs(ang) / 7.5, 0.25, 1);
    if (Math.abs(pitchInput) > 0.05) {
      body.applyTorqueImpulse({ x: 0, y: 0, z: pitchInput * tuning.airTorque * dt * 18.6 * resist }, true);
    } else {
      const pitch = pitchFromPose(readPose(vehicle));
      const level = clamp(-pitch * 4.6 - ang * 1.15, -6.5, 6.5);
      body.applyTorqueImpulse({ x: 0, y: 0, z: level * tuning.airTorque * dt * 0.38 }, true);
    }
  }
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
  return [0, 1, 2, 3].map((index) => {
    const side = index % 2 === 0 ? 1 : -1;
    return {
      x: index < 2 ? layout.wheelX : -layout.wheelX,
      y: layout.connectionY - tuning.suspensionRest,
      z: side * layout.wheelZ,
      spin: 0,
      contact: true,
    };
  });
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
