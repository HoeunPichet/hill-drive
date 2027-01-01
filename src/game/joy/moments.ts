import type { LegendaryMoment, MomentKind } from './state';

export const MOMENT_CAP = 6;

export interface MomentTracker {
  moments: LegendaryMoment[];
  lastLandingX: number;
  lastOvertakePlace: number;
  lastChain: number;
  recovered: boolean;
}

export function createMomentTracker(): MomentTracker {
  return {
    moments: [],
    lastLandingX: 0,
    lastOvertakePlace: 0,
    lastChain: 0,
    recovered: false,
  };
}

export function noteMoment(tracker: MomentTracker, kind: MomentKind, label: string, distance: number): LegendaryMoment | null {
  if (tracker.moments.length >= MOMENT_CAP) return null;
  if (tracker.moments.some((moment) => moment.kind === kind && Math.abs(moment.distance - distance) < 8)) return null;
  const moment = { kind, label, distance };
  tracker.moments.push(moment);
  return moment;
}

export function noteCleanLanding(tracker: MomentTracker, landings: number, distance: number): LegendaryMoment | null {
  if (landings <= 0 || distance < tracker.lastLandingX + 10) return null;
  tracker.lastLandingX = distance;
  return noteMoment(tracker, 'clean-landing', 'Clean landing', distance);
}

export function noteRecovery(tracker: MomentTracker, distance: number): LegendaryMoment | null {
  if (tracker.recovered) return null;
  tracker.recovered = true;
  return noteMoment(tracker, 'recovery', 'Back on the ridge', distance);
}

export function noteOvertake(tracker: MomentTracker, place: number, previousPlace: number, distance: number): LegendaryMoment | null {
  if (previousPlace <= 0 || place >= previousPlace) {
    tracker.lastOvertakePlace = place;
    return null;
  }
  tracker.lastOvertakePlace = place;
  return noteMoment(tracker, 'overtake', `Took P${place}`, distance);
}

export function noteStuntCombo(tracker: MomentTracker, chains: number, distance: number): LegendaryMoment | null {
  if (chains <= tracker.lastChain) return null;
  tracker.lastChain = chains;
  return noteMoment(tracker, 'stunt-combo', 'Stunt chain', distance);
}

export function noteCloseFinish(tracker: MomentTracker, gapMeters: number, distance: number): LegendaryMoment | null {
  if (gapMeters > 28) return null;
  return noteMoment(tracker, 'close-finish', 'Close finish', distance);
}
