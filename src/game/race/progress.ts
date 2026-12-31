import { finishX, trackDistance } from './config';

export interface RankedRacer {
  id: string;
  name: string;
  mark: string;
  progress: number;
  finishTime: number | null;
  finished: boolean;
  dnf: boolean;
  revivals: number;
  isPlayer: boolean;
}

export function interpolateFinishTime(
  prevX: number,
  currX: number,
  distance: number,
  elapsed: number,
  dt: number,
): number | null {
  const gate = finishX(distance);
  if (currX < gate) return null;
  if (prevX >= gate) return Math.max(0, elapsed - dt);
  const span = currX - prevX;
  const t = span <= 1e-6 ? 1 : (gate - prevX) / span;
  return Math.max(0, elapsed - dt + Math.min(1, Math.max(0, t)) * dt);
}

export function updateTrackProgress(previous: number, x: number): number {
  return Math.max(previous, trackDistance(x));
}

export function rankRacers(racers: RankedRacer[]): RankedRacer[] {
  return [...racers].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) {
      const timeA = a.finishTime ?? Number.POSITIVE_INFINITY;
      const timeB = b.finishTime ?? Number.POSITIVE_INFINITY;
      if (timeA !== timeB) return timeA - timeB;
      return a.id.localeCompare(b.id);
    }
    if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
    if (a.progress !== b.progress) return b.progress - a.progress;
    if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
}

export function playerPlace(racers: RankedRacer[]): number {
  const ranked = rankRacers(racers);
  const index = ranked.findIndex((racer) => racer.isPlayer);
  return index < 0 ? ranked.length : index + 1;
}

export function formatRaceTime(time: number | null, finished: boolean): string {
  if (!finished || time == null || !Number.isFinite(time)) return 'DNF';
  return `${time.toFixed(2)} s`;
}

export function formatRaceStanding(
  row: Pick<RankedRacer, 'finished' | 'finishTime' | 'progress'>,
  distance: number,
): string {
  if (row.finished && row.finishTime != null && Number.isFinite(row.finishTime)) {
    return `${row.finishTime.toFixed(2)} s`;
  }
  const left = Math.max(0, distance - row.progress);
  return `DNF · ${left.toFixed(0)} m left`;
}
