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
  const coins = distance < 60 ? 0 : Math.min(PAY_CAP, Math.floor(distance / 16 + run.coins / 2)) + (newBest && distance >= 200 ? BEST_COINS : 0);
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
        { label: 'Checkpoints', value: String(state.gate - 1) },
        { label: 'Coins on the road', value: String(run.coins) },
        { label: 'Items used', value: String(run.powers.used) },
        ...(run.powers.saves ? [{ label: 'Shield saves', value: String(run.powers.saves) }] : []),
        { label: 'Ended by', value: run.timeUp ? 'The clock' : 'An empty tank' },
      ],
      unlocked: [],
      tip: run.powers.held ? 'You ended with an item in the slot. Use it early, the next box is never far.' : 'Nitro is worth most on a climb. Keep a shield for the crest after it.',
    },
  };
}
