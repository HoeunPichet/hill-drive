import type { BiomeId, ModeId } from '../../shared/types';
import type { Pickup } from '../gameplay/pickups';
import { goalEncounter, type Encounter } from '../joy/director';
import { roadHeightAt, roadSlopeAt, SIDE_HALF_WIDTH, SIDE_PART, sideRoadZ, type SideRoad, type SideRoadKind } from '../terrain/sideRoad';
import { jumpObstacle, JUMP_LENGTH, type Obstacle } from '../terrain/obstacles';
import { hash2 } from '../terrain/rng';
import type { RouteChoice } from './state';

/** The one junction of an expedition stage. It pauses the run. */
export const JUNCTION_DISTANCE = 60;
/** Metres from the junction to the place where the roads part. */
export const JUNCTION_LEAD = 12;
/** A side road shorter than this would have no room to leave the trail and come back. */
const MIN_ROAD = 190;
/**
 * Free Endless Adventure asks again and again, and the road does not stop for it. The roads part here: the trail goes on, a
 * ridge climbs above it, and an old road sinks below it. They meet again after FORK_LENGTH metres.
 */
export const FORK_FIRST = 300;
export const FORK_SPACING = 600;
export const FORK_LENGTH = 300;
/** Metres before a fork at which the choice opens. */
export const FORK_NOTICE = 75;
/** The start of a route stays clear, so a late choice never builds something under the wheels. */
const ROUTE_CLEAR = 34;

export interface RoutePreview {
  id: RouteChoice;
  title: string;
  risk: string;
  reward: string;
  blurb: string;
}

export const ROUTE_PREVIEWS: RoutePreview[] = [
  { id: 'safe', title: 'Marked trail', risk: 'Low', reward: 'A fuel can', blurb: 'Stays on the trail. The crew cleared the rocks and logs, and a full can stands halfway.' },
  { id: 'risky', title: 'Ridge line', risk: 'High', reward: 'Double coins, richer goals', blurb: 'Climbs above the trail to launch ramps with coins over them. The ground is loose and the only fuel can stands at the far end. Coins count double, and a stretch without a hard landing adds 25.' },
  { id: 'explore', title: 'Old road', risk: 'Medium', reward: 'Caches and hidden places', blurb: 'Sinks below the trail, where nobody drives any more. Caches beside the road open only when you roll past slowly, and some places are on no map.' },
];

export function routePreview(id: RouteChoice): RoutePreview {
  return ROUTE_PREVIEWS.find((item) => item.id === id) ?? ROUTE_PREVIEWS[0]!;
}

export const ROUTE_COLORS: Record<RouteChoice, number> = { safe: 0x5fbf72, risky: 0xff7a2e, explore: 0x4fb4e6 };

/** The road each choice drives on. The marked trail is the course itself. */
export const ROUTE_ROADS: Record<RouteChoice, SideRoadKind | null> = { safe: null, risky: 'ridge', explore: 'old' };

/** Every coin on the ridge line counts this many times, and a trail goal there pays this much more. */
export const RIDGE_COINS = 2;
export const RIDGE_GOALS = 1.4;
/** For a ridge line without a hard landing. It is what a driver gives up by holding the gas over both ramps. */
export const RIDGE_HELD = 25;

export function routePay(choice: RouteChoice | null): { coins: number; goals: number } {
  return choice === 'risky' ? { coins: RIDGE_COINS, goals: RIDGE_GOALS } : { coins: 1, goals: 1 };
}

export const ROUTE_RISKY_GRIP = 0.88;
const SAFE_FUEL = 18;
const RIDGE_FUEL = 24;
const OLD_FUEL = 26;
const ARC_COINS = 5;
/** Coins in one line along the ridge. */
const LINE_COINS = 11;
/** Coins in one cache. Stopping for all three pays less than a clean ridge line and more than the marked trail. */
export const CACHE_COINS = 15;
export const CACHE_SPEED = 5.5;
export const CACHE_REACH = 3;

export interface ActiveRoute {
  choice: RouteChoice;
  /** World x of the fork. */
  startX: number;
  endX: number;
  ramps: Obstacle[];
  pickups: Pickup[];
  /** The road beside the trail, or null where the choice stays on it. */
  road: SideRoad | null;
  /** Goals that belong to this road. */
  goals: Encounter[];
}

export function forkAt(index: number): number {
  return 6 + FORK_FIRST + index * FORK_SPACING;
}

/** Where the side roads of a junction run, or null when the finish leaves no room for them. */
export function junctionRoad(finishX: number | null): { startX: number; endX: number } | null {
  const startX = 6 + JUNCTION_DISTANCE + JUNCTION_LEAD;
  const endX = Math.min(startX + FORK_LENGTH, (finishX ?? Infinity) - 16);
  return endX - startX >= MIN_ROAD ? { startX, endX } : null;
}

export function forkLengthEnd(startX: number): number {
  return startX + FORK_LENGTH;
}

function rough(x: number, length: number, slope: (x: number) => number): { worst: number; climb: number } {
  let worst = 0;
  let climb = 0;
  for (let dx = 0; dx <= length; dx += 3) {
    const grade = slope(x + dx);
    worst = Math.max(worst, Math.abs(grade));
    climb = Math.max(climb, grade);
  }
  return { worst, climb };
}

/** Coins on the path of a vehicle that leaves the lip at speed. Rolling over the edge misses most of them. */
export function coinArc(ramp: Obstacle, over: (x: number) => number): Pickup[] {
  const lip = ramp.x - ramp.hx + JUMP_LENGTH * 0.64;
  const top = over(lip) + ramp.rise + 1.1;
  return Array.from({ length: ARC_COINS }, (_, i) => {
    const dx = 1.5 + i * 2.4;
    return { id: `rc-${ramp.id}-${i}`, kind: 'coin' as const, x: lip + dx, y: Math.max(over(lip + dx) + 1.1, top + 0.27 * dx - 0.036 * dx * dx), z: 0, collected: false };
  });
}

/** Up to two launch ramps on ground that suits one, away from the jumps and goals the course already has. */
function riskyRamps(startX: number, endX: number, seed: number, biome: BiomeId, mode: ModeId, road: SideRoad | null, taken: { startX: number; endX: number }[]): Obstacle[] {
  const ramps: Obstacle[] = [];
  const slope = (x: number) => roadSlopeAt(x, seed, 0.6, biome, mode, road);
  const clear = road ? SIDE_PART + 20 : ROUTE_CLEAR;
  const half = (endX - startX - clear - 40) / 2;
  for (let part = 0; part < 2; part += 1) {
    const from = startX + clear + part * half;
    let best: number | null = null;
    let score = 0.3;
    for (let x = from; x <= from + half - 30; x += 2) {
      if (!road && taken.some((item) => x - 22 < item.endX && x + JUMP_LENGTH + 34 > item.startX)) continue;
      const runUp = rough(x - 9, 9 + JUMP_LENGTH, slope);
      const landing = rough(x + JUMP_LENGTH, 26, slope);
      if (landing.climb > 0.2) continue;
      const value = Math.max(runUp.worst, landing.worst * 0.8);
      if (value < score) {
        score = value;
        best = x;
      }
    }
    if (best == null) continue;
    const ramp = { ...jumpObstacle(best, seed, biome, mode, true, JUMP_LENGTH, (x) => roadHeightAt(x, seed, biome, mode, road)), id: `r-${Math.round(best)}` };
    if (road) {
      ramp.viewZ = sideRoadZ(road, ramp.x);
      ramp.hz = SIDE_HALF_WIDTH;
    }
    ramps.push(ramp);
  }
  return ramps;
}

/** What a choice puts on the next stretch of road. The same fork and choice always build the same route. */
export function buildRoute(
  choice: RouteChoice,
  startX: number,
  seed: number,
  biome: BiomeId,
  mode: ModeId,
  taken: { startX: number; endX: number }[],
  road: SideRoad | null = null,
): ActiveRoute {
  const endX = road?.endX ?? forkLengthEnd(startX);
  const length = endX - startX;
  const ramps = choice === 'risky' ? riskyRamps(startX, endX, seed, biome, mode, road, taken) : [];
  const pickups: Pickup[] = [];
  const mark = Math.round(startX);
  const over = (x: number) => roadHeightAt(x, seed, biome, mode, road);
  if (choice === 'safe') {
    const x = startX + length * 0.5;
    pickups.push({ id: `rf-${mark}`, kind: 'fuel', x, y: over(x) + 1.2, z: 0, collected: false, amount: SAFE_FUEL });
  }
  if (choice === 'risky') {
    for (const ramp of ramps) pickups.push(...coinArc(ramp, over));
    // The ridge pays along the whole way, not only over the ramps.
    const lines = road ? [SIDE_PART + 6, length * 0.3, length * 0.52, length * 0.74] : ramps.length < 2 ? [length * 0.6] : [];
    lines.forEach((from, line) => {
      for (let i = 0; i < (road ? LINE_COINS : ARC_COINS); i += 1) {
        const x = startX + from + i * (road ? 3.6 : 6);
        if (ramps.some((ramp) => Math.abs(ramp.x - x) < ramp.hx + 3)) continue;
        pickups.push({ id: `rl-${mark}-${line * LINE_COINS + i}`, kind: 'coin', x, y: over(x) + 1.3, z: 0, collected: false });
      }
    });
  }
  if (choice === 'explore') {
    const first = road ? SIDE_PART + 16 : ROUTE_CLEAR + 14;
    const gap = (length - first - 50) / 3;
    for (let i = 0; i < 3; i += 1) {
      const x = startX + first + i * gap + hash2(i + mark, seed + 433) * 18;
      pickups.push({ id: `rx-${mark}-${i}`, kind: 'cache', x, y: over(x) + 0.7, z: 0, collected: false, amount: CACHE_COINS });
    }
  }
  if (road && choice !== 'safe') {
    // The cans of the trail stay on the trail, so each road brings its own: late on the ridge, halfway on the old road.
    const x = startX + length * (choice === 'risky' ? 0.9 : 0.47);
    pickups.push({ id: `rf-${mark}`, kind: 'fuel', x, y: over(x) + 1.2, z: 0, collected: false, amount: choice === 'risky' ? RIDGE_FUEL : OLD_FUEL });
  }
  const goals = road && ramps[0] ? [{ ...goalEncounter(biome, 'glide', ramps[0].x - ramps[0].hx - 3), id: `rg-${mark}`, name: 'Ridge leap' }] : [];
  if (road) for (const pickup of pickups) pickup.z = sideRoadZ(road, pickup.x);
  return { choice, startX, endX, ramps, pickups, road, goals };
}

export function onRoute(route: ActiveRoute | null, x: number): boolean {
  return route != null && x >= route.startX && x < route.endX;
}

/** A cache opens for a vehicle that rolls past slowly. One that races by only hears it rattle. */
export function openCaches(route: ActiveRoute | null, x: number, speed: number, collected: Set<string>, limit = CACHE_SPEED): { coins: number; missed: boolean } {
  let coins = 0;
  let missed = false;
  if (route?.choice !== 'explore') return { coins, missed };
  for (const item of route.pickups) {
    if (item.collected || collected.has(item.id) || Math.abs(item.x - x) > CACHE_REACH) continue;
    if (Math.abs(speed) <= limit) {
      item.collected = true;
      collected.add(item.id);
      coins += item.amount ?? CACHE_COINS;
    } else missed = true;
  }
  return { coins, missed };
}
