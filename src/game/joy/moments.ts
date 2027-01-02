import type { LegendaryMoment, MomentKind } from './state';

export const MOMENT_CAP = 6;
/** Early metres are a crowd of near-equal racers, so place changes there mean nothing. */
export const OVERTAKE_MIN_DISTANCE = 60;
const OVERTAKE_GAP = 40;

/** Higher ranks stay when a run has more moments than the card can hold. */
export const MOMENT_RANK: Record<MomentKind, number> = {
  'close-finish': 6,
  'goal-streak': 5,
  recovery: 4,
  'spectacular-jump': 4,
  overtake: 3,
  'big-air': 3,
  'near-miss': 3,
  'stunt-combo': 2,
  'perfect-landing': 2,
  'clean-landing': 1,
};
/** No kind may fill the card alone. */
const KIND_CAP: Record<MomentKind, number> = {
  'close-finish': 1,
  'goal-streak': 1,
  recovery: 1,
  'spectacular-jump': 1,
  overtake: 2,
  'big-air': 1,
  'near-miss': 1,
  'stunt-combo': 1,
  'perfect-landing': 1,
  'clean-landing': 1,
};

/** Metres between two close calls, so one obstacle counts once. */
const MISS_GAP = 60;

export interface MomentTracker {
  moments: LegendaryMoment[];
  lastLandingX: number;
  lastOvertakeX: number;
  lastChain: number;
  lastMissX: number;
  bestAir: number;
  recovered: boolean;
}

export function createMomentTracker(): MomentTracker {
  return { moments: [], lastLandingX: 0, lastOvertakeX: Number.NEGATIVE_INFINITY, lastChain: 0, lastMissX: Number.NEGATIVE_INFINITY, bestAir: 0, recovered: false };
}

/** Adds a moment. When its kind is full, the newest one takes the place of the oldest, which was the smaller feat. */
export function noteMoment(tracker: MomentTracker, kind: MomentKind, label: string, distance: number): LegendaryMoment {
  const moment = { kind, label, distance };
  const same = tracker.moments.filter((item) => item.kind === kind);
  if (same.length >= KIND_CAP[kind]) tracker.moments.splice(tracker.moments.indexOf(same[0]!), 1);
  tracker.moments.push(moment);
  return moment;
}

export function noteCleanLanding(tracker: MomentTracker, landings: number, distance: number): LegendaryMoment | null {
  if (landings <= 0 || distance < tracker.lastLandingX + 10) return null;
  tracker.lastLandingX = distance;
  return noteMoment(tracker, 'clean-landing', landings === 1 ? 'Clean landing' : `${landings} clean landings`, distance);
}

export function noteBigAir(tracker: MomentTracker, seconds: number, distance: number): LegendaryMoment | null {
  if (seconds < 0.75 || seconds <= tracker.bestAir + 0.05) return null;
  tracker.bestAir = seconds;
  return noteMoment(tracker, 'big-air', `${seconds.toFixed(1)} s in the air`, distance);
}

export function noteRecovery(tracker: MomentTracker, distance: number): LegendaryMoment | null {
  if (tracker.recovered) return null;
  tracker.recovered = true;
  return noteMoment(tracker, 'recovery', 'Back on the ridge', distance);
}

export function noteOvertake(
  tracker: MomentTracker,
  place: number,
  previousPlace: number,
  distance: number,
  rival = '',
): LegendaryMoment | null {
  if (previousPlace <= 0 || place >= previousPlace) return null;
  if (distance < OVERTAKE_MIN_DISTANCE || distance < tracker.lastOvertakeX + OVERTAKE_GAP) return null;
  tracker.lastOvertakeX = distance;
  return noteMoment(tracker, 'overtake', rival ? `Passed ${rival} for P${place}` : `Took P${place}`, distance);
}

export function noteStuntCombo(tracker: MomentTracker, chains: number, distance: number): LegendaryMoment | null {
  if (chains <= tracker.lastChain) return null;
  tracker.lastChain = chains;
  return noteMoment(tracker, 'stunt-combo', `Combo x${chains + 1}`, distance);
}

export function noteGoalStreak(tracker: MomentTracker, streak: number, distance: number): LegendaryMoment | null {
  if (streak < 3) return null;
  return noteMoment(tracker, 'goal-streak', `${streak} goals in a row`, distance);
}

export function noteNearMiss(tracker: MomentTracker, distance: number, label = 'Near miss'): LegendaryMoment | null {
  if (distance < tracker.lastMissX + MISS_GAP) return null;
  tracker.lastMissX = distance;
  return noteMoment(tracker, 'near-miss', label, distance);
}

export function notePerfectLanding(tracker: MomentTracker, distance: number): LegendaryMoment | null {
  if (tracker.moments.some((item) => item.kind === 'perfect-landing')) return null;
  return noteMoment(tracker, 'perfect-landing', 'Perfect landing', distance);
}

export function noteSpectacularJump(tracker: MomentTracker, seconds: number, distance: number): LegendaryMoment | null {
  if (seconds < 1.15) return null;
  return noteMoment(tracker, 'spectacular-jump', `${seconds.toFixed(1)} s spectacular jump`, distance);
}

export function noteCloseFinish(tracker: MomentTracker, gapSeconds: number, distance: number, rival = ''): LegendaryMoment | null {
  if (gapSeconds > 1.2) return null;
  const gap = `${Math.abs(gapSeconds).toFixed(2)} s`;
  return noteMoment(tracker, 'close-finish', rival ? `${gap} from ${rival}` : 'Close finish', distance);
}

/** The card for the results screen: the biggest moments, in the order they happened. */
export function finalMoments(tracker: MomentTracker): LegendaryMoment[] {
  return [...tracker.moments]
    .sort((a, b) => MOMENT_RANK[b.kind] - MOMENT_RANK[a.kind])
    .slice(0, MOMENT_CAP)
    .sort((a, b) => a.distance - b.distance);
}
