import type { BiomeId, ModeId } from '../../shared/types';
import type { Pickup } from '../gameplay/pickups';
import { heightAt, slopeAt } from '../terrain/height';
import { jumpObstacle, JUMP_LENGTH, type Obstacle } from '../terrain/obstacles';
import { hash2 } from '../terrain/rng';
import type { RouteChoice } from './state';

/** The one junction of an expedition stage. It pauses the run. */
export const JUNCTION_DISTANCE = 168;
/**
 * Free Endless Adventure asks again and again, and the road does not stop for it. There is one road: a choice decides what
 * the crew put on the next stretch and how it pays, not where the road goes.
 */
export const FORK_FIRST = 300;
export const FORK_SPACING = 600;
export const FORK_LENGTH = 220;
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
  { id: 'safe', title: 'Marked trail', risk: 'Low', reward: 'A fuel can', blurb: 'The crew cleared the rocks and logs. A full can stands halfway.' },
  { id: 'risky', title: 'Ridge line', risk: 'High', reward: 'Double coins, richer goals', blurb: 'Launch ramps with coins over them, on a looser road with no fuel can. Coins count double, trail goals pay 40% more, and a stretch without a hard landing adds 15.' },
  { id: 'explore', title: 'Overlook', risk: 'Medium', reward: 'Three caches, 15 coins each', blurb: 'Caches beside the road open only when you roll past slowly. They cost time and fuel.' },
];

export function routePreview(id: RouteChoice): RoutePreview {
  return ROUTE_PREVIEWS.find((item) => item.id === id) ?? ROUTE_PREVIEWS[0]!;
}

export const ROUTE_COLORS: Record<RouteChoice, number> = { safe: 0x5fbf72, risky: 0xff7a2e, explore: 0x4fb4e6 };

/** Every coin on the ridge line counts this many times, and a trail goal there pays this much more. */
export const RIDGE_COINS = 2;
export const RIDGE_GOALS = 1.4;
/** For a ridge line without a hard landing. It is what a driver gives up by holding the gas over both ramps. */
export const RIDGE_HELD = 15;

export function routePay(choice: RouteChoice | null): { coins: number; goals: number } {
  return choice === 'risky' ? { coins: RIDGE_COINS, goals: RIDGE_GOALS } : { coins: 1, goals: 1 };
}

export const ROUTE_RISKY_GRIP = 0.88;
const SAFE_FUEL = 18;
const ARC_COINS = 5;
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
}

export function forkAt(index: number): number {
  return 6 + FORK_FIRST + index * FORK_SPACING;
}

export function forkLengthEnd(startX: number): number {
  return startX + FORK_LENGTH;
}

function rough(x: number, length: number, seed: number, biome: BiomeId, mode: ModeId): { worst: number; climb: number } {
  let worst = 0;
  let climb = 0;
  for (let dx = 0; dx <= length; dx += 3) {
    const slope = slopeAt(x + dx, seed, 0.6, biome, mode);
    worst = Math.max(worst, Math.abs(slope));
    climb = Math.max(climb, slope);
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
function riskyRamps(startX: number, seed: number, biome: BiomeId, mode: ModeId, taken: { startX: number; endX: number }[]): Obstacle[] {
  const ramps: Obstacle[] = [];
  const half = (FORK_LENGTH - ROUTE_CLEAR - 40) / 2;
  for (let part = 0; part < 2; part += 1) {
    const from = startX + ROUTE_CLEAR + part * half;
    let best: number | null = null;
    let score = 0.3;
    for (let x = from; x <= from + half - 30; x += 2) {
      if (taken.some((item) => x - 22 < item.endX && x + JUMP_LENGTH + 34 > item.startX)) continue;
      const runUp = rough(x - 9, 9 + JUMP_LENGTH, seed, biome, mode);
      const landing = rough(x + JUMP_LENGTH, 26, seed, biome, mode);
      if (landing.climb > 0.2) continue;
      const value = Math.max(runUp.worst, landing.worst * 0.8);
      if (value < score) {
        score = value;
        best = x;
      }
    }
    if (best != null) ramps.push({ ...jumpObstacle(best, seed, biome, mode, true), id: `r-${Math.round(best)}` });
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
): ActiveRoute {
  const endX = forkLengthEnd(startX);
  const ramps = choice === 'risky' ? riskyRamps(startX, seed, biome, mode, taken) : [];
  const pickups: Pickup[] = [];
  const mark = Math.round(startX);
  const over = (x: number) => heightAt(x, seed, biome, mode);
  if (choice === 'safe') {
    const x = startX + FORK_LENGTH * 0.5;
    pickups.push({ id: `rf-${mark}`, kind: 'fuel', x, y: over(x) + 1.2, z: 0, collected: false, amount: SAFE_FUEL });
  }
  if (choice === 'risky') {
    for (const ramp of ramps) {
      pickups.push(...coinArc(ramp, over));
    }
    // Ground too rough for a ramp still pays: a line of coins where the road is loosest.
    if (ramps.length < 2) {
      for (let i = 0; i < ARC_COINS; i += 1) {
        const x = startX + FORK_LENGTH * 0.6 + i * 6;
        pickups.push({ id: `rl-${mark}-${i}`, kind: 'coin', x, y: over(x) + 1.3, z: 0, collected: false });
      }
    }
  }
  if (choice === 'explore') {
    for (let i = 0; i < 3; i += 1) {
      const x = startX + ROUTE_CLEAR + 14 + i * 58 + hash2(i + mark, seed + 433) * 18;
      pickups.push({ id: `rx-${mark}-${i}`, kind: 'cache', x, y: over(x) + 0.7, z: 0, collected: false, amount: CACHE_COINS });
    }
  }
  return { choice, startX, endX, ramps, pickups };
}

export function onRoute(route: ActiveRoute | null, x: number): boolean {
  return route != null && x >= route.startX && x < route.endX;
}

/** A cache opens for a vehicle that rolls past slowly. One that races by only hears it rattle. */
export function openCaches(route: ActiveRoute | null, x: number, speed: number, collected: Set<string>): { coins: number; missed: boolean } {
  let coins = 0;
  let missed = false;
  if (route?.choice !== 'explore') return { coins, missed };
  for (const item of route.pickups) {
    if (item.collected || collected.has(item.id) || Math.abs(item.x - x) > CACHE_REACH) continue;
    if (Math.abs(speed) <= CACHE_SPEED) {
      item.collected = true;
      collected.add(item.id);
      coins += item.amount ?? CACHE_COINS;
    } else missed = true;
  }
  return { coins, missed };
}
