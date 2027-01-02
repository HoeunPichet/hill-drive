import type { GhostSample, RunEndReason } from '../../shared/types';
import { ghostTimeAtDistance } from './sectors';

/** Road is counted in stretches of this length. */
export const COACH_BIN = 20;
/** An Endless run past this keeps counting in the last stretch, so a long drive stays small in memory. */
const COACH_BINS = 300;

interface CoachBin {
  seconds: number;
  brake: number;
  coast: number;
  spin: number;
  air: number;
  hard: number;
}

export interface CoachLog {
  bins: CoachBin[];
}

export interface CoachStep {
  dt: number;
  distance: number;
  throttle: number;
  brake: number;
  grounded: boolean;
  slip: number;
  /** A hard landing in this step. */
  hard: boolean;
  climbing: boolean;
}

export type CoachCause = 'hard' | 'brake' | 'spin' | 'air' | 'coast' | 'pace';

export interface CoachReport {
  /** Eighths of a timed course against the best run before this one. */
  sectors: { from: number; to: number; delta: number }[];
  total: number | null;
  /** What to try next, in one sentence each. */
  title: string;
  tip: string;
  from: number;
  to: number;
  cause: CoachCause;
  /** What already works. */
  praise: string;
}

export function createCoachLog(): CoachLog {
  return { bins: [] };
}

export function logCoach(log: CoachLog, step: CoachStep): void {
  const index = Math.min(COACH_BINS - 1, Math.max(0, Math.floor(step.distance / COACH_BIN)));
  while (log.bins.length <= index) log.bins.push({ seconds: 0, brake: 0, coast: 0, spin: 0, air: 0, hard: 0 });
  const bin = log.bins[index]!;
  bin.seconds += step.dt;
  if (step.hard) bin.hard += 1;
  if (!step.grounded) {
    bin.air += step.dt;
    return;
  }
  if (step.brake > 0.3) bin.brake += step.dt;
  else if (step.throttle < 0.25) bin.coast += step.dt;
  if (step.slip > 0.14 && step.throttle > 0.5) bin.spin += step.dt;
}

/** Rough seconds each habit costs. They only rank the causes and are never shown as a measurement. */
const COST: Record<Exclude<CoachCause, 'pace'>, number> = { hard: 0.7, brake: 0.8, spin: 0.55, air: 0.16, coast: 0.45 };

function causeIn(log: CoachLog, from: number, to: number): { cause: CoachCause; cost: number } {
  const sum = { hard: 0, brake: 0, spin: 0, air: 0, coast: 0 };
  for (let i = Math.floor(from / COACH_BIN); i < Math.min(log.bins.length, Math.ceil(to / COACH_BIN)); i += 1) {
    const bin = log.bins[i]!;
    for (const key of ['hard', 'brake', 'spin', 'air', 'coast'] as const) sum[key] += bin[key] * COST[key];
  }
  let cause: CoachCause = 'pace';
  let cost = 0.25;
  for (const key of ['hard', 'brake', 'spin', 'air', 'coast'] as const) {
    if (sum[key] > cost) {
      cause = key;
      cost = sum[key];
    }
  }
  return { cause, cost };
}

const TIPS: Record<CoachCause, { title: string; tip: string }> = {
  hard: { title: 'Land along the slope', tip: 'A hard landing throws speed away. In the air, brake to lower the nose and gas to lift it, until the vehicle matches the ground below.' },
  brake: { title: 'Trust the next crest', tip: 'You braked a lot here. Lifting off the gas a little earlier costs less speed than the brake.' },
  spin: { title: 'Ease off when the wheels spin', tip: 'Spinning wheels push less. About half the gas until they grip gets you up faster.' },
  air: { title: 'Keep the wheels down', tip: 'The engine does nothing in the air. Lift just before a sharp crest and get back on the gas after it.' },
  coast: { title: 'Back on the gas sooner', tip: 'You rolled here without gas. The road lets you drive it.' },
  pace: { title: 'Carry more speed in', tip: 'No single mistake here. Enter it faster, with Rush if it climbs.' },
};

/** Where a run was won and lost. Times are compared only for a finished course with an earlier best run on it. */
export function coachReport(log: CoachLog, run: { finished: boolean; reason: RunEndReason; distance: number; samples: GhostSample[]; previous: GhostSample[] | null }): CoachReport | null {
  if (run.distance < 60 || log.bins.length === 0) return null;
  const end = run.samples[run.samples.length - 1];
  const old = run.previous?.[run.previous.length - 1];
  const sectors: CoachReport['sectors'] = [];
  let total: number | null = null;
  if (run.finished && end && old && old.x - 6 >= run.distance - 4) {
    const parts = 8;
    let before = 0;
    for (let i = 1; i <= parts; i += 1) {
      const to = (run.distance * i) / parts;
      const gap = i === parts ? end.t - old.t : (ghostTimeAtDistance(run.samples, to) ?? end.t) - (ghostTimeAtDistance(run.previous!, to) ?? old.t);
      sectors.push({ from: (run.distance * (i - 1)) / parts, to, delta: gap - before });
      before = gap;
    }
    total = end.t - old.t;
  }
  let from = 0;
  let to = run.distance;
  const worst = [...sectors].sort((a, b) => b.delta - a.delta)[0];
  if (!run.finished && run.reason !== 'fuel') {
    // A wreck is about the metres just before it.
    from = Math.max(0, run.distance - 60);
  } else if (worst && worst.delta > 0.05) ({ from, to } = worst);
  else {
    // Without a run to compare, the stretch where habits cost the most.
    let most = 0;
    for (let at = 0; at < run.distance; at += COACH_BIN * 2) {
      const found = causeIn(log, at, at + COACH_BIN * 3);
      if (found.cause !== 'pace' && found.cost > most) {
        most = found.cost;
        from = at;
        to = Math.min(run.distance, at + COACH_BIN * 3);
      }
    }
  }
  const { cause } = causeIn(log, from, to);
  let advice = TIPS[cause];
  if (!run.finished && run.reason === 'rollover') advice = { title: 'Keep it on its wheels', tip: 'Lift off the gas before the crest. If the nose still comes up in the air, a touch of brake brings it down.' };
  else if (!run.finished && run.reason === 'crash') advice = { title: 'Look one hill further', tip: 'You left the road here. Less speed over the crest keeps the landing on it.' };
  else if (!run.finished && run.reason === 'fuel') advice = { title: 'Let the hills pull you', tip: 'The tank ran dry. Off the gas on the way down costs hardly any speed and leaves fuel for the next climb.' };

  const all = log.bins.reduce((sum, bin) => ({ hard: sum.hard + bin.hard, spin: sum.spin + bin.spin, brake: sum.brake + bin.brake, seconds: sum.seconds + bin.seconds }), { hard: 0, spin: 0, brake: 0, seconds: 0 });
  const best = [...sectors].sort((a, b) => a.delta - b.delta)[0];
  const praise =
    best && best.delta < -0.05 ? `${Math.round(best.from)} to ${Math.round(best.to)} m was ${(-best.delta).toFixed(2)} s faster than your best run.`
    : all.hard === 0 ? 'Not one hard landing.'
    : all.spin < all.seconds * 0.03 ? 'The wheels hardly spun.'
    : all.brake < all.seconds * 0.05 ? 'Almost no braking.'
    : '';
  return { sectors, total, ...advice, from, to, cause, praise };
}
