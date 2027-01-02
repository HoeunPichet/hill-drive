import type { QualityPreset } from '../../shared/types';

/** Shaders compile and chunks stream in at the start of a run. Those frames say nothing about the machine. */
const WARM_UP_SECONDS = 3;
const RECOVER_MS = 20.5;
/** Low quality that saves less than this share of a frame is not what the machine was short of. */
const NO_GAIN = 0.1;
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
  /** Frame time when quality first dropped, or 0. */
  before: number;
  /** Frame time the screen itself allows, once lower quality has proved not to help, or 0. */
  capped: number;
}

export function createAdaptive(quality: QualityPreset): AdaptiveState {
  return { quality, manual: quality, cooldown: WARM_UP_SECONDS, slowTime: 0, fastTime: 0, recoveries: 0, before: 0, capped: 0 };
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
  // 24 ms is under 42 FPS. 20.5 ms is 49 FPS: many screens and laptops settle near 55, and a limit of 18 ms never let
  // quality come back there.
  const next = { ...state, manual, cooldown: Math.max(0, state.cooldown - dt) };
  // A remote desktop or a 30 Hz screen shows 32 frames a second whatever is drawn, so only slower than that counts there.
  if (frameMs > Math.max(24, next.capped * 1.25)) {
    next.slowTime += dt;
    next.fastTime = 0;
    next.before ||= frameMs;
  } else if (frameMs < RECOVER_MS) {
    next.before = next.quality === manual ? 0 : next.before;
    next.fastTime += dt;
    next.slowTime = 0;
  } else {
    next.slowTime = Math.max(0, next.slowTime - dt * 0.5);
    next.fastTime = Math.max(0, next.fastTime - dt * 0.5);
  }
  if (next.cooldown > 0) return { ...next, slowTime: 0 };
  const index = ORDER.indexOf(next.quality);
  if (next.slowTime >= 1.6 && index === 0 && manual !== 'low' && !next.capped && frameMs > next.before * (1 - NO_GAIN)) {
    return { ...next, quality: manual, cooldown: 3.2, slowTime: 0, fastTime: 0, capped: frameMs };
  }
  if (next.slowTime >= 1.6 && index > 0) {
    return { ...next, quality: ORDER[index - 1]!, cooldown: 3.2, slowTime: 0, fastTime: 0 };
  }
  if (next.fastTime >= 3.4 * 2 ** next.recoveries && index < ORDER.indexOf(manual)) {
    return { ...next, quality: ORDER[index + 1]!, cooldown: 3.2, slowTime: 0, fastTime: 0, recoveries: Math.min(4, next.recoveries + 1) };
  }
  return next;
}
