import type { BiomeId, SaveData } from '../../shared/types';
import { BIOMES } from '../terrain/biomes';
import { specialsOf, withSpecials } from './state';
import type { CargoGrade, PedalPace, SpecialHud, SpecialResult } from './types';

export type CargoType = 'crates' | 'glass' | 'liquid' | 'stone';

/** How each load is hurt and how it drives. The load is part of the vehicle, never a pile of loose bodies. */
export const CARGO_TYPES: Record<CargoType, { name: string; care: string; softImpact: number; impactHarm: number; slosh: number; engine: number; top: number; pedal?: PedalPace }> = {
  crates: { name: 'Sturdy crates', care: 'Takes a knock. The clock is the hard part.', softImpact: 7, impactHarm: 4, slosh: 0, engine: 1, top: 1 },
  glass: { name: 'Glass panes', care: 'Every hard landing breaks some. Meet the slope.', softImpact: 3, impactHarm: 6, slosh: 0, engine: 1, top: 1 },
  liquid: { name: 'Open water tank', care: 'The gas follows your foot slowly, so pumping it does nothing. Let off before a downhill and the water stays level.', softImpact: 6, impactHarm: 4, slosh: 1, engine: 0.95, top: 0.97, pedal: { down: 2, up: 0.9 } },
  stone: { name: 'Cut stone', care: 'Heavy. Carry speed into each climb, and save fuel.', softImpact: 6.5, impactHarm: 3.5, slosh: 0, engine: 0.8, top: 0.9 },
};

export interface CargoJob {
  id: string;
  title: string;
  from: string;
  brief: string;
  type: CargoType;
  biome: BiomeId;
  seed: number;
  distance: number;
  /** Seconds for the top grade. */
  par: number;
  coins: number;
  /** How easily this load is thrown about, against plain water. */
  slosh?: number;
  /** Share of the tank for a trip without a single can on the way. */
  fuel?: number;
}

export const CARGO_MODE = 'challenge' as const;
export const CARGO_CRATES = 4;
const WRECK_HARM = 30;

export const CARGO_JOBS: CargoJob[] = [
  { id: 'seed-run', title: 'Seed for the high farm', from: 'Ana, seed store', brief: 'The sowing window closes today.', type: 'crates', biome: 'countryside', seed: 18013, distance: 600, par: 37.5, coins: 200 },
  { id: 'greenhouse', title: 'Panes for the greenhouse', from: 'Ilyas, glazier', brief: 'Twelve panes. I would like twelve panes at the other end.', type: 'glass', biome: 'countryside', seed: 18041, distance: 550, par: 38, coins: 260 },
  { id: 'dry-well', title: 'Water for the dry well', from: 'Noor, dune camp', brief: 'The tank has no lid. Drive like it.', type: 'liquid', biome: 'desert', seed: 18059, distance: 600, par: 46, coins: 290 },
  { id: 'shelter', title: 'Stone for the snow shelter', from: 'Petra, mountain crew', brief: 'Four blocks, a short tank, no cans on the way. Use the downhills.', type: 'stone', biome: 'snow', seed: 18077, distance: 550, par: 52, coins: 310, fuel: 0.72 },
  { id: 'field-clinic', title: 'Vials for the clinic', from: 'Dr. Osei, field clinic', brief: 'Glass again, and this time people are waiting.', type: 'glass', biome: 'jungle', seed: 18089, distance: 700, par: 52, coins: 350 },
  { id: 'vent-station', title: 'Coolant for the vent station', from: 'Station 9', brief: 'Open coolant, thicker than water, over broken rock. Nobody else took this one.', type: 'liquid', biome: 'volcanic', seed: 18121, distance: 600, par: 54, coins: 400, slosh: 0.73 },
];

export function cargoJobById(id: string | null | undefined): CargoJob | null {
  return CARGO_JOBS.find((job) => job.id === id) ?? null;
}

export function cargoGate(save: SaveData, job: CargoJob): { ok: true } | { ok: false; error: string } {
  if (!save.unlockedBiomes.includes(job.biome)) return { ok: false, error: `Drive ${BIOMES[job.biome].unlockDistance} m in one run to open ${BIOMES[job.biome].name}` };
  const before = CARGO_JOBS[CARGO_JOBS.indexOf(job) - 1];
  if (before && !specialsOf(save).cargo[before.id]) return { ok: false, error: `Deliver "${before.title}" first` };
  return { ok: true };
}

export interface CargoState {
  integrity: number;
  /** How far the load leans, -1 to 1. Only liquid uses it. */
  lean: number;
  leanSpeed: number;
  lastSpeed: number;
  push: number;
  /** The part of the push the water has settled into. */
  steady: number;
  knocks: number;
  spilled: number;
  wrecks: number;
  sinceHarm: number;
}

export function createCargo(): CargoState {
  return { integrity: 100, lean: 0, leanSpeed: 0, lastSpeed: 0, push: 0, steady: 0, knocks: 0, spilled: 0, wrecks: 0, sinceHarm: 9 };
}

export function cratesLeft(integrity: number): number {
  return Math.ceil((Math.max(0, integrity) / 100) * CARGO_CRATES);
}

const SPILL_AT = 0.55;
const SLOSH = 2.3;

/** The load feels the real landing and the real change of speed. Harm is bounded per event, so one step never empties it. */
export function stepCargo(
  state: CargoState,
  type: CargoType,
  step: { dt: number; speed: number; grounded: boolean; impact: number | null; wreck: boolean; reviving: boolean },
  thick = 1,
): { label: string | null; fell: boolean; lost: boolean } {
  const rules = CARGO_TYPES[type];
  const before = cratesLeft(state.integrity);
  let label: string | null = null;
  state.sinceHarm += step.dt;
  if (step.reviving && !step.wreck) {
    state.lastSpeed = step.speed;
    state.push = 0;
    state.steady = 0;
    state.lean = 0;
    state.leanSpeed = 0;
    return { label: null, fell: false, lost: state.integrity <= 0 };
  }
  if (step.wreck) {
    state.wrecks += 1;
    state.integrity -= WRECK_HARM;
    label = `Wreck. Load -${WRECK_HARM}%`;
  } else if (step.impact != null && step.impact > rules.softImpact) {
    const harm = Math.min(28, Math.max(3, Math.round((step.impact - rules.softImpact) * rules.impactHarm)));
    state.integrity -= harm;
    state.knocks += 1;
    label = `Hard landing. Load -${harm}%`;
  }
  if (rules.slosh > 0 && !step.wreck) {
    // The push is smoothed, because a single step of wheel contact noise is not what moves water.
    const accel = step.dt > 0 ? (step.speed - state.lastSpeed) / step.dt : 0;
    state.push += (Math.max(-14, Math.min(14, accel)) - state.push) * Math.min(1, step.dt * 8);
    // Water settles into a steady pull, so an even launch is safe. What throws it is a pull that changes.
    state.steady += (state.push - state.steady) * Math.min(1, step.dt * 1.3);
    state.leanSpeed += (-(state.push - state.steady * 0.65) * SLOSH * rules.slosh * thick - state.lean * 17 - state.leanSpeed * 2.6) * step.dt;
    state.lean = Math.max(-1, Math.min(1, state.lean + state.leanSpeed * step.dt));
    const over = Math.abs(state.lean) - SPILL_AT;
    if (over > 0) {
      const spill = Math.min(0.5, (0.25 + over * 1.2) * step.dt * 30);
      state.integrity -= spill;
      state.spilled += spill;
      if (!label && state.sinceHarm > 1.2) {
        label = 'Spilling. Keep the pull even';
        state.sinceHarm = 0;
      }
    }
  }
  state.lastSpeed = step.speed;
  state.integrity = Math.max(0, state.integrity);
  return { label, fell: cratesLeft(state.integrity) < before, lost: state.integrity <= 0 };
}

export function cargoGrade(job: CargoJob, integrity: number, time: number): CargoGrade {
  if (integrity >= 90 && time <= job.par) return 'S';
  if (integrity >= 75 && time <= job.par * 1.25) return 'A';
  if (integrity >= 45) return 'B';
  return 'C';
}

export function cargoHud(job: CargoJob, state: CargoState, elapsed: number): SpecialHud {
  const left = job.par - elapsed;
  return {
    kind: 'cargo', title: CARGO_TYPES[job.type].name,
    detail: left > 0 ? 'Inside the S grade time' : `${Math.ceil(-left)} s over the S grade time`,
    clock: Math.max(0, left), clockLabel: 'S time', score: null, combo: 0,
    meter: {
      label: job.type === 'liquid' && Math.abs(state.lean) > SPILL_AT * 0.7 ? `Load ${Math.round(state.integrity)}%, sloshing` : `Load ${Math.round(state.integrity)}%`,
      value: state.integrity / 100, tone: state.integrity >= 75 ? 'good' : state.integrity >= 45 ? 'warn' : 'bad',
    },
    pips: { label: 'Crates', have: cratesLeft(state.integrity), lost: CARGO_CRATES - cratesLeft(state.integrity), need: CARGO_CRATES },
    danger: state.integrity < 35,
  };
}

const GRADE_PAY: Record<CargoGrade, number> = { S: 1.3, A: 1, B: 0.7, C: 0.4 };
const GRADES: CargoGrade[] = ['C', 'B', 'A', 'S'];
const REPEAT_SHARE = 0.45;

export function settleCargo(
  save: SaveData,
  runId: string,
  job: CargoJob,
  state: CargoState,
  run: { delivered: boolean; time: number; distance: number; dry?: boolean },
): { save: SaveData; result: SpecialResult } {
  const before = specialsOf(save).cargo[job.id];
  const delivered = run.delivered && state.integrity > 0;
  const grade = delivered ? cargoGrade(job, state.integrity, run.time) : null;
  const better = grade != null && (!before || GRADES.indexOf(grade) > GRADES.indexOf(before.grade));
  const newBest = grade != null && (better || (before!.grade === grade && run.time < before!.time));
  const coins = grade ? Math.floor(job.coins * GRADE_PAY[grade] * (better ? 1 : REPEAT_SHARE)) : Math.min(30, Math.floor(run.distance / 20));
  let next = save;
  if (save.lastSettledRunId !== runId) {
    if (grade && newBest) {
      next = withSpecials(save, { cargo: { ...specialsOf(save).cargo, [job.id]: { grade, integrity: Math.round(state.integrity), time: run.time } } });
    }
    next = { ...next, currency: next.currency + coins, lastSettledRunId: runId, stats: { ...next.stats, totalRuns: next.stats.totalRuns + 1 } };
  }
  const record = specialsOf(next).cargo[job.id];
  const slow = run.time > job.par;
  return {
    save: next,
    result: {
      kind: 'cargo', id: job.id, title: job.title, headline: grade ? `Delivered, grade ${grade}` : state.integrity <= 0 ? 'The load is gone' : 'Not delivered', cleared: grade != null, coins, stars: null, grade, newBest,
      best: record ? `Best grade ${record.grade}, ${record.time.toFixed(1)} s` : 'Not delivered yet',
      lines: [
        { label: 'Load that arrived', value: `${Math.round(state.integrity)}%` },
        { label: 'Time', value: `${run.time.toFixed(1)} s, S needs ${job.par} s` },
        ...(state.knocks ? [{ label: 'Hard landings', value: String(state.knocks) }] : []),
        ...(state.spilled >= 1 ? [{ label: 'Spilled', value: `${Math.round(state.spilled)}%` }] : []),
        ...(state.wrecks ? [{ label: 'Wrecks', value: String(state.wrecks) }] : []),
      ],
      unlocked: [], quote: grade === 'S' ? 'Every piece, and early. I am keeping your number.' : grade ? 'It got here. Thank you.' : undefined,
      tip: !grade && run.dry && state.integrity > 0
        ? 'The tank ran dry with the load still aboard. Roll down the hills off the gas, and keep Rush for a climb.'
        : !grade
        ? 'Slow down before a crest. A revival keeps you going, but it costs almost a third of the load.'
        : grade === 'S'
          ? 'Top grade. The next job is heavier.'
          : slow && state.integrity >= 90
            ? 'The load was fine. You have room to drive faster.'
            : CARGO_TYPES[job.type].care,
    },
  };
}
