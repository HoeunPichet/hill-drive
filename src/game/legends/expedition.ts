import type { ModeId, SaveData } from '../../shared/types';
import { carries } from './workshop';
import { freshPack, withLegends, type ExpeditionPack } from './state';

/** The vehicle always gets this much for a stage, so an empty tank is a handicap and never a dead end. */
export const PACK_MIN_FUEL = 0.45;
export const CAMP_FUEL = 0.55;
export const CAMP_REPAIR = 0.6;
export const SCOUT_BONUS = 0.5;
/** Share of a tank a race stage takes. Races have their own fuel rules while they last. */
const RACE_FUEL = 0.3;
export const HARD_LANDING_WEAR = 0.055;
const WRECK_WEAR = 0.24;
/** Top speed a worn-out vehicle has lost. */
const WEAR_SPEED = 0.16;
const MAX_KITS = 3;

export type CampJob = 'refuel' | 'repair' | 'scout';

export interface StageWear {
  mode: ModeId;
  /** Share of a tank left at the end of the run. */
  fuelShare: number;
  hardLandings: number;
  wrecks: number;
  cleared: boolean;
  explored: boolean;
  /** Places and caches found on the way. */
  finds: number;
}

export function packSpeed(pack: ExpeditionPack): number {
  return 1 - pack.wear * WEAR_SPEED;
}

export function packFuel(pack: ExpeditionPack): number {
  return Math.max(PACK_MIN_FUEL, pack.fuel);
}

export function openPack(save: SaveData): SaveData {
  return withLegends(save, { pack: freshPack(carries(save, 'hammer') ? 2 : 1) });
}

/** What a stage did to the vehicle. A failed try leaves its wear as well, and the crew tows it back with some fuel. */
export function settleStage(save: SaveData, run: StageWear): SaveData {
  const pack = save.legends.pack;
  const wear = Math.min(1, pack.wear + run.hardLandings * HARD_LANDING_WEAR + run.wrecks * WRECK_WEAR);
  const fuel = run.mode === 'race' ? Math.max(0, pack.fuel - RACE_FUEL) : Math.min(1, Math.max(0, run.fuelShare));
  const last = !save.joy.expedition.active;
  return withLegends(save, {
    pack: {
      fuel: run.cleared ? fuel : Math.max(PACK_MIN_FUEL, fuel),
      wear,
      kits: Math.min(MAX_KITS, pack.kits + (run.cleared && run.explored ? 1 : 0)),
      finds: pack.finds + run.finds,
      scouted: run.cleared ? false : pack.scouted,
      camp: run.cleared && !last,
    },
  });
}

export function campJobs(save: SaveData): { free: boolean; left: number } {
  const { pack } = save.legends;
  return { free: pack.camp, left: (pack.camp ? 1 : 0) + pack.kits };
}

/** The first job at a camp is free. Each one after it uses a repair kit. */
export function doCampJob(save: SaveData, job: CampJob): SaveData {
  const { pack } = save.legends;
  if (!save.joy.expedition.active || (!pack.camp && pack.kits <= 0)) return save;
  if (job === 'refuel' && pack.fuel >= 1) return save;
  if (job === 'repair' && pack.wear <= 0) return save;
  if (job === 'scout' && pack.scouted) return save;
  const next = { ...pack, camp: false, kits: pack.camp ? pack.kits : pack.kits - 1 };
  if (job === 'refuel') next.fuel = carries(save, 'hutkey') ? 1 : Math.min(1, pack.fuel + CAMP_FUEL);
  else if (job === 'repair') next.wear = Math.max(0, pack.wear - CAMP_REPAIR);
  else next.scouted = true;
  return withLegends(save, { pack: next });
}

/** Coins on top of the route and the finish: a scouted stage, and a vehicle that arrives in good shape. */
export function scoutCoins(pack: ExpeditionPack, routeCoins: number): number {
  return pack.scouted ? Math.round(routeCoins * SCOUT_BONUS) : 0;
}

export function conditionCoins(pack: ExpeditionPack): number {
  return Math.round((1 - pack.wear) * 60 + pack.fuel * 40 + pack.finds * 15);
}
