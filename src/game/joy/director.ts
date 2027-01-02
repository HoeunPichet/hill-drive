import type { BiomeId, ModeId } from '../../shared/types';
import { clamp } from '../../shared/math';
import { eventsForCourse, type CourseEvent } from '../events/director';
import { MODES } from '../modes/modes';
import { heightAt, slopeAt } from '../terrain/height';
import { jumpObstacle, obstaclesForChunk, JUMP_LENGTH, type Obstacle } from '../terrain/obstacles';
import { CHUNK_LENGTH } from '../../shared/config';
import { hash2 } from '../terrain/rng';
import type { EncounterKind } from './state';
import type { RidgeTheme } from './themes';

export interface Encounter {
  id: string;
  kind: EncounterKind;
  biome: BiomeId;
  name: string;
  warning: string;
  startX: number;
  endX: number;
  warnX: number;
  gripScale: number;
  /** Speed goals are a share of the vehicle's own top speed, so every vehicle gets the same test. */
  targetRatio: number;
  coins: number;
  /** Seconds one flight has to last. Only long jumps ask for it. */
  seconds?: number;
}

const WARN_DISTANCE = 42;
/** Endless runs end on fuel long before this. */
const ENDLESS_LENGTH = 6000;
const FIRST_BAND = 110;
const LAUNCH_FROM = 320;

interface KindRule {
  name: string;
  warning: string;
  length: number;
  targetRatio: number;
  /** Target in a boss duel, where a goal has to ask for more than holding the gas. */
  strictRatio?: number;
  coins: number;
}

const RULES: Record<Exclude<EncounterKind, 'hazard'>, KindRule> = {
  technical: {
    name: 'Power climb',
    warning: 'Climb ahead. Save a boost for the steep part.',
    length: 26,
    targetRatio: 0.68,
    strictRatio: 0.86,
    coins: 24,
  },
  shortcut: {
    name: 'Speed trap',
    warning: 'Downhill speed trap. Build speed before the drop.',
    length: 26,
    targetRatio: 0.94,
    strictRatio: 1.1,
    coins: 20,
  },
  stunt: {
    name: 'Big jump',
    warning: 'Jump ahead. Leave it fast and land level.',
    length: JUMP_LENGTH + 40,
    targetRatio: 0,
    coins: 20,
  },
  scenic: {
    name: 'Coast zone',
    warning: 'Coast zone ahead. Lift off the gas to save fuel.',
    length: 34,
    targetRatio: 0,
    coins: 12,
  },
  rival: {
    name: 'Rival sprint',
    warning: 'A rival is waiting. Beat them to the far gate.',
    length: 64,
    targetRatio: 0.86,
    strictRatio: 1,
    coins: 28,
  },
  chase: {
    name: 'Outrun it',
    warning: 'Something is coming down behind you. Keep moving.',
    length: 120,
    targetRatio: 0.8,
    coins: 30,
  },
  courier: {
    name: 'Fragile parcel',
    warning: 'Fragile parcel ahead. Be quick, but land softly.',
    length: 92,
    targetRatio: 0.7,
    coins: 30,
  },
  glide: {
    name: 'Long jump',
    warning: 'Long jump ahead. Hit the lip at full speed.',
    length: JUMP_LENGTH + 46,
    targetRatio: 0,
    coins: 26,
  },
};

/** Seconds in the air for a long jump. */
export const GLIDE_SECONDS = 0.5;
/** Metres between the front and the vehicle when a chase starts. */
export const CHASE_LEAD = 24;
/** Goals that put a ramp on the road. */
const RAMP_KINDS: readonly EncounterKind[] = ['stunt', 'glide'];

/** A floor that only stops the zone from being crawled. The test is keeping the wheels from spinning. */
export const HAZARD_TARGET = 0.35;
const HAZARD_COINS = 14;

export interface EncounterOptions {
  /** Metres to the finish, or null on an endless run. */
  distance?: number | null;
  /** Career, daily, weekly, and local courses keep their exact ground, so nothing solid is added to them. */
  fixedCourse?: boolean;
  /** Contracts, mastery trials, Summit Lab, and the driving academy may add jumps so air and landing goals stay possible. */
  allowJumps?: boolean;
  /** Mix of goals on a free ridge. Left out, every kind is as likely as the next, as on all fixed courses. */
  theme?: RidgeTheme;
  /** Boss duels: speed goals ask for more. */
  strict?: boolean;
}

function jumpsAllowed(mode: ModeId, fixedCourse: boolean, allowJumps: boolean): boolean {
  if (allowJumps) return true;
  return mode === 'race' || (mode === 'adventure' && !fixedCourse);
}

/**
 * Goals placed along the whole course from its own terrain: the same seed always gives the same list.
 * Each one sits where the ground already asks for it, and no kind repeats within two encounters when another fits.
 */
export function encountersForCourse(seed: number, biome: BiomeId, mode: ModeId, options: EncounterOptions = {}): Encounter[] {
  const finish = options.distance === undefined ? MODES[mode].finishDistance : options.distance;
  const jumps = jumpsAllowed(mode, Boolean(options.fixedCourse), Boolean(options.allowJumps));
  const first = eventsForCourse(seed, biome)[0]!;
  const encounters: Encounter[] = [hazardEncounter(first, biome)];
  const end = (finish ?? ENDLESS_LENGTH) - 12;
  const band = mode === 'race' ? 165 : 130;
  // Racers already have real rivals and no reason to save fuel. Clocked courses already show the best-run ghost.
  const kinds: EncounterKind[] =
    mode === 'race'
      ? ['technical', 'shortcut', 'stunt']
      : mode === 'adventure'
        ? options.theme
          ? ['technical', 'shortcut', 'stunt', 'scenic', 'rival', 'hazard', 'chase', 'courier', 'glide']
          : ['technical', 'shortcut', 'stunt', 'scenic', 'rival', 'hazard']
        : options.allowJumps
          ? ['technical', 'shortcut', 'stunt']
          : ['technical', 'shortcut'];
  const history: EncounterKind[] = [];
  let hazardPassed = false;
  let freeFrom = 0;

  // Endless opens with a jump when the ground allows one, so the first fun does not wait for the first goal.
  if (mode === 'adventure' && jumps && !options.allowJumps) {
    const site = siteFor('stunt', 44, 84, seed, biome, mode);
    if (site != null && (site - 10 > first.endX || site + lengthOf('stunt') + 10 < first.startX)) {
      encounters.push(goalEncounter(biome, 'stunt', site));
      history.push('stunt');
      freeFrom = site + lengthOf('stunt') + 14;
    }
  }

  for (let index = 0, x = FIRST_BAND; x < end; index += 1, x += band) {
    if (!hazardPassed && x > first.endX) {
      history.push('hazard');
      hazardPassed = true;
    }
    const fitting = kinds
      .filter((kind) => !RAMP_KINDS.includes(kind) || jumps)
      // A long jump needs a ramp that throws, and a chase needs room to get going.
      .filter((kind) => kind !== 'glide' || x > LAUNCH_FROM)
      .filter((kind) => kind !== 'chase' || x > 200)
      .filter((kind) => kind !== 'hazard' || (jumps && x > 500))
      .map((kind) => ({ kind, x: siteFor(kind, Math.max(x, freeFrom), x + band - 24, seed, biome, mode) }))
      .filter((item): item is { kind: EncounterKind; x: number } => item.x != null)
      .filter((item) => item.x + lengthOf(item.kind) <= end)
      .filter((item) => item.x - 10 > first.endX || item.x + lengthOf(item.kind) + 10 < first.startX);
    if (fitting.length === 0) continue;
    const fresh = fitting.filter((item) => !history.slice(options.theme ? -1 : -2).includes(item.kind));
    const pool = fresh.length > 0 ? fresh : fitting;
    const roll = hash2(index + 7, seed + 611);
    // Ground that is even enough for a jump is rare, so a jump gets first call on it most of the time.
    const share = options.theme?.jumps ?? (mode === 'adventure' ? 0.75 : 0.5);
    const ramps = roll < share ? pool.filter((item) => RAMP_KINDS.includes(item.kind)) : [];
    const jump = ramps.length > 1 ? weighted(ramps, hash2(index + 31, seed + 613), options.theme) : ramps[0];
    const picked = jump ?? (options.theme ? weighted(pool, hash2(index + 19, seed + 617), options.theme) : pool[Math.floor(roll * pool.length)]!);
    encounters.push(
      picked.kind === 'hazard'
        ? hazardEncounter({ ...first, id: `${biome}-event-${Math.round(picked.x)}`, startX: picked.x, endX: picked.x + 28, warnX: picked.x - WARN_DISTANCE }, biome)
        : goalEncounter(biome, picked.kind, picked.x, options.strict),
    );
    history.push(picked.kind);
    freeFrom = picked.x + lengthOf(picked.kind) + 14;
  }

  if (options.allowJumps && jumps) {
    while (encounters.filter((item) => item.kind === 'stunt').length < 2) {
      const taken = encounters.filter((item) => item.kind === 'stunt').map((item) => item.startX);
      const site = fallbackJumpSite(seed, biome, mode, end, taken);
      if (site == null) break;
      encounters.push(goalEncounter(biome, 'stunt', site));
    }
  }

  return encounters.filter((item) => item.endX <= end).sort((a, b) => a.startX - b.startX);
}

function weighted<T extends { kind: EncounterKind }>(pool: T[], roll: number, theme?: RidgeTheme): T {
  const weight = (item: T) => theme?.weights[item.kind] ?? 1;
  let left = roll * pool.reduce((sum, item) => sum + weight(item), 0);
  for (const item of pool) {
    left -= weight(item);
    if (left < 0) return item;
  }
  return pool[pool.length - 1]!;
}

/** Short challenge courses sometimes miss a natural jump window. Air goals still need one ramp. */
function fallbackJumpSite(seed: number, biome: BiomeId, mode: ModeId, end: number, taken: number[] = []): number | null {
  let best: number | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  const last = Math.min(end - JUMP_LENGTH - 8, end - 36);
  for (let x = 96; x <= last; x += 3) {
    if (taken.some((other) => Math.abs(other - x) < 42)) continue;
    const scored = jumpScore(x, seed, biome, mode);
    const rough = roughness(x - 8, 8 + JUMP_LENGTH, seed, biome, mode);
    const score = scored > 0 ? -1 - scored : rough;
    if (score < bestScore) {
      best = x;
      bestScore = score;
    }
  }
  return best;
}

function lengthOf(kind: EncounterKind): number {
  return kind === 'hazard' ? 28 : RULES[kind].length;
}

function hazardEncounter(event: CourseEvent, biome: BiomeId): Encounter {
  return {
    id: event.id,
    kind: 'hazard',
    biome,
    name: event.name,
    warning: event.warning,
    startX: event.startX,
    endX: event.endX,
    warnX: event.warnX,
    gripScale: event.gripScale,
    targetRatio: HAZARD_TARGET,
    coins: HAZARD_COINS,
  };
}

export function goalEncounter(biome: BiomeId, kind: Exclude<EncounterKind, 'hazard'>, x: number, strict = false): Encounter {
  const rule = RULES[kind];
  return {
    id: `${biome}-${kind}-${Math.round(x)}`,
    kind,
    biome,
    name: rule.name,
    warning: rule.warning,
    startX: x,
    endX: x + rule.length,
    warnX: x - WARN_DISTANCE,
    gripScale: 1,
    targetRatio: strict ? (rule.strictRatio ?? rule.targetRatio) : rule.targetRatio,
    coins: rule.coins,
    ...(kind === 'glide' ? { seconds: GLIDE_SECONDS } : {}),
  };
}

/** Best place for a goal inside one stretch of road, or null when the ground does not suit it. */
function siteFor(kind: EncounterKind, from: number, to: number, seed: number, biome: BiomeId, mode: ModeId): number | null {
  let best: number | null = null;
  let bestScore = 0;
  const grade = (x: number, length: number) => (heightAt(x + length, seed, biome, mode) - heightAt(x, seed, biome, mode)) / length;
  for (let x = Math.ceil(from); x <= to; x += 3) {
    let score = 0;
    if (kind === 'technical') score = grade(x, 26) - 0.1;
    else if (kind === 'shortcut') score = -grade(x, 26) - 0.1;
    else if (RAMP_KINDS.includes(kind)) score = jumpScore(x, seed, biome, mode);
    else if (kind === 'scenic') {
      const mean = grade(x, 34);
      score = mean > 0.01 || mean < -0.14 ? 0 : 0.2 - roughness(x, 34, seed, biome, mode);
    } else if (kind === 'chase') score = 0.1 - Math.abs(grade(x, 120));
    else if (kind === 'courier') score = Math.min(0.2, roughness(x, 92, seed, biome, mode)) - Math.abs(grade(x, 92)) * 0.5;
    else if (kind === 'rival') score = 0.13 - Math.abs(grade(x, 64));
    else score = 0.16 - roughness(x - 4, 40, seed, biome, mode);
    if (score > bestScore) {
      best = x;
      bestScore = score;
    }
  }
  return best;
}

function roughness(x: number, length: number, seed: number, biome: BiomeId, mode: ModeId): number {
  let worst = 0;
  for (let dx = 0; dx <= length; dx += 3) worst = Math.max(worst, Math.abs(slopeAt(x + dx, seed, 0.6, biome, mode)));
  return worst;
}

/** A jump needs an even run-up and a landing that does not climb into the vehicle. */
function jumpScore(x: number, seed: number, biome: BiomeId, mode: ModeId): number {
  if (roughness(x - 8, 8 + JUMP_LENGTH, seed, biome, mode) > (mode === 'adventure' ? 0.21 : 0.15)) return 0;
  let climb = 0;
  let drop = 0;
  for (let dx = JUMP_LENGTH; dx <= JUMP_LENGTH + 22; dx += 2) {
    const slope = slopeAt(x + dx, seed, 0.6, biome, mode);
    climb = Math.max(climb, slope);
    drop = Math.min(drop, slope);
  }
  if (climb > 0.14 || drop < -0.24) return 0;
  return 0.35 - climb - Math.abs(drop) * 0.3;
}

/** The solid jumps that belong to the Big jump encounters. Terrain, colliders, and bots all see the same ones. */
export function jumpsFromEncounters(encounters: Encounter[], seed: number, mode: ModeId, launch = false): Obstacle[] {
  // Past the first stretch, Endless jumps throw the vehicle instead of rolling it over a hump. A driver who is still
  // learning to ease off meets the gentle ones first.
  const throws = (x: number) => launch || (mode === 'adventure' && x > LAUNCH_FROM);
  return encounters.filter((item) => RAMP_KINDS.includes(item.kind)).map((item) => jumpObstacle(item.startX + 3, seed, item.biome, mode, throws(item.startX)));
}

/** Course obstacles for a chunk, without the ones a jump or its landing would collide with. */
export function courseObstacles(chunkIndex: number, seed: number, biome: BiomeId, mode: ModeId, jumps: Obstacle[]): Obstacle[] {
  const start = chunkIndex * CHUNK_LENGTH;
  const own = jumps.filter((jump) => jump.x >= start && jump.x < start + CHUNK_LENGTH);
  const rest = obstaclesForChunk(chunkIndex, seed, biome, mode).filter(
    (item) => !jumps.some((jump) => item.x + item.hx > jump.x - jump.hx - 8 && item.x - item.hx < jump.x + jump.hx + 24),
  );
  return [...rest, ...own];
}

/** Height of the jump surface above the road at x, or 0 away from a jump. */
export function jumpLiftAt(jumps: Obstacle[], x: number): number {
  for (const jump of jumps) {
    const t = (x - (jump.x - jump.hx)) / (jump.hx * 2);
    if (t <= 0 || t >= 1) continue;
    if (jump.launch) return jump.rise * clamp(Math.min(t / 0.58, (0.7 - t) / 0.06), 0, 1);
    return jump.rise * clamp(Math.min(t / 0.52, (1 - t) / 0.39), 0, 1);
  }
  return 0;
}

export function encounterWarningAt(encounters: Encounter[], x: number): Encounter | null {
  return encounters.find((encounter) => x >= encounter.warnX && x < encounter.startX) ?? null;
}

export function encounterAt(encounters: Encounter[], x: number): Encounter | null {
  return encounters.find((encounter) => x >= encounter.startX && x <= encounter.endX) ?? null;
}

export function hazardEventsFromEncounters(encounters: Encounter[]): CourseEvent[] {
  return encounters
    .filter((encounter) => encounter.kind === 'hazard')
    .map((encounter) => ({
      id: encounter.id,
      biome: encounter.biome,
      name: encounter.name,
      warning: encounter.warning,
      startX: encounter.startX,
      endX: encounter.endX,
      warnX: encounter.warnX,
      gripScale: encounter.gripScale,
    }));
}
