import type { BiomeId, ModeId, RunEndReason, SaveData } from '../../shared/types';
import { damp } from '../../shared/math';
import type { PowerState } from './powerups';
import { JUMP_LENGTH, type Obstacle } from '../terrain/obstacles';
import { slopeAt } from '../terrain/height';
import { ARCADE_GATE, ARCADE_SEEDS, arcadeHud, createArcade, settleArcade, stepArcade } from './arcade';
import type { PedalPace } from './types';
import { CARGO_MODE, CARGO_TYPES, cargoHud, cargoJobById, createCargo, cratesLeft, settleCargo, stepCargo } from './cargo';
import { ARENA_DRIVE, ARENA_GRAVITY, ARENA_MODE, arenaById, arenaCourse, createStunt, settleStunt, stepStunt, stuntHud, type LandingZone } from './stunt';
import { createTreasure, settleTreasure, stepTreasure, TREASURE_BIOMES, TREASURE_DISTANCE, TREASURE_FUEL, TREASURE_MODE, treasureCourse, treasureHud, type Cache } from './treasure';
import { specialsOf } from './state';
import type { SpecialHud, SpecialResult, SpecialRun } from './types';

export interface SoloStep {
  dt: number;
  x: number;
  y: number;
  pitch: number;
  upY: number;
  speed: number;
  distance: number;
  elapsed: number;
  grounded: boolean;
  flying: boolean;
  /** Speed into the road of a landing in this step, or null. */
  impact: number | null;
  perfect: boolean;
  /** A revival starts in this step. */
  wreck: boolean;
  reviving: boolean;
}

export type SoloCue = 'good' | 'great' | 'bad' | 'beep';

export interface SoloEvent {
  /** News for the callout. */
  label?: string;
  cue?: SoloCue;
  end?: RunEndReason;
  /** The marks on the course changed, such as a find that is gone. */
  changed?: boolean;
}

export interface SoloFinish {
  reason: RunEndReason | null;
  distance: number;
  time: number;
  coins: number;
  powers: PowerState;
}

/** One solo mode with rules of its own. The run loop knows this interface and nothing about the modes behind it. */
export interface SoloRules {
  kind: SpecialRun['kind'];
  id: string;
  biome: BiomeId;
  mode: ModeId;
  seed: number;
  finish: number | null;
  ramps: Obstacle[];
  gravity?: number;
  /** Tank on the start line against a full one. */
  fuel: number;
  burnsFuel: boolean;
  powerUps: boolean;
  /** Decides what is in the item boxes. Where they stand belongs to the course. */
  itemSeed?: number;
  /** Coins and cans of the course. */
  pickups: boolean;
  /** Logs, rocks, and moving planks. */
  obstacles: boolean;
  /** Trail goals of the encounter director. */
  goals: boolean;
  drive: { engine: number; top: number; air: number };
  /** How fast the pedals go down and come up, per second. Left out, they follow a key at once like everywhere else. */
  pedal?: PedalPace;
  marks: () => { zones: LandingZone[]; caches: Cache[]; gateX: number | null; crates: number | null };
  step: (step: SoloStep) => SoloEvent;
  hud: (distance: number, elapsed: number) => SpecialHud;
  settle: (save: SaveData, runId: string, run: SoloFinish) => { save: SaveData; result: SpecialResult };
}

/**
 * A pedal on its way to where the driver wants it. With a `pace` it moves like a careful foot: it goes down in an even
 * sweep and comes up slower, so pumping a key adds up to holding it and is never the better way to drive.
 */
export function followPedal(now: number, want: number, quick: number, dt: number, pace?: PedalPace): number {
  if (!pace) return damp(now, want, quick, dt);
  return now + Math.max(-pace.up * dt, Math.min(pace.down * dt, want - now));
}

const PLAIN = { engine: 1, top: 1, air: 1 };
const NO_MARKS = { zones: [], caches: [], gateX: null, crates: null };

export function createSolo(save: SaveData, run: SpecialRun): SoloRules | null {
  if (run.kind === 'stunt') return stuntRules(run.id);
  if (run.kind === 'cargo') return cargoRules(run.id);
  if (run.kind === 'treasure') return treasureRules(save, run.id as BiomeId);
  if (run.kind === 'arcade') return arcadeRules(save, run.id as BiomeId);
  return null;
}

function stuntRules(id: string): SoloRules | null {
  const arena = arenaById(id);
  if (!arena) return null;
  const course = arenaCourse(arena);
  const state = createStunt(course.zones);
  return {
    kind: 'stunt', id, biome: arena.biome, mode: ARENA_MODE, seed: arena.seed, finish: null, ramps: course.ramps, gravity: ARENA_GRAVITY,
    fuel: 1, burnsFuel: false, powerUps: false, pickups: false, obstacles: false, goals: false, drive: ARENA_DRIVE,
    marks: () => ({ ...NO_MARKS, zones: course.zones }),
    step(step) {
      const clear = course.ramps.every((ramp) => Math.abs(ramp.x - step.x) > JUMP_LENGTH);
      const nose = clear && step.grounded ? step.pitch - Math.atan(slopeAt(step.x, arena.seed, 0.8, arena.biome, ARENA_MODE)) : 0;
      const out = stepStunt(state, { ...step, nose });
      const end = out.over ? ('finish' as const) : undefined;
      if (out.landed) return { end, label: `${out.landed.label} +${out.landed.points}`, cue: out.landed.points >= 900 ? 'great' : 'good' };
      if (out.lost) return { end, label: 'Combo lost', cue: 'bad' };
      return { end };
    },
    hud: () => stuntHud(arena, state),
    settle: (save, runId) => settleStunt(save, runId, arena, state),
  };
}

function cargoRules(id: string): SoloRules | null {
  const job = cargoJobById(id);
  if (!job) return null;
  const type = CARGO_TYPES[job.type];
  const state = createCargo();
  return {
    kind: 'cargo', id, biome: job.biome, mode: CARGO_MODE, seed: job.seed, finish: job.distance, ramps: [],
    fuel: job.fuel ?? 1, burnsFuel: true, powerUps: false, pickups: job.fuel == null, obstacles: true, goals: false, drive: { engine: type.engine, top: type.top, air: 1 }, pedal: type.pedal,
    marks: () => ({ ...NO_MARKS, crates: cratesLeft(state.integrity) }),
    step(step) {
      const out = stepCargo(state, job.type, step, job.slosh);
      return { label: out.label ?? undefined, cue: out.label ? 'bad' : undefined, changed: out.fell, end: out.lost ? 'crash' : undefined };
    },
    hud: (_, elapsed) => cargoHud(job, state, elapsed),
    settle: (save, runId, run) => settleCargo(save, runId, job, state, { delivered: run.reason === 'finish', time: run.time, distance: run.distance, dry: run.reason === 'fuel' }),
  };
}

function treasureRules(save: SaveData, biome: BiomeId): SoloRules | null {
  if (!TREASURE_BIOMES.includes(biome)) return null;
  const course = treasureCourse(save, biome);
  const state = createTreasure(course, save.legends.tool === 'detector' ? 80 : undefined);
  return {
    kind: 'treasure', id: biome, biome, mode: TREASURE_MODE, seed: course.seed, finish: TREASURE_DISTANCE, ramps: course.ramps,
    fuel: TREASURE_FUEL, burnsFuel: true, powerUps: false, pickups: false, obstacles: true, goals: false, drive: PLAIN,
    marks: () => ({ ...NO_MARKS, caches: course.caches }),
    step(step) {
      if (step.reviving) return {};
      const out = stepTreasure(state, step);
      if (out.found) return { label: `${out.found.name} found`, cue: 'great', changed: true };
      return { cue: out.beep ? 'beep' : undefined };
    },
    hud: () => treasureHud(state),
    settle: (from, runId, run) => settleTreasure(from, runId, biome, state, { finished: run.reason === 'finish', time: run.time }),
  };
}

function arcadeRules(save: SaveData, biome: BiomeId): SoloRules | null {
  const seed = ARCADE_SEEDS[biome];
  if (!seed) return null;
  const state = createArcade();
  const best = specialsOf(save).arcade[biome] ?? 0;
  return {
    kind: 'arcade', id: biome, biome, mode: 'adventure', seed, finish: null, ramps: [],
    // A new order for each run that settles. Restarting before that brings the same one back.
    itemSeed: seed + save.stats.totalRuns * 31,
    fuel: 1, burnsFuel: true, powerUps: true, pickups: true, obstacles: true, goals: false, drive: PLAIN,
    marks: () => ({ ...NO_MARKS, gateX: 6 + state.gate * ARCADE_GATE }),
    step(step) {
      const out = stepArcade(state, step.dt, step.distance);
      if (out.added) return { label: `Checkpoint +${out.added.toFixed(0)} s`, cue: 'great', changed: true };
      return { end: out.over ? 'finish' : undefined };
    },
    hud: (distance) => arcadeHud(state, distance, best),
    settle: (from, runId, run) =>
      settleArcade(from, runId, biome, state, { distance: run.distance, coins: run.coins, powers: run.powers, timeUp: run.reason === 'finish' }),
  };
}
