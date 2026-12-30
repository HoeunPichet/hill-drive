import type RAPIER from '@dimforge/rapier3d-compat';
import type { VehicleTuning } from '../../shared/types';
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

const WHEEL_LAYOUT = [
  { x: 0.78, z: 0.4 },
  { x: 0.78, z: -0.4 },
  { x: -0.78, z: 0.4 },
  { x: -0.78, z: -0.4 },
];

export function spawnVehicle(
  rapier: RapierModule,
  world: RAPIER.World,
  tuning: VehicleTuning,
  x: number,
  y: number,
): VehicleHandles {
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.dynamic()
      .setTranslation(x, y, 0)
      .enabledTranslations(true, true, false)
      .enabledRotations(false, false, true)
      .setLinearDamping(0.18)
      .setAngularDamping(1.15)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  const { x: hx, y: hy, z: hz } = tuning.halfExtents;
  const collider = world.createCollider(
    rapier.ColliderDesc.cuboid(hx, hy, hz)
      .setDensity(0)
      .setFriction(0.7)
      .setRestitution(0.04)
      .setTranslation(0, 0.04, 0),
    body,
  );

  body.setAdditionalMassProperties(
    tuning.mass,
    { x: 0, y: tuning.comOffsetY, z: 0 },
    { x: 18, y: 22, z: 16 },
    { x: 0, y: 0, z: 0, w: 1 },
    true,
  );

  const controller = world.createVehicleController(body);
  controller.indexUpAxis = 1;
  controller.setIndexForwardAxis = 0;

  for (const wheel of WHEEL_LAYOUT) {
    controller.addWheel(
      { x: wheel.x, y: -hy + 0.02, z: wheel.z },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 0, z: 1 },
      tuning.suspensionRest,
      tuning.wheelRadius,
    );
  }

  for (let i = 0; i < controller.numWheels(); i += 1) {
    controller.setWheelSuspensionStiffness(i, tuning.suspensionStiffness);
    controller.setWheelSuspensionCompression(i, tuning.suspensionCompression);
    controller.setWheelSuspensionRelaxation(i, tuning.suspensionRelaxation);
    controller.setWheelMaxSuspensionTravel(i, tuning.maxSuspensionTravel);
    controller.setWheelMaxSuspensionForce(i, tuning.maxSuspensionForce);
    controller.setWheelFrictionSlip(i, tuning.frictionSlip);
    controller.setWheelSideFrictionStiffness(i, 1.1);
  }

  return { body, collider, controller, tuning };
}

export function destroyVehicle(world: RAPIER.World, vehicle: VehicleHandles): void {
  world.removeVehicleController(vehicle.controller);
  world.removeRigidBody(vehicle.body);
}

export function applyDrive(
  vehicle: VehicleHandles,
  throttle: number,
  brake: number,
  dt: number,
): void {
  const speed = vehicle.controller.currentVehicleSpeed();
  const grounded = isGrounded(vehicle);
  const { tuning, controller, body } = vehicle;

  let engine = 0;
  let brakeForce = 0.8;
  const maxSpeed = 18.5;
  const falloff = Math.max(0.12, 1 - Math.abs(speed) / maxSpeed);

  if (throttle > 0.05) {
    engine = tuning.engineForce * throttle * falloff;
    brakeForce = 0;
  } else if (brake > 0.05) {
    if (speed > 1.1) {
      brakeForce = tuning.brakeForce * brake;
    } else {
      engine = -tuning.reverseForce * brake;
      brakeForce = 0;
    }
  }

  for (let i = 0; i < controller.numWheels(); i += 1) {
    controller.setWheelEngineForce(i, engine);
    controller.setWheelBrake(i, brakeForce);
    controller.setWheelSteering(i, 0);
  }

  if (!grounded) {
    const pitchInput = throttle - brake;
    if (Math.abs(pitchInput) > 0.05) {
      body.applyTorqueImpulse({ x: 0, y: 0, z: pitchInput * tuning.airTorque * dt * 18 }, true);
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
  return Math.atan2(2 * (pose.qw * pose.qz + pose.qx * pose.qy), 1 - 2 * (pose.qy * pose.qy + pose.qz * pose.qz));
}

export function upYFromPose(pose: VehiclePose): number {
  const { qx, qy, qz, qw } = pose;
  return 1 - 2 * (qx * qx + qz * qz);
}

export function resetVehicle(vehicle: VehicleHandles, x: number, y: number): void {
  vehicle.body.setTranslation({ x, y, z: 0 }, true);
  vehicle.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  vehicle.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
}

export function clampVehicleSpeed(vehicle: VehicleHandles, maxSpeed = 22): void {
  const v = vehicle.body.linvel();
  const speed = Math.hypot(v.x, v.y);
  if (speed > maxSpeed) {
    const s = maxSpeed / speed;
    vehicle.body.setLinvel({ x: v.x * s, y: v.y * s, z: 0 }, true);
  }
}

export function wheelVisual(
  vehicle: VehicleHandles,
  index: number,
): { x: number; y: number; z: number; spin: number } {
  const connection = vehicle.controller.wheelChassisConnectionPointCs(index) ?? { x: 0, y: 0, z: 0 };
  const length = vehicle.controller.wheelSuspensionLength(index) ?? vehicle.tuning.suspensionRest;
  const spin = vehicle.controller.wheelRotation(index) ?? 0;
  return {
    x: connection.x,
    y: connection.y - length,
    z: connection.z,
    spin,
  };
}

export function groundedCount(vehicle: VehicleHandles): number {
  let n = 0;
  for (let i = 0; i < vehicle.controller.numWheels(); i += 1) {
    if (vehicle.controller.wheelIsInContact(i)) n += 1;
  }
  return n;
}
