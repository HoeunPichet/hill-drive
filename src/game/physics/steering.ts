import type { VehicleTuning } from '../../shared/types';
import { clamp } from '../../shared/math';

/**
 * Sideways driving. Hills, jumps, and pitch stay with the rigid body, which is locked to its plane. This adds where the
 * vehicle is across the road, where its nose points, and how steady it is. It knows grip, weight, and the kind of vehicle,
 * and it is the same for the player and every rival.
 */
export interface Lateral {
  z: number;
  vz: number;
  /** Angle of the nose to the course, in radians. Positive points to +z, which is the right of the driver. */
  heading: number;
  yawRate: number;
  /** Sideways tilt: out of a bend for a car, into it for a bike. */
  roll: number;
  /** 0 is steady. At 1 the vehicle is out of control. */
  upset: number;
  /** Seconds of a spin still to go. */
  spin: number;
  spinSide: number;
  /** Seconds without vehicle contact, after a respawn or when two racers would not come apart. */
  guard: number;
  /** Share of the sideways grip that is used up. 1 slides. */
  slide: number;
  /** 0 to 1. How far a vehicle that was thrown over has gone. */
  over: number;
}

export interface Handling {
  /** Largest angle to the road at walking pace and at top speed, in radians. */
  turnSlow: number;
  turnFast: number;
  /** How quickly the nose follows the wheel, per second. */
  response: number;
  /** Sideways grip in m/s² on a surface with grip 1. */
  grip: number;
  /** How much it takes to upset it. 1 is the Trail Jeep. */
  steady: number;
  halfLength: number;
  halfWidth: number;
}

const BY_KIND: Record<VehicleTuning['archetype'], Omit<Handling, 'halfLength' | 'halfWidth'>> = {
  jeep: { turnSlow: 0.5, turnFast: 0.25, response: 7, grip: 12, steady: 1 },
  buggy: { turnSlow: 0.56, turnFast: 0.27, response: 9.5, grip: 12.5, steady: 0.82 },
  crawler: { turnSlow: 0.52, turnFast: 0.2, response: 4.6, grip: 11, steady: 1.5 },
  rally: { turnSlow: 0.54, turnFast: 0.29, response: 9.5, grip: 14, steady: 0.95 },
  monster: { turnSlow: 0.46, turnFast: 0.19, response: 4.2, grip: 10.5, steady: 1.7 },
  bike: { turnSlow: 0.62, turnFast: 0.32, response: 11, grip: 13, steady: 0.5 },
  'adventure-bike': { turnSlow: 0.56, turnFast: 0.28, response: 8.5, grip: 12.5, steady: 0.62 },
  modern: { turnSlow: 0.52, turnFast: 0.28, response: 9, grip: 14, steady: 0.9 },
  suv: { turnSlow: 0.48, turnFast: 0.23, response: 6, grip: 12, steady: 1.2 },
  pickup: { turnSlow: 0.47, turnFast: 0.21, response: 5.2, grip: 11, steady: 1.35 },
  electric: { turnSlow: 0.5, turnFast: 0.25, response: 7.5, grip: 12.5, steady: 1.2 },
};

export function handlingOf(tuning: VehicleTuning): Handling {
  const bike = tuning.wheelCount === 2;
  return {
    ...BY_KIND[tuning.archetype],
    halfLength: tuning.halfExtents.x + tuning.wheelRadius * 0.6,
    halfWidth: bike ? 0.34 : tuning.halfExtents.z + 0.24,
  };
}

export function createLateral(z = 0): Lateral {
  return { z, vz: 0, heading: 0, yawRate: 0, roll: 0, upset: 0, spin: 0, spinSide: 1, guard: 0, slide: 0, over: 0 };
}

export function resetLateral(state: Lateral, z: number, guard: number): void {
  Object.assign(state, createLateral(z), { guard });
}

export interface SteerInput {
  /** -1 is left, 1 is right. */
  steer: number;
  /** Speed along the course in m/s. */
  speed: number;
  maxSpeed: number;
  grounded: boolean;
  grip: number;
  /** Direction of the road, as sideways metres for each metre forward. */
  road: number;
  /** 0 to 1. How far a released wheel follows the road by itself. */
  assist: number;
  /** Edges that turn a vehicle back. */
  min: number;
  max: number;
}

/** Steering left in the air. Enough to line up a landing, not enough to change lanes. */
const AIR_STEER = 0.16;
/** Share of the speed a full turn costs each second, and what a slide adds. */
const TURN_DRAG = 0.05;
const SLIDE_DRAG = 0.34;
const CALM_PER_SECOND = 0.85;
export const SPIN_SECONDS = 0.85;
const SPIN_DRAG = 0.85;
const BANK_SOFT = 1.1;
const GRAVITY_SHARE = 1 / 18;

/** One step of 1/60 s. Returns the share of the forward speed that turning, sliding, or spinning takes away in it. */
export function stepLateral(state: Lateral, handling: Handling, input: SteerInput, dt: number): number {
  state.guard = Math.max(0, state.guard - dt);
  state.upset = Math.max(0, state.upset - CALM_PER_SECOND * dt);
  const pace = clamp(Math.abs(input.speed) / Math.max(1, input.maxSpeed), 0, 1.2);
  const forward = Math.max(0, input.speed);
  let drag = 0;

  if (state.spin > 0) {
    state.spin = Math.max(0, state.spin - dt);
    if (state.spin === 0) state.upset = 0.3;
    drag += SPIN_DRAG;
  }

  if (input.grounded) {
    const wheel = state.spin > 0 ? 0 : clamp(input.steer, -1, 1) * (1 - 0.55 * state.upset);
    const reach = handling.turnSlow + (handling.turnFast - handling.turnSlow) * Math.min(1, pace);
    // A released wheel lets the nose come back to the road. With the assist off it only comes back to straight ahead.
    const road = Math.atan(input.road) * input.assist * (1 - Math.abs(wheel) * 0.5);
    const target = road + wheel * reach;
    const stiff = handling.response * handling.response;
    state.yawRate += ((target - state.heading) * stiff - state.yawRate * 2 * handling.response) * dt;
    state.heading += state.yawRate * dt;
    const wanted = Math.tan(clamp(state.heading, -0.9, 0.9)) * forward;
    const hold = handling.grip * input.grip * (state.spin > 0 ? 0.35 : 1);
    const need = (wanted - state.vz) / dt;
    const given = clamp(need, -hold, hold);
    state.vz += given * dt;
    state.slide += (clamp(Math.abs(need) / Math.max(1, hold) - 1, 0, 1) - state.slide) * Math.min(1, dt * 10);
    drag += TURN_DRAG * Math.abs(wheel) * pace + SLIDE_DRAG * state.slide * pace;
    const pull = given * GRAVITY_SHARE;
    state.roll += (pull * 0.34 - state.roll) * Math.min(1, dt * 7);
  } else {
    state.vz += clamp(input.steer, -1, 1) * handling.grip * AIR_STEER * dt;
    state.yawRate *= Math.exp(-2 * dt);
    state.heading += state.yawRate * dt;
    state.slide *= Math.exp(-6 * dt);
    state.roll *= Math.exp(-1.5 * dt);
  }

  state.z += state.vz * dt;
  // The bank pushes back before it stops anybody, so a vehicle slides along it and is never caught by it.
  const over = state.z > input.max - BANK_SOFT ? state.z - (input.max - BANK_SOFT) : state.z < input.min + BANK_SOFT ? state.z - (input.min + BANK_SOFT) : 0;
  if (over !== 0) {
    state.vz -= over * 34 * dt;
    if (Math.sign(state.vz) === Math.sign(over)) state.vz *= Math.exp(-5 * dt);
    drag += 0.25 * Math.min(1, Math.abs(over));
  }
  if (state.z > input.max || state.z < input.min) {
    state.z = clamp(state.z, input.min, input.max);
    if (Math.sign(state.vz) === Math.sign(over)) state.vz = -state.vz * 0.15;
  }
  return Math.min(1, drag) * dt;
}

/** Sideways tilt of the picture. A car leans out of a bend on its springs, a bike into it, and a wreck lies on its side. */
export function rollAngle(state: Lateral, bike: boolean): number {
  const lean = state.roll * (bike ? 2.4 : -0.4);
  return state.over > 0 ? lean + state.spinSide * 1.5 * (1 - (1 - state.over) ** 2) : lean;
}

/** Angle of the picture during a spin: one full turn, quick at first. */
export function spinAngle(state: Lateral): number {
  if (state.spin <= 0) return 0;
  const t = 1 - state.spin / SPIN_SECONDS;
  return state.spinSide * Math.PI * 2 * (1 - (1 - t) ** 2);
}
