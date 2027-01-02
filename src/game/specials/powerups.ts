import type { BiomeId, ModeId } from '../../shared/types';
import { RUSH_MAX, type RushState } from '../gameplay/rush';
import { addFuel, type FuelState } from '../gameplay/fuel';
import type { Pickup } from '../gameplay/pickups';
import { heightAt, slopeAt } from '../terrain/height';
import { hash2 } from '../terrain/rng';

/**
 * Arcade items. They exist only in modes that say so: Arcade Run, Elimination Race, and Lab courses with the switch on.
 * One item is held at a time and the driver decides when to use it. Nothing here moves a vehicle or skips a collision.
 */
export type PowerUpKind = 'nitro' | 'magnet' | 'shield' | 'repair' | 'multiplier' | 'warp';

export interface PowerUpDef {
  id: PowerUpKind;
  name: string;
  blurb: string;
  /** Seconds of game time it lasts, or 0 when it acts at once. */
  duration: number;
  color: number;
}

export const POWER_UPS: Record<PowerUpKind, PowerUpDef> = {
  nitro: { id: 'nitro', name: 'Nitro', blurb: 'A short burst of pull and top speed.', duration: 2.6, color: 0xff7a2e },
  magnet: { id: 'magnet', name: 'Magnet', blurb: 'Pulls in coins and fuel from further away.', duration: 9, color: 0xd8425a },
  shield: { id: 'shield', name: 'Shield', blurb: 'The next wreck puts you back on the road, still rolling.', duration: 14, color: 0x4fb4e6 },
  repair: { id: 'repair', name: 'Repair', blurb: 'Refills part of the tank and the Rush meter.', duration: 0, color: 0x63c06a },
  multiplier: { id: 'multiplier', name: 'Double coins', blurb: 'Every coin on the road counts twice.', duration: 10, color: 0xf0c43a },
  warp: { id: 'warp', name: 'Time warp', blurb: 'Your world slows down, so a landing is easier to place.', duration: 2, color: 0xa678e8 },
};

/** A race has no coins to pull in and one clock for everybody, so only these three fit it. */
export const RACE_POWER_UPS: PowerUpKind[] = ['nitro', 'shield', 'repair'];
export const SOLO_POWER_UPS: PowerUpKind[] = ['nitro', 'magnet', 'shield', 'repair', 'multiplier', 'warp'];

export const NITRO_ENGINE = 1.35;
export const NITRO_TOP = 1.16;
export const MAGNET_REACH = 9;
export const WARP_SCALE = 0.55;
export const REPAIR_FUEL_SHARE = 0.3;
export const REPAIR_RUSH = 35;
/** Extra coins one run can earn from the multiplier. */
export const MULTIPLIER_CAP = 40;
/** Seconds between two items, so a full slot is never dumped in one go. */
export const POWER_COOLDOWN = 0.8;
/** Coins for an item picked up while the slot is full. */
export const SPARE_COINS = 3;
export const SHIELD_ROLL = 9;

export interface ActivePower {
  kind: PowerUpKind;
  remaining: number;
}

export interface PowerState {
  enabled: boolean;
  held: PowerUpKind | null;
  active: ActivePower[];
  cooldown: number;
  bonusCoins: number;
  used: number;
  saves: number;
}

export function createPowers(enabled: boolean): PowerState {
  return { enabled, held: null, active: [], cooldown: 0, bonusCoins: 0, used: 0, saves: 0 };
}

export function powerActive(state: PowerState, kind: PowerUpKind): boolean {
  return state.active.some((item) => item.kind === kind);
}

/** True when the item went into the slot. A full slot keeps what it holds. */
export function pickPower(state: PowerState, kind: PowerUpKind): boolean {
  if (!state.enabled || state.held) return false;
  state.held = kind;
  return true;
}

/** Uses the held item. The same kind twice refreshes its clock and never doubles its strength. */
export function usePower(state: PowerState, targets: { fuel: FuelState; rush: RushState }): PowerUpKind | null {
  if (!state.enabled || !state.held || state.cooldown > 0) return null;
  const kind = state.held;
  state.held = null;
  state.used += 1;
  state.cooldown = POWER_COOLDOWN;
  if (kind === 'repair') {
    addFuel(targets.fuel, targets.fuel.capacity * REPAIR_FUEL_SHARE);
    if (targets.rush.enabled && !targets.rush.active) {
      targets.rush.value = Math.min(RUSH_MAX, targets.rush.value + REPAIR_RUSH);
      targets.rush.ready = targets.rush.value >= RUSH_MAX;
    }
    return kind;
  }
  state.active = [...state.active.filter((item) => item.kind !== kind), { kind, remaining: POWER_UPS[kind].duration }];
  return kind;
}

/** Runs inside the physics step, so a paused game stops every clock. */
export function stepPowers(state: PowerState, dt: number): void {
  if (!state.enabled) return;
  state.cooldown = Math.max(0, state.cooldown - dt);
  if (state.active.length === 0) return;
  for (const item of state.active) item.remaining -= dt;
  state.active = state.active.filter((item) => item.remaining > 0);
}

/** A wreck ends the burst and spends the shield. True when a shield took it. */
export function powersOnWreck(state: PowerState): boolean {
  const saved = powerActive(state, 'shield');
  state.active = state.active.filter((item) => item.kind !== 'shield' && item.kind !== 'nitro');
  if (saved) state.saves += 1;
  return saved;
}

export function powerDrive(state: PowerState | null): { engine: number; top: number } {
  return state && powerActive(state, 'nitro') ? { engine: NITRO_ENGINE, top: NITRO_TOP } : { engine: 1, top: 1 };
}

export function timeScale(state: PowerState): number {
  return powerActive(state, 'warp') ? WARP_SCALE : 1;
}

/** Coins the multiplier adds to a pickup, up to the cap for the run. */
export function multiplierBonus(state: PowerState, coins: number): number {
  if (coins <= 0 || !powerActive(state, 'multiplier')) return 0;
  const extra = Math.min(coins, MULTIPLIER_CAP - state.bonusCoins);
  state.bonusCoins += extra;
  return extra;
}

const FIRST_BOX = 62;
const BOX_SPACING = 96;

/**
 * Item boxes stand on even ground, where taking one never forces a jump. The same course always has the boxes in the same
 * places. `itemSeed` decides what is in them.
 */
export function powerUpsForChunk(chunkStart: number, chunkEnd: number, seed: number, biome: BiomeId, mode: ModeId, pool: PowerUpKind[], itemSeed = seed): Pickup[] {
  const out: Pickup[] = [];
  const first = Math.max(0, Math.floor((chunkStart - FIRST_BOX) / BOX_SPACING) - 1);
  const last = Math.ceil((chunkEnd - FIRST_BOX) / BOX_SPACING) + 1;
  for (let index = first; index <= last; index += 1) {
    const base = FIRST_BOX + index * BOX_SPACING;
    let x = base;
    let flattest = Infinity;
    for (let dx = 0; dx <= 30; dx += 3) {
      const slope = Math.abs(slopeAt(base + dx, seed, 1, biome, mode));
      if (slope < flattest) {
        flattest = slope;
        x = base + dx;
      }
    }
    if (x < chunkStart || x >= chunkEnd) continue;
    out.push({ id: `p-${index}`, kind: 'item', item: boxKind(index, itemSeed, pool), x, y: heightAt(x, seed, biome, mode) + 1.25, z: 0, collected: false });
  }
  return out;
}

/**
 * Every kind once in each round of boxes, in an order that changes from round to round and from seed to seed. Everybody on
 * the course meets the same boxes, and no kind comes twice in a row.
 */
export function boxKind(index: number, seed: number, pool: PowerUpKind[]): PowerUpKind {
  const round = Math.floor(index / pool.length);
  const bag = shuffled(pool, seed, round);
  if (round > 0 && bag[0] === shuffled(pool, seed, round - 1)[pool.length - 1]) [bag[0], bag[1]] = [bag[1]!, bag[0]!];
  return bag[index - round * pool.length]!;
}

/** The last place of a bag never moves afterwards, so the next bag can be checked against it. */
function shuffled(pool: PowerUpKind[], seed: number, round: number): PowerUpKind[] {
  const bag = [...pool];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(hash2(round * 16 + i, seed + 907) * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  return bag;
}

/** Rivals hold and use items by the same rules. They press the button when the item helps, never earlier. */
export function botWantsPower(state: PowerState, view: { grounded: boolean; slopeAhead: number; fuelRatio: number; trailing: boolean }): boolean {
  if (!state.held || state.cooldown > 0) return false;
  if (state.held === 'nitro') return view.grounded && view.slopeAhead > -0.06;
  if (state.held === 'repair') return view.fuelRatio < 0.6 || view.trailing;
  return true;
}
