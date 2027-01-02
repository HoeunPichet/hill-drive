import type { BiomeId, VehicleTuning } from '../../shared/types';
import { clamp } from '../../shared/math';
import { BANK_Z, corridorAt, type Boulder, type Corridor } from '../terrain/corridor';
import { jumpWorldProfile, type Obstacle } from '../terrain/obstacles';
import { draftBehind, solveContacts, solveStone, type Entangled, type Hit, type Racer } from './contact';
import { createLateral, handlingOf, stepLateral } from './steering';
import { constrainPlanar, isGrounded, readPose, type VehicleHandles } from './vehicle';

/** A vehicle that can be steered: its rigid body in the plane, and its state across the road. */
export interface Steered {
  vehicle: VehicleHandles;
  racer: Racer;
  tuning: VehicleTuning;
  /** Wheel after smoothing, -1 to 1. */
  wheel: number;
  /** 0 to 1. Calm air behind somebody. */
  draft: number;
}

export interface SteerPlace {
  seed: number;
  biome: BiomeId;
  ground: (x: number) => number;
  /** The road the vehicle is on, where that is not the trail: a side road is narrow and has no verge. */
  lane?: (x: number) => Corridor & { bank: number };
}

function laneOf(place: SteerPlace, x: number): Corridor & { bank?: number } {
  return place.lane ? place.lane(x) : corridorAt(x, place.seed, place.biome);
}

/** A verge holds less and rolls harder than the road. It is a price and never a trap. */
const VERGE_GRIP = 0.82;
const VERGE_ROLLING = 2.6;
/** A wall is what stands this much higher than the underside of a vehicle beside it. */
const WALL_STEP = 0.4;

export function createSteered(id: string, vehicle: VehicleHandles, tuning: VehicleTuning, z: number): Steered {
  const pose = readPose(vehicle);
  return {
    vehicle,
    tuning,
    wheel: 0,
    draft: 0,
    racer: { id, x: pose.x, y: pose.y, vx: 0, mass: tuning.mass, lateral: createLateral(z), handling: handlingOf(tuning), dvx: 0, dx: 0 },
  };
}

function readRacer(item: Steered): void {
  const at = item.vehicle.body.translation();
  item.racer.x = at.x;
  item.racer.y = at.y;
  item.racer.vx = item.vehicle.body.linvel().x;
}

/** What the ground beside the road does to grip and rolling. */
export function vergeAt(item: Steered, place: SteerPlace): { grip: number; rolling: number } {
  const { center, half } = laneOf(place, item.racer.x);
  const off = clamp((Math.abs(item.racer.lateral.z - center) - half) / 2, 0, 1);
  return { grip: 1 - (1 - VERGE_GRIP) * off, rolling: 1 + (VERGE_ROLLING - 1) * off };
}

/** Turns the wheel and moves the vehicle across the road. Runs before the physics step, after the pedals. */
export function steerStep(item: Steered, wanted: number, options: { place: SteerPlace; grip: number; assist: number; rate: number }, dt: number): void {
  readRacer(item);
  const { racer, vehicle, tuning } = item;
  item.wheel += (wanted - item.wheel) * (1 - Math.exp(-options.rate * dt));
  const width = racer.handling.halfWidth;
  const at = racer.x + racer.vx * 0.12;
  const bank = laneOf(options.place, racer.x).bank ?? BANK_Z;
  const lost = stepLateral(racer.lateral, racer.handling, {
    steer: item.wheel,
    speed: racer.vx,
    maxSpeed: tuning.maxSpeed,
    grounded: isGrounded(vehicle),
    grip: options.grip,
    road: (laneOf(options.place, at + 1).center - laneOf(options.place, at - 1).center) / 2,
    assist: options.assist,
    min: -bank + width,
    max: bank - width,
  }, dt);
  if (lost > 0) {
    const v = vehicle.body.linvel();
    vehicle.body.setLinvel({ x: v.x * (1 - lost), y: v.y, z: 0 }, true);
  }
}

function topAt(jump: Obstacle, x: number): number {
  const profile = jumpWorldProfile(jump);
  for (let i = 1; i < profile.length - 2; i += 1) {
    const a = profile[i - 1]!;
    const b = profile[i]!;
    if (x >= a.x && x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / Math.max(0.01, b.x - a.x);
  }
  return Number.NEGATIVE_INFINITY;
}

/** The flank of a jump is a wall for whoever drives beside it. Without this a vehicle could slide into solid ground. */
function keepOutOfJumps(item: Steered, jumps: readonly Obstacle[]): void {
  const { racer, tuning } = item;
  const { lateral, handling } = racer;
  for (const jump of jumps) {
    if (jump.kind !== 'jump' || Math.abs(racer.x - jump.x) > jump.hx + 1.4) continue;
    const reach = jump.hz + handling.halfWidth;
    const from = lateral.z - jump.z;
    if (Math.abs(from) >= reach) continue;
    const top = Math.max(topAt(jump, racer.x), topAt(jump, racer.x + tuning.halfExtents.x));
    if (top - (racer.y - tuning.halfExtents.y) < WALL_STEP) continue;
    // Out on the nearer side that has road. The flat line always lies on the side of the middle.
    const side = Math.abs(from) < jump.hz * 0.6 ? -Math.sign(jump.z) || 1 : Math.sign(from);
    const out = jump.z + side * (reach + 0.02);
    lateral.z += Math.max(-0.35, Math.min(0.35, out - lateral.z));
    if (lateral.vz * side < 0) lateral.vz = 0;
  }
}

/** Contact of the whole field, after the physics step. Every body keeps the speed and place the contact left it. */
export function contactStep(items: readonly Steered[], world: { place: SteerPlace; stones: readonly Boulder[]; jumps: readonly Obstacle[]; collide: boolean }, tangled: Entangled, dt: number): Hit[] {
  const racers: Racer[] = [];
  for (const item of items) {
    readRacer(item);
    item.racer.dvx = 0;
    item.racer.dx = 0;
    racers.push(item.racer);
  }
  const hits = world.collide ? solveContacts(racers, tangled, dt) : [];
  for (const item of items) {
    const { racer, vehicle, tuning } = item;
    for (const stone of world.stones) {
      if (Math.abs(stone.x - racer.x) > 4) continue;
      const top = world.place.ground(stone.x) + stone.radius * 1.15 + tuning.halfExtents.y;
      const hit = solveStone(racer, stone, top);
      if (hit) hits.push(hit);
    }
    keepOutOfJumps(item, world.jumps);
    if (racer.dvx !== 0 || racer.dx !== 0) {
      // Along the ground and not straight ahead, or a push on a climb would drive the nose into the hill.
      const slope = isGrounded(vehicle) ? (world.place.ground(racer.x + 0.6) - world.place.ground(racer.x - 0.6)) / 1.2 : 0;
      const at = vehicle.body.translation();
      const v = vehicle.body.linvel();
      vehicle.body.setTranslation({ x: at.x + racer.dx, y: at.y + racer.dx * slope, z: racer.lateral.z }, true);
      vehicle.body.setLinvel({ x: v.x + racer.dvx, y: v.y + racer.dvx * slope, z: 0 }, true);
      racer.x += racer.dx;
      racer.vx += racer.dvx;
    }
    constrainPlanar(vehicle, racer.lateral.z);
  }
  if (world.collide) for (const item of items) item.draft += (draftBehind(item.racer, racers) - item.draft) * Math.min(1, dt * 4);
  return hits;
}

/** A free place across the road for a racer that comes back: near its own line, away from stones and from everybody close by. */
export function freeLine(x: number, near: number, width: number, others: readonly Racer[], stones: readonly Boulder[], place: SteerPlace): number {
  const { center, half } = laneOf(place, x);
  let best = Number.NEGATIVE_INFINITY;
  let line = center;
  for (let i = -4; i <= 4; i += 1) {
    const z = center + (i / 4) * (half - width - 0.3);
    let room = 4;
    for (const other of others) if (Math.abs(other.x - x) < 9) room = Math.min(room, Math.abs(other.lateral.z - z) - width - other.handling.halfWidth);
    for (const stone of stones) if (stone.x > x - 3 && stone.x < x + 20) room = Math.min(room, Math.abs(stone.z - z) - width - stone.radius);
    const score = Math.min(1.2, room) * 4 - Math.abs(z - near) * 0.25;
    if (score > best) {
      best = score;
      line = z;
    }
  }
  return line;
}
