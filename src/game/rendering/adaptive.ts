import type { QualityPreset } from '../../shared/types';

const ORDER: QualityPreset[] = ['low', 'medium', 'high'];

export interface AdaptiveState {
  quality: QualityPreset;
  cooldown: number;
  slowTime: number;
  fastTime: number;
}

export function createAdaptive(quality: QualityPreset): AdaptiveState {
  return { quality, cooldown: 0, slowTime: 0, fastTime: 0 };
}

export function stepAdaptive(
  state: AdaptiveState,
  frameMs: number,
  dt: number,
  enabled: boolean,
  manual: QualityPreset,
): AdaptiveState {
  if (!enabled) {
    return { quality: manual, cooldown: 0, slowTime: 0, fastTime: 0 };
  }
  const next = { ...state, cooldown: Math.max(0, state.cooldown - dt) };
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
    return { quality: ORDER[index - 1]!, cooldown: 3.2, slowTime: 0, fastTime: 0 };
  }
  if (next.fastTime >= 3.4 && index < ORDER.length - 1) {
    return { quality: ORDER[index + 1]!, cooldown: 3.2, slowTime: 0, fastTime: 0 };
  }
  return next;
}
