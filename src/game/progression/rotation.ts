import { ROTATION_HISTORY_DAYS } from '../../shared/config';
import type { CareerChallenge } from '../../shared/types';
import { CAREER_CHALLENGES } from './career';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: string): boolean {
  return DATE_KEY.test(value);
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + days);
  return localDateKey(date);
}

function hashDate(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function rotationChallenge(dateKey: string): CareerChallenge {
  const index = hashDate(dateKey) % CAREER_CHALLENGES.length;
  return CAREER_CHALLENGES[index]!;
}

export function rotationHistory(today = localDateKey()): { dateKey: string; challenge: CareerChallenge }[] {
  const rows: { dateKey: string; challenge: CareerChallenge }[] = [];
  for (let i = 0; i < ROTATION_HISTORY_DAYS; i += 1) {
    const dateKey = shiftDateKey(today, -i);
    rows.push({ dateKey, challenge: rotationChallenge(dateKey) });
  }
  return rows;
}

export function parseDateKeys(value: unknown, cap: number): string[] {
  if (!Array.isArray(value)) return [];
  const keys = value.filter((item): item is string => typeof item === 'string' && isDateKey(item));
  return [...new Set(keys)].slice(-cap);
}
