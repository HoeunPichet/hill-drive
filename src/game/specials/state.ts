import type { Medal, SaveData } from '../../shared/types';
import type { BossRecord, CargoGrade, CargoRecord, EliminationRecord, SpecialsState, StuntRecord } from './types';

const ENTRY_CAP = 16;
const RELIC_CAP = 64;

export function defaultSpecials(): SpecialsState {
  return { bosses: {}, elimination: {}, stunt: {}, cargo: {}, relics: [], trips: {}, arcade: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function count(value: unknown, cap = 99999): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(cap, Math.max(0, Math.floor(value))) : 0;
}

function time(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/** Keeps entries with a plain id and a usable value. One damaged entry never costs the others. */
function table<T>(raw: unknown, read: (entry: Record<string, unknown>) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isRecord(raw)) return out;
  for (const [id, entry] of Object.entries(raw).slice(0, ENTRY_CAP)) {
    if (!/^[a-z0-9-]{1,32}$/.test(id) || !isRecord(entry)) continue;
    const value = read(entry);
    if (value) out[id] = value;
  }
  return out;
}

function numbers(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(raw)) return out;
  for (const [id, value] of Object.entries(raw).slice(0, ENTRY_CAP)) {
    if (/^[a-z0-9-]{1,32}$/.test(id) && count(value) > 0) out[id] = count(value);
  }
  return out;
}

const MEDALS: Medal[] = ['none', 'bronze', 'silver', 'gold'];
const GRADES: CargoGrade[] = ['S', 'A', 'B', 'C'];

export function parseSpecials(raw: unknown): SpecialsState {
  if (!isRecord(raw)) return defaultSpecials();
  return {
    bosses: table<BossRecord>(raw.bosses, (entry) => ({ wins: count(entry.wins), losses: count(entry.losses), bestTime: time(entry.bestTime), stars: count(entry.stars, 3) })),
    elimination: table<EliminationRecord>(raw.elimination, (entry) => ({
      runs: count(entry.runs),
      wins: count(entry.wins),
      streak: count(entry.streak),
      bestStreak: count(entry.bestStreak),
    })),
    stunt: table<StuntRecord>(raw.stunt, (entry) => ({ best: count(entry.best, 999999), medal: MEDALS.includes(entry.medal as Medal) ? (entry.medal as Medal) : 'none' })),
    cargo: table<CargoRecord>(raw.cargo, (entry) =>
      GRADES.includes(entry.grade as CargoGrade) ? { grade: entry.grade as CargoGrade, integrity: count(entry.integrity, 100), time: time(entry.time) ?? 0 } : null,
    ),
    relics: Array.isArray(raw.relics)
      ? [...new Set(raw.relics.filter((id): id is string => typeof id === 'string' && /^relic-[a-z]+-\d$/.test(id)))].slice(0, RELIC_CAP)
      : [],
    trips: numbers(raw.trips),
    arcade: numbers(raw.arcade),
  };
}

export function specialsOf(save: SaveData): SpecialsState {
  return save.uncharted?.specials ?? defaultSpecials();
}

export function withSpecials(save: SaveData, patch: Partial<SpecialsState>): SaveData {
  return { ...save, uncharted: { ...save.uncharted, specials: { ...specialsOf(save), ...patch } } };
}
