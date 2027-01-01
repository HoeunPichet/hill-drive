import type { GhostSample } from '../../shared/types';

export const SECTOR_SHARES = [0.25, 0.5, 0.75] as const;

export function sectorMarks(finishDistance: number): number[] {
  return SECTOR_SHARES.map((share) => finishDistance * share);
}

/** Time when the ghost first reached each sector mark, or null if it never did. */
export function sectorTimes(samples: GhostSample[], finishDistance: number): Array<number | null> {
  return sectorMarks(finishDistance).map((mark) => {
    const hit = samples.find((sample) => sample.x - 6 >= mark);
    return hit ? hit.t : null;
  });
}

export function sectorDelta(playerTime: number, ghostTime: number | null): number | null {
  if (ghostTime == null || playerTime <= 0) return null;
  return playerTime - ghostTime;
}

export function formatSectorDelta(delta: number | null): string {
  if (delta == null) return '—';
  const sign = delta > 0.005 ? '+' : '';
  return `${sign}${delta.toFixed(2)} s`;
}

/** Ghost clock when it first reached this distance, interpolated between samples. */
export function ghostTimeAtDistance(samples: GhostSample[], distance: number): number | null {
  if (samples.length === 0) return null;
  const target = distance + 6;
  if (target <= samples[0]!.x) return samples[0]!.t;
  const last = samples[samples.length - 1]!;
  if (target >= last.x) return last.t;
  for (let i = 1; i < samples.length; i += 1) {
    const next = samples[i]!;
    const prev = samples[i - 1]!;
    if (target <= next.x) {
      const span = Math.max(0.0001, next.x - prev.x);
      const t = (target - prev.x) / span;
      return prev.t + (next.t - prev.t) * t;
    }
  }
  return last.t;
}
