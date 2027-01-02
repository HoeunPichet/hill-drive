import type { Medal } from '../../shared/types';

/** Modes with their own rules. Bosses and elimination use the race loop, the others a solo run. */
export type SpecialKind = 'boss' | 'elimination' | 'stunt' | 'cargo' | 'treasure' | 'arcade';

export interface SpecialRun {
  kind: SpecialKind;
  /** Boss, field strength, arena, job, or environment. */
  id: string;
  /** Course of this attempt, where the mode does not fix it. */
  seed?: number;
}

export interface PedalPace {
  down: number;
  up: number;
}

export type CargoGrade = 'S' | 'A' | 'B' | 'C';

export interface BossRecord {
  wins: number;
  losses: number;
  bestTime: number | null;
  stars: number;
}

export interface EliminationRecord {
  runs: number;
  wins: number;
  streak: number;
  bestStreak: number;
}

export interface StuntRecord {
  best: number;
  medal: Medal;
}

export interface CargoRecord {
  grade: CargoGrade;
  integrity: number;
  time: number;
}

export interface SpecialsState {
  bosses: Record<string, BossRecord>;
  elimination: Record<string, EliminationRecord>;
  stunt: Record<string, StuntRecord>;
  cargo: Record<string, CargoRecord>;
  /** Relic ids. Each one pays once. */
  relics: string[];
  /** Trips per environment after its set is complete. Each trip buries the supplies somewhere else. */
  trips: Record<string, number>;
  arcade: Record<string, number>;
}

/** What the HUD draws for a special run. Each mode fills in the parts it has. */
export interface SpecialHud {
  kind: SpecialKind;
  title: string;
  detail: string;
  /** Seconds left of the clock that matters in this mode. */
  clock: number | null;
  clockLabel: string;
  score: number | null;
  combo: number;
  meter: { label: string; value: number; tone: 'good' | 'warn' | 'bad' } | null;
  pips: { label: string; have: number; lost: number; need: number } | null;
  danger: boolean;
}

export interface SpecialResult {
  kind: SpecialKind;
  id: string;
  title: string;
  headline: string;
  cleared: boolean;
  coins: number;
  /** 0 to 3, or null for a mode that does not use them. */
  stars: number | null;
  medal?: Medal;
  grade?: CargoGrade | null;
  /** Course of an elimination, for a rematch on the same ridge. */
  seed?: number;
  lines: { label: string; value: string }[];
  best: string;
  newBest: boolean;
  /** Names of looks this run unlocked. */
  unlocked: string[];
  quote?: string;
  /** What would make the next attempt better. */
  tip: string;
}
