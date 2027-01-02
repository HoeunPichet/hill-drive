import type { BiomeId, Medal, SaveData, VehicleId } from '../../shared/types';
import { RIDGE_THEMES, type ThemeId } from '../joy/themes';
import type { MomentKind } from '../joy/state';

export type RivalPlan = 'steady' | 'frontrun' | 'save' | 'air';
export type ToolId = 'detector' | 'falcon' | 'hutkey' | 'rivermap' | 'hammer';

export interface Rivalry {
  points: number;
  plan: RivalPlan;
  duels: number;
  duelWins: number;
}

/** What an expedition carries from one stage to the next. */
export interface ExpeditionPack {
  /** Share of a full tank. */
  fuel: number;
  /** 0 as new, 1 worn out. */
  wear: number;
  /** Repair kits. One kit is one more job at a camp. */
  kits: number;
  finds: number;
  /** The next stage was scouted and pays more. */
  scouted: boolean;
  /** A camp is open and its free job is still to be picked. */
  camp: boolean;
}

/** A kept moment: what happened, where, and the line the vehicle took, small enough to store. */
export interface Postcard {
  id: string;
  kind: MomentKind;
  label: string;
  biome: BiomeId;
  vehicleId: VehicleId;
  distance: number;
  date: string;
  score: number;
  kept: boolean;
  /** Road heights and vehicle heights at even steps, in tenths of a metre above the lowest point. */
  road: number[];
  path: number[];
}

export interface FestivalScore {
  id: string;
  medal: Medal;
  /** Seconds, place, metres, or goals, whatever the activity counts. */
  value: number;
}

export interface LegendsState {
  recentThemes: ThemeId[];
  /** Longest free drive for each ridge theme. */
  themeBests: Partial<Record<ThemeId, number>>;
  rivals: Record<string, Rivalry>;
  pack: ExpeditionPack;
  postcards: Postcard[];
  secrets: string[];
  tools: ToolId[];
  tool: ToolId | null;
  festival: FestivalScore[];
}

export const POSTCARD_LIMIT = 12;
export const POSTCARD_POINTS = 32;
export const FESTIVAL_SCORE_LIMIT = 120;
export const THEMES_REMEMBERED = 3;

const PLANS: RivalPlan[] = ['steady', 'frontrun', 'save', 'air'];
const TOOLS: ToolId[] = ['detector', 'falcon', 'hutkey', 'rivermap', 'hammer'];
const BIOME_IDS: BiomeId[] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const MEDALS: Medal[] = ['none', 'bronze', 'silver', 'gold'];

export function freshPack(kits = 1): ExpeditionPack {
  return { fuel: 1, wear: 0, kits, finds: 0, scouted: false, camp: false };
}

export function defaultRivalry(): Rivalry {
  return { points: 0, plan: 'steady', duels: 0, duelWins: 0 };
}

export function defaultLegends(): LegendsState {
  return {
    recentThemes: [],
    themeBests: {},
    rivals: { 'bot-1': defaultRivalry(), 'bot-2': defaultRivalry(), 'bot-3': defaultRivalry() },
    pack: freshPack(),
    postcards: [],
    secrets: [],
    tools: [],
    tool: null,
    festival: [],
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown, max = 99_999) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0);
const share = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function parsePostcard(raw: unknown): Postcard | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.label !== 'string' || typeof raw.kind !== 'string') return null;
  if (!BIOME_IDS.includes(raw.biome as BiomeId) || typeof raw.vehicleId !== 'string') return null;
  const points = (value: unknown) => list(value).filter((item): item is number => typeof item === 'number' && Number.isFinite(item)).map((item) => Math.max(0, Math.min(9999, Math.round(item)))).slice(0, POSTCARD_POINTS);
  const road = points(raw.road);
  const path = points(raw.path);
  if (road.length < 4 || road.length !== path.length) return null;
  return {
    id: raw.id.slice(0, 64),
    kind: raw.kind as MomentKind,
    label: raw.label.slice(0, 48),
    biome: raw.biome as BiomeId,
    vehicleId: raw.vehicleId as VehicleId,
    distance: count(raw.distance),
    date: typeof raw.date === 'string' ? raw.date.slice(0, 10) : '',
    score: count(raw.score),
    kept: Boolean(raw.kept),
    road,
    path,
  };
}

/** Reads a stored slice field by field. Anything unknown or out of range falls back to an empty journal. */
export function parseLegends(raw: unknown): LegendsState {
  const fallback = defaultLegends();
  if (!isRecord(raw)) return fallback;
  const themeIds = RIDGE_THEMES.map((item) => item.id);
  const rivals = { ...fallback.rivals };
  for (const id of Object.keys(rivals)) {
    const source = isRecord(raw.rivals) ? raw.rivals[id] : null;
    if (!isRecord(source)) continue;
    rivals[id] = { points: count(source.points), plan: PLANS.includes(source.plan as RivalPlan) ? (source.plan as RivalPlan) : 'steady', duels: count(source.duels), duelWins: count(source.duelWins) };
  }
  const themeBests: LegendsState['themeBests'] = {};
  for (const id of themeIds) {
    const best = isRecord(raw.themeBests) ? count(raw.themeBests[id]) : 0;
    if (best > 0) themeBests[id] = best;
  }
  const pack = isRecord(raw.pack) ? raw.pack : {};
  const tools = TOOLS.filter((id) => list(raw.tools).includes(id));
  return {
    recentThemes: list(raw.recentThemes).filter((id): id is ThemeId => themeIds.includes(id as ThemeId)).slice(0, THEMES_REMEMBERED),
    themeBests,
    rivals,
    pack: { fuel: share(pack.fuel, 1), wear: share(pack.wear, 0), kits: count(pack.kits, 5), finds: count(pack.finds, 99), scouted: Boolean(pack.scouted), camp: Boolean(pack.camp) },
    postcards: list(raw.postcards).map(parsePostcard).filter((item): item is Postcard => item != null).slice(0, POSTCARD_LIMIT),
    secrets: [...new Set(list(raw.secrets).filter((id): id is string => typeof id === 'string' && /^secret-[a-z]+-\d$/.test(id)))].slice(0, 15),
    tools,
    tool: tools.includes(raw.tool as ToolId) ? (raw.tool as ToolId) : null,
    festival: list(raw.festival)
      .filter(isRecord)
      .filter((item) => typeof item.id === 'string' && /^\d{4}-\d{2}-\d{2}-[a-z]+$/.test(item.id) && MEDALS.includes(item.medal as Medal))
      .map((item) => ({ id: item.id as string, medal: item.medal as Medal, value: typeof item.value === 'number' && Number.isFinite(item.value) ? Math.max(0, item.value) : 0 }))
      .slice(-FESTIVAL_SCORE_LIMIT),
  };
}

export function withLegends(save: SaveData, patch: Partial<LegendsState>): SaveData {
  return { ...save, legends: { ...save.legends, ...patch } };
}
