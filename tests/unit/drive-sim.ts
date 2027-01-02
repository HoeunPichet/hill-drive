import RAPIER from '@dimforge/rapier3d-compat';
import { CHUNK_LENGTH, MEDAL_COINS, VEHICLES } from '../../src/shared/config';
import { damp } from '../../src/shared/math';
import type { BiomeId, ModeId, RunEndReason, VehicleId, VehicleTuning } from '../../src/shared/types';
import {
  applyDrive,
  applyStuckRecovery,
  clampVehicleSpeed,
  constrainPlanar,
  groundedCount,
  isFlying,
  isGrounded,
  pitchFromPose,
  reacquireWheelContact,
  readPose,
  settleTouchdown,
  travelSpeed,
  spawnVehicle,
  upYFromPose,
  wheelspin,
  type Touchdown,
} from '../../src/game/physics/vehicle';
import { spawnObstacleBody, stepFerryBody } from '../../src/game/physics/obstacleBody';
import { BIOMES } from '../../src/game/terrain/biomes';
import { buildSideRoad, onSideRoad, roadHeightAt } from '../../src/game/terrain/sideRoad';
import { buildChunkMesh } from '../../src/game/terrain/mesh';
import { obstacleIsFair, type Obstacle } from '../../src/game/terrain/obstacles';
import { boundedGrip, surfaceProfile } from '../../src/game/terrain/surfaces';
import { weatherAt } from '../../src/game/terrain/weather';
import { eventGripScale } from '../../src/game/events/director';
import { medalForTime, medalTimes, MODES } from '../../src/game/modes/modes';
import { courseObstacles, encountersForCourse, hazardEventsFromEncounters, jumpsFromEncounters } from '../../src/game/joy/director';
import { createGoalTracker, goalPace, stepGoals, ENCOUNTER_RUSH } from '../../src/game/joy/goals';
import { applyPickupRewards, createRun, finalizeRun, noteAirVelocity, updateRunProgress } from '../../src/game/gameplay/run';
import { collectNearby, pickupsForChunk, type Pickup } from '../../src/game/gameplay/pickups';
import { updateFlow } from '../../src/game/gameplay/flow';
import { awardRushGoal, createRush, rushAirScale, rushEnabledForMode, rushEngineScale, rushSpeedCap, rushTopScale, updateRush } from '../../src/game/gameplay/rush';
import { abilityDriveMods, createAbility, updateAbility } from '../../src/game/gameplay/ability';
import { addFuel } from '../../src/game/gameplay/fuel';
import { buildRoute, forkAt, FORK_LENGTH, onRoute, openCaches, routePay, ROUTE_RISKY_GRIP, ROUTE_ROADS } from '../../src/game/uncharted/routes';
import type { RidgeTheme } from '../../src/game/joy/themes';
import type { RouteChoice } from '../../src/game/uncharted/state';
import type { ScoreBreakdown } from '../../src/game/gameplay/economy';

const DT = 1 / 60;

export interface SoloView {
  x: number;
  speed: number;
  maxSpeed: number;
  pitch: number;
  /** How fast the nose turns, in rad/s. */
  turning: number;
  grounded: boolean;
  airTime: number;
  slip: number;
  vy: number;
  y: number;
  grip: number;
  fuelRatio: number;
  rushReady: boolean;
  height: (x: number) => number;
  slope: (x: number) => number;
  /** The next goal zone: what it asks for and where. */
  goal: { kind: string; startX: number; endX: number; targetRatio: number } | null;
  obstacles: Obstacle[];
}

export interface SoloInput {
  throttle: number;
  brake: number;
  rush?: boolean;
}

export type SoloDriver = (view: SoloView, step: number) => SoloInput;

export interface SoloResult {
  time: number;
  distance: number;
  reason: RunEndReason | 'timeout';
  score: ScoreBreakdown;
  fuelLeft: number;
  flowPeak: number;
  cleanLandings: number;
  hardLandings: number;
  flips: number;
  goals: number;
  goalsSeen: number;
  rushes: number;
  spinShare: number;
  airShare: number;
  topShare: number;
  coins: number;
  coinsOffered: number;
  /** Sum of the speed shares lost to bad landings. */
  scrubs: number;
  /** Landings that earned a push. */
  perfects: number;
  peakAir: number;
  cargo: number;
  /** Goals by kind. */
  kinds: Record<string, { cleared: number; seen: number }>;
  touchdowns: (Touchdown & { x: number; speed: number })[];
  /** What each fork paid and cost, for a run with a `route`. */
  routes: { coins: number; seconds: number; held: boolean; passed: boolean }[];
}

/**
 * A solo run without a browser. It follows Game.stepPhysics(): the same pedals, grip zones, weather, obstacles, pickups,
 * fuel, goals, Rush, and scoring. A run ends the way it ends in the game.
 */
export function driveSolo(options: {
  seed: number;
  biome: BiomeId;
  mode: ModeId;
  vehicle: VehicleId;
  tuning?: VehicleTuning;
  driver: SoloDriver;
  finish?: number | null;
  allowJumps?: boolean;
  fixedCourse?: boolean;
  gravity?: number;
  startFuelRatio?: number;
  /** Rush charge on the start line. */
  startRush?: number;
  /** Presses the vehicle's ability whenever it is charged and the wheels are down. */
  useAbility?: boolean;
  skipFuel?: boolean;
  weather?: 'gust' | 'haze';
  maxSeconds?: number;
  /** Picks the same answer at every fork of an Endless run. */
  route?: RouteChoice;
  theme?: RidgeTheme;
  onStep?: (view: SoloView, input: SoloInput) => void;
}): SoloResult {
  const { seed, biome, mode, driver } = options;
  const tuning = options.tuning ?? VEHICLES[options.vehicle];
  const finish = options.finish === undefined ? MODES[mode].finishDistance : options.finish;
  const world = new RAPIER.World({ x: 0, y: options.gravity ?? -18, z: 0 });
  world.timestep = DT;
  const roads = options.route && ROUTE_ROADS[options.route]
    ? [0, 1, 2].map((i) => buildSideRoad(ROUTE_ROADS[options.route!]!, forkAt(i), forkAt(i) + FORK_LENGTH, seed, biome, mode)) : [];
  const roadOn = (x: number) => roads.find((road) => onSideRoad(road, x)) ?? null;
  const offTrail = (x: number) => roads.some((road) => x > road.startX + 12 && x < road.endX - 8);
  const ground = (x: number) => roadHeightAt(x, seed, biome, mode, roadOn(x));
  const allEncounters = encountersForCourse(seed, biome, mode, { distance: finish, fixedCourse: options.fixedCourse, allowJumps: options.allowJumps, theme: options.theme });
  const encounters = allEncounters.filter((item) => roads.every((road) => item.endX <= road.startX || item.startX >= road.endX));
  const courseJumps = jumpsFromEncounters(allEncounters, seed, mode, Boolean(options.allowJumps)).filter((jump) => !offTrail(jump.x));
  const taken = [...encounters, ...courseJumps.map((jump) => ({ startX: jump.x - jump.hx, endX: jump.x + jump.hx }))];
  const routes = options.route ? [0, 1, 2].map((i) => buildRoute(options.route!, forkAt(i), seed, biome, mode, taken, roads[i] ?? null)) : [];
  encounters.push(...routes.flatMap((item) => item.goals));
  encounters.sort((a, b) => a.startX - b.startX);
  const jumps = [...courseJumps, ...routes.flatMap((item) => item.ramps)];
  const routeCoins = routes.map(() => ({ coins: 0, seconds: 0, hard: 0, held: false, passed: false }));
  for (const jump of jumps) spawnObstacleBody(RAPIER, world, jump);
  const events = hazardEventsFromEncounters(encounters);
  const chunks = new Map<number, { body: RAPIER.RigidBody; extra: RAPIER.RigidBody[] }>();
  const ferries: { body: RAPIER.RigidBody; obstacle: Obstacle; chunk: number }[] = [];
  const obstacles: Obstacle[] = [...jumps];
  const pickups: Pickup[] = [];
  let coinsOffered = 0;
  const sync = (x: number) => {
    const center = Math.floor(x / CHUNK_LENGTH);
    for (let i = Math.max(0, center - 1); i <= center + 3; i += 1) {
      if (chunks.has(i)) continue;
      const mesh = buildChunkMesh(i, seed, biome, mode, roads.find((road) => (i + 1) * CHUNK_LENGTH > road.startX && i * CHUNK_LENGTH < road.endX) ?? null);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.trimesh(mesh.colliderVertices, mesh.colliderIndices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(1.05 * BIOMES[biome].grip),
        body,
      );
      const extra: RAPIER.RigidBody[] = [];
      for (const obstacle of courseObstacles(i, seed, biome, mode, jumps)) {
        if (offTrail(obstacle.x) && obstacle.kind !== 'jump') continue;
        if (!obstacle.solid || obstacle.kind === 'jump' || !obstacleIsFair(obstacle, seed, biome, mode)) continue;
        if (options.route === 'safe' && routes.some((item) => onRoute(item, obstacle.x))) continue;
        const made = spawnObstacleBody(RAPIER, world, obstacle);
        extra.push(made);
        obstacles.push(obstacle);
        if (obstacle.kind === 'ferry') ferries.push({ body: made, obstacle, chunk: i });
      }
      chunks.set(i, { body, extra });
      const found = pickupsForChunk(i, seed, biome, mode).filter((item) => !offTrail(item.x));
      coinsOffered += found.filter((item) => item.kind === 'coin').length;
      pickups.push(...(options.skipFuel ? found.filter((item) => item.kind !== 'fuel') : found));
      for (const item of routes) pickups.push(...item.pickups.filter((pickup) => pickup.kind !== 'cache' && Math.floor(pickup.x / CHUNK_LENGTH) === i));
    }
    for (const [i, entry] of chunks) {
      if (i >= center - 2) continue;
      world.removeRigidBody(entry.body);
      for (const body of entry.extra) world.removeRigidBody(body);
      chunks.delete(i);
      for (let f = ferries.length - 1; f >= 0; f -= 1) if (ferries[f]!.chunk === i) ferries.splice(f, 1);
      while (obstacles.length > 0 && obstacles[0]!.x < x - 60) obstacles.shift();
      while (pickups.length > 0 && pickups[0]!.x < x - 30) pickups.shift();
    }
  };
  sync(6);
  const vehicle = spawnVehicle(RAPIER, world, tuning, 6, ground(6) + 1.35 + (tuning.archetype === 'monster' ? 0.2 : tuning.wheelCount === 2 ? 0.18 : 0));
  const run = createRun('solo-sim', seed, tuning.fuelCapacity, biome, mode, finish);
  if (options.startFuelRatio) run.fuel.fuel = run.fuel.capacity * options.startFuelRatio;
  const rush = createRush(rushEnabledForMode(mode), options.startRush);
  const ability = createAbility(options.vehicle, Boolean(options.useAbility));
  const goals = createGoalTracker();
  const kinds: SoloResult['kinds'] = {};
  let cleared = 0;
  let attempted = 0;
  let throttle = 0;
  let brake = 0;
  let stuck = 0;
  let landings = 0;
  let spin = 0;
  let air = 0;
  let fast = 0;
  let scrubs = 0;
  let perfects = 0;
  const touchdowns: SoloResult['touchdowns'] = [];
  let sim = 0;
  const limit = Math.round((options.maxSeconds ?? 420) * 60);
  let step = 0;
  for (; step < limit && !run.ended; step += 1) {
    const pose = readPose(vehicle);
    sync(pose.x);
    const surface = surfaceProfile(pose.x, seed, biome);
    const weather = weatherAt(pose.x, seed, biome, options.weather ?? null);
    const grip = boundedGrip(surface.grip * BIOMES[biome].grip * weather.gripMul) * eventGripScale(events, pose.x) * (options.route === 'risky' && routes.some((item) => onRoute(item, pose.x)) ? ROUTE_RISKY_GRIP : 1);
    const nextGoal = encounters.find((item) => item.endX > pose.x);
    const view: SoloView = {
      x: pose.x,
      y: pose.y,
      speed: travelSpeed(vehicle),
      maxSpeed: tuning.maxSpeed,
      pitch: pitchFromPose(pose),
      turning: vehicle.body.angvel().z,
      grounded: isGrounded(vehicle),
      airTime: vehicle.airTime,
      slip: wheelspin(vehicle),
      vy: vehicle.body.linvel().y,
      grip,
      fuelRatio: run.fuel.fuel / run.fuel.capacity,
      rushReady: rush.ready,
      height: ground,
      slope: (x) => (ground(x + 0.5) - ground(x - 0.5)),
      goal: nextGoal ? { kind: nextGoal.kind, startX: nextGoal.startX, endX: nextGoal.endX, targetRatio: nextGoal.targetRatio } : null,
      obstacles,
    };
    const input = driver(view, step);
    options.onStep?.(view, input);
    throttle = damp(throttle, input.throttle, 15, DT);
    brake = damp(brake, input.brake, 18, DT);
    const mods = abilityDriveMods(ability, (ground(pose.x + 0.5) - ground(pose.x - 0.5)), isGrounded(vehicle));
    applyDrive(vehicle, throttle, brake, DT, grip, surface.rolling * weather.rollingMul, {
      engine: rushEngineScale(rush) * mods.engine, top: rushTopScale(rush), air: rushAirScale(rush) * mods.air, grip: mods.grip, wheelie: mods.wheelie, fuelled: run.fuel.fuel > 0,
    });
    sim += DT;
    for (const ferry of ferries) stepFerryBody(ferry.body, ferry.obstacle, sim);
    vehicle.controller.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
    const touchdown = settleTouchdown(vehicle);
    if (touchdown && touchdown.lost > 0) scrubs += touchdown.lost;
    if (touchdown?.perfect) perfects += 1;
    if (touchdown && touchdown.airTime > 0.2) touchdowns.push({ ...touchdown, x: readPose(vehicle).x, speed: travelSpeed(vehicle) });
    constrainPlanar(vehicle);
    clampVehicleSpeed(vehicle, rushSpeedCap(tuning.maxSpeed + 3.2, rush));
    reacquireWheelContact(vehicle, ground(readPose(vehicle).x));
    const next = readPose(vehicle);
    const speed = travelSpeed(vehicle);
    const grounded = isGrounded(vehicle);
    const near = next.y - ground(next.x) < 1.15;
    stuck = run.fuel.fuel > 0 && throttle > 0.45 && (grounded || near) && Math.abs(speed) < 0.55 && upYFromPose(next) > 0.55 ? stuck + DT : 0;
    if (stuck >= 0.9) {
      applyStuckRecovery(vehicle);
      stuck = 0;
    }
    const vy = vehicle.body.linvel().y;
    run.road = roadOn(next.x);
    noteAirVelocity(run, vy);
    const got = collectNearby(pickups, next.x, next.y, run.collectedIds);
    const at = routes.findIndex((item) => onRoute(item, next.x));
    const pay = at >= 0 ? routePay(options.route!) : routePay(null);
    if (got.coins || got.fuel) applyPickupRewards(run, got.coins * pay.coins, got.fuel);
    for (let i = 0; i < routes.length; i += 1) {
      const row = routeCoins[i]!;
      if (row.passed || next.x < routes[i]!.startX) { row.hard = run.hardLandings; row.held = row.passed && row.held; continue; }
      if (next.x < routes[i]!.endX) { row.coins += got.coins * pay.coins + openCaches(routes[i]!, next.x, speed, run.collectedIds).coins; row.seconds += DT; continue; }
      row.passed = true;
      row.held = options.route === 'risky' && run.hardLandings === row.hard;
    }
    const airBefore = run.airborne ? run.airTimer : 0;
    updateRunProgress(run, next.x, next.y, pitchFromPose(next), upYFromPose(next), speed, grounded, throttle, DT, tuning.fuelBurnRate, groundedCount(vehicle), vy, tuning.wheelCount === 2 ? 1 : 2, { flying: isFlying(vehicle), touchdown }, wheelspin(vehicle));
    updateFlow(run.flow, {
      speed, grounded, flying: isFlying(vehicle) && upYFromPose(next) > 0.2, throttle, pitch: pitchFromPose(next), distance: run.distance,
      cleanLanding: run.cleanLandings > landings, slipping: wheelspin(vehicle) > 0.12, dt: DT,
    });
    landings = run.cleanLandings;
    updateRush(rush, {
      dt: DT, distance: run.distance, speed, grounded, throttle, cleanLandings: run.cleanLandings, flips: run.flips,
      landedAirTime: grounded ? airBefore : 0, activate: Boolean(input.rush) && rush.ready, paused: false,
    });
    updateAbility(ability, { dt: DT, distance: run.distance, speed, throttle, activate: grounded, paused: false });
    const outcome = stepGoals(goals, encounters, { dt: DT, x: next.x, speed, maxSpeed: goalPace(tuning), throttle, cleanLandings: run.cleanLandings, slip: wheelspin(vehicle), hardLandings: run.hardLandings, air: run.airborne ? run.airTimer : 0 });
    if (outcome) {
      const kind = (kinds[outcome.encounter.kind] ??= { cleared: 0, seen: 0 });
      kind.seen += 1;
      if (outcome.cleared) kind.cleared += 1;
      attempted += 1;
      if (outcome.cleared) {
        cleared += 1;
        const paid = Math.round((outcome.coins ?? 0) * pay.goals);
        run.goalCoins += paid;
        if (at >= 0) routeCoins[at]!.coins += paid;
        if (outcome.fuel > 0) addFuel(run.fuel, outcome.fuel);
        awardRushGoal(rush, ENCOUNTER_RUSH);
      }
    }
    if (wheelspin(vehicle) > 0.12) spin += 1;
    if (!grounded) air += 1;
    if (speed > tuning.maxSpeed * 0.9) fast += 1;
  }
  const score = finalizeRun(run);
  if (run.reason === 'finish' && !options.fixedCourse) {
    score.totalAward += MEDAL_COINS[medalForTime(mode, run.elapsed, medalTimes(mode, biome, options.vehicle))];
  }
  world.free();
  return {
    time: run.elapsed, distance: run.distance, reason: run.reason ?? 'timeout', score, fuelLeft: run.fuel.fuel, flowPeak: run.flow.peak,
    cleanLandings: run.cleanLandings, hardLandings: run.hardLandings, flips: run.flips, goals: cleared, goalsSeen: attempted, rushes: rush.activations,
    spinShare: spin / Math.max(1, step), airShare: air / Math.max(1, step), topShare: fast / Math.max(1, step), coins: run.coins, coinsOffered, scrubs, perfects, peakAir: run.peakAir, cargo: run.cargo, touchdowns, routes: routeCoins, kinds,
  };
}

/** What the report's tester did: the throttle stays down from start to finish. */
export const gasOnly: SoloDriver = () => ({ throttle: 1, brake: 0 });

/**
 * Somebody who has learned the game: matches the slope in the air, feathers a spinning wheel, lifts before a sharp crest,
 * and spends Rush on climbs. It reacts a tenth of a second late and uses the pedals the way a thumb or a key does.
 */
export function skilled(options: { crest?: number; fuelSaver?: boolean; rush?: boolean; feather?: number; air?: boolean } = {}): SoloDriver {
  const crest = options.crest ?? 99;
  const feather = options.feather ?? 0.6;
  let hold = 0;
  let last: SoloInput = { throttle: 1, brake: 0 };
  return (view) => {
    hold -= 1;
    if (hold > 0) return last;
    hold = view.grounded ? 5 : 3;
    last = decide(view);
    return last;
  };
  function decide(view: SoloView): SoloInput {
    if (!view.grounded && view.airTime > 0.05 && options.air !== false) {
      const drop = Math.max(0, view.y - view.height(view.x) - 0.8);
      const fall = (view.vy + Math.sqrt(Math.max(0, view.vy * view.vy + 36 * drop))) / 18;
      const target = Math.atan(view.slope(view.x + view.speed * Math.min(1.2, Math.max(0, fall))));
      const error = target - view.pitch - view.turning * Math.min(0.35, fall);
      if (error > 0.08) return { throttle: 1, brake: 0 };
      // Off the brake again before the wheels touch.
      if (error < -0.08 && fall > 0.14) return { throttle: 0, brake: 1 };
      return { throttle: fall < 0.14 ? 1 : 0, brake: 0 };
    }
    // The fastest speed at which the road ahead keeps the wheels down, from how quickly it bends away.
    let limit = Infinity;
    for (let d = 2; d <= 26; d += 1.5) {
      const bend = (view.slope(view.x + d - 2) - view.slope(view.x + d + 2)) / 4;
      if (bend <= 0.01) continue;
      const safe = Math.sqrt((18 * crest) / bend);
      limit = Math.min(limit, Math.sqrt(safe * safe + 2 * 8 * Math.max(0, d - 2)));
    }
    if (view.speed > limit + 1.5) return { throttle: 0, brake: 1 };
    if (view.speed > limit) return { throttle: 0, brake: 0 };
    const slope = view.slope(view.x);
    const goal = view.goal;
    const ahead = goal ? goal.startX - view.x : Infinity;
    const speedGoal = goal != null && (goal.kind === 'technical' || goal.kind === 'shortcut' || goal.kind === 'rival');
    // Rush is kept for a speed goal that is close, and otherwise spent where the road climbs.
    const spend = speedGoal && ahead < 90 ? ahead < 24 : view.slope(view.x + 5) > -0.02;
    const rush = options.rush !== false && view.rushReady && spend;
    const slippery = goal?.kind === 'hazard' && ahead < 4;
    if (goal?.kind === 'scenic' && ahead < 2 && view.speed > 9) return { throttle: 0, brake: 0 };
    const throttle = slippery ? (view.slip > 0.05 ? 0.2 : 0.55) : view.slip > 0.3 && view.grip < 0.8 ? feather : 1;
    if (!options.fuelSaver) return { throttle, brake: 0, rush };
    const coast = slope < -0.05 && view.speed > view.maxSpeed * 0.6;
    return { throttle: coast ? 0 : Math.min(throttle, slope > 0.05 ? 0.9 : 0.72), brake: 0, rush };
  }
}

/** A new player who has been told one thing: ease off. Three quarters throttle, and level in the air. */
export function careful(): SoloDriver {
  return skilledWith({ crest: 1, rush: false, feather: 0.6 }, 0.75);
}

function skilledWith(options: Parameters<typeof skilled>[0], cap: number): SoloDriver {
  const drive = skilled(options);
  return (view, step) => {
    const input = drive(view, step);
    return view.grounded ? { ...input, throttle: Math.min(cap, input.throttle) } : input;
  };
}

/**
 * Until V15 these routes were driven with the throttle held down. Crests are sharp past 90 m now, so a vehicle that never
 * lifts can end on its roof, and a fair route is one that a careful new driver finishes: three quarters throttle, level in
 * the air, no Rush. Practice and the career courses still have to work with the throttle held (see v15-driving.test.ts).
 */
export function driveCarefully(
  tuning: VehicleTuning,
  seed: number,
  biome: BiomeId,
  targetX: number,
  mode: ModeId = 'adventure',
): { x: number; stuck: boolean; minClearance: number } {
  let minClearance = Number.POSITIVE_INFINITY;
  const run = driveSolo({
    seed, biome, mode, vehicle: tuning.id, tuning, driver: careful(), finish: targetX - 6, maxSeconds: 150,
    onStep: (view) => { minClearance = Math.min(minClearance, view.y - view.height(view.x)); },
  });
  return { x: run.distance + 6.001, stuck: run.reason !== 'finish', minClearance };
}
