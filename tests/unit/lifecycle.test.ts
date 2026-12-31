import { describe, expect, it } from 'vitest';
import { consumeTimestep, createTimestep, resetTimestep } from '../../src/game/core/timestep';
import {
  createLifecycle,
  isSimulating,
  pauseLifecycle,
  resumeLifecycle,
  setHidden,
  startLifecycle,
} from '../../src/game/core/lifecycle';

describe('fixed timestep', () => {
  it('emits 60 Hz steps and bounds catch-up', () => {
    const state = createTimestep();
    consumeTimestep(state, 0);
    const first = consumeTimestep(state, 16.67);
    expect(first.steps).toBe(1);
    const hitch = consumeTimestep(state, 16.67 + 250);
    expect(hitch.steps).toBeLessThanOrEqual(4);
  });

  it('resets accumulated time', () => {
    const state = createTimestep();
    consumeTimestep(state, 0);
    consumeTimestep(state, 10);
    resetTimestep(state);
    const next = consumeTimestep(state, 1000);
    expect(next.steps).toBe(0);
  });
});

describe('lifecycle', () => {
  it('pauses when hidden and does not simulate', () => {
    const life = createLifecycle();
    startLifecycle(life);
    expect(isSimulating(life)).toBe(true);
    setHidden(life, true);
    expect(isSimulating(life)).toBe(false);
    pauseLifecycle(life);
    resumeLifecycle(life);
    expect(life.phase).toBe('paused');
  });

  it('allows resume after the tab is visible again', () => {
    const life = createLifecycle();
    startLifecycle(life);
    setHidden(life, true);
    expect(life.phase).toBe('paused');
    setHidden(life, false);
    expect(life.phase).toBe('paused');
    resumeLifecycle(life);
    expect(isSimulating(life)).toBe(true);
  });
});
