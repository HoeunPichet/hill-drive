import { MAX_CATCHUP_STEPS, MAX_FRAME_DT, PHYSICS_DT } from '../../shared/config';

export interface TimestepState {
  accumulator: number;
  lastTime: number | null;
}

export function createTimestep(): TimestepState {
  return { accumulator: 0, lastTime: null };
}

export function resetTimestep(state: TimestepState): void {
  state.accumulator = 0;
  state.lastTime = null;
}

export function consumeTimestep(
  state: TimestepState,
  nowMs: number,
  /** Share of real time that reaches the simulation. A time warp lowers it. */
  scale = 1,
): { steps: number; alpha: number; frameDt: number } {
  if (state.lastTime === null) {
    state.lastTime = nowMs;
    return { steps: 0, alpha: 0, frameDt: 0 };
  }

  let frameDt = (nowMs - state.lastTime) / 1000;
  state.lastTime = nowMs;
  if (frameDt > MAX_FRAME_DT) frameDt = MAX_FRAME_DT;
  if (frameDt < 0) frameDt = 0;

  state.accumulator += frameDt * scale;
  let steps = 0;
  while (state.accumulator >= PHYSICS_DT && steps < MAX_CATCHUP_STEPS) {
    state.accumulator -= PHYSICS_DT;
    steps += 1;
  }
  if (steps === MAX_CATCHUP_STEPS) {
    state.accumulator = 0;
  }
  const alpha = state.accumulator / PHYSICS_DT;
  return { steps, alpha, frameDt };
}
