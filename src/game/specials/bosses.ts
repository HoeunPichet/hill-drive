import type { BiomeId, PaintId, SaveData } from '../../shared/types';
import { BOT_PROFILES, type BotProfile } from '../race/bots';
import { BIOMES } from '../terrain/biomes';
import type { WeatherId } from '../terrain/weather';
import { specialsOf, withSpecials } from './state';
import type { SpecialHud, SpecialResult } from './types';

/**
 * A duel for three gates on the boss's own ridge. The boss drives the player's vehicle with the player's upgrades and the
 * same Rush, so only the driving and the course rule differ, and the rule counts for both.
 */
export interface BossDef {
  id: string;
  name: string;
  title: string;
  biome: BiomeId;
  seed: number;
  distance: number;
  personality: 'aggressive' | 'consistent' | 'risk';
  profile: BotProfile;
  /** Seconds the boss sits on a full Rush meter. */
  rushDelay: number;
  rule: { name: string; text: string; startRush?: number; weather?: WeatherId; gravity?: number; gateRush?: number };
  paint: PaintId;
  trophy: string;
  coins: number;
  intro: string;
  /** Said at a gate: the boss got there first, or the player did. */
  ahead: string;
  behind: string;
  beaten: string;
  wins: string;
}

export const GATE_SHARES = [0.25, 0.5, 0.75];
export const GATE_RUSH = 40;

const style = (base: 'medium' | 'hard', patch: Partial<BotProfile>): BotProfile => ({ ...BOT_PROFILES[base], ...patch });

export const BOSSES: BossDef[] = [
  {
    id: 'drover', name: 'Drover', title: 'Keeper of the first hill', biome: 'countryside', seed: 16103, distance: 1000,
    personality: 'consistent', profile: style('medium', { cruise: 0.72, mistakeRate: 0.03 }), rushDelay: 5,
    rule: { name: 'Loaded start', text: 'Both of you start with a full Rush meter.', startRush: 100 },
    paint: 'drover', trophy: 'boss-drover', coins: 380,
    intro: 'I have opened this gate every morning for thirty years. Show me why I should let you through.',
    ahead: 'Steady hands, steady wheels.', behind: 'Quick. Can you keep it up?',
    beaten: 'The gate is yours. Close it behind you.', wins: 'The hill will still be here tomorrow. So will I.',
  },
  {
    id: 'mirage', name: 'Mirage', title: 'Runner of the long dunes', biome: 'desert', seed: 16217, distance: 1100,
    personality: 'aggressive', profile: style('hard', { cruise: 0.92, airSkill: 0.8, mistakeRate: 0.03 }), rushDelay: 2.5,
    rule: { name: 'Crosswind', text: 'Gusts blow the whole way, for both of you.', weather: 'gust' },
    paint: 'mirage', trophy: 'boss-mirage', coins: 460,
    intro: 'You will see my dust, then you will not see me at all.',
    ahead: 'Did you blink?', behind: 'So you do see me.',
    beaten: 'I looked back, and you were real.', wins: 'You chased a shimmer. Everybody does at first.',
  },
  {
    id: 'glacier', name: 'Glacier', title: 'The patient one', biome: 'snow', seed: 16339, distance: 1100,
    personality: 'consistent', profile: style('hard', { cruise: 0.9, mistakeRate: 0.02, airSkill: 0.8 }), rushDelay: 1,
    rule: { name: 'Whiteout', text: 'Haze closes in. Read the road by its edge.', weather: 'haze' },
    paint: 'glacier', trophy: 'boss-glacier', coins: 540,
    intro: 'Ice forgives nobody who hurries. I never hurry.',
    ahead: 'Slow is smooth.', behind: 'You are spending grip you do not have.',
    beaten: 'You waited for the grip. Good.', wins: 'You fought the ice. I let it carry me.',
  },
  {
    id: 'thorn', name: 'Thorn', title: 'Voice of the wet trail', biome: 'jungle', seed: 16451, distance: 1200,
    personality: 'aggressive', profile: style('hard', { cruise: 0.92, mistakeRate: 0.03 }), rushDelay: 1,
    rule: { name: 'Hungry gates', text: 'Each gate fills most of the Rush meter of whoever takes it.', gateRush: 75 },
    paint: 'thorn', trophy: 'boss-thorn', coins: 620,
    intro: 'Three gates. I have never given one away.',
    ahead: 'Mine.', behind: 'Keep it. I want the next one.',
    beaten: 'You took what was mine. I like you.', wins: 'The trail bites. I told you.',
  },
  {
    id: 'cinder', name: 'Cinder', title: 'Last driver on the ridge', biome: 'volcanic', seed: 16573, distance: 1300,
    personality: 'risk', profile: style('hard', { cruise: 0.9, airSkill: 0.9 }), rushDelay: 2.5,
    rule: { name: 'Thin air', text: 'Gravity is lighter here. Jumps last longer and need a cleaner landing.', gravity: -16 },
    paint: 'cinder', trophy: 'boss-cinder', coins: 760,
    intro: 'Four drivers sent you up here. None of them wanted to come along.',
    ahead: 'Hotter than you thought?', behind: 'Finally. Somebody awake.',
    beaten: 'Then the summit has a new name on it. Yours.', wins: 'Every ridge needs a last driver. Not you, not yet.',
  },
];

export function bossById(id: string | null | undefined): BossDef | null {
  return BOSSES.find((boss) => boss.id === id) ?? null;
}

export function bossGate(save: SaveData, boss: BossDef): { ok: true } | { ok: false; error: string } {
  if (!save.unlockedBiomes.includes(boss.biome)) return { ok: false, error: `Drive ${BIOMES[boss.biome].unlockDistance} m in one run to open ${BIOMES[boss.biome].name}` };
  const before = BOSSES[BOSSES.indexOf(boss) - 1];
  if (before && !(specialsOf(save).bosses[before.id]?.wins ?? 0)) return { ok: false, error: `Beat ${before.name} first` };
  return { ok: true };
}

export interface DuelState {
  gates: { at: number; winner: 'player' | 'boss' | null }[];
}

export function createDuel(distance: number): DuelState {
  return { gates: GATE_SHARES.map((share) => ({ at: Math.round(distance * share), winner: null })) };
}

/** First across each gate takes it. When both cross in the same step, the one further past the line was there first. */
export function stepDuel(state: DuelState, player: number, boss: number): { index: number; winner: 'player' | 'boss' } | null {
  const index = state.gates.findIndex((gate) => gate.winner === null);
  const gate = state.gates[index];
  if (!gate || Math.max(player, boss) < gate.at) return null;
  gate.winner = player >= boss ? 'player' : 'boss';
  return { index, winner: gate.winner };
}

export function gatesWon(state: DuelState): number {
  return state.gates.filter((gate) => gate.winner === 'player').length;
}

/** One for the win, one for two gates or more, one for a drive without a revival. */
export function bossStars(won: boolean, gates: number, revivals: number): number {
  return won ? 1 + (gates >= 2 ? 1 : 0) + (revivals === 0 ? 1 : 0) : 0;
}

export function duelHud(boss: BossDef, state: DuelState, gap: number): SpecialHud {
  const next = state.gates.find((gate) => gate.winner === null);
  return {
    kind: 'boss', title: boss.name, detail: next ? `Next gate at ${next.at} m` : 'All gates passed. Finish first.',
    clock: null, clockLabel: '', score: null, combo: 0, meter: null,
    pips: { label: 'Gates', have: gatesWon(state), lost: state.gates.filter((gate) => gate.winner === 'boss').length, need: state.gates.length },
    danger: gap < -25,
  };
}

const STAR_COINS = 60;
const REMATCH_SHARE = 0.45;

export function settleBoss(
  save: SaveData,
  runId: string,
  boss: BossDef,
  run: { won: boolean; time: number | null; gates: number; revivals: number },
): { save: SaveData; result: SpecialResult } {
  const before = specialsOf(save).bosses[boss.id] ?? { wins: 0, losses: 0, bestTime: null, stars: 0 };
  const stars = bossStars(run.won, run.gates, run.revivals);
  const first = run.won && before.wins === 0;
  const newStars = Math.max(0, stars - before.stars);
  const coins = run.won ? (first ? boss.coins : Math.floor(boss.coins * REMATCH_SHARE)) + newStars * STAR_COINS : 30 + run.gates * 20;
  const faster = run.won && run.time != null && (before.bestTime == null || run.time < before.bestTime);
  const unlocked: string[] = [];
  let next = save;
  if (save.lastSettledRunId !== runId) {
    next = withSpecials(save, {
      bosses: {
        ...specialsOf(save).bosses,
        [boss.id]: {
          wins: before.wins + (run.won ? 1 : 0),
          losses: before.losses + (run.won ? 0 : 1),
          bestTime: faster ? run.time : before.bestTime,
          stars: Math.max(before.stars, stars),
        },
      },
    });
    next = { ...next, currency: next.currency + coins, lastSettledRunId: runId, stats: { ...next.stats, totalRuns: next.stats.totalRuns + 1 } };
    if (run.won) {
      if (!next.trophies.includes(boss.trophy)) next = { ...next, trophies: [...next.trophies, boss.trophy] };
      if (!next.cosmetics.unlockedPaints.includes(boss.paint)) {
        next = { ...next, cosmetics: { ...next.cosmetics, unlockedPaints: [...next.cosmetics.unlockedPaints, boss.paint] } };
        unlocked.push(`${boss.name} paint`);
      }
    }
  }
  const tip = !run.won
    ? 'Take a gate first and use its Rush on the next climb. A revival costs more than one gate gives.'
    : run.gates < 2
      ? 'Two gates earn the next star.'
      : run.revivals > 0
        ? 'A drive without a revival earns the last star.'
        : 'All three stars. The boss has nothing left to teach you.';
  return {
    save: next,
    result: {
      kind: 'boss', id: boss.id, title: `${boss.name}, ${boss.title.toLowerCase()}`, headline: run.won ? `You beat ${boss.name}` : `${boss.name} wins this one`,
      cleared: run.won, coins, stars, newBest: faster,
      best: (faster ? run.time : before.bestTime) != null ? `${(faster ? run.time! : before.bestTime!).toFixed(2)} s` : 'No win yet',
      lines: [
        { label: 'Gates taken', value: `${run.gates} of ${GATE_SHARES.length}` },
        { label: 'Revivals', value: String(run.revivals) },
        { label: 'Your time', value: run.time != null ? `${run.time.toFixed(2)} s` : 'No finish' },
      ],
      unlocked, quote: run.won ? boss.beaten : boss.wins, tip,
    },
  };
}
