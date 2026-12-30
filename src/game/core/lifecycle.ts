export type SimPhase = 'idle' | 'running' | 'paused' | 'disposed';

export interface LifecycleState {
  phase: SimPhase;
  hidden: boolean;
}

export function createLifecycle(): LifecycleState {
  return { phase: 'idle', hidden: false };
}

export function startLifecycle(state: LifecycleState): void {
  if (state.phase === 'disposed') return;
  state.phase = 'running';
}

export function pauseLifecycle(state: LifecycleState): void {
  if (state.phase === 'running') state.phase = 'paused';
}

export function resumeLifecycle(state: LifecycleState): void {
  if (state.phase === 'paused' && !state.hidden) state.phase = 'running';
}

export function setHidden(state: LifecycleState, hidden: boolean): boolean {
  const wasHidden = state.hidden;
  state.hidden = hidden;
  if (hidden && state.phase === 'running') {
    state.phase = 'paused';
    return true;
  }
  if (!hidden && wasHidden && state.phase === 'paused') {
    return false;
  }
  return false;
}

export function disposeLifecycle(state: LifecycleState): void {
  state.phase = 'disposed';
}

export function isSimulating(state: LifecycleState): boolean {
  return state.phase === 'running' && !state.hidden;
}
