import type { BiomeId, SaveData } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { heightAt, slopeAt } from '../terrain/height';
import { obstaclesForChunk, jumpObstacle, JUMP_LENGTH, type Obstacle } from '../terrain/obstacles';
import { hash2 } from '../terrain/rng';
import { CHUNK_LENGTH } from '../../shared/config';
import { specialsOf, withSpecials } from './state';
import type { SpecialHud, SpecialResult } from './types';

/**
 * A search, not a race. The detector says how close the nearest find is and never which way. Buried finds ask for a stop on
 * the spot, and the two that hang in the air ask for a jump. The tank covers the course and a good part of the way back.
 */
export const TREASURE_MODE = 'adventure' as const;
export const TREASURE_DISTANCE = 700;
export const TREASURE_FUEL = 1.7;
export const DETECTOR_RANGE = 55;
export const DIG_REACH = 4.5;
export const DIG_SPEED = 1.1;
export const DIG_SECONDS = 1;
export const HIGH_REACH = 2.6;

const SEEDS: Record<BiomeId, number> = { countryside: 19013, desert: 19031, snow: 19051, jungle: 19073, volcanic: 19087 };

const RELICS: Record<BiomeId, string[]> = {
  countryside: ['Shepherd bell', 'Brass compass', 'Kite of the first climb', 'Mill token', 'Carved whistle'],
  desert: ['Caravan seal', 'Blue glass bead', 'Falcon charm', 'Well marker', 'Sun dial plate'],
  snow: ['Frozen lantern', 'Bone ice pick', 'Aurora pennant', 'Hut key', 'Silver snow goggle'],
  jungle: ['Jade frog', 'Root flute', 'Canopy mask', 'River stone map', 'Amber beetle'],
  volcanic: ['Obsidian arrow', 'Ember ring', 'Ash crane', 'Smith mark', 'Glass tear'],
};

export const TREASURE_BIOMES: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

export interface Cache {
  id: string;
  name: string;
  x: number;
  y: number;
  high: boolean;
  /** Found on an earlier trip. */
  known: boolean;
  found: boolean;
  coins: number;
}

export interface TreasureCourse {
  seed: number;
  caches: Cache[];
  ramps: Obstacle[];
  /** False while the relic set of this environment is still incomplete. */
  supplies: boolean;
}

export const RELIC_COINS = 60;
const SUPPLY_COINS = 18;

export function relicId(biome: BiomeId, index: number): string {
  return `relic-${biome}-${index}`;
}

export function relicName(biome: BiomeId, index: number): string {
  return RELICS[biome][index] ?? 'Relic';
}

export function relicsFound(save: SaveData, biome: BiomeId): number {
  return specialsOf(save).relics.filter((id) => id.startsWith(`relic-${biome}-`)).length;
}

export function treasureGate(save: SaveData, biome: BiomeId): { ok: true } | { ok: false; error: string } {
  return save.unlockedBiomes.includes(biome) ? { ok: true } : { ok: false, error: `Drive ${BIOMES[biome].unlockDistance} m in one run to open ${BIOMES[biome].name}` };
}

/** One find in each fifth of the course. The relics never move, so a second trip can use what the first one learned. */
export function treasureCourse(save: SaveData, biome: BiomeId): TreasureCourse {
  const seed = SEEDS[biome];
  const known = new Set(specialsOf(save).relics);
  const supplies = relicsFound(save, biome) >= RELICS[biome].length;
  const spot = supplies ? seed + 101 * (1 + (specialsOf(save).trips[biome] ?? 0)) : seed;
  const count = RELICS[biome].length;
  const width = (TREASURE_DISTANCE - 90) / count;
  const caches: Cache[] = [];
  const ramps: Obstacle[] = [];
  for (let index = 0; index < count; index += 1) {
    const from = 60 + index * width;
    const high = index === 1 || index === 3;
    const wanted = from + hash2(index + 3, spot) * (width - 34);
    const x = high ? rampSite(wanted, from + width - 30, seed, biome) : digSite(wanted, from + width - 8, seed, biome);
    let y = heightAt(x, seed, biome, TREASURE_MODE) + 0.5;
    if (high) {
      const ramp = { ...jumpObstacle(x, seed, biome, TREASURE_MODE, true), id: `t-${index}` };
      ramps.push(ramp);
      // Over the lip, where a vehicle that jumps with some speed passes and one that rolls over the edge does not.
      const at = x + JUMP_LENGTH * 0.64 + 5;
      y = heightAt(x + JUMP_LENGTH * 0.58, seed, biome, TREASURE_MODE) + ramp.rise + 1.9;
      caches.push(cacheAt(index, at, y, true));
    } else caches.push(cacheAt(index, x, y, false));
  }
  return { seed, caches, ramps, supplies };

  function cacheAt(index: number, x: number, y: number, high: boolean): Cache {
    const id = relicId(biome, index);
    return {
      id: supplies ? `supply-${index}` : id, name: supplies ? 'Supply box' : relicName(biome, index), x, y, high,
      known: !supplies && known.has(id), found: false, coins: supplies ? SUPPLY_COINS : RELIC_COINS,
    };
  }
}

function blocked(x: number, seed: number, biome: BiomeId): boolean {
  const chunk = Math.floor(x / CHUNK_LENGTH);
  return [chunk - 1, chunk, chunk + 1].some((index) => index >= 0 && obstaclesForChunk(index, seed, biome, TREASURE_MODE).some((item) => item.solid && Math.abs(item.x - x) < item.hx + 3));
}

/** A spot where a vehicle can stand still. */
function digSite(from: number, to: number, seed: number, biome: BiomeId): number {
  let best = from;
  let flattest = Infinity;
  for (let x = from; x <= to; x += 2) {
    const slope = Math.max(Math.abs(slopeAt(x - 2, seed, 1, biome, TREASURE_MODE)), Math.abs(slopeAt(x + 2, seed, 1, biome, TREASURE_MODE))) + (blocked(x, seed, biome) ? 2 : 0);
    if (slope < 0.07) return x;
    if (slope < flattest) {
      flattest = slope;
      best = x;
    }
  }
  return best;
}

function rampSite(from: number, to: number, seed: number, biome: BiomeId): number {
  let best = from;
  let smoothest = Infinity;
  for (let x = from - 24; x <= to; x += 2) {
    let worst = 0;
    for (let dx = -10; dx <= JUMP_LENGTH + 22; dx += 3) worst = Math.max(worst, Math.abs(slopeAt(x + dx, seed, 0.6, biome, TREASURE_MODE)));
    if (worst < smoothest) {
      smoothest = worst;
      best = x;
    }
  }
  return best;
}

export interface TreasureState {
  /** Metres at which the detector picks up a find. */
  range: number;
  course: TreasureCourse;
  dig: number;
  signal: number;
  near: Cache | null;
  beep: number;
}

export function createTreasure(course: TreasureCourse, range = DETECTOR_RANGE): TreasureState {
  return { range, course, dig: 0, signal: 0, near: null, beep: 0 };
}

function open(cache: Cache): boolean {
  return !cache.found && !cache.known;
}

export function stepTreasure(state: TreasureState, step: { dt: number; x: number; y: number; speed: number; grounded: boolean }): { found: Cache | null; beep: boolean } {
  let near: Cache | null = null;
  let distance = Infinity;
  for (const cache of state.course.caches) {
    if (!open(cache)) continue;
    const away = cache.high ? Math.hypot(cache.x - step.x, cache.y - step.y) : Math.abs(cache.x - step.x);
    if (cache.high && away <= HIGH_REACH) return { found: take(state, cache), beep: false };
    if (away < distance) {
      near = cache;
      distance = away;
    }
  }
  state.near = near;
  state.signal = Math.max(0, 1 - distance / state.range);
  const onSpot = near != null && !near.high && distance <= DIG_REACH && step.grounded && Math.abs(step.speed) <= DIG_SPEED;
  state.dig = onSpot ? state.dig + step.dt : 0;
  if (near && state.dig >= DIG_SECONDS) return { found: take(state, near), beep: false };
  if (state.signal <= 0) {
    state.beep = 0;
    return { found: null, beep: false };
  }
  state.beep -= step.dt;
  if (state.beep > 0) return { found: null, beep: false };
  state.beep = 1.3 - state.signal * 1.1;
  return { found: null, beep: true };
}

function take(state: TreasureState, cache: Cache): Cache {
  cache.found = true;
  state.dig = 0;
  state.near = null;
  return cache;
}

export function treasureHud(state: TreasureState): SpecialHud {
  const { caches, supplies } = state.course;
  const have = caches.filter((cache) => cache.found || cache.known).length;
  const near = state.near;
  const atSpot = near && !near.high && state.signal > 1 - DIG_REACH / state.range;
  return {
    kind: 'treasure', title: supplies ? 'Supply trip' : 'Relic hunt',
    detail: have === caches.length ? 'All found. Drive to the gate.' : atSpot ? (state.dig > 0 ? 'Digging' : 'Right here. Stop to dig.') : near?.high && state.signal > 0.45 ? 'This one is in the air. Take the ramp with speed.' : state.signal > 0 ? 'Something is close' : 'No signal',
    clock: null, clockLabel: '', score: null, combo: 0,
    meter: atSpot && state.dig > 0 ? { label: 'Dig', value: Math.min(1, state.dig / DIG_SECONDS), tone: 'good' } : { label: 'Detector', value: state.signal, tone: state.signal > 0.7 ? 'good' : 'warn' },
    pips: { label: supplies ? 'Boxes' : 'Relics', have, lost: 0, need: caches.length }, danger: false,
  };
}

const GATE_COINS = 70;
const SET_COINS = 250;

/** Relics stay found however the trip ends. The coins for them ask for the gate, so the tank still matters. */
export function settleTreasure(
  save: SaveData,
  runId: string,
  biome: BiomeId,
  state: TreasureState,
  run: { finished: boolean; time: number },
): { save: SaveData; result: SpecialResult } {
  const { caches, supplies } = state.course;
  const finds = caches.filter((cache) => cache.found);
  const before = specialsOf(save);
  const relics = supplies ? before.relics : [...new Set([...before.relics, ...finds.map((cache) => cache.id)])];
  const total = relics.filter((id) => id.startsWith(`relic-${biome}-`)).length;
  const setDone = !supplies && total >= caches.length && relicsFound(save, biome) < caches.length;
  const findCoins = finds.reduce((sum, cache) => sum + cache.coins, 0);
  const coins = (run.finished ? findCoins + (finds.length ? GATE_COINS : 20) : Math.floor(findCoins * 0.5)) + (setDone ? SET_COINS : 0);
  const unlocked: string[] = [];
  let next = save;
  if (save.lastSettledRunId !== runId) {
    next = withSpecials(save, { relics, trips: supplies ? { ...before.trips, [biome]: (before.trips[biome] ?? 0) + 1 } : before.trips });
    next = { ...next, currency: next.currency + coins, lastSettledRunId: runId, stats: { ...next.stats, totalRuns: next.stats.totalRuns + 1 } };
    if (setDone) {
      const trophy = `relics-${biome}`;
      if (!next.trophies.includes(trophy)) next = { ...next, trophies: [...next.trophies, trophy] };
      if (!next.cosmetics.unlockedAccessories.includes('totem')) {
        next = { ...next, cosmetics: { ...next.cosmetics, unlockedAccessories: [...next.cosmetics.unlockedAccessories, 'totem'] } };
        unlocked.push('Relic totem');
      }
      const all = TREASURE_BIOMES.every((id) => relicsFound(next, id) >= RELICS[id].length);
      if (all && !next.cosmetics.unlockedPaints.includes('aurum')) {
        next = { ...next, cosmetics: { ...next.cosmetics, unlockedPaints: [...next.cosmetics.unlockedPaints, 'aurum'] } };
        unlocked.push('Aurum paint');
      }
    }
  }
  const left = caches.filter(open);
  return {
    save: next,
    result: {
      kind: 'treasure', id: biome, title: supplies ? 'Supply trip' : 'Treasure Expedition',
      headline: setDone ? 'The set is complete' : finds.length ? `${finds.length} ${finds.length === 1 ? 'find' : 'finds'}` : 'Nothing found this time', cleared: finds.length > 0, coins, stars: null, newBest: setDone,
      best: supplies ? `Trip ${(specialsOf(next).trips[biome] ?? 0)} since the set was completed` : `${total} of ${caches.length} relics`,
      lines: [
        ...finds.map((cache) => ({ label: cache.name, value: cache.high ? 'From the air' : 'Dug up' })),
        ...(!run.finished && finds.length ? [{ label: 'No gate', value: 'Half the coins' }] : []),
        ...(setDone ? [{ label: 'Complete set', value: `+${SET_COINS} coins` }] : []),
      ],
      unlocked,
      tip: left.length === 0
        ? 'The ridge is empty. Supplies are buried somewhere new on the next trip.'
        : left.some((cache) => cache.high)
          ? 'Ramps with a light above them hold a find. Roll off the lip with speed.'
          : 'When the signal falls again you have passed it. Brake, then hold Brake to reverse.',
    },
  };
}
