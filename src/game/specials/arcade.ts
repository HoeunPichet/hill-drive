import type { BiomeId, SaveData } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import type { PowerState } from './powerups';
import { specialsOf, withSpecials } from './state';
import type { SpecialHud, SpecialResult } from './types';

/** Distance against a clock that only checkpoints refill. Items are everywhere, and each checkpoint gives a little less. */
export const ARCADE_START = 32;
export const ARCADE_GATE = 200;
const GATE_SECONDS = 14;
const GATE_FLOOR = 8.5;
const GATE_FADE = 0.55;

export const ARCADE_SEEDS: Record<BiomeId, number> = { countryside: 20011, desert: 20023, snow: 20047, jungle: 20063, volcanic: 20089 };

export interface ArcadeState {
  left: number;
  gate: number;
}

export function createArcade(): ArcadeState {
  return { left: ARCADE_START, gate: 1 };
}

export function gateSeconds(gate: number): number {
  return Math.max(GATE_FLOOR, GATE_SECONDS - (gate - 1) * GATE_FADE);
}

export function stepArcade(state: ArcadeState, dt: number, distance: number): { added: number; over: boolean } {
  state.left = Math.max(0, state.left - dt);
  if (distance >= state.gate * ARCADE_GATE) {
    const added = gateSeconds(state.gate);
    state.left += added;
    state.gate += 1;
    return { added, over: false };
  }
  return { added: 0, over: state.left <= 0 };
}

export function arcadeHud(state: ArcadeState, distance: number, best: number): SpecialHud {
  return {
    kind: 'arcade', title: 'Arcade Run',
    detail: `Checkpoint in ${Math.max(0, Math.ceil(state.gate * ARCADE_GATE - distance))} m, +${gateSeconds(state.gate).toFixed(0)} s${best > 0 ? `. Best ${best} m` : ''}`,
    clock: state.left, clockLabel: 'Time', score: null, combo: 0, meter: null, pips: null, danger: state.left < 7,
  };
}

export function arcadeGate(save: SaveData, biome: BiomeId): { ok: true } | { ok: false; error: string } {
  return save.unlockedBiomes.includes(biome) ? { ok: true } : { ok: false, error: `Drive ${BIOMES[biome].unlockDistance} m in one run to open ${BIOMES[biome].name}` };
}

const BEST_COINS = 60;
const PAY_CAP = 260;

/** Every part of the purse, so the results screen can add up to what was paid. */
export function arcadePay(distance: number, collected: number, newBest: boolean): { distance: number; road: number; over: number; best: number; total: number } {
  if (distance < 60) return { distance: 0, road: 0, over: 0, best: 0, total: 0 };
  const byDistance = Math.floor(distance / 16);
  const road = Math.floor(collected / 2);
  const over = Math.max(0, byDistance + road - PAY_CAP);
  const best = newBest && distance >= 200 ? BEST_COINS : 0;
  return { distance: byDistance, road, over, best, total: byDistance + road - over + best };
}

export function settleArcade(
  save: SaveData,
  runId: string,
  biome: BiomeId,
  state: ArcadeState,
  run: { distance: number; coins: number; powers: PowerState; timeUp: boolean },
): { save: SaveData; result: SpecialResult } {
  const distance = Math.floor(run.distance);
  const before = specialsOf(save).arcade[biome] ?? 0;
  const newBest = distance > before;
  const pay = arcadePay(distance, run.coins, newBest);
  const coins = pay.total;
  let next = save;
  if (save.lastSettledRunId !== runId) {
    if (newBest) next = withSpecials(save, { arcade: { ...specialsOf(save).arcade, [biome]: distance } });
    next = { ...next, currency: next.currency + coins, lastSettledRunId: runId, stats: { ...next.stats, totalRuns: next.stats.totalRuns + 1 } };
  }
  return {
    save: next,
    result: {
      kind: 'arcade', id: biome, title: 'Arcade Run', headline: `${distance} m`, cleared: distance >= ARCADE_GATE, coins, stars: null, newBest, best: `Best ${Math.max(before, distance)} m`,
      lines: [
        { label: `Distance, ${distance} m`, value: `+${pay.distance}` },
        { label: `${run.coins} road coins, worth half here`, value: `+${pay.road}` },
        ...(pay.over ? [{ label: `Over the ${PAY_CAP} a run can pay`, value: `-${pay.over}` }] : []),
        ...(pay.best ? [{ label: 'New best', value: `+${pay.best}` }] : []),
        { label: 'Checkpoints', value: String(state.gate - 1) },
        { label: 'Items used', value: String(run.powers.used) },
        ...(run.powers.saves ? [{ label: 'Shield saves', value: String(run.powers.saves) }] : []),
        { label: 'Ended by', value: run.timeUp ? 'The clock' : 'An empty tank' },
      ],
      unlocked: [],
      tip: run.powers.held ? 'You ended with an item in the slot. Use it early, the next box is never far.' : 'Nitro is worth most on a climb. Keep a shield for the crest after it.',
    },
  };
}
