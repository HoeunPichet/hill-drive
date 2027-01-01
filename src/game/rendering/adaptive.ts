import type { QualityPreset } from '../../shared/types';

const ORDER: QualityPreset[] = ['low', 'medium', 'high'];

export interface AdaptiveState {
  quality: QualityPreset;
  /** The player's own setting. Adaptive quality drops below it under load and recovers up to it, never past it. */
  manual: QualityPreset;
  cooldown: number;
  slowTime: number;
  fastTime: number;
  /** Failed recoveries make the next one wait longer, so quality settles instead of flickering. */
  recoveries: number;
}

export function createAdaptive(quality: QualityPreset): AdaptiveState {
  return { quality, manual: quality, cooldown: 0, slowTime: 0, fastTime: 0, recoveries: 0 };
}

export function stepAdaptive(
  state: AdaptiveState,
  frameMs: number,
  dt: number,
  enabled: boolean,
  manual: QualityPreset,
): AdaptiveState {
  if (!enabled) {
    return createAdaptive(manual);
  }
  const next = { ...state, manual, cooldown: Math.max(0, state.cooldown - dt) };
  if (frameMs > 24) {
    next.slowTime += dt;
    next.fastTime = 0;
  } else if (frameMs < 18) {
    next.fastTime += dt;
    next.slowTime = 0;
  } else {
    next.slowTime = Math.max(0, next.slowTime - dt * 0.5);
    next.fastTime = Math.max(0, next.fastTime - dt * 0.5);
  }
  if (next.cooldown > 0) return next;
  const index = ORDER.indexOf(next.quality);
  if (next.slowTime >= 1.6 && index > 0) {
    return { ...next, quality: ORDER[index - 1]!, cooldown: 3.2, slowTime: 0, fastTime: 0 };
  }
  if (next.fastTime >= 3.4 * 2 ** next.recoveries && index < ORDER.indexOf(manual)) {
    return { ...next, quality: ORDER[index + 1]!, cooldown: 3.2, slowTime: 0, fastTime: 0, recoveries: Math.min(4, next.recoveries + 1) };
  }
  return next;
}
