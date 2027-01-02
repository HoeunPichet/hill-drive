import type { BiomeId, Medal, SaveData } from '../../shared/types';
import { heightAt, slopeAt } from '../terrain/height';
import { jumpObstacle, type Obstacle } from '../terrain/obstacles';
import { BIOMES } from '../terrain/biomes';
import { specialsOf, withSpecials } from './state';
import type { SpecialHud, SpecialResult } from './types';

/** A clock, a road of launch ramps, and a score that only counts once the wheels are back on the ground. */
export interface ArenaDef {
  id: string;
  name: string;
  biome: BiomeId;
  seed: number;
  blurb: string;
  spacing: number;
  rise: number;
  limits: { bronze: number; silver: number; gold: number };
}

export const ARENA_MODE = 'practice' as const;
export const ARENA_SECONDS = 75;
export const ARENA_GRAVITY = -11;
export const ARENA_DRIVE = { engine: 1.3, top: 1.12, air: 3 };
/** Longer than the jumps on the other courses, so a tall ramp is still a slope and not a wall. */
const RAMP_LENGTH = 20;
const FIRST_RAMP = 46;
const COURSE_END = 2200;

export const ARENAS: ArenaDef[] = [
  { id: 'meadow', name: 'Meadow Park', biome: 'countryside', seed: 17011, blurb: 'Even ground and roomy landings. Learn the flip here.', spacing: 84, rise: 4, limits: { bronze: 3000, silver: 8000, gold: 15000 } },
  { id: 'dunes', name: 'Dune Yard', biome: 'desert', seed: 17029, blurb: 'Loose sand before each ramp. Build speed early.', spacing: 86, rise: 4, limits: { bronze: 3000, silver: 8000, gold: 15000 } },
  { id: 'icebox', name: 'Icebox', biome: 'snow', seed: 17041, blurb: 'Slick run-ups, soft air. Gentle gas pays.', spacing: 86, rise: 4, limits: { bronze: 3000, silver: 8000, gold: 15000 } },
  { id: 'canopy', name: 'Canopy Line', biome: 'jungle', seed: 17053, blurb: 'Ramps stand closer. Keep the combo alive.', spacing: 74, rise: 3.8, limits: { bronze: 3000, silver: 8000, gold: 15000 } },
  { id: 'caldera', name: 'Caldera', biome: 'volcanic', seed: 17077, blurb: 'The tallest ramps on the map. Two flips fit in one jump.', spacing: 94, rise: 4.6, limits: { bronze: 3500, silver: 9000, gold: 17000 } },
];

export function arenaById(id: string | null | undefined): ArenaDef | null {
  return ARENAS.find((arena) => arena.id === id) ?? null;
}

export interface LandingZone {
  startX: number;
  endX: number;
}

function unevenness(x: number, length: number, arena: ArenaDef): number {
  let worst = 0;
  for (let dx = 0; dx <= length; dx += 3) worst = Math.max(worst, Math.abs(slopeAt(x + dx, arena.seed, 0.6, arena.biome, ARENA_MODE)));
  return worst;
}

/** Ramps on the flattest stretch near each mark, and the painted landing zone a good jump reaches. */
export function arenaCourse(arena: ArenaDef): { ramps: Obstacle[]; zones: LandingZone[] } {
  const ramps: Obstacle[] = [];
  const zones: LandingZone[] = [];
  for (let mark = FIRST_RAMP; mark < COURSE_END; mark += arena.spacing) {
    let x = mark;
    let best = Infinity;
    for (let dx = 0; dx <= 15; dx += 3) {
      const rough = unevenness(mark + dx - 10, RAMP_LENGTH + 42, arena);
      if (rough < best) {
        best = rough;
        x = mark + dx;
      }
    }
    const ramp = { ...jumpObstacle(x, arena.seed, arena.biome, ARENA_MODE, true, RAMP_LENGTH), id: `s-${ramps.length}`, rise: arena.rise };
    ramps.push(ramp);
    const lip = x + RAMP_LENGTH * 0.64;
    zones.push({ startX: lip + 13, endX: lip + 25 });
  }
  return { ramps, zones };
}

export type Trick = 'backflip' | 'frontflip' | 'big-air' | 'hop';

export interface StuntLanding {
  name: string;
  label: string;
  points: number;
  combo: number;
}

export interface StuntState {
  zones: LandingZone[];
  left: number;
  score: number;
  /** Landed, but not safe yet. A wreck takes it back. */
  pending: StuntLanding | null;
  pendingTimer: number;
  combo: number;
  comboTimer: number;
  recent: string[];
  lastX: number;
  flying: boolean;
  air: number;
  spin: number;
  lastPitch: number;
  tally: Record<string, { count: number; points: number }>;
  bestLanding: StuntLanding | null;
  wrecks: number;
  /** Seconds of the wheelie in progress. */
  wheelie: number;
}

export const COMBO_SECONDS = 7;
export const COMBO_MAX = 4;
export const BANK_SECONDS = 0.6;
const MIN_AIR = 0.5;
const WHEELIE_ANGLE = 0.2;
const WHEELIE_MIN = 0.7;
const WHEELIE_MAX = 3;
/** Two jumps from the same spot are one trick. */
const MIN_GAP = 18;

export function createStunt(zones: LandingZone[], seconds = ARENA_SECONDS): StuntState {
  return {
    zones, left: seconds, score: 0, pending: null, pendingTimer: 0, combo: 1, comboTimer: 0, recent: [], lastX: -Infinity,
    flying: false, air: 0, spin: 0, lastPitch: 0, tally: {}, bestLanding: null, wrecks: 0, wheelie: 0,
  };
}

/** The same trick again is worth less each time it repeats within the last four landings. */
export function varietyShare(recent: string[], trick: string): number {
  const repeats = recent.slice(-4).filter((item) => item === trick).length;
  return [1, 0.7, 0.5, 0.35, 0.25][repeats] ?? 0.25;
}

export interface StuntStep {
  dt: number;
  x: number;
  pitch: number;
  flying: boolean;
  grounded: boolean;
  upY: number;
  perfect: boolean;
  /** True in the step where a wreck starts a revival. */
  wreck: boolean;
  reviving: boolean;
  /** Angle of the nose over the road, or 0 where a ramp makes that meaningless. */
  nose?: number;
}

function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function stepStunt(state: StuntState, step: StuntStep): { landed?: StuntLanding; banked?: StuntLanding; lost?: boolean; over: boolean } {
  state.left = Math.max(0, state.left - step.dt);
  if (step.wreck) {
    const lost = state.pending != null || state.combo > 1;
    state.pending = null;
    state.combo = 1;
    state.comboTimer = 0;
    state.flying = false;
    state.wheelie = 0;
    state.wrecks += 1;
    return { lost, over: state.left <= 0 };
  }
  if (step.reviving) {
    state.flying = false;
    state.wheelie = 0;
    return { over: state.left <= 0 };
  }
  if (step.flying) {
    if (!state.flying) {
      state.flying = true;
      state.air = 0;
      state.spin = 0;
      state.lastPitch = step.pitch;
    }
    state.air += step.dt;
    state.spin += wrap(step.pitch - state.lastPitch);
    state.lastPitch = step.pitch;
    // The clock may run out in the air. The jump still counts when it lands.
    return { over: false };
  }

  let landed: StuntLanding | undefined;
  const up = step.grounded && (step.nose ?? 0) > WHEELIE_ANGLE && step.upY > 0.4;
  if (up) state.wheelie += step.dt;
  else {
    const held = state.wheelie;
    state.wheelie = 0;
    // It counts once the front is down again, and never twice from the same spot.
    if (held >= WHEELIE_MIN && step.grounded && !state.flying && step.x - state.lastX > MIN_GAP) landed = hold(state, 'Wheelie', 'wheelie', Math.round(Math.min(WHEELIE_MAX, held) * 320), step.x);
  }
  if (!landed && state.flying) {
    state.flying = false;
    if (step.grounded && state.air >= MIN_AIR && step.upY > 0.5 && step.x - state.lastX > MIN_GAP) {
      landed = keep(state, scoreLanding(state, step), step.x);
    }
  }
  if (!landed && state.comboTimer > 0) {
    state.comboTimer -= step.dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  let banked: StuntLanding | undefined;
  if (state.pending && !landed) {
    state.pendingTimer = step.grounded && step.upY > 0.5 ? state.pendingTimer - step.dt : state.pendingTimer;
    if (state.pendingTimer <= 0) banked = bank(state);
  }
  return { landed, banked, over: state.left <= 0 && !state.pending };
}

/** Starts the wait until a trick is safe. A second one before the first was safe keeps both. */
function keep(state: StuntState, landing: StuntLanding, x: number): StuntLanding {
  if (state.pending) bank(state);
  state.pending = landing;
  state.pendingTimer = BANK_SECONDS;
  state.lastX = x;
  state.comboTimer = COMBO_SECONDS;
  state.combo = Math.min(COMBO_MAX, state.combo + 0.5);
  return landing;
}

function hold(state: StuntState, name: string, signature: string, base: number, x: number): StuntLanding {
  const points = Math.round(base * varietyShare(state.recent, signature) * state.combo);
  state.recent = [...state.recent.slice(-3), signature];
  return keep(state, { name, label: name, points, combo: state.combo }, x);
}

function bank(state: StuntState): StuntLanding {
  const landing = state.pending!;
  state.pending = null;
  state.score += landing.points;
  // Only what reaches the score is listed, so the lines on the result add up to it.
  const entry = (state.tally[landing.name] ??= { count: 0, points: 0 });
  entry.count += 1;
  entry.points += landing.points;
  if (!state.bestLanding || landing.points > state.bestLanding.points) state.bestLanding = landing;
  return landing;
}

function scoreLanding(state: StuntState, step: StuntStep): StuntLanding {
  const flips = Math.floor(Math.abs(state.spin) / (Math.PI * 2) + 0.15);
  const trick: Trick = flips > 0 ? (state.spin > 0 ? 'backflip' : 'frontflip') : state.air >= 1.15 ? 'big-air' : 'hop';
  const signature = flips > 1 ? `${flips}x ${trick}` : trick;
  const zone = state.zones.some((item) => step.x >= item.startX && step.x <= item.endX);
  const base = Math.round(state.air * 200) + flips * 600 + (flips > 1 ? 500 : 0);
  const extras = (zone ? 250 : 0) + (step.perfect ? 200 : 0);
  const share = varietyShare(state.recent, signature);
  const points = Math.round((base * share + extras * Math.max(0.5, share)) * state.combo);
  const names: Record<Trick, string> = { backflip: 'Backflip', frontflip: 'Front flip', 'big-air': 'Big air', hop: 'Jump' };
  const name = flips > 1 ? `${flips === 2 ? 'Double' : 'Triple'} ${names[trick].toLowerCase()}` : names[trick];
  state.recent = [...state.recent.slice(-3), signature];
  return { name, label: `${name}${zone ? ' in the zone' : ''}${step.perfect ? ', perfect' : ''}`, points, combo: state.combo };
}

export function stuntHud(arena: ArenaDef, state: StuntState): SpecialHud {
  const medal = stuntMedal(arena, state.score);
  const next = medal === 'gold' ? null : medal === 'silver' ? ['gold', arena.limits.gold] : medal === 'bronze' ? ['silver', arena.limits.silver] : ['bronze', arena.limits.bronze];
  return {
    kind: 'stunt', title: arena.name,
    detail: state.pending ? `+${state.pending.points}, hold it` : next ? `${next[1]} for ${next[0]}` : 'Gold score. Keep going.',
    clock: state.left, clockLabel: 'Time', score: state.score, combo: state.combo,
    meter: state.comboTimer > 0 ? { label: 'Combo', value: state.comboTimer / COMBO_SECONDS, tone: state.comboTimer < 2 ? 'warn' : 'good' } : null,
    pips: null, danger: state.left < 10,
  };
}

export function stuntMedal(arena: ArenaDef, score: number): Medal {
  const { bronze, silver, gold } = arena.limits;
  return score >= gold ? 'gold' : score >= silver ? 'silver' : score >= bronze ? 'bronze' : 'none';
}

const MEDAL_PAY: Record<Medal, number> = { none: 30, bronze: 110, silver: 190, gold: 300 };
const RANK: Medal[] = ['none', 'bronze', 'silver', 'gold'];
const REPEAT_SHARE = 0.45;

export function arenaGate(save: SaveData, arena: ArenaDef): { ok: true } | { ok: false; error: string } {
  return save.unlockedBiomes.includes(arena.biome) ? { ok: true } : { ok: false, error: `Drive ${BIOMES[arena.biome].unlockDistance} m in one run to open ${BIOMES[arena.biome].name}` };
}

export function settleStunt(save: SaveData, runId: string, arena: ArenaDef, state: StuntState): { save: SaveData; result: SpecialResult } {
  const before = specialsOf(save).stunt[arena.id] ?? { best: 0, medal: 'none' as Medal };
  const medal = stuntMedal(arena, state.score);
  const better = RANK.indexOf(medal) > RANK.indexOf(before.medal);
  const coins = state.score <= 0 ? 0 : Math.floor(MEDAL_PAY[medal] * (better || before.best === 0 ? 1 : REPEAT_SHARE));
  const newBest = state.score > before.best;
  let next = save;
  if (save.lastSettledRunId !== runId) {
    next = withSpecials(save, {
      stunt: { ...specialsOf(save).stunt, [arena.id]: { best: Math.max(before.best, state.score), medal: better ? medal : before.medal } },
    });
    next = { ...next, currency: next.currency + coins, lastSettledRunId: runId, stats: { ...next.stats, totalRuns: next.stats.totalRuns + 1 } };
  }
  const tricks = Object.entries(state.tally).sort((a, b) => b[1].points - a[1].points).slice(0, 4);
  return {
    save: next,
    result: {
      kind: 'stunt', id: arena.id, title: arena.name, headline: `${state.score} points`, cleared: medal !== 'none', coins, stars: RANK.indexOf(medal), medal, newBest,
      best: `Best ${Math.max(before.best, state.score)}`,
      lines: [
        ...tricks.map(([name, item]) => ({ label: `${name} x${item.count}`, value: String(item.points) })),
        ...(state.bestLanding ? [{ label: 'Best landing', value: `${state.bestLanding.label}, ${state.bestLanding.points}` }] : []),
        ...(state.wrecks ? [{ label: 'Wrecks', value: String(state.wrecks) }] : []),
      ],
      unlocked: [],
      tip: state.wrecks > 1 ? 'A wreck costs the landing and the combo. Let go of the gas before the nose points up.' : 'Hold Gas in the air for a backflip and Brake for a front flip. Different tricks in a row pay full price.',
    },
  };
}

/** Height of the road for tests and camera work, in the arena's own terrain mode. */
export function arenaHeight(arena: ArenaDef, x: number): number {
  return heightAt(x, arena.seed, arena.biome, ARENA_MODE);
}
