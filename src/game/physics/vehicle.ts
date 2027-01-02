import type RAPIER from '@dimforge/rapier3d-compat';
import type { VehicleTuning } from '../../shared/types';
import { GRAVITY } from '../../shared/config';
import { clamp } from '../../shared/math';
import type { RapierModule } from './rapier';

export interface VehicleHandles {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.DynamicRayCastVehicleController;
  tuning: VehicleTuning;
  airTime: number;
  /** Share of the drive that goes to spinning wheels, 0 to 1. */
  slip: number;
  /** Share of the weight on the rear axle, averaged over the last few steps. */
  rearShare: number;
  /** Wheels that have broken loose and have not gripped again yet. */
  loose: boolean[];
  /** Seconds in free flight: no wheel and no part of the body touches anything. */
  flight: number;
  /** False from a spawn or respawn until the wheels have touched the road once. That drop is not a jump. */
  placed: boolean;
  world: RAPIER.World;
  /** Velocity at the end of the previous step, which is the speed a landing hits the road with. */
  fall: { x: number; y: number };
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

/**
 * Tyre friction. `frictionSlip` is a game rating, and this turns it into a friction coefficient: about 0.97 for the
 * starter on grass. Rapier only applies its own friction limit when a wheel has sideways force, and this game has none,
 * so engine and brake force are limited here instead.
 */
const TYRE_RATING = 14;
/**
 * Share of the rated engine force that reaches the road. At full force every vehicle was back at top speed within a
 * second of any mistake, so climbs needed no run-up and a bad landing cost nothing.
 */
export const DRIVE_SHARE = 0.64;
/**
 * First gear. Below this speed the whole rated force is there, so a vehicle that stopped halfway up a climb, or was put
 * back at the foot of one, can always pull away again. The force fades to `DRIVE_SHARE` by `LOW_GEAR_END`.
 */
const LOW_GEAR = 4;
const LOW_GEAR_END = 9;
/** Bikes make their power high in the rev range, so their first gear has to multiply it more. */
const BIKE_LOW_GEAR = 1.5;
/** Part of its grip a spinning wheel keeps at walking pace. It falls to `SPIN_GRIP` by `LOW_GEAR_END`. */
const CRAWL_GRIP = 0.9;

function lowGearFade(speed: number): number {
  return clamp((Math.abs(speed) - LOW_GEAR) / (LOW_GEAR_END - LOW_GEAR), 0, 1);
}

export function driveShare(speed: number, wheelCount: VehicleTuning['wheelCount'] = 4): number {
  const low = wheelCount === 2 ? BIKE_LOW_GEAR : 1;
  return low + (DRIVE_SHARE - low) * lowGearFade(speed);
}
/** Newtons per point of `brakeForce`. Rapier takes a braking impulse per step, so the force is multiplied by `dt`. */
const BRAKE_NEWTONS = 15;
/** Engine braking and bearing drag with the pedals released, per wheel. */
const COAST_NEWTONS = 42;
/**
 * A tyre that has broken loose holds less than one that still grips, and it stays loose until the driver eases off.
 * Holding the throttle down on ice keeps the wheels spinning, and lifting for a moment gets the full grip back.
 */
const SPIN_GRIP = 0.6;
const REGRIP = 0.86;
/** Share of pitch control the pedals have right after take-off. It grows to full control in about a third of a second. */
const AIR_AUTHORITY = 0.7;
/** Brakes stop short of the force that would lift the rear wheels, like the anti-lock system of a real vehicle. */
const TIP_MARGIN = 0.9;
/**
 * Rear-lift control. On a crest the road falls away from the rear wheels, and full brakes on the front ones alone threw a
 * heavy truck over its nose. The brakes ease off while the rear axle carries less than this share of the weight.
 */
const REAR_LOAD = 0.14;
const REAR_LIFT_BRAKE = 0.1;
/**
 * Share of a new rear axle reading taken over per step. A stiff damper makes the load jump between the axles every step,
 * and the raw reading took that for a lifted rear: two late suspension upgrades doubled the stopping distance.
 */
const REAR_LOAD_BLEND = 0.35;
/** Wheelie: how firmly the front is held up, and how fast the swing dies down. */
const WHEELIE_GAIN = 10;
const WHEELIE_DAMPING = 9;
/** Suspension gets stiffer over the last part of its travel, so a wheel does not sink into the road. */
const BUMP_START = 0.55;
const BUMP_GAIN = 2.6;

/** Height of the centre of mass over the road at rest, and how far the front axle stands ahead of it. */
function tipLimit(tuning: VehicleTuning): number {
  const layout = wheelLayout(tuning);
  const height = tuning.wheelRadius + tuning.suspensionRest - layout.connectionY + tuning.comOffsetY;
  return (layout.wheelX / Math.max(0.3, height)) * TIP_MARGIN;
}

/**
 * Pitch inertia of a body this long and heavy. The earlier hand-set values were three times too small, so the
 * suspension damping overshot within one 60 Hz step: the front and rear wheels carried the weight in turns,
 * and the brakes worked on neither.
 */
function pitchInertia(tuning: VehicleTuning): number {
  return tuning.mass * tuning.halfExtents.x ** 2 * 0.2;
}

/** `airTorque` is tuned as turning response, so the torque grows with the inertia it has to turn. */
function pitchResponse(tuning: VehicleTuning): number {
  const nimble =
    tuning.archetype === 'crawler' || tuning.archetype === 'monster' || tuning.archetype === 'pickup'
      ? 22
      : tuning.wheelCount === 2
        ? 11
        : tuning.archetype === 'buggy' || tuning.archetype === 'rally' || tuning.archetype === 'modern'
          ? 13
          : 16;
  return (tuning.airTorque * pitchInertia(tuning)) / nimble;
}

function springScale(tuning: VehicleTuning): number {
  // Two wheels carry what four carry on a car. With car springs a motorcycle sat on its bump stops.
  return tuning.wheelCount === 2 ? 2 : 1;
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

  const inertiaZ = pitchInertia(tuning);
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

  return { body, collider, controller, tuning, airTime: 0, slip: 0, rearShare: 0.5, loose: [], flight: 0, placed: false, world, fall: { x: 0, y: 0 } };
}

export function applyWheelTuning(
  controller: RAPIER.DynamicRayCastVehicleController,
  tuning: VehicleTuning,
  surfaceGrip: number,
): void {
  const spring = springScale(tuning);
  for (let i = 0; i < controller.numWheels(); i += 1) {
    controller.setWheelSuspensionStiffness(i, tuning.suspensionStiffness * spring);
    controller.setWheelSuspensionCompression(i, tuning.suspensionCompression * Math.sqrt(spring));
    controller.setWheelSuspensionRelaxation(i, tuning.suspensionRelaxation * Math.sqrt(spring));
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

/**
 * Speed along the road, negative when rolling backwards. Rapier's own reading takes its sign from where the nose points,
 * so a bike on its back wheel read as reversing at full speed, and rivals and the brake pedal both acted on that.
 */
export function travelSpeed(vehicle: VehicleHandles): number {
  const { x, y } = vehicle.body.linvel();
  return Math.hypot(x, y) * (x < 0 ? -1 : 1);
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
  const speed = travelSpeed(vehicle);
  const grounded = isGrounded(vehicle);
  const { tuning, controller, body } = vehicle;
  const maxSpeed = tuning.maxSpeed * (rush.top ?? 1);
  const curve = torqueCurve(speed, maxSpeed, tuning.archetype);

  let engine = 0;
  let brakeForce = COAST_NEWTONS;
  if (throttle > 0.05) {
    engine = (tuning.engineForce * driveShare(speed, tuning.wheelCount) * throttle * curve * (rush.engine ?? 1)) / Math.max(0.85, rolling);
    brakeForce = 0;
  } else if (brake > 0.05) {
    if (speed > 0.42) {
      brakeForce = tuning.brakeForce * BRAKE_NEWTONS * brake;
    } else {
      engine = -tuning.reverseForce * brake * 0.88;
      brakeForce = 0;
    }
  }
  // An empty tank gives no drive in either direction. Pitch control in the air still works.
  if (rush.fuelled === false && engine !== 0) {
    engine = 0;
    brakeForce = COAST_NEWTONS;
  }

  const wheels = controller.numWheels();
  const friction = (tuning.frictionSlip * surfaceGrip * (rush.grip ?? 1)) / TYRE_RATING;
  const spinGrip = CRAWL_GRIP + (SPIN_GRIP - CRAWL_GRIP) * lowGearFade(speed);
  let wanted = 0;
  let lost = 0;
  let load = 0;
  let rearLoad = 0;
  for (let i = 0; i < wheels; i += 1) {
    const carried = controller.wheelIsInContact(i) ? (controller.wheelSuspensionForce(i) ?? 0) : 0;
    load += carried;
    if (i >= wheels / 2) rearLoad += carried;
  }
  if (load > 0) vehicle.rearShare += (rearLoad / load - vehicle.rearShare) * REAR_LOAD_BLEND;
  const rearHold = speed > 0 && load > 0 ? clamp(vehicle.rearShare / REAR_LOAD, REAR_LIFT_BRAKE, 1) : 1;
  const braking = Math.min(friction, tipLimit(tuning)) * rearHold;
  for (let i = 0; i < wheels; i += 1) {
    const bikeRear = tuning.wheelCount === 2 && i === 1;
    const bikeFront = tuning.wheelCount === 2 && i === 0;
    const wheelLoad = controller.wheelIsInContact(i) ? (controller.wheelSuspensionForce(i) ?? 0) : 0;
    const demand = bikeFront ? engine * 0.18 : bikeRear ? engine * 1.82 : engine;
    const limit = friction * wheelLoad;
    let drive = demand;
    if (wheelLoad > 0) {
      const spinning = Math.abs(demand) > limit * (vehicle.loose[i] ? REGRIP : 1);
      vehicle.loose[i] = spinning;
      if (spinning) {
        drive = Math.sign(demand) * Math.min(Math.abs(demand), limit * spinGrip);
        lost += Math.abs(demand);
      }
    }

    if (wheelLoad > 0) wanted += Math.abs(demand);
    // The total pedal force goes to each wheel by the weight on it, so the front works hardest and the rear does not lock.
    const pedal = load > 0 ? (brakeForce * wheels * wheelLoad) / load : brakeForce;
    controller.setWheelEngineForce(i, drive);
    controller.setWheelBrake(i, (wheelLoad > 0 ? Math.min(pedal, braking * wheelLoad) : pedal) * dt);
    controller.setWheelSteering(i, 0);
    controller.setWheelFrictionSlip(i, friction);
    const length = controller.wheelSuspensionLength(i) ?? tuning.suspensionRest;
    const squeeze = clamp((tuning.suspensionRest - length) / tuning.maxSuspensionTravel, 0, 1);
    const bump = 1 + BUMP_GAIN * (Math.max(0, squeeze - BUMP_START) / (1 - BUMP_START)) ** 2;
    controller.setWheelSuspensionStiffness(i, tuning.suspensionStiffness * springScale(tuning) * bump);
  }
  const slipNow = wanted > 0 ? clamp(lost / wanted, 0, 1) : 0;
  vehicle.slip += (slipNow - vehicle.slip) * Math.min(1, dt * 12);

  const airTorque = pitchResponse(tuning);
  const pitch = pitchFromPose(readPose(vehicle));
  const ang = body.angvel().z;
  const bikeFlipIntent = tuning.wheelCount === 2 && !grounded && vehicle.airTime > 0.28 && throttle > 0.55 && brake < 0.2;
  if (tuning.wheelCount === 2 && upYFromPose(readPose(vehicle)) < 0.35 && !bikeFlipIntent) {
    const upright = clamp(-pitch * 10.5 - ang * 3.2, -16, 16);
    body.applyTorqueImpulse({ x: 0, y: 0, z: upright * airTorque * dt * 0.9 }, true);
  }
  if (!grounded) {
    vehicle.airTime += dt;
    const pitchInput = throttle - brake;
    const resist = clamp(1 - Math.abs(ang) / 7.5, 0.25, 1);
    const authority = clamp(AIR_AUTHORITY + Math.max(0, vehicle.airTime - 0.12) * 1.5, AIR_AUTHORITY, 1) * (rush.air ?? 1);
    if (Math.abs(pitchInput) > 0.05) {
      body.applyTorqueImpulse({ x: 0, y: 0, z: pitchInput * airTorque * dt * 14.4 * resist * authority }, true);
      const settle = clamp(-pitch * 4.6 - ang * 1.55, -5.4, 5.4);
      body.applyTorqueImpulse({ x: 0, y: 0, z: settle * airTorque * dt * 0.62 }, true);
    } else {
      const level = clamp(-pitch * 7.4 - ang * 2.35, -9.5, 9.5);
      body.applyTorqueImpulse({ x: 0, y: 0, z: level * airTorque * dt * 0.92 }, true);
    }
    if (tuning.wheelCount === 2 && vehicle.airTime < 0.34 && pitch > 0.58 && throttle < 0.55) {
      const recover = clamp(-(pitch - 0.42) * 11.5 - Math.max(0, ang) * 2.8, -14, 0);
      body.applyTorqueImpulse({ x: 0, y: 0, z: recover * airTorque * dt * 0.86 }, true);
    }
  } else {
    vehicle.airTime = 0;
    if (pitch > 0.54) {
      const recover = clamp(-(pitch - 0.38) * 9.2 - Math.max(0, ang) * 2.0, -12, 0);
      body.applyTorqueImpulse({ x: 0, y: 0, z: recover * airTorque * dt * 0.64 }, true);
    }
    // The same help the other way round. Without it a car could roll along on its front wheels and nose for good.
    if (tuning.wheelCount !== 2 && pitch < -0.54) {
      const recover = clamp(-(pitch + 0.38) * 46 - Math.min(0, ang) * 6, 0, 44);
      body.applyTorqueImpulse({ x: 0, y: 0, z: recover * airTorque * dt }, true);
    }
    if (tuning.wheelCount === 2) {
      const assist = tuning.archetype === 'adventure-bike' ? 1.28 : 1.12;
      // The balance assist aims for level. An active wheelie holds a bounded nose-up angle over the road instead.
      const lifting = rush.wheelie && throttle > 0.3 && engine > 0 && controller.wheelIsInContact(1);
      if (lifting) {
        // The balance torque alone is about a tenth of what the weight on the front wheel needs, so the wheel never left the road.
        const nose = pitch - (roadAngle(vehicle) ?? 0);
        const weight = tuning.mass * -GRAVITY * wheelLayout(tuning).wheelX;
        const torque = clamp((rush.wheelie! - nose) * WHEELIE_GAIN, 0, 1.4) * weight - ang * WHEELIE_DAMPING * pitchInertia(tuning);
        body.applyTorqueImpulse({ x: 0, y: 0, z: torque * dt }, true);
      } else {
        const balance = clamp(-pitch * 8.4 * assist - ang * 2.6 * assist, -12, 12);
        body.applyTorqueImpulse({ x: 0, y: 0, z: balance * airTorque * dt * 0.72 }, true);
      }
      if (pitch > 0.62) {
        const recover = clamp(-(pitch - 0.4) * 13.5 - Math.max(0, ang) * 3.4, -16, 0);
        body.applyTorqueImpulse({ x: 0, y: 0, z: recover * airTorque * dt }, true);
      }
      // Held throttle was lifting the front wheel, so a log or rock hit the chassis and threw the bike back.
      if (!rush.wheelie && pitch < -0.26) {
        const recover = clamp(-(pitch + 0.16) * 15.5 - Math.min(0, ang) * 3.6, 0, 16);
        body.applyTorqueImpulse({ x: 0, y: 0, z: recover * airTorque * dt }, true);
      }
      // Past this angle the nose rests on the road and the driven wheel hangs in the air. A bike could slide like that for seconds.
      if (pitch < -0.42) {
        const recover = clamp(-(pitch + 0.3) * 60, 0, 36);
        body.applyTorqueImpulse({ x: 0, y: 0, z: recover * airTorque * dt }, true);
      }
    }
  }
}

/** Slope of the road under the wheels that touch it, as an angle, or null in the air. */
function roadAngle(vehicle: VehicleHandles): number | null {
  let x = 0;
  let y = 0;
  for (let i = 0; i < vehicle.controller.numWheels(); i += 1) {
    if (!vehicle.controller.wheelIsInContact(i)) continue;
    const normal = vehicle.controller.wheelContactNormal(i);
    if (!normal) continue;
    x += normal.x;
    y += normal.y;
  }
  return y > 0.05 ? Math.atan2(-x, y) : null;
}

export interface Touchdown {
  /** Angle between the vehicle and the road when the wheels came down. Positive is nose high. */
  angle: number;
  airTime: number;
  /** Speed into the road, measured across its surface, in m/s. */
  impact: number;
  /** Share of the speed the landing cost, 0 to LANDING_LOSS_MAX. */
  lost: number;
  /** Landed along the slope after a real jump, and pushed forward for it. */
  perfect: boolean;
}

/** Landings this close to the slope keep all their speed. */
const LANDING_MATCH = 0.16;
const LANDING_LOSS = 0.9;
const LANDING_LOSS_MAX = 0.4;
const LANDING_MIN_AIR = 0.24;
/** Speed into the road, in m/s, that the suspension takes up without losing any pace. */
const LANDING_SOFT = 6;
const LANDING_IMPACT_LOSS = 0.03;
/** A real jump landed along the slope pays back a push, in m/s. */
const PERFECT_ANGLE = 0.13;
const PERFECT_AIR = 0.3;
const PERFECT_IMPACT = 8;
const PERFECT_PUSH = 2.6;
const STEP = 1 / 60;

/**
 * A landing that matches the slope rolls on. One with the nose high or low slaps the second axle down and loses speed.
 * Call it once per step after the world step. It returns the landing in the step the wheels touch, and null otherwise.
 */
export function settleTouchdown(vehicle: VehicleHandles): Touchdown | null {
  const grounded = isGrounded(vehicle);
  const before = vehicle.flight;
  const fall = vehicle.fall;
  const now = vehicle.body.linvel();
  vehicle.fall = { x: now.x, y: now.y };
  if (grounded && !vehicle.placed) {
    vehicle.placed = true;
    vehicle.flight = 0;
    return null;
  }
  vehicle.flight = !vehicle.placed || grounded || bodyTouches(vehicle) ? 0 : before + STEP;
  if (!grounded || before <= 0) return null;
  const road = roadAngle(vehicle);
  if (road == null) return null;
  const angle = wrapAngle(pitchFromPose(readPose(vehicle)) - road);
  const impact = Math.max(0, fall.x * Math.sin(road) - fall.y * Math.cos(road));
  if (before < LANDING_MIN_AIR) return { angle, airTime: before, impact, lost: 0, perfect: false };
  const lost = clamp((Math.abs(angle) - LANDING_MATCH) * LANDING_LOSS + Math.max(0, impact - LANDING_SOFT) * LANDING_IMPACT_LOSS, 0, LANDING_LOSS_MAX);
  if (lost > 0) vehicle.body.setLinvel({ x: now.x * (1 - lost), y: now.y, z: 0 }, true);
  const perfect = lost === 0 && before >= PERFECT_AIR && Math.abs(angle) < PERFECT_ANGLE && impact < PERFECT_IMPACT && now.x > 4;
  if (perfect) vehicle.body.setLinvel({ x: now.x + PERFECT_PUSH * Math.cos(road), y: now.y + PERFECT_PUSH * Math.sin(road), z: 0 }, true);
  return { angle, airTime: before, impact, lost, perfect };
}

function bodyTouches(vehicle: VehicleHandles): boolean {
  let touching = false;
  vehicle.world.contactPairsWith(vehicle.collider, (other) => {
    if (touching) return;
    vehicle.world.contactPair(vehicle.collider, other, (manifold) => {
      if (manifold.numContacts() > 0 && manifold.contactDist(0) < 0.02) touching = true;
    });
  });
  return touching;
}

export function isFlying(vehicle: VehicleHandles): boolean {
  return vehicle.flight > 0;
}

/** Touching the ground with the wheels or the body, so not in the middle of a jump or a respawn drop. */
export function isResting(vehicle: VehicleHandles): boolean {
  return vehicle.placed && vehicle.flight === 0;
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
  vehicle.slip = 0;
  vehicle.loose = [];
  vehicle.flight = 0;
  vehicle.placed = false;
  vehicle.fall = { x: 0, y: 0 };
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

/** Wheelspin as the driver feels it: 0 grips, 1 means every driven wheel has broken loose. */
export function wheelspin(vehicle: VehicleHandles): number {
  return vehicle.slip;
}
