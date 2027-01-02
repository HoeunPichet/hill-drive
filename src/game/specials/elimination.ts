import type { BiomeId, RaceDifficulty, SaveData } from '../../shared/types';
import { defaultRaceSeed, pickFreshRaceSeed } from '../race/seed';
import { specialsOf, withSpecials } from './state';
import type { SpecialHud, SpecialResult } from './types';

/** Seconds between two cuts. The first is long enough to recover from a bad start. */
export const CUT_SECONDS = [24, 18, 15];
export const ELIMINATION_DISTANCE = 2000;
export const ELIMINATION_FIELD = 4;
/** From here on the HUD and the sound warn whoever is last. */
export const CUT_WARNING = 6;

export interface EliminationRacer {
  id: string;
  name: string;
  isPlayer: boolean;
  progress: number;
  revivals: number;
}

export interface EliminationState {
  cut: number;
  left: number;
  /** In the order they went out. */
  out: string[];
  winner: string | null;
}

export function createElimination(): EliminationState {
  return { cut: 0, left: CUT_SECONDS[0]!, out: [], winner: null };
}

/**
 * Who goes next: the shortest distance. Racers within a hand's width of each other are level, then the one with more
 * revivals goes, and when that is level too the player stays. A racer waiting to be revived keeps the distance it had.
 */
export function lastPlace(state: EliminationState, racers: EliminationRacer[]): EliminationRacer | null {
  const running = racers.filter((racer) => !state.out.includes(racer.id));
  if (running.length < 2) return null;
  return [...running].sort((a, b) => {
    const gap = a.progress - b.progress;
    if (Math.abs(gap) > 0.1) return gap;
    return b.revivals - a.revivals || Number(a.isPlayer) - Number(b.isPlayer);
  })[0]!;
}

/** Runs on race time. Returns the racer that went out in this step. */
export function stepElimination(state: EliminationState, dt: number, racers: EliminationRacer[], finish = Infinity): EliminationRacer | null {
  if (state.winner) return null;
  const running = racers.filter((racer) => !state.out.includes(racer.id));
  // Nobody is ever left on the road without an end: the finish line decides when it comes before the last cut.
  const over = [...running].filter((racer) => racer.progress >= finish).sort((a, b) => b.progress - a.progress)[0];
  if (over) {
    for (const racer of running.filter((item) => item !== over).sort((a, b) => a.progress - b.progress)) state.out.push(racer.id);
    state.winner = over.id;
    return null;
  }
  state.left -= dt;
  if (state.left > 0) return null;
  const last = lastPlace(state, racers);
  if (!last) return null;
  state.out.push(last.id);
  state.cut += 1;
  state.left = CUT_SECONDS[Math.min(state.cut, CUT_SECONDS.length - 1)]!;
  const rest = running.filter((racer) => racer !== last);
  if (rest.length === 1) state.winner = rest[0]!.id;
  return last;
}

/** 1 for the last one standing. */
export function eliminationPlace(state: EliminationState, id: string, field: number): number {
  const index = state.out.indexOf(id);
  return index < 0 ? 1 : field - index;
}

export function eliminationHud(state: EliminationState, racers: EliminationRacer[]): SpecialHud {
  const last = lastPlace(state, racers);
  const player = racers.find((racer) => racer.isPlayer)!;
  const running = racers.filter((racer) => !state.out.includes(racer.id));
  const inDanger = last?.isPlayer ?? false;
  const nextUp = Math.min(...running.filter((racer) => !racer.isPlayer).map((racer) => racer.progress));
  return {
    kind: 'elimination', title: running.length === 2 ? 'Final cut' : `${running.length} racers left`,
    detail: inDanger ? `You are last. ${Math.max(1, Math.ceil(nextUp - player.progress))} m to safety` : last ? `${last.name} is last, ${Math.max(0, Math.floor(player.progress - last.progress))} m behind you` : '',
    clock: Math.max(0, state.left), clockLabel: 'Next cut', score: null, combo: 0, meter: null, pips: null, danger: inDanger,
  };
}

/**
 * The ridge of the next race. It moves on with every race that was settled, so the board keeps its word, and the same
 * save and the same count always give the same ridge. `last` is the one just driven.
 */
export function eliminationSeed(save: SaveData, biome: BiomeId, last: number | null): number {
  const runs = Object.values(specialsOf(save).elimination).reduce((sum, item) => sum + item.runs, 0);
  const seed = pickFreshRaceSeed(biome, (defaultRaceSeed(biome) + 50021 + runs * 15013) >>> 0, ELIMINATION_DISTANCE);
  return seed === last ? pickFreshRaceSeed(biome, seed, ELIMINATION_DISTANCE) : seed;
}

export const WIN_COINS: Record<RaceDifficulty, number> = { easy: 180, medium: 250, hard: 330 };
const PLACE_SHARE = [1, 0.55, 0.3, 0.12];
const PAY_DISTANCE = 150;
const STREAK_COINS = 20;
const STREAK_CAP = 3;

export function settleElimination(
  save: SaveData,
  runId: string,
  difficulty: RaceDifficulty,
  run: { place: number; survived: number; order: string[]; distance: number; left?: boolean },
): { save: SaveData; result: SpecialResult } {
  const before = specialsOf(save).elimination[difficulty] ?? { runs: 0, wins: 0, streak: 0, bestStreak: 0 };
  const won = run.place === 1;
  const streak = won ? before.streak + 1 : 0;
  const bonus = won ? Math.min(STREAK_CAP, streak - 1) * STREAK_COINS : 0;
  // Waiting for the first cut, or leaving, is not a race.
  const raced = !run.left && run.distance >= PAY_DISTANCE;
  const coins = raced ? Math.floor(WIN_COINS[difficulty] * (PLACE_SHARE[run.place - 1] ?? 0.1)) + bonus : 0;
  let next = save;
  if (save.lastSettledRunId !== runId) {
    next = withSpecials(save, {
      elimination: {
        ...specialsOf(save).elimination,
        [difficulty]: { runs: before.runs + 1, wins: before.wins + (won ? 1 : 0), streak, bestStreak: Math.max(before.bestStreak, streak) },
      },
    });
    next = { ...next, currency: next.currency + coins, lastSettledRunId: runId, stats: { ...next.stats, totalRuns: next.stats.totalRuns + 1 } };
  }
  return {
    save: next,
    result: {
      kind: 'elimination', id: difficulty, title: 'Elimination Race', headline: won ? 'Last one standing' : `Out in ${ordinal(run.place)} place`, cleared: won, coins, stars: null,
      newBest: streak > before.bestStreak, best: `Longest win streak ${Math.max(before.bestStreak, streak)}`,
      lines: [
        { label: 'On the road for', value: `${run.survived.toFixed(1)} s` },
        ...(run.order.length ? [{ label: 'Went out', value: run.order.join(', ') }] : []),
        ...(bonus ? [{ label: `Streak of ${streak}`, value: `+${bonus} coins` }] : []),
      ],
      unlocked: [],
      tip: won ? 'Each win in a row pays more.' : 'Keep Nitro for the last seconds before a cut. Only the distance at that moment counts.',
    },
  };
}

export function ordinal(place: number): string {
  return ['first', 'second', 'third', 'fourth'][place - 1] ?? `${place}th`;
}
